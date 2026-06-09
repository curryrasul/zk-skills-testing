const assert = require("node:assert/strict")
const { SemaphoreVotingService } = require("../src/semaphore-voting-service")

describe("Semaphore anonymous voting lifecycle", () => {
  let service

  before(function () {
    this.timeout(120_000)
  })

  before(async function () {
    this.timeout(120_000)
    service = new SemaphoreVotingService()
    await service.init()
  })

  it("registers real identity commitments on-chain with a matching off-chain group root", async function () {
    this.timeout(120_000)
    const state = await service.snapshot()

    assert.equal(state.group.size, 4)
    assert.equal(state.group.chainDepth, "2")
    assert.equal(state.group.chainRoot, state.group.offchainRoot)
  })

  it("generates and verifies a real member proof off-chain", async function () {
    this.timeout(120_000)
    const proof = await service.makeProof("Ada", 1)
    const verified = await service.verifyOffchain(proof)

    assert.equal(verified, true)
    assert.deepEqual(Object.keys(proof), ["merkleTreeDepth", "merkleTreeRoot", "nullifier", "message", "scope", "points"])
    assert.equal(proof.points.length, 8)
  })

  it("accepts a valid anonymous vote through the real Semaphore contract", async function () {
    this.timeout(120_000)
    const result = await service.vote("Ada", 1)
    const state = await service.snapshot()

    assert.equal(result.ok, true)
    assert.equal(result.offchainVerified, true)
    assert.equal(state.ballot.totalVotes, "1")
    assert.equal(state.ballot.yesVotes, "1")
  })

  it("rejects a double vote with the same identity and scope", async function () {
    this.timeout(120_000)
    const result = await service.vote("Ada", 2)
    const state = await service.snapshot()

    assert.equal(result.ok, false)
    assert.match(result.error, /same nullifier|reverted/i)
    assert.equal(state.ballot.totalVotes, "1")
  })

  it("accepts another registered user and counts the vote", async function () {
    this.timeout(120_000)
    const result = await service.vote("Grace", 2)
    const state = await service.snapshot()

    assert.equal(result.ok, true)
    assert.equal(result.offchainVerified, true)
    assert.equal(state.ballot.totalVotes, "2")
    assert.equal(state.ballot.noVotes, "1")
  })

  it("rejects a non-member proof against the on-chain group root", async function () {
    this.timeout(120_000)
    const result = await service.vote("Mallory", 1, { nonMember: true })
    const state = await service.snapshot()

    assert.equal(result.ok, false)
    assert.equal(result.offchainVerified, true)
    assert.match(result.error, /MerkleTreeRoot|InvalidProof|reverted/i)
    assert.equal(state.ballot.totalVotes, "2")
  })

  it("rejects a proof whose public message was tampered", async function () {
    this.timeout(120_000)
    const result = await service.vote("Linus", 1, { tamperMessage: 2 })
    const state = await service.snapshot()

    assert.equal(result.ok, false)
    assert.equal(result.offchainVerified, false)
    assert.match(result.error, /WrongProofMessage|reverted/i)
    assert.equal(state.ballot.totalVotes, "2")
  })

  it("rejects a proof for the wrong scope before accepting side effects", async function () {
    this.timeout(120_000)
    const result = await service.vote("Mina", 1, { tamperScope: 777 })
    const state = await service.snapshot()

    assert.equal(result.ok, false)
    assert.equal(result.offchainVerified, false)
    assert.match(result.error, /WrongProofScope|reverted/i)
    assert.equal(state.ballot.totalVotes, "2")
  })
})
