import { fileURLToPath } from "node:url"
import { Identity, Group } from "@semaphore-protocol/core"
import { keccak256 } from "ethers/crypto"
import { toUtf8Bytes } from "ethers/utils"
import poseidonLite from "poseidon-lite"
import generateProof from "./proof/generate-proof.js"
import hash from "./proof/hash.js"
import verifyProof from "./proof/verify-proof.js"

const { poseidon2 } = poseidonLite

const APP_ID = "zk-skills-testing-rln-v3"
const USER_MESSAGE_LIMIT = 1n
const DEFAULT_EPOCH = "epoch-1"
const ARTIFACT_TREE_DEPTH = 2

function fieldFromText(text) {
  return (BigInt(keccak256(toUtf8Bytes(text))) >> 8n).toString()
}

function stringifyBigInts(value) {
  return JSON.parse(
    JSON.stringify(value, (_, entry) => {
      if (typeof entry === "bigint") {
        return entry.toString()
      }

      return entry
    })
  )
}

function makeProfile(id, label, seed) {
  const identity = new Identity(seed)
  const rateCommitment = poseidon2([identity.commitment, USER_MESSAGE_LIMIT])

  return {
    id,
    label,
    identity,
    commitment: identity.commitment,
    rateCommitment
  }
}

export class RlnV3Service {
  constructor() {
    this.appId = APP_ID
    this.rlnIdentifier = fieldFromText(`${APP_ID}:rln-identifier`)
    this.userMessageLimit = USER_MESSAGE_LIMIT.toString()
    this.defaultEpoch = DEFAULT_EPOCH
    this.registeredProfiles = [
      makeProfile("ada", "Ada", "rln-v3-eval-ada"),
      makeProfile("grace", "Grace", "rln-v3-eval-grace"),
      makeProfile("linus", "Linus", "rln-v3-eval-linus")
    ]
    this.invalidProfile = makeProfile("mallory", "Mallory", "rln-v3-eval-mallory")
    this.group = new Group(this.registeredProfiles.map((profile) => profile.rateCommitment))
    this.groupRoot = this.group.root.toString()
    this.knownRoots = new Set([this.groupRoot])
    this.artifacts = {
      wasm: fileURLToPath(new URL("../artifacts/rln-2.wasm", import.meta.url)),
      zkey: fileURLToPath(new URL("../artifacts/rln-2.zkey", import.meta.url))
    }
    this.reset()
  }

  reset() {
    this.signals = []
    this.duplicateEvidence = []
    this.rejections = []
  }

  publicState() {
    return stringifyBigInts({
      appId: this.appId,
      rlnIdentifier: this.rlnIdentifier,
      defaultEpoch: this.defaultEpoch,
      userMessageLimit: this.userMessageLimit,
      groupRoot: this.groupRoot,
      merkleTreeDepth: ARTIFACT_TREE_DEPTH,
      verifierMode: "real-rln-v3-circom-groth16",
      artifactPaths: this.artifacts,
      profiles: this.registeredProfiles.map((profile) => ({
        id: profile.id,
        label: profile.label,
        commitment: profile.commitment.toString(),
        rateCommitment: profile.rateCommitment.toString(),
        registered: true
      })).concat({
        id: this.invalidProfile.id,
        label: this.invalidProfile.label,
        commitment: this.invalidProfile.commitment.toString(),
        rateCommitment: this.invalidProfile.rateCommitment.toString(),
        registered: false
      }),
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

  deriveScope(epoch = this.defaultEpoch) {
    return fieldFromText(`${this.appId}:${this.rlnIdentifier}:${epoch}`)
  }

  messageScalar(message) {
    return fieldFromText(`${this.appId}:message:${message}`)
  }

  profileById(profileId) {
    return this.registeredProfiles.find((profile) => profile.id === profileId)
  }

  merkleProofForRateCommitment(rateCommitment) {
    const leafIndex = this.group.indexOf(rateCommitment)

    if (leafIndex < 0) {
      throw new Error("rate commitment is not in the registered group")
    }

    return this.group.generateMerkleProof(leafIndex)
  }

  async buildPayload({ profileId, message, epoch = this.defaultEpoch, messageId = "0", forcePathFrom = undefined }) {
    const registeredProfile = this.profileById(profileId)
    const provingProfile = registeredProfile ?? (profileId === this.invalidProfile.id ? this.invalidProfile : undefined)

    if (!provingProfile) {
      throw new Error(`unknown profile '${profileId}'`)
    }

    const pathProfile = forcePathFrom ? this.profileById(forcePathFrom) : registeredProfile
    const merkleProofProfile = pathProfile ?? this.registeredProfiles[0]
    const merkleProof = this.merkleProofForRateCommitment(merkleProofProfile.rateCommitment)
    const merkleTreeDepth = ARTIFACT_TREE_DEPTH
    const messageValue = this.messageScalar(message)
    const scope = this.deriveScope(epoch)

    const proof = await generateProof(
      provingProfile.identity,
      merkleProof,
      messageValue,
      scope,
      messageId,
      this.userMessageLimit,
      merkleTreeDepth,
      this.artifacts
    )

    return stringifyBigInts({
      appId: this.appId,
      epoch,
      rlnIdentifier: this.rlnIdentifier,
      externalNullifier: scope,
      messageId: messageId.toString(),
      userMessageLimit: this.userMessageLimit,
      message,
      messageHash: hash(messageValue),
      merkleTreeRoot: proof.merkleTreeRoot,
      nullifier: proof.nullifier,
      share: { y: proof.y },
      profileHint: profileId,
      proof
    })
  }

  async verifyAndAccept(payload) {
    let proofVerified = false

    try {
      const expectedScope = this.deriveScope(payload.epoch)
      const expectedMessage = this.messageScalar(payload.message)

      if (payload.appId !== this.appId) {
        return this.reject(payload, "wrong-app-id", proofVerified)
      }

      if (payload.externalNullifier !== expectedScope || payload.proof.scope !== expectedScope) {
        return this.reject(payload, "scope-mismatch", proofVerified)
      }

      if (payload.proof.message !== expectedMessage) {
        return this.reject(payload, "message-mismatch", proofVerified)
      }

      proofVerified = await verifyProof(payload.proof)

      if (!proofVerified) {
        return this.reject(payload, "invalid-proof", proofVerified)
      }

      if (payload.merkleTreeRoot !== payload.proof.merkleTreeRoot) {
        return this.reject(payload, "payload-root-mismatch", proofVerified)
      }

      if (!this.knownRoots.has(payload.proof.merkleTreeRoot)) {
        return this.reject(payload, "unknown-root", proofVerified)
      }

      const duplicateKey = `${payload.appId}:${payload.epoch}:${payload.nullifier}`
      const firstSignal = this.signals.find((signal) => signal.duplicateKey === duplicateKey)

      if (firstSignal) {
        const evidence = {
          id: `dup-${this.duplicateEvidence.length + 1}`,
          appId: payload.appId,
          epoch: payload.epoch,
          nullifier: payload.nullifier,
          firstSignalId: firstSignal.id,
          secondSignal: {
            message: payload.message,
            messageHash: payload.messageHash,
            shareY: payload.share.y,
            merkleTreeRoot: payload.merkleTreeRoot,
            proofVerified
          }
        }
        this.duplicateEvidence.push(evidence)

        return {
          accepted: false,
          status: "duplicate",
          reason: "duplicate-nullifier",
          proofVerified,
          evidence
        }
      }

      const signal = {
        id: `sig-${this.signals.length + 1}`,
        duplicateKey,
        appId: payload.appId,
        epoch: payload.epoch,
        rlnIdentifier: payload.rlnIdentifier,
        externalNullifier: payload.externalNullifier,
        messageId: payload.messageId,
        userMessageLimit: payload.userMessageLimit,
        message: payload.message,
        messageHash: payload.messageHash,
        merkleTreeRoot: payload.merkleTreeRoot,
        nullifier: payload.nullifier,
        shareY: payload.share.y,
        proofVerified
      }
      this.signals.push(signal)

      return {
        accepted: true,
        status: "accepted",
        proofVerified,
        signal
      }
    } catch (error) {
      return this.reject(payload, `verification-error:${error.message}`, proofVerified)
    }
  }

  reject(payload, reason, proofVerified) {
    const rejection = {
      id: `rej-${this.rejections.length + 1}`,
      reason,
      proofVerified,
      appId: payload?.appId,
      epoch: payload?.epoch,
      message: payload?.message,
      nullifier: payload?.nullifier,
      merkleTreeRoot: payload?.merkleTreeRoot
    }
    this.rejections.push(rejection)

    return {
      accepted: false,
      status: "rejected",
      reason,
      proofVerified,
      rejection
    }
  }

  async submitMessage(input) {
    const payload = await this.buildPayload(input)
    const result = await this.verifyAndAccept(payload)

    return {
      payload,
      result,
      state: this.publicState()
    }
  }

  async runScenario() {
    this.reset()

    const adaFirst = await this.submitMessage({
      profileId: "ada",
      message: "ada first post",
      epoch: "epoch-1"
    })

    const adaDuplicate = await this.submitMessage({
      profileId: "ada",
      message: "ada duplicate post",
      epoch: "epoch-1"
    })

    const graceFirst = await this.submitMessage({
      profileId: "grace",
      message: "grace first post",
      epoch: "epoch-1"
    })

    const adaNextEpoch = await this.submitMessage({
      profileId: "ada",
      message: "ada next epoch",
      epoch: "epoch-2"
    })

    const malloryPayload = await this.buildPayload({
      profileId: "mallory",
      message: "mallory forged path",
      epoch: "epoch-1",
      forcePathFrom: "ada"
    })
    const malloryRejected = await this.verifyAndAccept(malloryPayload)

    const wrongEpochPayload = await this.buildPayload({
      profileId: "linus",
      message: "linus wrong epoch",
      epoch: "epoch-2"
    })
    wrongEpochPayload.epoch = "epoch-1"
    const wrongEpochRejected = await this.verifyAndAccept(wrongEpochPayload)

    const wrongMessagePayload = await this.buildPayload({
      profileId: "linus",
      message: "linus original",
      epoch: "epoch-3"
    })
    wrongMessagePayload.message = "linus tampered"
    const wrongMessageRejected = await this.verifyAndAccept(wrongMessagePayload)

    const tamperedPayload = await this.buildPayload({
      profileId: "linus",
      message: "linus tampered proof",
      epoch: "epoch-4"
    })
    tamperedPayload.proof.points[0] = "1"
    const tamperedRejected = await this.verifyAndAccept(tamperedPayload)

    let outOfRangeError = ""
    try {
      await this.buildPayload({
        profileId: "linus",
        message: "linus out of range",
        epoch: "epoch-5",
        messageId: "1"
      })
    } catch (error) {
      outOfRangeError = error.message
    }

    return {
      ok:
        adaFirst.result.accepted === true &&
        adaDuplicate.result.status === "duplicate" &&
        graceFirst.result.accepted === true &&
        adaNextEpoch.result.accepted === true &&
        malloryRejected.reason === "unknown-root" &&
        malloryRejected.proofVerified === true &&
        wrongEpochRejected.reason === "scope-mismatch" &&
        wrongMessageRejected.reason === "message-mismatch" &&
        tamperedRejected.reason === "invalid-proof" &&
        outOfRangeError.length > 0,
      checks: [
        { name: "registered Ada first signal accepted", ok: adaFirst.result.accepted === true },
        { name: "same profile duplicate in same epoch detected by nullifier", ok: adaDuplicate.result.status === "duplicate" },
        { name: "different registered profile accepted in same epoch", ok: graceFirst.result.accepted === true },
        { name: "same profile accepted in a new epoch", ok: adaNextEpoch.result.accepted === true },
        { name: "non-member proof verifies but is rejected by unknown root", ok: malloryRejected.reason === "unknown-root" && malloryRejected.proofVerified === true },
        { name: "wrong epoch rejected before acceptance", ok: wrongEpochRejected.reason === "scope-mismatch" },
        { name: "wrong message rejected before acceptance", ok: wrongMessageRejected.reason === "message-mismatch" },
        { name: "tampered proof rejected", ok: tamperedRejected.reason === "invalid-proof" },
        { name: "messageId outside userMessageLimit fails proof generation", ok: outOfRangeError.length > 0 }
      ],
      outOfRangeError,
      state: this.publicState()
    }
  }
}

export function createService() {
  return new RlnV3Service()
}
