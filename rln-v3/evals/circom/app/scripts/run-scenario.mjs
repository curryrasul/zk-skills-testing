import { createService } from "../src/rln-v3-service.js"

const service = createService()
const result = await service.runScenario()

console.log(JSON.stringify(result, null, 2))

if (!result.ok) {
  process.exit(1)
}

process.exit(0)
