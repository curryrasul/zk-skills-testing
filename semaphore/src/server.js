const express = require("express")
const path = require("node:path")
const { SemaphoreVotingService } = require("./semaphore-voting-service")

const app = express()
const service = new SemaphoreVotingService()
const port = Number(process.env.PORT || 4184)

app.use(express.json())
app.use(express.static(path.join(__dirname, "public")))

app.get("/api/state", async (_req, res) => {
  res.json(await service.snapshot())
})

app.post("/api/vote", async (req, res) => {
  const { profileName, choice, mode } = req.body
  const options = {}

  if (mode === "non-member") {
    options.nonMember = true
  }

  if (mode === "tamper-message") {
    options.tamperMessage = choice === 1 ? 2 : 1
  }

  if (mode === "tamper-scope") {
    options.tamperScope = 777
  }

  const result = await service.vote(profileName, Number(choice), options)
  res.status(result.ok ? 200 : 400).json(result)
})

app.post("/api/reset", async (_req, res) => {
  process.exitCode = 0
  res.json({ ok: true, note: "Restart the app process for a clean local chain." })
})

app.listen(port, async () => {
  await service.init()
  console.log(`Semaphore voting eval app listening on http://localhost:${port}`)
})
