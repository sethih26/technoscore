"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { newIdentity, identityFromPrivateJwk } = require("./identity");
const { buildProofKit } = require("./proof-builder");

const host = process.env.HOST || "127.0.0.1";
let port = Number(process.env.PORT || 5173);
const root = path.resolve(__dirname, "..", "public");

function send(res, code, body, type = "text/plain; charset=utf-8") {
  res.writeHead(code, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

function json(res, code, value) {
  send(res, code, JSON.stringify(value), "application/json; charset=utf-8");
}

async function body(req) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 128 * 1024) throw new Error("Request too large.");
  }
  return data ? JSON.parse(data) : {};
}

async function api(req, res, pathname) {
  try {
    if (req.method === "POST" && pathname === "/api/identity") {
      return json(res, 200, { ok: true, ...newIdentity() });
    }
    if (req.method === "POST" && pathname === "/api/proof-kit") {
      return json(res, 200, { ok: true, ...buildProofKit(await body(req)) });
    }
    if (req.method === "POST" && pathname === "/api/inspect-key") {
      const id = identityFromPrivateJwk((await body(req)).privateKeyJwk);
      return json(res, 200, { ok: true, ...id });
    }
    return json(res, 404, { ok: false, error: "API route not found." });
  } catch (err) {
    return json(res, 400, { ok: false, error: err.message });
  }
}

function staticFile(res, pathname) {
  const requested = pathname === "/" ? "/index.html" : pathname;
  const target = path.normalize(path.join(root, decodeURIComponent(requested)));
  if (!target.startsWith(root + path.sep) && target !== root) return send(res, 403, "Forbidden");
  fs.readFile(target, (err, data) => {
    if (err) return send(res, 404, "Not found");
    const ext = path.extname(target);
    const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
    send(res, 200, data, types[ext] || "application/octet-stream");
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) return api(req, res, url.pathname);
    staticFile(res, url.pathname);
  } catch {
    send(res, 500, "Server error");
  }
});

server.on("error", err => {
  if (err.code === "EADDRINUSE" && port < 5190) {
    port++;
    server.listen(port, host);
  } else {
    console.error(err.message);
    process.exit(1);
  }
});

server.listen(port, host, () => {
  console.log(`Proof Studio: http://${host}:${port}`);
});
