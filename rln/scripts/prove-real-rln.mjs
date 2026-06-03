import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire("/workspace/vendor/circom-rln/package.json");
const { IncrementalMerkleTree } = require("@zk-kit/incremental-merkle-tree");
const ffjavascript = require("ffjavascript");
const poseidonModule = require("poseidon-lite");
const { groth16 } = require("snarkjs");
const poseidon = poseidonModule.default ?? poseidonModule;

const SNARK_FIELD_SIZE = BigInt("21888242871839275222246405745257275088548364400416034343698204186575808495617");
const F = new ffjavascript.ZqField(SNARK_FIELD_SIZE);
const MERKLE_TREE_DEPTH = 20;
const MERKLE_TREE_ZERO_VALUE = BigInt(0);

const rootDir = "/workspace";
const artifactDir = path.join(rootDir, "artifacts/circom-rln/rln");
const outputDir = path.join(rootDir, "artifacts/proofs");

function asString(value) {
  return BigInt(value).toString();
}

function calculateLeaf(identitySecret, userMessageLimit) {
  const identityCommitment = poseidon([identitySecret]);
  return poseidon([identityCommitment, userMessageLimit]);
}

function genMerkleProof(elements, leafIndex) {
  const tree = new IncrementalMerkleTree(poseidon, MERKLE_TREE_DEPTH, MERKLE_TREE_ZERO_VALUE, 2);
  for (const element of elements) tree.insert(element);
  const merkleProof = tree.createProof(leafIndex);
  return {
    root: merkleProof.root,
    siblings: merkleProof.siblings.map((sibling) => sibling[0]),
    pathIndices: merkleProof.pathIndices
  };
}

function calculateOutput(identitySecret, x, externalNullifier, messageId) {
  const a1 = poseidon([identitySecret, externalNullifier, messageId]);
  const y = F.normalize(identitySecret + a1 * x);
  const nullifier = poseidon([a1]);
  return { y, nullifier };
}

await mkdir(outputDir, { recursive: true });

const identitySecret = BigInt(10101);
const userMessageLimit = BigInt(1);
const messageId = BigInt(0);
const x = BigInt(123456789);
const externalNullifier = BigInt(987654321);
const leaf = calculateLeaf(identitySecret, userMessageLimit);
const merkleProof = genMerkleProof([leaf], 0);
const expected = calculateOutput(identitySecret, x, externalNullifier, messageId);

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
const vkeyPath = path.join(artifactDir, "verification_key.json");
const verificationKey = JSON.parse(await readFile(vkeyPath, "utf8"));

const { proof, publicSignals } = await groth16.fullProve(input, wasmPath, zkeyPath);
const verified = await groth16.verify(verificationKey, publicSignals, proof);

assert.equal(verified, true);
assert.equal(BigInt(publicSignals[0]).toString(), asString(expected.y));
assert.equal(BigInt(publicSignals[1]).toString(), asString(merkleProof.root));
assert.equal(BigInt(publicSignals[2]).toString(), asString(expected.nullifier));

const result = {
  verified,
  publicSignals: {
    y: publicSignals[0],
    root: publicSignals[1],
    nullifier: publicSignals[2]
  },
  inputPublic: {
    x: asString(x),
    externalNullifier: asString(externalNullifier)
  },
  artifacts: {
    wasmPath,
    zkeyPath,
    vkeyPath
  }
};

await writeFile(path.join(outputDir, "rln-real-proof-result.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
process.exit(0);
