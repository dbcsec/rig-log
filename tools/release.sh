#!/usr/bin/env bash
# Rig Log release helper (safe to publish: no secrets, no server code).
#
#   tools/release.sh 1.2.20 "Fixed the fuel chart" "Faster startup"
#   tools/release.sh 1.2.20                      # if you already wrote the changelog entry yourself
#   tools/release.sh --verify 1.2.20             # only check what the live site is serving
#   tools/release.sh --no-git 1.2.20 "note"      # bump + sanity check only (for testing on a copy)
#
# What it does: bump the version everywhere (js/app.js, the cache name in sw.js, changelog.json,
# the single-file rig-log.html), run sanity checks, commit, tag vX.Y.Z, push, then check the live
# site is serving the new version. See RELEASING.md.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

NO_GIT=0; NO_VERIFY=0; VERIFY_ONLY=0; VERSION=""; BULLETS=()
for a in "$@"; do
  case "$a" in
    --no-git) NO_GIT=1 ;;
    --no-verify) NO_VERIFY=1 ;;
    --verify) VERIFY_ONLY=1 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) if [ -z "$VERSION" ]; then VERSION="$a"; else BULLETS+=("$a"); fi ;;
  esac
done

die() { echo "release: $*" >&2; exit 1; }
say() { echo "==> $*"; }

[ -n "$VERSION" ] || die "usage: tools/release.sh X.Y.Z [\"changelog bullet\" ...]"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "version must look like 1.2.20 (got '$VERSION')"
command -v node >/dev/null || die "node is required"

SITE="$(tr -d ' \r\n' < CNAME 2>/dev/null || true)"; SITE="${SITE:-www.getriglog.com}"

# ---------------------------------------------------------------- live-site check
# The box's DNS can be unreliable, so look the address up over HTTPS (DNS-over-HTTPS) and pin it
# with curl --resolve. Retries because GitHub Pages takes a minute or two to publish.
doh_ip() {
  local ip
  ip="$(curl -fsS --max-time 10 -H 'accept: application/dns-json' "https://cloudflare-dns.com/dns-query?name=$SITE&type=A" 2>/dev/null \
        | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const a=(JSON.parse(s).Answer||[]).filter(x=>x.type===1);console.log(a.length?a[a.length-1].data:"")}catch(e){}})' || true)"
  if [ -z "$ip" ]; then
    ip="$(curl -fsS --max-time 10 "https://dns.google/resolve?name=$SITE&type=A" 2>/dev/null \
        | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const a=(JSON.parse(s).Answer||[]).filter(x=>x.type===1);console.log(a.length?a[a.length-1].data:"")}catch(e){}})' || true)"
  fi
  echo "$ip"
}
live_get() { # path
  local ip; ip="$(doh_ip)"
  if [ -n "$ip" ]; then
    curl -fsS --max-time 20 --resolve "$SITE:443:$ip" -H 'Cache-Control: no-cache' "https://$SITE/$1?cb=$RANDOM$RANDOM"
  else
    curl -fsS --max-time 20 -H 'Cache-Control: no-cache' "https://$SITE/$1?cb=$RANDOM$RANDOM"
  fi
}
verify_live() { # version cache
  local v="$1" want_cache="$2" tries=40 i sw app cl
  say "Checking https://$SITE serves $v ($want_cache) ..."
  for i in $(seq 1 $tries); do
    sw="$(live_get sw.js 2>/dev/null || true)"; app="$(live_get js/app.js 2>/dev/null || true)"; cl="$(live_get changelog.json 2>/dev/null || true)"
    if grep -q "const CACHE = \"$want_cache\"" <<<"$sw" \
       && grep -q "const APP_VERSION = \"$v\"" <<<"$app" \
       && node -e 'const j=JSON.parse(process.argv[1]);process.exit(j.entries[0].version===process.argv[2]?0:1)' "$cl" "$v" 2>/dev/null; then
      say "LIVE: $SITE is serving v$v ($want_cache)."
      return 0
    fi
    echo "    not live yet (try $i/$tries), waiting 20s ..."; sleep 20
  done
  return 1
}

cur_cache() { sed -n 's/^const CACHE = "\(rig-log-v[0-9]*\)";.*/\1/p' sw.js; }

if [ "$VERIFY_ONLY" = 1 ]; then
  verify_live "$VERSION" "$(cur_cache)" || die "the live site is not serving v$VERSION yet (GitHub Pages can take a few minutes; run --verify again)"
  exit 0
fi

# ---------------------------------------------------------------- preflight
if [ "$NO_GIT" = 0 ]; then
  git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "not a git checkout"
  [ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || die "switch to the main branch first"
  git fetch -q origin
  [ -z "$(git rev-list HEAD..origin/main)" ] || die "origin/main has commits you don't have. Run: git pull --ff-only"
  dirty="$(git status --porcelain | grep -v ' changelog.json$' || true)"
  [ -z "$dirty" ] || die "working tree has other changes (commit or discard them first):"$'\n'"$dirty"
  ! git rev-parse "v$VERSION" >/dev/null 2>&1 || die "tag v$VERSION already exists"
fi

# Private files must never be in the public repo.
FORBIDDEN=(tools/make-code.js server)
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  for f in "${FORBIDDEN[@]}"; do
    [ -z "$(git ls-files -- "$f")" ] || die "$f is tracked in this public repo. Remove it from git first."
    git check-ignore -q "$f" 2>/dev/null || [ ! -e "$f" ] || die "$f exists in this folder; it must not be in the public repo (move it out)."
  done
fi

CUR_VER="$(sed -n 's/^  const APP_VERSION = "\([0-9.]*\)".*/\1/p' js/app.js)"
[ -n "$CUR_VER" ] || die "could not read APP_VERSION from js/app.js"
CUR_CACHE="$(cur_cache)"; [ -n "$CUR_CACHE" ] || die "could not read CACHE from sw.js"
node -e 'const c=s=>s.split(".").map(Number),a=c(process.argv[1]),b=c(process.argv[2]);for(let i=0;i<3;i++){if(a[i]!==b[i])process.exit(a[i]>b[i]?0:1)}process.exit(1)' "$VERSION" "$CUR_VER" \
  || die "$VERSION is not newer than the current version $CUR_VER"
NEW_N=$(( ${CUR_CACHE##*-v} + 1 )); NEW_CACHE="rig-log-v$NEW_N"
TODAY="$(date +%F)"

# ---------------------------------------------------------------- changelog entry
HAS_ENTRY="$(node -e 'const j=JSON.parse(require("fs").readFileSync("changelog.json","utf8"));console.log(j.entries.some(e=>e.version===process.argv[1])?1:0)' "$VERSION")"
if [ "$HAS_ENTRY" = 0 ]; then
  if [ ${#BULLETS[@]} -eq 0 ]; then
    node -e '
      const fs=require("fs"),j=JSON.parse(fs.readFileSync("changelog.json","utf8"));
      j.entries.unshift({version:process.argv[1],date:process.argv[2],bullets:["TODO: say what changed, in plain words"]});
      fs.writeFileSync("changelog.json",JSON.stringify(j,null,2)+"\n");' "$VERSION" "$TODAY"
    die "added a stub for v$VERSION to changelog.json. Replace the TODO bullet with what changed, then run the same command again."
  fi
  BJSON="$(node -e 'console.log(JSON.stringify(process.argv.slice(1)))' "${BULLETS[@]}")"
  node -e '
    const fs=require("fs"),j=JSON.parse(fs.readFileSync("changelog.json","utf8"));
    j.entries.unshift({version:process.argv[1],date:process.argv[2],bullets:JSON.parse(process.argv[3])});
    fs.writeFileSync("changelog.json",JSON.stringify(j,null,2)+"\n");' "$VERSION" "$TODAY" "$BJSON"
  say "Added v$VERSION to changelog.json"
elif [ ${#BULLETS[@]} -gt 0 ]; then
  say "changelog.json already has v$VERSION; keeping it (ignoring the bullets you passed)."
fi

revert_bump() { git checkout -q -- js/app.js sw.js rig-log.html 2>/dev/null || true; }
if [ "$NO_GIT" = 0 ]; then trap 'rc=$?; if [ $rc -ne 0 ]; then echo "release: stopped; undoing the version bump (changelog.json kept)." >&2; revert_bump; fi' EXIT; fi

# ---------------------------------------------------------------- bump
say "Bumping $CUR_VER -> $VERSION and $CUR_CACHE -> $NEW_CACHE"
node -e '
  const fs=require("fs"),[v,cache]=process.argv.slice(1);
  let a=fs.readFileSync("js/app.js","utf8");
  a=a.replace(/const APP_VERSION = "[0-9.]+"; \/\/ keep in step with CACHE in sw\.js \(rig-log-v\d+\)/,
              `const APP_VERSION = "${v}"; // keep in step with CACHE in sw.js (${cache})`);
  fs.writeFileSync("js/app.js",a);
  let s=fs.readFileSync("sw.js","utf8");
  s=s.replace(/^const CACHE = "rig-log-v\d+";/m,`const CACHE = "${cache}";`);
  fs.writeFileSync("sw.js",s);' "$VERSION" "$NEW_CACHE"
[ -f tools/build-single.js ] && node tools/build-single.js >/dev/null

# ---------------------------------------------------------------- sanity checks
say "Sanity checks"
node - "$VERSION" "$NEW_CACHE" <<'NODE'
const fs = require("fs"), path = require("path"), cp = require("child_process");
const [v, cache] = process.argv.slice(2);
const bad = [];
const ok = (c, m) => { if (!c) bad.push(m); };
const read = (p) => fs.readFileSync(p, "utf8");
for (const f of fs.readdirSync("js").filter((n) => n.endsWith(".js"))) {
  try { cp.execFileSync(process.execPath, ["--check", path.join("js", f)], { stdio: "pipe" }); } catch (e) { bad.push("syntax error in js/" + f); }
}
try { cp.execFileSync(process.execPath, ["--check", "sw.js"], { stdio: "pipe" }); } catch (e) { bad.push("syntax error in sw.js"); }
let cl; try { cl = JSON.parse(read("changelog.json")); } catch (e) { bad.push("changelog.json is not valid JSON"); }
try { JSON.parse(read("manifest.json")); } catch (e) { bad.push("manifest.json is not valid JSON"); }
const app = read("js/app.js"), sw = read("sw.js"), html = read("rig-log.html");
ok(app.includes(`const APP_VERSION = "${v}"; // keep in step with CACHE in sw.js (${cache})`), "js/app.js version/cache line not updated");
ok(sw.includes(`const CACHE = "${cache}";`), "sw.js cache name not updated");
ok(html.includes(`const APP_VERSION = "${v}"`), "rig-log.html was not rebuilt with the new version");
if (cl) {
  const top = cl.entries[0];
  ok(top && top.version === v, "top changelog entry is not v" + v);
  ok(top && Array.isArray(top.bullets) && top.bullets.length && top.bullets.every((b) => typeof b === "string" && b.trim() && !/^TODO/i.test(b)), "changelog v" + v + " has no real bullets (replace the TODO)");
  const vs = cl.entries.map((e) => e.version); ok(new Set(vs).size === vs.length, "duplicate versions in changelog.json");
}
const assets = [...sw.matchAll(/^\s+"(\.\/[^"]*)",?$/gm)].map((m) => m[1]).filter((p) => p !== "./");
for (const a of assets) ok(fs.existsSync(a), "sw.js lists " + a + " but that file does not exist (the install would fail)");
for (const m of read("index.html").matchAll(/<script src="([^"]+)"/g)) ok(assets.includes("./" + m[1]), "index.html loads " + m[1] + " but sw.js does not cache it (offline would break)");
ok(assets.includes("./changelog.json") && assets.includes("./js/updates.js") && assets.includes("./js/migrate.js"), "sw.js must cache changelog.json, js/updates.js and js/migrate.js");
// data migrations must be a gap-free, ordered list ending at DATA_VERSION
try {
  const M = require(path.resolve("js/migrate.js"));
  M.MIGRATIONS.forEach((m, i) => ok(m.to === i + 1, "migrations must be numbered 1,2,3... in order (found to=" + m.to + " at position " + (i + 1) + ")"));
  const old = { equipment: [{ id: "e1" }], services: null, settings: {} };
  const r = M.migrate(old);
  ok(!r.error && r.to === M.DATA_VERSION && Array.isArray(r.data.services) && r.data.equipment.length === 1, "migration self-test failed");
} catch (e) { bad.push("could not run migrate.js: " + e.message); }
if (bad.length) { console.error("Sanity check FAILED:\n - " + bad.join("\n - ")); process.exit(1); }
console.log("    ok (" + assets.length + " cached files, version " + v + ", cache " + cache + ")");
NODE

if [ "$NO_GIT" = 1 ]; then say "--no-git: stopping after bump and sanity check."; exit 0; fi

# ---------------------------------------------------------------- commit, tag, push
say "Checking nothing private is about to be published"
git add -A
if git diff --cached --name-only | grep -E '(^|/)(make-code\.js|server/)' >/dev/null; then die "a private file is staged; aborting"; fi
git diff --cached --name-status | sed 's/^/    /'
FIRST="${BULLETS[0]:-$(node -e 'const j=JSON.parse(require("fs").readFileSync("changelog.json","utf8"));console.log(j.entries[0].bullets[0])')}"
MSG_BODY="$(node -e 'const j=JSON.parse(require("fs").readFileSync("changelog.json","utf8"));console.log(j.entries[0].bullets.map(b=>"- "+b).join("\n"))')"
git commit -q -m "Version $VERSION: $FIRST" -m "$MSG_BODY"$'\n\n'"Service worker cache $NEW_CACHE."
git tag "v$VERSION"
trap - EXIT
say "Pushing main and v$VERSION"
git push origin main "v$VERSION"
git log -1 --format='    %h %s'

if [ "$NO_VERIFY" = 1 ]; then say "--no-verify: skipping the live check."; exit 0; fi
verify_live "$VERSION" "$NEW_CACHE" || die "pushed, but the live site is not serving v$VERSION yet. Wait a few minutes and run: tools/release.sh --verify $VERSION"
