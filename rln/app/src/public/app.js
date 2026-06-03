let state;

const el = {
  epoch: document.querySelector("#epoch"),
  profiles: document.querySelector("#profiles"),
  activeProfile: document.querySelector("#active-profile"),
  message: document.querySelector("#message"),
  send: document.querySelector("#send"),
  duplicate: document.querySelector("#send-duplicate"),
  result: document.querySelector("#result"),
  messages: document.querySelector("#messages"),
  evidence: document.querySelector("#evidence"),
  debug: document.querySelector("#debug"),
  reset: document.querySelector("#reset"),
  realProof: document.querySelector("#real-proof")
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

function short(value) {
  const text = String(value);
  return text.length > 18 ? `${text.slice(0, 9)}...${text.slice(-6)}` : text;
}

function activeProfile() {
  return state.profiles.find((profile) => profile.id === state.activeProfileId);
}

function renderProfiles() {
  el.profiles.innerHTML = "";
  state.profiles.forEach((profile) => {
    const button = document.createElement("button");
    button.className = `profile ${profile.id === state.activeProfileId ? "active" : ""}`;
    button.dataset.profileId = profile.id;
    button.innerHTML = `
      <span>
        <strong>${profile.name}</strong>
        <span class="meta">${profile.identityCommitment}</span>
      </span>
      <span class="status ${profile.role === "invalid" ? "invalid" : ""}">${profile.role}</span>
    `;
    button.addEventListener("click", async () => {
      state = await api("/api/active-profile", {
        method: "POST",
        body: JSON.stringify({ profileId: profile.id })
      });
      render();
    });
    el.profiles.append(button);
  });
}

function renderMessages() {
  el.messages.innerHTML = "";
  if (state.acceptedMessages.length === 0) {
    el.messages.innerHTML = `<div class="meta">No accepted messages yet.</div>`;
    return;
  }
  state.acceptedMessages.forEach((message) => {
    const item = document.createElement("article");
    item.className = "item";
    item.innerHTML = `
      <strong>${message.profileName}</strong>
      <p>${message.message}</p>
      <div class="meta">epoch ${message.epoch} · nullifier ${short(message.nullifier)}</div>
    `;
    el.messages.append(item);
  });
}

function renderEvidence() {
  el.evidence.innerHTML = "";
  if (state.duplicateEvidence.length === 0) {
    el.evidence.innerHTML = `<div class="meta">No duplicate evidence stored.</div>`;
    return;
  }
  state.duplicateEvidence.forEach((evidence) => {
    const item = document.createElement("article");
    item.className = "item";
    item.innerHTML = `
      <strong>Duplicate in epoch ${evidence.epoch}</strong>
      <p>First signal ${short(evidence.firstSignalId)} and second signal ${short(evidence.secondSignal.id)}</p>
      <div class="meta">nullifier ${short(evidence.nullifier)}</div>
    `;
    el.evidence.append(item);
  });
}

function renderDebug() {
  const profile = activeProfile();
  el.debug.textContent = JSON.stringify({
    appId: state.appId,
    rlnIdentifier: state.rlnIdentifier,
    merkleRoot: state.merkleRoot,
    verifierMode: state.verifierMode,
    activeProfile: profile && { id: profile.id, role: profile.role, identityCommitment: profile.identityCommitment },
    rejectedSignals: state.rejectedSignals.slice(0, 3)
  }, null, 2);
}

function render() {
  const profile = activeProfile();
  el.epoch.textContent = state.epoch;
  el.activeProfile.textContent = profile ? `${profile.name} · ${profile.role}` : "No profile";
  renderProfiles();
  renderMessages();
  renderEvidence();
  renderDebug();
}

async function submit(message) {
  const profile = activeProfile();
  const response = await api("/api/messages", {
    method: "POST",
    body: JSON.stringify({ profileId: profile.id, message })
  });
  state = response.state;
  el.result.className = `result ${response.status}`;
  if (response.status === "accepted") {
    el.result.textContent = `Accepted: ${response.signal.message}`;
  } else if (response.status === "duplicate") {
    el.result.textContent = `Duplicate detected: first=${short(response.evidence.firstSignalId)}, second=${short(response.evidence.secondSignal.id)}`;
  } else {
    el.result.textContent = `Rejected: ${response.rejection.reason}`;
  }
  render();
}

el.send.addEventListener("click", () => submit(el.message.value || "hello from rln eval"));
el.duplicate.addEventListener("click", () => submit(el.message.value || "hello from rln eval"));
el.reset.addEventListener("click", async () => {
  state = await api("/api/reset", { method: "POST" });
  el.result.className = "result";
  el.result.textContent = "Ready";
  render();
});
el.realProof.addEventListener("click", async () => {
  el.result.className = "result";
  el.result.textContent = "Generating real Groth16 proof...";
  const proofResult = await api("/api/real-proof-smoke", { method: "POST" });
  el.result.className = "result accepted";
  el.result.textContent = `Real RLN proof verified: ${proofResult.verified}`;
  el.debug.textContent = JSON.stringify(proofResult, null, 2);
});

state = await api("/api/state");
render();
