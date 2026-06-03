import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPayload,
  createInitialState,
  normalizeMessage,
  setActiveProfile,
  submitMessage
} from "../src/rln-service.js";

const T0 = Date.UTC(2026, 5, 2, 12, 0, 0);
const T1 = T0 + 301_000;

test("valid first message accepted", async () => {
  const state = createInitialState();
  const result = await submitMessage(state, "ada", "first post", T0);
  assert.equal(result.status, "accepted");
  assert.equal(state.acceptedSignals.length, 1);
  assert.equal(state.acceptedSignals[0].proof.protocol, "groth16");
  assert.equal(state.acceptedSignals[0].proofPublicSignals.length, 5);
  assert.notEqual(state.acceptedSignals[0].merkleTreeRoot, "0");
});

test("duplicate in same epoch detected", async () => {
  const state = createInitialState();
  await submitMessage(state, "ada", "first post", T0);
  const result = await submitMessage(state, "ada", "second post", T0 + 1000);
  assert.equal(result.status, "duplicate");
  assert.equal(state.duplicateEvidence.length, 1);
});

test("same identity in new epoch accepted", async () => {
  const state = createInitialState();
  await submitMessage(state, "ada", "first post", T0);
  const result = await submitMessage(state, "ada", "new epoch post", T1);
  assert.equal(result.status, "accepted");
  assert.equal(state.acceptedSignals.length, 2);
});

test("different users can each post once in same epoch", async () => {
  const state = createInitialState();
  const ada = await submitMessage(state, "ada", "ada post", T0);
  const grace = await submitMessage(state, "grace", "grace post", T0 + 1000);
  assert.equal(ada.status, "accepted");
  assert.equal(grace.status, "accepted");
  assert.equal(state.acceptedSignals.length, 2);
  assert.notEqual(state.acceptedSignals[0].nullifier, state.acceptedSignals[1].nullifier);
});

test("switching active profiles works", () => {
  const state = createInitialState();
  const publicState = setActiveProfile(state, "grace");
  assert.equal(publicState.activeProfileId, "grace");
});

test("non-member or invalid profile rejected", async () => {
  const state = createInitialState();
  const result = await submitMessage(state, "mallory", "invalid post", T0);
  assert.equal(result.status, "rejected");
  assert.match(result.rejection.reason, /non-member/);
});

test("payload normalization", async () => {
  const state = createInitialState();
  const payload = await buildPayload(state, "ada", "  hello   audited   RLN  ", T0);
  assert.equal(normalizeMessage("  hello   audited   RLN  "), "hello audited RLN");
  assert.equal(payload.message, "hello audited RLN");
  assert.equal(typeof payload.externalNullifier, "string");
  assert.equal(payload.userMessageLimit, "1");
  assert.equal(payload.proof.protocol, "groth16");
});

test("duplicate evidence stores first and second signal references", async () => {
  const state = createInitialState();
  await submitMessage(state, "ada", "first", T0);
  const result = await submitMessage(state, "ada", "second", T0 + 1000);
  assert.equal(result.status, "duplicate");
  const evidence = state.duplicateEvidence[0];
  assert.ok(evidence.firstSignalId);
  assert.ok(evidence.firstSignal.id);
  assert.ok(evidence.secondSignal.id);
  assert.equal(evidence.firstSignal.profileId, "ada");
  assert.equal(evidence.secondSignal.profileId, "ada");
  assert.equal(evidence.firstSignal.proofPublicSignals.length, 5);
  assert.equal(evidence.secondSignal.proofPublicSignals.length, 5);
});
