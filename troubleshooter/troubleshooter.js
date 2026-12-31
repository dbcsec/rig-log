(function () {
  "use strict";
  var root = document.getElementById("troubleshooter");
  var I = window.RigInsurance;
  var esc = I.esc;
  var systems = [];
  var state = { system: null, symptom: null, step: 0, result: "" };

  function route() {
    var h = location.hash.replace(/^#\/?/, "");
    if (h === "main" || h === "rig-insurance") return;
    var p = h.split("/");
    var sy = systems.filter(function (s) { return s.id === p[0]; })[0] || null;
    var sm = sy ? sy.symptoms.filter(function (s) { return s.id === p[1]; })[0] || null : null;
    var step = sm && /^\d+$/.test(p[2] || "") ? Math.min(Number(p[2]), sm.checks.length) : 0;
    var result = "";
    if (sm && sm.emergency) result = "emergency";
    else if (sm && p[2] === "fixed") {
      result = "fixed";
      step = Math.max(0, Math.min(Number(p[3]) || 0, sm.checks.length - 1));
    } else if (sm && step >= sm.checks.length) result = "pro";
    state = { system: sy, symptom: sm, step: step, result: result };
  }

  function go(parts) {
    var hash = parts.length ? "#/" + parts.join("/") : "#/";
    if (location.hash === hash) { render(); }
    else location.hash = hash;
    // Location hashes are handled by hashchange.
  }

  function summary() {
    var s = state.system, p = state.symptom;
    if (!s || !p) return "";
    var lines = ["Rig Log RV Troubleshooter", "System: " + s.name, "Symptom: " + p.name];
    if (state.result === "fixed") {
      var previous = p.checks.slice(0, state.step).map(function (c) { return c.title; });
      if (previous.length) lines.push("Tried without success: " + previous.join("; "));
      lines.push("Fixed by: " + p.checks[state.step].title);
      lines.push("Estimated cost: " + p.checks[state.step].cost);
    } else if (state.result === "emergency") {
      lines.push("Status: Possible propane leak or alarm. Stopped and seeking emergency or professional help.");
    } else if (state.result === "pro") {
      lines.push("Status: Not fixed. Time for a pro.");
      lines.push("Tried: " + p.checks.map(function (c) { return c.title; }).join("; "));
      lines.push(p.pro);
    } else {
      lines.push("Status: Troubleshooting at check " + (state.step + 1) + " of " + p.checks.length + ": " + p.checks[state.step].title);
      if (state.step) lines.push("Tried without success: " + p.checks.slice(0, state.step).map(function (c) { return c.title; }).join("; "));
    }
    return lines.join("\n");
  }

  function title() {
    var p = state.symptom;
    if (state.result === "fixed") return "Fixed: " + p.checks[state.step].title;
    return p.name;
  }

  function logHTML() {
    var q = new URLSearchParams();
    var d = new Date();
    q.set("date", d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
    q.set("title", title());
    var ins = I.current();
    if (ins.equipmentId) q.set("equipmentId", ins.equipmentId);
    return '<div class="ts-log"><div class="ts-actions"><a class="btn btn-outline" id="log-fix" href="/app/#/services/new?' + esc(q.toString()) + '">Log this fix</a>' +
      '<button class="ts-link-btn" type="button" data-action="copy">Copy summary</button></div>' +
      '<p class="ts-muted ts-small">Log this fix opens a new Rig Log service entry with a title filled in and copies the details so you can paste them into Notes.</p>' +
      '<p class="ts-status" id="copy-status" role="status"></p></div>';
  }

  function copy(text, quiet) {
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.className = "ts-copy-area";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      area.remove();
      done(ok);
    }
    function done(ok) {
      var el = document.getElementById("copy-status");
      if (!el) return;
      if (ok) el.textContent = "Summary copied.";
      else if (!quiet) {
        el.innerHTML = 'Could not copy automatically. Select and copy the summary below.<textarea class="ts-manual-copy" aria-label="Troubleshooting summary" readonly></textarea>';
        el.querySelector("textarea").value = text;
        el.querySelector("textarea").focus();
        el.querySelector("textarea").select();
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); }
      catch (e) { fallback(); }
    } else fallback();
  }

  function breadcrumbs() {
    if (!state.system) return "";
    var html = '<nav class="ts-crumbs" aria-label="Troubleshooting steps"><a href="#/">All systems</a>';
    if (state.symptom) html += '<span aria-hidden="true">/</span><a href="#/' + esc(state.system.id) + '">' + esc(state.system.name) + '</a><span aria-hidden="true">/</span><span>' + esc(state.symptom.name) + "</span>";
    html += "</nav>";
    return html;
  }

  function render() {
    if (!systems.length) return;
    var s = state.system, p = state.symptom;
    var html = "";
    if (s && (s.chassis || state.result === "pro" || state.result === "emergency")) html += I.roadsideHTML();
    html += breadcrumbs();

    if (!s) {
      html += '<h2 tabindex="-1">Pick a system</h2><div class="ts-grid">' + systems.map(function (x) {
        return '<a class="ts-choice" href="#/' + esc(x.id) + '"><span class="ts-icon" aria-hidden="true">' + x.icon + '</span><span><strong>' + esc(x.name) + "</strong><span>" + esc(x.intro) + "</span></span></a>";
      }).join("") + "</div>";
    } else if (!p) {
      html += '<p class="ts-kicker">' + esc(s.name) + '</p><h2 tabindex="-1">What’s going wrong?</h2><div class="ts-symptoms">' +
        pOrSymptoms(s) + "</div>";
    } else if (state.result === "fixed") {
      html += '<div class="ts-panel ts-success"><p class="ts-kicker">Nice work</p><h2 tabindex="-1">Glad it’s fixed</h2><p>The check that solved it: <strong>' + esc(p.checks[state.step].title) + "</strong>. Write it down while it’s fresh so you know what worked next time.</p>" +
        logHTML() + '<div class="ts-actions"><button type="button" class="ts-link-btn" data-action="back">Back to this check</button><a href="#/">Troubleshoot another problem</a></div></div>';
    } else if (state.result === "emergency") {
      html += '<div class="ts-panel ts-emergency"><p class="ts-kicker">Emergency</p><h2 tabindex="-1">Get out now. Time for a pro</h2><p>' + esc(p.emergency) + '</p><div class="ts-actions"><a class="btn ts-danger" href="tel:911">Call 911</a></div><h3>What to tell the shop</h3><p>' + esc(p.pro) + "</p>" + logHTML() + "</div>";
    } else if (state.result === "pro") {
      html += '<div class="ts-panel"><p class="ts-kicker">All checks tried</p><h2 tabindex="-1">Time for a pro</h2><p>These checks didn’t solve the problem. Stop before taking apart anything you’re not trained to repair.</p><h3>What to tell the shop</h3><p>' + esc(p.pro) + "</p><h3>Checks you tried</h3><ol class=\"ts-list\">" +
        p.checks.map(function (c) { return "<li>" + esc(c.title) + "</li>"; }).join("") + "</ol>" +
        logHTML() + '<div class="ts-actions"><button type="button" class="ts-link-btn" data-action="back">Back to last check</button><a href="#/' + esc(s.id) + "/" + esc(p.id) + '">Start these checks again</a></div></div>';
    } else {
      var c = p.checks[state.step];
      html += '<div class="ts-panel"><div class="ts-progress-label"><span>Check ' + (state.step + 1) + " of " + p.checks.length + '</span><span>Cheapest and easiest first</span></div>' +
        '<progress max="' + p.checks.length + '" value="' + (state.step + 1) + '" aria-label="Troubleshooting progress"></progress>' +
        '<h2 tabindex="-1">' + esc(c.title) + '</h2><p class="ts-check-text">' + esc(c.text) + "</p>" +
        '<dl class="ts-meta"><div><dt>Estimated cost</dt><dd><span class="ts-badge">' + esc(c.cost) + "</span></dd></div><div><dt>Tools needed</dt><dd>" + esc(c.tools) + "</dd></div></dl>" +
        (c.safety ? '<div class="ts-safety"><strong>Safety note</strong><p>' + esc(c.safety) + "</p></div>" : "") +
        '<div class="ts-answer"><button class="btn" type="button" data-action="fixed">Fixed it</button><button class="btn btn-outline" type="button" data-action="next">Still broken</button></div>' +
        '<p class="ts-muted ts-small ts-hint">If this check doesn’t apply to your rig, choose Still broken to skip it.</p>' +
        (state.step ? '<button class="ts-link-btn" type="button" data-action="back">← Previous check</button>' : "") +
        logHTML() + "</div>";
    }
    root.innerHTML = html;
  }
  function pOrSymptoms(s) {
    return s.symptoms.map(function (x) {
      return '<a class="ts-choice ts-symptom" href="#/' + esc(s.id) + "/" + esc(x.id) + '"><strong>' + esc(x.name) + '</strong><span aria-hidden="true">→</span></a>';
    }).join("");
  }

  root.addEventListener("click", function (e) {
    var log = e.target.closest("#log-fix");
    if (log) {
      copy(summary(), true);
      return;
    }
    var b = e.target.closest("[data-action]");
    if (!b) return;
    var s = state.system, p = state.symptom;
    var action = b.dataset.action;
    if (action === "copy") return copy(summary(), false);
    if (!s || !p) return;
    var base = [s.id, p.id];
    if (action === "fixed") go(base.concat(["fixed", String(state.step)]));
    if (action === "next") go(base.concat([String(state.step + 1)]));
    if (action === "back") {
      var step = state.result === "fixed" ? state.step : Math.max(0, state.step - 1);
      go(base.concat([String(step)]));
    }
  });

  window.addEventListener("hashchange", function () {
    var h = location.hash.replace(/^#\/?/, "");
    if (h === "main" || h === "rig-insurance") return;
    route();
    render();
    var heading = root.querySelector("h2");
    if (heading) {
      heading.focus({ preventScroll: true });
      root.scrollIntoView({ block: "start", behavior: "auto" });
    }
  });
  document.addEventListener("riginsurancechange", function () {
    if (!systems.length) return;
    // Update insurance-dependent pieces without resetting the current step.
    var existing = root.querySelector(".ts-roadside");
    var s = state.system;
    var needed = s && (s.chassis || state.result === "pro" || state.result === "emergency");
    if (existing) existing.remove();
    if (needed && I.roadsideHTML()) root.insertAdjacentHTML("afterbegin", I.roadsideHTML());
    var log = document.getElementById("log-fix");
    if (log) {
      var tmp = document.createElement("div");
      tmp.innerHTML = logHTML();
      log.setAttribute("href", tmp.querySelector("#log-fix").getAttribute("href"));
    }
  });

  function init() {
    fetch("/troubleshooter/data.json").then(function (r) {
      if (!r.ok) throw new Error("Could not load troubleshooting data");
      return r.json();
    }).then(function (d) {
      systems = d.systems;
      route();
      render();
    }).catch(function () {
      root.innerHTML = '<div class="ts-panel"><h2>Couldn’t load the troubleshooter</h2><p>Connect to the internet and reload this page. If you smell propane, leave the RV and call 911 from outside.</p></div>';
    });
  }
  init();
})();
