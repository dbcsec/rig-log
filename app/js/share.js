/* Rig Log — share with friends, partner links, and Gumroad affiliate attribution.
   Storage stays in localStorage / sessionStorage and is never part of backups. */
(function (root) {
  "use strict";

  const SHARE_KEY = "riglog-share-v1";
  const PARTNER_KEY = "riglog-partner-v1";
  const REF_KEY = "riglog-referred-by-v1";
  const SESSION_KEY = "riglog-share-session";
  const SESSION_GAP_MS = 30 * 60 * 1000;
  const SHOW_DELAY_MS = 1500;
  const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
  const ID_RE = /^[0-9]{1,20}$/;
  const PRODUCT_PATHS = { yluamj: 1, jlbbsw: 1, upfqsv: 1 };
  const AFFILIATE_HOSTS = { "gumroad.com": 1, "www.gumroad.com": 1, "getriglog.gumroad.com": 1 };
  const PLAIN_URL = "https://www.getriglog.com/?ref=share";
  const PLAIN_TITLE = "Rig Log";
  const PLAIN_TEXT = "I've been using Rig Log to keep track of my RV's maintenance and fuel, even without signal. Thought you might like it:";
  const AFF_TEXT = "I've been using Rig Log to keep track of my RV's maintenance and fuel, even without signal. Thought you might like it (this is my affiliate link, so I earn a commission if you buy a paid plan):";

  let opts = { toast: function () {}, isBlocked: function () { return false; } };
  let storageOk = true;
  let pendingTimer = 0;
  let pendingHash = "";
  let dialogEl = null;
  let lastFocus = null;
  let automaticOpen = false;
  let closedByShare = false;
  let view = "share";
  let hiddenAt = 0;

  function cfg() {
    return (root.RIG_CONFIG && root.RIG_CONFIG.affiliate) || {};
  }
  function playMode() {
    return root.RIG_PLAY === true;
  }
  function partnersEnabled() {
    if (playMode()) return false;
    const a = cfg();
    return a.enabled !== false && String(a.signupUrl || "").trim() !== "";
  }
  function commissionPercent() {
    const n = Number(cfg().commissionPercent);
    return isFinite(n) && n > 0 ? n : 30;
  }
  function attributionDays() {
    const n = Number(cfg().attributionDays);
    return isFinite(n) && n > 0 ? n : 30;
  }
  function termsVersion() {
    const n = Number(cfg().termsVersion);
    return isFinite(n) && n > 0 ? n : 1;
  }
  function signupUrl() {
    return String(cfg().signupUrl || "").trim();
  }
  function toast(msg, ms) {
    try { opts.toast(msg, ms); } catch (e) { /* ignore */ }
  }
  function validId(id) {
    return ID_RE.test(String(id || ""));
  }

  function lsGet(key) {
    try { return localStorage.getItem(key); } catch (e) { storageOk = false; return null; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, val); return true; } catch (e) { storageOk = false; return false; }
  }
  function lsDel(key) {
    try { localStorage.removeItem(key); return true; } catch (e) { storageOk = false; return false; }
  }
  function ssGet(key) {
    try { return sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function ssSet(key, val) {
    try { sessionStorage.setItem(key, val); return true; } catch (e) { return false; }
  }
  function readJson(raw) {
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function ownAffiliateId() {
    const p = readPartner();
    return p && validId(p.affiliateId) ? String(p.affiliateId) : "";
  }

  function readShareState() {
    const raw = readJson(lsGet(SHARE_KEY));
    const s = raw && typeof raw === "object" ? raw : {};
    return {
      firstSeen: typeof s.firstSeen === "number" ? s.firstSeen : 0,
      sessions: typeof s.sessions === "number" ? s.sessions : 0,
      lastShownAt: typeof s.lastShownAt === "number" ? s.lastShownAt : 0,
      dismissals: typeof s.dismissals === "number" ? s.dismissals : 0,
      disabled: !!s.disabled,
    };
  }
  function writeShareState(s) {
    return lsSet(SHARE_KEY, JSON.stringify(s));
  }

  function readPartner() {
    const raw = readJson(lsGet(PARTNER_KEY));
    if (!raw || typeof raw !== "object") return null;
    const out = {
      affiliateId: validId(raw.affiliateId) ? String(raw.affiliateId) : "",
      termsVersion: typeof raw.termsVersion === "number" ? raw.termsVersion : 0,
      acceptedAt: typeof raw.acceptedAt === "number" ? raw.acceptedAt : 0,
    };
    return out;
  }
  function writePartner(p) {
    return lsSet(PARTNER_KEY, JSON.stringify({
      affiliateId: p && validId(p.affiliateId) ? String(p.affiliateId) : "",
      termsVersion: p && p.termsVersion ? p.termsVersion : 0,
      acceptedAt: p && p.acceptedAt ? p.acceptedAt : 0,
    }));
  }
  function hasPartnerLink() {
    return !!ownAffiliateId();
  }

  function readReferral() {
    const raw = readJson(lsGet(REF_KEY));
    if (!raw || typeof raw !== "object" || !validId(raw.id) || typeof raw.at !== "number") {
      if (raw) lsDel(REF_KEY);
      return null;
    }
    if (Date.now() - raw.at > attributionDays() * 86400000) {
      lsDel(REF_KEY);
      return null;
    }
    const own = ownAffiliateId();
    if (own && String(raw.id) === own) {
      lsDel(REF_KEY);
      return null;
    }
    return { id: String(raw.id), at: raw.at };
  }

  function captureReferral() {
    let ref = "";
    try { ref = new URLSearchParams(root.location.search).get("ref") || ""; } catch (e) { ref = ""; }
    if (!validId(ref)) return;
    const own = ownAffiliateId();
    if (own && String(ref) === own) return;
    lsSet(REF_KEY, JSON.stringify({ id: String(ref), at: Date.now() }));
  }

  function affiliateIdForCheckout() {
    if (playMode()) return "";
    const rec = readReferral();
    return rec ? rec.id : "";
  }

  function readSession() {
    const raw = readJson(ssGet(SESSION_KEY));
    if (!raw || typeof raw !== "object") return null;
    return {
      startedAt: typeof raw.startedAt === "number" ? raw.startedAt : Date.now(),
      shown: !!raw.shown,
      hiddenAt: typeof raw.hiddenAt === "number" ? raw.hiddenAt : 0,
    };
  }
  function writeSession(s) {
    ssSet(SESSION_KEY, JSON.stringify(s));
  }

  function startSession(increment) {
    const state = readShareState();
    if (increment) {
      state.sessions = (state.sessions || 0) + 1;
      writeShareState(state);
    }
    writeSession({ startedAt: Date.now(), shown: false, hiddenAt: 0 });
  }

  function ensureSession(hadData) {
    const existing = readSession();
    let state = readShareState();
    const first = !state.firstSeen;
    if (first) {
      state.firstSeen = Date.now();
      state.sessions = hadData ? 2 : 1;
      writeShareState(state);
    }
    if (existing) {
      if (existing.hiddenAt && Date.now() - existing.hiddenAt >= SESSION_GAP_MS) {
        startSession(!first);
      } else {
        existing.hiddenAt = 0;
        writeSession(existing);
      }
      return;
    }
    if (first) writeSession({ startedAt: Date.now(), shown: false, hiddenAt: 0 });
    else startSession(true);
  }

  function onVisibility() {
    const sess = readSession() || { startedAt: Date.now(), shown: false, hiddenAt: 0 };
    if (document.hidden) {
      hiddenAt = Date.now();
      sess.hiddenAt = hiddenAt;
      writeSession(sess);
      cancelPending();
      return;
    }
    const away = sess.hiddenAt || hiddenAt;
    if (away && Date.now() - away >= SESSION_GAP_MS) startSession(true);
    else {
      sess.hiddenAt = 0;
      writeSession(sess);
    }
    hiddenAt = 0;
  }

  function otherOverlayOpen() {
    try {
      if (document.querySelector("dialog[open]")) return true;
      if (document.querySelector('[role="dialog"]')) return true;
      if (document.querySelector(".wn-overlay")) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  function blockedNow() {
    try { if (opts.isBlocked && opts.isBlocked()) return true; } catch (e) { /* ignore */ }
    const hash = String(root.location.hash || "");
    if (hash.indexOf("#/start/") === 0) return true;
    if (document.hidden) return true;
    if (otherOverlayOpen()) return true;
    return false;
  }

  function frequencyEligible() {
    if (!storageOk) return false;
    try { localStorage.getItem(SHARE_KEY); } catch (e) { storageOk = false; return false; }
    const state = readShareState();
    if (state.disabled) return false;
    if (state.dismissals >= 2) return false;
    if ((state.sessions || 0) < 2) return false;
    if (state.lastShownAt && Date.now() - state.lastShownAt < COOLDOWN_MS) return false;
    const sess = readSession();
    if (sess && sess.shown) return false;
    return true;
  }

  function autoEligible() {
    return frequencyEligible() && !blockedNow();
  }

  function cancelPending() {
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = 0;
    }
    pendingHash = "";
  }

  function afterWin(kind) {
    void kind;
    cancelPending();
    if (!frequencyEligible()) return;
    pendingHash = String(root.location.hash || "");
    pendingTimer = setTimeout(function () {
      pendingTimer = 0;
      if (String(root.location.hash || "") !== pendingHash) { pendingHash = ""; return; }
      pendingHash = "";
      if (!autoEligible()) return;
      openShareDialog(true);
    }, SHOW_DELAY_MS);
  }

  function parseAffiliateLink(raw) {
    const text = String(raw || "").trim();
    if (!text) return "";
    let u;
    try { u = new URL(text); } catch (e) { return ""; }
    if (u.protocol !== "https:") return "";
    if (u.username || u.password) return "";
    if (u.port) return "";
    const host = u.hostname.toLowerCase();
    if (!AFFILIATE_HOSTS[host]) return "";
    const path = u.pathname.replace(/\/+$/, "") || "/";
    const aMatch = path.match(/^\/a\/([0-9]{1,20})$/);
    if (aMatch) return aMatch[1];
    const lMatch = path.match(/^\/l\/([A-Za-z0-9]+)$/);
    if (lMatch && PRODUCT_PATHS[lMatch[1]]) {
      const id = u.searchParams.get("affiliate_id") || "";
      if (validId(id)) return id;
    }
    return "";
  }

  function affiliateShareUrl(id) {
    return "https://www.getriglog.com/?ref=" + encodeURIComponent(id);
  }

  function sharePayload(kind) {
    if (kind === "affiliate") {
      const id = ownAffiliateId();
      if (id) return { title: PLAIN_TITLE, text: AFF_TEXT, url: affiliateShareUrl(id) };
    }
    return { title: PLAIN_TITLE, text: PLAIN_TEXT, url: PLAIN_URL };
  }

  function markShared() {
    const state = readShareState();
    state.disabled = true;
    writeShareState(state);
  }

  function recordDismissal() {
    const state = readShareState();
    state.dismissals = (state.dismissals || 0) + 1;
    writeShareState(state);
  }

  function disableForever() {
    const state = readShareState();
    state.disabled = true;
    writeShareState(state);
  }

  function restoreFocus() {
    const el = lastFocus;
    lastFocus = null;
    if (el && typeof el.focus === "function") {
      try { el.focus(); } catch (e) { /* ignore */ }
    }
  }

  function closeDialog(optsClose) {
    const o = optsClose || {};
    if (!dialogEl) return;
    const wasAuto = automaticOpen;
    const el = dialogEl;
    dialogEl = null;
    automaticOpen = false;
    view = "share";
    try { if (el.open) el.close(); } catch (e) { /* ignore */ }
    if (el.parentNode) el.parentNode.removeChild(el);
    if (wasAuto && o.dismiss) recordDismissal();
    restoreFocus();
  }

  function btn(label, className, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = className || "btn";
    b.textContent = label;
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      onClick(ev);
    });
    return b;
  }

  function linkBtn(label, href) {
    const a = document.createElement("a");
    a.className = "btn";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    a.addEventListener("click", function (ev) { ev.stopPropagation(); });
    return a;
  }

  function addText(parent, tag, text, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function showCopyFallback(payload) {
    if (!dialogEl) return;
    let box = dialogEl.querySelector(".share-copy-fallback");
    if (!box) {
      box = document.createElement("div");
      box.className = "share-copy-fallback";
      const help = document.createElement("p");
      help.className = "help";
      help.textContent = "Select and copy this link.";
      const ta = document.createElement("textarea");
      ta.readOnly = true;
      ta.rows = 4;
      ta.className = "share-copy-text";
      box.appendChild(help);
      box.appendChild(ta);
      const body = dialogEl.querySelector(".share-body") || dialogEl;
      body.appendChild(box);
    }
    const ta = box.querySelector("textarea");
    ta.value = payload.text + " " + payload.url;
    ta.focus();
    ta.select();
  }

  function onShareSuccess(kind) {
    closedByShare = true;
    markShared();
    closeDialog({ dismiss: false });
    toast(kind === "copy" ? "Link copied." : "Thanks for spreading the word.");
  }

  async function copyFallback(payload) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payload.text + " " + payload.url);
        onShareSuccess("copy");
        return;
      }
    } catch (e) { /* fall through */ }
    showCopyFallback(payload);
  }

  function startShare(kind) {
    const payload = sharePayload(kind);
    if (typeof navigator.share === "function") {
      let p;
      try {
        p = navigator.share({ title: payload.title, text: payload.text, url: payload.url });
      } catch (e) {
        copyFallback(payload);
        return;
      }
      Promise.resolve(p).then(function () {
        onShareSuccess("native");
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyFallback(payload);
      });
      return;
    }
    copyFallback(payload);
  }

  function renderShareView(sheet) {
    const partner = partnersEnabled() && hasPartnerLink();
    addText(sheet, "h2", "Think your friends should use this?").id = "rig-share-title";
    const body = document.createElement("div");
    body.className = "share-body wn-body";
    if (partner) {
      addText(body, "p", "Glad Rig Log is making life on the road a little easier. Share it with a fellow RV owner and earn " + commissionPercent() + "% when they buy a paid subscription through your link.");
    } else if (partnersEnabled()) {
      addText(body, "p", "Glad Rig Log is making life on the road a little easier. Pass it along to a fellow RV owner. Become a partner and you can earn " + commissionPercent() + "% when a friend buys a paid subscription.");
    } else {
      addText(body, "p", "Glad Rig Log is making life on the road a little easier. Pass it along to a fellow RV owner.");
    }
    sheet.appendChild(body);
    const actions = document.createElement("div");
    actions.className = "share-actions";
    if (partner) {
      actions.appendChild(btn("Share and earn", "btn block", function () { startShare("affiliate"); }));
      actions.appendChild(btn("Share plain link", "btn secondary block", function () { startShare("plain"); }));
    } else {
      actions.appendChild(btn("Share Rig Log", "btn block", function () { startShare("plain"); }));
      if (partnersEnabled()) {
        actions.appendChild(btn("Become a partner", "btn secondary block", function () { setView("partner-1"); }));
      }
    }
    actions.appendChild(btn("Maybe later", "btn ghost block", function () { closeDialog({ dismiss: true }); }));
    actions.appendChild(btn("Don't ask again", "btn ghost block", function () { disableForever(); closeDialog({ dismiss: false }); }));
    sheet.appendChild(actions);
  }

  function renderPartner1(sheet) {
    addText(sheet, "h2", "Become a Rig Log partner").id = "rig-share-title";
    const body = document.createElement("div");
    body.className = "share-body wn-body";
    addText(body, "p", "Earn " + commissionPercent() + "% on paid Rig Log subscriptions from friends who sign up through your link. That includes renewals for as long as they're subscribed and you're still a partner. Gumroad, not Rig Log, tracks your sales and pays you.");
    addText(body, "p", "Your friends can still start with Rig Log for free. Free starts don't earn a commission. Payouts and sales reporting are in your Gumroad account.", "small muted");
    sheet.appendChild(body);
    const actions = document.createElement("div");
    actions.className = "share-actions";
    actions.appendChild(btn("Continue", "btn block", function () { setView("partner-2"); }));
    actions.appendChild(btn("Share plain link", "btn secondary block", function () { startShare("plain"); }));
    actions.appendChild(btn("Not now", "btn ghost block", function () { closeDialog({ dismiss: automaticOpen }); }));
    sheet.appendChild(actions);
  }

  function renderPartner2(sheet) {
    addText(sheet, "h2", "Partner terms").id = "rig-share-title";
    const body = document.createElement("div");
    body.className = "share-body wn-body";
    const ul = document.createElement("ul");
    ul.className = "share-terms";
    [
      "No self-referral. Don't use your own affiliate link to earn commission on your own purchases.",
      "No spam. Share only with people who want to hear from you. Don't send unsolicited messages or make misleading claims.",
      "Be upfront. Tell people when your link is an affiliate link.",
      "Payouts through Gumroad. Gumroad tracks sales and pays commissions under its payout rules. Refunds can reverse commissions. Rig Log never collects your bank or payment details.",
      "You must also follow Gumroad's terms. Rig Log or Gumroad may remove partners who break these rules.",
    ].forEach(function (t) {
      const li = document.createElement("li");
      li.textContent = t;
      ul.appendChild(li);
    });
    body.appendChild(ul);
    const lab = document.createElement("label");
    lab.className = "share-agree";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "rig-share-agree";
    const span = document.createElement("span");
    span.textContent = "I agree to the Rig Log partner terms.";
    lab.appendChild(cb);
    lab.appendChild(span);
    body.appendChild(lab);
    sheet.appendChild(body);
    const actions = document.createElement("div");
    actions.className = "share-actions";
    const agree = btn("Agree and continue", "btn block", function () {
      if (!cb.checked) return;
      const prev = readPartner() || {};
      writePartner({ affiliateId: prev.affiliateId || "", termsVersion: termsVersion(), acceptedAt: Date.now() });
      setView("partner-3");
    });
    agree.disabled = true;
    cb.addEventListener("change", function () { agree.disabled = !cb.checked; });
    cb.addEventListener("click", function (ev) { ev.stopPropagation(); });
    actions.appendChild(agree);
    actions.appendChild(btn("Back", "btn secondary block", function () { setView("partner-1"); }));
    sheet.appendChild(actions);
  }

  function renderPartner3(sheet) {
    addText(sheet, "h2", "Get your affiliate link from Gumroad").id = "rig-share-title";
    const body = document.createElement("div");
    body.className = "share-body wn-body";
    addText(body, "p", "1. Create a Gumroad account or sign in, and confirm your email. 2. Apply to become a Rig Log affiliate. 3. Once you're approved, Gumroad will email you your affiliate link. You can also find it in your Gumroad Affiliated Products dashboard. 4. Set up your bank account or PayPal payout in Gumroad.");
    sheet.appendChild(body);
    const actions = document.createElement("div");
    actions.className = "share-actions";
    actions.appendChild(linkBtn("Apply on Gumroad", signupUrl()));
    actions.appendChild(btn("I have my link", "btn secondary block", function () { setView("partner-4"); }));
    actions.appendChild(btn("Do this later", "btn ghost block", function () { closeDialog({ dismiss: automaticOpen }); }));
    sheet.appendChild(actions);
  }

  function renderPartner4(sheet) {
    addText(sheet, "h2", "Paste your Rig Log affiliate link").id = "rig-share-title";
    const body = document.createElement("div");
    body.className = "share-body wn-body";
    const lab = document.createElement("label");
    lab.className = "field";
    const cap = document.createElement("span");
    cap.textContent = "Your Gumroad affiliate link";
    const input = document.createElement("input");
    input.type = "url";
    input.id = "rig-share-aff-input";
    input.placeholder = "https://gumroad.com/a/1234567";
    input.autocomplete = "off";
    input.spellcheck = false;
    lab.appendChild(cap);
    lab.appendChild(input);
    body.appendChild(lab);
    addText(body, "p", "Copy it from Gumroad's approval email or your Affiliated Products dashboard. Don't enter bank details here.", "help");
    const err = document.createElement("p");
    err.className = "form-error";
    err.id = "rig-share-aff-error";
    err.hidden = true;
    err.setAttribute("role", "alert");
    body.appendChild(err);
    sheet.appendChild(body);
    const actions = document.createElement("div");
    actions.className = "share-actions";
    actions.appendChild(btn("Save my link", "btn block", function () {
      const id = parseAffiliateLink(input.value);
      if (!id) {
        err.hidden = false;
        err.textContent = "That doesn't look like a Gumroad affiliate link. Paste the link from your Gumroad approval email. It should look like https://gumroad.com/a/1234567.";
        return;
      }
      const prev = readPartner() || {};
      writePartner({
        affiliateId: id,
        termsVersion: prev.termsVersion || termsVersion(),
        acceptedAt: prev.acceptedAt || Date.now(),
      });
      const rec = readJson(lsGet(REF_KEY));
      if (rec && String(rec.id) === id) lsDel(REF_KEY);
      toast("You're all set. Your share button now uses your affiliate link.");
      setView("share");
    }));
    actions.appendChild(linkBtn("Go to Gumroad", signupUrl()));
    actions.lastChild.className = "btn secondary";
    actions.appendChild(btn("Share plain link instead", "btn ghost block", function () { startShare("plain"); }));
    sheet.appendChild(actions);
    setTimeout(function () { try { input.focus(); } catch (e) { /* ignore */ } }, 0);
  }

  function renderManage(sheet) {
    addText(sheet, "h2", "Manage partner link").id = "rig-share-title";
    const body = document.createElement("div");
    body.className = "share-body wn-body";
    addText(body, "p", "Your affiliate share link:");
    const id = ownAffiliateId();
    const link = document.createElement("p");
    link.className = "share-saved-link";
    link.textContent = id ? affiliateShareUrl(id) : "";
    body.appendChild(link);
    sheet.appendChild(body);
    const actions = document.createElement("div");
    actions.className = "share-actions";
    actions.appendChild(btn("Update link", "btn block", function () { setView("partner-4"); }));
    actions.appendChild(btn("Stop sharing my affiliate link", "btn secondary block", function () {
      const prev = readPartner() || {};
      writePartner({ affiliateId: "", termsVersion: prev.termsVersion || 0, acceptedAt: prev.acceptedAt || 0 });
      toast("Affiliate link removed. Sharing now uses the plain Rig Log link.");
      closeDialog({ dismiss: false });
    }));
    actions.appendChild(btn("Not now", "btn ghost block", function () { closeDialog({ dismiss: false }); }));
    sheet.appendChild(actions);
  }

  function fillSheet(sheet) {
    sheet.textContent = "";
    const grip = document.createElement("div");
    grip.className = "wn-grip";
    grip.setAttribute("aria-hidden", "true");
    sheet.appendChild(grip);
    switch (view) {
      case "partner-1": renderPartner1(sheet); break;
      case "partner-2": renderPartner2(sheet); break;
      case "partner-3": renderPartner3(sheet); break;
      case "partner-4": renderPartner4(sheet); break;
      case "manage": renderManage(sheet); break;
      case "share":
      default:
        renderShareView(sheet);
        break;
    }
  }

  function setView(next) {
    view = next;
    if (!dialogEl) return;
    const sheet = dialogEl.querySelector(".share-sheet");
    if (sheet) fillSheet(sheet);
    const focusable = dialogEl.querySelector("button, a, input, textarea");
    if (focusable) try { focusable.focus(); } catch (e) { /* ignore */ }
  }

  function openDialog(startView, automatic) {
    cancelPending();
    if (dialogEl) closeDialog({ dismiss: false });
    lastFocus = document.activeElement;
    automaticOpen = !!automatic;
    closedByShare = false;
    view = startView || "share";
    const dlg = document.createElement("dialog");
    dlg.id = "rig-share-dialog";
    dlg.className = "share-dialog";
    dlg.setAttribute("aria-labelledby", "rig-share-title");
    const sheet = document.createElement("div");
    sheet.className = "share-sheet wn-sheet";
    dlg.appendChild(sheet);
    fillSheet(sheet);
    dlg.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (ev.target === dlg) closeDialog({ dismiss: automaticOpen });
    });
    dlg.addEventListener("cancel", function (ev) {
      ev.preventDefault();
      closeDialog({ dismiss: automaticOpen });
    });
    dlg.addEventListener("close", function () {
      if (dialogEl === dlg) closeDialog({ dismiss: automaticOpen && !closedByShare });
    });
    document.body.appendChild(dlg);
    dialogEl = dlg;
    if (automatic) {
      const state = readShareState();
      state.lastShownAt = Date.now();
      writeShareState(state);
      const sess = readSession() || { startedAt: Date.now(), shown: false, hiddenAt: 0 };
      sess.shown = true;
      writeSession(sess);
    }
    try {
      if (typeof dlg.showModal === "function") dlg.showModal();
      else dlg.setAttribute("open", "");
    } catch (e) {
      dlg.setAttribute("open", "");
    }
    const focusable = dlg.querySelector("button, a, input");
    if (focusable) try { focusable.focus(); } catch (e) { /* ignore */ }
  }

  function openShareDialog(automatic) {
    openDialog("share", automatic);
  }

  function openManualShare() {
    openShareDialog(false);
  }

  function openPartner() {
    if (!partnersEnabled()) {
      openManualShare();
      return;
    }
    if (hasPartnerLink()) {
      openDialog("manage", false);
      return;
    }
    const p = readPartner();
    if (p && p.acceptedAt && p.termsVersion === termsVersion()) openDialog("partner-3", false);
    else openDialog("partner-1", false);
  }

  function init(o) {
    opts = o || opts;
    try { localStorage.getItem(SHARE_KEY); } catch (e) { storageOk = false; }
    captureReferral();
    readReferral();
    ensureSession(!!(o && o.hadData));
    document.addEventListener("visibilitychange", onVisibility);
  }

  captureReferral();

  root.RigShare = {
    init: init,
    afterWin: afterWin,
    openManualShare: openManualShare,
    openPartner: openPartner,
    affiliateIdForCheckout: affiliateIdForCheckout,
    partnersEnabled: partnersEnabled,
    hasPartnerLink: hasPartnerLink,
    parseAffiliateLink: parseAffiliateLink,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
