# Worklog

## 2026-06-02

- Read the supplied eval instructions.
- Confirmed Docker Desktop is available with server version 29.5.2.
- Read the local RLN skill instructions.
- Routed to audited RLN, then read `references/rln-audited.md` and `references/rln-implementation.md`.
- Cloned `Rate-Limiting-Nullifier/circom-rln` into `vendor/circom-rln`.
- Inspected upstream README, `circuits/rln.circom`, `test/rln.test.ts`, `test/utils.ts`, `scripts/build-circuits.sh`, and `package.json`.
- Built an audited-route app prototype, then replaced the initial mock verifier with real `circom-rln` Groth16 proof generation and verification.
- Continued the eval and re-audited Docker state: only `hello-world` was cached locally, no Node/Alpine/Busybox runtime image was available.
- Tried alternative image sources and small images; pulls for Node, Busybox, and Alpine hung or timed out.
- Simplified the Dockerfile to remove `npm install` because the app has no npm dependencies.
- Added `/api/health` for future container/browser sanity checks.
- After the operator successfully pulled Docker images, confirmed `node:22-alpine` and `alpine:3.20` were available locally.
- `docker compose build` succeeded.
- `docker compose run --rm app npm test` passed all 8 tests.
- `docker compose up app` started the app on `http://localhost:4173`.
- Browser QA completed the Ada accepted, Ada duplicate, Grace accepted, and Mallory rejected flow.
- Saved Browser QA screenshot to `reports/browser-qa.png`.
- Added a Dockerized real Circom/snarkjs workflow with `docker/Dockerfile.circuits` and compose service `circuits`.
- Built Circom v2.1.5 inside Docker.
- Generated local eval ptau and real RLN artifacts: `circuit.wasm`, `final.zkey`, and `verification_key.json`.
- Added `scripts/prove-real-rln.mjs`; it generated a real Groth16 proof and verified it with `verified: true`.
- Added app backend endpoint `POST /api/real-proof-smoke` and UI button `Run real proof`.
- Browser DOM QA confirmed `Real RLN proof verified: true`, `groth16`, and real artifact paths were visible in the running app.
- Rewired the normal `POST /api/messages` submit path so registered profiles generate a real proof, backend verification calls `groth16.verify`, same-epoch duplicates are detected by the real nullifier, epoch changes produce a new accepted signal, and non-member Mallory is rejected.
- Deleted generated artifacts and regenerated `artifacts/circom-rln`, `artifacts/proofs`, and `artifacts/ptau` from scratch inside Docker.
- Reran `docker compose run --rm app npm test`; all 8 real flow checks and the standalone proof smoke passed.
