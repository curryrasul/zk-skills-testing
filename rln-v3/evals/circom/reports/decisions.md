# Decisions

- Selected RLN V3 because the prompt explicitly requested the V3 / Semaphore V4 / Noir route.
- Selected the Circom proof path for the runnable harness because upstream V3 already ships browser proof helpers, verification keys, and depth-indexed `.wasm` / `.zkey` artifacts.
- Did not use Noir for the runnable harness. The Noir circuit was inspected, but the smallest honest app path was the upstream Circom Groth16 helper path.
- Pinned upstream `Rate-Limiting-Nullifier/rln-v3` at commit `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`.
- Removed the full upstream clone from the eval directory after recording provenance in `../../UPSTREAM.md`. The runnable app keeps only the depth-2 artifacts and helper code it needs under `app/`.
- Used Docker for app install, build, test, and run. No host app-level npm/cargo/circom/snarkjs install was required.
- Used Semaphore V4 `Identity` and `Group` from `@semaphore-protocol/core@4.14.2`.
- Built the membership tree from RLN V3 rate commitments, not plain identity commitments: `rateCommitment = Poseidon(identityCommitment, userMessageLimit)`.
- Passed an explicit Merkle proof into the adapted upstream `generateProof` helper instead of passing a group of identity commitments.
- Required server-side root validation against the registered rate-commitment tree before accepting a signal.
- Treated `scope` as the RLN app's epoch-bound external-nullifier equivalent and derived it server-side from `(appId, rlnIdentifier, epoch)`.
- Used `messageId = 0` and `userMessageLimit = 1` to test the one-message-per-epoch RLN lifecycle.
- Used a fixed depth-2 artifact because the local registered group has three members. LeanIMT proof length can be shorter than the artifact depth, so the harness passes proof length separately and pads missing siblings.
- Did not claim production readiness. This is a local eval harness with deterministic test identities and checked-in eval artifacts, not a staking/slashing/contract/relayer deployment.
- Did not edit `/Users/agentrasul/projects/zk-skills`.
- Did not push to GitHub.
