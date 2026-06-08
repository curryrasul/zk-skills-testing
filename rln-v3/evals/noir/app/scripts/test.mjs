import assert from "node:assert/strict"
import { createService } from "../src/noir-rln-service.js"

const service = createService()
const scenario = await service.runScenario()

assert.equal(scenario.ok, true)
assert.deepEqual(
  scenario.checks.map((check) => check.ok),
  scenario.checks.map(() => true)
)
assert.equal(scenario.state.counts.accepted, 3)
assert.equal(scenario.state.counts.duplicates, 1)
assert.equal(scenario.state.counts.rejected, 3)
assert.equal(scenario.cases.adaFirst.payload.proofEngine.prover, "bb prove")
assert.equal(scenario.cases.adaFirst.payload.proofEngine.verifier, "bb verify")
assert.equal(scenario.cases.adaFirst.payload.proofVerified, true)
assert.equal(scenario.cases.tamperedProof.payload.proofVerified, false)

console.log(JSON.stringify({
  ok: true,
  checks: scenario.checks,
  verifierMode: scenario.state.verifierMode,
  counts: scenario.state.counts
}, null, 2))
