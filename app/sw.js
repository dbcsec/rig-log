/* Rig Log service worker — offline cache, no network required after first visit. */
const CACHE = "rig-log-v42";
const ASSETS = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/config.js",
  "./js/play-mode.js",
  "./js/stats.js",
  "./js/migrate.js",
  "./js/updates.js",
  "./changelog.json",
  "./js/license.js",
  "./js/share.js",
  "./js/commerce.js",
  "./js/export.js",
  "./js/qr.js",
  "./js/sync.js",
  "./js/sync-ui.js",
  "./js/backup.js",
  "./js/backup-ui.js",
  "./js/checklist-data.js",
  "./js/app.js",
  "./manifest.json",
  "./icons/favicon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    // No skipWaiting() here on purpose. A new version downloads quietly and waits; the app shows
    // "A new version of Rig Log is ready" and only switches over when the person taps Update (the
    // page then sends SKIP_WAITING), so an update can never yank the app out from under someone
    // who is typing. If they never tap, it takes over once every Rig Log window has been closed.
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
  );
});

self.addEventListener("message", (event) => {
  const d = event.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  else if (d.type === "GET_VERSION" && event.ports && event.ports[0]) event.ports[0].postMessage({ cache: CACHE });
});

const SHARE_TARGET_CACHE = "rig-log-share-target";

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE && k !== SHARE_TARGET_CACHE && !k.startsWith("riglog-guides-")).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

async function acceptShareTarget(req) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (file && typeof file.arrayBuffer === "function") {
      const cache = await caches.open(SHARE_TARGET_CACHE);
      const headers = { "Content-Type": file.type || "application/json" };
      if (file.name) headers["X-Filename"] = encodeURIComponent(file.name);
      await cache.put("pending", new Response(file, { headers }));
    }
  } catch (e) { /* still land in the app */ }
  return Response.redirect(new URL("./index.html?partner-import=1", self.registration.scope).href, 303);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.origin === location.origin && url.searchParams.has("share-target")) {
    event.respondWith(acceptShareTarget(req));
    return;
  }
  if (req.method !== "GET") return;
  // Network-only for cross-origin (NHTSA vPIC VIN decode and other APIs). Never cache them.
  if (url.origin !== location.origin) return;
  // Network-first so updates show up right away; fall back to cache when offline.
  event.respondWith(
    fetch(req, { cache: "no-cache" }).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    }).catch(() => caches.open(CACHE).then((cache) => cache.match(req).then((c) => c || cache.match("./index.html"))))
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL("./#/reminders", self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.registration.scope) && "focus" in client) {
          if (typeof client.navigate === "function") client.navigate(target);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
