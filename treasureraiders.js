// Treasure Raiders calculator — pure logic, no DOM.
//
// The game (in-game rules and Chances of Contents, checked 2026-12-14):
// - Each floor is a chamber of face-down tiles. A Pickaxe searches one tile. Before you start you pick
//   one Ultimate Treasure; finding it clears the floor and moves you to the next one.
// - Floors 5, 10, 15... are Supreme Chambers: more treasure, and the Ultimate Treasure is doubled.
// - Every floor has 25 tiles: the Ultimate Treasure and 24 others. A dug tile is gone.
// - The Ultimate Treasure's weight is 2, rising to 5 at your 7th search on a floor, 10 at the 13th and
//   20 at the 19th. It resets on the next floor. Common Chambers guarantee it on the 14th search, Supreme Chambers on the 22nd.
// - Clearing floors 2, 5, 10, 15 ... 50, then 60, 70, 80, 90 and 100 pays milestone rewards.
// - Event: 5 days. Daily Missions give 16 Pickaxes a day, 10 more for any purchase, and more for floors dug that day. Pickaxes carry over.
//
// STILL TO CHECK (search for "TODO"):
// - The crate in each Searcher Pack.
(function () {
  "use strict";

  const EVENT_DAYS = 5; // the Searcher Pack page showed 4d 23:56 left at the start
  // Daily Missions ("Treasure Notes", in-game 2026-12-14), refreshed every day:
  // rally a Terror 5, 5 Alliance Contributions 5, raise 30,000 Power 6 (FREE_PER_DAY), any purchase 10,
  // and floors dug that day: 1 → 3 Pickaxes, 3 → 10 Pickaxes, 6 → 1 Mithril, 10 → 2 Mithril, 15 → 3 Mithril.
  const FREE_PER_DAY = 16;
  const PURCHASE_MISSION = 10;
  const FLOOR_MISSIONS = [
    { floors: 1, pickaxes: 3 }, { floors: 3, pickaxes: 10 },
    { floors: 6, items: [["Mithril", 1]] }, { floors: 10, items: [["Mithril", 2]] }, { floors: 15, items: [["Mithril", 3]] },
  ];
  const MAX_FLOOR = 100; // the last milestone floor
  const COMMON_PITY = 14;
  const SUPREME_PITY = 22;
  // Ultimate Treasure weight by search number on a floor: [from search, weight].
  const WEIGHTS = [[1, 2], [7, 5], [13, 10], [19, 20]];
  // The other tiles (in-game "Chances of Contents", 2026-12-14): the same 24 tiles in both chambers,
  // weight 10 each. A tile you dig is gone, so each miss takes 10 off the others' weight.
  const TILE_WEIGHT = 10;
  const MISC = [ // [item, qty, weight]: each listed twice in-game, so weight 20
    ["100 XP Enhancement", 1, 20], ["5,000 Hero XP", 1, 20], ["100 Gems", 1, 20],
    ["10K Bread", 20, 20], ["10K Wood", 20, 20], ["10K Stone", 4, 20], ["10K Iron", 1, 20], ["Gold", 200, 20],
    ["5m General Speedup", 1, 20], ["5m Construction Speedup", 1, 20], ["5m Research Speedup", 1, 20], ["5m Training Speedup", 1, 20],
  ];
  const OTHER_WEIGHT = MISC.reduce((a, x) => a + x[2], 0); // 240

  // The Ultimate Treasures to choose from (Common Chamber amounts; Supreme Chambers pay double).
  const TREASURES = [
    ["Lucky Hero Gear Chest", 18],
    ["Governor Gear Mats Chest", 19],
    ["Random Governor Charm Material Chest", 14],
    ["1h General Speedup", 35],
    ["Advanced Taming Mark", 4],
  ];
  const isSupreme = (floor) => floor % 5 === 0;
  const mult = (floor) => (isSupreme(floor) ? 2 : 1);

  // Milestone rewards for clearing these floors (in-game "Total Treasure Search Rewards", 2026-12-14).
  const XP = "100 XP Enhancement", SHARD = "Mythic General Hero Shard", FH = "Forgehammer", LUCKY = "Lucky Hero Gear Chest", CUSTOM = "Custom Mythic Hero Gear Chest";
  const MILESTONES = [
    [2, XP, 40], [5, SHARD, 10], [10, FH, 60], [15, SHARD, 20], [20, XP, 100], [25, CUSTOM, 2], [30, FH, 80], [35, LUCKY, 80],
    [40, XP, 120], [45, SHARD, 30], [50, CUSTOM, 2], [60, LUCKY, 100], [70, SHARD, 50], [80, FH, 100], [90, XP, 160], [100, CUSTOM, 4],
  ].map(([floor, item, qty]) => ({ floor, items: [[item, qty]] }));

  // Searcher Packs (in-game, 2026-12-14): each once a day, the Mythic twice. VIP XP and resource chests
  // aren't counted. TODO: what's in each pack's crate.
  const pk = (key, name, priceUSD, pickaxes, perDay, items) => ({ key, name, priceUSD, pickaxes, perDay, limit: perDay * EVENT_DAYS, items });
  const PACKS = [
    pk("common", "Common Searcher Pack", 4.99, 18, 1, [["Gems", 2500], ["100 VIP XP", 25], ["Lv.2 Custom Resource Chest", 200], ["Common Searcher Crate", 1]]),
    pk("uncommon", "Uncommon Searcher Pack", 9.99, 36, 1, [["Gems", 5000], ["100 VIP XP", 40], ["Lv.2 Custom Resource Chest", 400], ["Uncommon Searcher Crate", 1]]),
    pk("rare", "Rare Searcher Pack", 19.99, 65, 1, [["Gems", 10000], ["100 VIP XP", 60], ["Lv.2 Custom Resource Chest", 800], ["Rare Searcher Crate", 1]]),
    pk("epic", "Epic Searcher Pack", 49.99, 130, 1, [["Gems", 25000], ["1,000 VIP XP", 12], ["Lv.3 Custom Resource Chest", 200], ["Epic Searcher Crate", 1]]),
    pk("mythic", "Mythic Searcher Pack", 99.99, 240, 2, [["Gems", 50000], ["1,000 VIP XP", 20], ["Lv.3 Custom Resource Chest", 400], ["Mythic Searcher Crate", 1]]),
  ];
  const JUNK = /VIP XP|Custom Resource Chest|Hero XP|Bread|Wood|Stone|Iron|^Gold$/i; // not counted

  // ---------- one floor ----------
  const weightAt = (k) => WEIGHTS.reduce((w, [from, x]) => (k >= from ? x : w), WEIGHTS[0][1]);
  const pityOf = (floor) => (isSupreme(floor) ? SUPREME_PITY : COMMON_PITY);
  // Chance the k-th search on a floor finds the Ultimate Treasure, given it hasn't shown yet.
  const otherAt = (k) => Math.max(0, OTHER_WEIGHT - TILE_WEIGHT * (k - 1));
  const chanceAt = (k, floor) => (k >= pityOf(floor) ? 1 : weightAt(k) / (weightAt(k) + otherAt(k)));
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

  // Luck levels. Average is the expected outcome; the others count only the floors that share of
  // players clear: Unlucky is what 3 in 4 players reach, Guaranteed is what even the worst luck reaches.
  const LUCK = [
    { key: "avg", label: "Average luck", q: null, note: "The average over every player." },
    { key: "unlucky", label: "Unlucky", q: 0.75, note: "What 3 in 4 players reach: plan with this to be fairly safe." },
    { key: "sure", label: "Guaranteed", q: 1, note: "What everyone reaches, even if every floor runs to its guarantee." },
  ];
  // Pickaxes needed to clear the j-th floor from here, at a luck level.
  const needFor = (prog, j, luck) => (luck === "avg" ? Math.ceil(prog.mean(j)) : luck === "unlucky" ? prog.quantile(j, 0.75) : prog.worst(j));
  function outcomeLuck(prog, pickaxes, treasure, luck) {
    if (luck === "avg" || !luck) return outcome(prog, pickaxes, treasure);
    let k = 0;
    while (k < prog.floors.length && needFor(prog, k, luck) <= pickaxes) k++;
    return outcomeFloors(prog, k, pickaxes, treasure);
  }
  // Exactly `k` floors cleared from here, using `pickaxes`.
  function outcomeFloors(prog, k, pickaxes, treasure) {
    const byFloor = prog.floors.map((f, j) => (j < k ? 1 : 0));
    const treasures = prog.floors.slice(0, k).reduce((a, f) => a + mult(f), 0);
    const milestones = MILESTONES.map((m) => (m.floor < prog.start ? 1 : m.floor < prog.start + k ? 1 : 0));
    return { floors: k, treasures, byFloor, milestones, used: pickaxes, otherTiles: Math.max(0, pickaxes - k),
      low: k, high: k, lastFloor: prog.start + k - 1, treasureQty: treasures * treasure[1] };
  }

  // The floor missions: the best way to spread `floors` cleared over the event's days (you can save
  // Pickaxes for a big day). Each day reaches one of the mission steps. Pickaxes come first (they
  // dig more floors), then Mithril from the floors to spare.
  const STEPS = [0, ...FLOOR_MISSIONS.map((m) => m.floors)];
  const stepGain = STEPS.map((s) => FLOOR_MISSIONS.filter((m) => m.floors <= s).reduce((a, m) => ({
    pickaxes: a.pickaxes + (m.pickaxes || 0), mithril: a.mithril + (m.items ? m.items[0][1] : 0) }), { pickaxes: 0, mithril: 0 }));
  const missionMemo = new Map();
  function floorMissions(floors, days) {
    floors = Math.max(0, Math.floor(floors)); days = days || EVENT_DAYS;
    const key = floors + "|" + days;
    if (missionMemo.has(key)) return missionMemo.get(key);
    // best[d][f]: most score from d days using at most f floors.
    let best = new Array(floors + 1).fill(null).map(() => ({ score: 0, pickaxes: 0, mithril: 0 }));
    for (let d = 0; d < days; d++) {
      const next = best.map((b, f) => {
        let top = b;
        STEPS.forEach((s, i) => {
          if (!s || s > f) return;
          const prev = best[f - s], g = stepGain[i];
          const score = prev.score + g.pickaxes * 1000 + g.mithril;
          if (score > top.score) top = { score, pickaxes: prev.pickaxes + g.pickaxes, mithril: prev.mithril + g.mithril };
        });
        return top;
      });
      best = next;
    }
    const r = best[floors];
    missionMemo.set(key, r);
    return r;
  }

  // ---------- the 5-day plan: which packs to buy and how many floors to clear each day ----------
  // Floor missions count the floors cleared that day, so the plan saves Pickaxes for big days.
  const gainOf_ = (s) => FLOOR_MISSIONS.reduce((a, m) => (m.floors <= s ? { p: a.p + (m.pickaxes || 0), m: a.m + (m.items ? m.items[0][1] : 0) } : a), { p: 0, m: 0 });
  // Pickaxes the missions have paid by the time you dig the s-th floor of the day (a reward comes after its floor).
  const paidBefore_ = (s) => FLOOR_MISSIONS.reduce((a, m) => a + (m.floors < s ? m.pickaxes || 0 : 0), 0);
  const GAIN = Array.from({ length: MAX_FLOOR + 2 }, (_, s) => gainOf_(s)), PAID = GAIN.map((_, s) => paidBefore_(s));
  const gainOf = (s) => GAIN[s], paidBefore = (s) => PAID[s];
  function needs(prog, luck) {
    const c = prog._needs || (prog._needs = {});
    if (!c[luck]) c[luck] = [0, ...prog.floors.map((f, j) => needFor(prog, j, luck))];
    return c[luck];
  }
  // Pickaxes that come in each day when everything but the daily missions comes on day 1.
  function canonIncome(T, buyDays) {
    const rest = Math.max(0, T - EVENT_DAYS * FREE_PER_DAY - PURCHASE_MISSION * buyDays);
    return Array.from({ length: EVENT_DAYS }, (_, d) => FREE_PER_DAY + (d < buyDays ? PURCHASE_MISSION : 0) + (d ? 0 : rest));
  }
  // Spreads packs over the days: one a day first (each day with a purchase pays the mission's 10 Pickaxes),
  // biggest first, then the rest as early as each pack's daily limit allows.
  function packSchedule(bought, add, dailyBuy, banked) {
    const units = [];
    PACKS.forEach((p) => {
      for (let i = 0; i < (bought[p.key] || 0); i++) units.push({ p, had: true });
      for (let i = 0; i < (add[p.key] || 0); i++) units.push({ p, had: false });
    });
    units.sort((a, b) => b.p.pickaxes - a.p.pickaxes || a.had - b.had);
    const days = Array.from({ length: EVENT_DAYS }, () => []);
    const room = (d, p) => days[d].filter((u) => u.p === p).length < p.perDay;
    const rest = dailyBuy ? units : units.slice(EVENT_DAYS);
    if (!dailyBuy) units.slice(0, EVENT_DAYS).forEach((u, d) => days[d].push(u));
    rest.forEach((u) => { const d = days.findIndex((_, i) => room(i, u.p)); days[d < 0 ? EVENT_DAYS - 1 : d].push(u); });
    return days.map((list, d) => {
      const packs = {};
      list.forEach((u) => { const k = u.p.key + (u.had ? ":had" : ""); packs[k] = (packs[k] || 0) + 1; });
      const pick = list.reduce((a, u) => a + u.p.pickaxes, 0), buy = dailyBuy || list.length > 0;
      return { packs, packPickaxes: pick, purchase: buy ? PURCHASE_MISSION : 0, free: FREE_PER_DAY, banked: d ? 0 : banked || 0,
        inc: FREE_PER_DAY + (buy ? PURCHASE_MISSION : 0) + pick + (d ? 0 : banked || 0) };
    });
  }
  // The plan from Pickaxes coming in `inc[d]` a day, at a luck: the most Mithril, then the most floors.
  // With `goal`, reaching that many floors comes first, and with `cap` the plan stops there. Exact over every way to split the floors into days.
  // At other lucks, ties go to the split closest to average luck's, day by day, so the plans look alike.
  function dayPlan(prog, inc, luck, goal, cap) {
    const ref = luck === "avg" ? null : dayPlan(prog, inc, "avg", goal, cap).days.map((d) => d.floors);
    const memo = prog._plans || (prog._plans = new Map());
    const key = luck + "|" + (goal || 0) + (cap ? "c" : "") + "|" + inc.join(",");
    if (memo.has(key)) return memo.get(key);
    const need = needs(prog, luck), K = goal && cap ? Math.min(goal, need.length - 1) : need.length - 1;
    let layer = new Map([[0, { F: 0, mp: 0, mith: 0, dist: 0, early: 0, prev: null, s: 0 }]]);
    let cum = 0;
    for (let d = 0; d < inc.length; d++) {
      cum += inc[d];
      const next = new Map();
      for (const st of layer.values()) {
        const have = cum + st.mp;
        for (let s = 0; st.F + s <= K; s++) {
          if (s && need[st.F + s] > have + paidBefore(s)) break;
          const g = gainOf(s), F = st.F + s, mp = st.mp + g.p, mith = st.mith + g.m, k = F * 1000 + mp;
          const cur = next.get(k);
          // Ties go to the split closest to average luck's (dist), then to clearing floors sooner (early = floors cleared by each day, added up).
          const early = st.early + F, dist = st.dist + (ref ? Math.abs(s - ref[d]) : 0);
          if (!cur || mith > cur.mith || (mith === cur.mith && (dist < cur.dist || (dist === cur.dist && early > cur.early)))) next.set(k, { F, mp, mith, dist, early, prev: st, s, cum });
        }
      }
      layer = next;
    }
    const score = (x) => (goal ? Math.min(x.F, goal) * 1e6 : 0) + x.mith * 1e3 + x.F;
    let end = null;
    for (const x of layer.values()) if (!end || score(x) > score(end) || (score(x) === score(end) && (x.mp > end.mp || (x.mp === end.mp && (x.dist < end.dist || (x.dist === end.dist && x.early > end.early)))))) end = x;
    const chain = [];
    for (let x = end; x && x.prev; x = x.prev) chain.unshift(x);
    const days = chain.map((x, d) => {
      const g = gainOf(x.s);
      return { day: d + 1, inc: inc[d], from: x.F - x.s, floors: x.s, missionPickaxes: g.p, mithril: g.m, left: x.cum + x.mp - need[x.F] };
    });
    const income = inc.reduce((a, x) => a + x, 0);
    const r = { days, floors: end.F, mithril: end.mith, missionPickaxes: end.mp, income, pickaxes: income + end.mp, left: income + end.mp - need[end.F] };
    memo.set(key, r);
    return r;
  }
  // A quick version for ranking many pack mixes: the same Mithril-first split of floors into days, but as if
  // every Pickaxe were there from day 1. split[F][m] = most mission Pickaxes from F floors paying m Mithril.
  let split = null;
  function splitTable() {
    if (split) return split;
    let t = [new Map([[0, 0]])];
    for (let d = 0; d < EVENT_DAYS; d++) {
      const n = Array.from({ length: MAX_FLOOR + 1 }, () => new Map());
      t.forEach((row, F) => row.forEach((p, m) => {
        for (let s = 0; F + s <= MAX_FLOOR; s++) {
          const g = gainOf(s), cur = n[F + s].get(m + g.m);
          if (cur == null || p + g.p > cur) n[F + s].set(m + g.m, p + g.p);
        }
      }));
      t = n;
    }
    return (split = t);
  }
  function quickPlan(prog, T, luck) {
    const need = needs(prog, luck), tbl = splitTable();
    const rank = (F, m, p) => [m, F, p];
    const better = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
    let best = { floors: 0, mithril: 0, missionPickaxes: 0 };
    for (let F = 1; F < need.length; F++) tbl[F].forEach((p, m) => {
      if (need[F] <= T + p && better(rank(F, m, p), rank(best.floors, best.mithril, best.missionPickaxes))) best = { floors: F, mithril: m, missionPickaxes: p };
    });
    return { ...best, income: T, pickaxes: T + best.missionPickaxes };
  }
  // Plays `T` Pickaxes (free, banked, bought) at a luck, with the quick plan's floor missions.
  function play(prog, T, treasure, luck) {
    const q = quickPlan(prog, T, luck || "avg");
    const out = outcomeLuck(prog, q.pickaxes, treasure, luck);
    return { ...out, base: T, pickaxes: q.pickaxes, missionPickaxes: q.missionPickaxes, missionItems: q.mithril ? [["Mithril", q.mithril]] : [], mithril: q.mithril };
  }
  // Plays Pickaxes coming in `inc` a day: the 5-day plan's floor missions, then the outcome of every Pickaxe.
  function playPlan(prog, inc, treasure, luck, goal, cap) {
    const plan = dayPlan(prog, inc, luck || "avg", goal, cap);
    if (cap) return { plan, mithril: plan.mithril };
    const out = outcomeLuck(prog, plan.pickaxes, treasure, luck);
    return { ...out, base: plan.income, pickaxes: plan.pickaxes, missionPickaxes: plan.missionPickaxes, missionItems: plan.mithril ? [["Mithril", plan.mithril]] : [], mithril: plan.mithril, plan };
  }

  // Items from an outcome:
  function eventItems(prog, out, treasure) {
    const m = new Map();
    const add = (k, v) => { if (v && !JUNK.test(k)) m.set(k, (m.get(k) || 0) + v); };
    add(treasure[0], out.treasureQty);
    MILESTONES.forEach((ms, i) => { if (ms.floor >= prog.start) ms.items.forEach(([k, q]) => add(k, q * out.milestones[i])); });
    const tw = MISC.reduce((a, x) => a + x[2], 0);
    if (tw) MISC.forEach(([k, q, w]) => add(k, (out.otherTiles * q * w) / tw));
    (out.missionItems || []).forEach(([k, q]) => add(k, q));
    return m;
  }
  function packItems(bought) {
    const m = new Map();
    PACKS.forEach((p) => { const n = bought[p.key] || 0; if (n) p.items.forEach(([k, q]) => { if (!JUNK.test(k)) m.set(k, (m.get(k) || 0) + q * n); }); });
    return m;
  }
  const packPickaxes = (bought) => PACKS.reduce((a, p) => a + p.pickaxes * (bought[p.key] || 0), 0);
  const spendUSD = (bought) => PACKS.reduce((a, p) => a + p.priceUSD * (bought[p.key] || 0), 0);

  // ---------- values: game item names → Value Guide masterlist ----------
  const ALIAS = {
    "1h General Speedup": ["1hr General Speed", 1],
    "100 Gems": ["Gems", 100], "1,000 Gems": ["Gems", 1000],
    "5m General Speedup": ["5m General Speed", 1], "5m Training Speedup": ["5m Training Speed", 1],
    "5m Construction Speedup": ["1h Const. Speedup", 1 / 12], "5m Research Speedup": ["1h Research Speed", 1 / 12],
  };
  const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=";
  const VALUES_URL = SHEET + "552825098";
  const VALUES_PAGE = "https://mirakingshot.github.io/ks-value-guide/masterlist.html";
  // Saved 2026-12-15 (Value Guide masterlist): dollars per item. Also used for items the live masterlist doesn't list.
  const VALUES_SNAPSHOT = {
    "Gems": { unit: 4.7 / 25000 }, "1hr General Speed": { unit: 0.104667 }, "5m General Speed": { unit: 0.00872222 }, "5m Training Speed": { unit: 0.00872222 },
    "1h Const. Speedup": { unit: 0.104667 }, "1h Research Speed": { unit: 0.104667 }, "Lucky Hero Gear Chest": { unit: 0.19625 },
    "Governor Gear Mats Chest": { unit: 0.172794 }, "Forgehammer": { unit: 0.19625 }, "100 XP Enhancement": { unit: 0.112143 },
    "Custom Mythic Hero Gear Chest": { unit: 10.42 }, "Mythic General Hero Shard": { unit: 0.45 }, "Mithril": { unit: 4.52 }, "Random Governor Charm Material Chest": { unit: 0.228969 }, "Advanced Taming Mark": { unit: 0.785 },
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
      if (!(qty > 1e-3)) continue;
      const u = unitValue(item, values);
      if (!u) { unpriced.push({ item, qty }); continue; }
      rows.push({ item, qty, unit: u, value: u * qty });
      total += u * qty;
    }
    rows.sort((a, b) => b.value - a.value);
    return { rows, unpriced, total };
  }

  window.TR = {
    EVENT_DAYS, FREE_PER_DAY, PURCHASE_MISSION, FLOOR_MISSIONS, MAX_FLOOR, COMMON_PITY, SUPREME_PITY, WEIGHTS, OTHER_WEIGHT, MISC, TREASURES, MILESTONES, PACKS,
    isSupreme, mult, weightAt, pityOf, chanceAt, floorDist, oddsTable, progress, outcome, LUCK, needFor, outcomeLuck, outcomeFloors, floorMissions, play, canonIncome, packSchedule, dayPlan, playPlan, quickPlan, eventItems, packItems, packPickaxes, spendUSD,
    unitValue, VALUES_URL, VALUES_PAGE, VALUES_SNAPSHOT, parseValues, valueItems,
  };
})();
