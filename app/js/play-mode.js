/* Google Play (TWA) mode for Rig Log.
   The Play build of the Android app (package com.getriglog.app) starts at /app/?src=play.
   In that mode the app is free-only: every Gumroad purchase, upgrade, checkout and pricing
   element is hidden, and existing license holders can still enter a key.
   Detection: ?src=play, a saved flag, or a launch referrer of android-app://com.getriglog.app.
   The flag lives in sessionStorage, plus localStorage only when the page runs installed
   (standalone display, as the TWA does), so a normal browser tab on the website is never
   switched to Play mode by the saved flag. Without the flag this file changes nothing. */
(function (root) {
  var KEY = "riglog-play";
  var doc = root.document;

  function standalone() {
    try {
      return !!(root.matchMedia && (root.matchMedia("(display-mode: standalone)").matches ||
        root.matchMedia("(display-mode: fullscreen)").matches ||
        root.matchMedia("(display-mode: minimal-ui)").matches)) || root.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function get(store) {
    try { return root[store].getItem(KEY) === "1"; } catch (e) { return false; }
  }
  function set(store) {
    try { root[store].setItem(KEY, "1"); } catch (e) { /* storage blocked */ }
  }

  var fromQuery = false;
  try { fromQuery = new URLSearchParams(root.location.search).get("src") === "play"; } catch (e) { /* ignore */ }
  var ref = "";
  try { ref = String(doc.referrer || ""); } catch (e) { /* ignore */ }
  var fromTwa = ref.indexOf("android-app://com.getriglog.app") === 0;
  var installed = standalone();
  var on = fromQuery || fromTwa || get("sessionStorage") || (installed && get("localStorage"));
  if (on) {
    set("sessionStorage");
    if (installed || fromTwa) set("localStorage");
  }
  root.RIG_PLAY = on;
  if (!on || !doc || !doc.documentElement) return;

  doc.documentElement.classList.add("rig-play");
  var css = "html.rig-play [data-action=\"buy\"]," +
    "html.rig-play [data-nav=\"#/upgrade\"]:not([data-play-keep])," +
    "html.rig-play a[href=\"#/upgrade\"]:not([data-play-keep])," +
    "html.rig-play a[href*=\"gumroad.com\"]," +
    "html.rig-play .plan-buys,html.rig-play .plan-year-buy,html.rig-play .plan-trial," +
    "html.rig-play .saashub-card,html.rig-play .saashub-badge{display:none!important}";
  var style = doc.createElement("style");
  style.id = "rig-play-css";
  style.appendChild(doc.createTextNode(css));
  (doc.head || doc.documentElement).appendChild(style);

  // Gumroad store links (header "Guides" and footer) are hidden on the tool pages.
  function scrubLinks() {
    if (!doc.querySelectorAll) return;
    var links = doc.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var h = a.getAttribute("href") || "";
      if (/gumroad\.com/i.test(h)) {
        a.style.display = "none";
        a.setAttribute("data-play-hidden", "1");
      }
    }
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", scrubLinks);
  else scrubLinks();
})(typeof globalThis !== "undefined" ? globalThis : this);
