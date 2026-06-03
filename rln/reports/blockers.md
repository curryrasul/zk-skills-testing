# Blockers And Gaps

- The installed `rln` skill routes correctly and provides a useful app payload shape, but it does not provide an audited-route Docker recipe from empty folder to `circom-rln` artifacts.
- The skill does not specify exact `circom-rln` circuit input JSON shape for app-facing proof generation beyond general field names.
- The skill does not provide a zkey/ptau local generation guide, verification key provenance checklist, or a Node verifier integration template.
- Upstream `circom-rln/scripts/build-circuits.sh` downloads a ptau file and expects `circom`, `snarkjs`, and project dependencies, which is feasible in Docker but too heavy to make central to the UI prototype without a tested recipe.
- Docker Hub metadata lookup for `node:22-bookworm-slim` timed out twice during initial build attempts, so the app image was changed to `node:22-alpine`.
- Alternative image pulls also failed or hung without progress: `public.ecr.aws/docker/library/node:22-alpine`, `busybox:1.36`, and `alpine:3.20`.
- After removing `npm install` from the app Dockerfile, `docker compose build --no-cache` still failed at base-image metadata for `docker.io/library/node:22-alpine`.
- A fresh continuation attempt repeated `docker compose build --no-cache`; it again failed at base-image metadata for `docker.io/library/node:22-alpine`.
- Resolved for this eval after the operator successfully pulled `hello-world`, `alpine:3.20`, and `node:22-alpine`; the cached Node image allowed compose build/test/run to proceed.
