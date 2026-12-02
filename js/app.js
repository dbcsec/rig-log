/* Rig Log — local-first RV-friendly maintenance tracker */
(function () {
  const CONFIG = window.RIG_CONFIG;
  const License = window.RigLicense;
  const Commerce = window.RigCommerce;
  const Export = window.RigExport;
  const QR = window.RigQR;

  const CATS = ["RV", "Car", "Truck", "Trailer", "Generator", "Heavy Equipment", "Other"];
  const STATE_KEY = "riglog-state";
  const DB_NAME = "rig-log";
  const DB_STORE = "kv";
  const DUE_SOON_DAYS = 14;
  const DUE_SOON_MILES = 500;
  const DUE_SOON_HOURS = 25;
  const TABS = [
    { id: "home", href: "#/", label: "Home", icon: "home" },
    { id: "equipment", href: "#/equipment", label: "Rigs", icon: "rigs" },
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
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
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
  let idb = null;
  function openDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }
  function idbGet(key) {
    return new Promise((resolve) => {
      if (!idb) return resolve(undefined);
      try {
        const r = idb.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(key);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => resolve(undefined);
      } catch (e) { resolve(undefined); }
    });
  }
  function idbSet(key, val) {
    return new Promise((resolve) => {
      if (!idb) return resolve(false);
      try {
        const tx = idb.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  }

  function emptyState() {
    return {
      version: 1,
      settings: {
        darkMode: false,
        notifyEnabled: false,
        lastNotifyKey: "",
        team: [],
        license: { tier: "free", source: null, key: "", productId: "", verifiedAt: 0, lastOnlineCheck: 0, lastError: "", revoked: false },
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
  let analyticsRange = { from: addDays(todayStr(), -180), to: todayStr() };
  let toastTimer = null;
  let deferredInstall = null;

  function licenseInfo() {
    return Commerce.effectiveLicense(state.settings.license, Date.now(), navigator.onLine);
  }
  function currentTier() { return licenseInfo().tier; }
  function limits() { return License.limits(currentTier()); }
  function canAddEquipment() {
    const n = state.equipment.length;
    const cap = limits().assets;
    return n < cap;
  }
  function fleetOn() { return !!limits().team; }

  async function save() {
    try { await idbSet(STATE_KEY, state); } catch (e) { /* ignore */ }
    try {
      const raw = JSON.stringify(state);
      if (raw.length < 3500000) localStorage.setItem(STATE_KEY, raw);
    } catch (e) {
      try {
        const slim = JSON.parse(JSON.stringify(state));
        (slim.equipment || []).forEach((x) => { x.photos = []; x.documents = []; });
        (slim.services || []).forEach((x) => { x.photos = []; x.documents = []; });
        localStorage.setItem(STATE_KEY, JSON.stringify(slim));
      } catch (e2) { /* ignore */ }
    }
  }

  async function load() {
    let data;
    try { data = await idbGet(STATE_KEY); } catch (e) { /* ignore */ }
    if (!data) {
      try { data = JSON.parse(localStorage.getItem(STATE_KEY) || "null"); } catch (e) { data = null; }
    }
    const base = emptyState();
    if (data && typeof data === "object") {
      state = Object.assign(base, data);
      state.settings = Object.assign(base.settings, data.settings || {});
      state.settings.license = Object.assign(base.settings.license, (data.settings || {}).license || {});
      state.settings.team = Array.isArray(state.settings.team) ? state.settings.team.slice(0, 4) : [];
      ["equipment", "services", "reminders", "tasks", "fuel"].forEach((k) => {
        if (!Array.isArray(state[k])) state[k] = [];
      });
    } else state = base;
    applyTheme();
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.settings.darkMode ? "dark" : "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.settings.darkMode ? "#121614" : "#14532d");
  }

  /* ---------------- media ---------------- */
  async function resizeImage(file, max = 1280, quality = 0.72) {
    if (!file || !String(file.type).startsWith("image/")) return null;
    const bmp = await createImageBitmap(file);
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
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { id: uid(), name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", dataUrl, addedAt: Date.now() };
  }
  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("Could not read that file."));
      r.readAsDataURL(file);
    });
  }
  async function readDocument(file, maxBytes = 2000000) {
    if (file.size > maxBytes) throw new Error("That file is larger than 2 MB.");
    const dataUrl = await readFileAsDataUrl(file);
    return { id: uid(), name: file.name, type: file.type || "application/octet-stream", dataUrl, addedAt: Date.now(), size: file.size };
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

  function mpgFor(fill, prev) {
    if (!fill || !prev) return null;
    if (fill.equipmentId !== prev.equipmentId) return null;
    const miles = (Number(fill.odometer) || 0) - (Number(prev.odometer) || 0);
    const gals = Number(fill.gallons) || 0;
    if (miles <= 0 || gals <= 0) return null;
    return miles / gals;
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
        ev.push({ id: r.id, date: d, title: r.title + " — " + eqName(r.equipmentId), kind: "reminder", status: st.status, description: st.text });
      }
    });
    state.tasks.filter((t) => t.dueDate && t.status !== "done").forEach((t) => {
      if ((!from || t.dueDate >= from) && (!to || t.dueDate <= to)) {
        ev.push({ id: t.id, date: t.dueDate, title: t.title, kind: "task", status: "ok", description: "Task" });
      }
    });
    state.services.forEach((s) => {
      if ((!from || s.date >= from) && (!to || s.date <= to)) {
        ev.push({ id: s.id, date: s.date, title: s.title + " — " + eqName(s.equipmentId), kind: "service", status: "ok", description: money(s.cost) });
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
  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  const TITLES = {
    home: "Rig Log", equipment: "Equipment", "equipment-new": "Add equipment", "equipment-edit": "Edit equipment",
    "equipment-detail": "Equipment", services: "Services", "service-new": "Log service", "service-detail": "Service",
    reminders: "Reminders", "reminder-new": "Add reminder", "reminder-edit": "Reminder",
    tasks: "Tasks", "task-new": "Add task", "task-edit": "Task",
    fuel: "Fuel", "fuel-new": "Log fill-up",
    queue: "Work queue", calendar: "Calendar", predictions: "Predictions", analytics: "Analytics",
    reports: "Reports", team: "Team", upgrade: "Upgrade", settings: "Settings", more: "More",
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
    return n;
  }

  function isTab(kind) { return ["home", "equipment", "queue", "calendar", "more"].includes(kind); }

  function headerTitle(kind, rt) {
    if (kind === "equipment-detail") return eqName(rt.param) || "Equipment";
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
    return rows.map((r) => `
      <div class="hbar"><div class="lab" title="${esc(r.label)}">${esc(r.label)}</div>
      <div class="track"><div class="fill" style="width:${Math.round((r.value / max) * 100)}%"></div></div>
      <div class="amt">${esc(r.disp != null ? r.disp : money(r.value))}</div></div>`).join("") || '<p class="muted small">No costs in this range.</p>';
  }

  function mediaList(photos, docs, prefix) {
    let html = '<div class="media-row">';
    (photos || []).forEach((p) => {
      html += `<img class="photo-thumb" src="${p.dataUrl}" alt="${esc(p.name)}" data-action="open-media" data-id="${p.id}"/>`;
    });
    html += "</div>";
    (docs || []).forEach((d) => {
      html += `<a class="doc-chip" href="${d.dataUrl}" download="${esc(d.name)}">${esc(d.name)}</a> `;
    });
    if (!(photos && photos.length) && !(docs && docs.length)) html += '<p class="muted small">No photos or documents yet.</p>';
    void prefix;
    return html;
  }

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
      return { label: e.name, value };
    }).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
    const recent = [...state.services].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
    const fuel = fuelLast30();
    const attention = workQueue().slice(0, 6);
    let licBanner = "";
    if (info.status === "grace") {
      licBanner = `<div class="banner">You are offline. Your ${esc(lim.label)} plan stays active during a short grace period. We will re-check the license when you are back online.</div>`;
    } else if (info.status === "expired") {
      licBanner = `<div class="banner danger">License could not be re-checked in time. Limits are back to Free until you go online or activate a key again. <button class="btn small ghost" data-nav="#/upgrade">Upgrade</button></div>`;
    } else if (info.status === "revoked") {
      licBanner = `<div class="banner danger">This license is no longer active. <button class="btn small ghost" data-nav="#/upgrade">See plans</button></div>`;
    }

    let body = licBanner;
    body += `<div class="row" style="margin-bottom:10px"><div class="chip">${esc(lim.label)} · ${lim.assets === Infinity ? "Unlimited" : lim.assets} asset${lim.assets === 1 ? "" : "s"}</div>
      <button class="btn small ghost" data-nav="#/upgrade">Upgrade</button></div>`;
    body += `<div class="cat-row">${chips}</div>`;
    body += `<div class="stat-grid">
      <div class="stat"><div class="lbl">This month</div><div class="val">${money(thisSpend)}</div><div class="sub">${deltaHtml}</div></div>
      <a class="stat stat-link ${overdueN ? "alert" : soonN ? "warn" : ""}" href="#/reminders" aria-label="Reminders: ${overdueN} overdue, ${soonN} due soon. Open reminders"><div class="lbl">Reminders</div><div class="val">${overdueN + soonN}</div><div class="sub">${overdueN} overdue · ${soonN} due soon</div></a>
      <a class="stat stat-link" href="#/tasks" aria-label="Open tasks: ${openTasks}. Open tasks"><div class="lbl">Open tasks</div><div class="val">${openTasks}</div><div class="sub">On the work queue</div></a>
      <a class="stat stat-link" href="#/equipment" aria-label="Equipment: ${state.equipment.length}. Open equipment"><div class="lbl">Equipment</div><div class="val">${state.equipment.length}</div><div class="sub">${lim.assets === Infinity ? "Unlimited plan" : `of ${lim.assets} on ${lim.label}`}</div></a>
    </div>`;
    body += `<div class="card"><h2>6-month cost trend</h2>${barChart(trend, keys.map(monthLabel))}</div>`;
    body += `<div class="card"><h2>Cost by equipment</h2>${byEq.length ? hbars(byEq) : '<p class="muted small">Log a service or fill-up to see this.</p>'}</div>`;
    body += `<div class="card"><h2>Recent services</h2>`;
    if (!recent.length) body += '<p class="muted small">No services logged yet.</p>';
    recent.forEach((s, i) => {
      body += `<button class="list-item" data-nav="#/services/${s.id}" style="${i === 0 ? "border-top:0;padding-top:0" : ""}">
        <div class="grow"><div class="name">${esc(s.title)}</div><div class="meta">${esc(eqName(s.equipmentId))} · ${prettyDate(s.date)}</div></div>
        <div class="strong num">${money(s.cost)}</div></button>`;
    });
    body += `</div>`;
    body += `<div class="card"><h2>Fuel last 30 days</h2>
      <div class="row"><div><div class="strong">${money(fuel.dollars)}</div><div class="meta muted small">${fmtNum(fuel.gallons, 1)} gallons</div></div>
      <button class="btn small secondary" data-nav="#/fuel">View fuel</button></div></div>`;
    body += `<div class="card"><div class="row"><h2 style="margin:0">Needs attention</h2><button class="btn small" data-nav="#/services/new">Log service</button></div>`;
    if (!attention.length) body += '<p class="muted small" style="margin-top:8px">You are caught up.</p>';
    attention.forEach((it) => {
      body += `<div class="q-item ${it.status}" style="margin-top:8px">
        <div class="grow"><div class="name">${esc(it.title)}</div><div class="meta">${esc(it.sub)}</div></div>
        <button class="btn small secondary" data-nav="${it.href}">View</button>
        ${it.kind === "reminder" ? `<button class="btn small" data-action="quick-service" data-id="${it.id}">Log</button>` : ""}
      </div>`;
    });
    body += `</div>`;
    if (!state.equipment.length) {
      body += emptyBlock("Start your log", "Add your RV, toad, or generator — or load a sample to look around.", "#/equipment/new", "Add equipment");
      body += `<button class="btn secondary block" data-action="load-sample">Load sample data</button>`;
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
      const photo = (e.photos && e.photos[0] && e.photos[0].dataUrl) || "";
      const sub = [e.year, e.make, e.model].filter(Boolean).join(" ");
      const meters = [e.mileage != null ? fmtNum(e.mileage) + " mi" : "", e.hours != null ? fmtNum(e.hours, 1) + " hr" : ""].filter(Boolean).join(" · ");
      html += `<button class="eq-card" data-nav="#/equipment/${e.id}">
        ${photo ? `<img class="thumb" src="${photo}" alt="">` : `<div class="avatar">${esc(initials(e.name))}</div>`}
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
      ${isEdit ? mediaList(e.photos, [], "eq") : ""}
      <label class="field">Documents<span class="help">Manuals or receipts, up to 2 MB each.</span>
        <input type="file" name="documents" multiple></label>
      ${isEdit ? mediaList([], e.documents, "eqdoc") : ""}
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
    </div>`;
    html += `<div class="card"><h2>Photos & documents</h2>${mediaList(e.photos, e.documents)}</div>`;
    if (fleetOn()) {
      const payload = equipmentQrText(e);
      html += `<div class="card"><h2>QR code</h2><div class="qr-wrap" data-qr="${esc(payload)}"><canvas id="qr-${e.id}"></canvas>
        <p class="muted small">${esc(payload).replace(/\n/g, " · ")}</p>
        <button class="btn small secondary" data-action="download-qr" data-id="${e.id}">Download PNG</button></div></div>`;
    } else {
      html += `<div class="card locked"><h2>QR code</h2><p class="locked-note">QR codes are a Fleet feature. <button class="btn small" data-nav="#/upgrade">Upgrade to Fleet</button></p></div>`;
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

  function equipmentQrText(e) {
    const origin = (location.origin && location.origin !== "null") ? location.origin + location.pathname : "rig-log.html";
    const lines = [
      "Rig Log",
      e.name,
      [e.year, e.make, e.model, e.bodyType].filter(Boolean).join(" "),
      e.vin ? "VIN: " + e.vin : "",
      e.mileage != null ? "Miles: " + e.mileage : "",
      e.hours != null ? "Hours: " + e.hours : "",
      origin + "#/equipment/" + e.id,
    ];
    return lines.filter(Boolean).join("\n");
  }

  function viewServices() {
    const list = [...state.services].sort((a, b) => b.date.localeCompare(a.date));
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">Work you have logged.</p>
      <button class="btn small" data-nav="#/services/new">Log service</button></div>`;
    if (!list.length) return html + emptyBlock("No services yet", "Log an oil change, inspection, or repair.", "#/services/new", "Log service");
    html += '<div class="card">';
    list.forEach((s) => {
      html += `<button class="list-item" data-nav="#/services/${s.id}"><div class="grow"><div class="name">${esc(s.title)}</div>
        <div class="meta">${esc(eqName(s.equipmentId))} · ${prettyDate(s.date)}</div></div><div class="strong">${money(s.cost)}</div></button>`;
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
      <label class="field">Documents<input type="file" name="documents" multiple></label>
      <button class="btn block" type="submit">Save service</button>
    </form>`;
  }

  function viewServiceDetail(id) {
    const s = findService(id);
    if (!s) return emptyBlock("Not found", "That service is not in this log.", "#/services", "Back");
    const who = memberName(s.assignedTo);
    return `<div class="card">
      <h3>${esc(s.title)}</h3>
      <p class="muted">${esc(eqName(s.equipmentId))} · ${prettyDate(s.date)}</p>
      <p class="strong" style="margin:8px 0">${money(s.cost)}</p>
      <p class="small">${s.mileage != null ? fmtNum(s.mileage) + " mi" : ""} ${s.hours != null ? fmtNum(s.hours, 1) + " hr" : ""}</p>
      ${who ? `<p class="small">Assigned to ${esc(who)}</p>` : ""}
      ${s.notes ? `<p>${esc(s.notes)}</p>` : ""}
      <div style="margin-top:10px">${mediaList(s.photos, s.documents)}</div>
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
        s += `<div class="q-item ${cls || st.status}">
          <div class="grow"><div class="name">${esc(r.title)}</div><div class="meta">${esc(eqName(r.equipmentId))} · ${esc(st.text)}</div></div>
          <button class="btn small secondary" data-nav="#/reminders/${r.id}">Edit</button>
          <button class="btn small" data-action="complete-reminder" data-id="${r.id}">Done</button>
        </div>`;
      });
      return s + "</div>";
    }
    if (!list.length) html += emptyBlock("No reminders", "Track oil changes, inspections, and service intervals.", "#/reminders/new", "Add reminder");
    else html += section("Overdue", overdue, "overdue") + section("Due soon", soon, "soon") + section("Upcoming", rest, "");
    return html;
  }

  function viewReminderForm(edit) {
    if (!state.equipment.length) return emptyBlock("Add equipment first", "Reminders are tied to a rig.", "#/equipment/new", "Add equipment");
    const r = edit || { type: "date", dueDate: addDays(todayStr(), 30) };
    return `<form data-form="reminder" data-id="${esc(r.id || "")}">
      <label class="field">Title<input name="title" required value="${esc(r.title || "")}" placeholder="Oil change"></label>
      <label class="field">Equipment<select name="equipmentId" required>${eqOptions(r.equipmentId)}</select></label>
      <label class="field">Remind by
        <select name="type">
          <option value="date" ${r.type === "date" ? "selected" : ""}>Date</option>
          <option value="mileage" ${r.type === "mileage" ? "selected" : ""}>Mileage</option>
          <option value="hours" ${r.type === "hours" ? "selected" : ""}>Hours</option>
        </select>
      </label>
      <label class="field">Due date<input type="date" name="dueDate" value="${esc(r.dueDate || "")}"></label>
      <div class="form-grid">
        <label class="field">Due mileage<input type="number" name="dueMileage" min="0" value="${r.dueMileage != null ? esc(r.dueMileage) : ""}"></label>
        <label class="field">Due hours<input type="number" name="dueHours" min="0" step="0.1" value="${r.dueHours != null ? esc(r.dueHours) : ""}"></label>
      </div>
      <p class="help">Optional intervals roll the next due date when you mark this done.</p>
      <div class="form-grid">
        <label class="field">Repeat every (days)<input type="number" name="intervalDays" min="0" value="${r.intervalDays != null ? esc(r.intervalDays) : ""}"></label>
        <label class="field">Every (miles)<input type="number" name="intervalMiles" min="0" value="${r.intervalMiles != null ? esc(r.intervalMiles) : ""}"></label>
      </div>
      <label class="field">Every (hours)<input type="number" name="intervalHours" min="0" step="0.1" value="${r.intervalHours != null ? esc(r.intervalHours) : ""}"></label>
      <label class="field">Notes<textarea name="notes">${esc(r.notes || "")}</textarea></label>
      <div class="btn-row">
        <button class="btn" type="submit">Save</button>
        ${r.id ? `<button class="btn secondary" type="button" data-action="complete-reminder" data-id="${r.id}">Mark done</button>
                  <button class="btn danger secondary" type="button" data-action="delete-reminder" data-id="${r.id}">Delete</button>` : ""}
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
        html += `<button class="task" data-nav="#/tasks/${t.id}">
          <div class="t">${esc(t.title)}</div>
          <div class="meta muted small">${esc(t.priority)}${t.dueDate ? " · " + prettyDate(t.dueDate) : ""}${t.equipmentId ? " · " + esc(eqName(t.equipmentId)) : ""}</div>
        </button>`;
      });
      html += "</div>";
    });
    return html + "</div>";
  }

  function viewTaskForm(edit) {
    const t = edit || { status: "todo", priority: "medium", dueDate: "" };
    return `<form data-form="task" data-id="${esc(t.id || "")}">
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
      <div class="btn-row">
        <button class="btn" type="submit">Save</button>
        ${t.id ? `<button class="btn danger secondary" type="button" data-action="delete-task" data-id="${t.id}">Delete</button>` : ""}
      </div>
    </form>`;
  }

  function viewFuel() {
    const list = [...state.fuel].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    let html = `<div class="row" style="margin-bottom:12px"><p class="lede" style="margin:0">Fill-ups and MPG.</p>
      <button class="btn small" data-nav="#/fuel/new">Log fill-up</button></div>`;
    const f30 = fuelLast30();
    html += `<div class="stat-grid"><div class="stat"><div class="lbl">Last 30 days</div><div class="val">${money(f30.dollars)}</div><div class="sub">${fmtNum(f30.gallons, 1)} gal</div></div>
      <div class="stat"><div class="lbl">Fill-ups</div><div class="val">${list.length}</div></div></div>`;
    if (!list.length) return html + emptyBlock("No fuel logs", "Track gallons, cost, and odometer to get MPG.", "#/fuel/new", "Log fill-up");
    html += '<div class="card">';
    list.forEach((f, i) => {
      const prev = list.filter((x) => x.equipmentId === f.equipmentId && (x.date < f.date || (x.date === f.date && (x.createdAt || 0) < (f.createdAt || 0))))
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      // list is newest first; find older fill
      const older = [...state.fuel].filter((x) => x.equipmentId === f.equipmentId && x.id !== f.id)
        .filter((x) => x.date < f.date || (x.date === f.date && (x.createdAt || 0) < (f.createdAt || 0)))
        .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))[0];
      const mpg = mpgFor(f, older);
      const pgal = (Number(f.gallons) > 0) ? (Number(f.cost) / Number(f.gallons)) : null;
      html += `<div class="list-item">
        <div class="grow"><div class="name">${esc(eqName(f.equipmentId))}</div>
        <div class="meta">${prettyDate(f.date)} · ${fmtNum(f.gallons, 2)} gal${pgal ? " · " + money(pgal) + "/gal" : ""}${mpg ? " · " + mpg.toFixed(1) + " mpg" : ""}${f.odometer != null ? " · " + fmtNum(f.odometer) + " mi" : ""}</div></div>
        <div class="strong">${money(f.cost)}</div>
        <button class="btn small ghost" data-action="delete-fuel" data-id="${f.id}" aria-label="Delete">✕</button>
      </div>`;
      void i; void prev;
    });
    return html + "</div>";
  }

  function viewFuelForm() {
    if (!state.equipment.length) return emptyBlock("Add equipment first", "Fill-ups are tied to a rig.", "#/equipment/new", "Add equipment");
    const defaultEq = state.equipment[0] && state.equipment[0].id;
    return `<form data-form="fuel">
      <label class="field">Equipment<select name="equipmentId" required>${eqOptions(defaultEq)}</select></label>
      <label class="field">Date<input type="date" name="date" required value="${todayStr()}"></label>
      <div class="form-grid">
        <label class="field">Gallons<input type="number" name="gallons" min="0" step="0.001" required></label>
        <label class="field">Cost ($)<input type="number" name="cost" min="0" step="0.01" required></label>
      </div>
      <label class="field">Odometer<input type="number" name="odometer" min="0" step="1"></label>
      <label class="field">Notes<textarea name="notes"></textarea></label>
      <button class="btn block" type="submit">Save fill-up</button>
    </form>`;
  }


  function viewQueue() {
    const items = workQueue();
    let html = `<p class="lede">Overdue items, due-soon reminders, and open tasks, ranked for you.</p>`;
    if (!items.length) return html + emptyBlock("Queue is clear", "New reminders and tasks will show up here.", "#/reminders/new", "Add reminder");
    items.forEach((it) => {
      html += `<button class="q-item ${it.status}" data-nav="${it.href}">
        ${badge(it.status)}
        <div class="grow"><div class="name">${esc(it.title)}</div><div class="meta">${esc(it.sub)} · ${esc(it.kind)}</div></div>
      </button>`;
    });
    return html;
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
    const today = todayStr();
    let html = `<div class="cal-head">
      <button class="btn small secondary" data-action="cal-prev" aria-label="Previous month">‹</button>
      <h3>${esc(title)}</h3>
      <button class="btn small secondary" data-action="cal-next" aria-label="Next month">›</button>
    </div>
    <div class="btn-row" style="margin-bottom:10px">
      <button class="btn small secondary" data-action="export-ics">Export .ics</button>
    </div>
    <div class="cal-grid">`;
    ["S","M","T","W","T","F","S"].forEach((d) => { html += `<div class="dow">${d}</div>`; });
    const cells = startDow + daysIn;
    const total = Math.ceil(cells / 7) * 7;
    for (let i = 0; i < total; i++) {
      const day = i - startDow + 1;
      if (day < 1 || day > daysIn) { html += '<div class="cal-day out"></div>'; continue; }
      const ymd = todayStr(new Date(y, m, day));
      const evs = byDay[ymd] || [];
      const cls = ymd === today ? " today" : "";
      const dots = evs.slice(0, 3).map((e) => `<span class="dot ${e.status === "overdue" ? "overdue" : e.status === "soon" ? "warn" : ""}"></span>`).join("");
      html += `<button class="cal-day${cls}" data-action="cal-day" data-date="${ymd}"><div>${day}</div><div class="dots">${dots}</div></button>`;
    }
    html += "</div>";
    const upcoming = calendarEvents(today, addDays(today, 45)).slice(0, 12);
    html += '<div class="card" style="margin-top:12px"><h2>Upcoming</h2>';
    if (!upcoming.length) html += '<p class="muted small">Nothing scheduled in the next 45 days.</p>';
    upcoming.forEach((e) => {
      html += `<div class="list-item"><div class="grow"><div class="name">${esc(e.title)}</div><div class="meta">${prettyDate(e.date)} · ${esc(e.kind)}</div></div>${e.status !== "ok" ? badge(e.status) : ""}</div>`;
    });
    html += "</div>";
    return html;
  }

  function viewPredictions() {
    let html = `<p class="lede">Next service dates from your usage rate, and a look at upcoming costs.</p>`;
    if (!state.equipment.length) return html + emptyBlock("No equipment", "Log mileage or hours a couple of times so we can estimate.", "#/equipment/new", "Add equipment");
    state.equipment.forEach((e) => {
      const rate = usageRate(e.id);
      html += `<div class="card"><h2>${esc(e.name)}</h2>
        <p class="small muted">${rate.milesPerDay != null ? rate.milesPerDay.toFixed(1) + " miles/day" : "Need more mileage readings"}
        ${rate.hoursPerDay != null ? " · " + rate.hoursPerDay.toFixed(2) + " hours/day" : ""}</p>`;
      const rems = activeReminders().filter((r) => r.equipmentId === e.id);
      if (!rems.length) html += '<p class="muted small">No active reminders to forecast.</p>';
      rems.forEach((r) => {
        const est = estimateReminderDate(r);
        const cost = typicalCost(e.id, r.title);
        html += `<div class="list-item"><div class="grow"><div class="name">${esc(r.title)}</div>
          <div class="meta">${est ? "Around " + prettyDate(est.date) + (est.how !== "scheduled" ? " (from " + est.how + ")" : "") : "Not enough data to date this"}
          ${cost != null ? " · est. " + money(cost) : ""}</div></div></div>`;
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
    const eqRows = state.equipment.map((e) => ({ label: e.name, value: byEq[e.id] || 0 })).filter((r) => r.value).sort((a, b) => b.value - a.value);
    const catRows = Object.keys(byCat).map((k) => ({ label: k, value: byCat[k] })).filter((r) => r.value).sort((a, b) => b.value - a.value);
    return `<p class="lede">Spending in a date range you choose.</p>
      <form data-form="analytics-range" class="form-grid" style="margin-bottom:12px">
        <label class="field">From<input type="date" name="from" value="${esc(from)}"></label>
        <label class="field">To<input type="date" name="to" value="${esc(to)}"></label>
        <button class="btn small" type="submit">Apply</button>
      </form>
      <div class="stat-grid">
        <div class="stat"><div class="lbl">Total</div><div class="val">${money(svc + fuel)}</div></div>
        <div class="stat"><div class="lbl">Services</div><div class="val">${money(svc)}</div></div>
        <div class="stat"><div class="lbl">Fuel</div><div class="val">${money(fuel)}</div></div>
      </div>
      <div class="card"><h2>Trend</h2>${barChart(trend, keys.map(monthLabel))}</div>
      <div class="card"><h2>By equipment</h2>${hbars(eqRows)}</div>
      <div class="card"><h2>By category</h2>${hbars(catRows)}</div>
      <div class="card"><h2>Fuel vs service</h2>${hbars([{ label: "Services", value: svc }, { label: "Fuel", value: fuel }])}</div>`;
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
    const fuelSheet = [["Date", "Equipment", "Gallons", "Cost", "Odometer", "Notes"]].concat(
      fuel.map((f) => [f.date, eqName(f.equipmentId), Number(f.gallons) || 0, Number(f.cost) || 0, f.odometer ?? "", f.notes || ""])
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
    fuel.forEach((f) => lines.push(`${f.date}  ${eqName(f.equipmentId)}  ${fmtNum(f.gallons, 2)} gal  ${money(f.cost)}`));
    if (!fuel.length) lines.push("(none)");
    return { title, services, fuel, svcTotal, fuelTotal, svcSheet, fuelSheet, lines };
  }

  function viewReports() {
    if (!fleetOn()) {
      return `<div class="card locked"><h2>Reports</h2>
        <p class="locked-note">PDF and Excel reports are a Fleet feature. You can still export a JSON backup and a services CSV from Settings on any plan.</p>
        <button class="btn" data-nav="#/upgrade">Upgrade to Fleet</button></div>`;
    }
    const opts = '<option value="">All equipment</option>' + state.equipment.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("");
    const defaultId = "";
    const rep = reportRows(defaultId);
    let table = '<div class="report" id="report-preview"><h3>' + esc(rep.title) + '</h3>';
    table += `<p class="small muted">Services ${money(rep.svcTotal)} · Fuel ${money(rep.fuelTotal)} · Total ${money(rep.svcTotal + rep.fuelTotal)}</p>`;
    table += "<table><thead><tr><th>Date</th><th>Equipment</th><th>Item</th><th>Cost</th></tr></thead><tbody>";
    rep.services.forEach((s) => { table += `<tr><td>${esc(s.date)}</td><td>${esc(eqName(s.equipmentId))}</td><td>${esc(s.title)}</td><td>${money(s.cost)}</td></tr>`; });
    rep.fuel.forEach((f) => { table += `<tr><td>${esc(f.date)}</td><td>${esc(eqName(f.equipmentId))}</td><td>Fuel ${fmtNum(f.gallons, 2)} gal</td><td>${money(f.cost)}</td></tr>`; });
    table += "</tbody></table></div>";
    return `<p class="lede">Printable report, PDF, CSV, or Excel. Everything is built on this device.</p>
      <label class="field">Equipment<select id="report-eq">${opts}</select></label>
      <div class="btn-row">
        <button class="btn small" data-action="report-print">Print / PDF</button>
        <button class="btn small secondary" data-action="report-pdf">Download PDF</button>
        <button class="btn small secondary" data-action="report-xlsx">Download Excel</button>
        <button class="btn small secondary" data-action="report-csv">Download CSV</button>
      </div>
      ${table}`;
  }

  function viewTeam() {
    if (!fleetOn()) {
      return `<div class="card locked"><h2>Team</h2>
        <p class="locked-note">Assigning work to up to 4 named people is a Fleet feature. Names stay on this device — this is not live sync across phones.</p>
        <button class="btn" data-nav="#/upgrade">Upgrade to Fleet</button></div>`;
    }
    const team = state.settings.team || [];
    let html = `<p class="lede">Up to 4 names you can assign to tasks and services. Stored only on this phone.</p>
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
    html += `<p class="help" style="margin-top:16px">Sharing one log with another phone still takes a JSON backup (Settings). Real-time team sync would need a server.</p>`;
    return html;
  }

  function viewUpgrade() {
    const current = currentTier();
    const info = licenseInfo();
    const c = CONFIG;
    function planCard(key) {
      const t = c.tiers[key];
      const isCur = current === key;
      const featured = key === "pro";
      let prices = "";
      if (t.price) {
        prices = `<div class="price">${money(t.price.monthly)}/mo
          <span class="alt">or ${money(t.price.yearly)}/yr${t.price.lifetime ? ` · or ${money(t.price.lifetime)} one-time` : ""}</span></div>`;
      } else {
        prices = `<div class="price">$0</div>`;
      }
      const feats = (t.features || []).map((f) => `<li>${esc(f)}</li>`).join("");
      let buys = "";
      if (key !== "free") {
        buys = `<div class="btn-row">
          <button class="btn small" data-action="buy" data-tier="${key}" data-plan="monthly">Buy monthly</button>
          <button class="btn small secondary" data-action="buy" data-tier="${key}" data-plan="yearly">Buy yearly</button>
          ${t.price.lifetime ? `<button class="btn small secondary" data-action="buy" data-tier="${key}" data-plan="lifetime">Buy one-time</button>` : ""}
        </div>`;
        if (!Commerce.checkoutConfigured(key, "monthly")) {
          buys += `<p class="help">Checkout links are placeholders until you add your Gumroad URLs in js/config.js. See GUMROAD.md.</p>`;
        }
      }
      return `<div class="plan ${isCur ? "current" : ""} ${featured ? "featured" : ""}">
        <h3>${esc(t.label)} ${isCur ? '<span class="badge ok">Current</span>' : ""}</h3>
        ${prices}
        <ul>${feats}</ul>
        ${buys}
      </div>`;
    }
    let status = `<p class="lede">You are on <strong>${esc(limits().label)}</strong>. Paste a Gumroad license key or an offline unlock code below.</p>`;
    if (info.status === "grace") status += `<div class="banner">Offline grace period is in effect. We will re-check your Gumroad license when you are online.</div>`;
    if (info.status === "expired" || info.status === "revoked") status += `<div class="banner danger">Your paid license is not active right now. Enter the key again after you are online, or buy a plan.</div>`;
    const lic = state.settings.license || {};
    if (lic.source === "gumroad" && lic.key) status += `<p class="small muted">Gumroad key ending in ${esc(String(lic.key).slice(-4))} · last checked ${lic.lastOnlineCheck ? prettyDate(todayStr(new Date(lic.lastOnlineCheck))) : "—"}</p>`;
    if (lic.source === "offline") status += `<p class="small muted">Unlocked with an offline code (${esc(lic.tier)}).</p>`;
    return status + `<div class="plan-grid">${planCard("free")}${planCard("pro")}${planCard("fleet")}</div>
      <div class="card" style="margin-top:12px">
        <h2>Activate a key</h2>
        <form data-form="redeem">
          <label class="field">Gumroad license key or offline unlock code
            <input name="code" required autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX or RIG-PRO-…">
          </label>
          <button class="btn block" type="submit">Activate</button>
        </form>
        <p class="help" style="margin-top:8px">Gumroad keys are checked online (uses are not incremented). Offline codes work without a network. You can clear a license in Settings.</p>
      </div>`;
  }

  function viewSettings() {
    const n = state.equipment.length + state.services.length + state.reminders.length + state.tasks.length + state.fuel.length;
    return `<div class="card">
      <div class="row"><div><div class="strong">Dark mode</div><div class="muted small">Easy on the eyes at the campground.</div></div>
        <button class="btn small secondary" data-action="toggle-theme">${state.settings.darkMode ? "On" : "Off"}</button></div>
      <hr class="sep">
      <div class="row"><div><div class="strong">In-app reminders</div><div class="muted small">Browser notifications while Rig Log is open. Email reminders would need a server.</div></div>
        <button class="btn small secondary" data-action="toggle-notify">${state.settings.notifyEnabled ? "On" : "Off"}</button></div>
    </div>
    <div class="card">
      <h2>Backup</h2>
      <p class="small muted">${n} records on this device.</p>
      <div class="btn-row">
        <button class="btn small" data-action="export-json">Export JSON</button>
        <button class="btn small secondary" data-action="import-json">Import JSON</button>
        <button class="btn small secondary" data-action="export-svc-csv">Services CSV</button>
      </div>
      <input id="import-file" type="file" accept="application/json,.json" hidden>
    </div>
    <div class="card">
      <h2>Sample & license</h2>
      <div class="btn-row">
        <button class="btn small secondary" data-action="load-sample">Load sample data</button>
        <button class="btn small secondary" data-nav="#/upgrade">Upgrade / enter key</button>
        <button class="btn small danger secondary" data-action="clear-license">Clear license</button>
      </div>
    </div>
    <div class="card">
      <h2>Reset</h2>
      <button class="btn danger secondary" data-action="reset-data">Delete all local data</button>
    </div>`;
  }

  function viewMore() {
    const items = [
      ["#/services", "Services", "Log and browse work"],
      ["#/reminders", "Reminders", "Date, mileage, or hours"],
      ["#/tasks", "Tasks", "To do, in progress, done"],
      ["#/fuel", "Fuel", "Fill-ups and MPG"],
      ["#/predictions", "Predictions", "Usage rate and upcoming costs"],
      ["#/analytics", "Analytics", "Trends and date-range totals"],
      ["#/reports", "Reports", fleetOn() ? "PDF, Excel, CSV" : "Fleet plan"],
      ["#/team", "Team", fleetOn() ? "Up to 4 names" : "Fleet plan"],
      ["#/upgrade", "Upgrade", limits().label + " plan"],
      ["#/settings", "Settings", "Backup, theme, notifications"],
    ];
    let html = '<div class="card menu">';
    items.forEach((it, i) => {
      html += `<a class="menu-item" href="${it[0]}" style="${i === 0 ? "border-top:0" : ""}"><span class="ico">${ICON.more}</span><span class="grow"><span class="name">${esc(it[1])}</span><div class="meta">${esc(it[2])}</div></span></a>`;
    });
    return html + "</div>";
  }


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
    const activeTab = ["home", "equipment", "queue", "calendar", "more"].includes(rt.name) ? (rt.name || "home") : "more";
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
      <main class="main" id="main">${body}</main>
      <nav class="tabbar" aria-label="Primary">${tabHtml}</nav>
      <div class="toast" id="toast" role="status"></div>
    `;
    if (kind === "equipment-detail" && fleetOn()) {
      const e = findEq(rt.param);
      if (e && QR) {
        const canvas = document.getElementById("qr-" + e.id);
        try { QR.drawCanvas(equipmentQrText(e), { canvas, scale: 5, margin: 2 }); } catch (err) { console.warn(err); }
      }
    }
    const main = document.getElementById("main");
    if (main) main.scrollTop = 0;
  }

  function renderPage(kind, rt) {
    switch (kind) {
      case "home": return viewHome();
      case "equipment": return viewEquipmentList();
      case "equipment-new": return viewEquipmentForm(null);
      case "equipment-edit": return viewEquipmentForm(findEq(rt.param));
      case "equipment-detail": return viewEquipmentDetail(rt.param);
      case "services": return viewServices();
      case "service-new": return viewServiceForm({ date: todayStr(), equipmentId: rt.query.equipmentId, title: rt.query.title || "" });
      case "service-detail": return viewServiceDetail(rt.param);
      case "reminders": return viewReminders();
      case "reminder-new": return viewReminderForm({ type: "date", dueDate: addDays(todayStr(), 30), equipmentId: rt.query.equipmentId });
      case "reminder-edit": return viewReminderForm(findReminder(rt.param));
      case "tasks": return viewTasks();
      case "task-new": return viewTaskForm(null);
      case "task-edit": return viewTaskForm(findTask(rt.param));
      case "fuel": return viewFuel();
      case "fuel-new": return viewFuelForm();
      case "queue": return viewQueue();
      case "calendar": return viewCalendar();
      case "predictions": return viewPredictions();
      case "analytics": return viewAnalytics();
      case "reports": return viewReports();
      case "team": return viewTeam();
      case "upgrade": return viewUpgrade();
      case "settings": return viewSettings();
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
  async function addEquipmentFromForm(form) {
    if (!form.dataset.id && !canAddEquipment()) {
      toast("That is the asset limit on your plan.");
      go("#/upgrade");
      return;
    }
    const fd = new FormData(form);
    const isNew = !form.dataset.id;
    const e = isNew ? { id: uid(), photos: [], documents: [], createdAt: Date.now() } : findEq(form.dataset.id);
    if (!e) return;
    e.name = String(fd.get("name") || "").trim();
    if (!e.name) { toast("Please name this equipment."); return; }
    e.category = String(fd.get("category") || "RV");
    e.year = String(fd.get("year") || "").trim();
    e.make = String(fd.get("make") || "").trim();
    e.model = String(fd.get("model") || "").trim();
    e.bodyType = String(fd.get("bodyType") || "").trim();
    e.vin = normalizeVin(fd.get("vin")).slice(0, 17);
    const auto = {};
    VIN_FILL_FIELDS.forEach((name) => {
      const el = form.querySelector('[name="' + name + '"]');
      if (el && el.getAttribute("data-autofilled") === "1") {
        auto[name] = String(el.value || "").trim();
      }
    });
    e.vinAutofill = auto;
    e.mileage = numOrNull(fd.get("mileage"));
    e.hours = numOrNull(fd.get("hours"));
    e.notes = String(fd.get("notes") || "").trim();
    e.updatedAt = Date.now();
    e.photos = e.photos || [];
    e.documents = e.documents || [];
    try {
      for (const file of form.querySelector('[name="photos"]').files) {
        const img = await resizeImage(file);
        if (img) e.photos.push(img);
      }
      for (const file of form.querySelector('[name="documents"]').files) {
        e.documents.push(await readDocument(file));
      }
    } catch (err) { toast(err.message || "Could not attach that file."); return; }
    if (isNew) state.equipment.push(e);
    await save();
    toast(isNew ? "Equipment saved." : "Updated.");
    go("#/equipment/" + e.id);
  }

  async function addServiceFromForm(form) {
    const fd = new FormData(form);
    const s = {
      id: uid(),
      equipmentId: String(fd.get("equipmentId") || ""),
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
    try {
      const ph = form.querySelector('[name="photos"]');
      const dc = form.querySelector('[name="documents"]');
      if (ph) for (const file of ph.files) { const img = await resizeImage(file); if (img) s.photos.push(img); }
      if (dc) for (const file of dc.files) s.documents.push(await readDocument(file));
    } catch (err) { toast(err.message || "Could not attach that file."); return; }
    state.services.push(s);
    const eq = findEq(s.equipmentId);
    if (eq) {
      if (s.mileage != null) eq.mileage = s.mileage;
      if (s.hours != null) eq.hours = s.hours;
    }
    await save();
    toast("Service logged.");
    go("#/services/" + s.id);
  }

  async function addReminderFromForm(form) {
    const fd = new FormData(form);
    const isNew = !form.dataset.id;
    const r = isNew ? { id: uid(), createdAt: Date.now(), completed: false } : findReminder(form.dataset.id);
    if (!r) return;
    r.title = String(fd.get("title") || "").trim();
    r.equipmentId = String(fd.get("equipmentId") || "");
    r.type = String(fd.get("type") || "date");
    r.dueDate = String(fd.get("dueDate") || "") || null;
    r.dueMileage = numOrNull(fd.get("dueMileage"));
    r.dueHours = numOrNull(fd.get("dueHours"));
    r.intervalDays = numOrNull(fd.get("intervalDays"));
    r.intervalMiles = numOrNull(fd.get("intervalMiles"));
    r.intervalHours = numOrNull(fd.get("intervalHours"));
    r.notes = String(fd.get("notes") || "").trim();
    if (!r.title || !r.equipmentId) { toast("Title and equipment are required."); return; }
    if (!r.dueDate && r.dueMileage == null && r.dueHours == null) { toast("Set a due date, mileage, or hours."); return; }
    if (isNew) state.reminders.push(r);
    await save();
    toast("Reminder saved.");
    go("#/reminders");
  }

  async function completeReminder(id, withService) {
    const r = findReminder(id);
    if (!r) return;
    const log = withService !== false;
    if (log) {
      const cost = typicalCost(r.equipmentId, r.title) || 0;
      const eq = findEq(r.equipmentId);
      const s = {
        id: uid(), equipmentId: r.equipmentId, title: r.title, date: todayStr(),
        cost, mileage: eq ? eq.mileage : null, hours: eq ? eq.hours : null,
        notes: "Logged when reminder was marked done.", photos: [], documents: [], createdAt: Date.now(),
      };
      state.services.push(s);
    }
    const rolled = !!(r.intervalDays || r.intervalMiles || r.intervalHours);
    if (r.intervalDays && r.dueDate) r.dueDate = addDays(todayStr(), r.intervalDays);
    else if (r.intervalDays) r.dueDate = addDays(todayStr(), r.intervalDays);
    if (r.intervalMiles && findEq(r.equipmentId) && findEq(r.equipmentId).mileage != null) {
      r.dueMileage = Number(findEq(r.equipmentId).mileage) + r.intervalMiles;
    } else if (r.intervalMiles && r.dueMileage != null) r.dueMileage = r.dueMileage + r.intervalMiles;
    if (r.intervalHours && findEq(r.equipmentId) && findEq(r.equipmentId).hours != null) {
      r.dueHours = Number(findEq(r.equipmentId).hours) + r.intervalHours;
    } else if (r.intervalHours && r.dueHours != null) r.dueHours = r.dueHours + r.intervalHours;
    if (!rolled) r.completed = true;
    r.lastDoneDate = todayStr();
    await save();
    toast(rolled ? "Marked done and rolled to the next due." : "Reminder done.");
    render();
  }

  async function addTaskFromForm(form) {
    const fd = new FormData(form);
    const isNew = !form.dataset.id;
    const t = isNew ? { id: uid(), createdAt: Date.now() } : findTask(form.dataset.id);
    if (!t) return;
    t.title = String(fd.get("title") || "").trim();
    t.status = String(fd.get("status") || "todo");
    t.priority = String(fd.get("priority") || "medium");
    t.dueDate = String(fd.get("dueDate") || "") || null;
    t.equipmentId = String(fd.get("equipmentId") || "") || null;
    t.assignedTo = String(fd.get("assignedTo") || "") || null;
    t.notes = String(fd.get("notes") || "").trim();
    if (t.status === "done") t.completedAt = Date.now();
    if (!t.title) { toast("Please title this task."); return; }
    if (isNew) state.tasks.push(t);
    await save();
    toast("Task saved.");
    go("#/tasks");
  }

  async function addFuelFromForm(form) {
    const fd = new FormData(form);
    const f = {
      id: uid(),
      equipmentId: String(fd.get("equipmentId") || ""),
      date: String(fd.get("date") || todayStr()),
      gallons: numOrNull(fd.get("gallons")),
      cost: numOrNull(fd.get("cost")) || 0,
      odometer: numOrNull(fd.get("odometer")),
      notes: String(fd.get("notes") || "").trim(),
      createdAt: Date.now(),
    };
    if (!f.equipmentId || f.gallons == null) { toast("Equipment and gallons are required."); return; }
    state.fuel.push(f);
    const eq = findEq(f.equipmentId);
    if (eq && f.odometer != null) eq.mileage = f.odometer;
    await save();
    toast("Fill-up saved.");
    go("#/fuel");
  }

  async function redeemFromForm(form) {
    const fd = new FormData(form);
    const code = String(fd.get("code") || "").trim();
    const result = await Commerce.redeemCode(code);
    if (!result.ok) { toast(result.error || "That code is not valid."); return; }
    state.settings.license = {
      tier: result.tier,
      source: result.source,
      key: result.key || code,
      productId: result.productId || "",
      verifiedAt: Date.now(),
      lastOnlineCheck: result.source === "gumroad" ? Date.now() : Date.now(),
      lastError: "",
      revoked: false,
    };
    await save();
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
    state.equipment = used.equipment;
    state.services = used.services;
    state.fuel = used.fuel;
    state.reminders = used.reminders;
    state.tasks = used.tasks;
    if (fleetOn()) state.settings.team = used.team;
    await save();
    toast(wantFull ? "Loaded a 3-rig sample." : "Loaded a one-rig sample (Free plan).");
    go("#/");
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    Export.download("rig-log-backup.json", blob);
  }

  async function importJSONFile(file) {
    const text = await file.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { toast("That file is not valid JSON."); return; }
    if (!data || !Array.isArray(data.equipment)) { toast("That backup is missing equipment data."); return; }
    if (!confirm("Replace all data on this device with the backup?")) return;
    const base = emptyState();
    state = Object.assign(base, data);
    state.settings = Object.assign(base.settings, data.settings || {});
    state.settings.license = Object.assign(base.settings.license, (data.settings || {}).license || {});
    // Enforce current license asset cap after import
    if (state.equipment.length > limits().assets) {
      toast("This backup has more assets than your plan allows. Enter a higher-tier key, or trim the backup.");
    }
    await save();
    toast("Backup imported.");
    render();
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
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification("Rig Log", { body, icon: "icons/icon-192.png" }); } catch (e) { /* ignore */ }
    }
    state.settings.lastNotifyKey = key;
    await save();
  }

  async function toggleNotify() {
    if (state.settings.notifyEnabled) {
      state.settings.notifyEnabled = false;
      await save();
      toast("Notifications off.");
      render();
      return;
    }
    if (typeof Notification === "undefined") { toast("Notifications are not available here."); return; }
    let perm = Notification.permission;
    if (perm !== "granted") perm = await Notification.requestPermission();
    if (perm !== "granted") { toast("Notification permission was not granted."); return; }
    state.settings.notifyEnabled = true;
    await save();
    toast("Notifications on while the app is open.");
    render();
    checkNotifications();
  }

  /* ---------------- events ---------------- */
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
    handleAction(action, id, btn, ev);
  }

  async function handleAction(action, id, btn, ev) {
    ev.preventDefault();
    switch (action) {
      case "back":
        history.length > 1 ? history.back() : go("#/");
        break;
      case "toggle-theme":
        state.settings.darkMode = !state.settings.darkMode;
        applyTheme();
        await save();
        render();
        break;
      case "decode-vin": {
        const form = btn.closest("form");
        await decodeVinFromForm(form, "button");
        break;
      }
      case "add-equipment":
        if (!canAddEquipment()) { toast("That is the asset limit on your plan."); go("#/upgrade"); }
        else go("#/equipment/new");
        break;
      case "delete-equipment":
        if (!confirm("Delete this equipment and leave its history unassigned?")) return;
        state.equipment = state.equipment.filter((e) => e.id !== id);
        await save();
        toast("Deleted.");
        go("#/equipment");
        break;
      case "delete-service":
        if (!confirm("Delete this service?")) return;
        state.services = state.services.filter((s) => s.id !== id);
        await save(); toast("Deleted."); go("#/services");
        break;
      case "delete-reminder":
        if (!confirm("Delete this reminder?")) return;
        state.reminders = state.reminders.filter((r) => r.id !== id);
        await save(); toast("Deleted."); go("#/reminders");
        break;
      case "delete-task":
        if (!confirm("Delete this task?")) return;
        state.tasks = state.tasks.filter((t) => t.id !== id);
        await save(); toast("Deleted."); go("#/tasks");
        break;
      case "delete-fuel":
        state.fuel = state.fuel.filter((f) => f.id !== id);
        await save(); toast("Deleted."); render();
        break;
      case "complete-reminder":
        await completeReminder(id, true);
        break;
      case "quick-service": {
        const r = findReminder(id);
        if (r) go("#/services/new?equipmentId=" + encodeURIComponent(r.equipmentId) + "&title=" + encodeURIComponent(r.title));
        break;
      }
      case "load-sample":
        await loadSample(false);
        break;
      case "export-json": exportJSON(); break;
      case "import-json": {
        const inp = document.getElementById("import-file");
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
        render();
        break;
      case "cal-next":
        calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
        render();
        break;
      case "cal-day": {
        const date = btn.getAttribute("data-date");
        const evs = calendarEvents(date, date);
        toast(evs.length ? evs.map((e) => e.title).join(" · ") : prettyDate(date) + ": nothing logged");
        break;
      }
      case "toggle-notify":
        await toggleNotify();
        break;
      case "clear-license":
        if (!confirm("Clear the license and return to the Free plan?")) return;
        state.settings.license = emptyState().settings.license;
        await save();
        toast("Back to Free.");
        render();
        break;
      case "reset-data":
        if (!confirm("Delete all equipment, services, and logs on this device? The license is kept.")) return;
        const lic = state.settings.license;
        const dark = state.settings.darkMode;
        state = emptyState();
        state.settings.license = lic;
        state.settings.darkMode = dark;
        await save();
        toast("Data cleared.");
        go("#/");
        break;
      case "buy": {
        const tier = btn.getAttribute("data-tier");
        const plan = btn.getAttribute("data-plan");
        const res = await Commerce.purchaseLicense(tier, plan);
        if (!res.ok) toast("Checkout is not configured yet.");
        else toast("Opened the checkout page.");
        break;
      }
      case "delete-member":
        state.settings.team = (state.settings.team || []).filter((m) => m.id !== id);
        await save();
        render();
        break;
      case "report-print": await doReport("print"); break;
      case "report-pdf": await doReport("pdf"); break;
      case "report-xlsx": await doReport("xlsx"); break;
      case "report-csv": await doReport("csv"); break;
      case "download-qr": {
        const e = findEq(id);
        if (!e || !QR) return;
        const canvas = QR.drawCanvas(equipmentQrText(e), { scale: 8, margin: 2 });
        canvas.toBlob((blob) => Export.download((e.name || "equipment") + "-qr.png", blob));
        break;
      }
      default:
        break;
    }
  }

  async function onSubmit(ev) {
    const form = ev.target.closest("form");
    if (!form) return;
    ev.preventDefault();
    const kind = form.getAttribute("data-form");
    try {
      if (kind === "equipment") await addEquipmentFromForm(form);
      else if (kind === "service") await addServiceFromForm(form);
      else if (kind === "reminder") await addReminderFromForm(form);
      else if (kind === "task") await addTaskFromForm(form);
      else if (kind === "fuel") await addFuelFromForm(form);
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
        state.settings.team = state.settings.team || [];
        state.settings.team.push({ id: uid(), name });
        await save();
        render();
      }
    } catch (err) {
      console.error(err);
      toast(err.message || "Could not save that.");
    }
  }

  function onChange(ev) {
    if (ev.target && ev.target.id === "import-file" && ev.target.files && ev.target.files[0]) {
      importJSONFile(ev.target.files[0]);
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
            rep.fuel.map((f) => `<tr><td>${esc(f.date)}</td><td>${esc(eqName(f.equipmentId))}</td><td>Fuel ${fmtNum(f.gallons, 2)} gal</td><td>${money(f.cost)}</td></tr>`).join("")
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
    currentTier,
    licenseInfo,
    redeem: async (code) => {
      const result = await Commerce.redeemCode(code);
      if (result.ok) {
        state.settings.license = {
          tier: result.tier, source: result.source, key: result.key || code,
          productId: result.productId || "", verifiedAt: Date.now(),
          lastOnlineCheck: Date.now(), lastError: "", revoked: false,
        };
        await save();
      }
      return result;
    },
    canAddEquipment,
    purchaseLicense: Commerce.purchaseLicense,
    save, load, render, todayStr, go,
  };

  async function boot() {
    idb = await openDB();
    await load();
    applyTheme();
    render();
    await maybeReverify();
    render();
    checkNotifications();
    setInterval(checkNotifications, 10 * 60 * 1000);
  }

  window.addEventListener("hashchange", () => render());
  window.addEventListener("online", () => { maybeReverify().then(() => render()); });
  function onInput(ev) {
    const t = ev.target;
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
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !window.RIG_LOG_SINGLE) {
    var swUrl = new URL("sw.js", document.baseURI);
    var swScope = new URL("./", document.baseURI).href;
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (hadController && !reloaded) { reloaded = true; location.reload(); }
    });
    navigator.serviceWorker.register(swUrl.href, { scope: swScope, updateViaCache: "none" })
      .then(function (reg) { reg.update().catch(function () {}); })
      .catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
