import { Group } from "@semaphore-protocol/core"
import { MAX_DEPTH, MIN_DEPTH } from "@semaphore-protocol/utils/constants"
import { maybeGetSnarkArtifacts, Project } from "@zk-kit/artifacts"
import { requireDefined, requireNumber, requireObject, requireTypes } from "@zk-kit/utils/error-handlers"
import { packGroth16Proof } from "@zk-kit/utils/proof-packing"
import { groth16 } from "snarkjs"
import hash from "./hash.js"
import toBigInt from "./to-bigint.js"

export default async function generateProof(
  identity,
  groupOrMerkleProof,
  message,
  scope,
  messageId,
  userMessageLimit,
  merkleTreeDepth,
  snarkArtifacts
) {
  requireDefined(identity, "identity")
  requireDefined(groupOrMerkleProof, "groupOrMerkleProof")
  requireDefined(message, "message")
  requireDefined(scope, "scope")
  requireDefined(messageId, "messageId")
  requireDefined(userMessageLimit, "userMessageLimit")

  requireObject(identity, "identity")
  requireObject(groupOrMerkleProof, "groupOrMerkleProof")
  requireTypes(message, "message", ["string", "bigint", "number", "Uint8Array"])
  requireTypes(scope, "scope", ["string", "bigint", "number", "Uint8Array"])
  requireTypes(messageId, "messageId", ["string", "bigint", "number"])
  requireTypes(userMessageLimit, "userMessageLimit", ["string", "bigint", "number"])

  if (merkleTreeDepth) {
    requireNumber(merkleTreeDepth, "merkleTreeDepth")
  }

  if (snarkArtifacts) {
    requireObject(snarkArtifacts, "snarkArtifacts")
  }

  message = toBigInt(message)
  scope = toBigInt(scope)
  userMessageLimit = toBigInt(userMessageLimit)
  messageId = toBigInt(messageId)

  let merkleProof

  if ("siblings" in groupOrMerkleProof) {
    merkleProof = groupOrMerkleProof
  } else if (groupOrMerkleProof instanceof Group) {
    const leafIndex = groupOrMerkleProof.indexOf(identity.commitment)
    merkleProof = groupOrMerkleProof.generateMerkleProof(leafIndex)
  } else {
    throw new TypeError("groupOrMerkleProof must be a Semaphore Group or Merkle proof")
  }

  const merkleProofLength = merkleProof.siblings.length

  if (merkleTreeDepth !== undefined) {
    if (merkleTreeDepth < MIN_DEPTH || merkleTreeDepth > MAX_DEPTH) {
      throw new TypeError(`The tree depth must be a number between ${MIN_DEPTH} and ${MAX_DEPTH}`)
    }
  } else {
    merkleTreeDepth = merkleProofLength !== 0 ? merkleProofLength : 1
  }

  snarkArtifacts ??= await maybeGetSnarkArtifacts(Project.SEMAPHORE, {
    parameters: [merkleTreeDepth],
    version: "4.0.0"
  })

  const merkleProofSiblings = [...merkleProof.siblings]

  for (let i = 0; i < merkleTreeDepth; i += 1) {
    if (merkleProofSiblings[i] === undefined) {
      merkleProofSiblings[i] = 0n
    }
  }

  const { proof, publicSignals } = await groth16.fullProve(
    {
      secret: identity.secretScalar,
      userMessageLimit,
      messageId,
      merkleProofLength,
      merkleProofIndex: merkleProof.index,
      merkleProofSiblings,
      x: hash(message),
      scope: hash(scope)
    },
    snarkArtifacts.wasm,
    snarkArtifacts.zkey
  )

  return {
    y: publicSignals[0],
    merkleTreeDepth,
    merkleTreeRoot: publicSignals[1],
    nullifier: publicSignals[2],
    message: message.toString(),
    scope: scope.toString(),
    points: packGroth16Proof(proof)
  }
}

