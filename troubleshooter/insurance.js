(function () {
  "use strict";
  var KEY = "riglog-rig-insurance-v1";
  var FIELDS = ["insurer", "policy", "roadside", "renewal", "premium", "year", "make", "vin"];
  var rigs = [];
  var data = load();

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clean(o) {
    var out = { quotes: [] };
    o = o && typeof o === "object" ? o : {};
    FIELDS.forEach(function (k) { out[k] = o[k] == null ? "" : String(o[k]); });
    out.equipmentId = o.equipmentId ? String(o.equipmentId) : "";
    out.useRig = !!o.useRig;
    out.quotes = Array.isArray(o.quotes) ? o.quotes.filter(function (q) { return q && typeof q === "object"; }) : [];
    return out;
  }
  function load() {
    try { return clean(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return clean({}); }
  }
  function write(next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      data = next;
      return true;
    } catch (e) { return false; }
  }
  function findRig(id) {
    return rigs.filter(function (r) { return String(r.id) === String(id); })[0] || null;
  }
  function current() {
    var out = clean(data);
    var r = data.useRig && findRig(data.equipmentId);
    if (r) {
      out.year = String(r.year || "");
      out.make = String(r.make || "");
      out.vin = String(r.vin || "");
    }
    return out;
  }
  function phoneHref(v) {
    var s = String(v || "").trim();
    if (!/^[+\d\s().-]+$/.test(s)) return "";
    var digits = s.replace(/\D/g, "");
    if (digits.length < 3 || digits.length > 20) return "";
    return "tel:" + (s.charAt(0) === "+" ? "+" : "") + digits;
  }
  function daysUntil(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    var n = new Date();
    return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
  }
  function money(n) {
    return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
  }
  function $ (id) { return document.getElementById(id); }
  function status(id, text, error) {
    var el = $(id);
    if (el) { el.textContent = text; el.classList.toggle("ts-error", !!error); }
  }

  function readApp() {
    function mirror() {
      try { return JSON.parse(localStorage.getItem("riglog-state") || "null"); } catch (e) { return null; }
    }
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v || mirror()); } }
      setTimeout(function () { finish(null); }, 1500);
      if (!window.indexedDB) return finish(null);
      try {
        // Opening without a version avoids changing the app's database.
        var req = indexedDB.databases ? indexedDB.databases() : Promise.resolve(null);
        req.then(function (list) {
          if (list && !list.some(function (d) { return d.name === "rig-log"; })) return finish(null);
          if (!list && !mirror()) return finish(null);
          var open = indexedDB.open("rig-log");
          open.onupgradeneeded = function () {
            try { open.transaction.abort(); } catch (e) {}
          };
          open.onerror = function () { finish(null); };
          open.onsuccess = function () {
            var db = open.result;
            try {
              if (!db.objectStoreNames.contains("kv")) { db.close(); return finish(null); }
              var tx = db.transaction("kv", "readonly");
              var get = tx.objectStore("kv").get("riglog-state");
              get.onsuccess = function () { finish(get.result); };
              tx.oncomplete = function () { db.close(); };
              tx.onerror = function () { db.close(); finish(null); };
              tx.onabort = function () { db.close(); finish(null); };
            } catch (e) { db.close(); finish(null); }
          };
        }).catch(function () { finish(null); });
      } catch (e) { finish(null); }
    }).then(function (st) {
      rigs = st && Array.isArray(st.equipment) ? st.equipment.filter(function (r) { return r && typeof r === "object"; }) : [];
    });
  }

  function roadsideHTML() {
    var d = current();
    var href = phoneHref(d.roadside);
    if (!href) return "";
    return '<div class="ts-roadside"><div><strong>Roadside assistance</strong><span>' + esc(d.roadside) + '</span></div><a class="btn" href="' + esc(href) + '">Call roadside</a></div>';
  }

  function field(name, label, type, extra) {
    return '<label class="tool-field">' + label + '<input name="' + name + '" type="' + (type || "text") + '" ' + (extra || 'maxlength="120"') + ' autocomplete="off"></label>';
  }

  function buildCard() {
    var mount = $("rig-insurance");
    if (!mount) return;
    mount.innerHTML =
      '<div class="ts-card-head"><div><h2 id="rig-insurance-title">My Rig &amp; Insurance</h2>' +
      '<p class="ts-muted">Save these details once so they are ready when something goes wrong. All fields are optional.</p></div></div>' +
      '<p class="ts-private">Stored only in this browser’s localStorage. These details and your quotes are never sent anywhere.</p>' +
      '<div id="rig-summary"></div>' +
      '<details id="rig-details"><summary id="rig-edit-label">Add my rig and insurance details</summary>' +
      '<form id="rig-form" class="tool-form ts-form" novalidate>' +
      '<label class="tool-field ts-wide" id="rig-source-wrap" hidden>Use a rig saved in Rig Log' +
      '<select id="rig-source"></select><span class="ts-muted ts-small">Choosing a saved rig reads its year, make and VIN from the Rig Log app. Saving this card does not change the app or its synced data.</span></label>' +
      field("insurer", "Insurer name") +
      field("policy", "Policy number") +
      field("roadside", "Roadside assistance phone", "tel", 'maxlength="30" inputmode="tel" placeholder="e.g. 555-123-4567"') +
      field("renewal", "Renewal date", "date", "") +
      field("premium", "Current annual premium ($)", "number", 'min="0" step="0.01" inputmode="decimal"') +
      '<div class="ts-wide ts-subhead">Rig details (optional)</div>' +
      field("year", "Rig year", "text", 'maxlength="4" inputmode="numeric"') +
      field("make", "Rig make", "text", 'maxlength="80"') +
      field("vin", "VIN", "text", 'maxlength="24" autocapitalize="characters" spellcheck="false"') +
      '<div class="ts-actions ts-wide"><button class="btn" type="submit">Save details</button><button class="btn btn-outline" type="button" id="rig-delete">Delete saved details and quotes</button></div>' +
      '<p class="ts-wide ts-status" id="rig-status" role="status"></p>' +
      '</form></details>' +
      (document.body.dataset.page === "troubleshooter" ? '<p class="ts-more"><a href="/insurance/">Open Insurance Saver to compare coverage and quotes →</a></p>' : "");

    var form = $("rig-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var next = clean(load());
      var saved = data;
      // Preserve quotes currently in memory if storage is unavailable.
      next = clean(load());
      FIELDS.forEach(function (k) { next[k] = String(form.elements[k].value || "").trim(); });
      if (next.roadside && !phoneHref(next.roadside)) return status("rig-status", "Enter a phone number using digits, spaces, parentheses, dashes or a leading +.", true);
      if (next.year && !/^\d{4}$/.test(next.year)) return status("rig-status", "Enter the rig year as four digits, such as 1986.", true);
      if (next.premium && (!Number.isFinite(Number(next.premium)) || Number(next.premium) < 0)) return status("rig-status", "Enter an annual premium of $0 or more.", true);
      if (next.renewal && daysUntil(next.renewal) === null) return status("rig-status", "Enter a valid renewal date.", true);
      var source = $("rig-source").value;
      var r = findRig(source);
      next.equipmentId = r ? String(r.id) : "";
      next.useRig = !!r && next.year === String(r.year || "") && next.make === String(r.make || "") && next.vin === String(r.vin || "");
      if (next.useRig) { next.year = ""; next.make = ""; next.vin = ""; }
      next.vin = next.vin.toUpperCase();
      if (!write(next)) {
        return status("rig-status", "Could not save. This browser may be blocking storage or be out of space.", true);
      }
      renderAll();
      fillForm();
      status("rig-status", "Saved on this device.");
      $("rig-details").open = false;
    });
    $("rig-source").addEventListener("change", function () {
      var r = findRig(this.value);
      form.elements.year.value = r ? String(r.year || "") : "";
      form.elements.make.value = r ? String(r.make || "") : "";
      form.elements.vin.value = r ? String(r.vin || "") : "";
    });
    $("rig-delete").addEventListener("click", function () {
      if (!window.confirm("Delete the rig, insurance details and quotes saved on these pages? Your Rig Log app records will stay as they are.")) return;
      try {
        localStorage.removeItem(KEY);
        data = clean({});
        fillForm();
        renderAll();
        status("rig-status", "Deleted from this browser.");
      } catch (e) { status("rig-status", "Could not delete the saved details from this browser.", true); }
    });
  }

  function hasSaved() {
    try { return localStorage.getItem(KEY) !== null; } catch (e) { return false; }
  }
  function fillForm() {
    var form = $("rig-form");
    if (!form) return;
    var d = current();
    var select = $("rig-source");
    select.innerHTML = '<option value="">Enter rig details separately</option>' + rigs.map(function (r) {
      var label = r.name || [r.year, r.make, r.model].filter(Boolean).join(" ") || "Saved rig";
      return '<option value="' + esc(r.id) + '">' + esc(label) + '</option>';
    }).join("");
    $("rig-source-wrap").hidden = !rigs.length;
    if (!hasSaved() && rigs.length) {
      var first = rigs[0];
      select.value = String(first.id);
      d.year = String(first.year || "");
      d.make = String(first.make || "");
      d.vin = String(first.vin || "");
    } else {
      select.value = findRig(d.equipmentId) ? d.equipmentId : "";
    }
    FIELDS.forEach(function (k) { form.elements[k].value = d[k]; });
  }

  function renderAll() {
    var d = current();
    var days = daysUntil(d.renewal);
    var reminder = $("renewal-reminder");
    if (reminder) {
      var msg = "";
      if (days !== null && days >= 0 && days <= 30) {
        var when = days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days";
        msg = "A gentle reminder: your" + (d.insurer ? " " + d.insurer : "") + " RV insurance renews " + when + ".";
      } else if (days !== null && days < 0) {
        msg = "The renewal date you saved has passed. Check that your coverage is still active, then update the date.";
      }
      reminder.hidden = !msg;
      var link = document.body.dataset.page === "insurance" ? "#insurance-saver" : "/insurance/";
      reminder.innerHTML = msg ? esc(msg) + ' <a href="' + link + '">Review insurance</a>' : "";
    }
    var summary = $("rig-summary");
    if (summary) {
      var rows = [];
      function row(label, value) {
        if (value !== "") rows.push("<div><dt>" + label + "</dt><dd>" + value + "</dd></div>");
      }
      row("Insurer", esc(d.insurer));
      row("Policy number", esc(d.policy));
      row("Roadside assistance", phoneHref(d.roadside) ? '<a href="' + esc(phoneHref(d.roadside)) + '">' + esc(d.roadside) + "</a>" : "");
      var renewalText = "";
      if (days !== null) {
        var p = d.renewal.split("-");
        renewalText = new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      }
      row("Renewal date", esc(renewalText));
      row("Annual premium", d.premium === "" ? "" : esc(money(d.premium)));
      row("Rig", esc([d.year, d.make].filter(Boolean).join(" ")));
      row("VIN", esc(d.vin));
      summary.innerHTML = rows.length ? '<dl class="ts-details">' + rows.join("") + "</dl>" : "";
      $("rig-edit-label").textContent = rows.length ? "Edit my rig and insurance details" : "Add my rig and insurance details";
    }
    var shop = $("shop-reminder");
    if (shop) {
      shop.hidden = !(days !== null && days >= 0 && days <= 45);
      if (!shop.hidden) {
        shop.innerHTML = '<h2>Time to shop your RV insurance</h2><p>Your renewal is ' +
          (days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days") +
          '. Compare similar coverage and ask for written quotes before your current policy ends.</p>';
        var compare = $("compare-coverage");
        if (compare) compare.open = true;
      }
    }
    renderQuotes();
    document.dispatchEvent(new Event("riginsurancechange"));
  }

  function renderQuotes() {
    var out = $("quotes-out");
    if (!out) return;
    var d = current();
    var quotes = data.quotes;
    if (!quotes.length) {
      out.innerHTML = '<p class="ts-muted">No quotes saved yet.</p>';
      return;
    }
    var min = Math.min.apply(null, quotes.map(function (q) { return Number(q.premium); }));
    var hasCurrent = d.premium !== "" && Number.isFinite(Number(d.premium));
    var cheapest = quotes.filter(function (q) { return Number(q.premium) === min; });
    var names = cheapest.map(function (q) { return q.company; }).join(", ");
    var message = "Lowest quote: " + names + " at " + money(min) + " per year.";
    if (hasCurrent) {
      var diff = Math.round((Number(d.premium) - min) * 100) / 100;
      if (diff > 0) message += " That's " + money(diff) + " less per year than your current premium of " + money(d.premium) + ".";
      else if (diff < 0) message += " Your current premium of " + money(d.premium) + " is " + money(-diff) + " less per year.";
      else message += " That matches your current premium.";
    } else {
      message += " Add your current annual premium above to compare.";
    }
    out.innerHTML = '<p class="ts-quote-summary">' + esc(message) + '</p><div class="table-scroll"><table class="sched-table ts-quotes"><thead><tr><th scope="col">Company</th><th scope="col">Annual premium</th><th scope="col">Deductible</th><th scope="col">Notes</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      quotes.map(function (q, i) {
        var low = Number(q.premium) === min;
        var comparison = "";
        if (hasCurrent) {
          var delta = Math.round((Number(q.premium) - Number(d.premium)) * 100) / 100;
          comparison = '<span class="ts-compare">' + (delta < 0 ? esc(money(-delta)) + " less than current" : delta > 0 ? esc(money(delta)) + " more than current" : "Same as current") + "</span>";
        }
        return '<tr' + (low ? ' class="ts-cheapest"' : "") + '><td data-label="Company">' + esc(q.company) +
          (low ? '<span class="ts-badge">Lowest quote</span>' : "") +
          '</td><td data-label="Annual premium">' + esc(money(q.premium)) + comparison +
          '</td><td data-label="Deductible">' + (q.deductible === "" || q.deductible == null ? "—" : esc(money(q.deductible))) +
          '</td><td data-label="Notes">' + esc(q.notes || "") +
          '</td><td><button type="button" class="ts-link-btn" data-remove-quote="' + i + '" aria-label="Remove quote from ' + esc(q.company) + '">Remove</button></td></tr>';
      }).join("") + "</tbody></table></div>";
  }

  var quoteForm = $("quote-form");
  if (quoteForm) {
    quoteForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = quoteForm.elements;
      var company = f.company.value.trim();
      var premium = f.premium.value.trim();
      var deductible = f.deductible.value.trim();
      if (!company || premium === "" || !Number.isFinite(Number(premium)) || Number(premium) < 0) {
        return status("quote-status", "Enter the company and an annual premium of $0 or more.", true);
      }
      if (deductible !== "" && (!Number.isFinite(Number(deductible)) || Number(deductible) < 0)) {
        return status("quote-status", "Enter a deductible of $0 or more, or leave it blank.", true);
      }
      var next = load();
      next.quotes.push({ company: company, premium: Number(premium), deductible: deductible === "" ? "" : Number(deductible), notes: f.notes.value.trim() });
      if (!write(next)) return status("quote-status", "Could not save this quote in this browser.", true);
      quoteForm.reset();
      renderAll();
      status("quote-status", "Quote saved on this device.");
    });
    $("quotes-out").addEventListener("click", function (e) {
      var b = e.target.closest("[data-remove-quote]");
      if (!b) return;
      var next = load();
      next.quotes.splice(Number(b.dataset.removeQuote), 1);
      if (!write(next)) return status("quote-status", "Could not remove this quote from browser storage.", true);
      renderAll();
      status("quote-status", "Quote removed.");
    });
  }

  window.RigInsurance = { esc: esc, current: current, roadsideHTML: roadsideHTML, daysUntil: daysUntil };

  if ("serviceWorker" in navigator) {
    function setupOffline() {
      ["/troubleshooter/sw.js", "/insurance/sw.js"].forEach(function (url) {
        navigator.serviceWorker.register(url).then(function (reg) {
          var worker = reg.active || reg.waiting || reg.installing;
          if (worker) {
            if (worker.state === "activated") worker.postMessage({ type: "RESTORE_GUIDES" });
            else worker.addEventListener("statechange", function () {
              if (worker.state === "activated") worker.postMessage({ type: "RESTORE_GUIDES" });
            });
          }
        }).catch(function () {});
      });
    }
    if (document.readyState === "complete") setupOffline();
    else window.addEventListener("load", setupOffline);
    window.addEventListener("online", setupOffline);
  }

  buildCard();
  fillForm();
  renderAll();
  function refresh() {
    return readApp().then(function () { data = load(); renderAll(); });
  }
  refresh().then(fillForm);
  window.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null || e.key === "riglog-state") {
      refresh().then(function () {
        var details = $("rig-details");
        if (details && !details.open) fillForm();
      });
    }
  });
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) refresh().then(fillForm);
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) renderAll();
  });
})();
