# Semaphore Skill Eval Report

## What Was Built

A local Semaphore V4 anonymous voting dapp/harness was created under `semaphore/`.

The harness includes:

- official Semaphore V4 package usage;
- deterministic local voter identities;
- on-chain registration of identity commitments;
- matching off-chain `Group` root and on-chain Semaphore group root;
- real Semaphore proof generation;
- real off-chain proof verification;
- real on-chain proof verification through the official `SemaphoreVerifier` and `Semaphore` contracts;
- a local `AnonymousVoting` contract that checks message/scope and calls `semaphore.validateProof`;
- nullifier/double-vote prevention through the official Semaphore contract;
- negative cases for duplicate vote, non-member/wrong root, tampered message, and wrong scope;
- a simple browser UI and API;
- Docker build/test/app workflow.

## Final App Structure

```text
semaphore/
  contracts/
    AnonymousVoting.sol
    OfficialSemaphoreImports.sol
  docker/
    Dockerfile
  reports/
    commands.md
    decisions.md
    semaphore-skill-eval.md
    worklog.md
  src/
    public/
      app.js
      index.html
      styles.css
    semaphore-voting-service.js
    server.js
  test/
    semaphore-voting.test.cjs
  .dockerignore
  compose.yaml
  hardhat.config.cjs
  Makefile
  package-lock.json
  package.json
  README.md
```

## Commands And Results

Run from `semaphore/`:

```bash
docker compose build test
docker compose run --rm test
docker compose up app
```

Final automated result:

```text
8 passing (2s)
```

The passing tests cover:

- registered commitments produce matching off-chain and on-chain group roots;
- real member proof generation and off-chain verification;
- valid vote accepted by the real Semaphore contract path;
- double vote rejected by Semaphore nullifier reuse;
- second registered user accepted;
- non-member proof rejected because its root is not part of the on-chain group;
- tampered message rejected;
- wrong scope rejected.

## Contract And Proof Architecture

Contracts deployed on the local Hardhat chain:

- `PoseidonT3` from `poseidon-solidity`;
- `SemaphoreVerifier` from `@semaphore-protocol/contracts/base/SemaphoreVerifier.sol`;
- `Semaphore` from `@semaphore-protocol/contracts/Semaphore.sol`;
- local `AnonymousVoting`.

`AnonymousVoting` creates a Semaphore group in its constructor and becomes the group admin. Registration calls `semaphore.addMember(groupId, identityCommitment)`.

Voting flow:

1. The app creates a Semaphore `Identity`.
2. The identity commitment is registered on-chain.
3. The app reconstructs the off-chain `Group` from registered commitments.
4. `generateProof(identity, group, choice, ballotScope)` creates a real proof.
5. `verifyProof(proof)` confirms the proof off-chain.
6. `AnonymousVoting.castVote(choice, proof)` checks `proof.message == choice` and `proof.scope == ballotScope`.
7. `AnonymousVoting` calls `semaphore.validateProof(groupId, proof)`.
8. The official Semaphore contract verifies the proof and stores the nullifier.
9. Only after validation succeeds does `AnonymousVoting` increment vote counts.

## Real Vs Scaffold

Real:

- Semaphore package versions are current npm latest `4.14.2`.
- Identities and identity commitments come from `@semaphore-protocol/core`.
- Group root comes from the real Semaphore `Group` implementation.
- On-chain group root comes from the official `Semaphore` contract.
- Proofs come from real `generateProof`.
- Off-chain verification uses real `verifyProof`.
- On-chain verification uses real official `SemaphoreVerifier`.
- Double-vote prevention uses the official Semaphore nullifier mapping.
- Contract tests deploy real contracts on a local Hardhat chain.
- Browser QA clicks visible UI controls and observes contract-backed state.

Scaffold / eval-only:

- Deterministic identity seeds are used for reproducible local eval.
- No production wallet identity recovery, relayer privacy, deployment config, or persistent database is included.
- Hardhat local chain is used instead of Anvil because Anvil was not installed locally.
- The UI is a technical harness, not a production product.

Not mocked:

- No mock verifier is used.
- No trusted client vote claim is accepted.
- No server-only counter pretends to be Semaphore.
- No vote count increments before contract validation succeeds.

## Browser QA

Browser QA passed via visible UI controls at `http://localhost:4184`.

Observed flow:

- Ada / YES / valid member proof: accepted.
- Ada / NO / valid member proof: rejected as duplicate nullifier.
- Grace / NO / valid member proof: accepted.
- Mallory / YES / non-member proof: rejected because the proof root is not part of the group.

Observed browser-visible final state:

```json
{
  "status": "real-semaphore-v4-contracts-hardhat; group 0; root matches: true",
  "yes": "1",
  "no": "1",
  "total": "2",
  "accepted": 2,
  "rejected": 2
}
```

The `/api/state` response also showed:

- matching off-chain and on-chain roots;
- deployed contract addresses;
- duplicate Ada attempt had the same nullifier as Ada's accepted vote;
- Mallory proof had a different root and was rejected by `Semaphore__MerkleTreeRootIsNotPartOfTheGroup()`.

Screenshot capture timed out in the Browser runtime for both full-page and viewport screenshots, so no screenshot was saved.

## Package / API Issues Discovered

- The skill's high-level package guidance is correct: `@semaphore-protocol/core`, `@semaphore-protocol/proof`, and `@semaphore-protocol/contracts` latest versions were `4.14.2`.
- The proof object shape matched the skill card: `merkleTreeDepth`, `merkleTreeRoot`, `nullifier`, `message`, `scope`, and `points`.
- The contracts package path in practice is package-root Solidity, for example `@semaphore-protocol/contracts/Semaphore.sol` and `@semaphore-protocol/contracts/interfaces/ISemaphore.sol`.
- Deploying official `Semaphore` requires linking `PoseidonT3`.
- Hardhat only emitted deployable artifacts for official package contracts after adding a local import wrapper.
- A non-member proof cannot be generated against a group that does not include the identity; the practical negative case is to generate a valid proof for an alternate group/root and verify the contract rejects that untrusted root.
- `verifyProof` expects proof public fields to keep the library's string-shaped payload. Mutating public fields to BigInt caused type errors rather than a clean `false`.
- Host macOS Node 24 hit a Hardhat `solidity-analyzer` native code-signature failure; Docker Node 22 Alpine avoided it.

## What The Current Semaphore Skill Got Right

- It correctly routes anonymous voting to Semaphore.
- It correctly emphasizes identity commitments, group roots, proof generation, proof verification, and nullifier uniqueness.
- It correctly targets Semaphore V4.
- It correctly recommends `@semaphore-protocol/core` for new app code.
- It correctly lists the V4 proof fields and `ISemaphore.SemaphoreProof`.
- It correctly warns that verification must include group, scope, message, root, and nullifier checks, not just cryptographic validity.

## What The Skill Should Add Or Change

- Add a runnable on-chain voting recipe with `SemaphoreVerifier`, `Semaphore`, a small app contract, and Hardhat tests.
- Mention that official `Semaphore` deployment requires `PoseidonT3` library linking.
- Mention the published Solidity import paths used by npm `4.14.2`.
- Show a local import wrapper pattern so Hardhat compiles package contracts into deployable artifacts.
- Add a concrete negative-case pattern for non-members: generate a proof for an alternate group/root and assert the contract rejects the root.
- Warn that tampered proof public fields should remain string-shaped when passed to `verifyProof`, or `verifyProof` may throw type errors before returning `false`.
- Include Docker guidance for Semaphore app evals because host native Hardhat tooling can fail before Solidity compile.
- Include a minimal browser QA checklist for UI flows and visible nullifier/double-vote behavior.

## Final Status

The full local-chain Semaphore voting flow works end to end in this eval harness:

- identity creation: yes;
- identity commitment registration: yes, on-chain;
- group membership/root handling: yes, off-chain root matches on-chain root;
- proof generation: yes;
- off-chain proof verification: yes;
- on-chain proof verification: yes, through official Semaphore contracts;
- nullifier/double-vote prevention: yes;
- invalid/non-member/tampered proof rejection: yes;
- automated tests: yes, Docker suite passed;
- browser/manual UI verification: yes, DOM/UI flow passed, screenshot capture timed out.
