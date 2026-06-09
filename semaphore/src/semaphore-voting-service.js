const hre = require("hardhat")

const PROFILE_NAMES = ["Ada", "Grace", "Linus", "Mina"]
const BALLOT_SCOPE = 20260609n
const ROOT_DURATION_SECONDS = 60 * 60

function serialize(value) {
  if (typeof value === "bigint") {
    return value.toString()
  }

  if (Array.isArray(value)) {
    return value.map(serialize)
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, serialize(entry)]))
  }

  return value
}

function toContractProof(proof) {
  return {
    merkleTreeDepth: proof.merkleTreeDepth,
    merkleTreeRoot: proof.merkleTreeRoot,
    nullifier: proof.nullifier,
    message: proof.message,
    scope: proof.scope,
    points: proof.points
  }
}

class SemaphoreVotingService {
  constructor() {
    this.ready = null
    this.core = null
    this.identityByName = new Map()
    this.acceptedVotes = []
    this.rejectedVotes = []
  }

  async init() {
    if (this.ready) {
      return this.ready
    }

    this.ready = this.#deployAndSeed()
    return this.ready
  }

  async #deployAndSeed() {
    this.core = await import("@semaphore-protocol/core")

    const Verifier = await hre.ethers.getContractFactory("SemaphoreVerifier")
    this.verifier = await Verifier.deploy()
    await this.verifier.waitForDeployment()

    const PoseidonT3 = await hre.ethers.getContractFactory("PoseidonT3")
    this.poseidonT3 = await PoseidonT3.deploy()
    await this.poseidonT3.waitForDeployment()

    const Semaphore = await hre.ethers.getContractFactory("Semaphore", {
      libraries: {
        PoseidonT3: await this.poseidonT3.getAddress()
      }
    })
    this.semaphore = await Semaphore.deploy(await this.verifier.getAddress())
    await this.semaphore.waitForDeployment()

    const AnonymousVoting = await hre.ethers.getContractFactory("AnonymousVoting")
    this.voting = await AnonymousVoting.deploy(this.semaphore.getAddress(), BALLOT_SCOPE, ROOT_DURATION_SECONDS)
    await this.voting.waitForDeployment()

    const identities = PROFILE_NAMES.map((name) => ({
      name,
      identity: new this.core.Identity(`semaphore-skill-eval:${name}`)
    }))

    this.group = new this.core.Group(identities.map(({ identity }) => identity.commitment))

    for (const { name, identity } of identities) {
      this.identityByName.set(name, identity)
      const tx = await this.voting.registerVoter(identity.commitment)
      await tx.wait()
    }

    this.invalidIdentity = new this.core.Identity("semaphore-skill-eval:Mallory:not-registered")

    return {
      ok: true,
      groupSize: this.group.size,
      groupRoot: this.group.root.toString()
    }
  }

  async snapshot() {
    await this.init()

    const groupId = await this.voting.groupId()
    const chainRoot = await this.semaphore.getMerkleTreeRoot(groupId)
    const chainDepth = await this.semaphore.getMerkleTreeDepth(groupId)
    const totalVotes = await this.voting.totalVotes()
    const yesVotes = await this.voting.voteCounts(1)
    const noVotes = await this.voting.voteCounts(2)

    return serialize({
      verifierMode: "real-semaphore-v4-contracts-hardhat",
      chainId: (await hre.ethers.provider.getNetwork()).chainId,
      contracts: {
        poseidonT3: await this.poseidonT3.getAddress(),
        verifier: await this.verifier.getAddress(),
        semaphore: await this.semaphore.getAddress(),
        anonymousVoting: await this.voting.getAddress()
      },
      ballot: {
        groupId,
        scope: BALLOT_SCOPE,
        choices: { 1: "YES", 2: "NO" },
        totalVotes,
        yesVotes,
        noVotes
      },
      group: {
        profileNames: PROFILE_NAMES,
        offchainRoot: this.group.root,
        chainRoot,
        chainDepth,
        size: this.group.size
      },
      acceptedVotes: this.acceptedVotes,
      rejectedVotes: this.rejectedVotes
    })
  }

  async makeProof(profileName, choice, options = {}) {
    await this.init()

    const identity = options.nonMember ? this.invalidIdentity : this.identityByName.get(profileName)
    if (!identity) {
      throw new Error(`Unknown profile: ${profileName}`)
    }

    const proofGroup = options.nonMember ? new this.core.Group([identity.commitment]) : this.group
    const proof = await this.core.generateProof(identity, proofGroup, BigInt(choice), BALLOT_SCOPE)

    if (options.tamperMessage) {
      proof.message = String(options.tamperMessage)
    }

    if (options.tamperScope) {
      proof.scope = String(options.tamperScope)
    }

    if (options.tamperRoot) {
      proof.merkleTreeRoot = String(options.tamperRoot)
    }

    return proof
  }

  async verifyOffchain(proof) {
    await this.init()
    try {
      return await this.core.verifyProof(proof)
    } catch {
      return false
    }
  }

  async vote(profileName, choice, options = {}) {
    await this.init()

    const proof = await this.makeProof(profileName, choice, options)
    const offchainVerified = await this.verifyOffchain(proof)

    try {
      const tx = await this.voting.castVote(choice, toContractProof(proof))
      const receipt = await tx.wait()
      const result = serialize({
        ok: true,
        profileName,
        choice,
        offchainVerified,
        txHash: receipt.hash,
        nullifier: proof.nullifier,
        merkleTreeRoot: proof.merkleTreeRoot,
        proofShape: Object.keys(proof),
        contractAccepted: true
      })

      this.acceptedVotes.push(result)
      return result
    } catch (error) {
      const result = serialize({
        ok: false,
        profileName,
        choice,
        offchainVerified,
        nullifier: proof.nullifier,
        merkleTreeRoot: proof.merkleTreeRoot,
        error: error.shortMessage || error.message,
        contractAccepted: false
      })

      this.rejectedVotes.push(result)
      return result
    }
  }
}

module.exports = {
  BALLOT_SCOPE,
  PROFILE_NAMES,
  SemaphoreVotingService,
  serialize,
  toContractProof
}
