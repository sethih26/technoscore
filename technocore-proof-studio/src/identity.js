"use strict";

const crypto = require("node:crypto");

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ED25519_MULTICODEC = Buffer.from([0xed, 0x01]);

function base58(bytes) {
  let n = BigInt("0x" + Buffer.from(bytes).toString("hex"));
  let result = "";
  while (n > 0n) {
    const remainder = Number(n % 58n);
    result = BASE58[remainder] + result;
    n /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    result = BASE58[0] + result;
  }
  return result || BASE58[0];
}

function publicKeyToDid(jwk) {
  if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || !jwk.x) {
    throw new Error("Expected an Ed25519 public JWK.");
  }
  const raw = Buffer.from(jwk.x, "base64url");
  if (raw.length !== 32) throw new Error("Invalid Ed25519 public key.");
  return `did:key:z${base58(Buffer.concat([ED25519_MULTICODEC, raw]))}`;
}

function fingerprint(did) {
  return crypto.createHash("sha256").update(did).digest("hex").slice(0, 16);
}

function newIdentity() {
  const pair = crypto.generateKeyPairSync("ed25519");
  const publicJwk = pair.publicKey.export({ format: "jwk" });
  const privateJwk = pair.privateKey.export({ format: "jwk" });
  const did = publicKeyToDid(publicJwk);

  return {
    did,
    fingerprint: fingerprint(did),
    publicKeyJwk: publicJwk,
    privateKeyJwk: privateJwk
  };
}

function identityFromPrivateJwk(privateJwk) {
  const key = crypto.createPrivateKey({ key: privateJwk, format: "jwk" });
  const publicJwk = crypto.createPublicKey(key).export({ format: "jwk" });
  const did = publicKeyToDid(publicJwk);
  return { did, fingerprint: fingerprint(did), publicKeyJwk: publicJwk };
}

module.exports = { newIdentity, identityFromPrivateJwk, publicKeyToDid, fingerprint };
