/* Offline support for Rig Log's public troubleshooting and insurance pages. */
const CACHE = "riglog-guides-v2";
const ASSETS = [
  "/troubleshooter/",
  "/troubleshooter/index.html",
  "/troubleshooter/data.json",
  "/troubleshooter/troubleshooter.js",
  "/troubleshooter/insurance.js",
  "/troubleshooter/troubleshooter.css",
  "/insurance/",
  "/insurance/index.html",
  "/css/styles.css",
  "/assets/fonts/source-sans-3.woff",
  "/assets/icons/icon-192.png",
  "/assets/icons/favicon.png",
  "/app/js/stats.js",
  "/app/js/play-mode.js"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(ASSETS.map(url => new Request(url, {cache:"reload"})))
  ).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith("riglog-guides-") && k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  let path = url.pathname;
  if (!ASSETS.includes(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(req, {signal: controller.signal});
        if (res && res.ok) {
          await cache.put(path, res.clone());
          return res;
        }
        const cached = await cache.match(path);
        return cached || res;
      } finally { clearTimeout(timer); }
    } catch (e) {
      const cached = await cache.match(path);
      if (cached) return cached;
      if (req.mode === "navigate") {
        if (path.startsWith("/troubleshooter/")) return (await cache.match("/troubleshooter/")) || Response.error();
        if (path.startsWith("/insurance/")) return (await cache.match("/insurance/")) || Response.error();
      }
      return Response.error();
    }
  })());
});
self.addEventListener("message", event => {
  if (event.data && event.data.type === "RESTORE_GUIDES") {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const found = await Promise.all(ASSETS.map(url => cache.match(url)));
      if (found.some(item => !item)) {
        await Promise.all(ASSETS.map(async (url, i) => {
          if (!found[i]) {
            try {
              const res = await fetch(url, {cache:"reload"});
              if (res.ok) await cache.put(url,res);
            } catch (e) {}
          }
        }));
      }
    })());
  }
});
