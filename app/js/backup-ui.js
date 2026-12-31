/* Rig Log cloud backup: settings card, recovery code (QR + copy), restore, and the automatic backup loop.
   Local-first: the app works the same if the backup server is unreachable. */
(function (root) {
  const KEY = "riglog-backup";
  const OFF_KEY = "riglog-backup-off";   // the person switched backup off on this phone: don't turn it back on
  let ctx = null, engine = null, info = { on: false }, busy = false, lastErr = "", lastOk = 0, showCode = false, pendingRestore = "", message = "", note = "";
  let debounce = null;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cfg = () => {
    const c = root.RIG_CONFIG || {};
    const b = c.backup || {}, s = c.sync || {};
    return { enabled: b.enabled !== false && !!(b.url || s.url), url: b.url || s.url, autoOn: b.autoOn !== false, tiers: b.tiers || ["solo", "pro", "fleet"] };
  };
  const webOk = () => /^https?:$/.test(location.protocol);
  const tier = () => String(ctx.tier() || "free").toLowerCase();
  const allowed = () => cfg().tiers.includes(tier());
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  function store() {
    return {
      get: async (k) => (await ctx.idbGet(KEY + ":" + k)) || null,
      set: async (k, v) => { await ctx.idbSet(KEY + ":" + k, v); },
      del: async (k) => { await ctx.idbSet(KEY + ":" + k, null); },
    };
  }
  function restoreLink(code) {
    const base = (root.RIG_CONFIG && typeof root.RIG_CONFIG.publicAppUrl === "function") ? root.RIG_CONFIG.publicAppUrl() : (ctx.baseUrl || location.href);
    return new URL("#/restore/" + code, base).href;
  }
  function ago(ts) {
    if (!ts) return "not yet";
    const s = Math.round((Date.now() - ts) / 1000);
    return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : new Date(ts).toLocaleDateString();
  }

  async function init(c) {
    ctx = c;
    const m = /^#\/restore\/(.+)$/.exec(location.hash || "");
    if (m) {
      pendingRestore = decodeURIComponent(m[1]);
      history.replaceState(null, "", location.pathname + location.search + "#/settings");
      setTimeout(() => { const el = document.getElementById("backup-card"); if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" }); }, 900);
    }
    if (!cfg().enabled || !root.RigBackup || !root.RigSync || !webOk() || !ctx.hasStorage()) return;
    engine = root.RigBackup.create({ base: cfg().url, store: store() });
    try { info = await engine.info(); lastOk = info.lastAt || 0; } catch (e) { info = { on: false }; }
    const mo = new MutationObserver(drawQr);
    mo.observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
    root.addEventListener("online", () => run());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
    document.addEventListener("click", onClick);
    setInterval(() => { if (!document.hidden) run(); }, 60000);
    setTimeout(run, 2500);
  }
  function changed() { if (!engine) return; clearTimeout(debounce); debounce = setTimeout(run, 8000); }

  async function run(o) {
    if (!engine || busy) return;
    if (!info.on) {
      // Paid plans get backup switched on automatically (once), unless it was turned off on this phone.
      if (!(o && o.enable) && !(allowed() && cfg().autoOn && !lsGet(OFF_KEY))) return;
      if (!allowed()) return;
    } else if (!allowed()) return;          // plan ended: keep the cloud copy, stop uploading
    if (navigator.onLine === false) return;
    busy = true;
    const wasOn = info.on;
    try {
      if (!info.on) { await engine.enable(); info = await engine.info(); }
      const r = await engine.backup(ctx.getState(), { getFile: ctx.getFileBlob, appVersion: ctx.appVersion, force: o && o.force });
      lastErr = ""; lastOk = Date.now();
      note = r.full ? "The cloud space is full, so some photos aren't backed up." : "";
      info = await engine.info();
      if (!wasOn) softRender();
    } catch (e) {
      lastErr = e && e.code === "full" ? "Your log is too big for the cloud backup space. Your log is safe on this phone."
        : "Can't reach the backup server right now. Your log is safe on this phone and will back up when it's back.";
    } finally { busy = false; softRender(); }
  }
  function softRender() {
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    if (/^#\/(settings)?$/.test(location.hash || "#/")) ctx.render();
  }

  function homeNotice() {
    if (!engine || !info.on || info.codeSaved || !allowed()) return "";
    return `<div class="banner info" role="status" data-backup-notice="1"><span class="grow"><strong>Cloud backup is on.</strong> Save your recovery code so you can get your log back on a new phone.</span>
      <button class="btn small ghost" data-backup="goto-code">Save code</button></div>`;
  }

  function restoreBlock() {
    return `<label class="field" style="margin-top:12px">Restoring on a new phone? Paste your recovery code
        <textarea id="backup-restore-text" rows="2" placeholder="RIGBAK1...">${esc(pendingRestore)}</textarea></label>
      <div class="btn-row"><button class="btn small secondary" data-backup="restore">Restore from backup</button></div>`;
  }
  function card() {
    if (!ctx) return "";
    const head = `<div class="card" id="backup-card"><h2>Cloud backup</h2>`;
    if (!cfg().enabled) return "";
    if (!engine) return head + `<p class="small muted">${webOk() ? "This browser isn't letting Rig Log keep data on this phone, so cloud backup is unavailable here." : "Cloud backup works in the installed app at GetRigLog.com, not in a saved copy of the file."}</p></div>`;
    let h = head;
    if (message) h += `<p class="small" role="status">${esc(message)}</p>`;
    if (!info.on) {
      if (!allowed()) {
        h += `<p class="small muted">Solo, Pro and Fleet keep an encrypted copy of your log in the cloud, updated automatically, so a lost or broken phone doesn't cost you your records.</p>
          ${(typeof window !== "undefined" && window.RIG_PLAY === true) ? "" : '<div class="btn-row"><button class="btn small" data-nav="#/upgrade">See plans</button></div>'}`;
      } else {
        h += `<p class="small muted">Keep an encrypted copy of your log in the cloud, updated automatically. Only you can unlock it, with your recovery code.</p>
          <div class="btn-row"><button class="btn small" data-backup="on">Turn on backup</button></div>`;
      }
      return h + restoreBlock() + `</div>`;
    }
    h += `<p class="small"><strong>${allowed() ? "On." : "Paused."}</strong> ${allowed() ? "Last backed up " + esc(ago(lastOk || info.lastAt)) + (busy ? " · backing up\u2026" : "") + "." : "Your plan no longer includes cloud backup. Your last backup is kept, and you can still restore it."}</p>`;
    h += `<p class="help">Encrypted on this phone before it's sent. The server only stores scrambled data.</p>`;
    if (lastErr) h += `<p class="small" role="alert" style="color:var(--danger,#b91c1c)">${esc(lastErr)}</p>`;
    if (note) h += `<p class="small muted">${esc(note)}</p>`;
    if (!info.codeSaved) h += `<p class="small" style="color:var(--warn)"><strong>Save your recovery code.</strong> It's the only way to restore your log on a new phone. We can't recover it for you.</p>`;
    h += `<div class="btn-row">${allowed() ? `<button class="btn small" data-backup="now">Back up now</button>` : ""}
      <button class="btn small secondary" data-backup="code">${showCode ? "Hide" : "Show"} recovery code</button></div>`;
    if (showCode) h += `<div id="backup-code-box" style="margin-top:12px"><p class="small muted">Save this somewhere safe that isn't this phone (a password manager, an email to yourself, or a photo of the QR code on another device). On a new phone: add Rig Log to the home screen from GetRigLog.com, open it, then paste this code under Settings \u2192 Cloud backup. Anyone with this code can read your log.</p>
        <canvas data-backup-qr style="max-width:100%;background:#fff;border-radius:8px"></canvas>
        <textarea id="backup-code-text" rows="3" readonly style="width:100%;margin-top:8px"></textarea>
        <div class="btn-row"><button class="btn small secondary" data-backup="copy">Copy code</button>
        ${info.codeSaved ? "" : `<button class="btn small" data-backup="saved">I saved it</button>`}</div></div>`;
    h += `<div class="btn-row"><button class="btn small secondary" data-backup="off">Turn off on this phone</button>
      <button class="btn small danger secondary" data-backup="delete">Delete cloud backup</button></div>`;
    return h + restoreBlock() + `</div>`;
  }

  async function drawQr() {
    const cv = document.querySelector("canvas[data-backup-qr]");
    if (!cv || cv.dataset.done || !engine) return;
    cv.dataset.done = "1";
    const code = await engine.code(); if (!code) return;
    try { ctx.QR.drawCanvas(restoreLink(code), { canvas: cv, scale: 3, margin: 3 }); } catch (e) { console.warn(e); }
    const t = document.getElementById("backup-code-text"); if (t) t.value = code;
  }

  async function doRestore(text) {
    const r = await engine.restore(text, { commit: false });
    const when = r.at ? new Date(r.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "";
    if (ctx.hasData() && !ctx.confirm("Replace everything on this phone with your backup" + (when ? " from " + when : "") + "?")) return false;
    if (info.on) { try { await engine.turnOff(); } catch (e) { /* ignore */ } }
    const applied = await ctx.applyRestore(r.state, r.files);
    if (!applied || !applied.ok) throw new Error("Couldn't save the restored log on this phone. Free up some storage and try again.");
    await r.adopt(JSON.stringify(ctx.getState()));
    lsSet(OFF_KEY, null);
    info = await engine.info(); lastOk = r.at || Date.now(); pendingRestore = ""; message = "";
    const miss = r.missingFiles + (applied.dropped || 0);
    ctx.toast("Your log is restored." + (miss ? " " + miss + " large photo(s) or file(s) weren't in the backup." : ""), miss ? 6000 : 3500);
    ctx.render();
    return true;
  }

  async function onClick(ev) {
    const b = ev.target.closest && ev.target.closest("[data-backup]");
    if (!b || !engine) return;
    ev.preventDefault();
    const act = b.dataset.backup;
    b.disabled = true;
    try {
      if (act === "on") { lsSet(OFF_KEY, null); await run({ enable: true }); showCode = true; ctx.toast(lastErr ? "Couldn't turn on backup right now." : "Backup is on. Save your recovery code.", 4000); ctx.render(); }
      else if (act === "now") { await run({ force: true }); ctx.toast(lastErr ? "Couldn't back up right now." : "Backed up.", 2200); }
      else if (act === "code") { showCode = !showCode; ctx.render(); }
      else if (act === "goto-code") { showCode = true; location.hash = "#/settings"; setTimeout(() => { const el = document.getElementById("backup-card"); if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" }); }, 300); }
      else if (act === "copy") {
        const t = document.getElementById("backup-code-text");
        try { await navigator.clipboard.writeText(t.value); ctx.toast("Recovery code copied. Paste it somewhere safe."); } catch (e) { t.select(); ctx.toast("Select and copy the code."); }
      } else if (act === "saved") { await engine.markCodeSaved(); info = await engine.info(); ctx.render(); }
      else if (act === "off") {
        if (!ctx.confirm("Turn off cloud backup on this phone? Your last backup stays in the cloud and can still be restored with your recovery code.")) return;
        await engine.turnOff(); lsSet(OFF_KEY, "1"); info = { on: false }; showCode = false; lastErr = ""; ctx.toast("Backup is off on this phone."); ctx.render();
      } else if (act === "delete") {
        if (!ctx.confirm("Permanently delete your cloud backup? Your log stays on this phone, but the cloud copy can't be restored after this.")) return;
        try { await engine.deleteBackup(); } catch (e) { ctx.toast("Couldn't reach the backup server, so nothing was deleted.", 4000); return; }
        lsSet(OFF_KEY, "1"); info = { on: false }; showCode = false; ctx.toast("Cloud backup deleted."); ctx.render();
      } else if (act === "restore") {
        const text = (document.getElementById("backup-restore-text") || {}).value || "";
        try { await doRestore(text); } catch (e) { message = e.message || "Couldn't restore."; ctx.render(); }
      }
    } finally { if (b.isConnected) b.disabled = false; }
  }

  root.RigBackupUI = { init, card, changed, run, homeNotice, _dbg: () => ({ busy, lastErr, lastOk, info, tier: ctx && tier() }) };
})(typeof globalThis !== "undefined" ? globalThis : this);
