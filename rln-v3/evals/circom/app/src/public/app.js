const verifier = document.querySelector("#verifier")
const accepted = document.querySelector("#accepted")
const duplicates = document.querySelector("#duplicates")
const rejected = document.querySelector("#rejected")
const stateView = document.querySelector("#state")
const resultView = document.querySelector("#result")
const submitButton = document.querySelector("#submit")
const resetButton = document.querySelector("#reset")
const scenarioButton = document.querySelector("#scenario")

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...options
  })
  const body = await response.json()

  if (!response.ok) {
    throw new Error(body.error ?? `Request failed: ${response.status}`)
  }

  return body
}

function renderState(state) {
  verifier.textContent = `${state.verifierMode} | root ${state.groupRoot.slice(0, 18)}...`
  accepted.textContent = state.counts.accepted
  duplicates.textContent = state.counts.duplicates
  rejected.textContent = state.counts.rejected
  stateView.textContent = JSON.stringify(
    {
      counts: state.counts,
      root: state.groupRoot,
      profiles: state.profiles.map(({ id, registered }) => ({ id, registered })),
      latestSignal: state.signals.at(-1),
      latestEvidence: state.duplicateEvidence.at(-1),
      latestRejection: state.rejections.at(-1)
    },
    null,
    2
  )
}

async function refresh() {
  renderState(await request("/api/state"))
}

async function withBusy(button, callback) {
  button.disabled = true
  resultView.textContent = "Generating and verifying proof..."

  try {
    const result = await callback()
    resultView.textContent = JSON.stringify(result, null, 2)
    renderState(result.state ?? result)
  } catch (error) {
    resultView.textContent = error.stack ?? error.message
  } finally {
    button.disabled = false
  }
}

submitButton.addEventListener("click", () =>
  withBusy(submitButton, () =>
    request("/api/submit", {
      method: "POST",
      body: JSON.stringify({
        profileId: document.querySelector("#profile").value,
        epoch: document.querySelector("#epoch").value,
        message: document.querySelector("#message").value
      })
    })
  )
)

resetButton.addEventListener("click", () =>
  withBusy(resetButton, () =>
    request("/api/reset", {
      method: "POST"
    })
  )
)

scenarioButton.addEventListener("click", () =>
  withBusy(scenarioButton, () =>
    request("/api/run-scenario", {
      method: "POST"
    })
  )
)

refresh()

