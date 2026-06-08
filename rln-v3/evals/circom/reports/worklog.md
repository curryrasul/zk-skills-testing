# Worklog

## 2026-06-07

- Read the local `rln` skill routing layer.
- Read `references/rln-implementation.md`, `references/rln-v3.md`, and `references/rln-audited.md`.
- Read the previous audited RLN eval report, decisions, worklog, and command log for comparison.
- Confirmed the testing repository was clean before creating `rln-v3`.
- Checked upstream `Rate-Limiting-Nullifier/rln-v3` and found current `main` at `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`.
- Created `/Users/agentrasul/projects/zk-skills-testing/rln-v3`.
- Cloned upstream `rln-v3`, pinned it to `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`, copied the needed eval inputs, and later removed the full clone from the eval tree to avoid confusing it with a third eval path.
- Inspected upstream root README, `node` README/package/proof benchmark files, `browser` README/package/proof helpers, Circom circuit/test files, and Noir circuit/package/readme files.
- Checked current npm package reality for Semaphore V4, zk-kit, and Poseidon helper packages.
- Copied the upstream depth-2 RLN V3 `.wasm` and `.zkey` artifacts into `app/artifacts`.
- Adapted the upstream browser proof helpers into plain Node ESM files under `app/src/proof`.
- Built `app/src/rln-v3-service.js` with:
  - deterministic test profiles;
  - registered rate-commitment group;
  - server-derived scope/external-nullifier;
  - real RLN V3 proof generation;
  - real RLN V3 proof verification;
  - registered root validation;
  - duplicate evidence by `(appId, epoch, nullifier)`;
  - negative cases for non-member, wrong epoch, wrong message, tampered proof, and out-of-range message id.
- Built a minimal browser UI and API server.
- Added Dockerfile, Compose workflow, README, test script, and scenario script.
- First test run exposed a dynamic-depth integration issue for a LeanIMT proof with fewer siblings than the depth-2 artifact expected.
- Fixed the harness to use the depth-2 artifact consistently while preserving the circuit's separate `merkleProofLength`.
- Replaced Node's built-in test runner with an assert-based test script because SNARK runtime handles kept the built-in runner alive after success/failure.
- Added explicit successful exit to the scenario script for the same reason.
- Final Docker build, test, and scenario commands exited with code 0.
- Ran `npm audit` inside Docker and recorded the dependency advisories.
- Started the app at `http://localhost:4184`.
- Browser QA clicked `Run Scenario` and verified `accepted=3`, `duplicates=1`, `rejected=4`, `ok=true`, `unknown-root`, `invalid-proof`, and `proofVerified=true`.
- Browser screenshot capture timed out for both full-page and viewport captures; recorded DOM/browser-state evidence instead.
