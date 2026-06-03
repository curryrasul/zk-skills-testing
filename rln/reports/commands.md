# Commands

This file records the main reproducibility commands used for the RLN eval.

## Setup And Inspection

```bash
docker info --format '{{.ServerVersion}} {{.OperatingSystem}}'
git ls-remote https://github.com/Rate-Limiting-Nullifier/circom-rln.git HEAD
git clone --depth 1 https://github.com/Rate-Limiting-Nullifier/circom-rln.git rln/vendor/circom-rln
```

The vendored `circom-rln` source is pinned in the report to the audited commit used for the eval.

## Docker Build And Test

Run from `rln/`:

```bash
docker compose build circuits
docker compose run --rm circuits
docker compose build app
docker compose run --rm app npm test
docker compose up app
```

Health and proof-smoke checks:

```bash
curl -s http://localhost:4173/api/health
curl -s -X POST http://localhost:4173/api/real-proof-smoke
```

Clean artifact regeneration check:

```bash
rm -rf artifacts/circom-rln artifacts/proofs artifacts/ptau
docker compose run --rm circuits
docker compose run --rm app npm test
```

## Observed Docker Issue

An early build attempt timed out while Docker was loading base-image metadata from Docker Hub:

```text
failed to solve: DeadlineExceeded: context deadline exceeded
```

After the required base images were available locally, the Compose build, tests, and app startup succeeded.

## Final App Test Result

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

## Real Proof Result

```text
groth16 fullProve + verify returned "verified": true
artifacts/circom-rln/rln/circuit.wasm
artifacts/circom-rln/rln/final.zkey
artifacts/circom-rln/rln/verification_key.json
```
