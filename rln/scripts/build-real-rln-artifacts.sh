#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="/workspace"
VENDOR_DIR="$ROOT_DIR/vendor/circom-rln"
OUT_DIR="$ROOT_DIR/artifacts/circom-rln"
PTAU_DIR="$ROOT_DIR/artifacts/ptau"

export PATH="/root/.cargo/bin:$PATH"

mkdir -p "$OUT_DIR" "$PTAU_DIR"

cd "$VENDOR_DIR"

if ! command -v circom >/dev/null 2>&1; then
  if [ -x /root/.cargo/bin/circom ]; then
    export PATH="/root/.cargo/bin:$PATH"
  else
    ./scripts/install-circom.sh
  fi
fi

npm ci

mkdir -p build/contracts build/setup

cd build

mkdir -p zkeyFiles/rln

if [ ! -f "$PTAU_DIR/powersOfTau28_local_14.ptau" ]; then
  npx snarkjs powersoftau new bn128 14 "$PTAU_DIR/pot14_0000.ptau" -v
  npx snarkjs powersoftau contribute "$PTAU_DIR/pot14_0000.ptau" "$PTAU_DIR/pot14_0001.ptau" --name="local eval contribution" -v -e="rln local eval entropy"
  npx snarkjs powersoftau prepare phase2 "$PTAU_DIR/pot14_0001.ptau" "$PTAU_DIR/powersOfTau28_local_14.ptau" -v
fi

circom ../circuits/rln.circom --r1cs --wasm --sym
npx snarkjs r1cs export json rln.r1cs rln.r1cs.json
npx snarkjs groth16 setup rln.r1cs "$PTAU_DIR/powersOfTau28_local_14.ptau" setup/rln_0000.zkey
npx snarkjs zkey contribute setup/rln_0000.zkey setup/rln_0001.zkey --name="local eval zkey contribution" -v -e="rln zkey local eval entropy"
npx snarkjs zkey beacon setup/rln_0001.zkey setup/rln_final.zkey 0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f 10 -n="local eval final beacon"
npx snarkjs zkey export verificationkey setup/rln_final.zkey zkeyFiles/rln/verification_key.json

cp rln_js/rln.wasm zkeyFiles/rln/circuit.wasm
cp setup/rln_final.zkey zkeyFiles/rln/final.zkey

cat > zkeyFiles/rln/circuit.config.toml <<EOF
[Circuit_Version]
RLN_Version = 2
RLN_Type = "rln"

[Circuit_Build]
Circom_Version = "$(circom --version)"
GitHub_URL = "$(git config --get remote.origin.url)"
Git_Commit = "$(git rev-parse HEAD)"
Compilation_Time = $(date +%s)
Trusted_Setup = "local-eval-not-production"

[Files]
Wasm = "circuit.wasm"
Wasm_SHA256SUM = "$(shasum -a 256 zkeyFiles/rln/circuit.wasm | awk '{print $1}')"
Zkey = "final.zkey"
Zkey_SHA256SUM = "$(shasum -a 256 zkeyFiles/rln/final.zkey | awk '{print $1}')"
Verification_Key = "verification_key.json"
Verification_Key_SHA256SUM = "$(shasum -a 256 zkeyFiles/rln/verification_key.json | awk '{print $1}')"
EOF

rm -rf "$OUT_DIR/rln"
mkdir -p "$OUT_DIR/rln"
cp -R zkeyFiles/rln/. "$OUT_DIR/rln/"

echo "Generated real RLN artifacts in $OUT_DIR/rln"
