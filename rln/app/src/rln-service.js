import crypto from "node:crypto";
import {
  asString,
  calculateIdentityCommitment,
  calculateRateCommitment,
  calculateRlnOutput,
  buildMerkleProof,
  deriveExternalNullifierField,
  deriveMessageX,
  fieldHash,
  generateAndVerifyRlnProof,
  verifyRlnProof
} from "./real-rln-proof.js";

export const APP_ID = "local-rln-chat-eval";
export const RLN_IDENTIFIER = "rln-audited-local-eval-v1";
export const USER_MESSAGE_LIMIT = "1";
export const MESSAGE_ID = "0";

export function normalizeMessage(message) {
  return String(message ?? "").trim().replace(/\s+/g, " ");
}

export function deriveEpoch(now = Date.now(), epochSeconds = Number(process.env.EPOCH_SECONDS || 300)) {
  return Math.floor(now / 1000 / epochSeconds).toString();
}

export function hashMessage(message) {
  return fieldHash("message", normalizeMessage(message));
}

function registeredProfiles(profiles) {
  return profiles.filter((profile) => profile.role === "registered");
}

function rateCommitmentsForState(state) {
  return registeredProfiles(state.profiles).map((profile) => profile.rateCommitment);
}

function publicProfile(profile) {
  const { identitySecret, ...safeProfile } = profile;
  return safeProfile;
}

export function createInitialState() {
  const seedProfiles = [
    { id: "ada", name: "Ada", role: "registered", identitySecret: "10101" },
    { id: "grace", name: "Grace", role: "registered", identitySecret: "20202" },
    { id: "linus", name: "Linus", role: "registered", identitySecret: "30303" },
    { id: "mallory", name: "Mallory", role: "invalid", identitySecret: undefined }
  ];

  const profiles = seedProfiles.map((profile) => {
    if (profile.role !== "registered") {
      return {
        ...profile,
        identityCommitment: "unregistered",
        rateCommitment: "unregistered",
        leafIndex: null
      };
    }
    return {
      ...profile,
      identityCommitment: asString(calculateIdentityCommitment(profile.identitySecret)),
      rateCommitment: asString(calculateRateCommitment(profile.identitySecret, USER_MESSAGE_LIMIT)),
      leafIndex: null
    };
  });

  let nextLeafIndex = 0;
  for (const profile of profiles) {
    if (profile.role === "registered") {
      profile.leafIndex = nextLeafIndex;
      nextLeafIndex += 1;
    }
  }

  const state = {
    profiles,
    activeProfileId: "ada",
    acceptedSignals: [],
    duplicateEvidence: [],
    rejectedSignals: [],
    verifierMode: "real-circom-rln-groth16",
    artifactDir: process.env.RLN_ARTIFACT_DIR || "/workspace/artifacts/circom-rln/rln",
    merkleRoot: "0"
  };
  state.merkleRoot = computeCurrentMerkleRoot(state);
  return state;
}

export function computeCurrentMerkleRoot(state) {
  const commitments = rateCommitmentsForState(state);
  if (commitments.length === 0) return "0";
  const firstRegistered = registeredProfiles(state.profiles)[0];
  return asString(buildMerkleProof(commitments, firstRegistered.leafIndex).root);
}

export async function refreshMerkleRoot(state) {
  const firstRegistered = registeredProfiles(state.profiles)[0];
  if (!firstRegistered) {
    state.merkleRoot = "0";
    return state.merkleRoot;
  }
  const proofResult = await generateAndVerifyRlnProof({
    artifactDir: state.artifactDir,
    appId: APP_ID,
    epoch: "root-refresh",
    rlnIdentifier: RLN_IDENTIFIER,
    messageHash: "1",
    identitySecret: firstRegistered.identitySecret,
    userMessageLimit: USER_MESSAGE_LIMIT,
    messageId: MESSAGE_ID,
    rateCommitments: rateCommitmentsForState(state),
    leafIndex: firstRegistered.leafIndex
  });
  state.merkleRoot = proofResult.merkleRoot;
  return state.merkleRoot;
}

export function getPublicState(state) {
  return {
    appId: APP_ID,
    rlnIdentifier: RLN_IDENTIFIER,
    epoch: deriveEpoch(),
    verifierMode: state.verifierMode,
    merkleRoot: state.merkleRoot,
    activeProfileId: state.activeProfileId,
    profiles: state.profiles.map(publicProfile),
    acceptedMessages: state.acceptedSignals.map(({ proof, proofPublicSignals, ...signal }) => signal),
    duplicateEvidence: state.duplicateEvidence,
    rejectedSignals: state.rejectedSignals
  };
}

export function setActiveProfile(state, profileId) {
  if (!state.profiles.some((profile) => profile.id === profileId)) {
    throw new Error("Unknown profile");
  }
  state.activeProfileId = profileId;
  return getPublicState(state);
}

export function resetState(state) {
  const next = createInitialState();
  Object.keys(state).forEach((key) => delete state[key]);
  Object.assign(state, next);
  return getPublicState(state);
}

export function buildPublicPayloadBase(state, profileId, rawMessage, now = Date.now()) {
  const profile = state.profiles.find((candidate) => candidate.id === profileId);
  if (!profile) throw new Error("Unknown profile");

  const message = normalizeMessage(rawMessage);
  if (!message) throw new Error("Message cannot be empty");

  const epoch = deriveEpoch(now);
  const messageHash = hashMessage(message);
  return {
    profile,
    payload: {
      appId: APP_ID,
      epoch,
      rlnIdentifier: RLN_IDENTIFIER,
      externalNullifier: deriveExternalNullifierField(APP_ID, epoch, RLN_IDENTIFIER),
      messageId: MESSAGE_ID,
      userMessageLimit: USER_MESSAGE_LIMIT,
      message,
      messageHash,
      merkleTreeRoot: state.merkleRoot,
      nullifier: "0",
      share: { x: deriveMessageX(APP_ID, epoch, messageHash), y: "0" },
      proof: null,
      profileId
    }
  };
}

export async function buildPayload(state, profileId, rawMessage, now = Date.now()) {
  const { profile, payload } = buildPublicPayloadBase(state, profileId, rawMessage, now);
  if (profile.role !== "registered") {
    return {
      ...payload,
      nullifier: fieldHash("invalid", profile.id, payload.epoch),
      proof: { valid: false, reason: "profile is not a registered member" }
    };
  }

  const proofResult = await generateAndVerifyRlnProof({
    artifactDir: state.artifactDir,
    appId: APP_ID,
    epoch: payload.epoch,
    rlnIdentifier: RLN_IDENTIFIER,
    messageHash: payload.messageHash,
    identitySecret: profile.identitySecret,
    userMessageLimit: USER_MESSAGE_LIMIT,
    messageId: MESSAGE_ID,
    rateCommitments: rateCommitmentsForState(state),
    leafIndex: profile.leafIndex
  });

  return {
    ...payload,
    externalNullifier: proofResult.externalNullifier,
    merkleTreeRoot: proofResult.merkleRoot,
    nullifier: proofResult.nullifier,
    share: proofResult.share,
    proof: proofResult.proof,
    proofPublicSignals: proofResult.publicSignals,
    proofShape: proofResult.proofShape
  };
}

export async function verifyPayload(state, payload) {
  const profile = state.profiles.find((candidate) => candidate.id === payload.profileId);
  if (!profile || profile.role !== "registered") {
    return { ok: false, reason: "non-member profile rejected at verifier boundary" };
  }
  if (payload.appId !== APP_ID) return { ok: false, reason: "wrong appId" };
  if (payload.externalNullifier !== deriveExternalNullifierField(payload.appId, payload.epoch, payload.rlnIdentifier)) {
    return { ok: false, reason: "externalNullifier mismatch" };
  }
  if (payload.messageHash !== hashMessage(payload.message)) return { ok: false, reason: "message hash mismatch" };
  if (!payload.proof || !payload.proofPublicSignals) return { ok: false, reason: "missing Groth16 proof" };

  const expected = calculateRlnOutput(
    profile.identitySecret,
    deriveMessageX(payload.appId, payload.epoch, payload.messageHash),
    payload.externalNullifier,
    payload.messageId
  );

  const proofVerification = await verifyRlnProof({
    artifactDir: state.artifactDir,
    proof: payload.proof,
    publicSignals: payload.proofPublicSignals,
    expected: {
      y: expected.y,
      root: payload.merkleTreeRoot,
      nullifier: expected.nullifier
    }
  });
  if (!proofVerification.ok) return proofVerification;
  return { ok: true };
}

export async function submitMessage(state, profileId, rawMessage, now = Date.now()) {
  const payload = await buildPayload(state, profileId, rawMessage, now);
  const verification = await verifyPayload(state, payload);
  const id = crypto.randomUUID();

  if (!verification.ok) {
    const rejection = {
      id,
      profileId,
      reason: verification.reason,
      payload: { ...payload, proof: "[redacted proof]" },
      createdAt: new Date(now).toISOString()
    };
    state.rejectedSignals.unshift(rejection);
    return { status: "rejected", rejection, state: getPublicState(state) };
  }

  const duplicateKey = `${payload.appId}:${payload.epoch}:${payload.nullifier}`;
  const firstSignal = state.acceptedSignals.find((signal) => signal.duplicateKey === duplicateKey);
  const signal = {
    id,
    duplicateKey,
    profileId,
    profileName: state.profiles.find((profile) => profile.id === profileId)?.name,
    createdAt: new Date(now).toISOString(),
    ...payload
  };

  if (firstSignal) {
    const evidence = {
      id: crypto.randomUUID(),
      appId: payload.appId,
      epoch: payload.epoch,
      nullifier: payload.nullifier,
      firstSignalId: firstSignal.id,
      secondSignal: {
        id: signal.id,
        profileId: signal.profileId,
        messageHash: signal.messageHash,
        share: signal.share,
        proofPublicSignals: signal.proofPublicSignals,
        createdAt: signal.createdAt
      },
      firstSignal: {
        id: firstSignal.id,
        profileId: firstSignal.profileId,
        messageHash: firstSignal.messageHash,
        share: firstSignal.share,
        proofPublicSignals: firstSignal.proofPublicSignals,
        createdAt: firstSignal.createdAt
      }
    };
    state.duplicateEvidence.unshift(evidence);
    return { status: "duplicate", evidence, state: getPublicState(state) };
  }

  state.acceptedSignals.unshift(signal);
  return { status: "accepted", signal: { ...signal, proof: "[redacted proof]" }, state: getPublicState(state) };
}
