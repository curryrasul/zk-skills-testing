import { createService } from "../src/noir-rln-service.js"

const service = createService()
const scenario = await service.runScenario()
console.log(JSON.stringify(scenario, null, 2))
process.exit(scenario.ok ? 0 : 1)
