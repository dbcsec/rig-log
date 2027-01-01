/* All sellable pricing, Gumroad IDs, and checkout URLs live here.
   Replace placeholder product IDs and URLs before listing on Gumroad. */
(function (root) {
  root.RIG_CONFIG = {
    currency: "USD",
    supportEmail: "hello@getriglog.com",
    refundDays: 30,
    tiers: {
      free: {
        label: "Free",
        assets: 1,
        features: [
          "1 equipment asset",
          "Service, reminder, and fuel logs",
          "Tasks, work queue, and calendar",
          "Predictions and analytics",
          "Works offline on your phone",
        ],
      },
      solo: {
        label: "Solo",
        assets: 4,
        features: [
          "Up to 4 equipment assets",
          "Cloud backup, encrypted on your phone",
          "One-tap partner share",
          "1-tap checklist reminder packs",
          "No Phone Sync",
        ],
        price: { yearly: 34.95 },
        trialDays: 7,
        productIds: ["iqmFItU6K5i6Mhu7SrUyGA=="],
        checkout: {
          yearly: "https://getriglog.gumroad.com/l/yluamj",
        },
      },
      pro: {
        label: "Pro",
        assets: 10,
        features: [
          "Up to 10 equipment assets",
          "Phone Sync for 2 phones",
          "1-tap checklist reminder packs",
          "Everything in Free",
          "Best for a personal rig and a toad or generator",
        ],
        price: { monthly: 9.99, yearly: 59.95 },
        trialDays: 7,
        productIds: ["HGuPKSpqy9rVvdKQjWrLHg=="],
        checkout: {
          monthly: "https://getriglog.gumroad.com/l/jlbbsw?recurrence=monthly",
          yearly: "https://getriglog.gumroad.com/l/jlbbsw?recurrence=yearly",
        },
      },
      fleet: {
        label: "Fleet",
        assets: Infinity,
        features: [
          "Unlimited equipment assets",
          "Team sync across 4 phones",
          "Team members (up to 4) and assignments",
          "Per-equipment QR codes",
          "Printable PDF and Excel reports",
          "Everything in Pro",
        ],
        price: { monthly: 19.99, yearly: 179 },
        trialDays: 7,
        productIds: ["uDi-2JVS8JTZm5h7FLqYIw=="],
        checkout: {
          monthly: "https://getriglog.gumroad.com/l/upfqsv?recurrence=monthly",
          yearly: "https://getriglog.gumroad.com/l/upfqsv?recurrence=yearly",
        },
      },
    },
    // Phone Sync (Pro) / Team sync (Fleet), end-to-end encrypted. The server only ever stores ciphertext. Set enabled:false to hide it.
    sync: { enabled: true, url: "https://rig-log-sync.dbcsec.workers.dev" },
    // Cloud backup (encrypted on the phone, stored on the same server as ciphertext only). Paid plans only.
    // autoOn: switch it on automatically for paid plans (the person is then asked to save their recovery code).
    backup: { enabled: true, autoOn: true, tiers: ["solo", "pro", "fleet"] },
    // Unlock codes are verified by this server endpoint (signing secret lives only on the server).
    unlock: { url: "https://rig-log-unlock.dbcsec.workers.dev/verify" },
    affiliate: {
      enabled: true,
      commissionPercent: 30,
      signupUrl: "https://getriglog.gumroad.com/affiliates",
      attributionDays: 30,
      termsVersion: 1
    },
    gumroad: {
      // Live check (Dec 2, 2026): this endpoint sends Access-Control-Allow-Origin: *
      // and can be called directly from the browser. If that ever changes, set
      // proxyUrl to your deployed worker from /server/gumroad-license-proxy.js.
      verifyUrl: "https://api.gumroad.com/v2/licenses/verify",
      proxyUrl: "",
      incrementUsesCount: false,
      reverifyHours: 24,
      graceDays: 14,
    },
    // Public address of the app. GitHub Pages serves the app at this custom domain (CNAME file).
    publicUrl: "https://www.getriglog.com/app/",
    publicLabel: "GetRigLog.com",
  };
  root.RIG_CONFIG.publicAppUrl = function publicAppUrl() {
    const raw = String(root.RIG_CONFIG.publicUrl || "").trim();
    if (raw) return raw.endsWith("/") ? raw : raw + "/";
    try {
      if (typeof location !== "undefined" && location.origin && location.origin !== "null") {
        return location.origin + (location.pathname || "/");
      }
    } catch (e) { /* ignore */ }
    return "rig-log.html";
  };
  // Single helper for user-facing sync names. Fleet = Team sync; everyone else sees Phone Sync
  // (Pro's name, and the upsell name on Free/Solo). Plan cards use syncFeature(planKey).
  root.RIG_CONFIG.syncName = function syncName(tier) {
    return String(tier || "free").toLowerCase() === "fleet" ? "Team sync" : "Phone Sync";
  };
  root.RIG_CONFIG.syncFeature = function syncFeature(tier) {
    const t = String(tier || "free").toLowerCase();
    if (t === "fleet") return "Team sync across 4 phones";
    if (t === "pro") return "Phone Sync for 2 phones";
    return "No Phone Sync";
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
