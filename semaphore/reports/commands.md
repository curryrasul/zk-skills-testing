# Commands

This file records the main reproducibility commands used for the Semaphore eval.

## Skill And Prior Eval Reading

The eval read the local Semaphore skill and implementation card from the companion
`zk-skills` checkout, plus the existing RLN eval reports in this repository for
report style and standards. Absolute workstation paths are intentionally omitted
from this public report.

## Package Reality Checks

```bash
npm view @semaphore-protocol/core version dist-tags --json
npm view @semaphore-protocol/contracts version dist-tags --json
npm view @semaphore-protocol/proof version dist-tags --json
```

Observed latest versions on 2026-06-09:

```json
{
  "@semaphore-protocol/core": "4.14.2",
  "@semaphore-protocol/contracts": "4.14.2",
  "@semaphore-protocol/proof": "4.14.2"
}
```

Package inspection:

```bash
find node_modules/@semaphore-protocol/contracts -maxdepth 3 -type f
sed -n '1,260p' node_modules/@semaphore-protocol/contracts/Semaphore.sol
sed -n '1,220p' node_modules/@semaphore-protocol/contracts/interfaces/ISemaphore.sol
sed -n '1,220p' node_modules/@semaphore-protocol/contracts/base/SemaphoreVerifier.sol
```

Important observed package detail: Solidity files are published at `node_modules/@semaphore-protocol/contracts/Semaphore.sol` and `node_modules/@semaphore-protocol/contracts/interfaces/ISemaphore.sol`, not under a nested `contracts/` directory.

## Docker Build And Test

Run from `semaphore/`:

```bash
docker compose build test
docker compose run --rm test
```

Final result:

```text
Compiled 13 Solidity files successfully (evm target: paris).

Semaphore anonymous voting lifecycle
  registers real identity commitments on-chain with a matching off-chain group root
  generates and verifies a real member proof off-chain
  accepts a valid anonymous vote through the real Semaphore contract
  rejects a double vote with the same identity and scope
  accepts another registered user and counts the vote
  rejects a non-member proof against the on-chain group root
  rejects a proof whose public message was tampered
  rejects a proof for the wrong scope before accepting side effects

8 passing (2s)
```

## App Run And Checks

```bash
docker compose up app
curl -s http://localhost:4184/api/state
```

The app listened on:

```text
http://localhost:4184
```

Browser QA drove visible UI controls for:

- Ada valid YES vote;
- Ada duplicate NO attempt;
- Grace valid NO vote;
- Mallory non-member YES attempt.

Final browser-visible state:

```json
{
  "yes": "1",
  "no": "1",
  "total": "2",
  "accepted": 2,
  "rejected": 2,
  "rootMatches": true
}
```

## Observed Local/Docker Issues

`npm test` on the host macOS runtime failed before compiling Solidity:

```text
ERR_DLOPEN_FAILED
@nomicfoundation/solidity-analyzer-darwin-arm64
code signature ... not valid for use in process
```

Docker Hub metadata lookup for `node:24-bookworm-slim` timed out:

```text
failed to solve: DeadlineExceeded: context deadline exceeded
```

The Dockerfile was switched to locally cached `node:22-alpine`, which built and passed tests.

Browser screenshot capture timed out for both full-page and viewport screenshots:

```text
Timed out running CDP command "Page.captureScreenshot"
```

Browser DOM interaction and `/api/state` checks still verified the visible app flow.
