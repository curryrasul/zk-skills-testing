# RLN Skill Eval Report

## What Was Built

A local audited-RLN-oriented anonymous posting prototype was created under `rln/`.

The prototype includes:

- frontend and backend/local service;
- Docker Compose app workflow;
- Dockerized Circom/snarkjs artifact workflow;
- several registered profiles and one invalid/non-member profile;
- current epoch display;
- profile switching;
- anonymous message submission;
- duplicate detection by `(appId, epoch, nullifier)`;
- duplicate evidence storage;
- real audited `circom-rln` artifact generation;
- real Groth16 proof generation and verification in normal message submission;
- real proof smoke path;
- browser QA report.

## Final App Structure

```text
rln/
  app/
    package.json
    src/
      real-rln-proof.js
      rln-service.js
      server.js
      public/
        index.html
        styles.css
        app.js
    tests/
      rln-service.test.js
  artifacts/
    circom-rln/rln/
      circuit.wasm
      final.zkey
      verification_key.json
      circuit.config.toml
    proofs/
      rln-real-proof-result.json
    ptau/
      powersOfTau28_local_14.ptau
  docker/
    Dockerfile
    Dockerfile.circuits
  reports/
    browser-qa.png
    commands.md
    decisions.md
    rln-skill-eval.md
    worklog.md
  scripts/
    build-real-rln-artifacts.sh
    prove-real-rln.mjs
  vendor/
    circom-rln/
  compose.yaml
  Makefile
  README.md
```

## Commands And Results

App build/test/run:

```bash
docker compose build app
docker compose run --rm app npm test
docker compose up app
```

Circuit artifact generation:

```bash
docker compose build circuits
docker compose run --rm circuits
```

Real proof smoke:

```bash
docker compose run --rm circuits node scripts/prove-real-rln.mjs
curl -s -X POST http://localhost:4173/api/real-proof-smoke
```

Final app tests passed after clean artifact regeneration:

```json
{
  "ok": true,
  "checks": [
    { "name": "valid first message accepted with Groth16 proof", "ok": true },
    { "name": "duplicate in same epoch detected", "ok": true },
    { "name": "same identity in new epoch accepted", "ok": true },
    { "name": "different users can each post once in same epoch", "ok": true },
    { "name": "switching active profiles works", "ok": true },
    { "name": "non-member or invalid profile rejected", "ok": true },
    { "name": "payload normalization", "ok": true },
    { "name": "duplicate evidence stores first and second signal references", "ok": true }
  ]
}
```

Real proof result:

```json
{
  "verified": true,
  "publicSignals": {
    "y": "15691862912632929053691682318154505929968758207130824002338306396008404324762",
    "root": "13423292482904974105548217073384754597973170522478645136249662618254410236852",
    "nullifier": "937919414352257883819248024686946844113634315690980752717105167165183899217"
  }
}
```

## Real RLN / Circuit Work

The upstream audited reference is vendored at `vendor/circom-rln`, pinned to commit `17f0fed7d8d19e8b127fd0b3e5295a4831193a0d`.

Inspected upstream files:

- `README.md`;
- `circuits/rln.circom`;
- `circuits/utils.circom`;
- `circuits/withdraw.circom`;
- `test/rln.test.ts`;
- `test/utils.ts`;
- `test/configs.ts`;
- `test/withdraw.test.ts`;
- `scripts/build-circuits.sh`;
- `scripts/install-circom.sh`;
- `package.json`;
- `.github/workflows/test.yml`.

Generated real artifacts:

- `artifacts/circom-rln/rln/circuit.wasm`;
- `artifacts/circom-rln/rln/final.zkey`;
- `artifacts/circom-rln/rln/verification_key.json`;
- `artifacts/circom-rln/rln/circuit.config.toml`;
- `artifacts/ptau/powersOfTau28_local_14.ptau`.

The circuit compiled with:

- 5,820 non-linear constraints;
- 2 public inputs: `x`, `externalNullifier`;
- 3 public outputs: `y`, `root`, `nullifier`;
- 43 private inputs.

## What Is Real Vs Not Production

Real:

- Circom v2.1.5 runs inside Docker.
- `rln.circom` compiles inside Docker.
- Local eval ptau is generated inside Docker.
- Groth16 setup generates `final.zkey`.
- `verification_key.json` is exported.
- `groth16.fullProve` generates a real proof.
- `groth16.verify` verifies it successfully.
- Normal `POST /api/messages` registered submissions generate real Groth16 proofs.
- The backend verifies every registered message proof before accepting the signal.
- The Merkle root and Merkle path are computed from real Poseidon commitments for seeded registered users.
- Duplicate detection uses the real RLN nullifier from the verified proof output.
- Same identity in a new epoch produces a new valid signal.
- Multiple registered users can post once in the same epoch.
- Invalid/non-member Mallory is rejected before acceptance.
- Running app exposes `POST /api/real-proof-smoke`, which returns `verified: true`.
- UI has a `Run real proof` button; Browser DOM QA observed `Real RLN proof verified: true`, `groth16`, and real artifact paths.

Not production-grade:

- The local Groth16 setup is eval-only, not a production trusted setup.
- Test identities/secrets are seeded server-side for deterministic local eval.
- No on-chain registration, contract integration, slashing, relayer privacy, or metadata privacy is claimed.
- No production key ceremony or artifact provenance workflow is claimed beyond the pinned audited source commit and local Docker build.

## Browser QA

Browser QA passed for the real app flow using UI clicks:

- Ada first message accepted after real proof generation and verification;
- Ada second message in same epoch creates duplicate evidence from the real nullifier;
- Grace can post once in the same epoch after real proof verification;
- Mallory invalid/non-member is rejected;
- debug/evidence panels are readable.

Observed app state:

```json
{
  "acceptedCount": 2,
  "duplicateCount": 1,
  "rejectedCount": 1,
  "hasAdaAccepted": true,
  "hasGraceAccepted": true,
  "hasMalloryRejected": true,
  "duplicateHasRefs": true,
  "verifierMode": "real-circom-rln-groth16"
}
```

The Browser plugin could click the UI through DOM-CUA, but text entry and screenshot capture were unreliable in this environment because the Browser virtual clipboard / screenshot path timed out. The tested UI flow therefore used the app's default message by clicking real page controls, not direct API calls.

Browser DOM QA also passed for real proof:

- `Real RLN proof verified: true`;
- `groth16`;
- `/workspace/artifacts/circom-rln/rln/circuit.wasm`;
- `/workspace/artifacts/circom-rln/rln/final.zkey`;
- `/workspace/artifacts/circom-rln/rln/verification_key.json`.

Screenshot capture timed out during the real-proof UI step, but DOM QA, live API QA, and Docker proof command all confirmed the real proof path.

## Docker Issue Explanation

Earlier agent-side Docker pulls failed at registry metadata lookup, even for `alpine` and `busybox`. After the operator successfully ran Docker pulls, the shared Docker daemon/cache contained `node:22-alpine`; then the agent-side build/test/run commands worked. The likely cause was a transient Docker registry/network/metadata path issue, not a project Dockerfile issue.

## Skill Findings

Where `rln` helped:

- correct audited route selection;
- app payload vocabulary;
- duplicate detection model;
- warning not to treat duplicate rejection as slashing;
- warning not to log live private secrets.

Where `rln` was insufficient:

- no audited `circom-rln` Docker recipe;
- no local ptau/zkey generation guide;
- no exact `rln.circom` input fixture;
- no Node `snarkjs.groth16.fullProve/verify` template;
- no guidance for wiring real proof generation into app message submission.

Recommended additions to the RLN skill:

- `references/audited-circom-rln-docker.md`;
- `references/audited-circuit-inputs.md`;
- `references/zkey-ptau-local-generation.md`;
- `templates/audited-node-prototype/`;
- `templates/fixtures/rln-signals.json`;
- `references/troubleshooting.md`.

## Manual Verification Commands

```bash
cd rln
docker compose build circuits
docker compose run --rm circuits
docker compose build app
docker compose run --rm app npm test
docker compose up app
```

Manual UI steps:

1. Open `http://localhost:4173`.
2. Click `Reset`.
3. Click `Send message`.
4. Click `Repeat same profile`.
5. Click `Grace`, then `Send message`.
6. Click `Mallory`, then `Send message`.
7. Click `Run real proof`.

Expected UI state:

- accepted Ada and Grace messages;
- duplicate evidence for Ada in the same epoch;
- rejected Mallory signal;
- debug panel `verifierMode: real-circom-rln-groth16`;
- real proof panel showing `verified: true` and `groth16`.

## Completion Check

- Files were created only inside this evaluation repository.
- The source skill was inspected but not modified.
- Docker Desktop was used.
- No host-level app `npm install`, `npm test`, `cargo`, `circom`, or `snarkjs` commands were used.
- App tests passed in Docker after clean artifact regeneration.
- Real Groth16 proof generated and verified in Docker.
- Normal message submission path now uses real proof generation and verification.
- App runs at `http://localhost:4173`.
- Browser QA passed for app flow by UI clicks.
- Browser/API/Docker proof checks passed for real proof smoke.
