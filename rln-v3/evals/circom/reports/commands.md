# Commands

This file records the main reproducibility commands used for the RLN V3 eval.

## Source Inspection

Run from `/Users/agentrasul/projects/zk-skills-testing`:

```bash
git ls-remote https://github.com/Rate-Limiting-Nullifier/rln-v3.git HEAD 'refs/heads/*'
git clone https://github.com/Rate-Limiting-Nullifier/rln-v3.git /tmp/rln-v3-upstream
git -C /tmp/rln-v3-upstream checkout 761dbd13b28cdc542dbf6767e2935ac0abb2e49b
git -C /tmp/rln-v3-upstream rev-parse HEAD
```

The full clone is not kept in the final eval tree. Provenance is preserved in `/Users/agentrasul/projects/zk-skills-testing/rln-v3/UPSTREAM.md`.

Observed current `main` commit:

```text
761dbd13b28cdc542dbf6767e2935ac0abb2e49b
```

Package reality checks:

```bash
npm view @semaphore-protocol/core version dist-tags --json
npm view @zk-kit/artifacts version dist-tags --json
npm view @zk-kit/utils version dist-tags --json
npm view @zk-kit/lean-imt version dist-tags --json
npm view poseidon-lite@0.3.0 exports main types --json
```

Observed:

- `@semaphore-protocol/core` latest: `4.14.2`;
- `@zk-kit/artifacts` latest: `2.0.1`;
- `@zk-kit/utils` latest: `1.4.1`;
- `@zk-kit/lean-imt` latest: `2.2.4`;
- `poseidon-lite` exports `poseidon1` through `poseidon16`.

## Docker Build, Test, Scenario

Run from `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/circom`:

```bash
docker compose build app
docker compose run --rm app npm test
docker compose run --rm app npm run scenario
docker compose up app
```

Final `docker compose build app` result:

```text
Image rln-v3-app Built
```

Final `docker compose run --rm app npm test` result:

```json
{
  "ok": true,
  "checks": [
    { "name": "registered Ada first signal accepted", "ok": true },
    { "name": "same profile duplicate in same epoch detected by nullifier", "ok": true },
    { "name": "different registered profile accepted in same epoch", "ok": true },
    { "name": "same profile accepted in a new epoch", "ok": true },
    { "name": "non-member proof verifies but is rejected by unknown root", "ok": true },
    { "name": "wrong epoch rejected before acceptance", "ok": true },
    { "name": "wrong message rejected before acceptance", "ok": true },
    { "name": "tampered proof rejected", "ok": true },
    { "name": "messageId outside userMessageLimit fails proof generation", "ok": true },
    { "name": "normalized payload has expected RLN V3 app boundary", "ok": true }
  ]
}
```

The visible line below is expected in the out-of-range `messageId` negative case:

```text
ERROR:  4 Error in template RLN_232 line: 53
```

It corresponds to the circuit assertion for `messageId < userMessageLimit`.

Final `docker compose run --rm app npm run scenario` result:

```json
{
  "ok": true,
  "counts": {
    "accepted": 3,
    "duplicates": 1,
    "rejected": 4
  },
  "outOfRangeError": "Error: Assert Failed. Error in template RLN_232 line: 53\n"
}
```

## Health And Browser QA

With the app running:

```bash
curl -s http://localhost:4184/api/health
```

Observed:

```json
{
  "ok": true,
  "verifierMode": "real-rln-v3-circom-groth16"
}
```

Browser QA opened `http://localhost:4184/`, clicked `Run Scenario`, and observed:

```json
{
  "accepted": "3",
  "duplicates": "1",
  "rejected": "4",
  "resultIncludesOk": true,
  "resultIncludesUnknownRoot": true,
  "resultIncludesInvalidProof": true,
  "stateIncludesProofVerified": true,
  "verifier": "real-rln-v3-circom-groth16 | root 980096821097066486..."
}
```

Screenshot capture through the Browser backend timed out twice, so the final visual evidence is DOM/browser-state evidence rather than a saved PNG.

## Dependency Audit

Run from `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/circom`:

```bash
docker compose run --rm app npm audit --omit=dev --audit-level=moderate
```

Observed exit code: `1`.

Main findings:

- `snarkjs <=0.6.11` high severity advisory appears transitively through `circom_tester` / `circomkit` / `@zk-kit/artifacts` / Semaphore packages. The app directly pins `snarkjs` to `0.7.6`, but the transitive advisory remains.
- `underscore <=1.13.7` high severity advisory appears through `jsonpath` / `bfj`.
- `ws 8.0.0 - 8.20.0` moderate severity advisory appears through `ethers`.
- Total reported: `15 vulnerabilities (7 moderate, 8 high)`.
