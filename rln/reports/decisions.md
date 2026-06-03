# Decisions

- Selected the audited RLN route because the prompt explicitly requested RLN audited, not RLN V3.
- Used a small dependency-free Node HTTP app so all installs and runs happen inside Docker with minimal moving parts.
- Switched the app image base from `node:22-bookworm-slim` to `node:22-alpine` after Docker Hub metadata lookup repeatedly timed out for the first tag.
- Removed `npm install` from the Dockerfile because the app currently has no external npm dependencies; container `npm test` and `npm run dev` can use the copied source directly once a Node base image is available.
- Kept `circom-rln` as a vendored reference instead of editing it.
- Replaced the initial mock verifier with real `circom-rln` Groth16 proof generation and `snarkjs.groth16.verify` in the normal submit path.
- Stored duplicate evidence at the application layer under `(appId, epoch, nullifier)`.
- Did not use Colima or install Node/Circom/snarkjs/Rust dependencies globally on macOS.
