/* Rig Log couple sync client. End-to-end encrypted (AES-GCM). The server only ever sees ciphertext.
   Works in the browser and in Node (test). No dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RigSync = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const COLLECTIONS = ["equipment", "services", "reminders", "tasks", "fuel", "team"];
  const PHRASE_PREFIX = "RIGSYNC1";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const subtle = () => globalThis.crypto.subtle;

  /* ---------- encoding helpers ---------- */
  function b64u(bytes) {
    let s = ""; const u = new Uint8Array(bytes);
    for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64u(str) {
    const s = String(str).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(str).length + 3) % 4);
    const bin = atob(s); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  const hex = (bytes) => [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const randHex = (n) => hex(globalThis.crypto.getRandomValues(new Uint8Array(n)));
  async function sha256hex(s) { return hex(await subtle().digest("SHA-256", enc.encode(s))); }

  /* ---------- pairing ---------- */
  // phrase = RIGSYNC1.<syncId hex32>.<authToken b64u>.<encKey b64u>; the key never goes to the server.
  function newPairing() {
    const syncId = randHex(16);
    const token = b64u(globalThis.crypto.getRandomValues(new Uint8Array(16)));
    const key = b64u(globalThis.crypto.getRandomValues(new Uint8Array(32)));
    return { syncId, token, key, phrase: [PHRASE_PREFIX, syncId, token, key].join(".") };
  }
  function parsePhrase(text) {
    const m = String(text || "").trim().replace(/\s+/g, "").split(".");
    if (m.length !== 4 || m[0] !== PHRASE_PREFIX) return null;
    if (!/^[0-9a-f]{32}$/.test(m[1]) || !/^[A-Za-z0-9_-]{20,24}$/.test(m[2]) || !/^[A-Za-z0-9_-]{43}$/.test(m[3])) return null;
    return { syncId: m[1], token: m[2], key: m[3], phrase: m.join(".") };
  }

  /* ---------- crypto ---------- */
  async function keys(keyB64) {
    const raw = unb64u(keyB64);
    const base = await subtle().importKey("raw", raw, "HKDF", false, ["deriveKey"]);
    const derive = (info, algo, usages) => subtle().deriveKey(
      { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc.encode(info) }, base, algo, false, usages);
    return {
      aes: await derive("riglog-aes", { name: "AES-GCM", length: 256 }, ["encrypt", "decrypt"]),
      mac: await derive("riglog-mac", { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign"]),
    };
  }
  // Opaque server-side key for a record, so the server cannot see collection names or ids.
  async function recordKey(k, collection, id) {
    const sig = await subtle().sign("HMAC", k.mac, enc.encode(collection + ":" + id));
    return b64u(sig).slice(0, 32);
  }
  async function seal(k, syncId, obj) {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const ct = await subtle().encrypt({ name: "AES-GCM", iv, additionalData: enc.encode("riglog1:" + syncId) }, k.aes, enc.encode(JSON.stringify(obj)));
    return b64u(iv) + "." + b64u(ct);
  }
  async function open(k, syncId, blob) {
    const [iv, ct] = String(blob).split(".");
    const pt = await subtle().decrypt({ name: "AES-GCM", iv: unb64u(iv), additionalData: enc.encode("riglog1:" + syncId) }, k.aes, unb64u(ct));
    return JSON.parse(dec.decode(pt));
  }

  /* ---------- state <-> records ---------- */
  function listOf(state, c) {
    if (c === "team") return (state.settings && state.settings.team) || [];
    return state[c] || [];
  }
  function setList(state, c, arr) {
    if (c === "team") { state.settings = state.settings || {}; state.settings.team = arr.slice(0, 4); } else state[c] = arr;
  }
  function stable(v) {
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
    return JSON.stringify(v);
  }
  // Photos and documents stay on the phone that took them (photo sync comes later), so they are never sent or hashed.
  const LOCAL_ONLY = ["photos", "documents"];
  function strip(rec) {
    if (!rec || typeof rec !== "object") return rec;
    const o = {}; Object.keys(rec).forEach((x) => { if (!LOCAL_ONLY.includes(x)) o[x] = rec[x]; });
    return o;
  }
  function withLocalFiles(remote, local) {
    const o = Object.assign({}, remote);
    if (local) LOCAL_ONLY.forEach((f) => { if (local[f] !== undefined) o[f] = local[f]; });
    else if (remote && (remote.equipmentId !== undefined || remote.category !== undefined)) LOCAL_ONLY.forEach((f) => { if (o[f] === undefined) o[f] = []; });
    return o;
  }
  const hashRec = (rec) => stable(strip(rec));

  // Special merge for a true conflict: LWW winner, but never lose mileage/hours progress or reminder history.
  function mergeConflict(collection, winner, loser) {
    const out = JSON.parse(JSON.stringify(winner));
    if (collection === "equipment") {
      ["mileage", "hours"].forEach((f) => {
        const a = Number(winner[f]), b = Number(loser[f]);
        if (isFinite(b) && loser[f] != null && (!isFinite(a) || winner[f] == null || b > a)) out[f] = loser[f];
      });
    }
    if (collection === "reminders") {
      const seen = new Set((out.history || []).map((h) => h.id));
      out.history = (out.history || []).concat((loser.history || []).filter((h) => !seen.has(h.id)));
    }
    return out;
  }

  /* ---------- engine ---------- */
  // cfg: {syncId, token, key, deviceId, maxDevices}; store: {get(k), set(k,v), del(k)} async.
  function create(opts) {
    const base = String(opts.base || "").replace(/\/+$/, "");
    const fetchFn = opts.fetch || globalThis.fetch.bind(globalThis);
    const store = opts.store;
    const now = opts.now || (() => Date.now());
    let cfg = null, k = null;

    async function call(route, body) {
      const r = await fetchFn(base + "/v1/" + route, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + cfg.token },
        body: JSON.stringify(Object.assign({ syncId: cfg.syncId, deviceId: cfg.deviceId }, body || {})),
      });
      let j = null; try { j = await r.json(); } catch (e) { /* ignore */ }
      if (!r.ok || !j || !j.ok) { const e = new Error((j && j.error) || ("HTTP " + r.status)); e.status = r.status; throw e; }
      return j;
    }
    async function load() {
      if (cfg) return cfg;
      cfg = (await store.get("sync-config")) || null;
      if (cfg) k = await keys(cfg.key);
      return cfg;
    }
    async function useCfg(c) { cfg = c; k = await keys(c.key); await store.set("sync-config", c); }

    async function startPairing(maxDevices) {
      const p = newPairing();
      const c = { syncId: p.syncId, token: p.token, key: p.key, deviceId: randHex(8), maxDevices, since: 0, shadow: {}, createdAt: now() };
      cfg = c; k = await keys(c.key);
      await call("create", { authHash: await sha256hex(p.token), maxDevices });
      await store.set("sync-config", c);
      return { phrase: p.phrase };
    }
    async function joinPairing(phrase) {
      const p = parsePhrase(phrase);
      if (!p) throw new Error("That pairing phrase is not valid.");
      const c = { syncId: p.syncId, token: p.token, key: p.key, deviceId: randHex(8), since: 0, shadow: {}, createdAt: now() };
      cfg = c; k = await keys(c.key);
      const j = await call("join");
      c.maxDevices = j.maxDevices;
      await store.set("sync-config", c);
      return { devices: j.devices, maxDevices: j.maxDevices };
    }
    async function unpair() {
      await load();
      if (!cfg) return;
      try { await call("unpair"); } catch (e) { /* offline: still unpair locally */ }
      await store.del("sync-config"); cfg = null; k = null;
    }
    async function status() { await load(); if (!cfg) return { paired: false }; return Object.assign({ paired: true, maxDevices: cfg.maxDevices }, await call("status")); }
    async function phrase() { await load(); return cfg ? [PHRASE_PREFIX, cfg.syncId, cfg.token, cfg.key].join(".") : null; }

    // One full sync pass. Mutates `state` in place and returns {pulled, pushed, changed}.
    // opts2.replace: drop local data first (joining phone chose "use the shared log").
    async function sync(state, opts2) {
      opts2 = opts2 || {};
      await load();
      if (!cfg) throw new Error("not paired");
      const sh = cfg.shadow;
      if (opts2.replace) { COLLECTIONS.forEach((c) => setList(state, c, [])); cfg.shadow = {}; cfg.since = 0; }
      const shadow = cfg.shadow;
      const t = now();
      // 1) detect local edits and deletions (no app changes needed to track them)
      const live = new Map();
      for (const c of COLLECTIONS) {
        for (const rec of listOf(state, c)) {
          if (!rec || !rec.id) continue;
          live.set(await recordKey(k, c, rec.id), { c, rec });
        }
      }
      const vanished = Object.keys(shadow).filter((key) => !live.has(key) && !shadow[key].d);
      const known = Object.keys(shadow).filter((key) => !shadow[key].d).length;
      if (vanished.length >= 5 && vanished.length * 2 >= known && !opts2.allowMassDelete) {
        const e = new Error("This phone suddenly has " + vanished.length + " fewer records. Not deleting them on the shared log without asking."); e.code = "mass-delete"; e.count = vanished.length; throw e;
      }
      for (const [key, v] of live) {
        const h = hashRec(v.rec); const s = shadow[key];
        if (!s) shadow[key] = { c: v.c, id: v.rec.id, h, u: t, by: cfg.deviceId, d: 0, pu: 0 };
        else if (s.d || s.h !== h) { s.h = h; s.u = t; s.by = cfg.deviceId; s.d = 0; }
      }
      for (const key of vanished) { const s = shadow[key]; s.d = t; s.u = t; s.by = cfg.deviceId; s.h = ""; }
      // 2) pull and merge
      let pulled = 0, changed = false, more = true;
      const byId = {};
      while (more) {
        const j = await call("pull", { since: cfg.since });
        for (const it of j.items) {
          let rec;
          try { rec = await open(k, cfg.syncId, it.ct); } catch (e) { continue; } // wrong key / tampered: ignore
          if (!rec || !COLLECTIONS.includes(rec.c) || !rec.id) continue;
          const key = await recordKey(k, rec.c, rec.id);
          if (key !== it.k) continue; // record key does not match its contents
          pulled++;
          const s = shadow[key];
          const remoteWins = !s || rec.u > s.u || (rec.u === s.u && String(rec.by) > String(s.by));
          const list = listOf(state, rec.c);
          const idx = list.findIndex((x) => x.id === rec.id);
          if (s && rec.u === s.u && rec.by === s.by) { s.pu = Math.max(s.pu || 0, rec.u); continue; } // our own echo
          const localDirty = !!s && (s.pu || 0) < s.u;
          const remoteShadow = { c: rec.c, id: rec.id, h: rec.d ? "" : hashRec(rec.r), u: rec.u, by: rec.by, d: rec.d || 0, pu: rec.u };
          if (!rec.d && localDirty && !s.d && idx >= 0) {
            // true conflict: both phones changed it. Newest wins, but mileage/hours and reminder history are never lost.
            const merged = withLocalFiles(remoteWins ? mergeConflict(rec.c, rec.r, list[idx]) : mergeConflict(rec.c, list[idx], rec.r), list[idx]);
            const mh = hashRec(merged);
            if (mh !== hashRec(list[idx])) { list[idx] = merged; changed = true; }
            if (mh === hashRec(rec.r)) shadow[key] = remoteShadow;
            else if (remoteWins || mh !== s.h) shadow[key] = { c: rec.c, id: rec.id, h: mh, u: Math.max(t, rec.u + 1, s.u + 1), by: cfg.deviceId, d: 0, pu: 0 };
            else { s.h = mh; }
          } else if (remoteWins) {
            if (rec.d) { if (idx >= 0) { list.splice(idx, 1); changed = true; } }
            else if (idx >= 0) { list[idx] = withLocalFiles(rec.r, list[idx]); changed = true; } else { list.push(withLocalFiles(rec.r, null)); changed = true; }
            shadow[key] = remoteShadow;
          }
          byId[key] = true;
        }
        cfg.since = Math.max(cfg.since, ...j.items.map((i) => i.seq), 0);
        more = !!j.more && j.items.length > 0;
      }
      // 3) push everything not yet pushed
      const dirty = Object.keys(shadow).filter((key) => (shadow[key].pu || 0) < shadow[key].u);
      let pushed = 0;
      for (let i = 0; i < dirty.length; i += 100) {
        const batch = [];
        for (const key of dirty.slice(i, i + 100)) {
          const s = shadow[key];
          const rec = s.d ? null : listOf(state, s.c).find((x) => x.id === s.id) || null;
          batch.push({ key, s, item: { k: key, ct: await seal(k, cfg.syncId, { c: s.c, id: s.id, u: s.u, by: s.by, d: s.d || 0, r: strip(rec) }) } });
        }
        const j = await call("push", { items: batch.map((b) => b.item) });
        const bad = new Set(j.rejected || []);
        batch.forEach((b) => { if (!bad.has(b.key)) { b.s.pu = b.s.u; pushed++; } });
      }
      // Tombstones are kept (small) so deletions keep propagating to a phone that was offline.
      await store.set("sync-config", cfg);
      return { pulled, pushed, changed };
    }

    return { startPairing, joinPairing, unpair, status, sync, phrase, load, isPaired: async () => !!(await load()), _cfg: () => cfg };
  }

  return { create, newPairing, parsePhrase, COLLECTIONS, _b64u: b64u, _unb64u: unb64u, _keys: keys, _seal: seal, _open: open, _recordKey: recordKey, mergeConflict, strip };
});
