import assert from "node:assert/strict"
import { createService } from "../src/rln-v3-service.js"

const scenarioService = createService()
const scenario = await scenarioService.runScenario()

assert.equal(scenario.ok, true)
assert.deepEqual(
  scenario.checks.map((check) => check.ok),
  scenario.checks.map(() => true)
)
assert.equal(scenario.state.counts.accepted, 3)
assert.equal(scenario.state.counts.duplicates, 1)
assert.equal(scenario.state.counts.rejected, 4)

const shapeService = createService()
const { payload, result } = await shapeService.submitMessage({
  profileId: "ada",
  message: "payload shape",
  epoch: "epoch-shape"
})

assert.equal(result.accepted, true)
assert.equal(payload.appId, "zk-skills-testing-rln-v3")
assert.equal(payload.epoch, "epoch-shape")
assert.equal(typeof payload.rlnIdentifier, "string")
assert.equal(payload.externalNullifier, payload.proof.scope)
assert.equal(payload.messageId, "0")
assert.equal(payload.userMessageLimit, "1")
assert.equal(payload.share.y, payload.proof.y)
assert.equal(payload.nullifier, payload.proof.nullifier)
assert.equal(payload.merkleTreeRoot, shapeService.groupRoot)
assert.equal(result.signal.proofVerified, true)

console.log(JSON.stringify({
  ok: true,
  checks: scenario.checks.concat([
    { name: "normalized payload has expected RLN V3 app boundary", ok: true }
  ])
}, null, 2))

process.exit(0)

