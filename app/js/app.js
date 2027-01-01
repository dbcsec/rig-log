/* Rig Log — local-first RV-friendly maintenance tracker */
(function () {
  const CONFIG = window.RIG_CONFIG;
  const License = window.RigLicense;
  const Commerce = window.RigCommerce;
  const Export = window.RigExport;
  const Migrate = window.RigMigrate;
  const Updates = window.RigUpdates;
  const QR = window.RigQR;

  const CATS = ["RV", "Car", "Truck", "Trailer", "Generator", "Heavy Equipment", "Other"];
  const APP_VERSION = "1.2.33"; // keep in step with CACHE in sw.js (rig-log-v42)
  const STATE_KEY = "riglog-state";
  const DB_NAME = "rig-log";
  const DB_STORE = "kv";
  const DUE_SOON_DAYS = 7;
  const DUE_SOON_MILES = 250;
  const DUE_SOON_HOURS = 10;
  const TABS = [
    { id: "home", href: "#/", label: "Home", icon: "home" },
    { id: "equipment", href: "#/equipment", label: "Rigs", icon: "rigs" },
    { id: "checklist", href: "#/checklist", label: "Checklist", icon: "check" },
    { id: "queue", href: "#/queue", label: "Queue", icon: "queue" },
    { id: "calendar", href: "#/calendar", label: "Calendar", icon: "cal" },
    { id: "more", href: "#/more", label: "More", icon: "more" },
  ];

  const ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/></svg>',
    rigs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8" width="12" height="8" rx="1.5"/><path d="M15 12h4l2 3v1h-6"/><circle cx="7" cy="17.5" r="1.5"/><circle cx="17" cy="17.5" r="1.5"/></svg>',
    queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6 9 12l6 6"/></svg>',
    sun: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>',
    moon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>',
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

  function uid() {
    return (crypto.randomUUID && crypto.randomUUID()) || ("id-" + Math.random().toString(36).slice(2) + Date.now().toString(36));
  }

  function todayStr(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function parseYmd(s) {
    if (!s) return null;
    const [y, m, d] = String(s).split("-").map(Number);
    if (!y || !m) return null;
    return new Date(y, m - 1, d);
  }
  function addDays(ymd, n) {
    const dt = parseYmd(ymd);
    if (!dt) return ymd;
    dt.setDate(dt.getDate() + n);
    return todayStr(dt);
  }
  function daysBetween(a, b) {
    const da = parseYmd(a), db = parseYmd(b);
    if (!da || !db) return null;
    return Math.round((db - da) / 86400000);
  }
  function money(n) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: (CONFIG && CONFIG.currency) || "USD" }).format(Number(n) || 0);
  }
  // Yearly equivalent monthly rate, to the nearest cent ($59.95/12 -> 5).
  function yearlyPerMonth(price) {
    return Math.round((Number(price && price.yearly) / 12) * 100) / 100;
  }
  // Percent off vs paying monthly for a year, rounded (1 - 59.95/119.88 -> 50).
  function yearlyOffPercent(price) {
    const full = Number(price && price.monthly) * 12;
    if (!full) return 0;
    return Math.round((1 - Number(price.yearly) / full) * 100);
  }
  // Whole dollars drop the cents so "$5/mo" stays short; otherwise use two decimals.
  function moneyAbout(n) {
    const rounded = Math.round((Number(n) || 0) * 100) / 100;
    const currency = (CONFIG && CONFIG.currency) || "USD";
    const whole = Math.abs(rounded - Math.round(rounded)) < 0.001;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(whole ? Math.round(rounded) : rounded);
  }
  // Gumroad trials are 7 days ("1-week") or 30 days ("1-month"). Copy is driven by tiers.*.trialDays.
  // Money-back window is shared (CONFIG.refundDays); 30 renders as "30-day".
  function trialPhrase(days) {
    const n = Number(days);
    if (!n || n < 1) return "";
    if (n === 7) return "1-week";
    if (n === 30) return "1-month";
    if (n % 30 === 0) {
      const m = n / 30;
      return m === 1 ? "1-month" : m + "-month";
    }
    if (n % 7 === 0) {
      const w = n / 7;
      return w === 1 ? "1-week" : w + "-week";
    }
    return n === 1 ? "1-day" : n + "-day";
  }
  function refundPhrase(days) {
    const n = Number(days);
    if (!n || n < 1) return "";
    return n === 1 ? "1-day" : n + "-day";
  }
  function trialLine(tier) {
    if (!tier || !tier.price) return "";
    const trial = trialPhrase(tier.trialDays);
    const refund = refundPhrase(CONFIG && CONFIG.refundDays);
    if (trial && refund) return trial + " free trial, then a " + refund + " money-back guarantee.";
    if (trial) return "Includes a " + trial + " free trial";
    if (refund) return refund + " money-back guarantee.";
    return "";
  }
  function fmtNum(n, digits) {
    if (n == null || n === "" || Number.isNaN(Number(n))) return "—";
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits ?? 0 });
  }
  function monthKey(ymd) { return String(ymd || "").slice(0, 7); }
  function thisMonthKey(from) {
    const d = from ? parseYmd(from) : new Date();
    return monthKey(todayStr(d));
  }
  function lastMonthKey(from) {
    const d = from ? parseYmd(from) : new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return monthKey(todayStr(d));
  }
  function monthLabel(key) {
    const [y, m] = key.split("-").map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", { month: "short" });
  }
  function prettyDate(ymd) {
    const d = parseYmd(ymd);
    if (!d) return "—";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function numOrNull(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    const cleaned = String(v).trim().replace(/[$,\s]/g, "");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  function fmtGal(n) {
    if (n == null || n === "" || Number.isNaN(Number(n))) return "—";
    return Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function initials(name) {
    const p = String(name || "").trim().split(/\s+/).filter(Boolean);
    return ((p[0] && p[0][0]) || "?") + ((p[1] && p[1][0]) || "");
  }
  function eqName(id) {
    const e = findEq(id);
    return e ? e.name : "Unknown";
  }
  function memberName(id) {
    const m = (state.settings.team || []).find((t) => t.id === id);
    return m ? m.name : "";
  }
  function findEq(id) { return state.equipment.find((e) => e.id === id); }
  function findService(id) { return state.services.find((s) => s.id === id); }
  function findReminder(id) { return state.reminders.find((r) => r.id === id); }
  function findTask(id) { return state.tasks.find((t) => t.id === id); }


  const VIN_FILL_FIELDS = ["year", "make", "model", "bodyType"];
  const VIN_DECODE_MS = 8000;
  let vinDecodeBusy = false;
  let lastDecodedVin = "";

  function normalizeVin(raw) {
    return String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function validateVin(vin) {
    if (!vin) return "Enter a 17-character VIN to decode.";
    if (/[IOQ]/.test(vin)) return "A VIN can't include the letters I, O, or Q.";
    if (vin.length !== 17) return "A VIN should be 17 characters, with no I, O, or Q.";
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return "That VIN has characters that aren't allowed.";
    return "";
  }

  function prettyVinVal(v) {
    v = String(v || "").trim();
    if (!v || /^not applicable$/i.test(v)) return "";
    return v.replace(/[A-Za-z]+/g, (w) => {
      if (w.length <= 1) return w.toUpperCase();
      if (w === w.toUpperCase() || w === w.toLowerCase()) {
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      }
      return w;
    });
  }

  function vinAutofillAttr(e, name) {
    const auto = (e && e.vinAutofill) || {};
    const cur = String((e && e[name]) || "").trim();
    return (auto[name] && auto[name] === cur) ? " data-autofilled=\"1\"" : "";
  }

  function setVinStatus(el, text, kind) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "vin-status" + (kind ? " is-" + kind : "");
  }

  function applyVinFields(form, fields) {
    const filled = [];
    VIN_FILL_FIELDS.forEach((name) => {
      const val = fields[name];
      if (!val) return;
      const el = form.querySelector('[name="' + name + '"]');
      if (!el) return;
      const current = String(el.value || "").trim();
      const auto = el.getAttribute("data-autofilled") === "1";
      if (current && !auto) return;
      el.value = val;
      el.setAttribute("data-autofilled", "1");
      filled.push(name);
    });
    return filled;
  }

  function vinFilledMessage(filled) {
    const labels = { year: "year", make: "make", model: "model", bodyType: "body type" };
    const list = filled.map((k) => labels[k] || k);
    if (!list.length) return "Nothing new to fill — your entries were left as you typed them.";
    let pretty;
    if (list.length === 1) pretty = list[0];
    else if (list.length === 2) pretty = list[0] + " and " + list[1];
    else pretty = list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
    return "Filled " + pretty + " from VIN.";
  }

  async function decodeVinApi(vin) {
    const url = "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/" + encodeURIComponent(vin) + "?format=json";
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), VIN_DECODE_MS);
    try {
      const res = await fetch(url, { method: "GET", mode: "cors", cache: "no-store", signal: ctrl.signal });
      if (!res.ok) throw new Error("http");
      const data = await res.json();
      const row = data && Array.isArray(data.Results) ? data.Results[0] : null;
      if (!row) return { ok: false, error: "Couldn't decode that VIN. You can fill in the fields yourself." };
      const fields = {
        year: prettyVinVal(row.ModelYear),
        make: prettyVinVal(row.Make),
        model: prettyVinVal(row.Model),
        bodyType: prettyVinVal(row.BodyClass),
      };
      const hasData = VIN_FILL_FIELDS.some((k) => fields[k]);
      if (!hasData) {
        return { ok: false, error: "Couldn't decode that VIN. You can fill in the fields yourself." };
      }
      return { ok: true, fields };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { ok: false, error: "The decoder timed out. Try again, or fill in the fields yourself." };
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return { ok: false, error: "You're offline, so the VIN couldn't be decoded. Try again when you're back online." };
      }
      return { ok: false, error: "Couldn't reach the VIN decoder. Try again, or fill in the fields yourself." };
    } finally {
      clearTimeout(timer);
    }
  }

  async function decodeVinFromForm(form, source) {
    if (!form || vinDecodeBusy) return;
    const input = form.querySelector('[name="vin"]');
    const btn = form.querySelector('[data-action="decode-vin"]');
    const status = form.querySelector(".vin-status");
    if (!input) return;
    const vin = normalizeVin(input.value).slice(0, 17);
    if (input.value !== vin) input.value = vin;
    if (source === "blur" && !vin) {
      setVinStatus(status, "", "");
      return;
    }
    const localErr = validateVin(vin);
    if (localErr) {
      setVinStatus(status, localErr, "error");
      return;
    }
    if (source === "blur" && lastDecodedVin === vin) return;
    vinDecodeBusy = true;
    const prevLabel = btn ? btn.textContent : "Decode";
    if (btn) { btn.disabled = true; btn.textContent = "Decoding…"; }
    input.setAttribute("aria-busy", "true");
    setVinStatus(status, "Decoding…", "pending");
    try {
      const result = await decodeVinApi(vin);
      if (!result.ok) {
        lastDecodedVin = "";
        setVinStatus(status, result.error, "error");
        return;
      }
      const filled = applyVinFields(form, result.fields);
      lastDecodedVin = vin;
      setVinStatus(status, vinFilledMessage(filled), filled.length ? "ok" : "pending");
    } catch (err) {
      lastDecodedVin = "";
      setVinStatus(status, "Couldn't decode that VIN. You can fill in the fields yourself.", "error");
    } finally {
      vinDecodeBusy = false;
      input.removeAttribute("aria-busy");
      if (btn) { btn.disabled = false; btn.textContent = prevLabel || "Decode"; }
    }
  }


  /* ---------------- storage ---------------- */
  const FILE_STORE = "files";
  const MAX_DOC_BYTES = 10000000; // 10 MB per document
  let idb = null;
  function openDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      let settled = false;
      const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
      let req;
      try { req = indexedDB.open(DB_NAME, 2); } catch (e) { return finish(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
        if (!db.objectStoreNames.contains(FILE_STORE)) db.createObjectStore(FILE_STORE);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { try { db.close(); } catch (e) { /* ignore */ } };
        if (settled) { try { db.close(); } catch (e) { /* ignore */ } return; }
        finish(db);
      };
      req.onerror = () => finish(null);
      setTimeout(() => finish(null), 8000); // blocked by an old tab: fall back to the mirror
    });
  }

  function storageUnavailableError() {
    const e = new Error("This browser is not letting Rig Log use device storage.");
    e.name = "StorageUnavailableError";
    return e;
  }
  // Runs one IndexedDB transaction. Resolves when it COMMITS, rejects on any error or abort.
  function idbTx(storeName, mode, fn) {
    return new Promise((resolve, reject) => {
      if (!idb) return reject(storageUnavailableError());
      try {
        const tx = idb.transaction(storeName, mode);
        const req = fn(tx.objectStore(storeName));
        let result;
        if (req) req.onsuccess = () => { result = req.result; };
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error || (req && req.error) || new Error("Storage write failed."));
        tx.onabort = () => reject(tx.error || (req && req.error) || new Error("Storage write was cancelled."));
      } catch (e) { reject(e); }
    });
  }
  const idbGet = (key) => idbTx(DB_STORE, "readonly", (s) => s.get(key));
  const idbSet = (key, val) => idbTx(DB_STORE, "readwrite", (s) => s.put(val, key));
  const fileGet = (id) => idbTx(FILE_STORE, "readonly", (s) => s.get(id));
  const filePut = (id, blob) => idbTx(FILE_STORE, "readwrite", (s) => s.put(blob, id));
  const fileDel = (id) => idbTx(FILE_STORE, "readwrite", (s) => s.delete(id));
  const fileClear = () => idbTx(FILE_STORE, "readwrite", (s) => s.clear());

  function isQuotaError(e) {
    return !!e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014 || /quota/i.test(String(e.message || "")));
  }

  // Persistent red notice. Stays until the user dismisses it.
  function showSaveError(err, customMsg) {
    try { console.error("Rig Log: save failed", err); } catch (e) { /* ignore */ }
    const quota = isQuotaError(err);
    const msg = customMsg ? customMsg : quota
      ? "Storage is full, so your changes were NOT saved. Free up space on your phone or export a backup, then try again."
      : "Your changes were NOT saved. Try again, free up storage on your phone, or export a backup so nothing is lost.";
    let el = document.getElementById("save-error");
    if (!el) {
      el = document.createElement("div");
      el.id = "save-error";
      el.className = "save-error";
      el.setAttribute("role", "alert");
      document.body.appendChild(el);
    }
    el.innerHTML = `<div class="save-error-msg"><strong>Not saved.</strong> ${esc(msg)}</div>
      <div class="save-error-btns">
        <button type="button" class="btn small" data-action="export-json">Export backup</button>
        <button type="button" class="btn small secondary" data-action="dismiss-save-error">Dismiss</button>
      </div>`;
    el.hidden = false;
  }

  let persistAsked = false;
  function requestPersistentStorage() {
    if (persistAsked) return;
    persistAsked = true;
    try {
      if (localStorage.getItem("riglog-persist-asked")) return;
      localStorage.setItem("riglog-persist-asked", "1");
    } catch (e) { /* ignore */ }
    try {
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
    } catch (e) { /* best effort */ }
  }

  function emptyState() {
    return {
      version: 1,
      dataVersion: Migrate ? Migrate.DATA_VERSION : 0, // see js/migrate.js
      settings: {
        darkMode: false,
        notifyEnabled: false,
        lastNotifyKey: "",
        team: [],
        license: { tier: "free", source: null, key: "", productId: "", verifiedAt: 0, lastOnlineCheck: 0, lastError: "", revoked: false,
          activatedAt: 0, saleAt: 0, subscription: null, trialEndsAt: 0, trialNoticeDismissed: false },
      },
      equipment: [],
      services: [],
      reminders: [],
      tasks: [],
      fuel: [],
    };
  }

  let state = emptyState();
  let calCursor = new Date();
  let calSelected = null;
  let analyticsRange = { from: addDays(todayStr(), -180), to: todayStr() };
  let toastTimer = null;
  let deferredInstall = null;

  function licenseInfo() {
    return Commerce.effectiveLicense(state.settings.license, Date.now(), navigator.onLine);
  }
  function currentTier() { return String((licenseInfo().tier || "free")).toLowerCase(); }

  function syncName(tier) { return CONFIG.syncName(tier); }
  function syncFeature(tier) { return CONFIG.syncFeature(tier); }

  function limits() { return License.limits(currentTier()); }
  function canAddEquipment() {
    const n = state.equipment.length;
    const cap = limits().assets;
    return n < cap;
  }
  // Which plans lift the asset cap for the plan the person is on now (Free: Solo or Pro; Solo: Pro or Fleet; Pro: Fleet).
  function morePlansLabel() {
    const t = currentTier();
    return t === "pro" ? "Fleet" : t === "solo" ? "Pro or Fleet" : "Solo or Pro";
  }
  function fleetOn() { return !!limits().team; }
  // Google Play build (TWA started with ?src=play): free-only, no purchase, upgrade or pricing UI.
  // Set by js/play-mode.js. Always false on the website.
  function playMode() { return window.RIG_PLAY === true; }
  function tierRank(t) {
    const x = String(t || "free").toLowerCase();
    if (x === "fleet") return 3;
    if (x === "pro") return 2;
    if (x === "solo") return 1;
    return 0;
  }
  // Home / More / Settings upsells: Free and Solo see Upgrade, Pro sees Fleet upsell, Fleet sees none.
  function upgradeCta(kind) {
    const t = currentTier();
    if (playMode()) {
      // Play build: no upgrade buttons. Settings and More keep a plain "License" entry so an
      // existing license holder can still enter a key (the key screen shows no purchase options).
      if (kind === "settings") return `<button class="btn small secondary" data-nav="#/upgrade" data-play-keep="1">License key</button>`;
      if (kind === "more" && t !== "fleet") return ["#/upgrade", "License", "Enter a license key", "keep"];
      return "";
    }
    if (t === "fleet") return "";
    if (kind === "home") {
      const label = t === "pro" ? "Upgrade to Fleet" : "Upgrade";
      return `<button class="btn small ghost" data-nav="#/upgrade">${label}</button>`;
    }
    if (kind === "more") {
      if (t === "pro") return ["#/upgrade", "Upgrade to Fleet", "Pro plan"];
      return ["#/upgrade", "Upgrade", limits().label + " plan"];
    }
    if (kind === "settings") {
      const label = t === "pro" ? "Upgrade to Fleet / enter key" : "Upgrade / enter key";
      return `<button class="btn small secondary" data-nav="#/upgrade">${label}</button>`;
    }
    return "";
  }
  function planChipRow() {
    const lim = limits();
    const chip = `<div class="chip">${esc(lim.label)} · ${lim.assets === Infinity ? "Unlimited" : lim.assets} asset${lim.assets === 1 ? "" : "s"}</div>`;
    return `<div class="row" style="margin-bottom:10px">${chip}${upgradeCta("home")}</div>`;
  }

  // save() resolves true only when the data really was written. On failure it shows the
  // persistent red notice and resolves false, so callers must not report success.
  let saveChain = Promise.resolve(true);
  function save() {
    const run = () => doSave();
    saveChain = saveChain.then(run, run);
    return saveChain;
  }
  let loadFailed = false; // saved data exists but could not be read: never overwrite it
  async function doSave() {
    if (loadFailed) {
      showSaveError(null, "Your saved data could not be read on this device, so nothing was changed. Close and reopen Rig Log, or free up storage on your phone, before making changes.");
      return false;
    }
    if (idb) {
      try { await idbSet(STATE_KEY, state); } catch (e) { showSaveError(e); return false; }
    }
    // Small localStorage mirror (files live in their own store, so this stays tiny).
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {
      try { localStorage.removeItem(STATE_KEY); } catch (e2) { /* ignore */ }
      if (!idb) { showSaveError(e); return false; }
    }
    try { if (window.RigSyncUI) window.RigSyncUI.changed(); } catch (e) { /* sync never blocks saving */ }
    try { if (window.RigBackupUI) window.RigBackupUI.changed(); } catch (e) { /* backup never blocks saving */ }
    return true;
  }
  function snapshotState() { return JSON.stringify(state); }
  // Save; if it fails put the in-memory data back exactly as it was before the change.
  async function commit(snap) {
    const ok = await save();
    if (!ok) {
      try { state = JSON.parse(snap); applyTheme(); } catch (e) { /* keep current */ }
    }
    return ok;
  }

  // Mileage/hours reminders used to keep the form's default due date (so they showed up on the calendar
  // and in predictions on a date nobody chose). Clear it, but only when the reminder is by mileage/hours
  // AND has its own mileage/hours target. Date reminders keep their dates.
  function cleanReminderDates(st) {
    let changed = 0;
    (st.reminders || []).forEach((r) => {
      if (!r || !r.dueDate) return;
      if ((r.type === "mileage" && r.dueMileage != null) || (r.type === "hours" && r.dueHours != null)) {
        r.dueDate = null;
        changed++;
      }
    });
    return changed;
  }

  async function load() {
    let data;
    let readFailed = false;
    try { data = await idbGet(STATE_KEY); } catch (e) { readFailed = !!idb; }
    if (!data) {
      try { data = JSON.parse(localStorage.getItem(STATE_KEY) || "null"); } catch (e) { data = null; }
    }
    if (readFailed && !data) {
      loadFailed = true;
      showSaveError(null, "Your saved data could not be read on this device, so nothing was changed. Close and reopen Rig Log, or free up storage on your phone, before making changes.");
    }
    const base = emptyState();
    let migrated = null;
    if (data && typeof data === "object" && Migrate) {
      // Bring older saved data up to the current layout (see js/migrate.js). If it fails the
      // original data is used untouched and the next launch tries again.
      migrated = Migrate.migrate(data);
      if (migrated.error) console.error("Rig Log data migration:", migrated.error);
      if (migrated.ran.length) {
        try {
          Object.keys(localStorage).filter((k) => k.indexOf("riglog-premigrate-") === 0).forEach((k) => localStorage.removeItem(k));
          localStorage.setItem("riglog-premigrate-v" + migrated.from, JSON.stringify(data));
        } catch (e) { /* the backup copy is best effort */ }
        data = migrated.data;
      }
    }
    if (data && typeof data === "object") {
      state = Object.assign(base, data);
      state.dataVersion = Migrate ? Migrate.versionOf(data) : 0;
      state.settings = Object.assign(base.settings, data.settings || {});
      state.settings.license = Object.assign(base.settings.license, (data.settings || {}).license || {});
      state.settings.team = Array.isArray(state.settings.team) ? state.settings.team.slice(0, 4) : [];
      ["equipment", "services", "reminders", "tasks", "fuel"].forEach((k) => {
        if (!Array.isArray(state[k])) state[k] = [];
      });
    } else state = base;
    cleanReminderDates(state);
    applyTheme();
    if (migrated && migrated.ran.length && !loadFailed) { try { await save(); } catch (e) { console.error(e); } }
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.settings.darkMode ? "dark" : "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.settings.darkMode ? "#121614" : "#14532d");
  }

  /* ---------------- media (files live in their own IndexedDB store) ---------------- */
  const MAX_DOC_MB = Math.round(MAX_DOC_BYTES / 1000000);
  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process that photo."))), type, quality);
      } catch (e) { reject(new Error("Could not process that photo.")); }
    });
  }
  // Returns { meta, blob } (meta has no file contents) or null if it is not an image.
  async function resizeImage(file, max = 1280, quality = 0.72) {
    if (!file || !String(file.type).startsWith("image/")) return null;
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { throw new Error("Could not read that photo."); }
    let w = bmp.width, h = bmp.height;
    if (Math.max(w, h) > max) {
      const s = max / Math.max(w, h);
      w = Math.round(w * s);
      h = Math.round(h * s);
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    const blob = await canvasToBlob(canvas, "image/jpeg", quality);
    return {
      meta: { id: uid(), name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", size: blob.size, addedAt: Date.now() },
      blob,
    };
  }
  async function readDocument(file, maxBytes = MAX_DOC_BYTES) {
    if (file.size > maxBytes) {
      throw new Error("\u201c" + file.name + "\u201d is larger than " + MAX_DOC_MB + " MB. Choose a smaller file.");
    }
    let buf;
    try { buf = await file.arrayBuffer(); } catch (e) { throw new Error("Could not read that file."); }
    const type = file.type || "application/octet-stream";
    return {
      meta: { id: uid(), name: file.name, type, size: file.size, addedAt: Date.now() },
      blob: new Blob([buf], { type }),
    };
  }
  async function readAttachments(form) {
    const out = { photos: [], documents: [] };
    const ph = form.querySelector('[name="photos"]');
    const dc = form.querySelector('[name="documents"]');
    if (ph) for (const f of ph.files) { const r = await resizeImage(f); if (r) out.photos.push(r); }
    if (dc) for (const f of dc.files) out.documents.push(await readDocument(f));
    return out;
  }

  function dataUrlToBlob(dataUrl) {
    const s = String(dataUrl);
    const comma = s.indexOf(",");
    if (!s.startsWith("data:") || comma < 0) throw new Error("Unreadable file data.");
    const head = s.slice(5, comma);
    const body = s.slice(comma + 1);
    const parts = head.split(";");
    const type = parts[0] || "application/octet-stream";
    let bytes;
    if (parts.slice(1).some((x) => x.toLowerCase() === "base64")) {
      const bin = atob(body);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(body));
    }
    return new Blob([bytes], { type });
  }
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("Could not read a stored file."));
      r.readAsDataURL(blob);
    });
  }

  function ownerFiles(owner) {
    return ((owner && owner.photos) || []).concat((owner && owner.documents) || []);
  }
  function fileIdsOf(owners) {
    const ids = [];
    owners.forEach((o) => ownerFiles(o).forEach((m) => { if (m && m.id) ids.push(m.id); }));
    return ids;
  }
  function allFileIds() { return fileIdsOf(state.equipment.concat(state.services)); }

  const urlCache = new Map();
  function forgetFileUrl(id) {
    const u = urlCache.get(id);
    if (u) { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } urlCache.delete(id); }
  }
  function findFileMeta(id) {
    const all = state.equipment.concat(state.services);
    for (const o of all) for (const m of ownerFiles(o)) if (m && m.id === id) return m;
    return null;
  }
  // Loads one file's contents on demand (store first; old inline copies as a fallback).
  async function getFileBlob(id) {
    let blob;
    try { blob = await fileGet(id); } catch (e) { blob = undefined; }
    if (blob) return blob;
    const meta = findFileMeta(id);
    if (meta && meta.dataUrl) { try { return dataUrlToBlob(meta.dataUrl); } catch (e) { return null; } }
    return null;
  }
  async function fileUrl(id) {
    if (urlCache.has(id)) return urlCache.get(id);
    const blob = await getFileBlob(id);
    if (!blob) return "";
    const url = URL.createObjectURL(blob);
    urlCache.set(id, url);
    return url;
  }
  async function deleteFiles(ids) {
    for (const id of ids) {
      forgetFileUrl(id);
      try { await fileDel(id); } catch (e) { /* leftover blob is harmless */ }
    }
  }
  // Writes staged files into the store. If any write fails, removes the ones already written.
  async function storeStaged(staged) {
    const written = [];
    try {
      for (const item of staged.photos.concat(staged.documents)) {
        await filePut(item.meta.id, item.blob);
        written.push(item.meta.id);
      }
    } catch (err) {
      await deleteFiles(written);
      showSaveError(err);
      return null;
    }
    return written;
  }

  // Moves old inline base64 files into the store. Safe to run repeatedly; strips an inline
  // copy only after its blob was written and read back successfully.
  async function migrateInlineFiles() {
    if (!idb) return { moved: 0, failed: 0 };
    const done = [];
    let failed = 0;
    for (const owner of state.equipment.concat(state.services)) {
      for (const meta of ownerFiles(owner)) {
        if (!meta || !meta.dataUrl) continue;
        try {
          if (!meta.id) meta.id = uid();
          const blob = dataUrlToBlob(meta.dataUrl);
          await filePut(meta.id, blob);
          const back = await fileGet(meta.id);
          if (!back || back.size !== blob.size) throw new Error("verify failed");
          done.push({ meta, blob });
        } catch (e) { failed++; }
      }
    }
    if (done.length) {
      done.forEach(({ meta, blob }) => {
        meta.size = blob.size;
        if (!meta.type) meta.type = blob.type;
        delete meta.dataUrl;
      });
      await save(); // if this fails the saved copy still has the inline data; next start retries
    }
    return { moved: done.length, failed };
  }

  function hydrateMedia() {
    document.querySelectorAll("img[data-file-id]:not([src])").forEach((img) => {
      fileUrl(img.getAttribute("data-file-id")).then((u) => {
        if (!img.isConnected) return;
        if (u) img.src = u; else img.classList.add("missing");
      }).catch(() => img.classList.add("missing"));
    });
  }
  async function downloadFile(id, name) {
    const blob = await getFileBlob(id);
    if (!blob) { toast("That file could not be found on this device.", 5000); return; }
    Export.download(name || "file", blob);
  }
  async function openFile(id) {
    const w = window.open("", "_blank"); // open synchronously so phones don't block it
    const url = await fileUrl(id);
    if (!url) {
      if (w) w.close();
      toast("That file could not be found on this device.", 5000);
      return;
    }
    if (w) { try { w.location.href = url; return; } catch (e) { /* fall through */ } }
    const meta = findFileMeta(id);
    await downloadFile(id, meta && meta.name);
  }

  /* ---------------- derived ---------------- */
  function reminderStatus(rem) {
    const eq = findEq(rem.equipmentId);
    const today = todayStr();
    let overdue = false, soon = false;
    const parts = [];
    if (rem.completed) return { status: "done", overdue: false, soon: false, label: "Done", parts };
    if (rem.dueDate) {
      const days = daysBetween(today, rem.dueDate);
      parts.push(prettyDate(rem.dueDate));
      if (days != null && days < 0) overdue = true;
      else if (days != null && days <= DUE_SOON_DAYS) soon = true;
    }
    if (rem.dueMileage != null && eq && eq.mileage != null) {
      const left = rem.dueMileage - Number(eq.mileage);
      parts.push("at " + fmtNum(rem.dueMileage) + " mi");
      if (left <= 0) overdue = true;
      else if (left <= DUE_SOON_MILES || (rem.intervalMiles && left <= rem.intervalMiles * 0.1)) soon = true;
    }
    if (rem.dueHours != null && eq && eq.hours != null) {
      const left = rem.dueHours - Number(eq.hours);
      parts.push("at " + fmtNum(rem.dueHours, 1) + " hr");
      if (left <= 0) overdue = true;
      else if (left <= DUE_SOON_HOURS || (rem.intervalHours && left <= rem.intervalHours * 0.1)) soon = true;
    }
    const status = overdue ? "overdue" : soon ? "soon" : "ok";
    const label = overdue ? "Overdue" : soon ? "Due soon" : "Upcoming";
    return { status, overdue, soon, label, parts, text: parts.join(" · ") };
  }

  function activeReminders() { return state.reminders.filter((r) => !r.completed); }

  function costOn(date, pred) {
    let t = 0;
    state.services.forEach((s) => { if (pred(s.date)) t += Number(s.cost) || 0; });
    state.fuel.forEach((f) => { if (pred(f.date)) t += Number(f.cost) || 0; });
    return t;
  }
  function inMonth(key) { return (d) => monthKey(d) === key; }
  function inRange(from, to) { return (d) => d >= from && d <= to; }

  function monthSpend(key) { return costOn(null, inMonth(key)); }

  function last6MonthKeys() {
    const keys = [];
    const d = new Date();
    d.setDate(1);
    for (let i = 5; i >= 0; i--) {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
      keys.push(monthKey(todayStr(x)));
    }
    return keys;
  }

  function fuelLast30() {
    const from = addDays(todayStr(), -30);
    let dollars = 0, gallons = 0;
    state.fuel.forEach((f) => {
      if (f.date >= from && f.date <= todayStr()) {
        dollars += Number(f.cost) || 0;
        gallons += Number(f.gallons) || 0;
      }
    });
    return { dollars, gallons };
  }

  function isFullFill(f) {
    return !f || f.fillType !== "partial";
  }
  function fillTypeLabel(f) {
    return isFullFill(f) ? "Full" : "Partial";
  }
  function readFillType(raw) {
    return String(raw || "full").toLowerCase() === "partial" ? "partial" : "full";
  }
  function fillsForEq(eqId) {
    return state.fuel.filter((f) => f.equipmentId === eqId)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
  }
  // Full fill: miles since the previous Full, divided by gallons of every fill since then (partials included).
  // Partial fill: no MPG. Existing records with no fillType count as Full.
  function mpgFor(fill) {
    if (!fill || !isFullFill(fill)) return null;
    const fills = fillsForEq(fill.equipmentId);
    const idx = fills.findIndex((f) => f.id === fill.id);
    if (idx <= 0) return null;
    let prev = null, prevIdx = -1;
    for (let i = idx - 1; i >= 0; i--) {
      if (isFullFill(fills[i])) { prev = fills[i]; prevIdx = i; break; }
    }
    if (!prev || prev.odometer == null || fill.odometer == null) return null;
    const miles = (Number(fill.odometer) || 0) - (Number(prev.odometer) || 0);
    let gals = 0;
    for (let i = prevIdx + 1; i <= idx; i++) gals += Number(fills[i].gallons) || 0;
    if (miles <= 0 || gals <= 0) return null;
    return miles / gals;
  }
  function mpgText(fill) {
    if (!isFullFill(fill)) return "n/a";
    const mpg = mpgFor(fill);
    return mpg ? mpg.toFixed(1) + " mpg" : "";
  }

  function readingsFor(eqId) {
    const eq = findEq(eqId);
    const pts = [];
    state.services.filter((s) => s.equipmentId === eqId).forEach((s) => {
      if (s.mileage != null || s.hours != null) pts.push({ date: s.date, mileage: numOrNull(s.mileage), hours: numOrNull(s.hours) });
    });
    state.fuel.filter((f) => f.equipmentId === eqId).forEach((f) => {
      if (f.odometer != null) pts.push({ date: f.date, mileage: numOrNull(f.odometer), hours: null });
    });
    if (eq) pts.push({ date: todayStr(), mileage: numOrNull(eq.mileage), hours: numOrNull(eq.hours) });
    pts.sort((a, b) => String(a.date).localeCompare(b.date));
    return pts;
  }

  function usageRate(eqId) {
    const pts = readingsFor(eqId);
    function rate(field) {
      const list = pts.filter((p) => p[field] != null);
      if (list.length < 2) return null;
      const first = list[0], last = list[list.length - 1];
      const days = daysBetween(first.date, last.date);
      if (!days || days <= 0) return null;
      const delta = last[field] - first[field];
      if (delta < 0) return null;
      return delta / days;
    }
    return { milesPerDay: rate("mileage"), hoursPerDay: rate("hours") };
  }

  function estimateReminderDate(rem) {
    const eq = findEq(rem.equipmentId);
    const rate = usageRate(rem.equipmentId);
    const guesses = [];
    if (rem.dueDate) guesses.push({ date: rem.dueDate, how: "scheduled" });
    if (rem.dueMileage != null && eq && eq.mileage != null && rate.milesPerDay) {
      const left = rem.dueMileage - eq.mileage;
      const days = Math.max(0, Math.ceil(left / rate.milesPerDay));
      guesses.push({ date: addDays(todayStr(), days), how: "mileage" });
    }
    if (rem.dueHours != null && eq && eq.hours != null && rate.hoursPerDay) {
      const left = rem.dueHours - eq.hours;
      const days = Math.max(0, Math.ceil(left / rate.hoursPerDay));
      guesses.push({ date: addDays(todayStr(), days), how: "hours" });
    }
    if (!guesses.length) return null;
    guesses.sort((a, b) => a.date.localeCompare(b.date));
    return guesses[0];
  }

  function typicalCost(equipmentId, title) {
    const list = state.services.filter((s) => s.equipmentId === equipmentId && (title ? s.title === title : true) && Number(s.cost) > 0);
    if (!list.length) {
      const all = state.services.filter((s) => s.equipmentId === equipmentId && Number(s.cost) > 0);
      if (!all.length) return null;
      return all.reduce((a, s) => a + Number(s.cost), 0) / all.length;
    }
    return list.reduce((a, s) => a + Number(s.cost), 0) / list.length;
  }

  function workQueue() {
    const items = [];
    activeReminders().forEach((r) => {
      const st = reminderStatus(r);
      if (st.overdue || st.soon) {
        items.push({
          kind: "reminder", id: r.id, priority: st.overdue ? 0 : 2,
          status: st.status, title: r.title, sub: eqName(r.equipmentId) + " · " + (st.text || st.label),
          detail: st.text || st.label, equipmentId: r.equipmentId,
          href: "#/reminders/" + r.id,
        });
      }
    });
    state.tasks.filter((t) => t.status !== "done").forEach((t) => {
      let overdue = false, soon = false;
      if (t.dueDate) {
        const days = daysBetween(todayStr(), t.dueDate);
        if (days != null && days < 0) overdue = true;
        else if (days != null && days <= DUE_SOON_DAYS) soon = true;
      }
      const pri = t.priority === "high" ? 1 : t.priority === "medium" ? 3 : 4;
      const rank = overdue ? 0 : (t.priority === "high" ? 1 : (soon ? 2 : pri + 2));
      if (overdue || soon || t.priority === "high" || t.status !== "done") {
        items.push({
          kind: "task", id: t.id, priority: rank,
          status: overdue ? "overdue" : soon ? "soon" : "ok",
          title: t.title,
          sub: [t.priority, t.dueDate ? prettyDate(t.dueDate) : "", t.equipmentId ? eqName(t.equipmentId) : ""].filter(Boolean).join(" · "),
          detail: [t.priority, t.dueDate ? prettyDate(t.dueDate) : ""].filter(Boolean).join(" · "), equipmentId: t.equipmentId || "",
          href: "#/tasks/" + t.id,
        });
      }
    });
    items.sort((a, b) => a.priority - b.priority || a.title.localeCompare(b.title));
    return items;
  }

  function calendarEvents(from, to) {
    const ev = [];
    activeReminders().forEach((r) => {
      const est = estimateReminderDate(r) || (r.dueDate ? { date: r.dueDate } : null);
      const d = r.dueDate || (est && est.date);
      if (d && (!from || d >= from) && (!to || d <= to)) {
        const st = reminderStatus(r);
        ev.push({ id: r.id, date: d, title: r.title + " — " + eqName(r.equipmentId), label: r.title, kind: "reminder", status: st.status, description: st.text, href: "#/reminders/" + r.id, equipmentId: r.equipmentId });
      }
    });
    state.tasks.filter((t) => t.dueDate && t.status !== "done").forEach((t) => {
      if ((!from || t.dueDate >= from) && (!to || t.dueDate <= to)) {
        ev.push({ id: t.id, date: t.dueDate, title: t.title, label: t.title, kind: "task", status: "ok", description: "Task", href: "#/tasks/" + t.id, equipmentId: t.equipmentId || "" });
      }
    });
    state.services.forEach((s) => {
      if ((!from || s.date >= from) && (!to || s.date <= to)) {
        ev.push({ id: s.id, date: s.date, title: s.title + " — " + eqName(s.equipmentId), label: s.title, kind: "service", status: "ok", description: money(s.cost), href: "#/services/" + s.id, equipmentId: s.equipmentId });
      }
    });
    ev.sort((a, b) => a.date.localeCompare(b.date));
    return ev;
  }

  /* ---------------- router / chrome ---------------- */
  function parseRoute() {
    let raw = (location.hash || "#").replace(/^#/, "");
    if (raw.startsWith("/")) raw = raw.slice(1);
    const qi = raw.indexOf("?");
    const path = qi >= 0 ? raw.slice(0, qi) : raw;
    const qs = qi >= 0 ? raw.slice(qi + 1) : "";
    const parts = path.split("/").filter(Boolean);
    const query = {};
    new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
    return { parts, query, name: parts[0] || "home", param: parts[1] || "", extra: parts[2] || "" };
  }
  function go(hash) {
    const h = hash.startsWith("#") ? hash : "#/" + String(hash).replace(/^\//, "");
    if (location.hash === h) render();
    else location.hash = h;
  }
  let toastInfo = null; // { msg, action, until } so a toast survives the re-render that usually follows it
  let toastAction = null;
  function paintToast() {
    const el = document.getElementById("toast");
    if (!el) return;
    if (!toastInfo || Date.now() >= toastInfo.until) { el.classList.remove("show", "has-action"); return; }
    el.textContent = "";
    const span = document.createElement("span");
    span.textContent = toastInfo.msg;
    el.appendChild(span);
    if (toastInfo.action) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "toast-btn";
      b.setAttribute("data-action", "toast-action");
      b.textContent = toastInfo.action.label;
      el.appendChild(b);
    }
    el.classList.toggle("has-action", !!toastInfo.action);
    el.classList.add("show");
  }
  function toast(msg, ms, action) {
    const dur = ms || (action ? 8000 : 2400);
    toastInfo = { msg, action: action || null, until: Date.now() + dur };
    toastAction = action || null;
    paintToast();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastInfo = null; toastAction = null; paintToast(); }, dur);
  }

  const TITLES = {
    home: "Rig Log", equipment: "Equipment", "equipment-new": "Add equipment", "equipment-edit": "Edit equipment",
    "equipment-detail": "Equipment", services: "Services", "service-new": "Log service", "service-detail": "Service",
    reminders: "Reminders", "reminder-new": "Add reminder", "reminder-edit": "Reminder",
    tasks: "Tasks", "task-new": "Add task", "task-edit": "Task",
    fuel: "Fuel", "fuel-new": "Log fill-up", "fuel-edit": "Fill-up",
    queue: "Work queue", calendar: "Calendar", predictions: "Predictions", analytics: "Analytics",
    checklist: "Checklist", reports: "Reports", team: "Team", upgrade: "Upgrade", settings: "Settings", more: "More",
    "start-fuel": "Add fill-ups", "start-reminder": "First reminder", "start-next": "You're set up",
  };

  function pageKind(rt) {
    const n = rt.name;
    if (!n || n === "home") return "home";
    if (n === "equipment" && rt.param === "new") return "equipment-new";
    if (n === "equipment" && rt.param && rt.extra === "edit") return "equipment-edit";
    if (n === "equipment" && rt.param) return "equipment-detail";
    if (n === "services" && (rt.param === "new" || rt.query.new)) return "service-new";
    if (n === "services" && rt.param) return "service-detail";
    if (n === "reminders" && rt.param === "new") return "reminder-new";
    if (n === "reminders" && rt.param) return "reminder-edit";
    if (n === "tasks" && rt.param === "new") return "task-new";
    if (n === "tasks" && rt.param) return "task-edit";
    if (n === "fuel" && rt.param === "new") return "fuel-new";
    if (n === "fuel" && rt.param) return "fuel-edit";
    if (n === "start") return rt.param === "fuel" ? "start-fuel" : rt.param === "reminder" ? "start-reminder" : "start-next";
    return n;
  }

  function isTab(kind) { return ["home", "equipment", "checklist", "queue", "calendar", "more"].includes(kind); }

  function headerTitle(kind, rt) {
    if (kind === "equipment-detail") return eqName(rt.param) || "Equipment";
    if (kind === "upgrade" && (currentTier() === "fleet" || playMode())) return "License";
    return TITLES[kind] || "Rig Log";
  }

  /* ---------------- render helpers ---------------- */
  function barChart(values, labels) {
    const w = 320, h = 132, padL = 4, padR = 4, padT = 10, padB = 22;
    const max = Math.max(1, ...values);
    const bw = (w - padL - padR) / Math.max(1, values.length);
    const ink = "currentColor";
    const bars = values.map((v, i) => {
      const bh = Math.max(v ? 3 : 0, (h - padT - padB) * (v / max));
      const x = padL + i * bw + 5;
      const y = h - padB - bh;
      const lab = esc(labels[i] || "");
      return `<rect x="${x}" y="${y}" width="${Math.max(4, bw - 10)}" height="${bh}" rx="3" fill="#1b7a4e"/>
        <text x="${x + (bw - 10) / 2}" y="${h - 6}" text-anchor="middle" font-size="9" fill="${ink}">${lab}</text>`;
    }).join("");
    return `<div class="chart"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Cost trend">${bars}</svg></div>`;
  }

  function hbars(rows) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return rows.map((r) => {
      const inner = `<div class="lab" title="${esc(r.label)}">${esc(r.label)}</div>
      <div class="track"><div class="fill" style="width:${Math.round((r.value / max) * 100)}%"></div></div>
      <div class="amt">${esc(r.disp != null ? r.disp : money(r.value))}</div>`;
      return r.href
        ? `<a class="hbar x-row" href="${esc(r.href)}" aria-label="${esc(r.label + ": " + (r.disp != null ? r.disp : money(r.value)) + ". " + (r.hint || "Open"))}">${inner}</a>`
        : `<div class="hbar">${inner}</div>`;
    }).join("") || '<p class="muted small">No costs in this range.</p>';
  }

  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1) + " MB";
    if (n >= 1000) return Math.round(n / 1000) + " KB";
    return n + " B";
  }
  // owner: { kind: "eq" | "svc", id, editable } — editable adds a Remove button per file.
  function mediaList(photos, docs, owner) {
    const rm = (m, label) => (owner && owner.editable)
      ? `<button type="button" class="media-rm" data-action="remove-media" data-owner-kind="${esc(owner.kind)}" data-owner-id="${esc(owner.id)}" data-file-id="${esc(m.id)}" aria-label="Remove ${esc(label)}">\u2715</button>` : "";
    let html = '<div class="media-row">';
    (photos || []).forEach((p) => {
      const src = p.dataUrl ? ` src="${p.dataUrl}"` : "";
      html += `<span class="media-item"><button type="button" class="photo-btn" data-action="open-media" data-file-id="${esc(p.id)}" aria-label="Open photo ${esc(p.name)}"><img class="photo-thumb" alt="${esc(p.name)}" data-file-id="${esc(p.id)}"${src}></button>${rm(p, "photo " + p.name)}</span>`;
    });
    html += "</div>";
    (docs || []).forEach((d) => {
      html += `<div class="media-item doc"><button type="button" class="doc-chip" data-action="download-file" data-file-id="${esc(d.id)}" data-name="${esc(d.name)}" aria-label="Download ${esc(d.name)}">${esc(d.name)}${d.size ? ` <span class="muted">${esc(fmtBytes(d.size))}</span>` : ""}</button>
        <button type="button" class="doc-open" data-action="open-file" data-file-id="${esc(d.id)}" aria-label="Open ${esc(d.name)}">Open</button>${rm(d, d.name)}</div>`;
    });
    if (!(photos && photos.length) && !(docs && docs.length)) html += '<p class="muted small">No photos or documents yet.</p>';
    return html;
  }

  /* ---------------- cross-links (real anchors, never nested) ---------------- */
  const hrefEq = (id) => "#/equipment/" + id;
  const validYmd = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : "");
  function xlink(href, text, label) {
    return `<a class="x-link" href="${esc(href)}" aria-label="${esc(label || text)}">${esc(text)}</a>`;
  }
  function eqLink(id) {
    const e = findEq(id);
    return e ? xlink(hrefEq(e.id), e.name, "Open equipment " + e.name) : "";
  }
  const CHEV = '<span class="chev" aria-hidden="true">\u203A</span>';
  function xmain(href, text, label) {
    return `<a class="x-main" href="${esc(href)}" aria-label="${esc(label || text)}">${esc(text)}</a>`;
  }
  function linkBar(links) {
    const l = links.filter(Boolean);
    return l.length ? `<div class="x-linkbar"><span class="muted small">Related:</span> ${l.join(" ")}</div>` : "";
  }
  function lastServiceFor(eqId, title) {
    const list = state.services.filter((s) => s.equipmentId === eqId).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    return list.find((s) => title && s.title === title) || list[0] || null;
  }
  function lastServiceLink(eqId, title) {
    const s = lastServiceFor(eqId, title);
    return s ? xlink("#/services/" + s.id, "Last service", "Open last service: " + s.title + ", " + prettyDate(s.date)) : "";
  }
  function reminderForService(s) {
    if (s.reminderId && findReminder(s.reminderId)) return findReminder(s.reminderId);
    return state.reminders.find((r) => r.equipmentId === s.equipmentId && r.title === s.title) || null;
  }
  function findFuel(id) { return state.fuel.find((f) => f.id === id); }

  function eqOptions(selected) {
    return state.equipment.map((e) => `<option value="${e.id}" ${e.id === selected ? "selected" : ""}>${esc(e.name)}</option>`).join("");
  }
  function teamOptions(selected) {
    const team = state.settings.team || [];
    return '<option value="">Unassigned</option>' + team.map((m) => `<option value="${m.id}" ${m.id === selected ? "selected" : ""}>${esc(m.name)}</option>`).join("");
  }
  function catOptions(selected) {
    const sel = selected || "RV";
    return CATS.map((c) => `<option ${c === sel ? "selected" : ""}>${c}</option>`).join("");
  }

  function emptyBlock(title, text, action, label) {
    return `<div class="card empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      ${action ? `<div class="btn-row" style="margin-top:12px"><button class="btn" data-nav="${action}">${esc(label || "Add")}</button></div>` : ""}</div>`;
  }

  function badge(st) {
    const cls = st === "overdue" ? "overdue" : st === "soon" ? "soon" : "ok";
    const lab = st === "overdue" ? "Overdue" : st === "soon" ? "Due soon" : st === "done" ? "Done" : "Upcoming";
    return `<span class="badge ${cls}">${lab}</span>`;
  }

  /* ---------------- day-one onboarding ---------------- */
  // Progress is kept in localStorage on this device only (never synced, exported, or shared),
  // so the guide never repeats. Settings → "Restart setup guide" clears it.
  const OB_KEY = "riglog-onboarding";
  const FUEL_CATS = ["RV", "Car", "Truck"]; // assets that get "add your last few fill-ups"
  const DAY_MS = 86400000;
  function obGet() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(OB_KEY) || "null"); } catch (e) { o = null; }
    o = (o && typeof o === "object") ? o : {};
    if (!Array.isArray(o.skipFuel)) o.skipFuel = [];
    return o;
  }
  function obSet(patch) {
    const o = Object.assign(obGet(), patch || {});
    try { localStorage.setItem(OB_KEY, JSON.stringify(o)); } catch (e) { /* private mode: the guide may show again */ }
    return o;
  }
  function obReset() { try { localStorage.removeItem(OB_KEY); } catch (e) { /* ignore */ } }
  function obSkipFuel(eqId) {
    const ob = obGet();
    if (eqId && !ob.skipFuel.includes(eqId)) ob.skipFuel.push(eqId);
    obSet({ skipFuel: ob.skipFuel });
  }
  function takesFuel(e) { return !!e && FUEL_CATS.includes(e.category); }
  function fillCount(eqId) { return state.fuel.filter((f) => f.equipmentId === eqId).length; }
  function needsFills(e, ob) { return takesFuel(e) && !fillCount(e.id) && !(ob || obGet()).skipFuel.includes(e.id); }
  // Only the steps this log is still missing. Existing users with data see just those, never the full guide.
  function obMissing() {
    const ob = obGet();
    return {
      fuelEq: state.equipment.find((e) => needsFills(e, ob)) || null,
      reminder: state.equipment.length > 0 && !state.reminders.length && !ob.skipReminder,
      asset: state.equipment.length === 1 && !ob.skipAsset,
    };
  }
  function startHref(step, q) {
    const parts = [];
    Object.keys(q || {}).forEach((k) => { if (q[k] != null && q[k] !== "") parts.push(k + "=" + encodeURIComponent(q[k])); });
    return "#/start/" + step + (parts.length ? "?" + parts.join("&") : "");
  }
  function trialWords() {
    const pro = (CONFIG.tiers && CONFIG.tiers.pro) || {};
    const trial = trialPhrase(pro.trialDays);
    const refund = refundPhrase(CONFIG.refundDays);
    return { trial, refund };
  }

  // Home: a small "Finish setting up" list with only the missing steps. Never blocks the app.
  function setupCard() {
    if (!state.equipment.length) return "";
    const ob = obGet();
    if (ob.hideChecklist) return "";
    const m = obMissing();
    const rows = [];
    if (m.fuelEq) rows.push([startHref("fuel", { eq: m.fuelEq.id }), "Add your last few fill-ups", "So " + m.fuelEq.name + " has an MPG right away"]);
    if (m.reminder) rows.push([startHref("reminder"), "Set your first reminder", "Oil change or generator service, by date, miles, or hours"]);
    if (!rows.length) return "";
    let html = `<div class="card setup-card" data-setup-card="1"><div class="row"><h2 style="margin:0">Finish setting up</h2>
      <button class="btn small ghost" data-action="ob-hide-checklist" aria-label="Hide the setup list">Hide</button></div>`;
    rows.forEach((r) => {
      html += `<div class="x-item"><div class="grow">${xmain(r[0], r[1], r[1])}<div class="meta">${esc(r[2])}</div></div>${CHEV}</div>`;
    });
    return html + "</div>";
  }

  // Friendly nudge toward a second asset. Free (1 asset) goes to the existing Upgrade screen; paid plans just add it.
  const NUDGE_PICKS = [
    { category: "Car", name: "Toad", sub: "The car you tow" },
    { category: "Generator", name: "Generator", sub: "Hours and oil changes" },
    { category: "Other", name: "House batteries", sub: "Water levels and age" },
  ];
  function assetNudgeCard(where) {
    const first = state.equipment[0];
    const lim = limits();
    const atCap = !canAddEquipment();
    const tw = trialWords();
    const hide = where === "home" ? `<button class="btn small ghost" data-action="ob-skip-asset" aria-label="Hide this suggestion">Not now</button>` : "";
    const picks = NUDGE_PICKS.map((p) => `<button type="button" class="nudge-pick" data-action="ob-add-asset" data-category="${esc(p.category)}" data-name="${esc(p.name)}" aria-label="Add ${esc(p.name)}">
        <span class="nudge-name">${esc(p.name)}</span><span class="nudge-sub">${esc(p.sub)}</span></button>`).join("");
    const capNote = atCap && playMode()
      ? `<p class="help nudge-note">${esc(lim.label)} covers ${plural(lim.assets, "asset")}.</p>`
      : atCap
      ? `<p class="help nudge-note">${esc(lim.label)} covers ${plural(lim.assets, "asset")}. ${esc(morePlansLabel())} adds more${tw.trial ? ", with a " + esc(tw.trial) + " free trial" : ""}${tw.refund ? " and a " + esc(tw.refund) + " money-back guarantee" : ""}.</p>`
      : "";
    return `<div class="card nudge-card" data-nudge="${esc(where)}">
      <div class="row"><h2 style="margin:0">Add a second asset</h2>${hide}</div>
      <p class="small nudge-lede">Most rigs travel with company. Keep the toad, the generator, or the house batteries next to ${esc(first ? first.name : "your rig")} so every service and cost is in one place.</p>
      <div class="nudge-picks">${picks}</div>
      ${capNote}
    </div>`;
  }

  // Equipment page: offer the batch screen for any rig that still has no fill-ups.
  function fillsPromptCard(e) {
    if (!needsFills(e)) return "";
    return `<div class="card setup-card" data-fills-prompt="${esc(e.id)}">
      <h2>No fill-ups yet</h2>
      <p class="small">Add your last few fill-ups so MPG isn't blank.</p>
      <div class="btn-row">
        <button class="btn small" data-nav="${esc(startHref("fuel", { eq: e.id }))}">Add your last few fill-ups</button>
        <button class="btn small secondary" data-action="ob-skip-fuel" data-id="${esc(e.id)}">Not now</button>
      </div></div>`;
  }

  function fillRowHtml(i) {
    return `<fieldset class="fill-row" data-fill-row aria-label="Fill-up ${i + 1}">
      <div class="fill-row-grid">
        <label class="field">Date<input type="date" name="date" max="${todayStr()}"></label>
        <label class="field">Odometer<input type="text" inputmode="numeric" name="odometer" autocomplete="off" placeholder="Miles"></label>
        <label class="field">Gallons<input type="text" inputmode="decimal" name="gallons" autocomplete="off" placeholder="0.0"></label>
        <label class="field">Total $<input type="text" inputmode="decimal" name="cost" autocomplete="off" placeholder="Optional"></label>
      </div>
      <label class="fill-partial"><input type="checkbox" name="partial"> Partial fill (tank not topped off)</label>
    </fieldset>`;
  }

  function viewStartFuel(rt) {
    const q = rt.query || {};
    const flow = q.flow === "1";
    if (!state.equipment.length) return emptyBlock("Add your rig first", "Fill-ups are tied to a rig.", "#/equipment/new", "Add equipment");
    const fuelEqs = state.equipment.filter(takesFuel);
    const pool = fuelEqs.length ? fuelEqs : state.equipment;
    const e = findEq(q.eq) || pool.find((x) => !fillCount(x.id)) || pool[0];
    const skipTo = flow ? startHref("reminder", { flow: 1 }) : "";
    const picker = pool.length > 1
      ? `<label class="field fill-picker">Rig<select name="obEq" data-flow="${flow ? "1" : ""}">${pool.map((x) => `<option value="${esc(x.id)}" ${x.id === e.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`
      : "";
    const have = fillCount(e.id);
    return `${flow ? `<p class="ob-step muted small">Step 1 of 3</p>` : ""}
      <p class="lede">Add your last few fill-ups so <strong>${esc(e.name)}</strong> has an MPG right away. Receipts or memory are fine. Leave any row blank.</p>
      ${have ? `<div class="banner info">${esc(e.name)} already has ${plural(have, "fill-up")}. These are added to them.</div>` : ""}
      ${picker}
      <form data-form="fuel-batch" data-eq="${esc(e.id)}" data-flow="${flow ? "1" : ""}" class="fill-batch">
        <div class="fill-rows">${[0, 1, 2].map(fillRowHtml).join("")}</div>
        <button type="button" class="btn small secondary" data-action="ob-fill-row">Add another row</button>
        <p class="help">MPG needs two full fills with odometer readings. Tick Partial when you didn't top off; those gallons count toward the next full fill.</p>
        <p class="form-error" id="batch-error" role="alert" hidden></p>
        <div class="btn-row">
          <button class="btn" type="submit">Save fill-ups</button>
          <button class="btn secondary" type="button" data-action="ob-skip-fuel" data-id="${esc(e.id)}" data-next="${esc(skipTo)}">Skip for now</button>
        </div>
      </form>`;
  }

  const REM_PRESETS = [
    { id: "oil", label: "Oil change" },
    { id: "gen", label: "Generator service" },
    { id: "roof", label: "Roof and seal check" },
  ];
  function reminderPreset(id) {
    const today = todayStr();
    if (id === "gen") {
      const g = state.equipment.find((x) => x.category === "Generator") || state.equipment.find((x) => x.hours != null) || state.equipment[0];
      const h = g && g.hours != null ? Number(g.hours) : null;
      return { title: "Generator service", type: "hours", equipmentId: g && g.id, dueHours: h != null ? Math.round((h + 100) * 10) / 10 : null, intervalHours: 100 };
    }
    if (id === "roof") {
      const r = state.equipment.find((x) => x.category === "RV") || state.equipment[0];
      return { title: "Roof and seal check", type: "date", equipmentId: r && r.id, dueDate: addDays(today, 90), intervalDays: 90 };
    }
    const v = state.equipment.find((x) => takesFuel(x)) || state.equipment[0];
    const mi = v && v.mileage != null ? Number(v.mileage) : null;
    return { title: "Oil change", type: "mileage", equipmentId: v && v.id, dueMileage: mi != null ? Math.round(mi + 5000) : null, intervalMiles: 5000 };
  }

  function viewStartReminder(rt) {
    const q = rt.query || {};
    const flow = q.flow === "1";
    if (!state.equipment.length) return emptyBlock("Add your rig first", "Reminders are tied to a rig.", "#/equipment/new", "Add equipment");
    const onlyGen = state.equipment.every((x) => x.category === "Generator");
    const presetId = REM_PRESETS.some((p) => p.id === q.preset) ? q.preset : (onlyGen ? "gen" : "oil");
    const chips = REM_PRESETS.map((p) => `<button type="button" class="chip preset-chip${p.id === presetId ? " on" : ""}" aria-pressed="${p.id === presetId}" data-nav="${esc(startHref("reminder", { preset: p.id, flow: flow ? 1 : "" }))}">${esc(p.label)}</button>`).join("");
    const next = flow ? "#/start/next" : "#/reminders";
    return `${flow ? `<p class="ob-step muted small">Step 2 of 3</p>` : ""}
      <p class="lede">Set your first reminder. Pick one to start from, then change anything. Remind by date, miles, or hours.</p>
      <div class="preset-row" role="group" aria-label="Reminder ideas">${chips}</div>
      ${viewReminderForm(reminderPreset(presetId), { next, skip: flow ? "#/start/next" : "#/" })}`;
  }

  function viewStartNext() {
    obSet({ finished: true });
    const e = state.equipment[0];
    if (!e) return emptyBlock("Add your rig first", "Start with the rig you drive or tow.", "#/equipment/new", "Add equipment");
    const fills = fillCount(e.id);
    const sm = fills ? fuelSummary(e.id) : null;
    const rem = activeReminders()[0];
    const line = (done, text) => `<li class="${done ? "done" : ""}"><span class="tick" aria-hidden="true">${done ? "\u2713" : "\u2013"}</span>${esc(text)}</li>`;
    let html = `<p class="ob-step muted small">Step 3 of 3</p>
      <div class="card welcome">
        <h2>Your rig so far</h2>
        <ul class="ob-list">
          ${line(true, e.name + " added")}
          ${line(fills > 0, fills ? plural(fills, "fill-up") + (sm && sm.mpg ? ", " + sm.mpg.toFixed(1) + " mpg so far" : "") : "No fill-ups yet")}
          ${line(!!rem, rem ? "Reminder: " + rem.title : "No reminder yet")}
        </ul>
        <div class="btn-row">
          <button class="btn" data-nav="${esc(hrefEq(e.id))}">Go to ${esc(e.name)}</button>
          <button class="btn secondary" data-nav="#/">Home</button>
        </div>
      </div>`;
    if (state.equipment.length === 1) html += assetNudgeCard("start");
    return html;
  }

  async function addFuelBatchFromForm(form) {
    const eqId = form.dataset.eq;
    const e = findEq(eqId);
    const flow = form.dataset.flow === "1";
    const errEl = document.getElementById("batch-error");
    const fail = (msg) => { if (errEl) { errEl.textContent = msg; errEl.hidden = false; errEl.scrollIntoView && errEl.scrollIntoView({ block: "nearest" }); } else toast(msg, 5000); };
    if (!e) { fail("Pick a rig first."); return; }
    const today = todayStr();
    const rows = [];
    let err = "";
    [...form.querySelectorAll("[data-fill-row]")].forEach((row, i) => {
      if (err) return;
      const v = (n) => String((row.querySelector('[name="' + n + '"]') || {}).value || "").trim();
      const date = v("date"), odoRaw = v("odometer"), galRaw = v("gallons"), costRaw = v("cost");
      const partialEl = row.querySelector('[name="partial"]');
      if (!date && !odoRaw && !galRaw && !costRaw) return; // blank rows are fine
      const n = i + 1;
      if (!validYmd(date)) { err = "Fill-up " + n + ": pick a date."; return; }
      if (date > today) { err = "Fill-up " + n + ": the date is in the future."; return; }
      const gallons = numOrNull(galRaw);
      if (gallons == null || gallons <= 0) { err = "Fill-up " + n + ": enter the gallons."; return; }
      const odometer = numOrNull(odoRaw);
      if (odoRaw && (odometer == null || odometer < 0)) { err = "Fill-up " + n + ": enter a valid odometer reading."; return; }
      const cost = numOrNull(costRaw);
      if (costRaw && (cost == null || cost < 0)) { err = "Fill-up " + n + ": enter a valid total, or leave it blank."; return; }
      rows.push({ n, date, gallons, odometer, cost, partial: !!(partialEl && partialEl.checked) });
    });
    if (err) { fail(err); return; }
    if (!rows.length) { fail("Fill in at least one row, or tap Skip for now."); return; }
    rows.sort((a, b) => a.date.localeCompare(b.date) || ((a.odometer == null ? 0 : a.odometer) - (b.odometer == null ? 0 : b.odometer)));
    let prev = null;
    for (const r of rows) {
      if (r.odometer == null) continue;
      if (prev && r.odometer < prev.odometer) { fail("Fill-up " + r.n + " has fewer miles than an earlier date. Check the dates and odometer."); return; }
      prev = r;
    }
    const next = flow ? startHref("reminder", { flow: 1 }) : fuelHref({ equipmentId: eqId });
    if (findFuel(form.dataset.token + "-0")) { go(next); return; } // a repeat tap already saved these
    const snap = snapshotState();
    const base = Date.now();
    rows.forEach((r, i) => {
      state.fuel.push({
        id: form.dataset.token + "-" + i, createdAt: base + i, equipmentId: eqId, date: r.date,
        gallons: r.gallons, cost: r.cost || 0, odometer: r.odometer, notes: "", fillType: r.partial ? "partial" : "full",
      });
    });
    const odos = rows.map((r) => r.odometer).filter((x) => x != null);
    if (odos.length) {
      const top = Math.max(...odos);
      if (e.mileage == null || top > Number(e.mileage)) e.mileage = top;
    }
    if (!(await commit(snap))) return;
    const sm = fuelSummary(eqId);
    toast("Added " + plural(rows.length, "fill-up") + "." + (sm.mpg ? " " + sm.mpg.toFixed(1) + " mpg so far." : " One more full fill with miles shows MPG."), 4000);
    go(next);
  }

  // Trial-end reminder (in-app only). Gumroad's license check tells us the purchase date and whether it is a
  // membership, but not the trial end, so the end is the sale date (or, failing that, the local unlock date)
  // plus the plan's trialDays. If Gumroad ever sends free_trial_ends_at, that exact time wins.
  function tsOf(s) { const n = Date.parse(s || ""); return Number.isFinite(n) ? n : 0; }
  function trialFieldsFrom(purchase) {
    if (!purchase || typeof purchase !== "object") return {};
    return {
      saleAt: tsOf(purchase.sale_timestamp) || tsOf(purchase.created_at),
      subscription: !!purchase.subscription_id,
      trialEndsAt: tsOf(purchase.free_trial_ends_at),
    };
  }
  function licenseFromResult(result, code) {
    const prev = state.settings.license || {};
    const now = Date.now();
    const key = result.key || code;
    const same = !!(prev.key && prev.key === key && prev.tier === result.tier);
    const tf = trialFieldsFrom(result.purchase);
    return {
      tier: result.tier,
      source: result.source,
      key,
      productId: result.productId || "",
      verifiedAt: now,
      lastOnlineCheck: now,
      lastError: "",
      revoked: false,
      activatedAt: same && prev.activatedAt ? prev.activatedAt : now,
      saleAt: tf.saleAt || (same ? prev.saleAt || 0 : 0),
      subscription: result.purchase ? tf.subscription : null,
      trialEndsAt: tf.trialEndsAt || 0,
      trialNoticeDismissed: !!(same && prev.trialNoticeDismissed),
    };
  }
  function trialNotice(now) {
    now = now || Date.now();
    const lic = state.settings.license || {};
    const info = licenseInfo();
    const tier = String(info.tier || "free").toLowerCase();
    if (tier !== "solo" && tier !== "pro" && tier !== "fleet") return null; // every plan with a free trial gets the reminder
    if (lic.source !== "gumroad" || lic.revoked || lic.trialNoticeDismissed) return null;
    if (info.status !== "active" && info.status !== "grace") return null;
    const days = Number(((CONFIG.tiers || {})[tier] || {}).trialDays) || 0;
    if (!days) return null;
    let end = Number(lic.trialEndsAt) || 0;
    if (!end) {
      if (lic.subscription === false) return null; // Gumroad says this is not a membership, so no trial
      const start = Number(lic.saleAt) || Number(lic.activatedAt) || 0;
      if (!start) return null; // unlocked before this was tracked and not re-checked yet: don't guess
      end = start + days * DAY_MS;
    }
    const showFrom = end - Math.min(2, days) * DAY_MS; // days 5 and 6 of a 7-day trial
    if (now < showFrom || now >= end) return null;
    return { daysLeft: Math.max(1, Math.ceil((end - now) / DAY_MS)), endsAt: end, tier };
  }
  function trialBanner() {
    const t = trialNotice();
    if (!t || playMode()) return "";
    const refund = refundPhrase(CONFIG.refundDays);
    const plan = License.limits(t.tier).label;
    // Cancelling a Gumroad membership ends the plan in Rig Log right away (the next license check sees the cancellation).
    const msg = "Your Rig Log " + plan + " trial renews in " + plural(t.daysLeft, "day") + ". Keep it, or cancel in Gumroad before then. Cancelling ends " + plan + " access right away. You're still covered by our " + (refund || "30-day") + " money-back guarantee.";
    return `<div class="banner info trial-banner" role="status" data-trial-banner="1"><span class="grow">${esc(msg)}</span>
      <button class="btn small ghost" data-action="dismiss-trial" aria-label="Dismiss the trial reminder">Got it</button></div>`;
  }

  /* view functions are assigned below after helpers */


  function viewHome() {
    const lim = limits();
    const info = licenseInfo();
    const tm = thisMonthKey();
    const lm = lastMonthKey();
    const thisSpend = monthSpend(tm);
    const lastSpend = monthSpend(lm);
    let deltaHtml = '<span class="muted">No spend last month</span>';
    if (lastSpend > 0) {
      const pct = ((thisSpend - lastSpend) / lastSpend) * 100;
      const cls = pct > 0 ? "up" : "down";
      const arrow = pct > 0 ? "▲" : "▼";
      deltaHtml = `<span class="delta ${cls}">${arrow} ${Math.abs(pct).toFixed(0)}% vs last month</span>`;
    }
    const cats = {};
    CATS.forEach((c) => { cats[c] = 0; });
    state.equipment.forEach((e) => { cats[e.category] = (cats[e.category] || 0) + 1; });
    const chips = CATS.filter((c) => cats[c]).map((c) => `<span class="chip">${esc(c)} <span class="n">${cats[c]}</span></span>`).join("")
      || '<span class="muted small">No equipment yet</span>';
    const rems = activeReminders().map((r) => ({ r, st: reminderStatus(r) }));
    const overdueN = rems.filter((x) => x.st.overdue).length;
    const soonN = rems.filter((x) => x.st.soon).length;
    const openTasks = state.tasks.filter((t) => t.status !== "done").length;
    const keys = last6MonthKeys();
    const trend = keys.map((k) => monthSpend(k));
    const byEq = state.equipment.map((e) => {
      const value = state.services.filter((s) => s.equipmentId === e.id).reduce((a, s) => a + (Number(s.cost) || 0), 0)
        + state.fuel.filter((f) => f.equipmentId === e.id).reduce((a, f) => a + (Number(f.cost) || 0), 0);
      return { label: e.name, value, href: hrefEq(e.id), hint: "Open equipment" };
    }).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
    const recent = [...state.services].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
    const fuel = fuelLast30();
    const attention = workQueue().slice(0, 6);
    let licBanner = "";
    if (info.status === "grace") {
      licBanner = `<div class="banner">You are offline. Your ${esc(lim.label)} plan stays active during a short grace period. We will re-check the license when you are back online.</div>`;
    } else if (info.status === "expired") {
      licBanner = `<div class="banner danger">License could not be re-checked in time. Limits are back to Free until you go online or activate a key again. ${playMode() ? "" : `<button class="btn small ghost" data-nav="#/upgrade">Upgrade</button>`}</div>`;
    } else if (info.status === "revoked") {
      licBanner = `<div class="banner danger">This license is no longer active.${playMode() ? "" : ` <button class="btn small ghost" data-nav="#/upgrade">See plans</button>`}</div>`;
    }

    const statGrid = `<div class="stat-grid">
      <a class="stat stat-link" href="#/analytics" aria-label="This month: ${esc(money(thisSpend))}. Open analytics"><div class="lbl">This month</div><div class="val">${money(thisSpend)}</div><div class="sub">${deltaHtml}</div></a>
      <a class="stat stat-link ${overdueN ? "alert" : soonN ? "warn" : ""}" href="#/reminders" aria-label="Reminders: ${overdueN} overdue, ${soonN} due soon. Open reminders"><div class="lbl">Reminders</div><div class="val">${overdueN + soonN}</div><div class="sub">${overdueN} overdue · ${soonN} due soon</div></a>
      <a class="stat stat-link" href="#/tasks" aria-label="Open tasks: ${openTasks}. Open tasks"><div class="lbl">Open tasks</div><div class="val">${openTasks}</div><div class="sub">On the work queue</div></a>
      <a class="stat stat-link" href="#/equipment" aria-label="Equipment: ${state.equipment.length}. Open equipment"><div class="lbl">Equipment</div><div class="val">${state.equipment.length}</div><div class="sub">${lim.assets === Infinity ? "Unlimited plan" : `of ${lim.assets} on ${lim.label}`}</div></a>
    </div>`;
    let body = licBanner + trialBanner() + (window.RigBackupUI ? window.RigBackupUI.homeNotice() : "") + installCard("banner");
    if (!state.equipment.length) {
      // First visit: a clean welcome instead of empty charts and zeros.
      body += `<div class="card welcome">
        <h2>Welcome to Rig Log</h2>
        <p class="muted">Keep service, fuel, reminders and tasks for your RV, toad, generator or anything else in one place. Everything stays on this phone unless you turn on Phone Sync or Team sync.</p>
        <div class="btn-row">
          <button class="btn" data-nav="#/equipment/new">Add equipment</button>
          <button class="btn secondary" data-action="load-sample">Load sample data</button>
        </div></div>`;
      body += planChipRow();
      body += statGrid;
      return body;
    }
    body += planChipRow();
    body += setupCard();
    if (obMissing().asset) body += assetNudgeCard("home");
    body += `<div class="cat-row">${chips}</div>`;
    body += statGrid;
    // Needs attention: every row opens its item. No buttons inside the rows.
    body += `<div class="card"><div class="row"><h2 style="margin:0">Needs attention</h2><button class="btn small" data-nav="#/services/new">Log service</button></div>`;
    if (!attention.length) body += '<p class="muted small" style="margin-top:8px">You are caught up.</p>';
    attention.forEach((it) => {
      body += `<div class="q-item x-card ${it.status}" style="margin-top:8px">
        <div class="grow">${xmain(it.href, it.title, "Open " + it.kind + " " + it.title)}
        <div class="meta">${[it.equipmentId ? eqLink(it.equipmentId) : "", esc(it.detail || "")].filter(Boolean).join(" · ")}</div></div>${CHEV}
      </div>`;
    });
    body += `</div>`;
    // Events: one tappable row into the calendar.
    const soonEvents = calendarEvents(todayStr(), addDays(todayStr(), 14));
    body += `<div class="card"><div class="x-item"><div class="grow">${xmain("#/calendar", "Show events", "Open the calendar and events")}
      <div class="meta">${soonEvents.length ? plural(soonEvents.length, "event") + " in the next 14 days" : "Nothing scheduled in the next 14 days"}</div></div>${CHEV}</div></div>`;
    if (trend.some((v) => v > 0)) body += `<div class="card"><h2>6-month cost trend</h2>${barChart(trend, keys.map(monthLabel))}</div>`;
    if (byEq.length) body += `<div class="card"><h2>Cost by equipment</h2>${hbars(byEq)}</div>`;
    if (recent.length) {
      body += `<div class="card"><h2>Recent services</h2>`;
      recent.forEach((s) => {
        body += `<div class="x-item">
          <div class="grow">${xmain("#/services/" + s.id, s.title, "Open service " + s.title + ", " + prettyDate(s.date))}
          <div class="meta">${eqLink(s.equipmentId) || esc(eqName(s.equipmentId))} · ${prettyDate(s.date)}</div></div>
          <div class="strong num">${money(s.cost)}</div>${CHEV}</div>`;
      });
      body += `</div>`;
    }
    if (state.fuel.length) {
      body += `<div class="card"><h2>Fuel last 30 days</h2>
        <div class="x-item"><div class="grow">${xmain("#/fuel", money(fuel.dollars), "Open fuel log. " + money(fuel.dollars) + ", " + fmtGal(fuel.gallons) + " gallons in the last 30 days")}
        <div class="meta">${fmtGal(fuel.gallons)} gallons</div></div>${CHEV}</div></div>`;
    }
    return body;
  }

  function viewEquipmentList() {
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">Your vehicles and gear.</p>
      <button class="btn small" data-action="add-equipment">Add</button></div>`;
    if (!state.equipment.length) {
      html += emptyBlock("No equipment yet", "Add your first rig. Free plans include 1 asset.", "#/equipment/new", "Add equipment");
      return html;
    }
    state.equipment.forEach((e) => {
      const p0 = e.photos && e.photos[0];
      const sub = [e.year, e.make, e.model].filter(Boolean).join(" ");
      const meters = [e.mileage != null ? fmtNum(e.mileage) + " mi" : "", e.hours != null ? fmtNum(e.hours, 1) + " hr" : ""].filter(Boolean).join(" · ");
      html += `<button class="eq-card" data-nav="#/equipment/${e.id}">
        ${p0 ? `<img class="thumb" alt="" data-file-id="${esc(p0.id)}"${p0.dataUrl ? ` src="${p0.dataUrl}"` : ""}>` : `<div class="avatar">${esc(initials(e.name))}</div>`}
        <div class="grow"><div class="name">${esc(e.name)}</div>
        <div class="meta">${esc(e.category)}${sub ? " · " + esc(sub) : ""}</div>
        <div class="meta">${esc(meters)}</div></div></button>`;
    });
    return html;
  }

  function viewEquipmentForm(edit) {
    const e = edit || { category: "RV" };
    const isEdit = !!(edit && edit.id);
    return `<form data-form="equipment" data-id="${esc(e.id || "")}">
      <label class="field">Name<input name="name" required maxlength="80" value="${esc(e.name || "")}" placeholder="Home Rig"></label>
      <label class="field">Category<select name="category">${catOptions(e.category)}</select></label>
      <label class="field">VIN
        <span class="help">17 characters. Decode to fill year, make, model, and body type.</span>
        <span class="vin-row">
          <input name="vin" maxlength="24" autocomplete="off" spellcheck="false" autocapitalize="characters" value="${esc(e.vin || "")}" placeholder="1FTFW1ET5DFC10312" aria-describedby="vin-status">
          <button type="button" class="btn secondary" data-action="decode-vin">Decode</button>
        </span>
        <span class="vin-status" id="vin-status" aria-live="polite"></span>
      </label>
      <div class="form-grid">
        <label class="field">Year<input name="year" inputmode="numeric" value="${esc(e.year || "")}" placeholder="2016"${vinAutofillAttr(e, "year")}></label>
        <label class="field">Make<input name="make" value="${esc(e.make || "")}" placeholder="Winnebago"${vinAutofillAttr(e, "make")}></label>
      </div>
      <div class="form-grid">
        <label class="field">Model<input name="model" value="${esc(e.model || "")}" placeholder="View"${vinAutofillAttr(e, "model")}></label>
        <label class="field">Body type<input name="bodyType" value="${esc(e.bodyType || "")}" placeholder="Pickup, Class A, …"${vinAutofillAttr(e, "bodyType")}></label>
      </div>
      <div class="form-grid">
        <label class="field">Current mileage<input name="mileage" type="number" step="1" min="0" value="${e.mileage != null ? esc(e.mileage) : ""}"></label>
        <label class="field">Current hours<input name="hours" type="number" step="0.1" min="0" value="${e.hours != null ? esc(e.hours) : ""}"></label>
      </div>
      <label class="field">Notes<textarea name="notes" placeholder="Insurance, VIN last 4, quirks…">${esc(e.notes || "")}</textarea></label>
      <label class="field">Photos<span class="help">Resized and stored on this device.</span>
        <input type="file" name="photos" accept="image/*" multiple></label>
      ${isEdit ? mediaList(e.photos, [], { kind: "eq", id: e.id, editable: true }) : ""}
      <label class="field">Documents<span class="help">Manuals or receipts, up to 10 MB each.</span>
        <input type="file" name="documents" multiple></label>
      ${isEdit ? mediaList([], e.documents, { kind: "eq", id: e.id, editable: true }) : ""}
      <div class="btn-row">
        <button class="btn" type="submit">Save</button>
        ${isEdit ? '<button class="btn danger secondary" type="button" data-action="delete-equipment" data-id="' + e.id + '">Delete</button>' : ""}
      </div>
    </form>`;
  }

  function viewEquipmentDetail(id) {
    const e = findEq(id);
    if (!e) return emptyBlock("Not found", "That equipment is not in this log.", "#/equipment", "Back");
    const sub = [e.year, e.make, e.model].filter(Boolean).join(" ");
    const svcs = state.services.filter((s) => s.equipmentId === e.id).sort((a, b) => b.date.localeCompare(a.date));
    const rems = activeReminders().filter((r) => r.equipmentId === e.id);
    let html = `<div class="card">
      <div class="row"><div>
        <div class="badge">${esc(e.category)}</div>
        <h3 style="margin-top:6px">${esc(e.name)}</h3>
        <p class="muted small">${esc([sub, e.bodyType].filter(Boolean).join(" · ") || "No year / make / model")}</p>
        ${e.vin ? `<p class="muted small">VIN ${esc(e.vin)}</p>` : ""}
        <p>${e.mileage != null ? fmtNum(e.mileage) + " miles" : "No mileage"} · ${e.hours != null ? fmtNum(e.hours, 1) + " hours" : "No hours"}</p>
      </div></div>
      ${e.notes ? `<p class="small" style="margin-top:8px">${esc(e.notes)}</p>` : ""}
      <div class="btn-row">
        <button class="btn small" data-nav="#/services/new?equipmentId=${e.id}">Log service</button>
        <button class="btn small secondary" data-nav="#/equipment/${e.id}/edit">Edit</button>
      </div>
      ${linkBar([xlink("#/fuel?equipmentId=" + e.id, "Fuel log", "Open fuel log for " + e.name), xlink("#/predictions", "Predictions", "Open predictions"), xlink("#/analytics", "Analytics", "Open analytics")])}
    </div>`;
    html += fillsPromptCard(e);
    html += `<div class="card"><h2>Photos & documents</h2>${mediaList(e.photos, e.documents, { kind: "eq", id: e.id, editable: false })}</div>`;
    if (fleetOn()) {
      const payload = equipmentQrText(e);
      html += `<div class="card"><h2>QR code</h2><div class="qr-wrap" data-qr="${esc(payload)}"><canvas id="qr-${e.id}"></canvas>
        ${equipmentQrLabel(e)}
        <button class="btn small secondary" data-action="download-qr" data-id="${e.id}">Download PNG</button></div></div>`;
    } else {
      html += `<div class="card locked"><h2>QR code</h2><p class="locked-note">QR codes are a Fleet feature.${playMode() ? "" : ` <button class="btn small" data-nav="#/upgrade">Upgrade to Fleet</button>`}</p></div>`;
    }
    html += `<div class="card"><h2>Reminders</h2>`;
    if (!rems.length) html += '<p class="muted small">None active.</p>';
    rems.forEach((r) => {
      const st = reminderStatus(r);
      html += `<button class="list-item" data-nav="#/reminders/${r.id}"><div class="grow"><div class="name">${esc(r.title)}</div><div class="meta">${esc(st.text)}</div></div>${badge(st.status)}</button>`;
    });
    html += `</div><div class="card"><h2>Services</h2>`;
    if (!svcs.length) html += '<p class="muted small">No services yet.</p>';
    svcs.slice(0, 12).forEach((s) => {
      html += `<button class="list-item" data-nav="#/services/${s.id}"><div class="grow"><div class="name">${esc(s.title)}</div><div class="meta">${prettyDate(s.date)}</div></div><div class="strong">${money(s.cost)}</div></button>`;
    });
    html += "</div>";
    return html;
  }

  // The code holds just the link, so any phone camera reads it as a link and offers to open it.
  function equipmentQrText(e) {
    let base = (typeof RIG_CONFIG !== "undefined" && typeof RIG_CONFIG.publicAppUrl === "function")
      ? RIG_CONFIG.publicAppUrl()
      : ((location.origin && location.origin !== "null") ? location.origin + location.pathname : "rig-log.html");
    base = String(base).replace(/#.*$/, "");
    if (/^https?:\/\//i.test(base) && !base.endsWith("/")) base += "/";
    return base + "#/equipment/" + e.id;
  }

  // Readable label shown under the code: wraps instead of running off the card.
  function equipmentQrLabel(e) {
    const desc = [e.year, e.make, e.model, e.bodyType].filter(Boolean).join(" ");
    return `<div class="qr-label"><div class="qr-name">${esc(e.name)}</div>
      ${desc ? `<div class="muted small">${esc(desc)}</div>` : ""}
      ${e.vin ? `<div class="muted small">VIN ${esc(e.vin)}</div>` : ""}
      <div class="muted small qr-url">${esc(equipmentQrText(e))}</div></div>`;
  }

  function viewServices() {
    const list = [...state.services].sort((a, b) => b.date.localeCompare(a.date));
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">Work you have logged.</p>
      <button class="btn small" data-nav="#/services/new">Log service</button></div>`;
    if (!list.length) return html + emptyBlock("No services yet", "Log an oil change, inspection, or repair.", "#/services/new", "Log service");
    html += '<div class="card">';
    list.forEach((s) => {
      html += `<div class="x-item"><div class="grow">${xmain("#/services/" + s.id, s.title, "Open service " + s.title + ", " + prettyDate(s.date))}
        <div class="meta">${eqLink(s.equipmentId) || esc(eqName(s.equipmentId))} · ${prettyDate(s.date)}</div></div><div class="strong">${money(s.cost)}</div></div>`;
    });
    html += "</div>";
    return html;
  }

  function viewServiceForm(prefill) {
    if (!state.equipment.length) return emptyBlock("Add equipment first", "You need a rig before you can log a service.", "#/equipment/new", "Add equipment");
    const s = prefill || { date: todayStr() };
    const presets = ["Oil change", "Filter change", "Tire rotation", "Brake service", "Inspection", "Generator service", "Roof seal / inspect", "Winterize", "Battery service", "Other"];
    const presetOpts = presets.map((p) => `<option ${p === s.title ? "selected" : ""}>${p}</option>`).join("");
    return `<form data-form="service" data-id="${esc(s.id || "")}">
      <input type="hidden" name="reminderId" value="${esc(s.reminderId || "")}">
      <label class="field">Equipment<select name="equipmentId" required>${eqOptions(s.equipmentId)}</select></label>
      <label class="field">Title
        <input name="title" list="svc-presets" required value="${esc(s.title || "")}" placeholder="Oil change">
        <datalist id="svc-presets">${presetOpts}</datalist>
      </label>
      <label class="field">Date<input type="date" name="date" required value="${esc(s.date || todayStr())}"></label>
      <label class="field">Cost ($)<input type="number" name="cost" min="0" step="0.01" value="${s.cost != null ? esc(s.cost) : ""}"></label>
      <div class="form-grid">
        <label class="field">Mileage<input type="number" name="mileage" min="0" step="1" value="${s.mileage != null ? esc(s.mileage) : ""}"></label>
        <label class="field">Hours<input type="number" name="hours" min="0" step="0.1" value="${s.hours != null ? esc(s.hours) : ""}"></label>
      </div>
      ${fleetOn() ? `<label class="field">Assigned to<select name="assignedTo">${teamOptions(s.assignedTo)}</select></label>` : '<input type="hidden" name="assignedTo" value="">'}
      <label class="field">Notes<textarea name="notes">${esc(s.notes || "")}</textarea></label>
      <label class="field">Photos<input type="file" name="photos" accept="image/*" multiple></label>
      <label class="field">Documents<span class="help">Manuals or receipts, up to 10 MB each.</span><input type="file" name="documents" multiple></label>
      <button class="btn block" type="submit">Save service</button>
    </form>`;
  }

  function viewServiceDetail(id) {
    const s = findService(id);
    if (!s) return emptyBlock("Not found", "That service is not in this log.", "#/services", "Back");
    const who = memberName(s.assignedTo);
    const rem = reminderForService(s);
    return `<div class="card">
      <h3>${esc(s.title)}</h3>
      <p class="muted">${eqLink(s.equipmentId) || esc(eqName(s.equipmentId))} · ${prettyDate(s.date)}</p>
      ${linkBar([eqLink(s.equipmentId), rem ? xlink("#/reminders/" + rem.id, "Reminder", "Open reminder " + rem.title) : "", xlink("#/services", "All services", "Open all services")])}
      <p class="strong" style="margin:8px 0">${money(s.cost)}</p>
      <p class="small">${s.mileage != null ? fmtNum(s.mileage) + " mi" : ""} ${s.hours != null ? fmtNum(s.hours, 1) + " hr" : ""}</p>
      ${who ? `<p class="small">Assigned to ${esc(who)}</p>` : ""}
      ${s.notes ? `<p>${esc(s.notes)}</p>` : ""}
      <div style="margin-top:10px">${mediaList(s.photos, s.documents, { kind: "svc", id: s.id, editable: true })}</div>
      <div class="btn-row">
        <button class="btn danger secondary" data-action="delete-service" data-id="${s.id}">Delete</button>
      </div>
    </div>`;
  }

  function viewReminders() {
    const list = activeReminders();
    const overdue = list.filter((r) => reminderStatus(r).overdue);
    const soon = list.filter((r) => reminderStatus(r).soon && !reminderStatus(r).overdue);
    const rest = list.filter((r) => !reminderStatus(r).overdue && !reminderStatus(r).soon);
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">By date, mileage, or hours.</p>
      <button class="btn small" data-nav="#/reminders/new">Add</button></div>`;
    function section(title, arr, cls) {
      if (!arr.length) return "";
      let s = `<div class="card"><h2>${title}</h2>`;
      arr.forEach((r) => {
        const st = reminderStatus(r);
        s += `<div class="q-item x-card ${cls || st.status}">
          <div class="grow">${xmain("#/reminders/" + r.id, r.title, "Open reminder " + r.title)}<div class="meta">${eqLink(r.equipmentId) || esc(eqName(r.equipmentId))} · ${esc(st.text)}</div></div>
          <button class="btn small secondary" data-nav="#/reminders/${r.id}">Edit</button>
          <button class="btn small" data-action="complete-reminder" data-id="${r.id}">Done</button>
        </div>`;
      });
      return s + "</div>";
    }
    if (!list.length && !completedItems().length) html += emptyBlock("No reminders", "Track oil changes, inspections, and service intervals.", "#/reminders/new", "Add reminder");
    else if (!list.length) html += `<div class="card"><p class="muted">Nothing is waiting on you.</p></div>`;
    if (list.length) html += section("Overdue", overdue, "overdue") + section("Due soon", soon, "soon") + section("Upcoming", rest, "");
    const done = completedItems();
    if (done.length) {
      html += `<details class="card completed" id="completed-section"><summary><span class="strong">Completed</span> <span class="muted small">(${done.length})</span></summary>`;
      done.forEach((c) => {
        html += `<div class="q-item x-card done">
          <div class="grow">${xmain("#/reminders/" + c.reminderId, c.title, "Open reminder " + c.title)}<div class="meta">${eqLink(c.equipmentId) || esc(eqName(c.equipmentId))} · Done ${c.date ? esc(prettyDate(c.date)) : ""}</div></div>
        </div>`;
      });
      html += "</details>";
    }
    return html;
  }

  function viewReminderForm(edit, opts) {
    opts = opts || {};
    if (!state.equipment.length) return emptyBlock("Add equipment first", "Reminders are tied to a rig.", "#/equipment/new", "Add equipment");
    const r = edit || { type: "date", dueDate: addDays(todayStr(), 30) };
    const rtype = ["date", "mileage", "hours"].includes(r.type) ? r.type : "date";
    const bar = r.id ? linkBar([eqLink(r.equipmentId), lastServiceLink(r.equipmentId, r.title), xlink("#/predictions", "Predictions", "Open predictions")]) : "";
    return bar + `<form data-form="reminder" data-id="${esc(r.id || "")}"${opts.next ? ` data-next="${esc(opts.next)}"` : ""}>
      <label class="field">Title<input name="title" required value="${esc(r.title || "")}" placeholder="Oil change"></label>
      <label class="field">Equipment<select name="equipmentId" required>${eqOptions(r.equipmentId)}</select></label>
      <label class="field">Remind by
        <select name="type">
          <option value="date" ${r.type === "date" ? "selected" : ""}>Date</option>
          <option value="mileage" ${r.type === "mileage" ? "selected" : ""}>Mileage</option>
          <option value="hours" ${r.type === "hours" ? "selected" : ""}>Hours</option>
        </select>
      </label>
      <div data-rtype="date" ${rtype === "date" ? "" : "hidden"}>
        <label class="field">Due date<input type="date" name="dueDate" value="${rtype === "date" ? esc(r.dueDate || "") : ""}"></label>
        <label class="field">Repeat every (days), optional<input type="number" name="intervalDays" min="0" inputmode="numeric" value="${r.intervalDays != null ? esc(r.intervalDays) : ""}"></label>
      </div>
      <div data-rtype="mileage" ${rtype === "mileage" ? "" : "hidden"}>
        <label class="field">Due at mileage<input type="number" name="dueMileage" min="0" inputmode="numeric" value="${r.dueMileage != null ? esc(r.dueMileage) : ""}"></label>
        <label class="field">Repeat every (miles), optional<input type="number" name="intervalMiles" min="0" inputmode="numeric" value="${r.intervalMiles != null ? esc(r.intervalMiles) : ""}"></label>
      </div>
      <div data-rtype="hours" ${rtype === "hours" ? "" : "hidden"}>
        <label class="field">Due at hours<input type="number" name="dueHours" min="0" step="0.1" inputmode="decimal" value="${r.dueHours != null ? esc(r.dueHours) : ""}"></label>
        <label class="field">Repeat every (hours), optional<input type="number" name="intervalHours" min="0" step="0.1" inputmode="decimal" value="${r.intervalHours != null ? esc(r.intervalHours) : ""}"></label>
      </div>
      <p class="help">A repeat interval sets the next due point when you mark this done.</p>
      <label class="field">Notes<textarea name="notes">${esc(r.notes || "")}</textarea></label>
      <div class="btn-row">
        <button class="btn" type="submit">Save</button>
        ${r.id ? `${r.completed ? "" : `<button class="btn secondary" type="button" data-action="complete-reminder" data-id="${r.id}">Mark done</button>`}
                  <button class="btn danger secondary" type="button" data-action="delete-reminder" data-id="${r.id}">Delete</button>` : ""}
        ${!r.id && opts.skip ? `<button class="btn secondary" type="button" data-action="ob-skip-reminder" data-next="${esc(opts.skip)}">Skip for now</button>` : ""}
      </div>
    </form>`;
  }

  function viewTasks() {
    const cols = [
      { id: "todo", title: "To do" },
      { id: "progress", title: "In progress" },
      { id: "done", title: "Done" },
    ];
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">A simple board.</p>
      <button class="btn small" data-nav="#/tasks/new">Add task</button></div><div class="board">`;
    cols.forEach((c) => {
      const items = state.tasks.filter((t) => t.status === c.id);
      html += `<div class="col"><h3>${c.title} (${items.length})</h3>`;
      if (!items.length) html += '<p class="muted small">None</p>';
      items.forEach((t) => {
        html += `<div class="task x-card">
          ${xmain("#/tasks/" + t.id, t.title, "Open task " + t.title)}
          <div class="meta muted small">${esc(t.priority)}${t.dueDate ? " · " + prettyDate(t.dueDate) : ""}${t.equipmentId && eqLink(t.equipmentId) ? " · " + eqLink(t.equipmentId) : ""}</div>
        </div>`;
      });
      html += "</div>";
    });
    return html + "</div>";
  }

  function viewTaskForm(edit) {
    const t = edit || { status: "todo", priority: "medium", dueDate: "" };
    const bar = t.id && t.equipmentId ? linkBar([eqLink(t.equipmentId), lastServiceLink(t.equipmentId, "")]) : "";
    return bar + `<form data-form="task" data-id="${esc(t.id || "")}"${t.id ? ' data-autosave="1"' : ""}>
      <label class="field">Title<input name="title" required value="${esc(t.title || "")}"></label>
      <div class="form-grid">
        <label class="field">Status<select name="status">
          <option value="todo" ${t.status === "todo" ? "selected" : ""}>To do</option>
          <option value="progress" ${t.status === "progress" ? "selected" : ""}>In progress</option>
          <option value="done" ${t.status === "done" ? "selected" : ""}>Done</option>
        </select></label>
        <label class="field">Priority<select name="priority">
          <option value="high" ${t.priority === "high" ? "selected" : ""}>High</option>
          <option value="medium" ${t.priority === "medium" || !t.priority ? "selected" : ""}>Medium</option>
          <option value="low" ${t.priority === "low" ? "selected" : ""}>Low</option>
        </select></label>
      </div>
      <label class="field">Due date<input type="date" name="dueDate" value="${esc(t.dueDate || "")}"></label>
      <label class="field">Equipment<select name="equipmentId"><option value="">None</option>${eqOptions(t.equipmentId)}</select></label>
      ${fleetOn() ? `<label class="field">Assigned to<select name="assignedTo">${teamOptions(t.assignedTo)}</select></label>` : '<input type="hidden" name="assignedTo" value="">'}
      <label class="field">Notes<textarea name="notes">${esc(t.notes || "")}</textarea></label>
      ${t.id ? `<div class="btn-row task-actions">
        ${t.status === "done"
          ? `<button class="btn" type="button" data-action="task-reopen" data-id="${t.id}">Reopen</button>`
          : `<button class="btn" type="button" data-action="task-done" data-id="${t.id}">Mark as done</button>`}
        <button class="btn danger secondary" type="button" data-action="delete-task" data-id="${t.id}">Delete</button>
        <span class="save-note muted small" id="task-save-note" role="status" aria-live="polite"></span>
      </div>
      <p class="help">Changes save on their own.</p>` : `<div class="btn-row">
        <button class="btn" type="submit">Add task</button>
      </div>`}
    </form>`;
  }

  function fuelSummary(eqId) {
    const fills = state.fuel.filter((f) => f.equipmentId === eqId)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
    const spend = fills.reduce((a, f) => a + (Number(f.cost) || 0), 0);
    const gallons = fills.reduce((a, f) => a + (Number(f.gallons) || 0), 0);
    const fulls = fills.filter((f) => isFullFill(f) && f.odometer != null);
    let mpg = null, costPerMile = null, miles = 0;
    if (fulls.length >= 2) {
      const first = fulls[0], last = fulls[fulls.length - 1];
      miles = Number(last.odometer) - Number(first.odometer);
      if (miles > 0) {
        const firstIdx = fills.findIndex((f) => f.id === first.id);
        const lastIdx = fills.findIndex((f) => f.id === last.id);
        let gal = 0, cost = 0;
        for (let i = firstIdx + 1; i <= lastIdx; i++) {
          gal += Number(fills[i].gallons) || 0;
          cost += Number(fills[i].cost) || 0;
        }
        if (gal > 0) mpg = miles / gal;
        costPerMile = cost / miles;
      }
    }
    return { count: fills.length, spend, gallons, mpg, costPerMile, miles };
  }

  function fuelHref(q) {
    const parts = [];
    if (q.equipmentId) parts.push("equipmentId=" + encodeURIComponent(q.equipmentId));
    if (q.days) parts.push("days=" + q.days);
    return "#/fuel" + (parts.length ? "?" + parts.join("&") : "");
  }

  function viewFuel(rt) {
    const q = (rt && rt.query) || {};
    const eqId = q.equipmentId && findEq(q.equipmentId) ? q.equipmentId : "";
    const days = q.days === "30" ? 30 : 0;
    const sorted = [...state.fuel].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    const from = days ? addDays(todayStr(), -days) : "";
    const list = sorted.filter((f) => (!eqId || f.equipmentId === eqId) && (!from || (f.date >= from && f.date <= todayStr())));
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">Fill-ups and MPG.</p>
      <button class="btn small" data-nav="#/fuel/new">Log fill-up</button></div>`;
    if (eqId || days) {
      html += `<div class="banner info"><span class="grow">Showing ${eqId ? esc(eqName(eqId)) + " fill-ups" : "all fill-ups"}${days ? " from the last 30 days" : ""}.</span>
        <a class="x-link" href="#/fuel" aria-label="Show all fill-ups">Show all</a></div>`;
    }
    const f30 = fuelLast30();
    html += `<div class="stat-grid">
      <a class="stat stat-link" href="${fuelHref({ equipmentId: eqId, days: 30 })}" aria-label="Last 30 days: ${esc(money(f30.dollars))}, ${esc(fmtGal(f30.gallons))} gallons. Show those fill-ups"><div class="lbl">Last 30 days</div><div class="val">${money(f30.dollars)}</div><div class="sub">${fmtGal(f30.gallons)} gal</div></a>
      <a class="stat stat-link" href="#/fuel" aria-label="Fill-ups: ${sorted.length}. Show all fill-ups"><div class="lbl">Fill-ups</div><div class="val">${sorted.length}</div><div class="sub">${eqId || days ? "Show all" : "All rigs"}</div></a>
    </div>`;
    const rigs = state.equipment.filter((e) => (!eqId || e.id === eqId) && state.fuel.some((f) => f.equipmentId === e.id));
    rigs.forEach((e) => {
      const sm = fuelSummary(e.id);
      const listHref = fuelHref({ equipmentId: e.id, days });
      html += `<div class="card"><h2>${xlink(hrefEq(e.id), e.name, "Open equipment " + e.name)}</h2>
        <div class="stat-grid thirds" style="margin-bottom:0">
          <a class="stat stat-link" href="${esc(fuelHref({ equipmentId: e.id }))}" aria-label="${esc(e.name)} total fuel spend ${esc(money(sm.spend))}. Show its fill-ups"><div class="lbl">Spent</div><div class="val">${money(sm.spend)}</div><div class="sub">${fmtGal(sm.gallons)} gal</div></a>
          <a class="stat stat-link" href="${esc(fuelHref({ equipmentId: e.id }))}" aria-label="${esc(e.name)} average MPG ${sm.mpg ? sm.mpg.toFixed(1) : "not available"}. Show its fill-ups"><div class="lbl">MPG</div><div class="val">${sm.mpg ? sm.mpg.toFixed(1) : "\u2014"}</div><div class="sub">${sm.mpg ? fmtNum(sm.miles) + " mi tracked" : "Need 2 odometer readings"}</div></a>
          <a class="stat stat-link" href="${esc(hrefEq(e.id))}" aria-label="${esc(e.name)} cost per mile ${sm.costPerMile != null ? esc(money(sm.costPerMile)) : "not available"}. Open equipment"><div class="lbl">Cost / mi</div><div class="val">${sm.costPerMile != null ? money(sm.costPerMile) : "\u2014"}</div><div class="sub">Open rig</div></a>
        </div></div>`;
      void listHref;
    });
    if (!sorted.length) return html + emptyBlock("No fuel logs", "Track gallons, cost, and odometer to get MPG.", "#/fuel/new", "Log fill-up");
    if (!list.length) return html + '<div class="card"><p class="muted small">No fill-ups match this filter.</p></div>';
    html += '<div class="card">';
    list.forEach((f) => {
      const pgal = (Number(f.gallons) > 0) ? (Number(f.cost) / Number(f.gallons)) : null;
      const mpg = mpgText(f);
      const title = prettyDate(f.date) + " \u00b7 " + fmtGal(f.gallons) + " gal";
      html += `<div class="x-item">
        <div class="grow">${xmain("#/fuel/" + f.id, title, "Open fill-up " + title + " for " + eqName(f.equipmentId))}
        <div class="meta">${eqLink(f.equipmentId) || esc(eqName(f.equipmentId))} \u00b7 ${esc(fillTypeLabel(f))}${pgal ? " \u00b7 " + money(pgal) + "/gal" : ""}${mpg ? " \u00b7 " + mpg : ""}${f.odometer != null ? " \u00b7 " + fmtNum(f.odometer) + " mi" : ""}</div></div>
        <div class="strong">${money(f.cost)}</div>
        <button class="btn small ghost" data-action="delete-fuel" data-id="${f.id}" aria-label="Delete fill-up ${esc(title)}">\u2715</button>
      </div>`;
    });
    return html + "</div>";
  }

  function viewFuelForm(edit) {
    if (!state.equipment.length) return emptyBlock("Add equipment first", "Fill-ups are tied to a rig.", "#/equipment/new", "Add equipment");
    const f = edit || {};
    const isEdit = !!f.id;
    const defaultEq = f.equipmentId || (state.equipment[0] && state.equipment[0].id);
    const isPartial = isEdit && !isFullFill(f);
    const mpgLine = isEdit ? (mpgText(f) || "n/a") : "";
    const bar = isEdit ? linkBar([eqLink(f.equipmentId), xlink(fuelHref({ equipmentId: f.equipmentId }), "Fuel log for this rig", "Open fuel log for " + eqName(f.equipmentId))]) : "";
    return bar + `<form data-form="fuel" data-id="${esc(f.id || "")}">
      <label class="field">Equipment<select name="equipmentId" required>${eqOptions(defaultEq)}</select></label>
      <label class="field">Date<input type="date" name="date" required value="${esc(f.date || todayStr())}"></label>
      <div class="field">
        <span id="fill-type-label">Fill type</span>
        <div class="fill-type-seg" role="radiogroup" aria-labelledby="fill-type-label">
          <label><input type="radio" name="fillType" value="partial"${isPartial ? " checked" : ""}>Partial</label>
          <label><input type="radio" name="fillType" value="full"${isPartial ? "" : " checked"}>Full</label>
        </div>
      </div>
      <div class="form-grid">
        <label class="field">Gallons<input type="text" inputmode="decimal" name="gallons" min="0" step="0.01" required value="${f.gallons != null ? esc(Number(f.gallons).toFixed(2)) : ""}"></label>
        <label class="field">Cost ($)<input type="text" inputmode="decimal" name="cost" min="0" step="0.01" required value="${f.cost != null ? esc(money(f.cost)) : ""}"></label>
      </div>
      <label class="field">Odometer<input type="text" inputmode="numeric" name="odometer" min="0" value="${f.odometer != null ? esc(fmtNum(f.odometer)) : ""}"></label>
      <label class="field">Notes<textarea name="notes">${esc(f.notes || "")}</textarea></label>
      ${isEdit ? `<p class="help" id="fuel-mpg">MPG: ${esc(mpgLine)}</p>` : ""}
      <div class="btn-row">
        <button class="btn" type="submit">${isEdit ? "Save changes" : "Save fill-up"}</button>
        ${isEdit ? `<button class="btn danger secondary" type="button" data-action="delete-fuel" data-id="${esc(f.id)}">Delete</button>` : ""}
      </div>
    </form>`;
  }

  function viewQueue() {
    const items = workQueue();
    let html = `<p class="lede">Overdue items, due-soon reminders, and open tasks, ranked for you.</p>`;
    if (!items.length) return html + emptyBlock("Queue is clear", "New reminders and tasks will show up here.", "#/reminders/new", "Add reminder");
    items.forEach((it) => {
      html += `<div class="q-item x-card ${it.status}">
        ${badge(it.status)}
        <div class="grow">${xmain(it.href, it.title, "Open " + it.kind + " " + it.title)}
        <div class="meta">${[it.equipmentId ? eqLink(it.equipmentId) : "", esc(it.detail || ""), esc(it.kind)].filter(Boolean).join(" · ")}</div></div>${CHEV}
      </div>`;
    });
    return html;
  }

  function longDate(ymd) {
    const d = parseYmd(ymd);
    return d ? d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : ymd;
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  function dayItems(ymd) {
    const items = calendarEvents(ymd, ymd).map((e) => ({
      kind: e.kind, label: e.label || e.title, href: e.href, equipmentId: e.equipmentId, status: e.status, note: e.description,
    }));
    state.fuel.filter((f) => f.date === ymd).forEach((f) => {
      items.push({ kind: "fuel", label: "Fill-up \u00b7 " + fmtGal(f.gallons) + " gal \u00b7 " + fillTypeLabel(f), href: "#/fuel/" + f.id, equipmentId: f.equipmentId, status: "ok", note: money(f.cost) });
    });
    return items;
  }

  function viewCalendar() {
    const y = calCursor.getFullYear();
    const m = calCursor.getMonth();
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const daysIn = new Date(y, m + 1, 0).getDate();
    const title = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const from = todayStr(new Date(y, m, 1));
    const to = todayStr(new Date(y, m + 1, 0));
    const events = calendarEvents(addDays(from, -7), addDays(to, 7));
    const byDay = {};
    events.forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(e); });
    state.fuel.forEach((f) => { (byDay[f.date] = byDay[f.date] || []).push({ kind: "fuel", status: "ok" }); });
    const today = todayStr();
    if (calSelected && (calSelected < from || calSelected > to)) calSelected = null;
    let html = `<div class="cal-head">
      <button class="btn small secondary cal-nav" data-action="cal-prev" aria-label="Previous month">\u2039</button>
      <h3 aria-live="polite">${esc(title)}</h3>
      <button class="btn small secondary cal-nav" data-action="cal-next" aria-label="Next month">\u203a</button>
    </div>
    <div class="btn-row cal-tools" style="margin-bottom:10px">
      <button class="btn small secondary" data-action="cal-today" aria-label="Go to today">Today</button>
      <button class="btn small secondary" data-action="export-ics" aria-label="Export calendar as .ics file">Export .ics</button>
    </div>
    <div class="cal-grid">`;
    ["S","M","T","W","T","F","S"].forEach((d) => { html += `<div class="dow" aria-hidden="true">${d}</div>`; });
    const cells = startDow + daysIn;
    const total = Math.ceil(cells / 7) * 7;
    for (let i = 0; i < total; i++) {
      const day = i - startDow + 1;
      if (day < 1 || day > daysIn) { html += '<div class="cal-day out" aria-hidden="true"></div>'; continue; }
      const ymd = todayStr(new Date(y, m, day));
      const evs = byDay[ymd] || [];
      const cls = (ymd === today ? " today" : "") + (ymd === calSelected ? " selected" : "");
      const dots = evs.slice(0, 3).map((e) => `<span class="dot ${e.status === "overdue" ? "overdue" : e.status === "soon" ? "warn" : ""}"></span>`).join("");
      const label = longDate(ymd) + ": " + (evs.length ? plural(evs.length, "item") : "nothing scheduled") + (ymd === today ? " (today)" : "");
      html += `<button type="button" class="cal-day${cls}" data-action="cal-day" data-date="${ymd}" aria-label="${esc(label)}" aria-pressed="${ymd === calSelected}"${ymd === today ? ' aria-current="date"' : ""}><div>${day}</div><div class="dots">${dots}</div></button>`;
    }
    html += "</div>";
    if (calSelected) {
      const items = dayItems(calSelected);
      html += `<section class="card cal-panel" id="cal-panel" aria-label="Details for ${esc(longDate(calSelected))}">
        <div class="row"><h2 style="margin:0">${esc(prettyDate(calSelected))}</h2>
          <button type="button" class="btn small ghost" data-action="cal-close" aria-label="Close day details">Close</button></div>`;
      if (!items.length) html += '<p class="muted small" style="margin-top:8px">Nothing is scheduled or logged on this day.</p>';
      items.forEach((e) => {
        html += `<div class="x-item cal-event">
          <div class="grow">${xmain(e.href, e.label, "Open " + e.kind + ": " + e.label)}
          <div class="meta"><span class="chip">${esc(e.kind)}</span> ${e.equipmentId ? eqLink(e.equipmentId) : ""} ${e.note ? " \u00b7 " + esc(e.note) : ""}</div></div>
          ${e.status !== "ok" ? badge(e.status) : ""}</div>`;
      });
      html += `<div class="btn-row">
        <a class="btn small" href="#/reminders/new?dueDate=${calSelected}" aria-label="Add a reminder due ${esc(prettyDate(calSelected))}">Add reminder</a>
        <a class="btn small secondary" href="#/tasks/new?dueDate=${calSelected}" aria-label="Add a task due ${esc(prettyDate(calSelected))}">Add task</a>
        <a class="btn small secondary" href="#/services/new?date=${calSelected}" aria-label="Log a service on ${esc(prettyDate(calSelected))}">Log service</a>
      </div></section>`;
    } else {
      html += '<p class="muted small" style="margin:10px 2px 0">Tap a day to see what is due and add something.</p>';
    }
    const upcoming = calendarEvents(today, addDays(today, 45)).slice(0, 12);
    html += '<div class="card" style="margin-top:12px"><h2>Upcoming</h2>';
    if (!upcoming.length) html += '<p class="muted small">Nothing scheduled in the next 45 days.</p>';
    upcoming.forEach((e) => {
      html += `<div class="x-item"><div class="grow">${xmain(e.href, e.title, "Open " + e.kind + ": " + e.title + ", " + prettyDate(e.date))}
        <div class="meta">${prettyDate(e.date)} \u00b7 ${esc(e.kind)}${e.equipmentId && eqLink(e.equipmentId) ? " \u00b7 " + eqLink(e.equipmentId) : ""}</div></div>${e.status !== "ok" ? badge(e.status) : ""}</div>`;
    });
    html += "</div>";
    return html;
  }

  function viewPredictions() {
    let html = `<p class="lede">Next service dates from your usage rate, and a look at upcoming costs. Tap anything to see where it came from.</p>`;
    if (!state.equipment.length) return html + emptyBlock("No equipment", "Log mileage or hours a couple of times so we can estimate.", "#/equipment/new", "Add equipment");
    state.equipment.forEach((e) => {
      const rate = usageRate(e.id);
      html += `<div class="card"><h2>${xlink(hrefEq(e.id), e.name, "Open equipment " + e.name)}</h2>
        <p class="small muted">${rate.milesPerDay != null ? rate.milesPerDay.toFixed(1) + " miles/day" : "Need more mileage readings"}
        ${rate.hoursPerDay != null ? " \u00b7 " + rate.hoursPerDay.toFixed(2) + " hours/day" : ""}
        \u00b7 ${xlink("#/equipment/" + e.id + "/edit", "Update mileage or hours", "Edit " + e.name + " to update mileage or hours")}</p>`;
      const rems = activeReminders().filter((r) => r.equipmentId === e.id);
      if (!rems.length) html += '<p class="muted small">No active reminders to forecast.</p>';
      rems.forEach((r) => {
        const est = estimateReminderDate(r);
        const cost = typicalCost(e.id, r.title);
        const desc = (est ? "Around " + prettyDate(est.date) + (est.how !== "scheduled" ? " (from " + est.how + ")" : "") : "Not enough data to date this") + (cost != null ? " \u00b7 est. " + money(cost) : "");
        html += `<div class="x-item"><div class="grow">${xmain("#/reminders/" + r.id, r.title, "Open reminder " + r.title + ". " + desc)}
          <div class="meta">${esc(desc)}</div>
          <div class="x-links">${xlink(hrefEq(e.id), "Equipment", "Open equipment " + e.name)} ${lastServiceLink(e.id, r.title)}</div></div></div>`;
      });
      html += "</div>";
    });
    const keys = last6MonthKeys();
    const avg = keys.reduce((a, k) => a + monthSpend(k), 0) / Math.max(1, keys.filter((k) => monthSpend(k) > 0).length || 1);
    let upcoming = 0;
    activeReminders().forEach((r) => {
      const c = typicalCost(r.equipmentId, r.title);
      if (c) upcoming += c;
    });
    html += `<div class="card"><h2>Cost forecast</h2>
      <p>Average month (months with spend): <strong>${money(avg)}</strong></p>
      <p class="small muted">Next 3 months at that pace: ${money(avg * 3)}</p>
      <p class="small">Known upcoming reminder costs (typical past jobs): <strong>${money(upcoming)}</strong></p>
      <div class="x-links">${xlink("#/analytics", "See spending in Analytics", "Open analytics")} ${xlink("#/reminders", "See all reminders", "Open reminders")} ${xlink("#/services", "See past services", "Open services")}</div>
    </div>`;
    return html;
  }

  function viewAnalytics() {
    const from = analyticsRange.from || addDays(todayStr(), -180);
    const to = analyticsRange.to || todayStr();
    const pred = inRange(from, to);
    let svc = 0, fuel = 0;
    const byEq = {}, byCat = {};
    state.equipment.forEach((e) => { byEq[e.id] = 0; byCat[e.category] = byCat[e.category] || 0; });
    state.services.forEach((s) => {
      if (!pred(s.date)) return;
      const c = Number(s.cost) || 0;
      svc += c;
      byEq[s.equipmentId] = (byEq[s.equipmentId] || 0) + c;
      const eq = findEq(s.equipmentId);
      if (eq) byCat[eq.category] = (byCat[eq.category] || 0) + c;
    });
    state.fuel.forEach((f) => {
      if (!pred(f.date)) return;
      const c = Number(f.cost) || 0;
      fuel += c;
      byEq[f.equipmentId] = (byEq[f.equipmentId] || 0) + c;
      const eq = findEq(f.equipmentId);
      if (eq) byCat[eq.category] = (byCat[eq.category] || 0) + c;
    });
    const keys = [];
    const cursor = parseYmd(from.slice(0, 7) + "-01") || new Date();
    const end = parseYmd(to) || new Date();
    while (cursor <= end && keys.length < 18) {
      keys.push(monthKey(todayStr(cursor)));
      cursor.setMonth(cursor.getMonth() + 1);
    }
    const trend = keys.map((k) => monthSpend(k));
    const eqRows = state.equipment.map((e) => ({ label: e.name, value: byEq[e.id] || 0, href: hrefEq(e.id), hint: "Open equipment" })).filter((r) => r.value).sort((a, b) => b.value - a.value);
    const catRows = Object.keys(byCat).map((k) => ({ label: k, value: byCat[k] })).filter((r) => r.value).sort((a, b) => b.value - a.value);
    return `<p class="lede">Spending in a date range you choose.</p>
      <form data-form="analytics-range" class="form-grid" style="margin-bottom:12px">
        <label class="field">From<input type="date" name="from" value="${esc(from)}"></label>
        <label class="field">To<input type="date" name="to" value="${esc(to)}"></label>
        <button class="btn small" type="submit">Apply</button>
      </form>
      <div class="stat-grid">
        <div class="stat"><div class="lbl">Total</div><div class="val">${money(svc + fuel)}</div></div>
        <a class="stat stat-link" href="#/services" aria-label="Services: ${esc(money(svc))}. Open services"><div class="lbl">Services</div><div class="val">${money(svc)}</div></a>
        <a class="stat stat-link" href="#/fuel" aria-label="Fuel: ${esc(money(fuel))}. Open fuel log"><div class="lbl">Fuel</div><div class="val">${money(fuel)}</div></a>
      </div>
      <div class="card"><h2>Trend</h2>${barChart(trend, keys.map(monthLabel))}</div>
      <div class="card"><h2>By equipment</h2>${hbars(eqRows)}</div>
      <div class="card"><h2>By category</h2>${hbars(catRows)}</div>
      <div class="card"><h2>Fuel vs service</h2>${hbars([{ label: "Services", value: svc, href: "#/services", hint: "Open services" }, { label: "Fuel", value: fuel, href: "#/fuel", hint: "Open fuel log" }])}</div>`;
  }

  function reportRows(equipmentId) {
    const eqFilter = (id) => !equipmentId || id === equipmentId;
    const eq = equipmentId ? findEq(equipmentId) : null;
    const title = eq ? eq.name : "All equipment";
    const services = state.services.filter((s) => eqFilter(s.equipmentId)).sort((a, b) => a.date.localeCompare(b.date));
    const fuel = state.fuel.filter((f) => eqFilter(f.equipmentId)).sort((a, b) => a.date.localeCompare(b.date));
    const svcTotal = services.reduce((a, s) => a + (Number(s.cost) || 0), 0);
    const fuelTotal = fuel.reduce((a, f) => a + (Number(f.cost) || 0), 0);
    const svcSheet = [["Date", "Equipment", "Title", "Cost", "Mileage", "Hours", "Assigned", "Notes"]].concat(
      services.map((s) => [s.date, eqName(s.equipmentId), s.title, Number(s.cost) || 0, s.mileage ?? "", s.hours ?? "", memberName(s.assignedTo), s.notes || ""])
    );
    const fuelSheet = [["Date", "Equipment", "Fill type", "Gallons", "Cost", "Odometer", "Notes"]].concat(
      fuel.map((f) => [f.date, eqName(f.equipmentId), fillTypeLabel(f), Number(f.gallons) || 0, Number(f.cost) || 0, f.odometer ?? "", f.notes || ""])
    );
    const lines = [
      "Rig Log report — " + title,
      "Generated " + prettyDate(todayStr()),
      "",
      "Services total: " + money(svcTotal) + "   Fuel total: " + money(fuelTotal) + "   Grand: " + money(svcTotal + fuelTotal),
      "",
      "SERVICES",
    ];
    services.forEach((s) => lines.push(`${s.date}  ${eqName(s.equipmentId)}  ${s.title}  ${money(s.cost)}`));
    if (!services.length) lines.push("(none)");
    lines.push("", "FUEL");
    fuel.forEach((f) => lines.push(`${f.date}  ${eqName(f.equipmentId)}  ${fillTypeLabel(f)}  ${fmtGal(f.gallons)} gal  ${money(f.cost)}`));
    if (!fuel.length) lines.push("(none)");
    return { title, services, fuel, svcTotal, fuelTotal, svcSheet, fuelSheet, lines };
  }

  function viewReports() {
    if (!fleetOn()) {
      return `<div class="card locked"><h2>Reports</h2>
        <p class="locked-note">PDF and Excel reports are a Fleet feature. You can still export a JSON backup and a services CSV from Settings on any plan.</p>
        ${playMode() ? "" : `<button class="btn" data-nav="#/upgrade">Upgrade to Fleet</button>`}</div>`;
    }
    const opts = '<option value="">All equipment</option>' + state.equipment.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("");
    const defaultId = "";
    const rep = reportRows(defaultId);
    let table = '<div class="report" id="report-preview"><h3>' + esc(rep.title) + '</h3>';
    table += `<p class="small muted">Services ${money(rep.svcTotal)} · Fuel ${money(rep.fuelTotal)} · Total ${money(rep.svcTotal + rep.fuelTotal)}</p>`;
    table += "<table><thead><tr><th>Date</th><th>Equipment</th><th>Item</th><th>Cost</th></tr></thead><tbody>";
    rep.services.forEach((s) => { table += `<tr><td>${esc(s.date)}</td><td>${esc(eqName(s.equipmentId))}</td><td>${esc(s.title)}</td><td>${money(s.cost)}</td></tr>`; });
    rep.fuel.forEach((f) => { table += `<tr><td>${esc(f.date)}</td><td>${esc(eqName(f.equipmentId))}</td><td>Fuel ${fmtGal(f.gallons)} gal · ${esc(fillTypeLabel(f))}</td><td>${money(f.cost)}</td></tr>`; });
    table += "</tbody></table></div>";
    return `<p class="lede">Download a PDF, Excel, or CSV report. Everything is built on this device.</p>
      <label class="field">Equipment<select id="report-eq">${opts}</select></label>
      <div class="report-actions">
        <button class="btn small" data-action="report-pdf">Download PDF</button>
        <button class="btn small secondary" data-action="report-xlsx">Download Excel</button>
        <button class="btn small secondary" data-action="report-csv">Download CSV</button>
      </div>
      ${table}`;
  }

  function viewTeam() {
    if (!fleetOn()) {
      const syncNote = currentTier() === "pro"
        ? "To keep one log on two phones, open Settings and use " + syncName("pro") + "."
        : "To keep one log on two phones, " + syncName("pro") + " needs a Pro plan. Fleet includes " + syncName("fleet") + " for up to four phones.";
      return `<div class="card locked"><h2>Team</h2>
        <p class="locked-note">Assigning work to up to 4 named people is a Fleet feature. Names stay on each device. ${syncNote}</p>
        ${playMode() ? "" : `<button class="btn" data-nav="#/upgrade">Upgrade to Fleet</button>`}</div>`;
    }
    const team = state.settings.team || [];
    let html = `<p class="lede">Up to 4 names you can assign to tasks and services. Names stay on each device.</p>
      <form data-form="team-add" class="form">
        <label class="field">Add a member<input name="name" maxlength="40" required placeholder="Name" ${team.length >= 4 ? "disabled" : ""}></label>
        <button class="btn" type="submit" ${team.length >= 4 ? "disabled" : ""}>Add (${team.length}/4)</button>
      </form>`;
    if (!team.length) html += '<p class="muted" style="margin-top:12px">No members yet.</p>';
    team.forEach((m) => {
      html += `<div class="list-item"><div class="avatar">${esc(initials(m.name))}</div>
        <div class="grow"><div class="name">${esc(m.name)}</div></div>
        <button class="btn small ghost" data-action="delete-member" data-id="${m.id}">Remove</button></div>`;
    });
    html += `<p class="help" style="margin-top:16px">To keep one log on up to four phones, open Settings and use ${esc(syncName("fleet"))}. You can still send a one-time copy under Settings → Share with partner.</p>`;
    return html;
  }

  function viewUpgrade() {
    const current = currentTier();
    const info = licenseInfo();
    const c = CONFIG;
    function hasPaidPrice(price, plan) {
      const n = price && price[plan];
      return n != null && n !== "" && !Number.isNaN(Number(n));
    }
    function planCard(key) {
      const t = c.tiers[key];
      if (playMode()) {
        // Play build: feature list only, no prices, trials or checkout buttons.
        const pf = (t.features || []).map((f) => `<li>${esc(/sync/i.test(f) ? syncFeature(key) : f)}</li>`).join("");
        return `<div class="plan ${current === key ? "current" : ""}">
        <h3>${esc(t.label)} ${current === key ? '<span class="badge ok">Current</span>' : ""}</h3>
        <ul>${pf}</ul>
      </div>`;
      }
      const isCur = current === key;
      const featured = key === "pro";
      const budget = key === "solo";
      const yearlyOnly = t.price && hasPaidPrice(t.price, "yearly") && !hasPaidPrice(t.price, "monthly");
      let prices = "";
      if (t.price && hasPaidPrice(t.price, "yearly")) {
        const perMo = moneyAbout(yearlyPerMonth(t.price));
        // Lead with the equivalent monthly rate; still show the annual total.
        // Yearly-only plans (Solo) omit the "or $X/mo" line so a missing monthly price cannot render as $0.00.
        const alt = hasPaidPrice(t.price, "monthly")
          ? `<span class="alt">or ${money(t.price.monthly)}/mo</span>`
          : "";
        const yrSuffix = yearlyOnly ? "/yr" : "/yr total";
        prices = `<div class="price">${perMo}/month, billed annually \u00b7 ${money(t.price.yearly)}${yrSuffix}
          ${alt}</div>`;
      } else if (t.price && hasPaidPrice(t.price, "monthly")) {
        prices = `<div class="price">${money(t.price.monthly)}/mo</div>`;
      } else if (t.price) {
        prices = `<div class="price">$0</div>`;
      } else {
        prices = `<div class="price">$0</div>`;
      }
      const feats = (t.features || []).map((f) => `<li>${esc(/sync/i.test(f) ? syncFeature(key) : f)}</li>`).join("");
      const soloNote = key === "solo"
        ? `<p class="plan-note">Pro adds Phone Sync for two phones, and up to 10 assets.</p>`
        : "";
      let buys = "";
      if (key !== "free" && tierRank(key) > tierRank(current)) {
        const perMo = moneyAbout(yearlyPerMonth(t.price));
        const offPct = yearlyOffPercent(t.price);
        const hasYearly = hasPaidPrice(t.price, "yearly");
        const hasMonthly = hasPaidPrice(t.price, "monthly");
        const yearLbl = hasYearly ? `${perMo}/month, billed annually (${money(t.price.yearly)})` : "";
        const monthLbl = hasMonthly ? `Monthly, ${money(t.price.monthly)}` : "";
        // Badge and full-timer note are Pro-only; yearly-first buttons are shared with Fleet.
        const badge = (key === "pro" && offPct > 0)
          ? `<span class="badge value">Best value, ${offPct}% off</span>`
          : "";
        const rec = key === "pro"
          ? `<p class="plan-note">${perMo}/month, billed annually includes every Pro feature, with a full year of access upfront. Recommended for full-timers.</p>`
          : (key === "solo" ? soloNote : "");
        const yearBtn = hasYearly
          ? `<div class="plan-year-buy">${badge}
            <button class="btn small" data-action="buy" data-tier="${key}" data-plan="yearly">${esc(yearLbl)}</button>
          </div>`
          : "";
        const monthBtn = hasMonthly
          ? `<button class="btn small secondary" data-action="buy" data-tier="${key}" data-plan="monthly">${esc(monthLbl)}</button>`
          : "";
        buys = `${rec}
        <div class="btn-row plan-buys">
          ${yearBtn}
          ${monthBtn}
        </div>`;
        const offered = [...(hasYearly ? ["yearly"] : []), ...(hasMonthly ? ["monthly"] : [])];
        if (offered.some((plan) => !Commerce.checkoutConfigured(key, plan))) {
          buys += `<p class="help">Checkout links are placeholders until you add your Gumroad URLs in js/config.js. See GUMROAD.md.</p>`;
        }
      } else if (key === "solo" && tierRank(current) < tierRank("pro")) {
        buys = soloNote;
      }
      const tag = budget && !isCur ? `<span class="badge budget">Budget</span>` : "";
      const trial = trialLine(t);
      const trialHtml = trial ? `<p class="plan-trial">${esc(trial)}</p>` : "";
      return `<div class="plan ${isCur ? "current" : ""} ${featured ? "featured" : ""} ${budget ? "budget" : ""}">
        <h3>${esc(t.label)} ${tag}${isCur ? '<span class="badge ok">Current</span>' : ""}</h3>
        ${prices}
        ${trialHtml}
        <ul>${feats}</ul>
        ${buys}
      </div>`;
    }
    let status = playMode()
      ? `<p class="lede">You are on <strong>${esc(limits().label)}</strong>. If you already have a license key or unlock code, enter it below.</p>`
      : `<p class="lede">You are on <strong>${esc(limits().label)}</strong>. Paste a Gumroad license key or an offline unlock code below.</p>`;
    if (info.status === "grace") status += `<div class="banner">Offline grace period is in effect. We will re-check your Gumroad license when you are online.</div>`;
    if (info.status === "expired" || info.status === "revoked") status += `<div class="banner danger">Your paid license is not active right now. Enter the key again after you are online${playMode() ? "" : ", or buy a plan"}.</div>`;
    const lic = state.settings.license || {};
    if (lic.source === "gumroad" && lic.key) status += `<p class="small muted">Gumroad key ending in ${esc(String(lic.key).slice(-4))} · last checked ${lic.lastOnlineCheck ? prettyDate(todayStr(new Date(lic.lastOnlineCheck))) : "—"}</p>`;
    if (lic.source === "offline") status += `<p class="small muted">Unlocked with an offline code (${esc(lic.tier)}).</p>`;
    return status + `<div class="plan-grid">${planCard("free")}${planCard("solo")}${planCard("pro")}${planCard("fleet")}</div>
      ${playMode() ? "" : `<p class="plan-foot">Free stays free forever, so try logging there as long as you like.</p>`}
      <div class="card" style="margin-top:12px">
        <h2>Activate a key</h2>
        <form data-form="redeem">
          <label class="field">${playMode() ? "License key or unlock code" : "Gumroad license key or offline unlock code"}
            <input name="code" required autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX or RIG-PRO-…">
          </label>
          <p class="form-error" id="redeem-error" role="alert" hidden></p>
          <button class="btn block" type="submit">Activate</button>
        </form>
        <p class="help" style="margin-top:8px">${playMode() ? "Keys and unlock codes are checked online." : "Gumroad keys and unlock codes are checked online (Gumroad uses are not incremented)."} You can clear a license in Settings.</p>
      </div>`;
  }

  function viewSettings() {
    const n = state.equipment.length + state.services.length + state.reminders.length + state.tasks.length + state.fuel.length;
    return installCard("settings") + `<div class="card">
      <div class="row"><div><div class="strong">Dark mode</div><div class="muted small">Easy on the eyes at the campground.</div></div>
        <button class="btn small secondary" data-action="toggle-theme">${state.settings.darkMode ? "On" : "Off"}</button></div>
      <hr class="sep">
      <div class="row"><div><div class="strong">In-app reminders</div><div class="muted small">Browser notifications while Rig Log is open. Email reminders would need a server.</div></div>
        <button class="btn small secondary" data-action="toggle-notify">${state.settings.notifyEnabled ? "On" : "Off"}</button></div>
    </div>
    ${window.RigSyncUI ? window.RigSyncUI.card() : ""}
    ${window.RigBackupUI ? window.RigBackupUI.card() : ""}
    <div class="card">
      <h2>Backup</h2>
      <p class="small muted">${n} records on this device.</p>
      <div class="btn-row">
        <button class="btn small" data-action="export-json">Export JSON</button>
        <button class="btn small secondary" data-action="import-json">Import JSON</button>
        <button class="btn small secondary" data-action="export-svc-csv">Services CSV</button>
      </div>
      <h2 style="margin-top:16px">Share with a partner</h2>
      <p class="small muted">Send a copy through Messages, AirDrop, or email. Import from partner adds their records and keeps yours. Import JSON above replaces everything on this device.</p>
      <div class="btn-row">
        <button class="btn small" data-action="share-partner">Share with partner</button>
        <button class="btn small secondary" data-action="import-partner">Import from partner</button>
      </div>
      <input id="import-file" type="file" accept="application/json,.json" hidden>
      <input id="import-partner-file" type="file" accept="application/json,.json" hidden>
    </div>
    <div class="card">
      <h2>Sample & license</h2>
      <div class="btn-row">
        <button class="btn small secondary" data-action="load-sample">Load sample data</button>
        ${upgradeCta("settings")}
        <button class="btn small danger secondary" data-action="clear-license">Clear license</button>
      </div>
    </div>
    ${updatesCard()}
    ${CONFIG && CONFIG.supportEmail ? `<div class="card">
      <h2>Help</h2>
      <p class="small muted">Questions or a problem? Email <a href="mailto:${esc(CONFIG.supportEmail)}">${esc(CONFIG.supportEmail)}</a>.</p>
    </div>` : ""}
    <div class="card">
      <h2>Setup guide</h2>
      <p class="small muted">Walk through adding recent fill-ups, a first reminder, and a second asset again.</p>
      <div class="btn-row">
        <button class="btn small secondary" data-action="ob-restart">Restart setup guide</button>
      </div>
    </div>
    <div class="card">
      <h2>Reset</h2>
      <div class="reset-row">
        <button class="btn danger secondary" data-action="reset-data">Delete all local data</button>
        <span class="app-version muted small" aria-label="Rig Log version ${esc(APP_VERSION)}">V ${esc(APP_VERSION)}</span>
      </div>
    </div>
    ${shareSettingsCard()}
    ${playMode() ? "" : `<div class="card saashub-card"><a href='https://www.saashub.com/rig-log?utm_source=badge&utm_campaign=badge&utm_content=rig-log&badge_variant=color&badge_kind=approved' target='_blank' rel='noopener noreferrer'><img src="https://cdn-b.saashub.com/img/badges/approved-color.png?v=1" alt="Rig Log badge" style="max-width: 150px;"/></a></div>`}`;
  }

  function shareSettingsCard() {
    const Share = window.RigShare;
    if (!Share) return "";
    const partnerBtn = Share.partnersEnabled()
      ? (Share.hasPartnerLink()
        ? `<button class="btn small secondary" data-action="share-manage-partner">Manage partner link</button>`
        : `<button class="btn small secondary" data-action="share-become-partner">Become a partner</button>`)
      : "";
    return `<div class="card">
      <h2>Share Rig Log</h2>
      <div class="btn-row">
        <button class="btn small" data-action="share-riglog">Share Rig Log</button>
        ${partnerBtn}
      </div>
    </div>`;
  }

  /* ---------------- version and updates ---------------- */
  // True when a form on screen has typing that is not saved yet. The updater never reloads over that.
  function formIsDirty() {
    const forms = document.querySelectorAll("#main form");
    for (const f of forms) {
      for (const el of f.elements) {
        const t = (el.type || "").toLowerCase();
        if (!el.name || t === "submit" || t === "button" || t === "hidden" || t === "reset") continue;
        if (t === "checkbox" || t === "radio") { if (el.checked !== el.defaultChecked) return true; }
        else if (t === "file") { if (el.files && el.files.length) return true; }
        else if (el.tagName === "SELECT") { if (Array.prototype.some.call(el.options, (o) => o.selected !== o.defaultSelected)) return true; }
        else if (el.value !== el.defaultValue) return true;
      }
    }
    return false;
  }
  function updateStatusText(s) {
    if (!s || !s.supported) return "Updates apply when you replace this file with the newest rig-log.html from GetRigLog.com.";
    if (s.state === "ready") return "A new version is ready. Tap Update to switch to it.";
    if (s.state === "checking") return "Checking\u2026";
    if (s.state === "offline") return "You're offline. Rig Log checks again when you're back online.";
    if (s.state === "error") return "Could not check just now. It tries again on its own.";
    const t = s.lastChecked ? " Last checked " + new Date(s.lastChecked).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + "." : "";
    return s.state === "uptodate" ? "You have the latest version." + t : "Rig Log checks for updates when you open it and about once an hour.";
  }
  function updatesCard() {
    const s = Updates ? Updates.status() : { supported: false };
    const ready = s.state === "ready";
    return `<div class="card" id="version-card">
      <h2>Version and check for updates</h2>
      <div class="row"><div><div class="strong">Rig Log v${esc(APP_VERSION)}</div>
        <div class="muted small" id="update-status">${esc(updateStatusText(s))}</div></div></div>
      <div class="btn-row">
        ${ready ? `<button class="btn small" data-action="apply-update">Update now</button>` : ""}
        <button class="btn small secondary" data-action="check-update">Check for updates</button>
        <button class="btn small secondary" data-action="whats-new">What's new</button>
      </div>
    </div>`;
  }

  /* ---------------- install to home screen ---------------- */
  function isStandalone() {
    try { if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true; } catch (e) { /* ignore */ }
    return window.navigator.standalone === true;
  }
  function isIOS() {
    const ua = navigator.userAgent || "";
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function installDismissed() { try { return localStorage.getItem("riglog-install-dismissed") === "1"; } catch (e) { return false; } }
  // Android/Chrome: a real Install button once the browser says the app can be installed.
  // iPhone/iPad Safari has no install button, so show the steps. Hidden once installed.
  function installCard(where) {
    if (isStandalone() || !/^https?:$/.test(location.protocol)) return "";
    if (where === "banner" && installDismissed()) return "";
    let inner = "";
    if (deferredInstall) {
      inner = `<div class="grow"><strong>Install Rig Log</strong><div class="muted small">Add it to your home screen so it opens like an app and works offline.</div></div>
        <button class="btn small" data-action="install-app">Install</button>`;
    } else if (isIOS()) {
      inner = `<div class="grow"><strong>Add Rig Log to your Home Screen</strong><div class="muted small">In Safari, tap the Share button, then \u201cAdd to Home Screen\u201d.</div></div>`;
    } else return "";
    const dismiss = where === "banner" ? `<button class="btn small ghost" data-action="dismiss-install" aria-label="Hide the install tip">Not now</button>` : "";
    return `<div class="card install-card" data-install="${where}">${inner}${dismiss}</div>`;
  }


  /* ---------------- Offline 162-Point RV Inspection Checklist ---------------- */
  const CHECKLIST_KEY = "riglog-checklist-v1";
  let checklistStore = { byRig: {}, selectedRigId: "" };
  let chkFilter = "all";
  let chkQuery = "";
  const chkCollapsed = new Set();

  function checklistData() {
    return window.RIG_CHECKLIST || { sections: [], filters: [], packs: [], items: [] };
  }

  function hasPaidPlan() {
    const t = currentTier();
    return t === "solo" || t === "pro" || t === "fleet";
  }

  function loadChecklistSync() {
    try {
      const raw = JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "null");
      if (raw && typeof raw === "object") {
        checklistStore = {
          byRig: (raw.byRig && typeof raw.byRig === "object") ? raw.byRig : {},
          selectedRigId: typeof raw.selectedRigId === "string" ? raw.selectedRigId : "",
        };
      }
    } catch (e) { /* ignore */ }
  }

  async function loadChecklistAsync() {
    loadChecklistSync();
    try {
      const fromIdb = await idbGet(CHECKLIST_KEY);
      if (fromIdb && typeof fromIdb === "object" && fromIdb.byRig) {
        const merged = Object.assign({}, checklistStore.byRig);
        Object.keys(fromIdb.byRig).forEach((rigKey) => {
          const idbMap = fromIdb.byRig[rigKey] || {};
          const lsMap = merged[rigKey] || {};
          merged[rigKey] = Object.assign({}, idbMap, lsMap);
        });
        checklistStore.byRig = merged;
        if (!checklistStore.selectedRigId && fromIdb.selectedRigId) {
          checklistStore.selectedRigId = fromIdb.selectedRigId;
        }
        try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklistStore)); } catch (e) { /* ignore */ }
      }
    } catch (e) { /* ignore */ }
  }

  function saveChecklist() {
    let lsOk = false;
    try {
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklistStore));
      lsOk = true;
    } catch (e) { /* ignore */ }
    if (lsOk) {
      if (idb) idbSet(CHECKLIST_KEY, checklistStore).catch(() => {});
      return Promise.resolve(true);
    }
    if (!idb) return Promise.resolve(false);
    return idbSet(CHECKLIST_KEY, checklistStore).then(() => true).catch(() => false);
  }

  function checklistSectionComplete(rigKey, section) {
    const map = checklistCheckedMap(rigKey);
    const items = checklistData().items.filter((it) => it.section === section);
    return items.length > 0 && items.every((it) => !!map[it.id]);
  }

  function activeChecklistRigId() {
    if (checklistStore.selectedRigId && findEq(checklistStore.selectedRigId)) {
      return checklistStore.selectedRigId;
    }
    return state.equipment.length ? state.equipment[0].id : "general";
  }

  function checklistCheckedMap(rigKey) {
    if (!checklistStore.byRig) checklistStore.byRig = {};
    if (!checklistStore.byRig[rigKey] || typeof checklistStore.byRig[rigKey] !== "object") {
      checklistStore.byRig[rigKey] = {};
    }
    return checklistStore.byRig[rigKey];
  }

  function checklistItemById(id) {
    return checklistData().items.find((it) => it.id === id) || null;
  }

  function findChecklistReminder(item, rigId) {
    if (!rigId || rigId === "general") return null;
    const normTitle = String(item.title || "").trim().toLowerCase();
    return activeReminders().find((r) =>
      r.equipmentId === rigId && (
        r.checklistId === item.id ||
        String(r.title || "").trim().toLowerCase() === normTitle
      )
    ) || null;
  }

  function buildReminderFromChecklistItem(item, rigId) {
    const days = Number(item.initialDays) || Number(item.intervalDays) || 30;
    return {
      id: uid(),
      createdAt: Date.now(),
      completed: false,
      history: [],
      title: item.title,
      equipmentId: rigId,
      type: "date",
      dueDate: addDays(todayStr(), days),
      dueMileage: null,
      dueHours: null,
      intervalDays: Number(item.intervalDays) || null,
      intervalMiles: null,
      intervalHours: null,
      notes: (item.note ? item.note + " · " : "") + "Check every: " + item.checkEvery,
      checklistId: item.id,
    };
  }

  function matchesChecklistFilters(item) {
    if (chkFilter !== "all" && !(item.tags || []).includes(chkFilter)) return false;
    const q = chkQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.note.toLowerCase().includes(q) ||
      item.section.toLowerCase().includes(q) ||
      item.checkEvery.toLowerCase().includes(q)
    );
  }

  function formatCheckedStamp(entry) {
    if (!entry) return "";
    if (entry.date) return "Checked " + prettyDate(entry.date);
    if (entry.at) return "Checked " + prettyDate(todayStr(new Date(entry.at)));
    return "Checked";
  }

  function renderChecklistSectionsHtml(rigKey) {
    const data = checklistData();
    const checkedMap = checklistCheckedMap(rigKey);
    const matching = data.items.filter(matchesChecklistFilters);
    if (!matching.length) {
      return `<div class="card empty"><h3>No matching checks</h3><p class="small">Try clearing your search or switching to All intervals.</p></div>`;
    }
    const bySec = new Map();
    data.sections.forEach((sec) => bySec.set(sec, []));
    matching.forEach((it) => {
      if (!bySec.has(it.section)) bySec.set(it.section, []);
      bySec.get(it.section).push(it);
    });
    const forceOpen = chkQuery.trim().length > 0;
    let html = "";
    bySec.forEach((list, sec) => {
      if (!list.length) return;
      const doneInSec = list.filter((it) => !!checkedMap[it.id]).length;
      const isCollapsed = !forceOpen && chkCollapsed.has(sec);
      const allDone = doneInSec === list.length;
      html += `<section class="card chk-section ${isCollapsed ? "collapsed" : ""}" data-sec="${esc(sec)}">
        <button type="button" class="chk-sec-head" data-action="chk-toggle-sec" data-sec="${esc(sec)}" aria-expanded="${isCollapsed ? "false" : "true"}">
          <span class="chk-sec-title">${esc(sec)}</span>
          <span class="chk-sec-right">
            <span class="chk-sec-count ${allDone ? "all-done" : ""}" data-sec-count>${doneInSec}/${list.length}</span>
            <span class="chk-chevron" aria-hidden="true">${ICON.chev}</span>
          </span>
        </button>
        <div class="chk-sec-body">`;
      list.forEach((it) => {
        const entry = checkedMap[it.id];
        const isDone = !!entry;
        const existingRem = findChecklistReminder(it, rigKey);
        const remLabel = existingRem ? "In Reminders ✓" : "+ Reminder";
        html += `<div class="chk-item ${isDone ? "done" : ""}" data-chk-row="${esc(it.id)}">
          <button type="button" class="chk-check-btn" role="checkbox" aria-checked="${isDone ? "true" : "false"}" aria-label="${esc((isDone ? "Uncheck " : "Check ") + it.title)}" data-action="chk-toggle" data-id="${esc(it.id)}">
            <span class="chk-box" aria-hidden="true">${ICON.tick}</span>
          </button>
          <div class="chk-body">
            <div class="chk-title-row">
              <span class="chk-title">${esc(it.title)}</span>
              <span class="chk-done-stamp" data-chk-stamp>${isDone ? esc(formatCheckedStamp(entry)) : ""}</span>
            </div>
            ${it.note ? `<div class="chk-note">${esc(it.note)}</div>` : ""}
            <div class="chk-meta-row">
              <span class="chk-every">Check every: ${esc(it.checkEvery)}</span>
              <button type="button" class="chk-rem-btn ${existingRem ? "in-rem" : ""}" data-action="chk-add-reminder" data-id="${esc(it.id)}">${remLabel}</button>
            </div>
          </div>
        </div>`;
      });
      html += `</div></section>`;
    });
    return html;
  }

  function viewChecklist() {
    const data = checklistData();
    const total = data.items.length;
    const rigKey = activeChecklistRigId();
    const checkedMap = checklistCheckedMap(rigKey);
    const totalChecked = data.items.filter((it) => !!checkedMap[it.id]).length;
    const pct = total ? Math.round((totalChecked / total) * 100) : 0;
    const paid = hasPaidPlan();
    const allCollapsed = data.sections.length > 0 && data.sections.every((s) => chkCollapsed.has(s));

    // Rig selector or friendly note if no rigs yet
    let rigBar = "";
    if (state.equipment.length) {
      rigBar = `<div class="chk-rig-row">
        <label class="small muted" for="chk-rig-select">Inspecting:</label>
        <select id="chk-rig-select" class="chk-rig-select" aria-label="Select rig for inspection checklist">
          ${state.equipment.map((e) => `<option value="${esc(e.id)}" ${e.id === rigKey ? "selected" : ""}>${esc(e.name)}</option>`).join("")}
        </select>
      </div>`;
    } else {
      rigBar = `<div class="chk-rig-row">
        <span class="small muted" style="flex:1">Saved offline on this device. Add a rig anytime to link reminders.</span>
        <button type="button" class="chk-mini-btn" data-nav="#/equipment/new">+ Add rig</button>
      </div>`;
    }

    // Curated Solo/Pro Reminder Packs
    const packsHtml = data.packs.map((p) => {
      const addedCount = p.items.filter((itemId) => {
        const it = checklistItemById(itemId);
        return it && !!findChecklistReminder(it, rigKey);
      }).length;
      const allLoaded = addedCount === p.items.length && p.items.length > 0;
      let footHtml = "";
      if (!paid) {
        footHtml = `<span class="chk-pack-foot locked">${ICON.lock} Solo / Pro · ${p.items.length} checks</span>`;
      } else if (allLoaded) {
        footHtml = `<span class="chk-pack-foot">✓ All ${p.items.length} in Reminders</span>`;
      } else if (addedCount > 0) {
        footHtml = `<span class="chk-pack-foot">Add remaining ${p.items.length - addedCount} of ${p.items.length}</span>`;
      } else {
        footHtml = `<span class="chk-pack-foot">+ Load ${p.items.length} reminders</span>`;
      }
      return `<button type="button" class="chk-pack-btn ${paid && allLoaded ? "loaded" : ""}" data-action="chk-load-pack" data-id="${esc(p.id)}">
        <div class="chk-pack-top"><span class="chk-pack-name">${esc(p.name)}</span></div>
        <div class="chk-pack-desc">${esc(p.desc)}</div>
        ${footHtml}
      </button>`;
    }).join("");

    // Cadence filter pills with live counts
    const pillsHtml = data.filters.map((f) => {
      const cnt = f.id === "all" ? total : data.items.filter((it) => (it.tags || []).includes(f.id)).length;
      return `<button type="button" class="chk-pill ${chkFilter === f.id ? "active" : ""}" data-action="chk-filter" data-filter="${esc(f.id)}">${esc(f.label)} <span class="cnt">${cnt}</span></button>`;
    }).join("");

    const matchingCount = data.items.filter(matchesChecklistFilters).length;
    const filterStatus = (chkFilter !== "all" || chkQuery.trim())
      ? `Showing ${matchingCount} of ${total} checks`
      : `All ${total} checks across ${data.sections.length} sections · saved offline`;

    return `
      <div class="card chk-summary">
        <div class="chk-summary-top">
          <div>
            <div class="chk-count" id="chk-count-label">${totalChecked} / ${total} <span>checked (${pct}%)</span></div>
            <div class="small muted">Tap any box as you walk around your rig.</div>
          </div>
          <button type="button" class="chk-mini-btn danger-ghost" id="chk-reset-btn" data-action="chk-reset" ${totalChecked ? "" : "disabled"}>Reset checked</button>
        </div>
        <div class="chk-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Checklist progress">
          <div class="chk-progress-fill" id="chk-progress-fill" style="width:${pct}%"></div>
        </div>
        ${rigBar}
        <div class="chk-summary-actions">
          <span class="small muted" id="chk-filter-status">${esc(filterStatus)}</span>
          <button type="button" class="chk-mini-btn" data-action="chk-toggle-all">${allCollapsed ? "Expand all" : "Collapse all"}</button>
        </div>
      </div>

      <div class="card chk-packs-card">
        <div class="chk-packs-head">
          <h2>1-Tap Reminder Packs</h2>
          <span class="chk-plan-pill ${paid ? "unlocked" : ""}">${paid ? "Included" : ICON.lock + " Solo / Pro"}</span>
        </div>
        <p class="small muted" style="margin:0">Load a curated schedule into Reminders without flooding your phone with 162 alerts.</p>
        <div class="chk-pack-grid">${packsHtml}</div>
      </div>

      <div class="chk-controls">
        <div class="chk-search-wrap">
          <input type="search" id="chk-search" class="chk-search" value="${esc(chkQuery)}" placeholder="Search 162 checks (tires, roof, propane, battery...)" aria-label="Search inspection checklist">
          ${chkQuery ? '<button type="button" class="chk-search-clear" data-action="chk-clear-search" aria-label="Clear search">&times;</button>' : ""}
        </div>
        <div class="chk-filters" role="group" aria-label="Filter by check interval">${pillsHtml}</div>
      </div>

      <div id="chk-list-wrap">${renderChecklistSectionsHtml(rigKey)}</div>
    `;
  }

  function updateChecklistSummaryDom(rigKey) {
    const data = checklistData();
    const checkedMap = checklistCheckedMap(rigKey);
    const total = data.items.length;
    const totalChecked = data.items.filter((it) => !!checkedMap[it.id]).length;
    const pct = total ? Math.round((totalChecked / total) * 100) : 0;
    const countEl = document.getElementById("chk-count-label");
    if (countEl) countEl.innerHTML = `${totalChecked} / ${total} <span>checked (${pct}%)</span>`;
    const fillEl = document.getElementById("chk-progress-fill");
    if (fillEl) fillEl.style.width = pct + "%";
    const barEl = fillEl && fillEl.parentElement;
    if (barEl) barEl.setAttribute("aria-valuenow", String(pct));
    const resetBtn = document.getElementById("chk-reset-btn");
    if (resetBtn) resetBtn.disabled = totalChecked === 0;
  }

  function toggleChecklistItem(itemId) {
    const rigKey = activeChecklistRigId();
    const checkedMap = checklistCheckedMap(rigKey);
    const wasDone = !!checkedMap[itemId];
    const item = checklistItemById(itemId);
    const sectionWasIncomplete = !!(item && item.section && !checklistSectionComplete(rigKey, item.section));
    if (wasDone) {
      delete checkedMap[itemId];
    } else {
      checkedMap[itemId] = { at: Date.now(), date: todayStr() };
    }
    const saved = saveChecklist();

    // Update row and section counter in-place for zero scroll jump
    const row = document.querySelector(`[data-chk-row="${CSS.escape(itemId)}"]`);
    if (row) {
      const isDone = !wasDone;
      row.classList.toggle("done", isDone);
      const btn = row.querySelector('[data-action="chk-toggle"]');
      const it = checklistItemById(itemId);
      if (btn) {
        btn.setAttribute("aria-checked", isDone ? "true" : "false");
        if (it) btn.setAttribute("aria-label", (isDone ? "Uncheck " : "Check ") + it.title);
      }
      const stamp = row.querySelector("[data-chk-stamp]");
      if (stamp) stamp.textContent = isDone ? formatCheckedStamp(checkedMap[itemId]) : "";

      const secEl = row.closest(".chk-section");
      if (secEl) {
        const rows = [...secEl.querySelectorAll(".chk-item")];
        const doneInSec = rows.filter((r) => r.classList.contains("done")).length;
        const badge = secEl.querySelector("[data-sec-count]");
        if (badge) {
          badge.textContent = doneInSec + "/" + rows.length;
          badge.classList.toggle("all-done", doneInSec === rows.length);
        }
      }
    }
    updateChecklistSummaryDom(rigKey);
    if (!wasDone && sectionWasIncomplete && item && checklistSectionComplete(rigKey, item.section)) {
      Promise.resolve(saved).then((ok) => {
        if (ok && window.RigShare) window.RigShare.afterWin("checklist");
      });
    }
  }

  function closePackUpgradeModal() {
    const ov = document.getElementById("chk-upgrade-overlay");
    if (ov) ov.remove();
  }

  function openPackUpgradeModal(pack) {
    closePackUpgradeModal();
    const ov = document.createElement("div");
    ov.id = "chk-upgrade-overlay";
    ov.className = "wn-overlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-labelledby", "chk-upg-title");
    const sampleTitles = pack.items.slice(0, 5).map((id) => {
      const it = checklistItemById(id);
      return it ? `<li>${esc(it.title)} <span class="muted small">(${esc(it.checkEvery)})</span></li>` : "";
    }).join("");
    const more = pack.items.length > 5 ? `<li>…plus ${pack.items.length - 5} more curated checks</li>` : "";
    ov.innerHTML = `<div class="wn-sheet">
      <div class="wn-grip"></div>
      <h2 id="chk-upg-title">1-Tap Reminder Packs are included with Solo &amp; Pro</h2>
      <div class="wn-body">
        <p class="small muted">Load the <strong>${esc(pack.name)}</strong> (${pack.items.length} reminders) into your rig's maintenance schedule in one tap — with repeat intervals already set.</p>
        <ul class="chk-upgrade-list">${sampleTitles}${more}</ul>
        <p class="small muted">Your 162-point offline checklist and individual <strong>+ Reminder</strong> buttons are always free.</p>
      </div>
      <div class="btn-row" style="margin-top:0">
        <button type="button" class="btn secondary" data-action="chk-close-upgrade">Not now</button>
        ${playMode() ? "" : `<button type="button" class="btn" data-action="chk-go-upgrade">See Solo &amp; Pro</button>`}
      </div>
    </div>`;
    ov.addEventListener("click", (e) => {
      if (e.target === ov) closePackUpgradeModal();
    });
    document.body.appendChild(ov);
  }

  function viewMore() {
    const items = [
      ["#/services", "Services", "Log and browse work"],
      ["#/reminders", "Reminders", "Date, mileage, or hours"],
      ["#/checklist", "Inspection checklist", "162-point offline RV checklist"],
      ["#/tasks", "Tasks", "To do, in progress, done"],
      ["#/fuel", "Fuel", "Fill-ups and MPG"],
      ["#/predictions", "Predictions", "Usage rate and upcoming costs"],
      ["#/analytics", "Analytics", "Trends and date-range totals"],
      ["#/reports", "Reports", fleetOn() ? "PDF, Excel, CSV" : "Fleet plan"],
      ["#/team", "Team", fleetOn() ? "Up to 4 names" : "Fleet plan"],
    ];
    const moreUpgrade = upgradeCta("more");
    if (moreUpgrade) items.push(moreUpgrade);
    else if (!playMode() || currentTier() === "fleet") items.push(["#/upgrade", "License", "Fleet plan", "keep"]);
    items.push(["#/settings", "Settings", "Backup, theme, notifications"]);
    let html = installCard("more") + '<div class="card menu">';
    items.forEach((it, i) => {
      html += `<a class="menu-item" href="${it[0]}"${it[3] === "keep" ? ` data-play-keep="1"` : ""} style="${i === 0 ? "border-top:0" : ""}"><span class="ico">${ICON.more}</span><span class="grow"><span class="name">${esc(it[1])}</span><div class="meta">${esc(it[2])}</div></span></a>`;
    });
    html += "</div>";
    return html + `<p class="app-version more-version muted small" aria-label="Rig Log version ${esc(APP_VERSION)}">V ${esc(APP_VERSION)}</p>`;
  }


  function renderKeepScroll() {
    const m = document.getElementById("main");
    const st = m ? m.scrollTop : 0;
    render();
    const m2 = document.getElementById("main");
    if (m2) m2.scrollTop = st;
  }
  function scrollCalPanel() {
    const el = document.getElementById("cal-panel");
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }

  // Site links on the Home screen, so the app page links back to the rest of getriglog.com.
  const SITE_LINKS = `<footer class="site-links" aria-label="Rig Log site"><p>Rig Log is the offline maintenance tracker for RVers. Your records stay on your phone unless you turn on encrypted backup or sync.</p><nav aria-label="Rig Log site"><a href="https://www.getriglog.com/">Rig Log home</a> · <a href="https://www.getriglog.com/blog/">RV maintenance guides</a> · <a href="https://www.getriglog.com/blog/rv-maintenance-checklist/">RV maintenance checklist</a> · <a href="https://www.getriglog.com/privacy/">Privacy</a> · <a href="https://www.getriglog.com/terms/">Terms</a></nav></footer>`;

  function render() {
    const root = document.getElementById("app");
    if (!root) return;
    const rt = parseRoute();
    const kind = pageKind(rt);
    const showBack = !isTab(kind);
    let body = "";
    try {
      body = renderPage(kind, rt);
    } catch (err) {
      console.error(err);
      body = `<div class="banner danger">Something went wrong drawing this screen.</div>`;
    }
    const activeTab = ["home", "equipment", "checklist", "queue", "calendar", "more"].includes(rt.name) ? (rt.name || "home") : "more";
    const tabHtml = TABS.map((t) => {
      const on = (t.id === "home" && (kind === "home")) || (t.id !== "home" && activeTab === t.id);
      return `<button class="${on ? "active" : ""}" data-nav="${t.href}">${ICON[t.icon]}<span>${t.label}</span></button>`;
    }).join("");
    root.innerHTML = `
      <header class="app-header">
        ${showBack ? `<button class="icon-btn" data-action="back" aria-label="Back">${ICON.back}</button>` : `
          <div class="brand">
            <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#f4f2eb"/><path fill="#14532d" d="M6 13h13.5a1 1 0 0 1 1 .8l.5 2.2H26l1.5 2.2V20h-2.1a2.1 2.1 0 0 1-4 0h-7.2a2.1 2.1 0 0 1-4 0H6V13zm3.2 8.2a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm13.2 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM8 10.5h11v2H8z"/></svg>
            <h1>${esc(headerTitle(kind, rt))}</h1>
          </div>`}
        ${showBack ? `<h1>${esc(headerTitle(kind, rt))}</h1>` : ""}
        <button class="icon-btn" data-action="toggle-theme" aria-label="Toggle dark mode">${state.settings.darkMode ? ICON.sun : ICON.moon}</button>
      </header>
      <main class="main" id="main">${body}${kind === "home" ? SITE_LINKS : ""}</main>
      <p class="print-mark">Tracked with Rig Log — free offline RV maintenance log at https://getriglog.com</p>
      <nav class="tabbar" aria-label="Primary">${tabHtml}</nav>
      <div class="toast" id="toast" role="status"></div>
    `;
    paintToast();
    if (kind === "equipment-detail" && fleetOn()) {
      const e = findEq(rt.param);
      if (e && QR) {
        const canvas = document.getElementById("qr-" + e.id);
        try { QR.drawCanvas(equipmentQrText(e), { canvas, scale: 5, margin: 4 }); } catch (err) { console.warn(err); }
      }
    }
    const main = document.getElementById("main");
    if (main) main.scrollTop = 0;
    hydrateMedia();
  }

  function renderPage(kind, rt) {
    switch (kind) {
      case "home": return viewHome();
      case "equipment": return viewEquipmentList();
      case "equipment-new": return viewEquipmentForm(null);
      case "equipment-edit": return viewEquipmentForm(findEq(rt.param));
      case "equipment-detail": return viewEquipmentDetail(rt.param);
      case "services": return viewServices();
      case "service-new": return viewServiceForm({ date: validYmd(rt.query.date) || todayStr(), equipmentId: rt.query.equipmentId, title: rt.query.title || "", reminderId: rt.query.reminderId || "" });
      case "service-detail": return viewServiceDetail(rt.param);
      case "reminders": return viewReminders();
      case "reminder-new": return viewReminderForm({ type: "date", dueDate: validYmd(rt.query.dueDate) || addDays(todayStr(), 30), equipmentId: rt.query.equipmentId });
      case "reminder-edit": return viewReminderForm(findReminder(rt.param));
      case "tasks": return viewTasks();
      case "task-new": return viewTaskForm({ status: "todo", priority: "medium", dueDate: validYmd(rt.query.dueDate), equipmentId: rt.query.equipmentId || "" });
      case "task-edit": return viewTaskForm(findTask(rt.param));
      case "fuel": return viewFuel(rt);
      case "fuel-new": return viewFuelForm();
      case "fuel-edit": return findFuel(rt.param) ? viewFuelForm(findFuel(rt.param)) : emptyBlock("Not found", "That fill-up is not in this log.", "#/fuel", "Back to fuel");
      case "checklist": return viewChecklist();
      case "queue": return viewQueue();
      case "calendar": return viewCalendar();
      case "predictions": return viewPredictions();
      case "analytics": return viewAnalytics();
      case "reports": return viewReports();
      case "team": return viewTeam();
      case "upgrade": return viewUpgrade();
      case "settings": return viewSettings();
      case "start-fuel": return viewStartFuel(rt);
      case "start-reminder": return viewStartReminder(rt);
      case "start-next": return viewStartNext();
      case "more": return viewMore();
      default: return viewHome();
    }
  }

  async function maybeReverify() {
    const lic = state.settings.license;
    if (!Commerce.needsReverify(lic, Date.now(), navigator.onLine)) return;
    const result = await Commerce.verifyGumroadKey(lic.key);
    if (result.ok) {
      lic.tier = result.tier;
      lic.revoked = false;
      lic.lastOnlineCheck = Date.now();
      lic.verifiedAt = Date.now();
      lic.productId = result.productId || lic.productId;
      lic.lastError = "";
      // Keep the trial-reminder facts current (licenses unlocked before 1.2.18 get the sale date here).
      const tf = trialFieldsFrom(result.purchase);
      if (result.purchase) lic.subscription = tf.subscription;
      if (tf.saleAt && !lic.saleAt) lic.saleAt = tf.saleAt;
      if (tf.trialEndsAt) lic.trialEndsAt = tf.trialEndsAt;
      await save();
    } else if (result.offline) {
      /* keep grace */
    } else if (result.revoked || (result.error && !result.unconfigured)) {
      lic.revoked = true;
      lic.lastOnlineCheck = Date.now();
      lic.lastError = result.error;
      await save();
    }
  }

  /* ---------------- mutations ---------------- */
  // Every mutation below follows the same rule: change the data, save, and only if the save
  // really worked show "Saved" / move on. On failure the data is rolled back, the red notice
  // is already showing, and the form stays open so nothing typed is lost.
  async function addEquipmentFromForm(form) {
    if (!form.dataset.id && !canAddEquipment()) {
      toast("That is the asset limit on your plan.");
      go("#/upgrade");
      return;
    }
    const fd = new FormData(form);
    const isNew = !form.dataset.id;
    const name = String(fd.get("name") || "").trim();
    if (!name) { toast("Please name this equipment."); return; }
    if (!isNew && !findEq(form.dataset.id)) return;
    let staged;
    try { staged = await readAttachments(form); } catch (err) { toast(err.message || "Could not attach that file.", 6000); return; }
    const snap = snapshotState();
    const written = await storeStaged(staged);
    if (!written) return; // notice already shown
    if (isNew && findEq(form.dataset.token)) { go("#/equipment/" + form.dataset.token); return; }
    const e = isNew ? { id: form.dataset.token || uid(), photos: [], documents: [], createdAt: Date.now() } : findEq(form.dataset.id);
    e.name = name;
    e.category = String(fd.get("category") || "RV");
    e.year = String(fd.get("year") || "").trim();
    e.make = String(fd.get("make") || "").trim();
    e.model = String(fd.get("model") || "").trim();
    e.bodyType = String(fd.get("bodyType") || "").trim();
    e.vin = normalizeVin(fd.get("vin")).slice(0, 17);
    const auto = {};
    VIN_FILL_FIELDS.forEach((n) => {
      const el = form.querySelector('[name="' + n + '"]');
      if (el && el.getAttribute("data-autofilled") === "1") auto[n] = String(el.value || "").trim();
    });
    e.vinAutofill = auto;
    e.mileage = numOrNull(fd.get("mileage"));
    e.hours = numOrNull(fd.get("hours"));
    e.notes = String(fd.get("notes") || "").trim();
    e.updatedAt = Date.now();
    e.photos = (e.photos || []).concat(staged.photos.map((x) => x.meta));
    e.documents = (e.documents || []).concat(staged.documents.map((x) => x.meta));
    const firstRig = isNew && state.equipment.length === 0;
    if (isNew) state.equipment.push(e);
    if (!(await commit(snap))) { await deleteFiles(written); return; }
    toast(isNew ? "Equipment saved." : "Updated.");
    if (firstRig && !obGet().finished) {
      // Day one: recent fill-ups (rigs that take fuel), then a first reminder, then the second-asset nudge.
      go(takesFuel(e) ? startHref("fuel", { eq: e.id, flow: 1 }) : startHref("reminder", { flow: 1 }));
      return;
    }
    go("#/equipment/" + e.id);
  }

  async function addServiceFromForm(form) {
    const fd = new FormData(form);
    if (form.dataset.token && findService(form.dataset.token)) { go("#/services/" + form.dataset.token); return; }
    const s = {
      id: form.dataset.token || uid(),
      equipmentId: String(fd.get("equipmentId") || ""),
      reminderId: String(fd.get("reminderId") || "") || null,
      title: String(fd.get("title") || "").trim(),
      date: String(fd.get("date") || todayStr()),
      cost: numOrNull(fd.get("cost")) || 0,
      mileage: numOrNull(fd.get("mileage")),
      hours: numOrNull(fd.get("hours")),
      assignedTo: String(fd.get("assignedTo") || "") || null,
      notes: String(fd.get("notes") || "").trim(),
      photos: [],
      documents: [],
      createdAt: Date.now(),
    };
    if (!s.title || !s.equipmentId) { toast("Title and equipment are required."); return; }
    let staged;
    try { staged = await readAttachments(form); } catch (err) { toast(err.message || "Could not attach that file.", 6000); return; }
    const snap = snapshotState();
    const written = await storeStaged(staged);
    if (!written) return;
    s.photos = staged.photos.map((x) => x.meta);
    s.documents = staged.documents.map((x) => x.meta);
    state.services.push(s);
    const eq = findEq(s.equipmentId);
    if (eq) {
      if (s.mileage != null) eq.mileage = s.mileage;
      if (s.hours != null) eq.hours = s.hours;
    }
    if (!(await commit(snap))) { await deleteFiles(written); return; }
    toast("Service logged.");
    go("#/services/" + s.id);
    if (window.RigShare) window.RigShare.afterWin("service");
  }

  async function addReminderFromForm(form) {
    const fd = new FormData(form);
    const isNew = !form.dataset.id;
    if (!isNew && !findReminder(form.dataset.id)) return;
    const title = String(fd.get("title") || "").trim();
    const equipmentId = String(fd.get("equipmentId") || "");
    const type = ["date", "mileage", "hours"].includes(String(fd.get("type"))) ? String(fd.get("type")) : "date";
    // Only the fields for the chosen "Remind by" are kept; the others are cleared so a leftover date
    // (or mileage) can never show up on the calendar, in predictions, or in the .ics file.
    const dueDate = type === "date" ? String(fd.get("dueDate") || "") || null : null;
    const dueMileage = type === "mileage" ? numOrNull(fd.get("dueMileage")) : null;
    const dueHours = type === "hours" ? numOrNull(fd.get("dueHours")) : null;
    if (!title || !equipmentId) { toast("Title and equipment are required."); return; }
    if (type === "date" && !dueDate) { toast("Pick a due date."); return; }
    if (type === "mileage" && dueMileage == null) { toast("Enter the mileage this is due at."); return; }
    if (type === "hours" && dueHours == null) { toast("Enter the hours this is due at."); return; }
    const snap = snapshotState();
    if (isNew && form.dataset.token && findReminder(form.dataset.token)) { go("#/reminders"); return; }
    const r = isNew ? { id: form.dataset.token || uid(), createdAt: Date.now(), completed: false, history: [] } : findReminder(form.dataset.id);
    r.title = title;
    r.equipmentId = equipmentId;
    r.type = type;
    r.dueDate = dueDate;
    r.dueMileage = dueMileage;
    r.dueHours = dueHours;
    r.intervalDays = type === "date" ? numOrNull(fd.get("intervalDays")) : null;
    r.intervalMiles = type === "mileage" ? numOrNull(fd.get("intervalMiles")) : null;
    r.intervalHours = type === "hours" ? numOrNull(fd.get("intervalHours")) : null;
    r.notes = String(fd.get("notes") || "").trim();
    if (isNew) state.reminders.push(r);
    if (!(await commit(snap))) return;
    toast("Reminder saved.");
    go((isNew && form.dataset.next) || "#/reminders");
  }

  const completing = new Set();
  async function completeReminder(id, withService) {
    if (!findReminder(id) || completing.has(id)) return;
    completing.add(id);
    try { await completeReminderOnce(id, withService); } finally { completing.delete(id); }
  }
  async function completeReminderOnce(id, withService) {
    const r = findReminder(id);
    if (!r) return;
    if (r.completed) { toast("That reminder is already done."); return; }
    const today = todayStr();
    // Already finished today? Don't log a second copy.
    if (r.lastDoneDate === today && state.services.some((s) => s.reminderId === id && s.date === today)) {
      toast("Already marked done today.");
      return;
    }
    const snap = snapshotState();
    const before = JSON.parse(JSON.stringify(r)); // for Undo
    const eq = findEq(r.equipmentId);
    const type = ["date", "mileage", "hours"].includes(r.type) ? r.type : "date";
    let serviceId = null;
    if (withService !== false) {
      const s = {
        id: uid(), equipmentId: r.equipmentId, reminderId: r.id, title: r.title, date: today,
        cost: typicalCost(r.equipmentId, r.title) || 0, mileage: eq ? eq.mileage : null, hours: eq ? eq.hours : null,
        notes: "Logged when reminder was marked done.", photos: [], documents: [], createdAt: Date.now(),
      };
      state.services.push(s);
      serviceId = s.id;
    }
    // Remember the finished occurrence so it shows under Completed as "Done <date>".
    if (!Array.isArray(r.history)) r.history = [];
    r.history.push({ id: uid(), date: today, serviceId, dueDate: r.dueDate || null, dueMileage: r.dueMileage ?? null, dueHours: r.dueHours ?? null });
    // Next occurrence, only for the kind of repeat this reminder uses.
    let rolled = false;
    if (r.intervalDays && type === "date") { r.dueDate = addDays(today, r.intervalDays); rolled = true; }
    if (r.intervalMiles && type === "mileage") {
      if (eq && eq.mileage != null) r.dueMileage = Number(eq.mileage) + r.intervalMiles;
      else if (r.dueMileage != null) r.dueMileage = Number(r.dueMileage) + r.intervalMiles;
      rolled = true;
    }
    if (r.intervalHours && type === "hours") {
      if (eq && eq.hours != null) r.dueHours = Number(eq.hours) + r.intervalHours;
      else if (r.dueHours != null) r.dueHours = Number(r.dueHours) + r.intervalHours;
      rolled = true;
    }
    // A mileage/hours reminder must never keep a calendar date.
    if (type !== "date") r.dueDate = null;
    if (!rolled) r.completed = true;
    r.lastDoneDate = today;
    if (!(await commit(snap))) return;
    toast(rolled ? "Marked done. Next one is set." : "Reminder done.", 8000, {
      label: "Undo",
      run: () => undoReminderDone(before, serviceId),
    });
    if (/^#\/reminders\/[^/]+/.test(location.hash)) go("#/reminders"); else render();
  }

  async function undoReminderDone(before, serviceId) {
    const idx = state.reminders.findIndex((x) => x.id === before.id);
    if (idx < 0) return;
    const snap = snapshotState();
    state.reminders[idx] = before;
    if (serviceId) state.services = state.services.filter((s) => s.id !== serviceId);
    if (!(await commit(snap))) return;
    toast("Undone. The reminder is back.");
    render();
  }

  // Finished occurrences, newest first: every history entry, plus older one-time reminders marked done
  // before history was kept.
  function completedItems() {
    const out = [];
    state.reminders.forEach((r) => {
      const h = Array.isArray(r.history) ? r.history : [];
      h.forEach((x) => out.push({ key: x.id, reminderId: r.id, title: r.title, equipmentId: r.equipmentId, date: x.date, serviceId: x.serviceId }));
      if (r.completed && !h.length) out.push({ key: r.id, reminderId: r.id, title: r.title, equipmentId: r.equipmentId, date: r.lastDoneDate || "", serviceId: null });
    });
    return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  function readTaskFields(form) {
    const fd = new FormData(form);
    return {
      title: String(fd.get("title") || "").trim(),
      status: ["todo", "progress", "done"].includes(String(fd.get("status"))) ? String(fd.get("status")) : "todo",
      priority: String(fd.get("priority") || "medium"),
      dueDate: String(fd.get("dueDate") || "") || null,
      equipmentId: String(fd.get("equipmentId") || "") || null,
      assignedTo: String(fd.get("assignedTo") || "") || null,
      notes: String(fd.get("notes") || "").trim(),
    };
  }
  function applyTaskFields(t, f) {
    const wasDone = t.status === "done";
    Object.assign(t, { title: f.title, status: f.status, priority: f.priority, dueDate: f.dueDate, equipmentId: f.equipmentId, assignedTo: f.assignedTo, notes: f.notes });
    if (f.status === "done") { if (!wasDone || !t.completedAt) t.completedAt = Date.now(); } // keep the first finish time
    else delete t.completedAt;
  }

  async function addTaskFromForm(form) {
    const isNew = !form.dataset.id;
    if (!isNew) { // Enter pressed on an existing task: save it and go back to the list
      if (await saveTaskEdits(form)) go("#/tasks");
      return;
    }
    const f = readTaskFields(form);
    if (!f.title) { toast("Please title this task."); return; }
    const snap = snapshotState();
    if (form.dataset.token && findTask(form.dataset.token)) { go("#/tasks"); return; }
    const t = { id: form.dataset.token || uid(), createdAt: Date.now() };
    applyTaskFields(t, f);
    state.tasks.push(t);
    if (!(await commit(snap))) return;
    toast("Task added.");
    go("#/tasks");
  }

  // Existing tasks save themselves. Saves run one after another so quick edits never overwrite each other.
  let taskSaveChain = Promise.resolve(true);
  function saveTaskEdits(form, overrides) {
    const run = () => doSaveTaskEdits(form, overrides);
    taskSaveChain = taskSaveChain.then(run, run);
    return taskSaveChain;
  }
  function setTaskNote(text, isError) {
    const n = document.getElementById("task-save-note");
    if (!n) return;
    n.textContent = text;
    n.classList.toggle("error", !!isError);
    clearTimeout(setTaskNote.timer);
    if (text && !isError) setTaskNote.timer = setTimeout(() => { if (n.isConnected) n.textContent = ""; }, 2000);
  }
  async function doSaveTaskEdits(form, overrides) {
    const t = findTask(form.dataset.id);
    if (!t) return false;
    // A form that has already been replaced on screen holds stale values: never let it overwrite newer data.
    if (!overrides && !form.isConnected) return true;
    const f = Object.assign(readTaskFields(form), overrides || {});
    if (!f.title) { setTaskNote("Give the task a title to save.", true); return false; }
    const snap = snapshotState();
    applyTaskFields(t, f);
    const ok = await commit(snap); // on failure the red save-error banner appears and the data is put back
    if (ok) setTaskNote("Saved");
    else setTaskNote("Not saved", true);
    return ok;
  }

  async function addFuelFromForm(form) {
    const fd = new FormData(form);
    const isNew = !form.dataset.id;
    if (!isNew && !state.fuel.find((x) => x.id === form.dataset.id)) return;
    const equipmentId = String(fd.get("equipmentId") || "");
    const gallons = numOrNull(fd.get("gallons"));
    if (!equipmentId || gallons == null) { toast("Equipment and gallons are required."); return; }
    if (gallons < 0) { toast("Gallons can't be negative."); return; }
    const costRaw = String(fd.get("cost") || "").trim();
    const cost = numOrNull(costRaw);
    if (costRaw && cost == null) { toast("Enter a valid cost."); return; }
    if (cost != null && cost < 0) { toast("Cost can't be negative."); return; }
    const odoRaw = String(fd.get("odometer") || "").trim();
    const odometer = numOrNull(odoRaw);
    if (odoRaw && odometer == null) { toast("Enter a valid odometer reading."); return; }
    if (odometer != null && odometer < 0) { toast("Odometer can't be negative."); return; }
    const snap = snapshotState();
    if (isNew && form.dataset.token && findFuel(form.dataset.token)) { go("#/fuel"); return; }
    const f = isNew ? { id: form.dataset.token || uid(), createdAt: Date.now() } : state.fuel.find((x) => x.id === form.dataset.id);
    f.equipmentId = equipmentId;
    f.date = String(fd.get("date") || todayStr());
    f.gallons = gallons;
    f.cost = cost || 0;
    f.odometer = odometer;
    f.notes = String(fd.get("notes") || "").trim();
    f.fillType = readFillType(fd.get("fillType"));
    if (isNew) state.fuel.push(f);
    const eq = findEq(f.equipmentId);
    if (eq && f.odometer != null) eq.mileage = f.odometer;
    if (!(await commit(snap))) return;
    toast(isNew ? "Fill-up saved." : "Fill-up updated.");
    go("#/fuel");
    if (isNew && window.RigShare) window.RigShare.afterWin("fuel");
  }

  async function redeemFromForm(form) {
    const fd = new FormData(form);
    const code = String(fd.get("code") || "").trim();
    const result = await Commerce.redeemCode(code);
    if (!result.ok) {
      // Show the problem right under the box (a floating toast can cover the page text).
      const msg = result.error || "That key wasn\u2019t recognized. Check it matches the key in your Gumroad receipt.";
      const el = document.getElementById("redeem-error");
      if (el) { el.textContent = msg; el.hidden = false; } else toast(msg, 5000);
      return;
    }
    const snap = snapshotState();
    state.settings.license = licenseFromResult(result, code);
    if (!(await commit(snap))) return;
    toast("Unlocked " + License.limits(result.tier).label + ".");
    render();
  }

  function samplePack(full) {
    const d = todayStr();
    const rvId = uid(), carId = uid(), genId = uid();
    const rian = { id: uid(), name: "Rian" };
    const rv = {
      id: rvId, name: "Home Rig", category: "RV", year: "2016", make: "Winnebago", model: "View",
      mileage: 64280, hours: 1850, notes: "25-foot coach. House batteries in the step well.",
      photos: [], documents: [], createdAt: Date.now() - 86400000 * 40,
    };
    const car = {
      id: carId, name: "The Toad", category: "Car", year: "2018", make: "Honda", model: "CR-V",
      mileage: 51240, hours: null, notes: "Towed behind the coach.", photos: [], documents: [], createdAt: Date.now(),
    };
    const gen = {
      id: genId, name: "Camp Gen", category: "Generator", year: "2021", make: "Honda", model: "EU2200i",
      mileage: null, hours: 412, notes: "Stored in the rear cargo tray.", photos: [], documents: [], createdAt: Date.now(),
    };
    const services = [
      { id: uid(), equipmentId: rvId, title: "Oil change", date: addDays(d, -24), cost: 186.4, mileage: 63810, hours: 1820, notes: "Synthetic 5W-30, store in Yuma.", photos: [], documents: [], createdAt: Date.now() },
      { id: uid(), equipmentId: rvId, title: "Tire rotation", date: addDays(d, -1), cost: 95, mileage: 64280, hours: 1850, notes: "", photos: [], documents: [], createdAt: Date.now() },
      { id: uid(), equipmentId: genId, title: "Generator service", date: addDays(d, -40), cost: 28.5, mileage: null, hours: 380, notes: "Oil + air filter.", photos: [], documents: [], createdAt: Date.now() },
      { id: uid(), equipmentId: carId, title: "Oil change", date: addDays(d, -55), cost: 62.1, mileage: 49800, hours: null, notes: "", photos: [], documents: [], createdAt: Date.now() },
    ];
    const fuel = [
      { id: uid(), equipmentId: rvId, date: addDays(d, -3), gallons: 28.4, cost: 112.3, odometer: 64280, notes: "", createdAt: Date.now() },
      { id: uid(), equipmentId: rvId, date: addDays(d, -18), gallons: 31.1, cost: 118.9, odometer: 63940, notes: "", createdAt: Date.now() },
      { id: uid(), equipmentId: carId, date: addDays(d, -10), gallons: 12.2, cost: 48.5, odometer: 51240, notes: "", createdAt: Date.now() },
    ];
    const reminders = [
      { id: uid(), title: "Oil change", equipmentId: rvId, type: "mileage", dueMileage: 64500, intervalMiles: 5000, dueDate: null, completed: false, createdAt: Date.now() },
      { id: uid(), title: "Roof inspect / seal", equipmentId: rvId, type: "date", dueDate: addDays(d, 8), intervalDays: 180, completed: false, createdAt: Date.now() },
      { id: uid(), title: "Generator oil", equipmentId: genId, type: "hours", dueHours: 400, intervalHours: 50, completed: false, createdAt: Date.now() },
      { id: uid(), title: "Brake inspection", equipmentId: rvId, type: "date", dueDate: addDays(d, 40), completed: false, createdAt: Date.now() },
    ];
    const tasks = [
      { id: uid(), title: "Reseal roof vents", status: "todo", priority: "high", dueDate: addDays(d, 6), equipmentId: rvId, notes: "Warm, dry day.", createdAt: Date.now() },
      { id: uid(), title: "Replace house batteries", status: "progress", priority: "medium", dueDate: addDays(d, 20), equipmentId: rvId, notes: "", createdAt: Date.now() },
      { id: uid(), title: "Winterize hose bibs", status: "done", priority: "low", dueDate: addDays(d, -5), equipmentId: rvId, notes: "", createdAt: Date.now(), completedAt: Date.now() },
    ];
    if (!full) {
      return {
        equipment: [rv],
        services: services.filter((s) => s.equipmentId === rvId),
        fuel: fuel.filter((f) => f.equipmentId === rvId),
        reminders: reminders.filter((r) => r.equipmentId === rvId),
        tasks,
        team: [],
      };
    }
    return { equipment: [rv, car, gen], services, fuel, reminders, tasks, team: [rian] };
  }

  async function loadSample(force) {
    const full = canAddEquipment() ? (limits().assets >= 3 || limits().assets === Infinity) && (state.equipment.length === 0 || (state.equipment.length + 3) <= limits().assets || force) : false;
    const pack = samplePack(full && (state.equipment.length === 0 || force));
    // If not empty and not forced, confirm
    const existing = state.equipment.length + state.services.length;
    if (existing && !force) {
      if (!confirm("Replace current data with the sample log?")) return;
    }
    const wantFull = limits().assets >= 3;
    const data = samplePack(wantFull);
    // If free, only 1 asset even if they confirmed
    const used = wantFull ? data : samplePack(false);
    const snap = snapshotState();
    const oldFiles = allFileIds();
    state.equipment = used.equipment;
    state.services = used.services;
    state.fuel = used.fuel;
    state.reminders = used.reminders;
    state.tasks = used.tasks;
    if (fleetOn()) state.settings.team = used.team;
    if (!(await commit(snap))) return;
    await deleteFiles(oldFiles);
    toast(wantFull ? "Loaded a 3-rig sample." : "Loaded a one-rig sample (Free plan).");
    go("#/");
  }

  // Backup file: the normal data plus every photo and document inlined as base64.
  function shareFilename(dateStr) {
    return "rig-log-share-" + (dateStr || todayStr()) + ".json";
  }
  function canShareFiles(file) {
    try {
      if (!navigator.share || !file) return false;
      if (typeof navigator.canShare === "function") return !!navigator.canShare({ files: [file] });
      return false;
    } catch (e) {
      return false;
    }
  }
  async function buildBackupCopy() {
    const copy = JSON.parse(JSON.stringify(state));
    let missing = 0;
    for (const owner of copy.equipment.concat(copy.services)) {
      for (const meta of ownerFiles(owner)) {
        if (meta.dataUrl) continue;
        const blob = await getFileBlob(meta.id);
        if (blob) meta.dataUrl = await blobToDataUrl(blob); else missing++;
      }
    }
    return { copy, missing };
  }
  function backupBlobFromCopy(copy) {
    return new Blob([JSON.stringify(copy, null, 2)], { type: "application/json" });
  }
  async function exportJSON() {
    try {
      const { copy, missing } = await buildBackupCopy();
      Export.download("rig-log-backup.json", backupBlobFromCopy(copy));
      toast(missing ? "Backup saved, but " + missing + " file(s) could not be read and were left out." : "Backup saved.", missing ? 6000 : 2400);
    } catch (err) {
      console.error(err);
      toast("Could not build the backup. Try again after freeing up some space.", 6000);
    }
  }
  async function shareWithPartner() {
    try {
      const { copy, missing } = await buildBackupCopy();
      const blob = backupBlobFromCopy(copy);
      const name = shareFilename();
      const file = new File([blob], name, { type: "application/json" });
      if (canShareFiles(file)) {
        try {
          await navigator.share({
            files: [file],
            title: "Rig Log backup",
            text: "Here is my Rig Log backup. In Rig Log, open Settings and tap Import from partner.",
          });
          toast(missing ? "Shared, but " + missing + " file(s) could not be read and were left out." : "Shared.", missing ? 6000 : 2400);
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      Export.download(name, blob);
      toast(missing ? "Share isn't available here, so a file was saved instead. " + missing + " file(s) could not be read and were left out." : "Share isn't available here, so a file was saved instead.", missing ? 6000 : 2400);
    } catch (err) {
      console.error(err);
      toast("Could not build the backup. Try again after freeing up some space.", 6000);
    }
  }

  function parseBackupFileText(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { error: "That file is not valid JSON." }; }
    if (!data || !Array.isArray(data.equipment)) return { error: "That backup is missing equipment data." };
    if (Migrate) {
      const m = Migrate.migrate(data); // backups made by older versions are brought up to date
      if (m.ran.length) data = m.data;
    }
    return { data };
  }
  // Write inlined photos/docs into the file store. In merge mode, never overwrite a
  // file id that already exists on this device — mint a new id when the incoming
  // copy has its own data.
  async function hydrateIncomingFiles(owners, written, opts) {
    const avoidIds = (opts && opts.avoidIds) || new Set();
    let dropped = 0;
    for (const owner of owners) {
      owner.photos = Array.isArray(owner.photos) ? owner.photos.filter(Boolean) : [];
      owner.documents = Array.isArray(owner.documents) ? owner.documents.filter(Boolean) : [];
      for (const list of [owner.photos, owner.documents]) {
        for (let i = list.length - 1; i >= 0; i--) {
          const meta = list[i];
          if (!meta.id) meta.id = uid();
          if (meta.dataUrl) {
            if (avoidIds.has(meta.id)) meta.id = uid();
            const blob = dataUrlToBlob(meta.dataUrl);
            await filePut(meta.id, blob);
            written.push(meta.id);
            avoidIds.add(meta.id);
            meta.size = blob.size;
            if (!meta.type) meta.type = blob.type;
            delete meta.dataUrl;
          } else {
            let have;
            try { have = await fileGet(meta.id); } catch (e) { have = null; }
            if (!have) { list.splice(i, 1); dropped++; }
          }
        }
      }
    }
    return dropped;
  }
  function mergeById(existing, incoming) {
    const have = new Set((existing || []).map((x) => x && x.id).filter(Boolean));
    const list = (existing || []).slice();
    let added = 0;
    for (const item of incoming || []) {
      if (!item || typeof item !== "object") continue;
      if (!item.id) item.id = uid();
      if (have.has(item.id)) continue;
      have.add(item.id);
      list.push(item);
      added++;
    }
    return { list, added };
  }

  // Replace everything on this phone with a restored cloud backup. `files` (id -> Blob) are written first;
  // file entries whose contents aren't available are dropped. Returns { ok, dropped }.
  async function replaceAllData(data, files) {
    if (!data || typeof data !== "object" || !Array.isArray(data.equipment)) return { ok: false };
    if (Migrate) { const m = Migrate.migrate(data); if (m.ran.length) data = m.data; }
    const snap = snapshotState();
    const oldIds = new Set(allFileIds());
    const written = [];
    try {
      for (const [id, blob] of (files || new Map())) { await filePut(id, blob); written.push(id); }
    } catch (err) { await deleteFiles(written.filter((id) => !oldIds.has(id))); showSaveError(err); return { ok: false }; }
    const base = emptyState();
    const next = Object.assign(base, data);
    next.settings = Object.assign(base.settings, data.settings || {});
    next.settings.license = Object.assign(base.settings.license, (data.settings || {}).license || {});
    next.settings.team = Array.isArray(next.settings.team) ? next.settings.team.slice(0, 4) : [];
    ["equipment", "services", "reminders", "tasks", "fuel"].forEach((k) => { if (!Array.isArray(next[k])) next[k] = []; });
    cleanReminderDates(next);
    let dropped = 0;
    try { dropped = await hydrateIncomingFiles(next.equipment.concat(next.services), [], { avoidIds: new Set() }); }
    catch (err) { await deleteFiles(written.filter((id) => !oldIds.has(id))); showSaveError(err); return { ok: false }; }
    state = next;
    if (!(await commit(snap))) { await deleteFiles(written.filter((id) => !oldIds.has(id))); return { ok: false }; }
    const keep = new Set(allFileIds());
    await deleteFiles([...oldIds].filter((id) => !keep.has(id)));
    applyTheme();
    return { ok: true, dropped };
  }

  async function importJSONFile(file, opts) {
    opts = opts || {};
    const mode = opts.mode === "merge" ? "merge" : "replace";
    let text;
    try { text = await file.text(); } catch (e) { toast("Could not read that file."); return; }
    const parsed = parseBackupFileText(text);
    if (parsed.error) { toast(parsed.error); return; }
    const data = parsed.data;
    if (mode === "merge") {
      if (!opts.skipConfirm && !confirm("Add this partner's records to this device? Your existing entries stay. Matching IDs are skipped.")) return;
      return mergePartnerData(data);
    }
    if (!opts.skipConfirm && !confirm("Replace all data on this device with the backup?")) return;
    const snap = snapshotState();
    const oldIds = new Set(allFileIds());
    const base = emptyState();
    const next = Object.assign(base, data);
    next.settings = Object.assign(base.settings, data.settings || {});
    next.settings.license = Object.assign(base.settings.license, (data.settings || {}).license || {});
    ["equipment", "services", "reminders", "tasks", "fuel"].forEach((k) => { if (!Array.isArray(next[k])) next[k] = []; });
    cleanReminderDates(next);
    const written = [];
    let dropped = 0;
    try {
      dropped = await hydrateIncomingFiles(next.equipment.concat(next.services), written, { avoidIds: new Set() });
    } catch (err) {
      await deleteFiles(written.filter((id) => !oldIds.has(id)));
      showSaveError(err);
      return;
    }
    state = next;
    if (!(await commit(snap))) {
      await deleteFiles(written.filter((id) => !oldIds.has(id)));
      return;
    }
    const keep = new Set(allFileIds());
    await deleteFiles([...oldIds].filter((id) => !keep.has(id)));
    if (state.equipment.length > limits().assets) {
      toast("This backup has more assets than your plan allows. Enter a higher-tier key, or trim the backup.", 5000);
    } else {
      toast(dropped ? "Backup imported. " + dropped + " file(s) were not in the backup." : "Backup imported.", dropped ? 5000 : 2400);
    }
    render();
  }

  async function mergePartnerData(data) {
    const snap = snapshotState();
    const oldIds = new Set(allFileIds());
    const incomingEq = Array.isArray(data.equipment) ? data.equipment : [];
    const incomingSvc = Array.isArray(data.services) ? data.services : [];
    const incomingRem = Array.isArray(data.reminders) ? data.reminders : [];
    const incomingTasks = Array.isArray(data.tasks) ? data.tasks : [];
    const incomingFuel = Array.isArray(data.fuel) ? data.fuel : [];
    const incomingTeam = Array.isArray((data.settings || {}).team) ? data.settings.team
      : (Array.isArray(data.team) ? data.team : []);
    const probe = { reminders: incomingRem };
    cleanReminderDates(probe);

    const written = [];
    let dropped = 0;
    try {
      dropped = await hydrateIncomingFiles(incomingEq.concat(incomingSvc), written, { avoidIds: new Set(oldIds) });
    } catch (err) {
      await deleteFiles(written.filter((id) => !oldIds.has(id)));
      showSaveError(err);
      return;
    }

    const eq = mergeById(state.equipment, incomingEq);
    const sv = mergeById(state.services, incomingSvc);
    const rm = mergeById(state.reminders, probe.reminders);
    const tk = mergeById(state.tasks, incomingTasks);
    const fl = mergeById(state.fuel, incomingFuel);
    let teamAdded = 0;
    let nextTeam = state.settings.team || [];
    if (fleetOn()) {
      const team = mergeById(nextTeam, incomingTeam);
      nextTeam = team.list.slice(0, 4);
      teamAdded = Math.max(0, nextTeam.length - (state.settings.team || []).length);
    }

    const added = eq.added + sv.added + rm.added + tk.added + fl.added + teamAdded;
    state.equipment = eq.list;
    state.services = sv.list;
    state.reminders = rm.list;
    state.tasks = tk.list;
    state.fuel = fl.list;
    if (fleetOn()) state.settings.team = nextTeam;
    // Keep this device's license, theme, and notification settings as they are.

    if (!(await commit(snap))) {
      await deleteFiles(written.filter((id) => !oldIds.has(id)));
      return;
    }
    if (state.equipment.length > limits().assets) {
      toast((added ? "Added " + added + " partner record(s), but " : "") + "this log now has more assets than your plan allows. Enter a higher-tier key, or remove extra equipment.", 6000);
    } else if (!added) {
      toast("No new records to add. Matching IDs were skipped.");
    } else {
      toast(dropped ? "Added " + added + " partner record(s). " + dropped + " file(s) were not in the backup." : "Added " + added + " partner record(s).", dropped ? 6000 : 2400);
    }
    render();
  }

  const SHARE_TARGET_CACHE = "rig-log-share-target";
  const SHARE_TARGET_KEY = "pending";
  let partnerShareBusy = false;
  async function consumeSharedTargetFile() {
    if (!("caches" in window)) return null;
    try {
      const cache = await caches.open(SHARE_TARGET_CACHE);
      const res = await cache.match(SHARE_TARGET_KEY);
      if (!res) return null;
      await cache.delete(SHARE_TARGET_KEY);
      const buf = await res.arrayBuffer();
      let name = "rig-log-share.json";
      try { name = decodeURIComponent(res.headers.get("X-Filename") || name); } catch (e) { /* keep default */ }
      return new File([buf], name, { type: res.headers.get("Content-Type") || "application/json" });
    } catch (e) {
      return null;
    }
  }
  async function maybeConsumePartnerShare() {
    if (partnerShareBusy) return;
    partnerShareBusy = true;
    try {
      const params = new URLSearchParams(location.search);
      const flagged = params.get("partner-import") === "1" || params.get("share-target") === "1";
      const file = await consumeSharedTargetFile();
      if (flagged && (location.search || "").length > 1) {
        try { history.replaceState(null, "", location.pathname + (location.hash || "")); } catch (e) { /* ignore */ }
      }
      if (file) await importJSONFile(file, { mode: "merge" });
    } catch (e) {
      console.error(e);
    } finally {
      partnerShareBusy = false;
    }
  }

  function exportServicesCSV() {
    const rows = [["Date", "Equipment", "Title", "Cost", "Mileage", "Hours", "Notes"]];
    [...state.services].sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
      rows.push([s.date, eqName(s.equipmentId), s.title, s.cost, s.mileage ?? "", s.hours ?? "", s.notes || ""]);
    });
    Export.downloadCSV("rig-log-services.csv", rows);
  }

  async function doReport(kind) {
    if (!fleetOn() && kind !== "csv-settings") {
      toast("Reports are a Fleet feature.");
      go("#/upgrade");
      return;
    }
    const sel = document.getElementById("report-eq");
    const eqId = sel ? sel.value : "";
    const rep = reportRows(eqId);
    const stamp = todayStr();
    const base = "rig-log-report-" + (eqId ? eqName(eqId).replace(/\s+/g, "-") : "all") + "-" + stamp;
    if (kind === "print") { window.print(); return; }
    if (kind === "pdf") {
      Export.downloadPDF(base + ".pdf", { title: "Rig Log — " + rep.title, lines: rep.lines, footer: prettyDate(stamp) });
      return;
    }
    if (kind === "csv") {
      Export.downloadCSV(base + ".csv", rep.svcSheet.concat([[]], [["FUEL"]], rep.fuelSheet));
      return;
    }
    if (kind === "xlsx") {
      await Export.downloadXLSX(base + ".xlsx", [
        { name: "Services", rows: rep.svcSheet },
        { name: "Fuel", rows: rep.fuelSheet },
        { name: "Summary", rows: [["Equipment", rep.title], ["Services total", rep.svcTotal], ["Fuel total", rep.fuelTotal], ["Grand total", rep.svcTotal + rep.fuelTotal]] },
      ]);
    }
  }

  /* ---------------- notifications ---------------- */
  function attentionKey() {
    const o = activeReminders().filter((r) => reminderStatus(r).overdue).length;
    const s = activeReminders().filter((r) => reminderStatus(r).soon).length;
    return todayStr() + ":" + o + ":" + s;
  }

  // Call this from the tap handler, before any await. Browsers hide the
  // permission prompt if requestPermission runs after an async gap.
  // Supports both the callback form and the promise form.
  function requestNotificationPermission() {
    if (typeof Notification === "undefined") {
      return Promise.resolve({ supported: false, permission: "unsupported" });
    }
    const current = Notification.permission;
    if (current === "granted") {
      return Promise.resolve({ supported: true, permission: "granted" });
    }
    if (current === "denied") {
      return Promise.resolve({ supported: true, permission: "denied", alreadyDenied: true });
    }
    return new Promise((resolve) => {
      let settled = false;
      const finish = (permission) => {
        if (settled) return;
        settled = true;
        const perm = permission || (typeof Notification !== "undefined" ? Notification.permission : "denied");
        resolve({ supported: true, permission: perm });
      };
      try {
        const maybe = Notification.requestPermission(finish);
        if (maybe && typeof maybe.then === "function") {
          maybe.then(finish, () => finish(Notification.permission));
        }
      } catch (err) {
        try {
          const maybe = Notification.requestPermission();
          if (maybe && typeof maybe.then === "function") maybe.then(finish, () => finish(Notification.permission));
          else finish(Notification.permission);
        } catch (err2) {
          finish(typeof Notification !== "undefined" ? Notification.permission : "denied");
        }
      }
    });
  }

  async function showSystemNotification(title, body) {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const icon = new URL("icons/icon-192.png", document.baseURI).href;
    const opts = { body, icon };
    if (navigator.serviceWorker) {
      try {
        let reg = typeof navigator.serviceWorker.getRegistration === "function"
          ? await navigator.serviceWorker.getRegistration()
          : null;
        if (!reg && navigator.serviceWorker.controller) {
          reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise((_, reject) => setTimeout(() => reject(new Error("sw timeout")), 1500)),
          ]);
        }
        if (reg && typeof reg.showNotification === "function") {
          await reg.showNotification(title, opts);
          return;
        }
      } catch (e) { /* fall through to the page Notification API */ }
    }
    try { new Notification(title, opts); } catch (e) { /* Android Chrome throws Illegal constructor */ }
  }

  async function checkNotifications() {
    if (!state.settings.notifyEnabled) return;
    const overdue = activeReminders().filter((r) => reminderStatus(r).overdue);
    const todayDue = activeReminders().filter((r) => r.dueDate === todayStr());
    if (!overdue.length && !todayDue.length) return;
    const key = attentionKey();
    if (state.settings.lastNotifyKey === key) return;
    const body = (overdue.length ? overdue.length + " overdue" : "") + (overdue.length && todayDue.length ? ", " : "") + (todayDue.length ? todayDue.length + " due today" : "");
    const bannerHost = document.getElementById("main");
    if (bannerHost && !bannerHost.querySelector("[data-notify-banner]")) {
      const b = document.createElement("div");
      b.className = "banner";
      b.dataset.notifyBanner = "1";
      b.textContent = "Reminders: " + body + ".";
      bannerHost.insertBefore(b, bannerHost.firstChild);
    }
    await showSystemNotification("Rig Log", body);
    state.settings.lastNotifyKey = key;
    await save(); // background; the red notice shows if this fails
  }

  async function enableNotify(message, duration) {
    const snapOn = snapshotState();
    state.settings.notifyEnabled = true;
    if (!(await commit(snapOn))) { render(); return; }
    toast(message, duration);
    render();
    checkNotifications();
  }

  async function toggleNotify(permissionRequest) {
    if (state.settings.notifyEnabled) {
      const snap = snapshotState();
      state.settings.notifyEnabled = false;
      if (!(await commit(snap))) { render(); return; }
      toast("Notifications off.");
      render();
      return;
    }
    // permissionRequest must already have been started in the tap handler
    const info = permissionRequest ? await permissionRequest : await requestNotificationPermission();
    if (info.permission === "granted") {
      await enableNotify("Notifications on while the app is open.");
      return;
    }
    if (!info.supported) {
      const msg = (typeof isIOS === "function" && isIOS() && !isStandalone())
        ? "To get phone notifications on iPhone, add Rig Log to your Home Screen first. The in-app reminder banner will still work while the app is open."
        : "This browser can't show phone notifications. The in-app reminder banner will still work while the app is open.";
      await enableNotify(msg, 8000);
      return;
    }
    if (info.alreadyDenied) {
      toast("Notifications are blocked for this site. In your browser's site settings, allow notifications for Rig Log, then try again.", 8000);
      render();
      return;
    }
    toast("Notifications were blocked. You can allow them later in your browser's site settings.", 8000);
    render();
  }

  /* ---------------- events ---------------- */
  const BUSY_DISABLE = new Set(["complete-reminder", "quick-service", "delete-equipment", "delete-service", "delete-reminder",
    "delete-task", "task-done", "task-reopen", "delete-fuel", "remove-media", "load-sample", "reset-data", "clear-license", "buy", "add-equipment", "delete-member"]);
  function onClick(ev) {
    const nav = ev.target.closest("[data-nav]");
    if (nav) {
      ev.preventDefault();
      const href = nav.getAttribute("data-nav");
      if (href) go(href);
      return;
    }
    const btn = ev.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");
    const id = btn.getAttribute("data-id");
    // Ignore repeat taps on a button whose action is still running.
    if (btn.dataset.busy === "1") { ev.preventDefault(); return; }
    // Request notification permission in this same tap, before any await,
    // otherwise the browser will not show the allow/block prompt.
    let notifyPermission = null;
    if (action === "toggle-notify" && !state.settings.notifyEnabled) {
      notifyPermission = requestNotificationPermission();
    }
    btn.dataset.busy = "1";
    if (BUSY_DISABLE.has(action)) btn.disabled = true;
    Promise.resolve(handleAction(action, id, btn, ev, notifyPermission)).catch((err) => {
      console.error(err);
      showSaveError(err);
    }).finally(() => {
      delete btn.dataset.busy;
      if (btn.isConnected) btn.disabled = false;
    });
  }

  async function handleAction(action, id, btn, ev, notifyPermission) {
    ev.preventDefault();
    switch (action) {
      case "back":
        history.length > 1 ? history.back() : go("#/");
        break;
      case "toggle-theme": {
        const snap = snapshotState();
        state.settings.darkMode = !state.settings.darkMode;
        applyTheme();
        await commit(snap); // rolls the theme back too if the save fails
        render();
        break;
      }
      case "dismiss-save-error": {
        const el = document.getElementById("save-error");
        if (el) el.remove();
        break;
      }
      case "open-media":
      case "open-file":
        await openFile(btn.getAttribute("data-file-id"));
        break;
      case "download-file":
        await downloadFile(btn.getAttribute("data-file-id"), btn.getAttribute("data-name"));
        break;
      case "remove-media": {
        const kind = btn.getAttribute("data-owner-kind");
        const ownerId = btn.getAttribute("data-owner-id");
        const fid = btn.getAttribute("data-file-id");
        const owner = kind === "svc" ? findService(ownerId) : findEq(ownerId);
        if (!owner) break;
        if (!confirm("Remove this file from the log?")) return;
        const snap = snapshotState();
        owner.photos = (owner.photos || []).filter((m) => m.id !== fid);
        owner.documents = (owner.documents || []).filter((m) => m.id !== fid);
        if (!(await commit(snap))) break;
        await deleteFiles([fid]);
        const item = btn.closest(".media-item");
        if (item) item.remove();
        toast("File removed.");
        break;
      }
      case "decode-vin": {
        const form = btn.closest("form");
        await decodeVinFromForm(form, "button");
        break;
      }
      case "add-equipment":
        if (!canAddEquipment()) { toast("That is the asset limit on your plan."); go("#/upgrade"); }
        else go("#/equipment/new");
        break;
      case "delete-equipment": {
        if (!confirm("Delete this equipment and leave its history unassigned?")) return;
        const snap = snapshotState();
        const gone = fileIdsOf(state.equipment.filter((e) => e.id === id));
        state.equipment = state.equipment.filter((e) => e.id !== id);
        if (!(await commit(snap))) break;
        await deleteFiles(gone);
        toast("Deleted.");
        go("#/equipment");
        break;
      }
      case "delete-service": {
        if (!confirm("Delete this service?")) return;
        const snap = snapshotState();
        const gone = fileIdsOf(state.services.filter((s) => s.id === id));
        state.services = state.services.filter((s) => s.id !== id);
        if (!(await commit(snap))) break;
        await deleteFiles(gone);
        toast("Deleted."); go("#/services");
        break;
      }
      case "delete-reminder": {
        if (!confirm("Delete this reminder?")) return;
        const snap = snapshotState();
        state.reminders = state.reminders.filter((r) => r.id !== id);
        if (!(await commit(snap))) break;
        toast("Deleted."); go("#/reminders");
        break;
      }
      case "delete-task": {
        if (!confirm("Delete this task?")) return;
        const snap = snapshotState();
        state.tasks = state.tasks.filter((t) => t.id !== id);
        if (!(await commit(snap))) break;
        toast("Deleted."); go("#/tasks");
        break;
      }
      case "delete-fuel": {
        if (!confirm("Delete this fill-up?")) return;
        const snap = snapshotState();
        state.fuel = state.fuel.filter((f) => f.id !== id);
        if (!(await commit(snap))) break;
        toast("Deleted.");
        if (parseRoute().param === id) go("#/fuel"); else render();
        break;
      }
      case "complete-reminder":
        await completeReminder(id, true);
        break;
      case "quick-service": {
        const r = findReminder(id);
        if (r) go("#/services/new?equipmentId=" + encodeURIComponent(r.equipmentId) + "&title=" + encodeURIComponent(r.title) + "&reminderId=" + encodeURIComponent(r.id));
        break;
      }
      case "load-sample":
        await loadSample(false);
        break;
      case "ob-fill-row": {
        const box = document.querySelector(".fill-rows");
        if (!box) break;
        const n = box.querySelectorAll("[data-fill-row]").length;
        if (n >= 12) { toast("That's plenty for a start. Save these, then add more from the fuel log."); break; }
        box.insertAdjacentHTML("beforeend", fillRowHtml(n));
        const added = box.querySelectorAll("[data-fill-row]")[n];
        const first = added && added.querySelector("input");
        if (first) first.focus();
        break;
      }
      case "ob-skip-fuel": {
        obSkipFuel(id);
        const next = btn.getAttribute("data-next");
        if (next) go(next);
        else if (parseRoute().name === "start") go(id && findEq(id) ? hrefEq(id) : "#/");
        else renderKeepScroll();
        break;
      }
      case "ob-skip-reminder":
        obSet({ skipReminder: true });
        go(btn.getAttribute("data-next") || "#/");
        break;
      case "ob-skip-asset":
        obSet({ skipAsset: true });
        renderKeepScroll();
        break;
      case "ob-hide-checklist":
        obSet({ hideChecklist: true });
        renderKeepScroll();
        break;
      case "ob-add-asset": {
        const cat = CATS.includes(btn.getAttribute("data-category")) ? btn.getAttribute("data-category") : "Other";
        const name = String(btn.getAttribute("data-name") || cat).slice(0, 80);
        if (!canAddEquipment()) {
          // Existing upgrade path: the same Upgrade screen (plans show the trial and money-back guarantee).
          const lim = limits();
          toast(lim.label + " covers " + plural(lim.assets, "asset") + ". " + morePlansLabel() + " adds your " + name.toLowerCase() + ".", 5000);
          go("#/upgrade");
          break;
        }
        const snap = snapshotState();
        const e = { id: uid(), name, category: cat, year: "", make: "", model: "", bodyType: "", vin: "", vinAutofill: {},
          mileage: null, hours: null, notes: "", photos: [], documents: [], createdAt: Date.now(), updatedAt: Date.now() };
        state.equipment.push(e);
        if (!(await commit(snap))) break;
        obSet({ skipAsset: true });
        toast(name + " added. Fill in what you know.", 3500);
        go("#/equipment/" + e.id + "/edit");
        break;
      }
      case "check-update": {
        if (!Updates) break;
        const s = await Updates.check("manual");
        if (s.state === "uptodate") toast("You have the latest version (v" + APP_VERSION + ").");
        else if (s.state === "ready") toast("A new version is ready. Tap Update.");
        else toast(updateStatusText(s), 4000);
        break;
      }
      case "apply-update": { if (Updates) Updates.applyUpdate(); break; }
      case "whats-new": {
        if (!Updates || !(await Updates.showWhatsNew())) toast("No release notes to show right now.");
        break;
      }
      case "ob-restart": {
        obReset();
        obSet({ restartedAt: Date.now() });
        if (!state.equipment.length) { toast("Add your rig to start the guide."); go("#/equipment/new"); break; }
        const e = state.equipment.find(takesFuel);
        go(e ? startHref("fuel", { eq: e.id, flow: 1 }) : startHref("reminder", { flow: 1 }));
        break;
      }
      case "dismiss-trial": {
        const lic = state.settings.license;
        if (!lic) break;
        const snap = snapshotState();
        lic.trialNoticeDismissed = true;
        await commit(snap);
        renderKeepScroll();
        break;
      }
      case "export-json": await exportJSON(); break;
      case "import-json": {
        const inp = document.getElementById("import-file");
        if (inp) inp.click();
        break;
      }
      case "share-partner": await shareWithPartner(); break;
      case "share-riglog": if (window.RigShare) window.RigShare.openManualShare(); break;
      case "share-become-partner":
      case "share-manage-partner": if (window.RigShare) window.RigShare.openPartner(); break;
      case "import-partner": {
        const inp = document.getElementById("import-partner-file");
        if (inp) inp.click();
        break;
      }
      case "export-svc-csv": exportServicesCSV(); break;
      case "export-ics": {
        const evs = calendarEvents(addDays(todayStr(), -30), addDays(todayStr(), 365));
        Export.downloadICS("rig-log.ics", evs, "Rig Log");
        toast("Calendar file saved.");
        break;
      }
      case "cal-prev":
        calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1);
        calSelected = null;
        render();
        break;
      case "cal-next":
        calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
        calSelected = null;
        render();
        break;
      case "cal-today":
        calCursor = new Date();
        calSelected = todayStr();
        render();
        scrollCalPanel();
        break;
      case "cal-close":
        calSelected = null;
        renderKeepScroll();
        break;
      case "cal-day": {
        const date = btn.getAttribute("data-date");
        calSelected = calSelected === date ? null : date;
        renderKeepScroll();
        const again = document.querySelector('.cal-day[data-date="' + date + '"]');
        if (again) again.focus({ preventScroll: true });
        if (calSelected) scrollCalPanel();
        break;
      }
      case "toggle-notify":
        await toggleNotify(notifyPermission);
        break;
      case "clear-license":
        if (!confirm("Clear the license and return to the Free plan?")) return;
        {
          const snap = snapshotState();
          state.settings.license = emptyState().settings.license;
          if (!(await commit(snap))) { render(); break; }
        }
        toast("Back to Free.");
        render();
        break;
      case "reset-data":
        if (!confirm("Delete all equipment, services, and logs on this device? The license is kept.")) return;
        {
          const snap = snapshotState();
          const oldFiles = allFileIds();
          const lic = state.settings.license;
          const dark = state.settings.darkMode;
          state = emptyState();
          state.settings.license = lic;
          state.settings.darkMode = dark;
          if (!(await commit(snap))) { render(); break; }
          await deleteFiles(oldFiles);
          try { await fileClear(); } catch (e) { /* ignore */ }
        }
        toast("Data cleared.");
        go("#/");
        break;
      case "buy": {
        if (playMode()) break; // no checkout in the Play build
        const tier = btn.getAttribute("data-tier");
        const plan = btn.getAttribute("data-plan");
        if (window.RigStats) window.RigStats.track("buy_" + tier);
        const res = await Commerce.purchaseLicense(tier, plan);
        if (!res.ok) toast("Checkout is not configured yet.");
        else toast("Opened the checkout page.");
        break;
      }
      case "delete-member": {
        const snap = snapshotState();
        state.settings.team = (state.settings.team || []).filter((m) => m.id !== id);
        await commit(snap);
        render();
        break;
      }
      case "task-done": {
        const form = btn.closest("form");
        if (form && (await saveTaskEdits(form, { status: "done" }))) { toast("Task marked done."); go("#/tasks"); }
        break;
      }
      case "task-reopen": {
        const form = btn.closest("form");
        if (form && (await saveTaskEdits(form, { status: "todo" }))) { toast("Task reopened."); render(); }
        break;
      }
      case "install-app": {
        const ev = deferredInstall;
        if (!ev) { render(); break; }
        deferredInstall = null;
        try { await ev.prompt(); await ev.userChoice; } catch (e) { /* user closed it */ }
        render();
        break;
      }
      case "dismiss-install":
        try { localStorage.setItem("riglog-install-dismissed", "1"); } catch (e) { /* ignore */ }
        render();
        break;
      case "toast-action": {
        const act = toastAction;
        toastInfo = null; toastAction = null; paintToast();
        if (act && act.run) await act.run();
        break;
      }
      case "report-print": await doReport("print"); break;
      case "report-pdf": await doReport("pdf"); break;
      case "report-xlsx": await doReport("xlsx"); break;
      case "report-csv": await doReport("csv"); break;
      case "download-qr": {
        const e = findEq(id);
        if (!e || !QR) return;
        const canvas = QR.drawCanvas(equipmentQrText(e), { scale: 8, margin: 4 });
        canvas.toBlob((blob) => Export.download((e.name || "equipment") + "-qr.png", blob));
        break;
      }
      case "chk-toggle": {
        if (id) toggleChecklistItem(id);
        break;
      }
      case "chk-filter": {
        chkFilter = btn.getAttribute("data-filter") || "all";
        renderKeepScroll();
        break;
      }
      case "chk-clear-search": {
        chkQuery = "";
        renderKeepScroll();
        const inp = document.getElementById("chk-search");
        if (inp) inp.focus();
        break;
      }
      case "chk-toggle-sec": {
        const sec = btn.getAttribute("data-sec");
        if (!sec) break;
        if (chkCollapsed.has(sec)) chkCollapsed.delete(sec);
        else chkCollapsed.add(sec);
        const card = btn.closest(".chk-section");
        if (card) {
          const col = chkCollapsed.has(sec);
          card.classList.toggle("collapsed", col);
          btn.setAttribute("aria-expanded", col ? "false" : "true");
        }
        break;
      }
      case "chk-toggle-all": {
        const secs = checklistData().sections;
        const allCol = secs.length > 0 && secs.every((s) => chkCollapsed.has(s));
        chkCollapsed.clear();
        if (!allCol) secs.forEach((s) => chkCollapsed.add(s));
        renderKeepScroll();
        break;
      }
      case "chk-reset": {
        const rigKey = activeChecklistRigId();
        const checkedMap = checklistCheckedMap(rigKey);
        const count = Object.keys(checkedMap).length;
        if (!count) break;
        const label = rigKey === "general" ? "this checklist" : (eqName(rigKey) || "this rig");
        if (!confirm(`Reset ${count} checked ${count === 1 ? "item" : "items"} for ${label}? Your Reminders and Service logs will not be affected.`)) break;
        checklistStore.byRig[rigKey] = {};
        saveChecklist();
        renderKeepScroll();
        toast("Checklist reset.");
        break;
      }
      case "chk-add-reminder": {
        const item = checklistItemById(id);
        if (!item) break;
        if (!state.equipment.length) {
          toast("Add your rig first to save reminders.", 5000, { label: "Add rig", run: () => go("#/equipment/new") });
          break;
        }
        const rigId = activeChecklistRigId();
        const existing = findChecklistReminder(item, rigId);
        if (existing) {
          go("#/reminders/" + existing.id);
          break;
        }
        const snap = snapshotState();
        state.reminders.push(buildReminderFromChecklistItem(item, rigId));
        if (!(await commit(snap))) break;
        renderKeepScroll();
        toast(`Added "${item.title}" to Reminders.`, 4500, { label: "View", run: () => go("#/reminders") });
        break;
      }
      case "chk-load-pack": {
        const pack = checklistData().packs.find((p) => p.id === id);
        if (!pack) break;
        if (!hasPaidPlan()) {
          openPackUpgradeModal(pack);
          break;
        }
        if (!state.equipment.length) {
          toast("Add your rig first to load a reminder pack.", 5000, { label: "Add rig", run: () => go("#/equipment/new") });
          break;
        }
        const rigId = activeChecklistRigId();
        const toAdd = [];
        pack.items.forEach((itemId) => {
          const item = checklistItemById(itemId);
          if (item && !findChecklistReminder(item, rigId)) {
            toAdd.push(buildReminderFromChecklistItem(item, rigId));
          }
        });
        if (!toAdd.length) {
          toast(`All ${pack.items.length} checks from ${pack.name} are already in Reminders.`, 3500, { label: "View", run: () => go("#/reminders") });
          break;
        }
        const snap = snapshotState();
        toAdd.forEach((r) => state.reminders.push(r));
        if (!(await commit(snap))) break;
        renderKeepScroll();
        toast(`Added ${toAdd.length} ${toAdd.length === 1 ? "reminder" : "reminders"} from ${pack.name}.`, 5000, { label: "View", run: () => go("#/reminders") });
        break;
      }
      case "chk-close-upgrade":
        closePackUpgradeModal();
        break;
      case "chk-go-upgrade":
        closePackUpgradeModal();
        go("#/upgrade");
        break;
      default:
        break;
    }
  }

  async function onSubmit(ev) {
    const form = ev.target.closest("form");
    if (!form) return;
    ev.preventDefault();
    // One save at a time per form: repeat taps while a save is running are ignored.
    if (form.dataset.busy === "1") return;
    form.dataset.busy = "1";
    if (!form.dataset.token) form.dataset.token = uid(); // new records use this as their id, so a repeat can never add a second one
    const submitBtns = [...form.querySelectorAll('[type="submit"]')];
    submitBtns.forEach((b) => { b.disabled = true; });
    const kind = form.getAttribute("data-form");
    try {
      if (kind === "equipment") await addEquipmentFromForm(form);
      else if (kind === "service") await addServiceFromForm(form);
      else if (kind === "reminder") await addReminderFromForm(form);
      else if (kind === "task") await addTaskFromForm(form);
      else if (kind === "fuel") await addFuelFromForm(form);
      else if (kind === "fuel-batch") await addFuelBatchFromForm(form);
      else if (kind === "redeem") await redeemFromForm(form);
      else if (kind === "analytics-range") {
        const fd = new FormData(form);
        analyticsRange = { from: String(fd.get("from") || analyticsRange.from), to: String(fd.get("to") || analyticsRange.to) };
        render();
      } else if (kind === "team-add") {
        if (!fleetOn()) { go("#/upgrade"); return; }
        if ((state.settings.team || []).length >= 4) { toast("Team is limited to 4 names."); return; }
        const name = String(new FormData(form).get("name") || "").trim();
        if (!name) return;
        const snap = snapshotState();
        state.settings.team = state.settings.team || [];
        state.settings.team.push({ id: uid(), name });
        await commit(snap);
        render();
      }
    } catch (err) {
      console.error(err);
      if (["equipment", "service", "reminder", "task", "fuel", "fuel-batch", "redeem", "team-add"].includes(kind)) showSaveError(err);
      else toast(err.message || "Could not save that.", 5000);
    } finally {
      delete form.dataset.busy;
      submitBtns.forEach((b) => { if (b.isConnected) b.disabled = false; });
    }
  }

  // "Remind by" decides which due field is shown. The fields that no longer apply are hidden and emptied,
  // so a leftover default date can't stick to a mileage or hours reminder.
  function applyReminderType(form) {
    const sel = form.querySelector('select[name="type"]');
    if (!sel) return;
    const type = sel.value;
    form.querySelectorAll("[data-rtype]").forEach((box) => {
      const show = box.getAttribute("data-rtype") === type;
      box.hidden = !show;
      if (!show) box.querySelectorAll("input").forEach((i) => { i.value = ""; });
    });
    const d = form.querySelector('input[name="dueDate"]');
    if (type === "date" && d && !d.value) d.value = addDays(todayStr(), 30);
  }

  function onChange(ev) {
    const af = ev.target && ev.target.closest ? ev.target.closest('form[data-autosave="1"]') : null;
    if (af && ev.target.name) {
      const statusChanged = ev.target.name === "status";
      saveTaskEdits(af).then((ok) => { if (ok && statusChanged && af.isConnected) render(); });
    }
    if (ev.target && ev.target.name === "obEq") {
      go(startHref("fuel", { eq: ev.target.value, flow: ev.target.getAttribute("data-flow") === "1" ? 1 : "" }));
      return;
    }
    if (ev.target && ev.target.name === "type" && ev.target.closest && ev.target.closest('form[data-form="reminder"]')) {
      applyReminderType(ev.target.closest("form"));
    }
    if (ev.target && ev.target.id === "import-file" && ev.target.files && ev.target.files[0]) {
      const picked = ev.target.files[0];
      ev.target.value = "";
      importJSONFile(picked);
    }
    if (ev.target && ev.target.id === "import-partner-file" && ev.target.files && ev.target.files[0]) {
      const picked = ev.target.files[0];
      ev.target.value = "";
      importJSONFile(picked, { mode: "merge" });
    }
    if (ev.target && ev.target.id === "chk-rig-select") {
      checklistStore.selectedRigId = ev.target.value;
      saveChecklist();
      renderKeepScroll();
      return;
    }
    if (ev.target && ev.target.id === "report-eq") {
      const main = document.getElementById("main");
      const body = viewReports();
      // re-render reports with selected eq: temporarily use select after render is heavy; just rebuild preview
      const eqId = ev.target.value;
      const rep = reportRows(eqId);
      const preview = document.getElementById("report-preview");
      if (preview) {
        preview.innerHTML = `<h3>${esc(rep.title)}</h3><p class="small muted">Services ${money(rep.svcTotal)} · Fuel ${money(rep.fuelTotal)} · Total ${money(rep.svcTotal + rep.fuelTotal)}</p>
          <table><thead><tr><th>Date</th><th>Equipment</th><th>Item</th><th>Cost</th></tr></thead><tbody>${
            rep.services.map((s) => `<tr><td>${esc(s.date)}</td><td>${esc(eqName(s.equipmentId))}</td><td>${esc(s.title)}</td><td>${money(s.cost)}</td></tr>`).join("") +
            rep.fuel.map((f) => `<tr><td>${esc(f.date)}</td><td>${esc(eqName(f.equipmentId))}</td><td>Fuel ${fmtGal(f.gallons)} gal · ${esc(fillTypeLabel(f))}</td><td>${money(f.cost)}</td></tr>`).join("")
          }</tbody></table>`;
      }
      void main; void body;
    }
  }

  /* ---------------- boot ---------------- */
  window.__rigLog = {
    getState: () => state,
    setState: (s) => { state = s; },
    getLimits: () => limits(),
    currentTier, syncName, syncFeature,
    licenseInfo,
    redeem: async (code) => {
      const result = await Commerce.redeemCode(code);
      if (result.ok) {
        const snap = snapshotState();
        state.settings.license = licenseFromResult(result, code);
        const saved = await commit(snap);
        if (saved) render();
        return Object.assign({}, result, { saved });
      }
      return result;
    },
    canAddEquipment,
    purchaseLicense: Commerce.purchaseLicense,
    save, load, render, todayStr, go,
    getFileBlob, migrateInlineFiles,
    shareFilename, canShareFiles, shareWithPartner, importJSONFile, mergePartnerData, buildBackupCopy, maybeConsumePartnerShare,
    yearlyPerMonth, yearlyOffPercent, moneyAbout, money, trialPhrase, refundPhrase, trialLine,
    trialNotice, obGet, obMissing, mpgFor, fuelSummary,
  };

  async function boot() {
    if (Updates) {
      // Start update checks first so a slow storage open can never keep the app from updating.
      Updates.init({ version: APP_VERSION, isFormDirty: formIsDirty });
      Updates.onChange((s) => {
        const el = document.getElementById("update-status");
        if (el) el.textContent = updateStatusText(s);
        const row = document.querySelector("#version-card .btn-row");
        if (row && s.state === "ready" && !row.querySelector('[data-action="apply-update"]')) {
          // Add the button in place; re-drawing the page could wipe something typed on this screen.
          const b = document.createElement("button");
          b.className = "btn small"; b.setAttribute("data-action", "apply-update"); b.textContent = "Update now";
          row.insertBefore(b, row.firstChild);
        }
      });
    }
    idb = await openDB();
    await load();
    const hadShareData = state.equipment.length + state.services.length + state.reminders.length + state.tasks.length + state.fuel.length > 0;
    await loadChecklistAsync();
    applyTheme();
    if (window.RigShare) window.RigShare.init({ toast, isBlocked: formIsDirty, hadData: hadShareData });
    if (window.RigStats) window.RigStats.countLaunch(isStandalone());
    try {
      if (window.RigSyncUI) await window.RigSyncUI.init({ getState: () => state, save, render, toast, tier: currentTier, QR, confirm: (m) => window.confirm(m),
        idbGet: (k) => idbGet(k), idbSet: (k, v) => idbSet(k, v), hasStorage: () => !!idb, baseUrl: document.baseURI });
    } catch (e) { console.error(e); }
    try {
      if (window.RigBackupUI) await window.RigBackupUI.init({ getState: () => state, render, toast, tier: currentTier, QR, confirm: (m) => window.confirm(m),
        idbGet: (k) => idbGet(k), idbSet: (k, v) => idbSet(k, v), hasStorage: () => !!idb, baseUrl: document.baseURI,
        getFileBlob, applyRestore: replaceAllData, appVersion: APP_VERSION,
        hasData: () => state.equipment.length + state.services.length + state.reminders.length + state.tasks.length + state.fuel.length > 0 });
    } catch (e) { console.error(e); }
    try { await migrateInlineFiles(); } catch (e) { console.error(e); }
    requestPersistentStorage();
    render();
    if (Updates) {
      const hasData = state.equipment.length + state.services.length + state.reminders.length + state.tasks.length + state.fuel.length > 0 || !!localStorage.getItem(OB_KEY);
      Updates.maybeShowWhatsNew({ hasData }).catch(() => {});
    }
    await maybeConsumePartnerShare();
    await maybeReverify();
    render();
    checkNotifications();
    setInterval(checkNotifications, 10 * 60 * 1000);
  }

  window.addEventListener("hashchange", () => render());
  window.addEventListener("online", () => { maybeReverify().then(() => render()); });
  window.addEventListener("pageshow", () => { maybeConsumePartnerShare(); });
  function onInput(ev) {
    const t = ev.target;
    if (t && t.id === "chk-search") {
      chkQuery = t.value || "";
      const rigKey = activeChecklistRigId();
      const wrap = document.getElementById("chk-list-wrap");
      if (wrap) wrap.innerHTML = renderChecklistSectionsHtml(rigKey);
      const data = checklistData();
      const total = data.items.length;
      const matchingCount = data.items.filter(matchesChecklistFilters).length;
      const statusEl = document.getElementById("chk-filter-status");
      if (statusEl) {
        statusEl.textContent = (chkFilter !== "all" || chkQuery.trim())
          ? `Showing ${matchingCount} of ${total} checks`
          : `All ${total} checks across ${data.sections.length} sections · saved offline`;
      }
      return;
    }
    if (t && t.closest && t.closest('form[data-form="redeem"]')) {
      const el = document.getElementById("redeem-error");
      if (el) el.hidden = true;
    }
    if (!t || !t.name) return;
    const form = t.closest('form[data-form="equipment"]');
    if (!form) return;
    if (t.name === "vin") {
      const next = normalizeVin(t.value).slice(0, 17);
      if (t.value !== next) t.value = next;
      lastDecodedVin = "";
      return;
    }
    if (VIN_FILL_FIELDS.indexOf(t.name) >= 0 && t.getAttribute("data-autofilled") === "1") {
      t.removeAttribute("data-autofilled");
    }
  }

  function onFocusOut(ev) {
    const t = ev.target;
    if (!t || t.name !== "vin") return;
    const form = t.closest('form[data-form="equipment"]');
    if (form) decodeVinFromForm(form, "blur");
  }

  document.addEventListener("click", onClick);
  document.addEventListener("submit", onSubmit);
  document.addEventListener("change", onChange);
  document.addEventListener("input", onInput);
  document.addEventListener("focusout", onFocusOut);
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstall = e;
    if (window.RigStats && typeof window.RigStats.countInstallOffered === "function") window.RigStats.countInstallOffered();
    if (document.getElementById("main")) render();
  });
  window.addEventListener("appinstalled", () => {
    deferredInstall = null;
    if (window.RigStats) {
      if (typeof window.RigStats.trackInstall === "function") window.RigStats.trackInstall();
      else window.RigStats.track("install");
    }
    if (document.getElementById("main")) render();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
