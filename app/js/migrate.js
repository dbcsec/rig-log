/* Rig Log — stored-data migrations.
   Saved data carries a `dataVersion`. On load (and on backup import) every migration whose `to` is
   higher than the data's version runs, in order. To change how data is stored:
     1. Add a new entry at the END of MIGRATIONS with `to` = previous `to` + 1.
     2. Make run(state) change the data in place (it gets a copy; the original is kept if it throws).
     3. Keep it safe to run on already-correct data.
   Data with no dataVersion (saved by v1.2.18 or earlier) counts as version 0.
   Works in the browser and in Node (tests). No dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RigMigrate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const LISTS = ["equipment", "services", "reminders", "tasks", "fuel"];

  const MIGRATIONS = [
    {
      to: 1,
      name: "baseline: stamp existing data and make sure every list and settings block exists",
      run(st) {
        LISTS.forEach((k) => { if (!Array.isArray(st[k])) st[k] = []; });
        if (!st.settings || typeof st.settings !== "object") st.settings = {};
        if (!Array.isArray(st.settings.team)) st.settings.team = [];
      },
    },
  ];

  const latest = (list) => (list || MIGRATIONS).reduce((m, x) => Math.max(m, x.to), 0);

  function versionOf(st) {
    const v = Number(st && st.dataVersion);
    return Number.isInteger(v) && v >= 0 ? v : 0;
  }

  /* Returns { data, from, to, ran: [names], newer, error }.
     - data is a migrated copy (or the original object when nothing needed to run).
     - If a migration throws, `data` is the untouched original, `error` says which one failed,
       and nothing is stamped, so the next launch tries again.
     - Data from a newer app version (dataVersion above ours) is left exactly as it is. */
  function migrate(input, list) {
    list = (list || MIGRATIONS).slice().sort((a, b) => a.to - b.to);
    const target = latest(list);
    const from = versionOf(input);
    const out = { data: input, from, to: from, ran: [], newer: false, error: null };
    if (!input || typeof input !== "object") return out;
    if (from > target) { out.newer = true; return out; }
    const todo = list.filter((m) => m.to > from);
    if (!todo.length) return out;
    let work;
    try { work = JSON.parse(JSON.stringify(input)); } catch (e) { out.error = "could not copy data: " + (e && e.message); return out; }
    for (const m of todo) {
      try { m.run(work); } catch (e) {
        out.error = "migration to v" + m.to + " failed: " + (e && e.message);
        out.ran = [];
        return out;
      }
      work.dataVersion = m.to;
      out.ran.push(m.name || "v" + m.to);
    }
    out.data = work;
    out.to = work.dataVersion;
    return out;
  }

  return { MIGRATIONS, DATA_VERSION: latest(MIGRATIONS), migrate, versionOf };
});
