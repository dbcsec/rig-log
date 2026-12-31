/* Rig Log Phone Sync / Team sync: settings card, pairing (QR + copy phrase), and the background sync loop.
   Everything is local-first: the app works exactly the same if the sync server is down or switched off. */
(function (root) {
  const KEY = "riglog-sync";
  let ctx = null, engine = null, status = { paired: false }, busy = false, timer = null, lastErr = "", lastOk = 0, pendingJoin = "", showCode = false, massDelete = 0, message = "";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cfg = () => (root.RIG_CONFIG && root.RIG_CONFIG.sync) || { enabled: false };
  const enabled = () => !!(cfg().enabled && cfg().url);
  const webOk = () => /^https?:$/.test(location.protocol);
  const tier = () => String(ctx.tier() || "free").toLowerCase();
  const maxDevices = () => (tier() === "fleet" ? 4 : tier() === "pro" ? 2 : 0);
  const allowed = () => maxDevices() > 0;
  const syncName = (t) => root.RIG_CONFIG.syncName(t || tier());


  function store() {
    return {
      get: async (k) => (await ctx.idbGet(KEY + ":" + k)) || null,
      set: async (k, v) => { await ctx.idbSet(KEY + ":" + k, v); },
      del: async (k) => { await ctx.idbSet(KEY + ":" + k, null); },
    };
  }
  function joinLink(phrase) {
    const base = (typeof RIG_CONFIG !== "undefined" && typeof RIG_CONFIG.publicAppUrl === "function")
      ? RIG_CONFIG.publicAppUrl()
      : (ctx.baseUrl || location.href);
    return new URL("#/sync-join/" + phrase, base).href;
  }

  async function init(c) {
    ctx = c;
    if (!enabled() || !root.RigSync || !webOk() || !ctx.hasStorage()) return;
    engine = root.RigSync.create({ base: cfg().url, store: store() });
    // A pairing link (from the QR on the other phone) lands here: remember the phrase, then tidy the address bar.
    const m = /^#\/sync-join\/(.+)$/.exec(location.hash || "");
    if (m) { pendingJoin = decodeURIComponent(m[1]); history.replaceState(null, "", location.pathname + location.search + "#/settings"); }
    try { status = (await engine.isPaired()) ? { paired: true } : { paired: false }; } catch (e) { status = { paired: false }; }
    const mo = new MutationObserver(drawQr);
    mo.observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
    root.addEventListener("online", () => run());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
    document.addEventListener("click", onClick);
    timer = setInterval(() => { if (!document.hidden) run(); }, 60000);
    setTimeout(run, 1500);
  }

  let debounce = null;
  function changed() { if (!engine || !status.paired) return; clearTimeout(debounce); debounce = setTimeout(run, 4000); }

  async function run(opts) {
    if (!engine || !status.paired || busy || !allowed()) return;
    busy = true;
    try {
      const r = await engine.sync(ctx.getState(), opts || {});
      lastErr = ""; massDelete = 0; lastOk = Date.now();
      if (r.changed) { await ctx.save(); softRender(); }
      try { const st = await engine.status(); status = Object.assign({ paired: true }, st); } catch (e) { /* offline is fine */ }
    } catch (e) {
      if (e && e.code === "mass-delete") { massDelete = e.count; lastErr = ""; }
      else if (e && e.status === 401) lastErr = "This phone is no longer paired. Stop sharing and pair again.";
      else lastErr = "Can't reach the share server. Your log is safe on this phone and will sync when it's back.";
    } finally { busy = false; softRender(); }
  }
  function softRender() {
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; // never wipe a form someone is typing in
    if (/^#\/(settings)?$/.test(location.hash || "#/") || /settings/.test(location.hash)) ctx.render();
    else if (/^#\/($|equipment$|queue$|calendar$|more$|services$|fuel$|reminders$|tasks$)/.test(location.hash || "#/")) ctx.render();
  }

  function ago(ts) {
    if (!ts) return "not yet";
    const s = Math.round((Date.now() - ts) / 1000);
    return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : Math.round(s / 3600) + " h ago";
  }

  function card() {
    if (!ctx) return "";
    const label = syncName();
    if (!cfg().enabled) return `<div class="card"><h2>${esc(label)} <span class="chip">Coming soon</span></h2><p class="small muted">Share one log between two phones automatically, end-to-end encrypted. Not switched on yet.</p></div>`;
    if (!engine) return `<div class="card"><h2>${esc(label)}</h2><p class="small muted">${webOk() ? "This browser is not letting Rig Log keep the pairing on this phone, so sync is unavailable here." : esc(label) + " works in the installed web app at " + ((typeof RIG_CONFIG !== "undefined" && RIG_CONFIG.publicLabel) ? RIG_CONFIG.publicLabel : "GetRigLog.com") + ", not in a saved copy of the file."}</p></div>`;
    const n = maxDevices();
    if (!allowed()) return `<div class="card"><h2>${esc(label)} <span class="chip">Pro &amp; Fleet</span></h2>
      <p class="small muted">${esc(syncName("pro"))} keeps one log on two phones. Fleet includes ${esc(syncName("fleet"))} for up to four phones. Encrypted on your phones, so the server only ever sees scrambled data. Works offline.</p>
      ${(typeof window !== "undefined" && window.RIG_PLAY === true) ? "" : '<div class="btn-row"><button class="btn small" data-nav="#/upgrade">See plans</button></div>'}</div>`;
    let h = `<div class="card"><h2>${esc(label)}</h2>`;
    if (!status.paired) {
      h += `<p class="small muted">Share one log between ${n === 2 ? "two phones" : "up to " + n + " phones"}. Your data is encrypted on this phone before it leaves. The key never goes to the server.</p>`;
      if (message) h += `<p class="small" role="status">${esc(message)}</p>`;
      h += `<div class="btn-row"><button class="btn small" data-sync="start">Start sharing</button></div>
        <label class="field" style="margin-top:12px">Have a pairing code from the other phone?
          <textarea id="sync-join-text" rows="2" placeholder="Paste it here">${esc(pendingJoin)}</textarea></label>
        <div class="btn-row"><button class="btn small secondary" data-sync="join-merge">Join and merge</button>
        <button class="btn small danger secondary" data-sync="join-replace">Join and replace this phone</button></div>
        <p class="help" style="margin-top:8px">Merge keeps what is on this phone and adds the shared log. Replace swaps this phone's log for the shared one.</p>`;
    } else {
      const dev = status.devices ? ` with ${status.devices} of ${status.maxDevices} phones` : "";
      h += `<p class="small"><strong>Sharing${esc(dev)}.</strong> Last synced ${esc(ago(lastOk))}${busy ? " · syncing…" : ""}.</p>`;
      if (lastErr) h += `<p class="small" role="alert" style="color:var(--danger,#b91c1c)">${esc(lastErr)}</p>`;
      if (massDelete) h += `<div class="save-error" style="position:static;margin:8px 0"><div class="save-error-msg"><strong>Hold on.</strong> This phone suddenly has ${massDelete} fewer records. Delete them on the shared log too, or bring them back?</div>
        <div class="save-error-btns"><button class="btn small danger" data-sync="allow-delete">Delete everywhere</button><button class="btn small secondary" data-sync="restore">Bring them back</button></div></div>`;
      h += `<div class="btn-row"><button class="btn small" data-sync="now">Sync now</button>
        <button class="btn small secondary" data-sync="code">${showCode ? "Hide" : "Show"} pairing code</button>
        <button class="btn small danger secondary" data-sync="stop">Stop sharing</button></div>`;
      if (showCode) h += `<div id="sync-code-box" style="margin-top:12px"><p class="small muted">On the other phone, scan this with the camera, or paste the code. Anyone with this code can read your log, so share it only with your partner.</p>
        <canvas data-sync-qr style="max-width:100%;background:#fff;border-radius:8px"></canvas>
        <textarea id="sync-code-text" rows="3" readonly style="width:100%;margin-top:8px"></textarea>
        <div class="btn-row"><button class="btn small secondary" data-sync="copy">Copy code</button></div></div>`;
    }
    return h + `</div>`;
  }

  async function drawQr() {
    const cv = document.querySelector("canvas[data-sync-qr]");
    if (!cv || cv.dataset.done || !engine) return;
    cv.dataset.done = "1";
    const phrase = await engine.phrase(); if (!phrase) return;
    try { ctx.QR.drawCanvas(joinLink(phrase), { canvas: cv, scale: 4, margin: 3 }); } catch (e) { console.warn(e); }
    const t = document.getElementById("sync-code-text"); if (t) t.value = phrase;
  }

  async function onClick(ev) {
    const b = ev.target.closest && ev.target.closest("[data-sync]");
    if (!b || !engine) return;
    ev.preventDefault();
    const act = b.dataset.sync;
    b.disabled = true;
    try {
      if (act === "start") {
        await engine.startPairing(maxDevices()); status = { paired: true }; showCode = true; message = "";
        await run(); ctx.toast("Sharing started. Show the code to your partner.", 5000);
      } else if (act === "join-merge" || act === "join-replace") {
        const text = (document.getElementById("sync-join-text") || {}).value || "";
        const replace = act === "join-replace";
        if (replace && !ctx.confirm("Replace this phone's log with the shared one? What is on this phone now will be removed from this phone.")) { b.disabled = false; return; }
        let j;
        try { j = await engine.joinPairing(text); } catch (e) {
          message = e.message === "room full" ? "That log already has the most phones your plan allows." : e.message === "unauthorized" || e.message === "no such room" ? "That code didn't work. Check it, or ask for a fresh one." : e.message || "Couldn't join.";
          ctx.render(); return;
        }
        pendingJoin = ""; status = { paired: true, devices: j.devices, maxDevices: j.maxDevices }; message = "";
        await run({ replace }); ctx.toast("Joined. Your logs are syncing.", 4000);
      } else if (act === "now") { await run(); ctx.toast(lastErr ? "Couldn't sync right now." : "Synced.", 2200); }
      else if (act === "code") { showCode = !showCode; ctx.render(); }
      else if (act === "copy") {
        const t = document.getElementById("sync-code-text");
        try { await navigator.clipboard.writeText(t.value); ctx.toast("Code copied."); } catch (e) { t.select(); ctx.toast("Select and copy the code."); }
      } else if (act === "stop") {
        if (!ctx.confirm("Stop sharing on this phone? Your log stays here. The other phone keeps its copy.")) { b.disabled = false; return; }
        await engine.unpair(); status = { paired: false }; showCode = false; lastErr = ""; ctx.toast("Stopped sharing."); ctx.render();
      } else if (act === "allow-delete") { await run({ allowMassDelete: true }); }
      else if (act === "restore") { await run({ replace: true }); }
    } finally { if (b.isConnected) b.disabled = false; }
  }

  root.RigSyncUI = { init, card, changed, run, _status: () => status, _dbg: () => ({ busy, lastErr, lastOk, massDelete, paired: status.paired, tier: tier() }) };
})(typeof globalThis !== "undefined" ? globalThis : this);
