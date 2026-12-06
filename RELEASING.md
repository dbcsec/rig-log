# Releasing Rig Log

Rig Log is a static site on GitHub Pages (www.getriglog.com). Installed copies update themselves:
when a new version is published, the app downloads it in the background and shows
"A new version of Rig Log is ready." with an **Update** button. After updating, people see a
one-time "What's new" sheet built from `app/changelog.json`. Their logs are never touched by an update.

## Ship an update

From the repo folder, with your changes committed (or ready to commit):

```bash
tools/release.sh 1.2.20 "First thing that changed, in plain words" "Second thing"
```

That one command:

1. bumps the version in `app/js/app.js`, the cache name in `app/sw.js` (`rig-log-vNN` + 1), adds the
   notes to `app/changelog.json`, and rebuilds `rig-log.html`;
2. runs sanity checks (syntax, every cached file exists, versions agree, changelog has real notes,
   migrations are in order) and stops before committing if anything is wrong;
3. refuses to run if private files (`tools/make-code.js`, `server/`) are in the folder or in git;
4. commits `Version X.Y.Z: ...`, tags `vX.Y.Z`, and pushes;
5. waits until the live site serves the new version (it looks the address up over DNS-over-HTTPS
   and uses `curl --resolve`, because the build box's DNS can be flaky).

No notes on the command line? It adds a `TODO` entry to `app/changelog.json` and stops. Write the
notes there and run the same command again.

Other options: `--verify X.Y.Z` (only check the live site), `--no-verify`, `--no-git` (bump and
check only, for trying it on a copy).

## Changing how saved data is stored

Add a step to the end of `MIGRATIONS` in `app/js/migrate.js` (`to` = last number + 1). It runs once on
each phone at the next launch, on a copy of the data; if it fails, the original data is kept and it
retries next launch. A copy of the pre-migration data is kept in localStorage
(`riglog-premigrate-vN`). Backups imported from older versions are migrated the same way.

## Rules

- Never call `skipWaiting()` on install in `app/sw.js`; updates switch over only when the person taps
  Update (or after every Rig Log window is closed).
- Every file the app loads must be listed in `ASSETS` in `app/sw.js` (the release check enforces this).

## Where things live

- The app is in `app/` and is served at `https://www.getriglog.com/app/`. Everything above (`app/js`, `app/sw.js`,
  `app/changelog.json`, ...) is relative to that folder. `rig-log.html` (the single-file download) stays at the site root.
- The site root holds the marketing landing page (`index.html`, plus `css/` and `assets/`), `sw.js` (the **forwarder**, see below),
  a copy of `manifest.json` (identical to `app/manifest.json`; the release check enforces it), and `rig-log.html`.
- The manifest `id` is `https://www.getriglog.com/` and must never change: it is what keeps the installed icon the same install.
  `start_url` and `scope` are `/app/`.
- **Root `sw.js` is a forwarder, not the app worker.** Phones installed before v1.2.22 have a worker registered at `/sw.js`
  and their Home Screen icon opens `/index.html` (iOS never refreshes that). The forwarder takes over from the old worker,
  caches nothing, and sends those launches (also offline, and the old Share POST) to `/app/`. Do not delete or retire it
  until the roll-out has passed (see the plan below).
- The root `index.html` is the marketing landing page. Its “Open Rig Log” buttons and `var APP` point at `/app/`.
  Ordinary visits stay on the landing page. Standalone Home Screen launches and `#/...` deep links are sent to `/app/`.

## Phase 2: putting the landing page at `/`

The landing page and its plan live in `/workspace/rig-log-landing/` (`DEPLOY-PLAN.md`). Publish it only when:
1. v1.2.22 (or later) has been live for at least 3 weeks, so nearly every active phone has opened the app at the new address.
2. The landing page's top and bottom "Open Rig Log" links, and `var APP` in its script, are `/app/` (the script then sends
   standalone Home Screen launches, `#/...` links and share/partner-import links on to `/app/`).
3. The landing page registers no service worker and links no manifest that starts at `/` (link `/app/manifest.json` if at all).
4. Keep the root `sw.js` forwarder exactly as it is. It caches nothing, so it never serves the landing page as an app,
   and it still turns an offline launch from an old icon into the offline app. Deleting `/sw.js` makes browsers drop that worker
   (offline launches from old icons would then show nothing). Retire it much later, only if you accept that.
5. Update `404.html` so `/app/...` typos don't loop, and the Gumroad receipt copy.
Then run the phone smoke test (fresh visit, existing install online and offline, `#/sync-join/` link, `/rig-log.html`, apex 301).
