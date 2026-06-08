# RLN V3 Eval Report

## Summary

A Dockerized RLN V3 Circom eval harness was built under `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/circom`.

The harness demonstrates a real local RLN V3 Circom/Groth16 lifecycle for a small group:

- Semaphore V4 identities;
- RLN V3 rate commitments;
- LeanIMT group state;
- epoch-bound scope/external-nullifier derivation;
- real proof generation using the upstream V3 proof shape;
- real proof verification before acceptance;
- root validation against the registered rate-commitment group;
- verified public outputs `y`, `merkleTreeRoot`, `nullifier`, `message`, `scope`, and proof points;
- duplicate detection by `(appId, epoch, nullifier)`;
- negative cases for non-member, wrong epoch, wrong message, tampered proof, and out-of-range `messageId`.

Final status: RLN V3 real proving and verifying works end to end for this local depth-2 Circom path. This is not a production RLN app.

## Sources Used

- Local skill: `/Users/agentrasul/projects/zk-skills/skills/rln/SKILL.md`
- Local skill V3 note: `/Users/agentrasul/projects/zk-skills/skills/rln/references/rln-v3.md`
- Local implementation card: `/Users/agentrasul/projects/zk-skills/skills/rln/references/rln-implementation.md`
- Previous audited eval report: `/Users/agentrasul/projects/zk-skills-testing/rln/reports/rln-skill-eval.md`
- Upstream RLN V3 repo: https://github.com/Rate-Limiting-Nullifier/rln-v3
- RLN docs formal spec: https://rate-limiting-nullifier.github.io/rln-docs/formal_spec.html
- Semaphore V4 release: https://github.com/semaphore-protocol/semaphore/releases/tag/v4.0.0
- Semaphore proof package docs: https://semaphore-protocol.github.io/semaphore.js/proof/modules.html

## What Was Built

```text
rln-v3/
  app/
    artifacts/
      rln-2.wasm
      rln-2.zkey
    scripts/
      run-scenario.mjs
      test.mjs
    src/
      proof/
        generate-proof.js
        hash.js
        to-bigint.js
        verification-keys.json
        verify-proof.js
      public/
        app.js
        index.html
        styles.css
      rln-v3-service.js
      server.js
    package.json
  docker/
    Dockerfile
  reports/
    browser-qa.md
    commands.md
    decisions.md
    rln-v3-eval.md
    worklog.md
  vendor/
    rln-v3/
  compose.yaml
  README.md
```

## What Is Real

- `groth16.fullProve` is called for every generated signal.
- `groth16.verify` is called before any signal is accepted.
- The proof artifacts are the upstream RLN V3 depth-2 `.wasm` and `.zkey` files from the pinned repo.
- The verification key is the upstream RLN V3 verification key JSON.
- The registered group is a Semaphore V4 `Group` over rate commitments, not profile IDs or server counters.
- The accepted root must match the registered rate-commitment group root.
- Duplicate detection uses the verified RLN nullifier.
- The duplicate evidence stores both signal references and second-signal public output data.
- Non-member Mallory can generate a proof that verifies internally, but it is rejected because the output root is not the registered app root.
- Wrong epoch and wrong message payloads are rejected before acceptance.
- Tampered proof points are rejected by proof verification.
- `messageId >= userMessageLimit` fails inside the circuit.

## What Is Scaffold Or Not Production

- Test identities are deterministic local fixtures.
- The app uses a local static group and static known root.
- The artifacts are copied from upstream checked-in benchmark artifacts; no production trusted setup provenance is claimed.
- There is no on-chain registration, withdrawal, slashing, stake, or removal.
- There is no relayer privacy, metadata privacy, anti-fingerprinting, or network anonymity.
- The browser UI is an eval surface, not a product UX.
- The dependency audit reports unresolved moderate/high advisories in the current dependency tree.
- Noir was inspected but not executed.

## Test Results

Final automated test command:

```bash
docker compose run --rm app npm test
```

Result: pass.

Checks passed:

- registered Ada first signal accepted;
- same profile duplicate in same epoch detected by nullifier;
- different registered profile accepted in same epoch;
- same profile accepted in a new epoch;
- non-member proof verifies but is rejected by unknown root;
- wrong epoch rejected before acceptance;
- wrong message rejected before acceptance;
- tampered proof rejected;
- `messageId` outside `userMessageLimit` fails proof generation;
- normalized payload has expected RLN V3 app boundary.

Final scenario command:

```bash
docker compose run --rm app npm run scenario
```

Result: pass.

Observed scenario counts:

```json
{
  "accepted": 3,
  "duplicates": 1,
  "rejected": 4
}
```

Final Browser QA: pass. Details are in `reports/browser-qa.md`.

## Package And API Reality

Observed current upstream state:

- `Rate-Limiting-Nullifier/rln-v3` main: `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`;
- repository has `browser`, `node`, `circuits/circom`, and `circuits/noir` paths;
- root GitHub page says no releases are published;
- Node/browser proof helpers exist, but they are benchmark/reference helpers rather than a polished app SDK;
- `@semaphore-protocol/core` current latest observed: `4.14.2`;
- `@zk-kit/utils` current latest observed: `1.4.1`;
- `@zk-kit/lean-imt` current latest observed: `2.2.4`;
- no standalone `@zk-kit/poseidon` package exists; this harness uses `poseidon-lite@0.3.0`.

Important integration findings:

- The V3 circuit membership leaf is `rateCommitment = Poseidon(identityCommitment, userMessageLimit)`.
- App code should build group state over rate commitments, not over identity commitments.
- The upstream `generateProof` helper can accept a Merkle proof directly; this is the clean app route for rate-commitment trees.
- `verifyProof` alone is not sufficient app acceptance. The app must compare `proof.merkleTreeRoot` against its own known/registered roots.
- LeanIMT proof length may be shorter than the artifact depth. Keep `merkleProofLength` and max artifact depth separate.
- The helper's default artifact fallback is not appropriate as app magic for RLN V3. Pass explicit RLN V3 `wasm` and `zkey` paths.

## What The Current `rln` Skill Got Right

- It routed this prompt to RLN V3.
- It correctly described V3 as Semaphore V4 / EdDSA / LeanIMT based.
- It directed inspection of `browser/proof/generate-proof.ts`, `verify-proof.ts`, `hash.ts`, and `types.ts`.
- It warned not to claim completion with mock verification.
- It gave a useful payload boundary and duplicate detection model.
- It warned that duplicate rejection is not slashing.
- It warned not to claim v3 audit coverage beyond upstream.

## Recommended Skill Changes For RLN V3

Add:

- a copyable RLN V3 app template using:
  - `Identity` and `Group` from `@semaphore-protocol/core`;
  - `rateCommitment = Poseidon(identityCommitment, userMessageLimit)`;
  - `Group(rateCommitments)`;
  - `generateMerkleProof(rateCommitmentIndex)`;
  - `generateProof(identity, merkleProof, message, scope, messageId, userMessageLimit, artifactDepth, artifacts)`;
  - `verifyProof(proof)`;
  - registered root validation.
- a warning that benchmark examples can be misleading for app membership if they build groups from identity commitments.
- a section on LeanIMT dynamic proof length versus circuit/artifact max depth.
- an explicit mapping of V3 `scope` to an RLN app's epoch-bound external-nullifier concept.
- a note that `verifyProof` proves consistency of public outputs, but app acceptance still needs root, message, scope, and epoch checks.
- a minimal Docker template for the V3 Circom path.
- a dependency/security caveat for current Semaphore/zk-kit/snarkjs dependency advisories.

Remove or avoid:

- any implication that V3 is directly available as a polished one-package app SDK.
- any app example that accepts a signal based only on `verifyProof(proof)`.

Keep:

- audited RLN v2 as the default stable recommendation when the user does not specifically request V3 or Semaphore V4.
- V3 as a usable route when the user explicitly needs Semaphore V4 / LeanIMT / EdDSA / Noir/Circom V3 exploration.
