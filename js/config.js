/* All sellable pricing, Gumroad IDs, and checkout URLs live here.
   Replace placeholder product IDs and URLs before listing on Gumroad. */
(function (root) {
  root.RIG_CONFIG = {
    currency: "USD",
    supportEmail: "",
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
      pro: {
        label: "Pro",
        assets: 10,
        features: [
          "Up to 10 equipment assets",
          "Everything in Free",
          "Best for a personal rig and a toad or generator",
        ],
        price: { monthly: 4.99, yearly: 39, lifetime: 24.99 },
        productIds: ["PRO_PRODUCT_ID", "PRO_LIFETIME_PRODUCT_ID"],
        checkout: {
          monthly: "https://gumroad.com/l/PRO_MONTHLY",
          yearly: "https://gumroad.com/l/PRO_YEARLY",
          lifetime: "https://gumroad.com/l/PRO_LIFETIME",
        },
      },
      fleet: {
        label: "Fleet",
        assets: Infinity,
        features: [
          "Unlimited equipment assets",
          "Team members (up to 4) and assignments",
          "Per-equipment QR codes",
          "Printable PDF and Excel reports",
          "Everything in Pro",
        ],
        price: { monthly: 19.99, yearly: 179, lifetime: 99 },
        productIds: ["FLEET_PRODUCT_ID", "FLEET_LIFETIME_PRODUCT_ID"],
        checkout: {
          monthly: "https://gumroad.com/l/FLEET_MONTHLY",
          yearly: "https://gumroad.com/l/FLEET_YEARLY",
          lifetime: "https://gumroad.com/l/FLEET_LIFETIME",
        },
      },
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
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
