# Upstream Provenance

The evals use RLN V3 source material from:

- Repository: `https://github.com/Rate-Limiting-Nullifier/rln-v3`
- Commit: `761dbd13b28cdc542dbf6767e2935ac0abb2e49b`

The full upstream repository is not vendored here. Keeping the full clone inside this eval made the directory look like a third eval path and added a large nested `.git` checkout.

Copied/adapted eval inputs:

- Circom path: benchmark proof helpers and depth-2 artifacts copied into `evals/circom/app`.
- Noir path: upstream Noir circuit copied into `evals/noir/workspace/rln`.

To inspect the exact upstream source again:

```bash
git clone https://github.com/Rate-Limiting-Nullifier/rln-v3.git /tmp/rln-v3
git -C /tmp/rln-v3 checkout 761dbd13b28cdc542dbf6767e2935ac0abb2e49b
```
