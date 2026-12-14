// Treasure Raiders calculator — pure logic, no DOM.
//
// The game (in-game rules, checked 2026-12-13):
// - Each floor is a chamber of face-down tiles. A Pickaxe searches one tile. Before you start you pick
//   one Ultimate Treasure; finding it clears the floor and moves you to the next one.
// - Floors 5, 10, 15... are Supreme Chambers: more treasure, and the Ultimate Treasure is doubled.
// - The Ultimate Treasure's weight is 2, rising to 5 at your 7th search on a floor, 10 at the 13th and
//   20 at the 19th. It resets on the next floor. Common Chambers guarantee it on the 14th search, Supreme Chambers on the 22nd.
// - Clearing floors 2, 5, 10, 15 ... 50, then 60, 70, 80, 90 and 100 pays milestone rewards.
// - Event: 3 days. Up to 26 Pickaxes a day from Daily Missions. Pickaxes carry over.
//
// PLACEHOLDERS, to fill in when the event opens (search for "TODO"):
// - OTHER_WEIGHT / MISC: the weight and contents of the other tiles.
// - MILESTONES[].items: the rewards for clearing each milestone floor.
// - PACKS: the Pickaxe packs.
(function () {
  "use strict";

  const EVENT_DAYS = 3;
  const FREE_PER_DAY = 26;
  const MAX_FLOOR = 100; // the last milestone floor
  const COMMON_PITY = 14;
  const SUPREME_PITY = 22;
  // Ultimate Treasure weight by search number on a floor: [from search, weight].
  const WEIGHTS = [[1, 2], [7, 5], [13, 10], [19, 20]];
  // TODO: total weight of every other tile. 98 puts the first searches at a 2% chance.
  const OTHER_WEIGHT = 98;
  // TODO: what the other tiles hold: [item, qty, weight]. Empty means they aren't counted.
  const MISC = [];

  // The Ultimate Treasures to choose from (common-floor amounts; Supreme floors pay double).
  const TREASURES = [
    ["Lucky Hero Gear Chest", 22],
    ["Governor Gear Mats Chest", 20],
    ["Random Governor Charm Material Chest", 15],
    ["1h General Speedup", 32],
    ["Advanced Taming Mark", 5],
  ];
  const isSupreme = (floor) => floor % 5 === 0;
  const mult = (floor) => (isSupreme(floor) ? 2 : 1);

  // TODO: milestone rewards for clearing these floors.
  const MILESTONES = [2, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100].map((floor) => ({ floor, items: [] }));

  // TODO: Pickaxe packs, e.g. { key: "p1", name: "Pickaxe Pack", priceUSD: 4.99, pickaxes: 20, limit: 3, items: [["Gems", 1000]] }
  const PACKS = [];

  // ---------- one floor ----------
  const weightAt = (k) => WEIGHTS.reduce((w, [from, x]) => (k >= from ? x : w), WEIGHTS[0][1]);
  const pityOf = (floor) => (isSupreme(floor) ? SUPREME_PITY : COMMON_PITY);
  // Chance the k-th search on a floor finds the Ultimate Treasure, given it hasn't shown yet.
  const chanceAt = (k, floor) => (k >= pityOf(floor) ? 1 : weightAt(k) / (weightAt(k) + OTHER_WEIGHT));
  // dist[n] = chance the floor takes exactly n more searches, when `done` searches already missed.
  function floorDist(floor, done) {
    const pity = pityOf(floor), d = new Array(pity - done + 1).fill(0);
    let miss = 1;
    for (let k = done + 1; k <= pity; k++) { const p = chanceAt(k, floor); d[k - done] = miss * p; miss *= 1 - p; }
    return d;
  }
  // The odds table for one floor: per search, the chance it hits and the chance it's found by then.
  function oddsTable(floor) {
    const rows = [];
    let miss = 1;
    for (let k = 1; k <= pityOf(floor); k++) {
      const p = chanceAt(k, floor);
      rows.push({ k, weight: weightAt(k), p, hit: miss * p, by: 1 - miss * (1 - p) });
      miss *= 1 - p;
    }
    return rows;
  }

  // ---------- floors from where you are ----------
  // For each floor from `floor` up to MAX_FLOOR, the chance of having cleared it with t Pickaxes:
  // cdf[j][t] for t up to the worst case. Exact (no simulation).
  function progress(floor, done) {
    floor = Math.max(1, Math.min(MAX_FLOOR, Math.floor(floor) || 1));
    done = Math.max(0, Math.min(pityOf(floor) - 1, Math.floor(done) || 0));
    const floors = [], cdf = [];
    let mass = [1];
    for (let f = floor; f <= MAX_FLOOR; f++) {
      const d = floorDist(f, f === floor ? done : 0), next = new Array(mass.length + d.length - 1).fill(0);
      for (let a = 0; a < mass.length; a++) if (mass[a]) for (let b = 1; b < d.length; b++) next[a + b] += mass[a] * d[b];
      mass = next;
      const c = new Array(mass.length); let s = 0;
      for (let t = 0; t < mass.length; t++) { s += mass[t]; c[t] = Math.min(1, s); }
      floors.push(f); cdf.push(c);
    }
    const chance = (j, t) => { const c = cdf[j]; return t >= c.length - 1 ? 1 : t < 0 ? 0 : c[Math.floor(t)]; };
    const mean = (j) => { const c = cdf[j]; let m = 0; for (let t = 0; t < c.length; t++) m += 1 - c[t]; return m; };
    const quantile = (j, q) => { const c = cdf[j]; for (let t = 0; t < c.length; t++) if (c[t] >= q - 1e-12) return t; return c.length - 1; };
    return { start: floor, done, floors, chance, mean, quantile, worst: (j) => cdf[j].length - 1 };
  }

  // What `pickaxes` gets you from here: floors cleared, treasures, milestones, other tiles.
  function outcome(prog, pickaxes, treasure) {
    let floors = 0, treasures = 0, lastFloor = prog.start - 1, all = 0;
    const byFloor = prog.floors.map((f, j) => {
      const p = prog.chance(j, pickaxes);
      floors += p; treasures += p * mult(f); if (p >= 0.5) lastFloor = f;
      return p;
    });
    // Pickaxes left only once every floor is cleared.
    const j = prog.floors.length - 1;
    if (j >= 0 && byFloor[j] > 0) for (let t = 0; t < pickaxes; t++) all += prog.chance(j, t);
    const used = Math.max(0, pickaxes - all);
    const milestones = MILESTONES.map((m) => {
      const j = prog.floors.indexOf(m.floor);
      return m.floor < prog.start ? 1 : j < 0 ? 0 : byFloor[j];
    });
    // Quantiles of floors cleared: the highest floor reached with at least that chance.
    const reachedWith = (q) => { let f = prog.start - 1; byFloor.forEach((p, k) => { if (p >= q) f = prog.floors[k]; }); return f - prog.start + 1; };
    return { floors, treasures, byFloor, milestones, used, otherTiles: Math.max(0, used - floors),
      low: reachedWith(0.9), high: reachedWith(0.1), lastFloor, treasureQty: treasures * treasure[1] };
  }

  // Items from an outcome: the Ultimate Treasure, milestones (past ones are already yours), other tiles.
  function eventItems(prog, out, treasure) {
    const m = new Map();
    const add = (k, v) => { if (v) m.set(k, (m.get(k) || 0) + v); };
    add(treasure[0], out.treasureQty);
    MILESTONES.forEach((ms, i) => { if (ms.floor >= prog.start) ms.items.forEach(([k, q]) => add(k, q * out.milestones[i])); });
    const tw = MISC.reduce((a, x) => a + x[2], 0);
    if (tw) MISC.forEach(([k, q, w]) => add(k, (out.otherTiles * q * w) / tw));
    return m;
  }
  function packItems(bought) {
    const m = new Map();
    PACKS.forEach((p) => { const n = bought[p.key] || 0; if (n) p.items.forEach(([k, q]) => m.set(k, (m.get(k) || 0) + q * n)); });
    return m;
  }
  const packPickaxes = (bought) => PACKS.reduce((a, p) => a + p.pickaxes * (bought[p.key] || 0), 0);
  const spendUSD = (bought) => PACKS.reduce((a, p) => a + p.priceUSD * (bought[p.key] || 0), 0);

  // ---------- values: game item names → Value Guide masterlist ----------
  const ALIAS = {
    "1h General Speedup": ["1hr General Speed", 1],
    "100 Gems": ["Gems", 100], "1,000 Gems": ["Gems", 1000],
  };
  const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=";
  const VALUES_URL = SHEET + "552825098";
  const VALUES_PAGE = "https://mirakingshot.github.io/ks-value-guide/masterlist.html";
  // Saved 2026-12-13: dollars per item. Also used for items the live masterlist doesn't list.
  const VALUES_SNAPSHOT = {
    "Gems": { unit: 4.7 / 25000 }, "1hr General Speed": { unit: 0.1049 }, "Lucky Hero Gear Chest": { unit: 0.1967 },
    "Governor Gear Mats Chest": { unit: 0.1731 }, "Random Governor Charm Material Chest": { unit: 0.2289 }, "Advanced Taming Mark": { unit: 0.7858 },
  };
  const look = (name, values) => values[name] || VALUES_SNAPSHOT[name];
  function unitValue(name, values) {
    const a = ALIAS[name];
    if (a) { const v = look(a[0], values); return v ? v.unit * a[1] : 0; }
    const v = look(name, values);
    return v ? v.unit : 0;
  }
  function parseCSV(t) {
    const rows = []; let r = [], c = "", q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { r.push(c); c = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; r.push(c); rows.push(r); r = []; c = ""; }
      else c += ch;
    }
    if (c || r.length) { r.push(c); rows.push(r); }
    const [h, ...b] = rows.filter((x) => x.some((v) => v.trim()));
    if (!h) return [];
    return b.map((x) => Object.fromEntries(h.map((k, i) => [k.trim().toLowerCase(), (x[i] || "").trim()])));
  }
  const money = (s) => parseFloat(String(s).replace(/[$,\s]/g, ""));
  function parseValues(csv) {
    const m = {};
    for (const r of parseCSV(csv)) {
      if (!r.item || /^(true|yes|1|x)$/i.test(r.superseded || "")) continue;
      const qty = money(r.qty), usd = money(r.usd);
      if (qty > 0 && isFinite(usd)) m[r.item] = { unit: usd / qty, source: r.source || "" };
    }
    return m;
  }
  function valueItems(items, values) {
    const rows = [], unpriced = [];
    let total = 0;
    for (const [item, qty] of items) {
      if (!qty) continue;
      const u = unitValue(item, values);
      if (!u) { unpriced.push({ item, qty }); continue; }
      rows.push({ item, qty, unit: u, value: u * qty });
      total += u * qty;
    }
    rows.sort((a, b) => b.value - a.value);
    return { rows, unpriced, total };
  }

  window.TR = {
    EVENT_DAYS, FREE_PER_DAY, MAX_FLOOR, COMMON_PITY, SUPREME_PITY, WEIGHTS, OTHER_WEIGHT, MISC, TREASURES, MILESTONES, PACKS,
    isSupreme, mult, weightAt, pityOf, chanceAt, floorDist, oddsTable, progress, outcome, eventItems, packItems, packPickaxes, spendUSD,
    unitValue, VALUES_URL, VALUES_PAGE, VALUES_SNAPSHOT, parseValues, valueItems,
  };
})();
