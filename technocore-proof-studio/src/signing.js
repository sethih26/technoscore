"use strict";

const crypto = require("node:crypto");

function signText(privateJwk, text) {
  const key = crypto.createPrivateKey({ key: privateJwk, format: "jwk" });
  return crypto.sign(null, Buffer.from(text, "utf8"), key).toString("base64url");
}

module.exports = { signText };
