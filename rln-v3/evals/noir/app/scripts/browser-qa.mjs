import { writeFile } from "node:fs/promises"
import { chromium } from "playwright"

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:4185"
const screenshotPath = process.env.SCREENSHOT_PATH ?? "/workspace/reports/artifacts/browser-qa-noir.png"
const reportPath = process.env.BROWSER_QA_JSON ?? "/workspace/reports/artifacts/browser-qa-noir.json"

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })

await page.goto(baseUrl, { waitUntil: "networkidle" })
await page.click("#scenario")
await page.waitForFunction(() => document.querySelector("#result")?.textContent.includes('"ok": true'), null, {
  timeout: 120000
})

const result = await page.evaluate(() => {
  const parse = (selector) => JSON.parse(document.querySelector(selector).textContent)

  return {
    title: document.title,
    verifier: document.querySelector("#verifier").textContent,
    accepted: document.querySelector("#accepted").textContent,
    duplicates: document.querySelector("#duplicates").textContent,
    rejected: document.querySelector("#rejected").textContent,
    result: parse("#result"),
    state: parse("#state")
  }
})

await page.screenshot({ path: screenshotPath, fullPage: true })
await browser.close()

const summary = {
  ok: result.result.ok === true,
  title: result.title,
  verifier: result.verifier,
  counts: {
    accepted: result.accepted,
    duplicates: result.duplicates,
    rejected: result.rejected
  },
  checks: result.result.checks,
  screenshotPath
}

await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`)
console.log(JSON.stringify(summary, null, 2))

if (!summary.ok) {
  process.exit(1)
}
