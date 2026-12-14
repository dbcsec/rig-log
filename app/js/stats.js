/* Anonymous event counter (installs, first launches, buy clicks, file downloads).
   Sends only an event name to our own counter; the counter keeps the name, the day and a count.
   No IDs, no cookies, no log data, no user agent. Does nothing off getriglog.com
   (local copies, tests, file:// builds). */
(function (root) {
  var ENDPOINT = "https://rig-log-stats.dbcsec.workers.dev/e";
  var HOSTS = { "www.getriglog.com": 1, "getriglog.com": 1 };
  var LAUNCH_KEY = "riglog-launch-counted";
  // "1" accepted, "pending" this device's first launch is in progress, "skip" counted before platform tags.
  var LAUNCH_PLATFORM_KEY = "riglog-launch-platform-counted";
  var installOfferedSent = false;
  var lastDownloadAt = 0;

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
  function remember(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }
  function ua() {
    try { return navigator.userAgent || ""; } catch (e) { return ""; }
  }
  function platformStr() {
    try { return navigator.platform || ""; } catch (e) { return ""; }
  }
  function maxTouch() {
    try { return navigator.maxTouchPoints || 0; } catch (e) { return 0; }
  }
  function clientPlatform() {
    try {
      var data = navigator.userAgentData;
      return (data && data.platform) ? String(data.platform) : "";
    } catch (e) { return ""; }
  }
  // iPhone, iPod, and iPad, including iPadOS that reports itself as a Mac with a touch screen.
  function isIos() {
    try {
      var u = ua();
      var plat = platformStr();
      if (/iPad|iPhone|iPod/i.test(u) || /iPad|iPhone|iPod/i.test(plat)) return true;
      var touchMac = maxTouch() > 1 && (plat === "MacIntel" || plat === "Mac" || /Macintosh|Mac OS X/i.test(u));
      if (touchMac) return true;
      // Present only on iOS/iPadOS (a boolean, false in the browser tab). Desktop Safari does not have it.
      // Ignore it when the UA is already a non-Apple device, so a stray property cannot relabel Android or desktop.
      if (typeof navigator.standalone === "boolean" && !/Android|Windows|CrOS|Chrome OS|Linux/i.test(u)) return true;
      if (/^ios$/i.test(clientPlatform())) return true;
      return false;
    } catch (e) { return false; }
  }
  function isAndroid() {
    try {
      if (isIos()) return false;
      if (/^android$/i.test(clientPlatform())) return true;
      return /Android/i.test(ua());
    } catch (e) { return false; }
  }
  function isDesktop() {
    try {
      if (isIos() || isAndroid()) return false;
      var client = clientPlatform();
      if (/windows|mac|linux|chrome\s*os|chromium\s*os|cros/i.test(client)) return true;
      if (/Windows|Macintosh|Mac OS X|Linux|CrOS|Chrome OS/i.test(ua())) return true;
      var plat = platformStr();
      if (/Win|Linux/i.test(plat)) return true;
      if (/Mac/i.test(plat) && maxTouch() <= 1) return true;
      return false;
    } catch (e) { return false; }
  }
  function launchPlatformName() {
    if (isIos()) return "first_launch_ios";
    if (isAndroid()) return "first_launch_android";
    return "first_launch_other";
  }
  function installPlatformName() {
    if (isAndroid()) return "install_android";
    if (isDesktop()) return "install_desktop";
    return "install_other";
  }
  // Once per device: the first time the app opens as an installed app (home-screen/standalone window).
  // Sends first_launch and one platform tag. Each is retried on a later online launch until the counter accepts it.
  // A device already marked counted before platform tags existed is left as-is.
  function countLaunch(standalone) {
    try {
      if (!standalone || !enabled()) return;
      var genericDone = localStorage.getItem(LAUNCH_KEY) === "1";
      var platformMark = localStorage.getItem(LAUNCH_PLATFORM_KEY);
      if (genericDone && (platformMark === "1" || platformMark === "skip")) return;
      if (navigator.onLine === false) return; // try again next launch
      if (genericDone && !platformMark) {
        remember(LAUNCH_PLATFORM_KEY, "skip");
        return;
      }
      var platformEvent = launchPlatformName();
      if (!genericDone && platformMark !== "1" && platformMark !== "pending") remember(LAUNCH_PLATFORM_KEY, "pending");
      if (!genericDone) {
        track("first_launch").then(function (ok) {
          if (ok) remember(LAUNCH_KEY, "1");
        });
      }
      if (platformMark !== "1") {
        track(platformEvent).then(function (ok) {
          if (ok) remember(LAUNCH_PLATFORM_KEY, "1");
        });
      }
    } catch (e) { /* ignore */ }
  }
  // appinstalled: the original install event, plus Android / desktop / other. iOS never fires this event.
  function trackInstall() {
    track("install");
    track(installPlatformName());
  }
  // beforeinstallprompt, once per page load. Does not change the install prompt itself.
  function countInstallOffered() {
    try {
      if (installOfferedSent) return;
      installOfferedSent = true;
      track("install_offered");
    } catch (e) { /* ignore */ }
  }
  function isRigLogFileLink(a) {
    try {
      if (!a || !a.href) return false;
      var u = new URL(a.href, location.href);
      if (HOSTS[u.hostname] !== 1) return false;
      var path = u.pathname || "";
      try { path = decodeURIComponent(path); } catch (e2) { /* keep raw path */ }
      return /\/rig-log\.html$/i.test(path);
    } catch (e) { return false; }
  }
  function anchorFromEvent(e) {
    var t = e && e.target;
    if (!t) return null;
    if (t.closest) return t.closest("a");
    var n = t;
    while (n && n !== document) {
      if (n.tagName === "A") return n;
      n = n.parentNode;
    }
    return null;
  }
  function onPossibleDownload(e) {
    try {
      if (!e || e.defaultPrevented) return;
      if (e.type === "auxclick" && e.button !== 1) return;
      if (!isRigLogFileLink(anchorFromEvent(e))) return;
      // click and auxclick can both fire for one middle-click. A real second click is slower than this.
      var now = Date.now();
      if (now - lastDownloadAt < 50) return;
      lastDownloadAt = now;
      track("download_html");
    } catch (err) { /* never block navigation */ }
  }
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", onPossibleDownload);
    document.addEventListener("auxclick", onPossibleDownload);
  }
  root.RigStats = {
    track: track,
    countLaunch: countLaunch,
    trackInstall: trackInstall,
    countInstallOffered: countInstallOffered
  };
})(typeof window !== "undefined" ? window : this);
