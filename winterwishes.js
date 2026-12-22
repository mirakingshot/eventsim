// Winter Wishes (Christmas 2026): Wish Box board simulator. Pure logic, no DOM.
//
// Model (from the in-game rules and Chances of Contents):
// - Each round, 25 of the numbers 1–50 are wish numbers on a 5×5 board. Each Wish Box draws one number from those
//   left in the pool; a wish number lights its tile. Drawn numbers don't come back until the next round.
// - Draw weights: a number not on the board always weighs 10. A wish number weighs 10 on the round's draws 1–10,
//   15 on 11–20, 20 on 21–30, 25 on 31–40 and 100 on 41–50, so late draws light tiles far more often.
// - A full row or column is a Path. Each Path pays one reward from Prize Pool I, II or III (3, 5 and 2 Paths a round).
//   The board shows each Path's reward beside its row or under its column: rows 1–3 pay from Pool I, row 4 and
//   columns 1–4 from Pool II, row 5 and column 5 from Pool III (PATH_POOLS.position; "order" is kept for testing).
// - The 3rd Path also pays the Grand Prize. From then on you may start the next round instead of lighting all 25.
// - Tiers: each Path adds 1% to an upgrade chance that carries over between rounds until the upgrade happens
//   (then it resets). Regular → Precious; Precious → Glimmering, else back to Regular; Glimmering → Regular.
//   Regular and Precious keep separate chances.
(function () {
  "use strict";

  const CREDIT = "Winter Credit", BOX = "Wish Box", SHOVEL = "Snow Shovel";
  const r = (p, item, qty) => ({ p, item, qty });

  // ---------- prize pools ----------
  const POOLS = {
    regular: [
      [r(.45, CREDIT, 40), r(.10, BOX, 2), r(.15, "100 XP Enhancement", 3), r(.10, "Gems", 1000), r(.10, SHOVEL, 2), r(.10, "Truegold", 8)],
      [r(.45, CREDIT, 60), r(.10, BOX, 3), r(.15, "100 XP Enhancement", 6), r(.10, "Gems", 1500), r(.10, SHOVEL, 3), r(.10, "Truegold", 12)],
      [r(.45, CREDIT, 80), r(.10, BOX, 4), r(.075, SHOVEL, 4), r(.075, "Forgehammer", 5), r(.075, "Lucky Hero Gear Chest", 5), r(.075, "Gems", 2000), r(.15, "Truegold", 16)],
    ],
    precious: [
      [r(.45, CREDIT, 80), r(.10, BOX, 4), r(.10, "Forgehammer", 5), r(.075, SHOVEL, 4), r(.10, "Lucky Hero Gear Chest", 5), r(.075, "Gems", 2000), r(.10, "Truegold", 16)],
      [r(.45, CREDIT, 120), r(.10, BOX, 6), r(.10, "Forgehammer", 7), r(.075, SHOVEL, 6), r(.10, "Lucky Hero Gear Chest", 7), r(.075, "Gems", 3000), r(.10, "Truegold", 24)],
      [r(.45, CREDIT, 160), r(.10, BOX, 8), r(.10, "Forgehammer", 10), r(.10, SHOVEL, 8), r(.075, "Lucky Hero Gear Chest", 10), r(.075, "Gems", 4000), r(.10, "Truegold", 32)],
    ],
    glimmering: [
      [r(.45, CREDIT, 200), r(.125, "Forgehammer", 12), r(.10, SHOVEL, 8), r(.125, "Lucky Hero Gear Chest", 12), r(.10, "Gems", 5000), r(.10, "Truegold", 40)],
      [r(.45, CREDIT, 300), r(.125, "Forgehammer", 20), r(.10, SHOVEL, 12), r(.125, "Lucky Hero Gear Chest", 20), r(.10, "Gems", 8000), r(.10, "Truegold", 60)],
      [r(.45, CREDIT, 400), r(.125, "Forgehammer", 25), r(.10, SHOVEL, 16), r(.125, "Lucky Hero Gear Chest", 25), r(.10, "Gems", 10000), r(.10, "Truegold", 80)],
    ],
  };
  const GRAND = {
    regular: [["Truegold", 8], ["Lucky Hero Gear Chest", 2], [CREDIT, 100]],
    precious: [["Truegold", 16], ["Lucky Hero Gear Chest", 4], [CREDIT, 200]],
    glimmering: [["Truegold", 40], ["Lucky Hero Gear Chest", 10], [CREDIT, 500]],
  };
  const TIERS = [
    { key: "regular", label: "Regular Wish" },
    { key: "precious", label: "Precious Wish" },
    { key: "glimmering", label: "Glimmering Wish" },
  ];
  // Pool (0 = I, 1 = II, 2 = III) each Path pays from.
  // position: Paths 0–4 are rows 1–5, 5–9 are columns 1–5 (rows 1–3 → I, row 4 and columns 1–4 → II, row 5 and column 5 → III).
  // order: the n-th Path lit in a round (1st–3rd → I, 4th–8th → II, 9th–10th → III).
  const PATH_POOLS = {
    position: { label: "By row or column", of: (path) => [0, 0, 0, 1, 2, 1, 1, 1, 1, 2][path] },
    order: { label: "By order lit", of: (path, nth) => (nth < 3 ? 0 : nth < 8 ? 1 : 2) },
  };

  // ---------- milestones ----------
  // Paths lit over the whole event → reward (the "Path Rewards" bar top left of the board). Same amounts as last
  // year's box-count rewards, but this year the bar counts Paths: it stays at 0/5 after a box lights a tile.
  const MILESTONES = [
    { at: 5, item: BOX, qty: 5 }, { at: 10, item: CREDIT, qty: 500 }, { at: 30, item: BOX, qty: 25 },
    { at: 60, item: CREDIT, qty: 1000 }, { at: 100, item: BOX, qty: 50 }, { at: 200, item: CREDIT, qty: 2500 },
    { at: 350, item: BOX, qty: 100 }, { at: 500, item: CREDIT, qty: 5000 }, { at: 650, item: BOX, qty: 150 },
    { at: 800, item: CREDIT, qty: 10000 }, { at: 1000, item: BOX, qty: 250 }, { at: 1250, item: CREDIT, qty: 12000 },
    { at: 1500, item: BOX, qty: 300 },
  ];

  // ---------- draws ----------
  const NON_WISH_WEIGHT = 10;
  const wishWeight = (draw) => (draw <= 10 ? 10 : draw <= 20 ? 15 : draw <= 30 ? 20 : draw <= 40 ? 25 : 100); // draw: 1-based in the round

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (list, x) => { for (const e of list) { if (x < e.p) return e; x -= e.p; } return list[list.length - 1]; };

  // Next round's tier from this round's, with the carried-over upgrade chances in acc ({ regular, precious }).
  function nextTier(rand, tier, paths, acc) {
    if (tier === "glimmering") return "regular";
    acc[tier] += paths / 100;
    if (rand() < acc[tier]) { acc[tier] = 0; return tier === "regular" ? "precious" : "glimmering"; }
    return "regular";
  }

  // ---------- a player, box by box ----------
  // opts.stop: start the next round once this many Paths are lit, per tier (3 to 10; 10 = light all 25, the default).
  // opts.poolMode: a PATH_POOLS key ("position" by default).
  const FULL = { regular: 10, precious: 10, glimmering: 10 };
  const MILESTONE_AT = Object.fromEntries(MILESTONES.map((m) => [m.at, m]));
  function newPlayer(rand, opts) {
    const o = opts || {};
    return {
      rand, stop: o.stop || FULL, poolMode: o.poolMode || "position", tier: "regular", acc: { regular: 0, precious: 0 },
      lit: new Uint8Array(25), order: new Int8Array(25), wishLeft: 0, otherLeft: 0, draws: 0, paths: 0, roundOver: true,
      opened: 0, pathsLit: 0, rounds: 0, seen: { regular: 0, precious: 0, glimmering: 0 },
    };
  }
  function newRound(p) {
    const { order, rand } = p;
    for (let i = 0; i < 25; i++) order[i] = i;
    // Wish numbers all weigh the same, so which tile lights next is just the next one in a shuffled order.
    for (let i = 24; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
    p.lit.fill(0);
    p.wishLeft = 25; p.otherLeft = 25; p.draws = 0; p.paths = 0; p.roundOver = false;
    p.rounds++; p.seen[p.tier]++;
  }
  // Opens one Wish Box. add(item, qty) receives every reward, Wish Boxes included.
  function openBox(p, add) {
    if (p.roundOver) newRound(p);
    p.opened++; p.draws++;
    const w = wishWeight(p.draws) * p.wishLeft, total = w + NON_WISH_WEIGHT * p.otherLeft;
    if (p.rand() * total >= w) p.otherLeft--;
    else {
      const t = p.order[25 - p.wishLeft], lit = p.lit; p.wishLeft--;
      lit[t] = 1;
      const row = (t / 5) | 0, col = t % 5, of = PATH_POOLS[p.poolMode].of;
      let rowDone = true, colDone = true;
      for (let i = 0; i < 5; i++) { if (!lit[row * 5 + i]) rowDone = false; if (!lit[i * 5 + col]) colDone = false; }
      for (const path of [rowDone ? row : -1, colDone ? 5 + col : -1]) {
        if (path < 0) continue;
        const e = pick(POOLS[p.tier][of(path, p.paths)], p.rand());
        add(e.item, e.qty);
        p.paths++; p.pathsLit++;
        const m = MILESTONE_AT[p.pathsLit];
        if (m) add(m.item, m.qty);
        if (p.paths === 3) GRAND[p.tier].forEach(([it, q]) => add(it, q));
      }
    }
    if (p.wishLeft === 0 || p.paths >= p.stop[p.tier]) { p.roundOver = true; p.tier = nextTier(p.rand, p.tier, p.paths, p.acc); }
  }

  // One event: start with `start` Wish Boxes and open until none are left (boxes won go back on the pile).
  // Returns { opened, pathsLit, got: Map(item → qty, Wish Boxes not included), boxesWon }.
  function playEvent(start, rand, opts) {
    const p = newPlayer(rand, opts), got = new Map();
    let left = start, won = 0;
    const add = (it, q) => { if (it === BOX) { left += q; won += q; } else got.set(it, (got.get(it) || 0) + q); };
    while (left > 0) { left--; openBox(p, add); }
    return { opened: p.opened, pathsLit: p.pathsLit, got, boxesWon: won, rounds: p.rounds };
  }

  // Long-run averages per Wish Box opened (milestones left out), for comparing stopping rules.
  // Returns { perBox: Map(item → qty per box opened), boxesPerRound, tierShare: { tier: share of rounds } }.
  function longRun(stop, poolMode, rounds, seed) {
    const p = newPlayer(rng(seed || 20261221), { stop, poolMode }), got = new Map();
    const add = (it, q) => got.set(it, (got.get(it) || 0) + q);
    while (p.rounds < rounds || !p.roundOver) openBox(p, add);
    // Milestones are once per event, not per box: take them back out.
    for (const m of MILESTONES) if (p.pathsLit >= m.at) got.set(m.item, got.get(m.item) - m.qty);
    const perBox = new Map([...got].map(([k, v]) => [k, v / p.opened]));
    return { perBox, boxesPerRound: p.opened / p.rounds, tierShare: Object.fromEntries(Object.entries(p.seen).map(([k, v]) => [k, v / p.rounds])) };
  }

  // ---------- Wish Box sources ----------
  // Free, assumed all done. Daily mission rewards are doubled by the Heartfelt Gift.
  const EVENT_DAYS = 7; // Winter Wishes runs 7 days; the Winter Gift Shop stays open one more
  const SHOP_DAYS = 8;
  const DAILY_WB = 15;
  const FREE = [
    { key: "jingle", name: "Gift's Jingle free path", sub: "Assumed fully collected", wb: 30 },
    { key: "daily", name: "Daily missions", sub: DAILY_WB + " a day for " + EVENT_DAYS + " days · doubled by the Heartfelt Gift", wb: DAILY_WB * EVENT_DAYS },
    { key: "greet", name: "Holiday Greetings", sub: "Free rewards, once", wb: 5 },
    { key: "symphony", name: "Winter Symphony", sub: "Free rewards, assumed all collected", wb: 135 },
    { key: "governor", name: "Governor of the Winter", sub: "20 a day for " + EVENT_DAYS + " days", wb: 20 * EVENT_DAYS },
  ];
  // Event packs. limit: how many you can buy over the event (1 if not given). Winter Carol Packs are 1 a day each
  // (Pack 7: 3 a day).
  // Their filler (100 VIP XP, 10K Bread, 10K Wood) isn't listed: it isn't priced, like other pages' pack filler.
  const carol = (n, priceUSD, gems, wb) => ({ key: "carol" + n, name: "Winter Carol Pack " + n, where: "1 a day", priceUSD, wb, perDay: 1, limit: EVENT_DAYS, items: [["Gems", gems]] });
  const PACKS = [
    carol(1, 0.99, 500, 15), carol(2, 1.99, 1000, 30), carol(3, 4.99, 2500, 50), carol(4, 9.99, 5000, 90),
    { ...carol(5, 19.99, 10000, 160), items: [["Gems", 10000], ["Lucky Pouch", 1]] },
    { ...carol(6, 49.99, 25000, 400), items: [["Gems", 25000], ["Lucky Pouch", 2]] },
    { ...carol(7, 99.99, 50000, 700), perDay: 3, limit: 3 * EVENT_DAYS, items: [["Gems", 50000], ["Lucky Pouch", 3]] },
    { key: "greetPack", name: "Heartfelt Wish", where: "Holiday Greetings", priceUSD: 0.99, wb: 15,
      items: [["Gems", 2000], ["Mythic General Hero Shard", 3], ["3hr General Speed", 4]] },
    { key: "heart", name: "Heartfelt Gift", where: "Gift's Jingle", priceUSD: 4.99, wb: 60, doublesDaily: true, cosmetic: "Avatar frame",
      items: [["Gems", 1500], ["Mythic General Hero Shard", 8], ["Mythic Conquest Skill Book", 5], ["Mythic Expedition Skill Manual", 5],
        ["10K Hero XP", 3], ["Gold Key", 4], ["100 XP Enhancement", 4], ["Governor Stamina", 10]] },
    { key: "prem", name: "Premium Gift", where: "Gift's Jingle", priceUSD: 19.99, wb: 300, cosmetic: "Castle skin (14 days)",
      items: [["Gems", 6000], ["Forgehammer", 100], ["3hr General Speed", 30], ["100 XP Enhancement", 64]] },
  ];
  // ---------- Winter Gift Shop (Winter Credits) ----------
  // The same items, prices and limits as last year's Merry Gift Shop.
  const SHOP = [
    { id: "lucky22", item: "Lucky Hero Gear Chest", qty: 1, tokens: 22, limit: 25 * SHOP_DAYS, daily: 25 },
    { id: "skin", item: "City skin (Permanent)", qty: 1, tokens: 45000, limit: 1, cosmetic: "City skin" },
    { id: "plate", item: "Nameplate (Permanent)", qty: 1, tokens: 1500, limit: 1, cosmetic: "Nameplate" },
    { id: "emote", item: "Emote", qty: 1, tokens: 500, limit: 1, cosmetic: "Emote" },
    { id: "tg", item: "Truegold", qty: 1, tokens: 13, limit: 1600 },
    { id: "mithril", item: "Mithril", qty: 1, tokens: 750, limit: 60 },
    { id: "shard", item: "Mythic General Hero Shard", qty: 1, tokens: 100, limit: 100 },
    { id: "lucky", item: "Lucky Hero Gear Chest", qty: 1, tokens: 33, limit: 600 },
    { id: "forge", item: "Forgehammer", qty: 1, tokens: 33, limit: 600 },
    { id: "gov", item: "Governor Gear Mats Chest", qty: 1, tokens: 33, limit: 600 },
    { id: "vision", item: "Artisans Vision", qty: 1, tokens: 13, limit: 1600 },
    { id: "design", item: "Charm Design", qty: 1, tokens: 14, limit: 1300 },
    { id: "guide", item: "Charm Guide", qty: 1, tokens: 14, limit: 1300 },
    { id: "gen1h", item: "1hr General Speed", qty: 1, tokens: 15, limit: 1200 },
    { id: "train1h", item: "1h Training Speed", qty: 1, tokens: 18, limit: 9999 },
  ];

  // Wish Boxes from the sources: bought = { packKey: true }.
  function boxesFrom(bought) {
    const b = bought || {};
    let n = FREE.reduce((a, s) => a + s.wb, 0);
    for (const p of PACKS) if (b[p.key]) n += p.wb + (p.doublesDaily ? FREE.find((s) => s.key === "daily").wb : 0);
    return n;
  }

  // ---------- planner: simulated players ----------
  // SIMS players, each with its own random draws, light every tile of every round. One long run per player
  // serves every starting pile: an event that starts with N Wish Boxes ends at the first box where
  // (boxes opened − boxes won) reaches N, and opening more boxes never changes the earlier draws.
  // For each N the table keeps every player's Winter Credits, boxes opened and Paths lit, and the items summed over players.
  const SIMS = 400;
  let table = null;
  function build(maxN) {
    const credits = [], opened = [], paths = [], items = new Map();
    for (let s = 0; s < SIMS; s++) {
      const p = newPlayer(rng(1000003 * (s + 1)));
      const cr = new Int32Array(maxN + 1), op = new Int32Array(maxN + 1), pl = new Int32Array(maxN + 1), got = new Map();
      let c = 0, won = 0, n = 1;
      const add = (it, q) => { if (it === BOX) won += q; else if (it === CREDIT) c += q; else got.set(it, (got.get(it) || 0) + q); };
      while (n <= maxN) {
        openBox(p, add);
        const net = p.opened - won;
        for (; n <= net && n <= maxN; n++) {
          cr[n] = c; op[n] = p.opened; pl[n] = p.pathsLit;
          for (const [it, q] of got) { let a = items.get(it); if (!a) items.set(it, (a = new Float64Array(maxN + 1))); a[n] += q; }
        }
      }
      credits.push(cr); opened.push(op); paths.push(pl);
    }
    table = { maxN, credits, opened, paths, items };
    cache.clear();
  }

  // ---------- luck ----------
  const LUCK = [
    { key: "lucky", label: "Lucky", q: 0.75, note: "Winter Credits 1 in 4 players beat: better than most." },
    { key: "typical", label: "Typical", q: 0.5, note: "Winter Credits half of players reach: the middle outcome." },
    { key: "unlucky", label: "Unlucky", q: 0.25, note: "Winter Credits 3 in 4 players reach: plan with this to be fairly safe." },
    { key: "worst", label: "Very unlucky", q: 0.05, note: "Winter Credits 19 in 20 players reach: about as bad as it gets." },
  ];
  const luck = (key) => LUCK.find((l) => l.key === key) || LUCK[1];
  const msCredits = (pathsLit) => MILESTONES.reduce((a, m) => a + (m.item === CREDIT && pathsLit >= m.at ? m.qty : 0), 0);
  const cache = new Map();
  // Starting with `start` Wish Boxes, at a luck level: { credits, opened, paths (Paths lit), back (boxes won), msCredits, boardCredits,
  // items: Map of average items (Winter Credits and Wish Boxes not included) }.
  function outcome(start, luckKey) {
    start = Math.max(0, Math.floor(start));
    if (!table || table.maxN < start) build(Math.max(1200, Math.ceil(start * 1.25)));
    const id = start + "|" + luckKey;
    if (cache.has(id)) return cache.get(id);
    const rows = table.credits.map((cr, i) => ({ c: cr[start], k: table.opened[i][start], pl: table.paths[i][start] })).sort((a, b) => a.c - b.c || a.k - b.k);
    const at = rows[Math.min(rows.length - 1, Math.max(0, Math.round(luck(luckKey).q * (rows.length - 1))))];
    const items = new Map();
    for (const [it, a] of table.items) if (a[start]) items.set(it, a[start] / SIMS);
    const ms = msCredits(at.pl);
    const out = { credits: at.c, opened: at.k, paths: at.pl, back: at.k - start, msCredits: ms, boardCredits: at.c - ms, items };
    cache.set(id, out);
    return out;
  }

  // ---------- your Wish Boxes ----------
  // u: { bought: { packKey: how many }, extra: Wish Boxes from other places }
  const dailyWB = () => FREE.find((s) => s.key === "daily").wb;
  const limitOf = (p) => p.limit || 1;
  const count = (u, p) => Math.min(limitOf(p), Math.max(0, Math.floor(((u.bought || {})[p.key]) || 0)));
  const left = (u, p) => limitOf(p) - count(u, p);
  function boxes(u) {
    const free = FREE.reduce((a, s) => a + s.wb, 0);
    const packs = PACKS.reduce((a, p) => a + count(u, p) * p.wb, 0);
    const doubled = PACKS.some((p) => p.doublesDaily && count(u, p)) ? dailyWB() : 0;
    const extra = Math.max(0, Math.floor(u.extra || 0));
    return { free, packs, doubled, extra, total: free + packs + doubled + extra };
  }
  const spendUSD = (u) => Math.round(PACKS.reduce((a, p) => a + count(u, p) * p.priceUSD, 0) * 100) / 100;
  function run(u, luckKey) { const b = boxes(u); return { boxes: b, ...outcome(b.total, luckKey) }; }
  // plan.add: [{ key, n }] (n defaults to 1).
  function withPlan(u, plan) {
    const v = { ...u, bought: { ...(u.bought || {}) } };
    if (plan) plan.add.forEach((a) => (v.bought[a.key] = ((v.bought[a.key]) || 0) + (a.n || 1)));
    return v;
  }
  // Every useful mix of packs still on sale: cheapest first, each one giving more Wish Boxes than any cheaper mix.
  // Winter Credits only grow with Wish Boxes, so the cheapest mix for a goal is always on this list.
  const frontCache = new Map();
  function frontier(u) {
    const id = PACKS.map((p) => count(u, p)).join(",");
    if (frontCache.has(id)) return frontCache.get(id);
    const doubledAlready = PACKS.some((p) => p.doublesDaily && count(u, p));
    let front = [{ cents: 0, wb: 0, n: {} }];
    for (const p of PACKS) {
      const room = left(u, p);
      if (room <= 0) continue;
      const cents = Math.round(p.priceUSD * 100), gain = p.wb + (p.doublesDaily && !doubledAlready ? dailyWB() : 0), next = [];
      for (const e of front) for (let k = 0; k <= room; k++) next.push({ cents: e.cents + k * cents, wb: e.wb + k * gain, n: k ? { ...e.n, [p.key]: k } : e.n });
      next.sort((a, b) => a.cents - b.cents || b.wb - a.wb);
      front = [];
      for (const e of next) if (!front.length || e.wb > front[front.length - 1].wb) front.push(e);
    }
    frontCache.set(id, front);
    return front;
  }
  const toPlan = (e) => ({ price: e.cents / 100, wb: e.wb, add: PACKS.filter((p) => e.n[p.key]).map((p) => ({ ...p, n: e.n[p.key] })) });
  // Fewest Wish Boxes (from `from`, at most `cap`) that reach `need` Winter Credits; Infinity if `cap` isn't enough.
  // Simulates only as far as it has to: big pack lists can add tens of thousands of boxes.
  function boxesFor(need, luckKey, from, cap) {
    if (outcome(from, luckKey).credits >= need) return from;
    let lo = from, step = 64, hi = Math.min(cap, from + step);
    while (outcome(hi, luckKey).credits < need) { if (hi >= cap) return Infinity; lo = hi; step *= 2; hi = Math.min(cap, from + step); }
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (outcome(mid, luckKey).credits >= need) hi = mid; else lo = mid; }
    return hi;
  }
  // Cheapest packs still on sale that get Winter Credits to `need`; null if even all of them fall short.
  function cheapest(u, need, luckKey) {
    const front = frontier(u), base = boxes(u).total;
    const n = boxesFor(need, luckKey, base, base + front[front.length - 1].wb);
    return isFinite(n) ? toPlan(front.find((e) => base + e.wb >= n)) : null;
  }
  // For each budget (dollars for new packs), the mix within it that gives the most Winter Credits.
  function bestWithin(u, budgets, luckKey) {
    const front = frontier(u), base = boxes(u).total;
    const picks = budgets.map((B) => {
      let e = null;
      for (const f of front) { if (f.cents > Math.round(B * 100)) break; e = f; }
      return e;
    });
    const most = picks.reduce((m, e) => Math.max(m, e ? e.wb : 0), 0);
    outcome(base + most, luckKey); // simulate far enough once, for the biggest budget
    return picks.map((e) => e && { ...toPlan(e), credits: outcome(base + e.wb, luckKey).credits });
  }
  // Wish Boxes beyond every event pack needed for `need` Winter Credits (Infinity if past 10,000).
  function extraFor(u, need, luckKey) {
    const front = frontier(u), base = boxes(u).total + front[front.length - 1].wb;
    const n = boxesFor(need, luckKey, base, base + 10000);
    return isFinite(n) ? n - base : Infinity;
  }
  function packItems(u) {
    const m = new Map();
    PACKS.forEach((p) => { const n = count(u, p); if (n) p.items.forEach(([it, q]) => m.set(it, (m.get(it) || 0) + q * n)); });
    return m;
  }

  // ---------- shop ----------
  const cartCredits = (cart) => SHOP.reduce((a, s) => a + s.tokens * Math.min((cart && cart[s.id]) || 0, s.limit), 0);
  // Spend credits within limits: wishlist first, then `rest`, then every other item in `order`.
  function shopSpend(credits, cart, rest, order) {
    const out = new Map(), got = {};
    let left = credits, short = 0;
    const add = (s, n) => {
      n = Math.max(0, Math.min(n, s.limit - (got[s.id] || 0), Math.floor(left / s.tokens)));
      if (!n) return 0;
      out.set(s.item, (out.get(s.item) || 0) + n * s.qty);
      left -= n * s.tokens; got[s.id] = (got[s.id] || 0) + n;
      return n;
    };
    (order || SHOP).forEach((s) => { const want = Math.min((cart && cart[s.id]) || 0, s.limit); if (want) short += want - add(s, want); });
    const main = SHOP.find((s) => s.id === rest);
    if (main && !main.cosmetic) add(main, Infinity);
    (order || SHOP).forEach((s) => { if (!s.cosmetic) add(s, Infinity); });
    return { items: out, left, short, got };
  }

  window.WW = {
    CREDIT, BOX, SHOVEL, POOLS, GRAND, TIERS, PATH_POOLS, MILESTONES, EVENT_DAYS, SHOP_DAYS, DAILY_WB, FREE, PACKS, SHOP,
    wishWeight, rng, nextTier, newPlayer, openBox, playEvent, longRun, boxesFrom,
    LUCK, luck, outcome, boxes, spendUSD, run, withPlan, count, left, limitOf, frontier, cheapest, bestWithin, extraFor, packItems, cartCredits, shopSpend,
  };
})();
