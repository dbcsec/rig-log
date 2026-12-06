/* Rig Log cloud backup: an end-to-end encrypted copy of the whole log, kept up to date automatically.
   - Encrypted on the phone with the same AES-GCM scheme as Phone Sync (js/sync.js). The server
     (rig-log-sync Worker) only ever stores scrambled data; the key lives in the recovery code.
   - The latest copy is written to one of two slots (A/B) and a small manifest is updated last, so an
     interrupted upload never damages the previous good backup.
   - Restore on a new phone with the recovery code (or by scanning its QR code).
   Works in the browser and in Node (tests). No dependencies besides RigSync. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RigBackup = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  const PREFIX = "RIGBAK1";
  const MANIFEST = "backup-manifest-v1";
  const CHUNK = 90000;          // ciphertext chars per server record (server max 96K)
  const PER_PUSH = 24;          // records per request (stays under the 3 MB request cap)
  const MAX_FILE = 1300000;     // photos/documents up to ~1.3 MB are backed up (server max 2 MB sealed)
  const FILES_PER_RUN = 6;
  const enc = new TextEncoder();
  const S = () => root.RigSync;
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const randHex = (n) => hex(globalThis.crypto.getRandomValues(new Uint8Array(n)));
  const sha = async (s) => hex(await globalThis.crypto.subtle.digest("SHA-256", enc.encode(s)));
  const pad = (n) => String(n).padStart(4, "0");

  function parseCode(text) {
    const m = String(text || "").trim().replace(/^.*#\/restore\//, "").replace(/\s+/g, "").split(".");
    if (m.length !== 4 || m[0] !== PREFIX) return null;
    if (!/^[0-9a-f]{32}$/.test(m[1]) || !/^[A-Za-z0-9_-]{20,24}$/.test(m[2]) || !/^[A-Za-z0-9_-]{43}$/.test(m[3])) return null;
    return { syncId: m[1], token: m[2], key: m[3] };
  }
  const codeOf = (c) => [PREFIX, c.syncId, c.token, c.key].join(".");

  async function blobToB64(blob) {
    const u = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64ToBlob(b64, type) {
    const bin = atob(b64); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: type || "application/octet-stream" });
  }
  function fileMetas(state) {
    const out = [];
    (state.equipment || []).concat(state.services || []).forEach((o) => {
      ((o && o.photos) || []).concat((o && o.documents) || []).forEach((m) => { if (m && m.id) out.push(m); });
    });
    return out;
  }

  /* opts: { base, store: {get,set,del}, fetch?, now? } */
  function create(opts) {
    const base = String(opts.base || "").replace(/\/+$/, "");
    const fetchFn = opts.fetch || globalThis.fetch.bind(globalThis);
    const store = opts.store;
    const now = opts.now || (() => Date.now());
    let cfg = null, k = null;

    async function call(c, route, body) {
      const r = await fetchFn(base + "/v1/" + route, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + c.token },
        body: JSON.stringify(Object.assign({ syncId: c.syncId, deviceId: c.deviceId }, body || {})),
      });
      let j = null; try { j = await r.json(); } catch (e) { /* ignore */ }
      if (!r.ok || !j || !j.ok) { const e = new Error((j && j.error) || ("HTTP " + r.status)); e.status = r.status; throw e; }
      return j;
    }
    async function load() {
      if (cfg) return cfg;
      cfg = (await store.get("config")) || null;
      if (cfg) k = await S()._keys(cfg.key);
      return cfg;
    }
    async function persist() { await store.set("config", cfg); }

    async function enable() {
      await load();
      if (cfg) return cfg;
      const p = S().newPairing();
      const c = { syncId: p.syncId, token: p.token, key: p.key, deviceId: randHex(8), slot: "B", lastHash: "", lastAt: 0, files: {}, codeSaved: false, createdAt: now() };
      await call(c, "create", { authHash: await sha(p.token), maxDevices: 4, kind: "backup" });
      cfg = c; k = await S()._keys(c.key);
      await persist();
      return cfg;
    }
    async function code() { await load(); return cfg ? codeOf(cfg) : null; }
    async function markCodeSaved() { await load(); if (cfg) { cfg.codeSaved = true; await persist(); } }

    /* Upload a fresh copy if the log changed since the last upload (or force). Returns {uploaded, files, skipped}. */
    async function backup(state, o) {
      o = o || {};
      await load();
      if (!cfg) throw new Error("backup is off");
      const out = { uploaded: false, files: 0, skippedFiles: 0 };
      const json = JSON.stringify(state);
      const h = await sha(json);
      if (o.force || h !== cfg.lastHash) {
        const at = now();
        const sid = randHex(8);
        const sealed = await S()._seal(k, cfg.syncId, { v: 1, sid, at, app: o.appVersion || "", state });
        const slot = cfg.slot === "A" ? "B" : "A";
        const items = [];
        for (let i = 0, n = 0; i < sealed.length; i += CHUNK, n++) items.push({ k: "backup-" + slot + "-chunk-" + pad(n), ct: sealed.slice(i, i + CHUNK) });
        for (let i = 0; i < items.length; i += PER_PUSH) {
          const j = await call(cfg, "push", { items: items.slice(i, i + PER_PUSH) });
          if (j.rejected && j.rejected.length) { const e = new Error("The backup is too big for the cloud space."); e.code = "full"; throw e; }
        }
        const man = await S()._seal(k, cfg.syncId, { slot, n: items.length, sid, at, len: sealed.length, hash: await sha(sealed) });
        const j = await call(cfg, "push", { items: [{ k: MANIFEST, ct: man }] });
        if (j.rejected && j.rejected.length) throw new Error("Could not save the backup manifest.");
        cfg.slot = slot; cfg.lastHash = h; cfg.lastAt = at;
        await persist();
        out.uploaded = true;
      }
      // Photos and documents: each one is uploaded once (they never change once added).
      if (o.getFile) {
        let done = 0;
        for (const m of fileMetas(state)) {
          if (cfg.files[m.id] || done >= FILES_PER_RUN) continue;
          let blob = null; try { blob = await o.getFile(m.id); } catch (e) { blob = null; }
          if (!blob) continue;
          if (blob.size > MAX_FILE) { cfg.files[m.id] = "big"; out.skippedFiles++; continue; }
          const ct = await S()._seal(k, cfg.syncId, { id: m.id, type: blob.type || m.type || "", data: await blobToB64(blob) });
          try { await call(cfg, "putfile", { k: await S()._recordKey(k, "file", m.id), ct }); }
          catch (e) { if (e.status === 413) { out.full = true; break; } throw e; }
          cfg.files[m.id] = 1; done++; out.files++;
        }
        if (done || out.skippedFiles) await persist();
      }
      return out;
    }

    /* Restore: returns { state, at, app, files: Map(id -> Blob), missingFiles } and keeps backing up into the same backup. */
    async function restore(text, o) {
      o = o || {};
      const p = parseCode(text);
      if (!p) throw new Error("That recovery code isn't right. Check it and try again.");
      const c = { syncId: p.syncId, token: p.token, key: p.key, deviceId: randHex(8), slot: "B", lastHash: "", lastAt: 0, files: {}, codeSaved: true, createdAt: now() };
      const kk = await S()._keys(c.key);
      try { await call(c, "join"); } catch (e) {
        if (e.status === 401 || e.status === 404) throw new Error("No backup was found for that recovery code.");
        throw new Error("Couldn't reach the backup server. Check your connection and try again.");
      }
      const recs = new Map();
      let since = 0, more = true;
      while (more) {
        const j = await call(c, "pull", { since });
        j.items.forEach((it) => recs.set(it.k, it.ct));
        since = Math.max(since, ...j.items.map((i) => i.seq), 0);
        more = !!j.more && j.items.length > 0;
      }
      if (!recs.has(MANIFEST)) throw new Error("That backup is empty. Nothing was changed on this phone.");
      let man;
      try { man = await S()._open(kk, c.syncId, recs.get(MANIFEST)); } catch (e) { throw new Error("That recovery code can't unlock this backup."); }
      let sealed = "";
      for (let i = 0; i < man.n; i++) {
        const part = recs.get("backup-" + man.slot + "-chunk-" + pad(i));
        if (typeof part !== "string") throw new Error("The backup is incomplete. Try again in a minute.");
        sealed += part;
      }
      if (sealed.length !== man.len || (await sha(sealed)) !== man.hash) throw new Error("The backup is incomplete. Try again in a minute.");
      const snap = await S()._open(kk, c.syncId, sealed);
      if (!snap || snap.sid !== man.sid || !snap.state) throw new Error("That backup could not be read.");
      const files = new Map(); let missing = 0;
      for (const m of fileMetas(snap.state)) {
        try {
          const j = await call(c, "getfile", { k: await S()._recordKey(kk, "file", m.id) });
          const f = await S()._open(kk, c.syncId, j.ct);
          files.set(m.id, b64ToBlob(f.data, f.type || m.type));
          c.files[m.id] = 1;
        } catch (e) { missing++; }
      }
      c.slot = man.slot;
      if (o.commit !== false) { cfg = c; k = kk; await persist(); }
      return { state: snap.state, at: snap.at, app: snap.app, files, missingFiles: missing, adopt: async (restoredJson) => { cfg = c; k = kk; c.lastHash = restoredJson ? await sha(restoredJson) : ""; await persist(); } };
    }

    async function turnOff() {          // stop backing up on this phone; the cloud copy is kept
      await load(); if (!cfg) return;
      try { await call(cfg, "unpair"); } catch (e) { /* offline: forget locally anyway */ }
      await store.del("config"); cfg = null; k = null;
    }
    async function deleteBackup() {     // permanently delete the cloud copy
      await load(); if (!cfg) return;
      await call(cfg, "wipe", { confirm: "delete-everything" });
      await store.del("config"); cfg = null; k = null;
    }
    async function info() { await load(); return cfg ? { on: true, lastAt: cfg.lastAt, codeSaved: !!cfg.codeSaved } : { on: false }; }

    return { enable, backup, restore, turnOff, deleteBackup, code, markCodeSaved, info, load, _cfg: () => cfg };
  }

  return { create, parseCode, PREFIX };
});
