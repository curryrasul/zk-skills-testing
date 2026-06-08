# RLN V3 Circom Eval

This directory evaluates the current RLN V3 Circom path against the local `rln` skill guidance.

The app is a Dockerized Node harness with a small browser UI. It uses the pinned upstream `Rate-Limiting-Nullifier/rln-v3` Circom proof helper shape, the checked-in depth-2 proving artifacts, Semaphore V4 identities/groups, LeanIMT group state, real Groth16 proof generation, and real Groth16 verification.

The app only claims an eval harness, not a production RLN deployment. It does not implement staking, slashing, relayer privacy, production trusted setup provenance, or an on-chain registry.

## Commands

Run from this directory:

```bash
docker compose build app
docker compose run --rm app npm test
docker compose run --rm app npm run scenario
```

To host the UI for manual QA, run `docker compose up app` and open `http://localhost:4184`. The app is not meant to stay hosted after QA.

## Reports

- `reports/rln-v3-eval.md`: final eval report and skill recommendations.
- `reports/commands.md`: reproducibility commands and observed results.
- `reports/decisions.md`: design choices and boundaries.
- `reports/worklog.md`: chronological worklog.
- `reports/browser-qa.md`: browser/manual QA evidence.

