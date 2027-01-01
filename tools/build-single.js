#!/usr/bin/env node
/**
 * Bundle the app into one HTML file (all CSS/JS inline, icons as data URIs, no CDNs).
 * Usage: node tools/build-single.js
 * Writes rig-log.html at the site root (next to app/)
 */
"use strict";
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
// The app's files live in app/ (served at /app/); the single file is written to the site root.
const appDir = fs.existsSync(path.join(root, "app", "index.html")) ? path.join(root, "app") : root;
const read = (p) => fs.readFileSync(path.join(appDir, p), "utf8");
const b64 = (p, mime) => {
  const buf = fs.readFileSync(path.join(appDir, p));
  return `data:${mime};base64,${buf.toString("base64")}`;
};

const css = read("css/app.css");
const scripts = [
  "js/config.js",
  "js/stats.js",
  "js/migrate.js",
  "js/updates.js",
  "js/license.js",
  "js/share.js",
  "js/commerce.js",
  "js/export.js",
  "js/qr.js",
  "js/sync.js",
  "js/sync-ui.js",
  "js/backup.js",
  "js/backup-ui.js",
  "js/checklist-data.js",
  "js/app.js",
].map(read).join("\n\n");

const changelog = JSON.stringify(JSON.parse(read("changelog.json"))).replace(/</g, "\\u003c");

const favicon = b64("icons/favicon.png", "image/png");
const apple = b64("icons/apple-touch-icon.png", "image/png");
const icon192 = b64("icons/icon-192.png", "image/png");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#14532d">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Rig Log">
  <meta name="description" content="Offline maintenance tracker for your RV, vehicles, and generator.">
  <link rel="icon" type="image/png" href="${favicon}">
  <link rel="apple-touch-icon" href="${apple}">
  <title>Rig Log</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
window.RIG_LOG_SINGLE = true;
window.RIG_CHANGELOG = ${changelog};
${scripts}
  </script>
</body>
</html>
`;

const out = path.join(root, "rig-log.html");
fs.writeFileSync(out, html);
console.log("Wrote", out, "(" + html.length + " bytes)");
void icon192;
