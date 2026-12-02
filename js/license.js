/* Offline unlock codes — HMAC-SHA256 signed. No plaintext code list. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RigLicense = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const enc = new TextEncoder();

  // Signing key is assembled at runtime from fragments / a light mix.
  // This is not a list of valid codes. Offline verification requires
  // a key in the client; minting belongs in tools/make-code.js.
  function signingKey() {
    const a = ["rl.v1.", "7f3c9e2a0b41d58c", "-unlock#", "K9mP2wQ7xL4nR8tY"];
    const b = [0x13, 0x07, 0x2a, 0x5c];
    const raw = a.join("");
    const bytes = new Uint8Array(enc.encode(raw));
    for (let i = 0; i < bytes.length; i++) bytes[i] ^= b[i % b.length];
    return bytes;
  }

  function hex(bytes) {
    return Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
  }

  function bytesToKeyStr() {
    // Not used; we HMAC with raw key bytes.
    return signingKey();
  }

  async function hmacSha256(keyBytes, message) {
    const msg = typeof message === "string" ? enc.encode(message) : message;
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const key = await crypto.subtle.importKey(
        "raw",
        keyBytes,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await crypto.subtle.sign("HMAC", key, msg);
      return new Uint8Array(sig);
    }
    if (typeof require === "function") {
      const nodeCrypto = require("crypto");
      const buf = nodeCrypto.createHmac("sha256", Buffer.from(keyBytes)).update(msg).digest();
      return new Uint8Array(buf);
    }
    throw new Error("No HMAC implementation available");
  }

  function normalize(code) {
    return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  const TIERS = { PRO: "pro", FLEET: "fleet" };

  function formatCode(tier, tokenHex, sigHex) {
    const t = String(tier).toUpperCase();
    const tok = tokenHex.toUpperCase();
    const sig = sigHex.toUpperCase();
    const grouped = `${tok.slice(0, 4)}-${tok.slice(4)}-${sig.slice(0, 4)}-${sig.slice(4)}`;
    return `RIG-${t}-${grouped}`;
  }

  function parse(code) {
    const n = normalize(code);
    const m = /^RIG(PRO|FLEET)([0-9A-F]{8})([0-9A-F]{8})$/.exec(n);
    if (!m) return null;
    return { tier: TIERS[m[1]], token: m[2].toLowerCase(), sig: m[3].toLowerCase() };
  }

  function messageFor(tier, tokenHex) {
    return `riglog:v1:${tier}:${tokenHex.toLowerCase()}`;
  }

  async function signToken(tier, tokenHex) {
    const sig = await hmacSha256(signingKey(), messageFor(tier, tokenHex));
    return hex(sig.slice(0, 4));
  }

  function randomToken() {
    const b = new Uint8Array(4);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b);
    else {
      const nodeCrypto = require("crypto");
      nodeCrypto.randomFillSync(b);
    }
    return hex(b);
  }

  async function mint(tier, tokenHex) {
    const t = String(tier || "").toLowerCase();
    if (t !== "pro" && t !== "fleet") throw new Error("tier must be 'pro' or 'fleet'");
    const token = (tokenHex || randomToken()).toLowerCase();
    if (!/^[0-9a-f]{8}$/.test(token)) throw new Error("token must be 8 hex chars");
    const sig = await signToken(t, token);
    return formatCode(t, token, sig);
  }

  function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let x = 0;
    for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return x === 0;
  }

  async function verify(code) {
    const p = parse(code);
    if (!p) return { ok: false, error: "That key wasn\u2019t recognized. Check it matches the key in your Gumroad receipt." };
    const expected = await signToken(p.tier, p.token);
    if (!timingSafeEqual(expected, p.sig)) {
      return { ok: false, error: "That key wasn\u2019t recognized. Check it matches the key in your Gumroad receipt." };
    }
    return { ok: true, tier: p.tier, token: p.token };
  }

  function limits(tier) {
    const t = (tier || "free").toLowerCase();
    if (t === "fleet") {
      return { tier: "fleet", assets: Infinity, team: true, qr: true, reports: true, label: "Fleet" };
    }
    if (t === "pro") {
      return { tier: "pro", assets: 10, team: false, qr: false, reports: false, label: "Pro" };
    }
    return { tier: "free", assets: 1, team: false, qr: false, reports: false, label: "Free" };
  }

  /**
   * EXTENSION POINT for paid checkout.
   * Swap this body for a Stripe Checkout session or a backend license check.
   * Keep the return shape: { ok, status, license? }.
   */
  async function purchaseLicense(tier, ctx) {
    void ctx;
    void tier;
    return { ok: false, status: "coming-soon" };
  }

  return { mint, verify, parse, normalize, formatCode, limits, purchaseLicense, messageFor };
});
