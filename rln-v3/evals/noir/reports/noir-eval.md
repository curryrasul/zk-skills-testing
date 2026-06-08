# RLN V3 Noir Eval Report

## Summary

A Dockerized RLN V3 Noir app eval was built under `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir`.

Final status: the pinned upstream RLN V3 Noir path can compile, execute, generate witnesses, produce Barretenberg proofs, generate verification keys, verify proofs, and run through a small browser/UI/API app harness when run with a compatible older toolchain:

- `nargo 1.0.0-beta.3`;
- `bb 0.82.2`;
- upstream `Rate-Limiting-Nullifier/rln-v3` commit `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`.

The same circuit does not compile with `nargo 1.0.0-beta.10`; current-ish Noir APIs break the upstream dependencies and imports.

This eval now includes an app surface. It is not meant to remain hosted, but it was started temporarily, exercised through Browser QA, and stopped afterward.

## What Was Built

```text
evals/noir/
  docker/
    Dockerfile
  app/
    package.json
    scripts/
      test.mjs
      browser-qa.mjs
      run-scenario.mjs
    src/
      noir-rln-service.js
      server.js
      public/
        index.html
        app.js
        styles.css
  scripts/
    check-toolchain.sh
    run-upstream-noir.sh
    run-lifecycle.sh
  workspace/
    rln/
      Nargo.toml
      Prover.toml
      src/main.nr
  reports/
    artifacts/
      lifecycle-summary.json
      lifecycle-values.txt
      browser-qa-noir.json
      browser-qa-noir.png
      *.log
      *.proof
      *.vk
    noir-eval.md
```

The app service shells out to the real Noir/Barretenberg toolchain for each submitted message:

- `nargo execute`;
- `bb prove`;
- `bb write_vk`;
- `bb verify`.

## Sources Used

- Upstream repository: `https://github.com/Rate-Limiting-Nullifier/rln-v3`
- Upstream commit: `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`
- Copied Noir circuit: `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir/workspace/rln`
- Provenance note: `/Users/agentrasul/projects/zk-skills-testing/rln-v3/UPSTREAM.md`
- Noir install docs: https://noir-lang.org/docs/dev/getting_started/quick_start
- Barretenberg install docs: https://barretenberg.aztec.network/docs/getting_started/

## Commands

Run from `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir`:

```bash
docker compose build app
docker compose run --rm noir bash scripts/check-toolchain.sh
docker compose run --rm noir bash scripts/run-upstream-noir.sh
docker compose run --rm noir bash scripts/run-lifecycle.sh
docker compose run --rm app npm test
```

Browser QA was run by temporarily starting the app on `localhost:4185`, clicking the UI scenario button, recording the result, and stopping the app:

```bash
docker compose up app
cd app
npm run test:browser
cd ..
docker compose down
```

## Upstream Circuit Result

`scripts/run-upstream-noir.sh` passed:

- `nargo test --show-output`;
- `nargo compile`;
- `nargo execute`;
- `bb prove`;
- `bb write_vk`;
- `bb verify`.

Observed verifier line:

```text
Proof verified successfully
```

Observed circuit size:

```text
Finalized circuit size: 18346
```

The upstream test fixture returned:

```text
y = -9531623050029007236125783078472065802809241987846835618067879186793789623911
root = -4152232349544899558939315312035999361528097091541983541653987538478644645580
nullifier = -8019091604803538703015102561167632028978214624795095671250766828955833859005
```

Noir/Barretenberg prints field values in signed representation here. The values are still field elements; reports preserve the exact CLI output.

## Lifecycle Scenario Result

`scripts/run-lifecycle.sh` passed and wrote `reports/artifacts/lifecycle-summary.json`.

Checks:

- `ada_first` proof verifies;
- `ada_duplicate` proof verifies;
- same `secret/scope/message_id` with different `x` has the same nullifier;
- same secret in a new scope has a fresh nullifier;
- Mallory proof verifies internally but has an unknown root compared with Ada's registered root;
- `message_id >= user_message_limit` fails witness generation;
- tampered proof exits nonzero instead of verifying.

Final summary:

```json
{
  "ok": true,
  "registeredRoot": "-4152232349544899558939315312035999361528097091541983541653987538478644645580",
  "malloryRoot": "9514045835306592041512351905103787907906672345190203364719482143131578304065",
  "adaFirstNullifier": "-8019091604803538703015102561167632028978214624795095671250766828955833859005",
  "adaDuplicateNullifier": "-8019091604803538703015102561167632028978214624795095671250766828955833859005",
  "adaNextScopeNullifier": "1861860169850916442927158427124677128691359401543588689156063731364037847304"
}
```

## App Service Result

`docker compose run --rm app npm test` passed.

The service-level test uses the app backend rather than the standalone shell fixture. It exercises:

- Ada valid proof accepted;
- Ada duplicate proof verified and rejected by duplicate-nullifier policy;
- Grace valid proof accepted;
- Ada next epoch accepted with a fresh nullifier;
- Mallory proof generated and verified by `bb`, then rejected by app root policy;
- `message_id >= user_message_limit` rejected during `nargo execute`;
- tampered proof rejected by `bb verify`.

Observed output:

```json
{
  "ok": true,
  "verifierMode": "real-rln-v3-noir-nargo-bb",
  "counts": {
    "accepted": 3,
    "duplicates": 1,
    "rejected": 3
  }
}
```

## Browser QA Result

Browser QA was run against the temporary app server at `http://127.0.0.1:4185`.

The script opened the page, clicked `Run Scenario`, waited for `"ok": true`, read the rendered counters/state, and saved a screenshot.

Observed output:

```json
{
  "ok": true,
  "title": "RLN V3 Noir Eval",
  "verifier": "real-rln-v3-noir-nargo-bb | roots 2",
  "counts": {
    "accepted": "3",
    "duplicates": "1",
    "rejected": "3"
  }
}
```

Evidence:

```text
reports/artifacts/browser-qa-noir.json
reports/artifacts/browser-qa-noir.png
```

## What Is Real

- The Noir circuit is compiled by `nargo`.
- Witnesses are generated by `nargo execute`.
- Proofs are generated by `bb prove`.
- Verification keys are generated by `bb write_vk`.
- Proofs are verified by `bb verify`.
- The browser app calls a backend that runs the real Noir/Barretenberg commands for submitted messages.
- Duplicate detection is based on the circuit nullifier output.
- Scope/epoch freshness is visible through changed nullifier output.
- Unknown-root rejection is applied by the app comparing proof output root against registered roots.
- Range checking is real: `message_id >= user_message_limit` fails.
- Browser QA exercised the UI and observed the same lifecycle outcomes as the backend test.

## What Is Not Production

- This is an eval app, not a production product.
- The app shells out to CLI proving and verifying; it is not a browser-side Noir prover SDK.
- Registration is explicit fixture/profile registration around roots derived from the upstream circuit path, not a production registration server or contract.
- The standalone lifecycle scenario still uses static `Prover.toml` fixtures as low-level circuit evidence.
- There is no JS/TS Noir proof SDK integration comparable to the Circom browser helper.
- There is no slashing, contract integration, relayer privacy, or production artifact provenance.
- The working toolchain is older than the package version implied by upstream `@noir-lang/noir_js`.

## Toolchain Findings

Working:

- `nargo 1.0.0-beta.3`;
- `bb 0.82.2`;
- `bbup` install URL from current Barretenberg docs: `https://raw.githubusercontent.com/AztecProtocol/aztec-packages/refs/heads/next/barretenberg/bbup/install`.

Not working:

- `nargo 1.0.0-beta.10` with the current upstream `Nargo.toml` dependencies.

The `beta.10` failure includes:

- `to_le_radix is private`;
- array/slice indexing type errors for `u8`/`u64`;
- `ec::bjj`, `CurveTrait`, and `scalar_field` visibility errors;
- `std::hash::poseidon::bn254` resolution errors;
- private `Curve` fields/methods.

This strongly suggests that RLN V3 Noir currently needs a pinned legacy Noir toolchain or upstream dependency/circuit updates before it is usable with newer Noir.

## Recommended Skill Changes For Noir

Add:

- a dedicated RLN V3 Noir section with exact Docker commands;
- the compatible tested toolchain pair `nargo 1.0.0-beta.3` and `bb 0.82.2`;
- a warning that `nargo 1.0.0-beta.10` currently fails against the upstream Noir dependencies;
- an app harness pattern that shells out to `nargo`/`bb` when no stable Noir JS app SDK is available;
- Browser QA expectations for the app path;
- a fixture-based lifecycle script pattern for:
  - valid proof;
  - duplicate nullifier;
  - new scope;
  - unknown root;
  - invalid message id;
  - tampered proof nonzero;
- a note that Barretenberg may segfault on a binary-corrupted proof rather than returning a graceful invalid-proof result;
- a clear distinction between circuit-level proof verification and app-level root/scope/message/nullifier acceptance.

Keep:

- Circom as the easier app-facing V3 integration path today.
- Noir as a real, runnable app/proof path when toolchain versions are pinned and CLI proving is acceptable.
