# Worklog

## 2026-06-09

- Read the local Semaphore skill from the companion `zk-skills` checkout.
- Read the Semaphore V4 implementation card from the companion `zk-skills` checkout.
- Read prior RLN eval reports for report structure and standards.
- Confirmed Docker Desktop server version `29.5.2`.
- Confirmed host Node `v24.14.0` and npm `11.15.0`.
- Checked current npm versions for `@semaphore-protocol/core`, `@semaphore-protocol/contracts`, and `@semaphore-protocol/proof`; all latest tags were `4.14.2`.
- Installed Semaphore, Hardhat, Ethers, and Express dependencies under `semaphore/`.
- Inspected official package Solidity and confirmed contracts are published at package root paths.
- Confirmed a quick Semaphore proof could be generated and verified with `Identity`, `Group`, `generateProof`, and `verifyProof`.
- Created `AnonymousVoting.sol` to register commitments, validate proofs through Semaphore, and count votes only after validation.
- Created a service layer that deploys `PoseidonT3`, `SemaphoreVerifier`, `Semaphore`, and `AnonymousVoting` on a local Hardhat chain.
- Created deterministic eval identities for Ada, Grace, Linus, and Mina; registered only their identity commitments on-chain.
- Added negative Mallory identity that is not registered on-chain.
- Added Docker workflow using cached `node:22-alpine` after Docker Hub metadata timed out for `node:24-bookworm-slim`.
- Added `.dockerignore` after the first image build copied a large local `node_modules` context.
- Fixed a service initialization recursion where `init()` awaited `snapshot()` and `snapshot()` awaited `init()`.
- Fixed Hardhat artifact generation for official contracts by adding `OfficialSemaphoreImports.sol`.
- Fixed official `Semaphore` deployment by explicitly deploying and linking `PoseidonT3`.
- Switched tests from Node's built-in runner to Hardhat/Mocha because the Node runner cancelled pending Hardhat async state.
- Ran final Docker test suite successfully: 8 passing.
- Started the app with `docker compose up app` on `http://localhost:4184`.
- Used Browser QA to exercise visible UI controls:
  - Ada valid YES vote accepted;
  - Ada duplicate NO attempt rejected with the same nullifier;
  - Grace valid NO vote accepted;
  - Mallory non-member YES attempt rejected because the proof root is not part of the group.
- Confirmed browser-visible final counts: YES 1, NO 1, total 2.
- Confirmed `/api/state` showed `acceptedVotes.length = 2`, `rejectedVotes.length = 2`, matching off-chain/on-chain group roots, and deployed contract addresses.
- Browser screenshot capture timed out twice, so no screenshot artifact was saved.
