/* Rig Log — update delivery.
   - Registers the service worker and checks for a new version on launch, when the app comes back to
     the foreground, when the phone comes back online, and about once an hour while it stays open.
   - When a new version is downloaded and waiting, shows "A new version of Rig Log is ready." with an
     Update button. The app never reloads by itself while a form has unsaved typing in it.
   - After an update, shows a one-time "What's new" sheet from changelog.json.
   Saved data lives in IndexedDB / localStorage, which an update never touches. */
(function (root) {
  "use strict";
  const SEEN_KEY = "riglog-seen-version";
  const RELOAD_KEY = "riglog-sw-reload-at";
  const HOUR = 60 * 60 * 1000;
  const MIN_GAP = 20 * 1000;       // never hit the network for an update check more often than this
  const RELOAD_GUARD = 15 * 1000;  // never reload twice within this window (loop guard)

  let opts = {};
  let reg = null;
  let supported = false;
  let hadController = false;
  let requested = false;
  let reloading = false;
  let pendingReload = false;
  let dismissed = false;
  let lastCheckAt = 0;
  let checking = null;
  let swCache = "";
  let ownSwUrl = "";
  const st = { state: "idle", lastChecked: 0, message: "" };
  const listeners = [];

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const ssGet = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  function cmpVersion(a, b) {
    const pa = String(a).split(".").map((n) => parseInt(n, 10) || 0), pb = String(b).split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d < 0 ? -1 : 1;
    }
    return 0;
  }

  function setState(state, message) {
    st.state = state;
    st.message = message || "";
    listeners.forEach((fn) => { try { fn(status()); } catch (e) { /* ignore */ } });
  }
  function status() { return { state: st.state, message: st.message, lastChecked: st.lastChecked, version: opts.version, cache: swCache, supported }; }
  function onChange(fn) { listeners.push(fn); }

  function formDirty() {
    try { if (typeof opts.isFormDirty === "function") return !!opts.isFormDirty(); } catch (e) { /* fall through */ }
    return false;
  }

  /* ---------- banner ---------- */
  function bannerEl() { return document.getElementById("rl-update"); }
  function hideBanner() { const el = bannerEl(); if (el) el.remove(); }
  function showBanner(note) {
    if (dismissed) return;
    let el = bannerEl();
    if (!el) {
      el = document.createElement("div");
      el.id = "rl-update";
      el.className = "update-banner";
      el.setAttribute("role", "status");
      el.innerHTML = '<div class="update-text"><strong>A new version of Rig Log is ready.</strong><span class="update-note" hidden></span></div>' +
        '<button type="button" class="update-btn" data-rl="apply">Update</button>' +
        '<button type="button" class="update-later" data-rl="later" aria-label="Remind me later">Later</button>';
      el.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-rl]");
        if (!b) return;
        if (b.getAttribute("data-rl") === "apply") applyUpdate();
        else { dismissed = true; hideBanner(); }
      });
      document.body.appendChild(el);
    }
    const n = el.querySelector(".update-note");
    n.hidden = !note;
    n.textContent = note || "";
  }

  /* ---------- applying an update ---------- */
  function applyUpdate() {
    const w = reg && reg.waiting;
    if (!w) { hideBanner(); return false; }
    if (formDirty()) {
      showBanner("You have unsaved typing. Save or leave this screen first, then tap Update.");
      return false;
    }
    requested = true;
    const btn = document.querySelector("#rl-update .update-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Updating\u2026"; }
    w.postMessage({ type: "SKIP_WAITING" });
    setTimeout(() => {
      if (!reloading && btn && btn.isConnected) {
        btn.disabled = false; btn.textContent = "Update";
        showBanner("That did not finish. Close Rig Log completely and open it again.");
      }
    }, 6000);
    return true;
  }

  function doReload() {
    if (reloading) return;
    const last = Number(ssGet(RELOAD_KEY)) || 0;
    if (Date.now() - last < RELOAD_GUARD) return; // just reloaded: never reload twice in a row (loop guard)
    reloading = true;
    ssSet(RELOAD_KEY, String(Date.now()));
    location.reload();
  }
  function maybeReloadNow() {
    if (!pendingReload) return;
    if (formDirty()) return;
    pendingReload = false;
    doReload();
  }

  function onControllerChange() {
    if (!hadController) return;       // first install: the worker just took control, nothing to reload
    // Only our own worker (/app/sw.js) means "a new version took over". The old root worker, or the root
    // forwarder worker, changing hands is housekeeping from the move to /app/ and needs no reload.
    const c = navigator.serviceWorker.controller;
    if (!c || c.scriptURL !== ownSwUrl) return;
    if (reloading) return;
    if (requested || !formDirty()) { doReload(); return; }
    // Another window updated the app while this one has unsaved typing: wait until it is safe.
    pendingReload = true;
  }

  /* ---------- checking ---------- */
  function track(worker) {
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) { setState("ready"); showBanner(); }
    });
  }
  function checkWaiting() {
    if (reg && reg.waiting && navigator.serviceWorker.controller) { setState("ready"); showBanner(); return true; }
    return false;
  }

  function waitForInstall(worker) {
    return new Promise((resolve) => {
      if (!worker || worker.state === "installed" || worker.state === "redundant" || worker.state === "activated") return resolve();
      const done = () => { if (["installed", "redundant", "activated"].includes(worker.state)) { worker.removeEventListener("statechange", done); resolve(); } };
      worker.addEventListener("statechange", done);
      setTimeout(resolve, 20000);
    });
  }

  /* reason: "launch" | "foreground" | "online" | "timer" | "manual". Manual checks ignore the throttle. */
  function check(reason) {
    if (!supported || !reg) return Promise.resolve(status());
    if (checking) return checking;
    if (reason !== "manual" && Date.now() - lastCheckAt < MIN_GAP) return Promise.resolve(status());
    lastCheckAt = Date.now();
    if (reason === "manual") setState("checking");
    checking = (async () => {
      try {
        if (navigator.onLine === false) { setState(checkWaiting() ? "ready" : "offline", "You're offline. Updates are checked when you're back online."); return status(); }
        await reg.update();
        if (reg.installing) await waitForInstall(reg.installing);
        st.lastChecked = Date.now();
        if (!checkWaiting()) setState("uptodate");
      } catch (e) {
        setState(checkWaiting() ? "ready" : (navigator.onLine === false ? "offline" : "error"), "Could not check just now. It will try again later.");
      } finally { checking = null; }
      return status();
    })();
    return checking;
  }

  function readSwCache() {
    try {
      const c = navigator.serviceWorker.controller;
      if (!c) return;
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => { if (e.data && e.data.cache) { swCache = e.data.cache; listeners.forEach((fn) => { try { fn(status()); } catch (x) { /* ignore */ } }); } };
      c.postMessage({ type: "GET_VERSION" }, [ch.port2]);
    } catch (e) { /* diagnostics only */ }
  }

  /* ---------- What's new ---------- */
  let changelogP = null;
  function loadChangelog() {
    if (root.RIG_CHANGELOG && Array.isArray(root.RIG_CHANGELOG.entries)) return Promise.resolve(root.RIG_CHANGELOG.entries);
    if (!changelogP) {
      changelogP = fetch(new URL("changelog.json", document.baseURI).href, { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("changelog " + r.status))))
        .then((j) => (j && Array.isArray(j.entries) ? j.entries : []))
        .catch(() => { changelogP = null; return []; });
    }
    return changelogP;
  }

  function sheetEl() { return document.getElementById("rl-whatsnew"); }
  function closeSheet() { const el = sheetEl(); if (el) el.remove(); }
  function fmtDate(d) {
    const t = Date.parse(d + "T12:00:00");
    return isNaN(t) ? "" : new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  function showSheet(entries) {
    if (!entries.length) return false;
    closeSheet();
    const cur = entries[0];
    const body = entries.map((e, i) => `<section class="wn-entry">
        <h3>v${esc(e.version)}${e.date ? ` <span class="wn-date">${esc(fmtDate(e.date))}</span>` : ""}</h3>
        <ul>${(e.bullets || []).map((b) => `<li>${esc(b)}</li>`).join("")}</ul></section>`).join("");
    const el = document.createElement("div");
    el.id = "rl-whatsnew";
    el.className = "wn-overlay";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "rl-wn-title");
    el.innerHTML = `<div class="wn-sheet"><div class="wn-grip" aria-hidden="true"></div>
      <h2 id="rl-wn-title">What\u2019s new in v${esc(cur.version)}</h2>
      <div class="wn-body">${body}</div>
      <button type="button" class="btn block" data-rl="close">Got it</button></div>`;
    el.addEventListener("click", (ev) => { if (ev.target === el || ev.target.closest('[data-rl="close"]')) closeSheet(); });
    el.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeSheet(); });
    document.body.appendChild(el);
    const b = el.querySelector("button");
    if (b) b.focus();
    return true;
  }

  /* After an update: show every entry newer than the last version this phone saw (at most 3).
     A phone that has never recorded a version (it was last updated before this system) gets just the current notes. */
  async function maybeShowWhatsNew(info) {
    const ver = opts.version;
    const seen = lsGet(SEEN_KEY);
    if (seen === ver) return false;
    if (seen && cmpVersion(seen, ver) > 0) { lsSet(SEEN_KEY, ver); return false; } // went backwards
    if (!seen && !(info && info.hasData)) { lsSet(SEEN_KEY, ver); return false; }     // brand-new install: nothing to explain
    const all = await loadChangelog();
    const fresh = all.filter((e) => cmpVersion(e.version, ver) <= 0 && (seen ? cmpVersion(e.version, seen) > 0 : e.version === ver))
      .sort((a, b) => cmpVersion(b.version, a.version)).slice(0, 3);
    if (!fresh.length) return false; // no notes (or notes unreachable): try again next launch
    lsSet(SEEN_KEY, ver);
    return showSheet(fresh);
  }
  async function showWhatsNew() {
    const all = await loadChangelog();
    const list = all.filter((e) => cmpVersion(e.version, opts.version) <= 0).sort((a, b) => cmpVersion(b.version, a.version)).slice(0, 3);
    if (!list.length) return false;
    return showSheet(list);
  }

  /* ---------- start up ---------- */
  function init(o) {
    opts = o || {};
    supported = "serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !root.RIG_LOG_SINGLE;
    if (!supported) { setState("unsupported"); return; }
    const swUrl = new URL("sw.js", document.baseURI);
    ownSwUrl = swUrl.href;
    // "Had a controller" means controlled by this app's own worker. A page still controlled by the old
    // root-scope worker (from before the move to /app/) has nothing of ours to swap, so no reload.
    hadController = !!(navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL === ownSwUrl);
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    const scope = new URL("./", document.baseURI).href;
    navigator.serviceWorker.register(swUrl.href, { scope, updateViaCache: "none" }).then((r) => {
      reg = r;
      r.addEventListener("updatefound", () => track(r.installing));
      if (r.installing) track(r.installing);
      checkWaiting();
      readSwCache();
      check("launch");
    }).catch(() => setState("error", "Updates are unavailable on this device."));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") { dismissed = false; checkWaiting(); check("foreground"); maybeReloadNow(); }
      else maybeReloadNow();
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted) check("foreground"); });
    window.addEventListener("online", () => check("online"));
    window.addEventListener("hashchange", maybeReloadNow);
    setInterval(() => check("timer"), HOUR);
  }

  root.RigUpdates = { init, check, applyUpdate, status, onChange, maybeShowWhatsNew, showWhatsNew, cmpVersion };
})(typeof globalThis !== "undefined" ? globalThis : this);
