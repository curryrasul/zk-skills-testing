# RLN V3 Eval

This directory contains two RLN V3 eval paths for future `rln` skill finalization:

- `evals/circom`: Circom/Groth16 path using upstream RLN V3 browser proof helpers and depth-2 artifacts.
- `evals/noir`: Noir/Barretenberg path using the upstream Noir circuit, pinned `nargo`/`bb`, and a small app/UI/API harness.

Upstream source provenance is recorded in `UPSTREAM.md`. The full upstream clone is intentionally not kept inside this eval directory.

## Circom Commands

Run from `evals/circom`:

```bash
docker compose build app
docker compose run --rm app npm test
docker compose run --rm app npm run scenario
```

The Circom app can be hosted with `docker compose up app`, but it is intentionally not running now.

## Noir Commands

Run from `evals/noir`:

```bash
docker compose build app
docker compose run --rm noir bash scripts/check-toolchain.sh
docker compose run --rm noir bash scripts/run-upstream-noir.sh
docker compose run --rm noir bash scripts/run-lifecycle.sh
docker compose run --rm app npm test
```

The Noir app can be hosted temporarily with `docker compose up app` for Browser QA, but it is intentionally not running after verification.

## Reports

- Circom report: `evals/circom/reports/rln-v3-eval.md`
- Noir report: `evals/noir/reports/noir-eval.md`
- Final comparison: `reports/rln-v3-path-comparison.md`
