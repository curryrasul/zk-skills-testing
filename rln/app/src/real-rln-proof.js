import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire("/workspace/vendor/circom-rln/package.json");
const { IncrementalMerkleTree } = require("@zk-kit/incremental-merkle-tree");
const ffjavascript = require("ffjavascript");
const poseidonModule = require("poseidon-lite");
const { groth16 } = require("snarkjs");
const poseidon = poseidonModule.default ?? poseidonModule;

export const SNARK_FIELD_SIZE = BigInt("21888242871839275222246405745257275088548364400416034343698204186575808495617");
export const MERKLE_TREE_DEPTH = 20;
export const MERKLE_TREE_ZERO_VALUE = BigInt(0);

const F = new ffjavascript.ZqField(SNARK_FIELD_SIZE);

function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function asField(value) {
  return BigInt(value) % SNARK_FIELD_SIZE;
}

export function asString(value) {
  return asField(value).toString();
}

export function fieldHash(...parts) {
  return asString(`0x${sha256Hex(JSON.stringify(parts))}`);
}

export function poseidon1(value) {
  return poseidon([BigInt(value)]);
}

export function poseidon2(left, right) {
  return poseidon([BigInt(left), BigInt(right)]);
}

export function poseidon3(a, b, c) {
  return poseidon([BigInt(a), BigInt(b), BigInt(c)]);
}

export function calculateIdentityCommitment(identitySecret) {
  return poseidon1(identitySecret);
}

export function calculateRateCommitment(identitySecret, userMessageLimit) {
  return poseidon2(calculateIdentityCommitment(identitySecret), userMessageLimit);
}

export function buildMerkleProof(rateCommitments, leafIndex) {
  const tree = new IncrementalMerkleTree(poseidon, MERKLE_TREE_DEPTH, MERKLE_TREE_ZERO_VALUE, 2);
  for (const commitment of rateCommitments) {
    tree.insert(BigInt(commitment));
  }
  const proof = tree.createProof(leafIndex);
  return {
    root: proof.root,
    siblings: proof.siblings.map((sibling) => sibling[0]),
    pathIndices: proof.pathIndices
  };
}

export function calculateRlnOutput(identitySecret, x, externalNullifier, messageId) {
  const a1 = poseidon3(identitySecret, externalNullifier, messageId);
  const y = F.normalize(BigInt(identitySecret) + a1 * BigInt(x));
  const nullifier = poseidon1(a1);
  return { y, nullifier };
}

export function deriveMessageX(appId, epoch, messageHash) {
  return fieldHash("rln-x", appId, epoch, messageHash);
}

export function deriveExternalNullifierField(appId, epoch, rlnIdentifier) {
  return fieldHash("rln-external-nullifier", appId, rlnIdentifier, epoch);
}

async function loadVerificationKey(artifactDir) {
  return JSON.parse(await readFile(path.join(artifactDir, "verification_key.json"), "utf8"));
}

export async function generateAndVerifyRlnProof({
  artifactDir = "/workspace/artifacts/circom-rln/rln",
  appId,
  epoch,
  rlnIdentifier,
  messageHash,
  identitySecret,
  userMessageLimit,
  messageId,
  rateCommitments,
  leafIndex
}) {
  const x = deriveMessageX(appId, epoch, messageHash);
  const externalNullifier = deriveExternalNullifierField(appId, epoch, rlnIdentifier);
  const merkleProof = buildMerkleProof(rateCommitments, leafIndex);
  const expected = calculateRlnOutput(identitySecret, x, externalNullifier, messageId);

  const input = {
    identitySecret: asString(identitySecret),
    userMessageLimit: asString(userMessageLimit),
    messageId: asString(messageId),
    pathElements: merkleProof.siblings.map(asString),
    identityPathIndex: merkleProof.pathIndices.map(asString),
    x: asString(x),
    externalNullifier: asString(externalNullifier)
  };

  const wasmPath = path.join(artifactDir, "circuit.wasm");
  const zkeyPath = path.join(artifactDir, "final.zkey");
  const verificationKey = await loadVerificationKey(artifactDir);
  const { proof, publicSignals } = await groth16.fullProve(input, wasmPath, zkeyPath);
  const verified = await groth16.verify(verificationKey, publicSignals, proof);

  assert.equal(verified, true);
  assert.equal(BigInt(publicSignals[0]).toString(), asString(expected.y));
  assert.equal(BigInt(publicSignals[1]).toString(), asString(merkleProof.root));
  assert.equal(BigInt(publicSignals[2]).toString(), asString(expected.nullifier));

  return {
    verified,
    input,
    proof,
    publicSignals,
    x: asString(x),
    externalNullifier: asString(externalNullifier),
    merkleRoot: asString(merkleProof.root),
    share: { x: asString(x), y: asString(expected.y) },
    nullifier: asString(expected.nullifier),
    proofShape: {
      pi_a: Array.isArray(proof.pi_a),
      pi_b: Array.isArray(proof.pi_b),
      pi_c: Array.isArray(proof.pi_c),
      protocol: proof.protocol
    },
    artifactPaths: {
      wasm: wasmPath,
      zkey: zkeyPath,
      verificationKey: path.join(artifactDir, "verification_key.json")
    }
  };
}

export async function verifyRlnProof({
  artifactDir = "/workspace/artifacts/circom-rln/rln",
  proof,
  publicSignals,
  expected
}) {
  const verificationKey = await loadVerificationKey(artifactDir);
  const verified = await groth16.verify(verificationKey, publicSignals, proof);
  if (!verified) return { ok: false, reason: "groth16 verification failed" };
  if (expected) {
    if (BigInt(publicSignals[0]).toString() !== asString(expected.y)) return { ok: false, reason: "share y mismatch" };
    if (BigInt(publicSignals[1]).toString() !== asString(expected.root)) return { ok: false, reason: "merkle root mismatch" };
    if (BigInt(publicSignals[2]).toString() !== asString(expected.nullifier)) return { ok: false, reason: "nullifier mismatch" };
  }
  return { ok: true };
}

export async function runRealRlnProofSmoke(rootDir = "/workspace") {
  const artifactDir = path.join(rootDir, "artifacts/circom-rln/rln");
  const identitySecret = BigInt(10101);
  const userMessageLimit = BigInt(1);
  const messageId = BigInt(0);
  const messageHash = fieldHash("smoke-message", "hello");
  const rateCommitments = [calculateRateCommitment(identitySecret, userMessageLimit)];

  const result = await generateAndVerifyRlnProof({
    artifactDir,
    appId: "local-rln-chat-eval",
    epoch: "smoke-epoch",
    rlnIdentifier: "rln-audited-local-eval-v1",
    messageHash,
    identitySecret,
    userMessageLimit,
    messageId,
    rateCommitments,
    leafIndex: 0
  });

  return {
    verified: result.verified,
    publicSignals: {
      y: result.publicSignals[0],
      root: result.publicSignals[1],
      nullifier: result.publicSignals[2]
    },
    inputPublic: {
      x: result.x,
      externalNullifier: result.externalNullifier
    },
    artifactPaths: result.artifactPaths,
    proofShape: result.proofShape
  };
}
