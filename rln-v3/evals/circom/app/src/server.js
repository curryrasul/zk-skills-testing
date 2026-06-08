import { createReadStream, existsSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { createService } from "./rln-v3-service.js"

const port = Number(process.env.PORT ?? 4184)
const service = createService()
const publicDir = fileURLToPath(new URL("./public", import.meta.url))

function sendJson(res, status, body) {
  const payload = JSON.stringify(body, null, 2)
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload)
  })
  res.end(payload)
}

async function readJson(req) {
  const chunks = []

  for await (const chunk of req) {
    chunks.push(chunk)
  }

  if (chunks.length === 0) {
    return {}
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"))
}

function contentType(filePath) {
  switch (extname(filePath)) {
    case ".html":
      return "text/html; charset=utf-8"
    case ".css":
      return "text/css; charset=utf-8"
    case ".js":
      return "text/javascript; charset=utf-8"
    default:
      return "application/octet-stream"
  }
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`)

  try {
    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, verifierMode: service.publicState().verifierMode })
    }

    if (req.method === "GET" && url.pathname === "/api/state") {
      return sendJson(res, 200, service.publicState())
    }

    if (req.method === "POST" && url.pathname === "/api/reset") {
      service.reset()
      return sendJson(res, 200, service.publicState())
    }

    if (req.method === "POST" && url.pathname === "/api/submit") {
      const input = await readJson(req)
      const result = await service.submitMessage(input)
      return sendJson(res, 200, result)
    }

    if (req.method === "POST" && url.pathname === "/api/run-scenario") {
      const result = await service.runScenario()
      return sendJson(res, result.ok ? 200 : 500, result)
    }

    let filePath = join(publicDir, url.pathname === "/" ? "index.html" : url.pathname)

    if (!filePath.startsWith(publicDir) || !existsSync(filePath)) {
      return sendJson(res, 404, { ok: false, error: "not found" })
    }

    res.writeHead(200, { "content-type": contentType(filePath) })
    createReadStream(filePath).pipe(res)
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error.message, stack: error.stack })
  }
}

createServer(route).listen(port, "0.0.0.0", () => {
  console.log(`RLN V3 eval app listening on http://localhost:${port}`)
})

