/* Tier limits and unlock-code shape. Unlock codes are verified by the server
   (see js/commerce.js redeemCode); no signing key or verify/mint code ships in the app. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RigLicense = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function normalize(code) {
    return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  // True when the text looks like an unlock code (starts RIG-PRO / RIG-FLEET); the server decides if it is valid.
  function looksLikeCode(code) {
    return /^RIG(PRO|FLEET)/.test(normalize(code));
  }

  function limits(tier) {
    const t = (tier || "free").toLowerCase();
    if (t === "fleet") {
      return { tier: "fleet", assets: Infinity, team: true, qr: true, reports: true, label: "Fleet" };
    }
    if (t === "pro") {
      return { tier: "pro", assets: 10, team: false, qr: false, reports: false, label: "Pro" };
    }
    if (t === "solo") {
      return { tier: "solo", assets: 4, team: false, qr: false, reports: false, label: "Solo" };
    }
    return { tier: "free", assets: 1, team: false, qr: false, reports: false, label: "Free" };
  }

  async function purchaseLicense(tier, ctx) {
    void ctx;
    void tier;
    return { ok: false, status: "coming-soon" };
  }

  return { limits, normalize, looksLikeCode, purchaseLicense };
});
