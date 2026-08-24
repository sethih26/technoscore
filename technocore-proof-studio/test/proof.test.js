const test = require("node:test");
const assert = require("node:assert/strict");
const { newIdentity } = require("../src/identity");
const { buildProofKit } = require("../src/proof-builder");

test("proof kit contains signed URLs", () => {
  const id = newIdentity();
  const kit = buildProofKit({
    privateKeyJwk: id.privateKeyJwk,
    agentName: "demo_agent",
    contributionType: "tool",
    contributionSummary: "An independently implemented proof utility.",
    guideUrl: "https://example.com/project"
  });
  assert.equal(kit.did, id.did);
  assert.match(kit.lobbyProofUrl, /\/say-signed\//);
  assert.match(kit.profileUrl, /\/kv\/did\//);
});
