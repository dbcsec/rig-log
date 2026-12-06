# Releasing Rig Log

Rig Log is a static site on GitHub Pages (www.getriglog.com). Installed copies update themselves:
when a new version is published, the app downloads it in the background and shows
"A new version of Rig Log is ready." with an **Update** button. After updating, people see a
one-time "What's new" sheet built from `changelog.json`. Their logs are never touched by an update.

## Ship an update

From the repo folder, with your changes committed (or ready to commit):

```bash
tools/release.sh 1.2.20 "First thing that changed, in plain words" "Second thing"
```

That one command:

1. bumps the version in `js/app.js`, the cache name in `sw.js` (`rig-log-vNN` + 1), adds the
   notes to `changelog.json`, and rebuilds `rig-log.html`;
2. runs sanity checks (syntax, every cached file exists, versions agree, changelog has real notes,
   migrations are in order) and stops before committing if anything is wrong;
3. refuses to run if private files (`tools/make-code.js`, `server/`) are in the folder or in git;
4. commits `Version X.Y.Z: ...`, tags `vX.Y.Z`, and pushes;
5. waits until the live site serves the new version (it looks the address up over DNS-over-HTTPS
   and uses `curl --resolve`, because the build box's DNS can be flaky).

No notes on the command line? It adds a `TODO` entry to `changelog.json` and stops. Write the
notes there and run the same command again.

Other options: `--verify X.Y.Z` (only check the live site), `--no-verify`, `--no-git` (bump and
check only, for trying it on a copy).

## Changing how saved data is stored

Add a step to the end of `MIGRATIONS` in `js/migrate.js` (`to` = last number + 1). It runs once on
each phone at the next launch, on a copy of the data; if it fails, the original data is kept and it
retries next launch. A copy of the pre-migration data is kept in localStorage
(`riglog-premigrate-vN`). Backups imported from older versions are migrated the same way.

## Rules

- Never call `skipWaiting()` on install in `sw.js`; updates switch over only when the person taps
  Update (or after every Rig Log window is closed).
- Every file the app loads must be listed in `ASSETS` in `sw.js` (the release check enforces this).
