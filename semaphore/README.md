# Semaphore Voting Eval

This directory contains a local Semaphore V4 voting dapp/harness built for skill evaluation.

It uses real Semaphore identities, real group commitments, real proof generation, the official `SemaphoreVerifier` and `Semaphore` contracts from `@semaphore-protocol/contracts`, and a local `AnonymousVoting` contract that validates proofs and relies on Semaphore nullifier storage for double-vote prevention.

## Run With Docker

From this directory:

```bash
docker compose build test
docker compose run --rm test
docker compose up app
```

Then open:

```text
http://localhost:4184
```

The app starts a local Hardhat chain inside the Node process, deploys:

- `PoseidonT3`;
- `SemaphoreVerifier`;
- `Semaphore`;
- `AnonymousVoting`.

It registers four voters on-chain: Ada, Grace, Linus, and Mina. Mallory is intentionally not registered.

## Local Notes

The native macOS `npm test` path failed in this environment because Hardhat's native `solidity-analyzer` binary hit a code-signature error under local Node 24. Docker uses the cached `node:22-alpine` image and passed.

## What To Try In The UI

- Ada / YES / Valid member proof: accepted.
- Ada / NO / Valid member proof: rejected as a duplicate nullifier.
- Grace / NO / Valid member proof: accepted.
- Mallory / YES / Non-member proof: rejected because the proof root is not part of the on-chain group.
- Linus / YES / Tampered message: rejected before acceptance.
- Mina / YES / Wrong scope: rejected before acceptance.

## Reports

See:

- `reports/semaphore-skill-eval.md`;
- `reports/commands.md`;
- `reports/decisions.md`;
- `reports/worklog.md`.
