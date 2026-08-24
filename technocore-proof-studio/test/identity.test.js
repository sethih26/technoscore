const test = require("node:test");
const assert = require("node:assert/strict");
const { newIdentity, identityFromPrivateJwk } = require("../src/identity");

test("generated identity round-trips", () => {
  const a = newIdentity();
  const b = identityFromPrivateJwk(a.privateKeyJwk);
  assert.equal(a.did, b.did);
  assert.equal(a.fingerprint, b.fingerprint);
});
