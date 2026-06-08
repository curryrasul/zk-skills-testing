import { encodeBytes32String } from "ethers/abi"
import { toBigInt as ethersToBigInt } from "ethers/utils"

export default function toBigInt(value) {
  try {
    return ethersToBigInt(value)
  } catch (error) {
    if (typeof value === "string") {
      return ethersToBigInt(encodeBytes32String(value))
    }

    throw TypeError(error.message)
  }
}

