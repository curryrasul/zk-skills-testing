const statusEl = document.querySelector("#status")
const formEl = document.querySelector("#vote-form")
const logEl = document.querySelector("#log")
const chainStateEl = document.querySelector("#chain-state")
const yesCountEl = document.querySelector("#yes-count")
const noCountEl = document.querySelector("#no-count")
const totalCountEl = document.querySelector("#total-count")

function addLog(result) {
  const entry = document.createElement("div")
  entry.className = `entry ${result.ok ? "accepted" : "rejected"}`
  entry.textContent = `${result.ok ? "ACCEPTED" : "REJECTED"} ${result.profileName} choice ${result.choice}; off-chain proof verified: ${result.offchainVerified}; nullifier: ${result.nullifier || "n/a"}`
  logEl.prepend(entry)
}

async function refreshState() {
  const state = await fetch("/api/state").then((res) => res.json())

  statusEl.textContent = `${state.verifierMode}; group ${state.ballot.groupId}; root matches: ${state.group.chainRoot === state.group.offchainRoot}`
  yesCountEl.textContent = state.ballot.yesVotes
  noCountEl.textContent = state.ballot.noVotes
  totalCountEl.textContent = state.ballot.totalVotes
  chainStateEl.textContent = JSON.stringify(
    {
      contracts: state.contracts,
      ballot: state.ballot,
      group: state.group,
      accepted: state.acceptedVotes.length,
      rejected: state.rejectedVotes.length
    },
    null,
    2
  )
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault()

  const button = formEl.querySelector("button")
  button.disabled = true
  statusEl.textContent = "Generating Semaphore proof..."

  const payload = {
    profileName: document.querySelector("#profile").value,
    choice: Number(document.querySelector("#choice").value),
    mode: document.querySelector("#mode").value
  }

  const response = await fetch("/api/vote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })

  const result = await response.json()
  addLog(result)
  await refreshState()
  button.disabled = false
})

refreshState().catch((error) => {
  statusEl.textContent = error.message
})
