// Christmas Festival: Snow Hunt calculator. Pure logic, no DOM.
//
// Model (from the in-game rules, kingdom days 323–448):
// - Each stage hides treasures under snow tiles. The treasures' shapes are shown; where they lie isn't.
// - Every dig costs 1 Snow Shovel; frozen tiles take two hits. A stage is done when every treasure tile is dug.
// - Digging is simulated as: dig unknown tiles until you hit a treasure, then dig out the rest of that
//   treasure (its shape is known), and repeat until every treasure is found. Better guesses from the
//   board's shape can beat this, so treat the numbers as a fair estimate, not a floor.
// - Shovels: 5 to start, daily tasks for 3 days, 5 each from stages 1–3, and the Finder Set packs.
(function () {
  "use strict";

  const DAYS = 3;
  const START = 5;
  const DAILY_FREE = 30; // login, a Terror rally, 30,000 Power from troops
  const DAILY_BUY = 20; // "Make any purchase 1 time(s)"

  // [stage, tiles, frozen tiles, treasures, treasure tiles, rewards]
  const STAGES = [
    [1, 16, 0, 1, 2, [["Wish Echo (3-Day)", 1], ["Snow Shovel", 5], ["Lucky Hero Gear Chest", 2], ["100 XP Enhancement", 2]]],
    [2, 8, 0, 2, 4, [["Snow Shovel", 5], ["Mythic General Hero Shard", 1], ["100 XP Enhancement", 3], ["1hr General Speed", 4]]],
    [3, 12, 0, 2, 7, [["Snow Shovel", 5], ["Mythic General Hero Shard", 1], ["Lucky Hero Gear Chest", 2], ["1hr General Speed", 4]]],
    [4, 17, 1, 2, 8, [["Gems", 1000], ["Mythic General Hero Shard", 1], ["Forgehammer", 2], ["1hr General Speed", 4]]],
    [5, 25, 1, 2, 9, [["Skin Token", 20], ["Mythic General Hero Shard", 1], ["100 XP Enhancement", 6], ["1hr General Speed", 4]]],
    [6, 28, 0, 4, 14, [["Gems", 1000], ["Mythic General Hero Shard", 2], ["Lucky Hero Gear Chest", 4], ["1hr General Speed", 8]]],
    [7, 20, 0, 3, 10, [["Skin Token", 20], ["Mythic General Hero Shard", 2], ["Forgehammer", 4], ["1hr General Speed", 8]]],
    [8, 13, 0, 5, 5, [["Gems", 2000], ["Mythic General Hero Shard", 2], ["100 XP Enhancement", 6], ["1hr General Speed", 8]]],
    [9, 29, 1, 4, 13, [["Skin Token", 20], ["Mythic General Hero Shard", 2], ["Lucky Hero Gear Chest", 4], ["1hr General Speed", 8]]],
    [10, 16, 0, 5, 12, [["Gems", 2000], ["Mythic General Hero Shard", 2], ["Forgehammer", 4], ["1hr General Speed", 8]]],
    [11, 29, 1, 4, 13, [["Skin Token", 20], ["Mythic General Hero Shard", 2], ["100 XP Enhancement", 6], ["1hr General Speed", 8]]],
    [12, 49, 0, 1, 1, [["Gems", 3000], ["Mythic General Hero Shard", 2], ["Lucky Hero Gear Chest", 4], ["1hr General Speed", 8]]],
    [13, 24, 0, 3, 12, [["Skin Token", 20], ["Mythic General Hero Shard", 2], ["Forgehammer", 4], ["1hr General Speed", 8]]],
    [14, 24, 0, 2, 12, [["Gems", 3000], ["Mythic General Hero Shard", 2], ["100 XP Enhancement", 6], ["1hr General Speed", 8]]],
    [15, 24, 0, 5, 19, [["Skin Token", 20], ["Mythic General Hero Shard", 2], ["Lucky Hero Gear Chest", 4], ["1hr General Speed", 8]]],
    [16, 32, 0, 5, 19, [["Skating Rink", 1], ["Mythic General Hero Shard", 3], ["Forgehammer", 6], ["1hr General Speed", 12]]],
    [17, 20, 0, 4, 14, [["Skin Token", 30], ["Mythic General Hero Shard", 3], ["100 XP Enhancement", 9], ["1hr General Speed", 12]]],
    [18, 36, 0, 4, 20, [["Skating Rink", 1], ["Mythic General Hero Shard", 3], ["Lucky Hero Gear Chest", 6], ["1hr General Speed", 12]]],
    [19, 42, 0, 3, 14, [["Skin Token", 40], ["Mythic General Hero Shard", 3], ["Forgehammer", 6], ["1hr General Speed", 12]]],
    [20, 44, 4, 3, 15, [["Skating Rink", 1], ["Mythic General Hero Shard", 3], ["100 XP Enhancement", 9], ["1hr General Speed", 12]]],
    [21, 38, 0, 5, 20, [["Skin Token", 50], ["Mythic General Hero Shard", 3], ["Lucky Hero Gear Chest", 6], ["1hr General Speed", 12]]],
    [22, 37, 0, 5, 20, [["Skating Rink", 1], ["Mythic General Hero Shard", 3], ["Forgehammer", 6], ["1hr General Speed", 12]]],
    [23, 38, 0, 4, 22, [["Skin Token", 50], ["Mythic General Hero Shard", 3], ["100 XP Enhancement", 9], ["1hr General Speed", 12]]],
    [24, 24, 0, 2, 17, [["Skating Rink", 1], ["Mythic General Hero Shard", 3], ["Lucky Hero Gear Chest", 6], ["1hr General Speed", 12]]],
    [25, 38, 0, 6, 26, [["Skin Token", 50], ["Mythic General Hero Shard", 3], ["Forgehammer", 6], ["1hr General Speed", 12]]],
    [26, 36, 0, 6, 26, [["Skating Rink", 1], ["Mythic General Hero Shard", 4], ["100 XP Enhancement", 12], ["1hr General Speed", 16]]],
    [27, 49, 0, 5, 19, [["Skin Token", 50], ["Mythic General Hero Shard", 4], ["Lucky Hero Gear Chest", 8], ["1hr General Speed", 16]]],
    [28, 56, 0, 4, 23, [["Skating Rink", 2], ["Mythic General Hero Shard", 4], ["Forgehammer", 8], ["1hr General Speed", 16]]],
    [29, 42, 0, 5, 22, [["Skin Token", 50], ["Mythic General Hero Shard", 4], ["100 XP Enhancement", 12], ["1hr General Speed", 16]]],
    [30, 44, 4, 6, 24, [["Skating Rink", 2], ["Mythic General Hero Shard", 4], ["Lucky Hero Gear Chest", 8], ["1hr General Speed", 16]]],
    [31, 25, 1, 3, 20, [["Skin Token", 80], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [32, 38, 0, 6, 22, [["Skating Rink", 2], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
    [33, 37, 0, 7, 25, [["Skin Token", 80], ["Mythic General Hero Shard", 5], ["Lucky Hero Gear Chest", 10], ["1hr General Speed", 20]]],
    [34, 49, 0, 5, 28, [["Skating Rink", 3], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [35, 56, 0, 6, 38, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
    [36, 38, 0, 5, 20, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Lucky Hero Gear Chest", 10], ["1hr General Speed", 20]]],
    [37, 37, 0, 5, 20, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [38, 38, 0, 4, 22, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
    [39, 24, 0, 2, 17, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Lucky Hero Gear Chest", 10], ["1hr General Speed", 20]]],
    [40, 25, 1, 3, 20, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [41, 36, 0, 6, 26, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
    [42, 49, 0, 5, 19, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Lucky Hero Gear Chest", 10], ["1hr General Speed", 20]]],
    [43, 56, 0, 4, 23, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [44, 42, 0, 5, 22, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
    [45, 44, 4, 6, 24, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Lucky Hero Gear Chest", 10], ["1hr General Speed", 20]]],
    [46, 38, 0, 6, 26, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [47, 38, 0, 6, 22, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
    [48, 37, 0, 7, 25, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Lucky Hero Gear Chest", 10], ["1hr General Speed", 20]]],
    [49, 49, 0, 5, 28, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["Forgehammer", 10], ["1hr General Speed", 20]]],
    [50, 56, 0, 6, 38, [["Skin Token", 100], ["Mythic General Hero Shard", 5], ["100 XP Enhancement", 15], ["1hr General Speed", 20]]],
  ].map(([stage, tiles, frozen, treasures, ttiles, rewards]) => ({ stage, tiles, frozen, treasures, ttiles, rewards }));

  // Finder Sets (days 323–448).
  const PACKS = [
    { key: "common", name: "Common Finder Set", priceUSD: 4.99, shovels: 20, limit: 1,
      items: [["Gems", 2500], ["Truegold", 64], ["1hr General Speed", 35], ["100 VIP XP", 25], ["Lv.2 Custom Resource Chest", 200]] },
    { key: "uncommon", name: "Uncommon Finder Set", priceUSD: 9.99, shovels: 40, limit: 1,
      items: [["Gems", 5000], ["Truegold", 128], ["1hr General Speed", 70], ["100 VIP XP", 40], ["Lv.2 Custom Resource Chest", 400]] },
    { key: "rare", name: "Rare Finder Set", priceUSD: 19.99, shovels: 80, limit: 1,
      items: [["Gems", 10000], ["Truegold", 256], ["1hr General Speed", 140], ["Lucky Pouch", 1], ["100 VIP XP", 60], ["Lv.2 Custom Resource Chest", 800]] },
    { key: "epic", name: "Epic Finder Set", priceUSD: 49.99, shovels: 200, limit: 2,
      items: [["Gems", 25000], ["Truegold", 640], ["1hr General Speed", 350], ["Lucky Pouch", 2], ["1,000 VIP XP", 12], ["Lv.3 Custom Resource Chest", 200]] },
  ];
  const JUNK = new Set(["100 VIP XP", "1,000 VIP XP", "Lv.2 Custom Resource Chest", "Lv.3 Custom Resource Chest", "Snow Shovel"]);

  // ---------- simulation ----------
  const SAMPLES = 4000;
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Shovels one stage takes, SAMPLES times.
  function simStage(st, rand) {
    const out = new Int32Array(SAMPLES);
    const n = st.tiles, k = st.treasures;
    const group = new Int16Array(n), frozen = new Uint8Array(n), order = new Int32Array(n);
    const size = [], cost = new Int32Array(k);
    for (let g = 0; g < k; g++) size.push(Math.floor(st.ttiles / k) + (g < st.ttiles % k ? 1 : 0));
    for (let s = 0; s < SAMPLES; s++) {
      let i = 0;
      for (let g = 0; g < k; g++) for (let j = 0; j < size[g]; j++) group[i++] = g;
      while (i < n) group[i++] = -1;
      for (i = 0; i < n; i++) { frozen[i] = 0; order[i] = i; }
      for (let f = 0; f < st.frozen; f++) { let x; do { x = Math.floor(rand() * n); } while (frozen[x]); frozen[x] = 1; }
      for (i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
      cost.fill(0);
      for (i = 0; i < n; i++) if (group[i] >= 0) cost[group[i]] += 1 + frozen[i];
      let digs = 0, found = 0;
      const seen = new Uint8Array(k);
      for (let d = 0; d < n && found < k; d++) {
        const t = order[d], g = group[t];
        if (g < 0) digs += 1 + frozen[t];
        else if (!seen[g]) { seen[g] = 1; found++; digs += cost[g]; } // dig the whole treasure out
      }
      out[s] = digs;
    }
    return out;
  }
  // cum[s] = sorted shovels to clear stages 1..s+1, over all samples.
  let cum = null, mean = null;
  function build() {
    if (cum) return;
    const rand = rng(424242);
    const run = new Int32Array(SAMPLES);
    cum = []; mean = [];
    STAGES.forEach((st) => {
      const c = simStage(st, rand);
      let m = 0;
      for (let s = 0; s < SAMPLES; s++) { run[s] += c[s]; m += c[s]; }
      mean.push(m / SAMPLES);
      cum.push(Int32Array.from(run).sort());
    });
  }

  // ---------- luck ----------
  const LUCK = [
    { key: "lucky", label: "Lucky", q: 0.25, note: "Shovels 1 in 4 players need fewer than: better than most." },
    { key: "typical", label: "Typical", q: 0.5, note: "Shovels half of players need: the middle outcome." },
    { key: "unlucky", label: "Unlucky", q: 0.75, note: "Shovels 3 in 4 players manage with: plan with this to be fairly safe." },
    { key: "worst", label: "Very unlucky", q: 0.95, note: "Shovels 19 in 20 players manage with: about as bad as it gets." },
  ];
  const luck = (key) => LUCK.find((l) => l.key === key) || LUCK[1];
  // Shovels from stage rewards you can spend before starting stage `s` (1-based).
  const stageShovels = (s) => STAGES.slice(0, s - 1).reduce((a, st) => a + st.rewards.reduce((b, [it, q]) => b + (it === "Snow Shovel" ? q : 0), 0), 0);
  // Shovels you must bring (start + tasks + packs) to clear stages 1..s.
  function need(s, luckKey) {
    if (s <= 0) return 0;
    build();
    const arr = cum[s - 1], q = luck(luckKey).q;
    return Math.max(0, arr[Math.min(SAMPLES - 1, Math.round(q * (SAMPLES - 1)))] - stageShovels(s));
  }
  const avgStage = (s) => { build(); return mean[s - 1]; };
  // Highest stage cleared with `have` shovels.
  function cleared(have, luckKey) {
    let s = 0;
    while (s < STAGES.length && need(s + 1, luckKey) <= have) s++;
    return s;
  }

  // ---------- your shovels ----------
  // u: { bought: {key: n}, buyDays: days you'd make a purchase anyway (0–3) }
  const packCount = (u) => PACKS.reduce((a, p) => a + (u.bought[p.key] || 0), 0);
  // Every pack is a purchase, so packs bought on different days also complete the purchase task.
  const buyDays = (u) => Math.min(DAYS, Math.max(u.buyDays || 0, packCount(u)));
  function shovels(u) {
    const free = START + DAILY_FREE * DAYS, task = DAILY_BUY * buyDays(u);
    const packs = PACKS.reduce((a, p) => a + p.shovels * (u.bought[p.key] || 0), 0);
    return { start: START, daily: DAILY_FREE * DAYS, task, packs, free, total: free + task + packs };
  }
  const spendUSD = (u) => Math.round(PACKS.reduce((a, p) => a + p.priceUSD * (u.bought[p.key] || 0), 0) * 100) / 100;
  function withPlan(u, plan) {
    const v = { ...u, bought: { ...u.bought } };
    if (plan) plan.add.forEach((a) => (v.bought[a.key] = (v.bought[a.key] || 0) + a.n));
    return v;
  }
  // Cheapest Finder Sets still on sale to clear stage `s`. null if all of them aren't enough.
  function cheapest(u, s, luckKey) {
    const want = need(s, luckKey);
    const opts = PACKS.map((p) => ({ p, max: Math.max(0, p.limit - (u.bought[p.key] || 0)) }));
    const combos = [];
    (function walk(i, add) {
      if (i === opts.length) { combos.push({ add: add.filter((a) => a.n), price: Math.round(add.reduce((x, a) => x + a.n * a.priceUSD, 0) * 100) / 100 }); return; }
      for (let n = 0; n <= opts[i].max; n++) walk(i + 1, add.concat([{ key: opts[i].p.key, name: opts[i].p.name, priceUSD: opts[i].p.priceUSD, shovels: opts[i].p.shovels, n }]));
    })(0, []);
    combos.sort((a, b) => a.price - b.price);
    const base = shovels(u).total;
    for (const c of combos) {
      const tot = shovels(withPlan(u, c)).total;
      if (tot >= want) return { price: c.price, add: c.add, shovels: tot - base, want };
    }
    return null;
  }

  // ---------- items ----------
  function stageItems(s) {
    const m = new Map();
    STAGES.slice(0, s).forEach((st) => st.rewards.forEach(([it, q]) => { if (!JUNK.has(it)) m.set(it, (m.get(it) || 0) + q); }));
    return m;
  }
  function packItems(u) {
    const m = new Map();
    PACKS.forEach((p) => { const n = u.bought[p.key] || 0; if (n) p.items.forEach(([it, q]) => { if (!JUNK.has(it)) m.set(it, (m.get(it) || 0) + q * n); }); });
    return m;
  }

  window.SH = {
    DAYS, START, DAILY_FREE, DAILY_BUY, STAGES, PACKS, LUCK, luck, need, avgStage, cleared, stageShovels,
    packCount, buyDays, shovels, spendUSD, withPlan, cheapest, stageItems, packItems,
  };
})();
