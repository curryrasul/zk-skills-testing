#!/usr/bin/env bash
set -euo pipefail

cd /workspace/workspace/rln

cat > Prover.toml <<'EOF'
merkle_proof_indices = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
merkle_proof_length = 3
merkle_proof_siblings = [
        1,
        "17197790661637433027297685226742709599380837544520340689137581733613433332983",
        "756592041685769348226045093946546956867261766023639881791475046640232555043",
        0,
        0,
        0,
        0,
        0,
        0,
        0
    ]
message_id = 1
scope = 32
secret = "1108309587400101993411102416244214863407236426086075003887302581916280632942"
user_message_limit = 3
x = 43
EOF

echo "== toolchain =="
nargo --version
bb --version

echo "== nargo test =="
nargo test --show-output

echo "== nargo compile =="
nargo compile

echo "== nargo execute =="
nargo execute

echo "== bb prove =="
bb prove -b ./target/rln.json -w ./target/rln.gz -o ./target

echo "== bb write_vk =="
bb write_vk -b ./target/rln.json -o ./target

echo "== bb verify =="
bb verify -k ./target/vk -p ./target/proof
