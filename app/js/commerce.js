/* Redeem Gumroad keys or offline signed codes; checkout hook. */
(function (root) {
  const enc = new TextEncoder();

  function cfg() { return root.RIG_CONFIG || {}; }

  function isPlaceholderId(id) {
    return !id || /PRODUCT_ID/i.test(String(id));
  }

  function configuredProducts() {
    const c = cfg();
    const out = [];
    const tiers = (c.tiers && typeof c.tiers === "object") ? c.tiers : {};
    for (const tier of Object.keys(tiers)) {
      const ids = (tiers[tier] && tiers[tier].productIds) || [];
      ids.forEach((id) => {
        if (!isPlaceholderId(id)) out.push({ tier, id: String(id) });
      });
    }
    return out;
  }

  function mapProductId(productId) {
    const hit = configuredProducts().find((p) => p.id === productId);
    return hit ? hit.tier : null;
  }

  function gumroadConfigured() {
    return configuredProducts().length > 0;
  }

  function checkoutConfigured(tier, plan) {
    const url = checkoutUrl(tier, plan);
    return !!(url && !/PRO_|FLEET_|SOLO_/.test(url));
  }

  function checkoutUrl(tier, plan) {
    const t = cfg().tiers && cfg().tiers[tier];
    return t && t.checkout && t.checkout[plan] ? t.checkout[plan] : "";
  }

  /**
   * Single hook for paid checkout. Opens the Gumroad URL for this tier + plan.
   * Replace this function later to start a Stripe (or other) checkout session
   * instead of opening a Gumroad permalink. Keep the return shape.
   */
  async function purchaseLicense(tier, plan, ctx) {
    void ctx;
    const fallback = checkoutUrl(tier, "monthly") ? "monthly" : "yearly";
    const url = checkoutUrl(tier, plan || fallback);
    if (!url) return { ok: false, status: "unconfigured" };
    let openUrl = url;
    const play = typeof window !== "undefined" && window.RIG_PLAY === true;
    const affId = !play && typeof window !== "undefined" && window.RigShare && typeof window.RigShare.affiliateIdForCheckout === "function"
      ? String(window.RigShare.affiliateIdForCheckout() || "")
      : "";
    if (affId && /^[0-9]{1,20}$/.test(affId)) {
      try {
        const parsed = new URL(url);
        const host = parsed.hostname.toLowerCase();
        const path = parsed.pathname.replace(/\/+$/, "");
        const knownHost = host === "getriglog.gumroad.com" || host === "gumroad.com" || host === "www.gumroad.com";
        const knownPath = path === "/l/yluamj" || path === "/l/jlbbsw" || path === "/l/upfqsv";
        if (knownHost && knownPath) {
          parsed.searchParams.set("affiliate_id", affId);
          openUrl = parsed.toString();
        }
      } catch (e) { openUrl = url; }
    }
    if (typeof window !== "undefined") {
      window.open(openUrl, "_blank", "noopener,noreferrer");
    }
    return { ok: true, status: "opened-checkout", url: openUrl };
  }

  function purchaseBlocked(purchase) {
    const p = purchase || {};
    if (p.refunded) return "This license was refunded.";
    if (p.disputed || p.chargebacked || p.chargedback) return "This license is under dispute.";
    if (p.subscription_cancelled_at) return "This subscription was cancelled.";
    if (p.subscription_failed_at) return "This subscription payment failed.";
    if (p.subscription_ended_at) return "This subscription has ended.";
    return null;
  }

  async function verifyGumroadKey(licenseKey) {
    const key = String(licenseKey || "").trim();
    if (!key) return { ok: false, error: "Enter a license key." };
    const products = configuredProducts();
    if (!products.length) {
      return {
        ok: false,
        error: "Gumroad product IDs are not set up yet. You can still use an unlock code.",
        unconfigured: true,
      };
    }
    const g = cfg().gumroad || {};
    const useProxy = !!(g.proxyUrl && String(g.proxyUrl).trim());
    const url = useProxy ? String(g.proxyUrl).trim() : (g.verifyUrl || "https://api.gumroad.com/v2/licenses/verify");
    const increment = g.incrementUsesCount ? "true" : "false";
    const FRIENDLY_KEY_ERROR = "That key wasn\u2019t recognized. Check it matches the key in your Gumroad receipt.";
    let lastError = FRIENDLY_KEY_ERROR;
    let networkError = false;

    const tryOne = async (product_id) => {
      const headers = { "Content-Type": useProxy ? "application/json" : "application/x-www-form-urlencoded" };
      const body = useProxy
        ? JSON.stringify({ license_key: key, product_id, increment_uses_count: increment === "true" })
        : new URLSearchParams({ product_id, license_key: key, increment_uses_count: increment });
      const res = await fetch(url, { method: "POST", headers, body });
      return res.json().catch(() => null);
    };

    try {
      for (const p of products) {
        const data = await tryOne(p.id);
        if (!data) continue;
        if (data.success) {
          const blocked = purchaseBlocked(data.purchase);
          if (blocked) return { ok: false, error: blocked, purchase: data.purchase, revoked: true };
          const productId = (data.purchase && data.purchase.product_id) || p.id;
          const tier = data.tier || mapProductId(productId) || p.tier;
          return {
            ok: true,
            tier,
            source: "gumroad",
            productId,
            purchase: data.purchase,
            uses: data.uses,
            key,
          };
        }
        // Gumroad's own wording ("That license does not exist for the provided product.") is confusing; keep the friendly line.
      }
    } catch (err) {
      networkError = true;
      lastError = "Could not reach Gumroad. Check your connection and try again, or use an unlock code.";
    }
    return { ok: false, error: lastError, offline: networkError };
  }

  const UNLOCK_UNREACHABLE = "Couldn\u2019t reach the unlock server. Check your connection and try again.";

  // Unlock codes (RIG-PRO-\u2026 / RIG-FLEET-\u2026) are checked by the server; the signing secret never ships in the app.
  async function verifyUnlockCode(code) {
    const url = String((cfg().unlock || {}).url || "").trim();
    if (!url) return { ok: false, error: UNLOCK_UNREACHABLE, offline: true };
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 12000) : null;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
        signal: ctl ? ctl.signal : undefined,
      });
      const data = await res.json().catch(() => null);
      if (!data || typeof data !== "object") return { ok: false, error: UNLOCK_UNREACHABLE, offline: true };
      if (data.ok && (data.tier === "pro" || data.tier === "fleet")) {
        return { ok: true, tier: data.tier, source: "offline", key: code };
      }
      if (res.status >= 500) return { ok: false, error: UNLOCK_UNREACHABLE, offline: true };
      return { ok: false, error: data.error || "That key wasn\u2019t recognized. Check it matches the key in your Gumroad receipt." };
    } catch (err) {
      return { ok: false, error: UNLOCK_UNREACHABLE, offline: true };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function redeemCode(code) {
    const raw = String(code || "").trim();
    if (!raw) return { ok: false, error: "Enter a license key or unlock code." };
    const License = root.RigLicense;
    if (License && License.looksLikeCode(raw)) return verifyUnlockCode(raw);
    return verifyGumroadKey(raw);
  }

  function effectiveLicense(lic, now, online) {
    const empty = { tier: "free", status: "free", license: lic || {} };
    if (!lic || !lic.tier || lic.tier === "free") return empty;
    if (lic.revoked) return { tier: "free", status: "revoked", license: lic };
    if (lic.source === "offline") return { tier: lic.tier, status: "active", license: lic };
    const g = cfg().gumroad || {};
    const graceMs = (g.graceDays || 14) * 86400000;
    const reverifyMs = (g.reverifyHours || 24) * 3600 * 1000;
    const last = lic.lastOnlineCheck || lic.verifiedAt || 0;
    const age = (now || Date.now()) - last;
    const isOnline = online == null ? (typeof navigator === "undefined" ? true : navigator.onLine) : online;
    if (age > graceMs) return { tier: "free", status: "expired", license: lic };
    if (!isOnline && age > reverifyMs) return { tier: lic.tier, status: "grace", license: lic };
    return { tier: lic.tier, status: "active", license: lic };
  }

  function needsReverify(lic, now, online) {
    if (!lic || lic.source !== "gumroad" || !lic.key) return false;
    if (online == null ? (typeof navigator !== "undefined" && !navigator.onLine) : !online) return false;
    const hours = (cfg().gumroad || {}).reverifyHours || 24;
    const last = lic.lastOnlineCheck || 0;
    return (now || Date.now()) - last >= hours * 3600 * 1000;
  }

  root.RigCommerce = {
    purchaseLicense,
    redeemCode,
    verifyUnlockCode,
    verifyGumroadKey,
    effectiveLicense,
    needsReverify,
    configuredProducts,
    gumroadConfigured,
    checkoutConfigured,
    checkoutUrl,
    isPlaceholderId,
    mapProductId,
    purchaseBlocked,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
