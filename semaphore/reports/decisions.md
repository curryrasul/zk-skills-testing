# Decisions

- Built a voting dapp/harness because anonymous voting is the canonical Semaphore pattern and directly exercises scope, message, nullifier, membership, and proof verification.
- Used Semaphore V4 packages pinned by npm lockfile at `4.14.2`.
- Used `@semaphore-protocol/core` for `Identity`, `Group`, `generateProof`, and `verifyProof`.
- Used official `@semaphore-protocol/contracts` Solidity for `SemaphoreVerifier`, `Semaphore`, and `ISemaphore`.
- Added local `AnonymousVoting.sol` instead of using a mock server counter. It checks choice/message/scope, calls `semaphore.validateProof(groupId, proof)`, and only increments vote counts after validation succeeds.
- Used a local Hardhat chain in Docker instead of Anvil because `anvil` was not installed on the host and Docker already provided a reproducible Node/Hardhat workflow. This still deploys and exercises real smart contracts on a local chain.
- Deployed and linked `PoseidonT3` explicitly because the official `Semaphore` contract artifact requires that library.
- Included `contracts/OfficialSemaphoreImports.sol` so Hardhat emits deployable artifacts for official package contracts.
- Kept test identities deterministic for reproducible eval. Private identity exports are not written to reports or repo files.
- Treated Mallory's non-member case as a proof generated against a different off-chain group. The proof is cryptographically valid for that alternate root, and the on-chain Semaphore contract rejects it because the root is not part of the registered group.
- Kept the UI simple and technical. The purpose is lifecycle evidence, not product polish.
- Did not edit the companion `zk-skills` source-skill checkout.
- Did not push to GitHub.
