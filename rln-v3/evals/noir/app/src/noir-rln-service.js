import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { createReadStream, existsSync } from "node:fs"
import { spawn } from "node:child_process"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const APP_ID = "zk-skills-testing-rln-v3-noir"
const DEFAULT_SCOPE = "32"
const NEXT_SCOPE = "33"
const USER_MESSAGE_LIMIT = "3"
const MESSAGE_ID = "1"
const MERKLE_PROOF_LENGTH = "3"
const MERKLE_PROOF_INDICES = "[0, 0, 0, 0, 0, 0, 0, 0, 0, 0]"
const MERKLE_PROOF_SIBLINGS = `[
        1,
        "17197790661637433027297685226742709599380837544520340689137581733613433332983",
        "756592041685769348226045093946546956867261766023639881791475046640232555043",
        0,
        0,
        0,
        0,
        0,
        0,
        0
    ]`

const PROFILES = [
  {
    id: "ada",
    label: "Ada",
    secret: "1108309587400101993411102416244214863407236426086075003887302581916280632942",
    registered: true
  },
  {
    id: "grace",
    label: "Grace",
    secret: "9983019283019283019283019283019283019283019283019283019283019283",
    registered: true
  },
  {
    id: "mallory",
    label: "Mallory",
    secret: "1234",
    registered: false
  }
]

function stringify(value) {
  return JSON.parse(JSON.stringify(value))
}

function scopeFromEpoch(epoch) {
  if (epoch === "epoch-2") {
    return NEXT_SCOPE
  }

  return DEFAULT_SCOPE
}

function xFromMessage(message) {
  let acc = 17n
  for (const char of message) {
    acc = (acc * 131n + BigInt(char.codePointAt(0))) % 1000003n
  }
  return (acc + 1n).toString()
}

function run(command, args, options) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"]
    })
    let stdout = ""
    let stderr = ""

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString()
    })
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString()
    })
    child.on("close", (status) => {
      resolve({ status, stdout, stderr })
    })
  })
}

function parseOutputs(log) {
  const matches = [...log.matchAll(/Field\(([^)]*)\)/g)].map((match) => match[1])

  if (matches.length < 3) {
    throw new Error(`could not parse Noir public outputs from nargo execute output: ${log}`)
  }

  return {
    y: matches[matches.length - 3],
    root: matches[matches.length - 2],
    nullifier: matches[matches.length - 1]
  }
}

async function copyCircuit(source, destination) {
  const sourceDir = source.endsWith("/") ? source.slice(0, -1) : source
  const result = await run("cp", ["-R", `${sourceDir}/.`, destination], { cwd: "/" })

  if (result.status !== 0) {
    throw new Error(`failed to copy Noir circuit: ${result.stderr || result.stdout}`)
  }
}

function proverToml({ secret, x, scope, messageId = MESSAGE_ID }) {
  return `merkle_proof_indices = ${MERKLE_PROOF_INDICES}
merkle_proof_length = ${MERKLE_PROOF_LENGTH}
merkle_proof_siblings = ${MERKLE_PROOF_SIBLINGS}
message_id = ${messageId}
scope = ${scope}
secret = "${secret}"
user_message_limit = ${USER_MESSAGE_LIMIT}
x = ${x}
`
}

export class NoirRlnService {
  constructor() {
    this.appId = APP_ID
    this.noirWorkspace = process.env.NOIR_WORKSPACE ?? fileURLToPath(new URL("../../workspace/rln", import.meta.url))
    this.reportDir = process.env.NOIR_REPORTS ?? fileURLToPath(new URL("../../reports/artifacts", import.meta.url))
    this.reset()
  }

  reset() {
    this.signals = []
    this.duplicateEvidence = []
    this.rejections = []
    this.registeredRootsByProfile = new Map()
  }

  publicState() {
    return stringify({
      appId: this.appId,
      verifierMode: "real-rln-v3-noir-nargo-bb",
      noirWorkspace: this.noirWorkspace,
      userMessageLimit: USER_MESSAGE_LIMIT,
      defaultEpoch: "epoch-1",
      profiles: PROFILES.map(({ id, label, registered }) => ({
        id,
        label,
        registered,
        registeredRoot: this.registeredRootsByProfile.get(id)
      })),
      knownRoots: [...this.registeredRootsByProfile.values()],
      counts: {
        accepted: this.signals.length,
        duplicates: this.duplicateEvidence.length,
        rejected: this.rejections.length
      },
      signals: this.signals,
      duplicateEvidence: this.duplicateEvidence,
      rejections: this.rejections
    })
  }

  profileById(profileId) {
    const profile = PROFILES.find((entry) => entry.id === profileId)
    if (!profile) {
      throw new Error(`unknown profile '${profileId}'`)
    }
    return profile
  }

  async prove({ profileId, message, epoch = "epoch-1", messageId = MESSAGE_ID, tamperProof = false }) {
    const profile = this.profileById(profileId)
    const scope = scopeFromEpoch(epoch)
    const x = xFromMessage(message)
    const runDir = await mkdtemp(join(tmpdir(), "rln-v3-noir-app-"))

    try {
      await copyCircuit(this.noirWorkspace, runDir)
      await writeFile(join(runDir, "Prover.toml"), proverToml({
        secret: profile.secret,
        x,
        scope,
        messageId
      }))

      const execute = await run("nargo", ["execute"], { cwd: runDir })
      if (execute.status !== 0) {
        return {
          ok: false,
          stage: "execute",
          error: execute.stderr || execute.stdout,
          publicInputs: { appId: this.appId, profileId, epoch, scope, messageId, x, userMessageLimit: USER_MESSAGE_LIMIT }
        }
      }

      const outputs = parseOutputs(`${execute.stdout}\n${execute.stderr}`)
      const prove = await run("bb", ["prove", "-b", "./target/rln.json", "-w", "./target/rln.gz", "-o", "./target"], { cwd: runDir })
      if (prove.status !== 0) {
        throw new Error(`bb prove failed: ${prove.stderr || prove.stdout}`)
      }

      const writeVk = await run("bb", ["write_vk", "-b", "./target/rln.json", "-o", "./target"], { cwd: runDir })
      if (writeVk.status !== 0) {
        throw new Error(`bb write_vk failed: ${writeVk.stderr || writeVk.stdout}`)
      }

      if (tamperProof) {
        const proofPath = join(runDir, "target/proof")
        const proof = Buffer.from(await readFile(proofPath))
        proof[0] = (proof[0] + 1) % 256
        await writeFile(proofPath, proof)
      }

      const verify = await run("bb", ["verify", "-k", "./target/vk", "-p", "./target/proof"], { cwd: runDir })
      const proofVerified = verify.status === 0

      return stringify({
        ok: true,
        appId: this.appId,
        profileId,
        registeredProfile: profile.registered,
        epoch,
        scope,
        message,
        messageId,
        userMessageLimit: USER_MESSAGE_LIMIT,
        x,
        y: outputs.y,
        merkleTreeRoot: outputs.root,
        nullifier: outputs.nullifier,
        proofVerified,
        verifierExitCode: verify.status,
        verifierOutput: `${verify.stdout}${verify.stderr}`.trim().split("\n").slice(-3).join("\n"),
        proofEngine: {
          circuit: "upstream rln-v3 circuits/noir/circuits/rln",
          witness: "nargo execute",
          prover: "bb prove",
          verificationKey: "bb write_vk",
          verifier: "bb verify"
        }
      })
    } finally {
      await rm(runDir, { recursive: true, force: true })
    }
  }

  async ensureRegisteredRoot(profileId) {
    if (this.registeredRootsByProfile.has(profileId)) {
      return this.registeredRootsByProfile.get(profileId)
    }

    const profile = this.profileById(profileId)
    if (!profile.registered) {
      return undefined
    }

    const registrationProof = await this.prove({
      profileId,
      message: `${profileId} registration root`,
      epoch: "epoch-1"
    })

    if (!registrationProof.ok || !registrationProof.proofVerified) {
      throw new Error(`failed to derive registered root for ${profileId}`)
    }

    this.registeredRootsByProfile.set(profileId, registrationProof.merkleTreeRoot)
    return registrationProof.merkleTreeRoot
  }

  async verifyAndAccept(payload) {
    if (!payload.ok) {
      return this.reject(payload, `proof-generation-failed:${payload.stage}`, false)
    }

    if (!payload.proofVerified) {
      return this.reject(payload, "invalid-proof", false)
    }

    if (scopeFromEpoch(payload.epoch) !== payload.scope) {
      return this.reject(payload, "scope-mismatch", true)
    }

    if (Number(payload.messageId) >= Number(USER_MESSAGE_LIMIT)) {
      return this.reject(payload, "message-id-out-of-range", true)
    }

    const registeredRoot = await this.ensureRegisteredRoot(payload.profileId)
    if (!registeredRoot || registeredRoot !== payload.merkleTreeRoot) {
      return this.reject(payload, "unknown-root", true)
    }

    const duplicateKey = `${payload.appId}:${payload.scope}:${payload.messageId}:${payload.nullifier}`
    const firstSignal = this.signals.find((signal) => signal.duplicateKey === duplicateKey)

    if (firstSignal) {
      const evidence = {
        id: `dup-${this.duplicateEvidence.length + 1}`,
        reason: "duplicate-nullifier",
        firstSignalId: firstSignal.id,
        profileId: payload.profileId,
        scope: payload.scope,
        messageId: payload.messageId,
        nullifier: payload.nullifier,
        firstShareY: firstSignal.shareY,
        secondShareY: payload.y,
        proofVerified: true
      }
      this.duplicateEvidence.push(evidence)
      return { accepted: false, status: "duplicate", reason: "duplicate-nullifier", proofVerified: true, evidence }
    }

    const signal = {
      id: `sig-${this.signals.length + 1}`,
      duplicateKey,
      appId: payload.appId,
      profileId: payload.profileId,
      epoch: payload.epoch,
      scope: payload.scope,
      messageId: payload.messageId,
      message: payload.message,
      x: payload.x,
      merkleTreeRoot: payload.merkleTreeRoot,
      nullifier: payload.nullifier,
      shareY: payload.y,
      proofVerified: true
    }
    this.signals.push(signal)
    return { accepted: true, status: "accepted", proofVerified: true, signal }
  }

  reject(payload, reason, proofVerified) {
    const rejection = {
      id: `rej-${this.rejections.length + 1}`,
      reason,
      proofVerified,
      profileId: payload?.profileId,
      epoch: payload?.epoch,
      scope: payload?.scope,
      messageId: payload?.messageId,
      merkleTreeRoot: payload?.merkleTreeRoot,
      nullifier: payload?.nullifier
    }
    this.rejections.push(rejection)
    return { accepted: false, status: "rejected", reason, proofVerified, rejection }
  }

  async submitMessage(input) {
    const payload = await this.prove(input)
    const result = await this.verifyAndAccept(payload)
    return { payload, result, state: this.publicState() }
  }

  async runScenario() {
    this.reset()

    const adaFirst = await this.submitMessage({ profileId: "ada", message: "ada first post", epoch: "epoch-1" })
    const adaDuplicate = await this.submitMessage({ profileId: "ada", message: "ada duplicate post", epoch: "epoch-1" })
    const graceFirst = await this.submitMessage({ profileId: "grace", message: "grace first post", epoch: "epoch-1" })
    const adaNextEpoch = await this.submitMessage({ profileId: "ada", message: "ada next epoch", epoch: "epoch-2" })
    const mallory = await this.submitMessage({ profileId: "mallory", message: "mallory unknown root", epoch: "epoch-1" })
    const invalidMessageId = await this.submitMessage({ profileId: "ada", message: "invalid message id", epoch: "epoch-1", messageId: USER_MESSAGE_LIMIT })
    const tamperedProof = await this.submitMessage({ profileId: "ada", message: "tampered proof", epoch: "epoch-1", tamperProof: true })

    const checks = [
      { name: "ada first proof accepted", ok: adaFirst.result.accepted && adaFirst.result.proofVerified },
      { name: "ada duplicate proof verified then duplicate rejected", ok: adaDuplicate.result.status === "duplicate" && adaDuplicate.result.proofVerified },
      { name: "grace registered profile accepted", ok: graceFirst.result.accepted && graceFirst.result.proofVerified },
      { name: "ada next epoch accepted with fresh nullifier", ok: adaNextEpoch.result.accepted && adaNextEpoch.payload.nullifier !== adaFirst.payload.nullifier },
      { name: "mallory unknown root rejected after proof verification", ok: mallory.result.reason === "unknown-root" && mallory.result.proofVerified },
      { name: "message_id outside user_message_limit rejected by circuit", ok: invalidMessageId.result.reason.startsWith("proof-generation-failed:execute") },
      { name: "tampered proof rejected by bb verify", ok: tamperedProof.result.reason === "invalid-proof" && !tamperedProof.result.proofVerified }
    ]

    return stringify({
      ok: checks.every((check) => check.ok),
      checks,
      cases: { adaFirst, adaDuplicate, graceFirst, adaNextEpoch, mallory, invalidMessageId, tamperedProof },
      state: this.publicState()
    })
  }
}

export function createService() {
  return new NoirRlnService()
}
