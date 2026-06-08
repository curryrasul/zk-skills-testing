# RLN V3 Path Comparison

## Summary

Both RLN V3 paths now have local eval evidence:

- `evals/circom`: app-facing Circom/Groth16 path with a small Dockerized Node UI/API harness.
- `evals/noir`: app-facing Noir/Barretenberg path with a small Node UI/API harness plus Dockerized compile/test/prove/verify lifecycle fixtures.

Neither path should be described as production-ready. Both can demonstrate real proof generation and verification under pinned eval conditions.

## Circom Path

Location: `evals/circom`

Strengths:

- Closest to an app integration today.
- Has JS proof helper shape from upstream `browser/proof`.
- Supports a browser/manual QA surface.
- Demonstrates real app acceptance checks: message/scope/root validation, verifier gate, duplicate evidence.

Limitations:

- Uses upstream checked-in benchmark artifacts.
- Still an eval harness, not production trusted setup or contract integration.
- Dependency audit reports current moderate/high advisories.

Recommended skill role:

- Main RLN V3 app-prototype route today.
- Must warn that app acceptance requires root/message/scope checks in addition to `verifyProof`.

## Noir Path

Location: `evals/noir`

Strengths:

- Upstream Noir circuit can run end to end with pinned toolchain.
- `nargo test`, `compile`, `execute`, `bb prove`, `bb write_vk`, and `bb verify` pass.
- Lifecycle fixture shows duplicate nullifier, new scope, unknown root, invalid message id, and tampered proof nonzero behavior.
- Has a browser/UI/API app harness now.
- The app harness submits messages through real `nargo execute`, `bb prove`, `bb write_vk`, and `bb verify`.
- Browser QA clicked the UI scenario and observed `accepted=3`, `duplicates=1`, `rejected=3`.

Limitations:

- Requires legacy-compatible toolchain: `nargo 1.0.0-beta.3`, `bb 0.82.2`.
- Fails under `nargo 1.0.0-beta.10` due dependency/API drift.
- No app-facing Noir JS helper comparable to Circom browser proof helpers was found; the app shells out to CLI tooling inside Docker instead.
- The eval uses explicit profile/root registration fixtures around the upstream circuit, not a production registration server or on-chain group.
- Barretenberg `bb verify` segfaulted on one binary-corrupted proof instead of returning a graceful invalid-proof result.

Recommended skill role:

- Real app-prototype route for Noir-specific evaluation when Dockerized CLI proving is acceptable.
- Not the default app-integration route unless the user specifically asks for Noir or can accept pinned legacy tooling and slower CLI proofs.

## Skill Update Recommendations

Add separate V3 subsections:

- `RLN V3 Circom app prototype`;
- `RLN V3 Noir app prototype over CLI proof engine`.

For Circom, add:

- rate-commitment tree guidance;
- explicit artifact-depth vs LeanIMT proof-length guidance;
- app acceptance checks after proof verification.

For Noir, add:

- tested Dockerfile/toolchain pair;
- warning that newer Nargo breaks current upstream dependencies;
- fixture lifecycle script;
- app harness pattern that shells out to `nargo` and `bb`;
- explanation that Noir proof verification is real, but app integration still needs external root/scope/message/nullifier policy.

Default recommendation:

- If user asks generally for RLN and not V3, keep audited RLN v2 as the stable route.
- If user asks for RLN V3 app prototype, use Circom first.
- If user asks for RLN V3 Noir, use the Noir Dockerized app/proof path and pin versions.
