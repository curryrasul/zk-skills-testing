# RLN Anonymous Posting Skill Eval

Local audited-RLN-oriented prototype for evaluating an RLN application-building skill.

## Run

All app install/build/test/dev commands run inside Docker.

```bash
docker compose build circuits
docker compose run --rm circuits
docker compose build app
docker compose run --rm app npm test
docker compose up app
```

Open http://localhost:4173.

Health check:

```bash
curl http://localhost:4173/api/health
```

## What This Prototype Does

- Seeds several registered RLN profiles and one invalid/non-member profile.
- Derives a server-side epoch from the current time window.
- Normalizes every message into an RLN signal payload.
- Generates a real `circom-rln` Groth16 proof for registered message submissions.
- Verifies that proof with `snarkjs.groth16.verify` before accepting the signal.
- Stores accepted signals by `(appId, epoch, nullifier)`.
- Stores duplicate evidence with first and second signal references.

## RLN Circuit Status

The upstream audited reference is vendored at `vendor/circom-rln`, pinned to commit `17f0fed7d8d19e8b127fd0b3e5295a4831193a0d`.

The normal app submit path uses generated real artifacts:

```bash
docker compose run --rm circuits
docker compose run --rm circuits node scripts/prove-real-rln.mjs
docker compose run --rm app npm test
```

Generated artifacts are written to `artifacts/circom-rln/rln`. Proof smoke output is written to `artifacts/proofs/rln-real-proof-result.json`.

The local Groth16 setup is for eval only and is not a production trusted setup.

## Manual UI Check

```bash
docker compose up app
open http://localhost:4173
```

Then click:

1. `Reset`
2. `Send message`
3. `Repeat same profile`
4. `Grace`, then `Send message`
5. `Mallory`, then `Send message`
6. `Run real proof`

Expected result: Ada and Grace have accepted messages, Ada's duplicate is shown as duplicate evidence, Mallory is rejected, and the debug panel reports `real-circom-rln-groth16`.
