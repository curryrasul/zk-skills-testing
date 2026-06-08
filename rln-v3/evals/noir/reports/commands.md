# Commands

Run from `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir`.

## Build Toolchain And App Image

```bash
docker compose build app
```

Final result:

```text
Image noir-app Built
```

## Toolchain Check

```bash
docker compose run --rm noir bash scripts/check-toolchain.sh
```

Observed:

```text
nargo version = 1.0.0-beta.3
noirc version = 1.0.0-beta.3+ceaa1986628197bd1170147f6a07f0f98d21030a
bb: 0.82.2
```

## Upstream Noir Flow

```bash
docker compose run --rm noir bash scripts/run-upstream-noir.sh
```

Passed:

- `nargo test --show-output`;
- `nargo compile`;
- `nargo execute`;
- `bb prove`;
- `bb write_vk`;
- `bb verify`.

Observed:

```text
[rln] 1 test passed
Circuit witness successfully solved
Finalized circuit size: 18346
Proof saved to "./target/proof"
VK saved to "./target/vk"
Proof verified successfully
```

## Lifecycle Flow

```bash
docker compose run --rm noir bash scripts/run-lifecycle.sh
```

Passed:

```json
{
  "ok": true,
  "checks": [
    { "name": "ada_first proof verifies", "ok": true },
    { "name": "ada_duplicate proof verifies", "ok": true },
    { "name": "same secret scope and message_id duplicate has same nullifier", "ok": true },
    { "name": "same secret in new scope has fresh nullifier", "ok": true },
    { "name": "mallory proof verifies internally but has unknown root", "ok": true },
    { "name": "message_id outside user_message_limit fails", "ok": true },
    { "name": "tampered proof exits nonzero instead of verifying", "ok": true }
  ]
}
```

Generated evidence:

```text
reports/artifacts/lifecycle-summary.json
reports/artifacts/lifecycle-values.txt
reports/artifacts/*.log
reports/artifacts/*.proof
reports/artifacts/*.vk
```

## App Service Scenario

```bash
docker compose run --rm app npm test
```

Passed:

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

The app service test exercises the backend acceptance path. Each submitted message calls:

- `nargo execute`;
- `bb prove`;
- `bb write_vk`;
- `bb verify`.

The app-level checks then enforce scope, message slot, root registry, duplicate nullifier, invalid message id, and tampered proof behavior.

## Browser QA

The app was started temporarily:

```bash
docker compose up app
```

Browser QA command run from `/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir/app`:

```bash
BASE_URL=http://127.0.0.1:4185 \
  SCREENSHOT_PATH=/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir/reports/artifacts/browser-qa-noir.png \
  BROWSER_QA_JSON=/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir/reports/artifacts/browser-qa-noir.json \
  npm run test:browser
```

Passed:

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

The app was stopped afterward:

```bash
docker compose down
```

## Failed Newer Toolchain Check

Command attempted:

```bash
docker compose build --build-arg NARGO_VERSION=1.0.0-beta.10 --build-arg BB_VERSION=1.2.1 noir
docker compose run --rm noir bash scripts/run-upstream-noir.sh
```

`nargo test` failed before proof generation with compile errors in upstream Noir dependencies and `src/main.nr`, including:

```text
to_le_radix is private
Indexing arrays and slices must be done with u32
bjj is private
CurveTrait is private
scalar_field is private
Could not resolve 'poseidon' in path
```

The compatible fallback was `nargo 1.0.0-beta.3` with `bb 0.82.2`.
