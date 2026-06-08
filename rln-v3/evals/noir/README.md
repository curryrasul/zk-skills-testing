# RLN V3 Noir Eval

This directory evaluates the upstream RLN V3 Noir path with both:

- a Dockerized Noir/Barretenberg circuit workflow;
- a small app/UI/API harness that submits messages through real `nargo` and `bb` proving and verification.

The app is not meant to stay hosted for manual review. Start it only while running QA, then stop it with `docker compose down`.

## Commands

Run from this directory:

```bash
docker compose build app
docker compose run --rm noir bash scripts/check-toolchain.sh
docker compose run --rm noir bash scripts/run-upstream-noir.sh
docker compose run --rm noir bash scripts/run-lifecycle.sh
docker compose run --rm app npm test
```

For browser QA:

```bash
docker compose up app
cd app
npm install
npx playwright install chromium
BASE_URL=http://127.0.0.1:4185 \
  SCREENSHOT_PATH=/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir/reports/artifacts/browser-qa-noir.png \
  BROWSER_QA_JSON=/Users/agentrasul/projects/zk-skills-testing/rln-v3/evals/noir/reports/artifacts/browser-qa-noir.json \
  npm run test:browser
cd ..
docker compose down
```

The source circuit copied for this eval is in `workspace/rln`. Its upstream provenance is recorded in `../../UPSTREAM.md`.
