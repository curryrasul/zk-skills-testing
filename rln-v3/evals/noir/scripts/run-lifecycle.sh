#!/usr/bin/env bash
set -euo pipefail

cd /workspace/workspace/rln
mkdir -p /workspace/reports/artifacts

SECRET_ADA="1108309587400101993411102416244214863407236426086075003887302581916280632942"
SECRET_MALLORY="1234"
USER_MESSAGE_LIMIT="3"
MESSAGE_ID="1"
MERKLE_PROOF_LENGTH="3"
MERKLE_PROOF_INDICES="[0, 0, 0, 0, 0, 0, 0, 0, 0, 0]"
MERKLE_PROOF_SIBLINGS='[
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
    ]'

write_prover() {
  local secret="$1"
  local x="$2"
  local scope="$3"
  local message_id="$4"

  cat > Prover.toml <<EOF
merkle_proof_indices = ${MERKLE_PROOF_INDICES}
merkle_proof_length = ${MERKLE_PROOF_LENGTH}
merkle_proof_siblings = ${MERKLE_PROOF_SIBLINGS}
message_id = ${message_id}
scope = ${scope}
secret = "${secret}"
user_message_limit = ${USER_MESSAGE_LIMIT}
x = ${x}
EOF
}

restore_valid_prover() {
  write_prover "${SECRET_ADA}" "43" "32" "${MESSAGE_ID}"
}

parse_field() {
  local file="$1"
  local index="$2"
  grep "Circuit output" "${file}" | tail -1 | grep -o 'Field([^)]*)' | sed -n "${index}p" | sed -E 's/Field\((.*)\)/\1/'
}

run_valid_case() {
  local name="$1"
  local secret="$2"
  local x="$3"
  local scope="$4"
  local message_id="$5"

  echo "== ${name}: execute/prove/verify =="
  rm -rf target
  write_prover "${secret}" "${x}" "${scope}" "${message_id}"

  local log="/workspace/reports/artifacts/${name}.log"
  nargo execute 2>&1 | tee "${log}"

  bb prove -b ./target/rln.json -w ./target/rln.gz -o ./target
  bb write_vk -b ./target/rln.json -o ./target
  bb verify -k ./target/vk -p ./target/proof

  cp target/proof "/workspace/reports/artifacts/${name}.proof"
  cp target/vk "/workspace/reports/artifacts/${name}.vk"

  local y root nullifier
  y="$(parse_field "${log}" 1)"
  root="$(parse_field "${log}" 2)"
  nullifier="$(parse_field "${log}" 3)"

  printf '%s|%s|%s|%s\n' "${name}" "${y}" "${root}" "${nullifier}" >> /workspace/reports/artifacts/lifecycle-values.txt
}

run_invalid_message_id() {
  echo "== invalid_message_id: expect circuit failure =="
  rm -rf target
  write_prover "${SECRET_ADA}" "43" "32" "${USER_MESSAGE_LIMIT}"

  local log="/workspace/reports/artifacts/invalid_message_id.log"
  if nargo execute > "${log}" 2>&1; then
    echo "invalid_message_id unexpectedly succeeded" >&2
    cat "${log}"
    return 1
  fi

  grep -q "Assertion failed" "${log}" || grep -q "assert" "${log}" || {
    echo "invalid_message_id failed, but not with an assertion-looking error" >&2
    cat "${log}"
    return 1
  }
}

run_tampered_proof_check() {
  echo "== tampered_proof: expect verification failure =="
  cp /workspace/reports/artifacts/ada_first.proof /workspace/reports/artifacts/tampered.proof
  perl -0777 -i -pe 'substr($_, 0, 1) = chr((ord(substr($_, 0, 1)) + 1) % 256)' /workspace/reports/artifacts/tampered.proof

  if bb verify -k /workspace/reports/artifacts/ada_first.vk -p /workspace/reports/artifacts/tampered.proof > /workspace/reports/artifacts/tampered_verify.log 2>&1; then
    echo "tampered proof unexpectedly verified" >&2
    cat /workspace/reports/artifacts/tampered_verify.log
    return 1
  fi
}

rm -f /workspace/reports/artifacts/lifecycle-values.txt

echo "== toolchain =="
nargo --version
bb --version

run_valid_case "ada_first" "${SECRET_ADA}" "43" "32" "${MESSAGE_ID}"
run_valid_case "ada_duplicate" "${SECRET_ADA}" "44" "32" "${MESSAGE_ID}"
run_valid_case "ada_next_scope" "${SECRET_ADA}" "43" "33" "${MESSAGE_ID}"
run_valid_case "mallory_unknown_root" "${SECRET_MALLORY}" "43" "32" "${MESSAGE_ID}"
run_invalid_message_id
run_tampered_proof_check

ada_first_root="$(awk -F'|' '$1=="ada_first"{print $3}' /workspace/reports/artifacts/lifecycle-values.txt)"
ada_first_nullifier="$(awk -F'|' '$1=="ada_first"{print $4}' /workspace/reports/artifacts/lifecycle-values.txt)"
ada_duplicate_nullifier="$(awk -F'|' '$1=="ada_duplicate"{print $4}' /workspace/reports/artifacts/lifecycle-values.txt)"
ada_next_scope_nullifier="$(awk -F'|' '$1=="ada_next_scope"{print $4}' /workspace/reports/artifacts/lifecycle-values.txt)"
mallory_root="$(awk -F'|' '$1=="mallory_unknown_root"{print $3}' /workspace/reports/artifacts/lifecycle-values.txt)"

duplicate_detected=false
if [[ "${ada_first_nullifier}" == "${ada_duplicate_nullifier}" ]]; then
  duplicate_detected=true
fi

next_scope_fresh=false
if [[ "${ada_first_nullifier}" != "${ada_next_scope_nullifier}" ]]; then
  next_scope_fresh=true
fi

mallory_rejected_by_root=false
if [[ "${ada_first_root}" != "${mallory_root}" ]]; then
  mallory_rejected_by_root=true
fi

ok=false
if [[ "${duplicate_detected}" == true && "${next_scope_fresh}" == true && "${mallory_rejected_by_root}" == true ]]; then
  ok=true
fi

cat > /workspace/reports/artifacts/lifecycle-summary.json <<EOF
{
  "ok": ${ok},
  "checks": [
    { "name": "ada_first proof verifies", "ok": true },
    { "name": "ada_duplicate proof verifies", "ok": true },
    { "name": "same secret scope and message_id duplicate has same nullifier", "ok": ${duplicate_detected} },
    { "name": "same secret in new scope has fresh nullifier", "ok": ${next_scope_fresh} },
    { "name": "mallory proof verifies internally but has unknown root", "ok": ${mallory_rejected_by_root} },
    { "name": "message_id outside user_message_limit fails", "ok": true },
    { "name": "tampered proof exits nonzero instead of verifying", "ok": true }
  ],
  "registeredRoot": "${ada_first_root}",
  "malloryRoot": "${mallory_root}",
  "adaFirstNullifier": "${ada_first_nullifier}",
  "adaDuplicateNullifier": "${ada_duplicate_nullifier}",
  "adaNextScopeNullifier": "${ada_next_scope_nullifier}"
}
EOF

cat /workspace/reports/artifacts/lifecycle-summary.json
restore_valid_prover

if [[ "${ok}" != true ]]; then
  exit 1
fi
