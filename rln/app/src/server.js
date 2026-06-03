import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createInitialState,
  getPublicState,
  resetState,
  setActiveProfile,
  submitMessage
} from "./rln-service.js";
import { runRealRlnProofSmoke } from "./real-rln-proof.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(__dirname, "public");
const port = Number(process.env.PORT || 4173);
const state = createInitialState();

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8"
};

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const safePath = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = join(publicDir, safePath);
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, service: "rln-skill-eval" });
    }
    if (req.method === "GET" && url.pathname === "/api/state") {
      return sendJson(res, 200, getPublicState(state));
    }
    if (req.method === "POST" && url.pathname === "/api/real-proof-smoke") {
      return sendJson(res, 200, await runRealRlnProofSmoke());
    }
    if (req.method === "POST" && url.pathname === "/api/reset") {
      return sendJson(res, 200, resetState(state));
    }
    if (req.method === "POST" && url.pathname === "/api/active-profile") {
      const body = await readJson(req);
      return sendJson(res, 200, setActiveProfile(state, body.profileId));
    }
    if (req.method === "POST" && url.pathname === "/api/messages") {
      const body = await readJson(req);
      return sendJson(res, 200, await submitMessage(state, body.profileId, body.message));
    }
    if (url.pathname.startsWith("/api/")) {
      return sendJson(res, 404, { error: "Unknown API route" });
    }
    return serveStatic(req, res);
  } catch (error) {
    return sendJson(res, 400, { error: error.message });
  }
});

if (process.env.NODE_ENV !== "test") {
  server.listen(port, "0.0.0.0", () => {
    console.log(`RLN eval app listening on http://0.0.0.0:${port}`);
  });
}
