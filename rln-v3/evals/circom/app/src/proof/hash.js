import { keccak256 } from "ethers/crypto"
import { toBeHex } from "ethers/utils"

export default function hash(message) {
  return (BigInt(keccak256(toBeHex(message, 32))) >> 8n).toString()
}

