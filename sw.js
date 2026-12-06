/* Rig Log ROOT service worker: a forwarder, kept on purpose.

   The app now lives at /app/ (its own worker, app/sw.js, scope /app/). Phones that installed Rig Log
   before the move still have a worker registered at the site root and a Home Screen icon that opens
   "/index.html". This worker replaces the old root worker and does three small things:
     - an offline launch of "/" or "/index.html" is sent on to /app/ (which works offline);
     - an old Share-to-Rig-Log POST aimed at /index.html is passed on to /app/ (307 keeps the file);
     - everything else is left alone: it caches nothing and never touches /app/ pages.
   Online, "/" and "/index.html" come straight from the network (the landing page), so this never
   serves a stale page. Only an offline or very slow launch of those two URLs is sent to /app/. */
const NET_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isRoot = url.pathname === "/" || url.pathname === "/index.html";
  if (!isRoot) return;
  if (req.method === "POST" && url.searchParams.has("share-target")) {
    event.respondWith(Response.redirect(new URL("/app/index.html" + url.search, location.origin).href, 307));
    return;
  }
  if (req.method !== "GET" || req.mode !== "navigate") return;
  const toApp = () => Response.redirect(new URL("/app/" + url.search, location.origin).href, 302);
  event.respondWith(
    Promise.race([
      fetch(req),
      new Promise((resolve) => setTimeout(() => resolve(null), NET_TIMEOUT_MS)),
    ]).then((res) => res || toApp()).catch(toApp)
  );
});
