/* Anonymous event counter (installs, first launches, buy clicks).
   Sends only an event name to our own counter; the counter keeps the name, the day and a count.
   No IDs, no cookies, no log data. Does nothing off getriglog.com (local copies, tests, file:// builds). */
(function (root) {
  var ENDPOINT = "https://rig-log-stats.dbcsec.workers.dev/e";
  var HOSTS = { "www.getriglog.com": 1, "getriglog.com": 1 };
  var LAUNCH_KEY = "riglog-launch-counted";

  function enabled() {
    try { return location.protocol === "https:" && HOSTS[location.hostname] === 1; } catch (e) { return false; }
  }
  // Resolves true when the counter accepted the event; never throws, never blocks the app.
  function track(name) {
    try {
      if (!enabled() || typeof fetch !== "function") return Promise.resolve(false);
      return fetch(ENDPOINT, { method: "POST", body: JSON.stringify({ e: String(name) }), keepalive: true, mode: "cors", credentials: "omit" })
        .then(function (r) { return !!(r && r.ok); }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }
  // Once per device: the first time the app opens as an installed app (home-screen/standalone window).
  function countLaunch(standalone) {
    try {
      if (!standalone || !enabled() || localStorage.getItem(LAUNCH_KEY)) return;
      if (navigator.onLine === false) return; // try again next launch
      track("first_launch").then(function (ok) {
        if (ok) { try { localStorage.setItem(LAUNCH_KEY, "1"); } catch (e) { /* ignore */ } }
      });
    } catch (e) { /* ignore */ }
  }
  root.RigStats = { track: track, countLaunch: countLaunch };
})(typeof window !== "undefined" ? window : this);
