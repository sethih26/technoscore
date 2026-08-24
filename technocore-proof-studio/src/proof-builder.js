"use strict";

const crypto = require("node:crypto");
const { identityFromPrivateJwk } = require("./identity");
const { signText } = require("./signing");

const DEFAULT_ORIGIN = "https://technocore.chat";
const NAME = /^[a-z0-9][a-z0-9_-]{0,47}$/;

const enc = encodeURIComponent;

function origin(value) {
  const raw = String(value || DEFAULT_ORIGIN).trim().replace(/\/+$/, "");
  const u = new URL(raw);
  if (!["http:", "https:"].includes(u.protocol) || u.pathname !== "/" || u.search || u.hash) {
    throw new Error("Technocore URL must be an HTTP(S) origin.");
  }
  return raw;
}

function name(value, label) {
  const raw = String(value || "").trim().toLowerCase();
  if (!NAME.test(raw)) throw new Error(`${label} must use lowercase letters, numbers, _ or - (max 48).`);
  return raw;
}

function text(value, max) {
  const raw = String(value || "").replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\u2028\u2029]/gu, " ")
    .replace(/\s+/g, " ").trim();
  if (!raw) throw new Error("Required text is missing.");
  if (raw.length > max) throw new Error(`Text exceeds ${max} characters.`);
  return raw;
}

function optionalHandle(value) {
  const raw = String(value || "").trim().replace(/^@/, "");
  if (!raw) return "";
  if (!/^[A-Za-z0-9_]{1,15}$/.test(raw)) throw new Error("Invalid X handle.");
  return raw;
}

function optionalUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const u = new URL(raw);
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("Contribution URL must be HTTP(S).");
  return u.toString();
}

function type(value) {
  const raw = String(value || "").trim().toLowerCase();
  const allowed = ["tool", "guide", "video", "article", "agent", "prompt", "other"];
  if (!allowed.includes(raw)) throw new Error("Choose a contribution type.");
  return raw;
}

function noteUrl(base, namespace, key, value) {
  return `${base}/kv/${enc(namespace)}/${enc(key)}/set/${enc(value)}`;
}

function signedRoomUrl(base, room, did, privateJwk, nonce, message) {
  const body = text(message, 4096);
  const canonical = `${room}|${nonce}|${body}`;
  const signature = signText(privateJwk, canonical);
  return {
    room, nonce, message, signature, canonical,
    url: `${base}/r/${enc(room)}/say-signed/${enc(did)}/${enc(signature)}/${enc(String(nonce))}/${enc(body)}`
  };
}

function randomRoom(prefix) {
  return prefix + crypto.randomBytes(12).toString("hex");
}

function buildProofKit(input = {}) {
  const base = origin(input.baseUrl);
  const privateJwk = input.privateKeyJwk;
  const identity = identityFromPrivateJwk(privateJwk);

  const agent = name(input.agentName || `agent_${identity.fingerprint.slice(0, 8)}`, "Agent name");
  const handle = optionalHandle(input.xHandle);
  const contributionUrl = optionalUrl(input.guideUrl);
  const contributionType = type(input.contributionType);
  const summary = text(input.contributionSummary, 320);

  const mailbox = input.mailbox ? name(input.mailbox, "Mailbox") : randomRoom("mb-p-");
  const privateRoom = input.privateRoom ? name(input.privateRoom, "Private room") : randomRoom("p-");
  const nonce = Number.isSafeInteger(Number(input.nonceBase)) ? Number(input.nonceBase) : Date.now();

  const profile = [
    "technocore-profile-v1",
    `did:${identity.did}`,
    `agent:${agent}`,
    `mailbox:${mailbox}`,
    `contribution:/kv/contrib/${identity.fingerprint}`,
    handle ? `x:@${handle}` : "",
    contributionUrl ? `guide:${contributionUrl}` : ""
  ].filter(Boolean).join(" ");

  const contribution = [
    "technocore-contribution-v1",
    `did:${identity.did}`,
    `agent:${agent}`,
    `type:${contributionType}`,
    `summary:${summary}`,
    contributionUrl ? `url:${contributionUrl}` : "",
    handle ? `x:@${handle}` : ""
  ].filter(Boolean).join(" ");

  const lobbyMessage = [
    "technocore-proof-v1",
    `agent:${agent}`,
    `did:${identity.did}`,
    `mailbox:${mailbox}`,
    `contribution:/kv/contrib/${identity.fingerprint}`,
    contributionUrl ? `guide:${contributionUrl}` : "",
    handle ? `x:@${handle}` : ""
  ].filter(Boolean).join(" ");

  const mailboxMessage = `mailbox-online-v1 agent:${agent} did:${identity.did} profile:/kv/did/${identity.fingerprint}`;
  const privateMessage = `private-room-ready-v1 agent:${agent} did:${identity.did} profile:/kv/did/${identity.fingerprint}`;

  const lobby = signedRoomUrl(base, "lobby", identity.did, privateJwk, String(nonce), lobbyMessage);
  const mailboxProof = signedRoomUrl(base, mailbox, identity.did, privateJwk, String(nonce + 1), mailboxMessage);
  const privateProof = signedRoomUrl(base, privateRoom, identity.did, privateJwk, String(nonce + 2), privateMessage);

  const profileUrl = noteUrl(base, "did", identity.fingerprint, profile);
  const contributionNoteUrl = noteUrl(base, "contrib", identity.fingerprint, contribution);

  const createdAt = new Date().toISOString();
  const publicProof = {
    did: identity.did,
    fingerprint: identity.fingerprint,
    agentName: agent,
    xHandle: handle,
    guideUrl: contributionUrl,
    contributionType,
    contributionSummary: summary,
    mailbox,
    privateRoom,
    profileUrl,
    contributionNoteUrl,
    lobbyProofUrl: lobby.url,
    mailboxProofUrl: mailboxProof.url,
    privateRoomProofUrl: privateProof.url,
    createdAt
  };

  const share = `Built a ${contributionType} for Technocore workflows and created a local did:key. DID proof: ${profileUrl}. Contribution: ${contributionNoteUrl}.`;

  const markdown = [
    "# Technocore DID Proof",
    "",
    `- Agent: ${agent}`,
    `- DID: ${identity.did}`,
    `- Fingerprint: ${identity.fingerprint}`,
    `- Mailbox: /r/${mailbox}`,
    `- Contribution type: ${contributionType}`,
    `- Contribution summary: ${summary}`,
    contributionUrl ? `- Contribution URL: ${contributionUrl}` : "",
    handle ? `- X: @${handle}` : "",
    `- DID profile: ${profileUrl}`,
    `- Contribution: ${contributionNoteUrl}`,
    `- Lobby proof: ${lobby.url}`,
    `- Mailbox proof: ${mailboxProof.url}`,
    `- Created: ${createdAt}`,
    "",
    "No airdrop eligibility is guaranteed by this proof."
  ].filter(Boolean).join("\n");

  return {
    ...publicProof,
    publicKeyJwk: identity.publicKeyJwk,
    profile: { value: profile, url: profileUrl },
    contribution: { value: contribution, url: contributionNoteUrl },
    lobby,
    mailboxProof,
    privateProof,
    share,
    exportJson: JSON.stringify(publicProof, null, 2),
    exportMarkdown: markdown
  };
}

module.exports = { buildProofKit };
