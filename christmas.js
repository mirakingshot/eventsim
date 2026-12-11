// Christmas Festival: Christmas Wishes + Merry Gift Shop calculator. Pure logic, no DOM.
//
// Model (from the in-game rules and chances popups, kingdom days 323–448):
// - Each round, 25 of the numbers 1–50 are wish numbers on a 5×5 board. Each Wish Box draws one number
//   from those left; a wish number lights its tile.
// - A full row or column is a Path: rows 1–3 pay from Prize Pool I, row 4 and columns 1–4 from Pool II,
//   row 5 and column 5 from Pool III. The 3rd Path also pays the Grand Prize.
// - Rounds are played to the end (all 25 lit): the last 7 Paths cost far fewer boxes than the first 3.
// - Tiers: Regular → Precious with 1% per Path lit (10% for a full round); Precious → Glimmering with
//   1% per Path, else back to Regular; Glimmering → Regular.
// - Box-count rewards pay Wish Boxes and Merry Credits for boxes opened (returned boxes count too).
// - Merry Credits buy items in the Merry Gift Shop.
(function () {
  "use strict";

  const EVENT_DAYS = 7; // assumed: Holiday Greetings and Top-up Benefits both run 7 days

  // ---------- prize pools (days 323–448) ----------
  const r = (p, mc, wb, item, qty) => ({ p, mc: mc || 0, wb: wb || 0, item: item || null, qty: qty || 0 });
  const POOLS = {
    regular: [
      [r(.45, 40), r(.10, 0, 2), r(.15, 0, 0, "100 XP Enhancement", 3), r(.10, 0, 0, "Gems", 1000), r(.10, 0, 0, "1hr General Speed", 3), r(.10, 0, 0, "Truegold", 8)],
      [r(.45, 60), r(.10, 0, 3), r(.15, 0, 0, "100 XP Enhancement", 6), r(.10, 0, 0, "Gems", 1500), r(.10, 0, 0, "1hr General Speed", 4), r(.10, 0, 0, "Truegold", 12)],
      [r(.45, 80), r(.10, 0, 4), r(.075, 0, 0, "Mythic General Hero Shard", 1), r(.075, 0, 0, "Forgehammer", 5), r(.075, 0, 0, "Lucky Hero Gear Chest", 5), r(.075, 0, 0, "Gems", 2000), r(.15, 0, 0, "Truegold", 16)],
    ],
    precious: [
      [r(.45, 80), r(.10, 0, 4), r(.10, 0, 0, "Forgehammer", 5), r(.075, 0, 0, "Mythic General Hero Shard", 1), r(.10, 0, 0, "Lucky Hero Gear Chest", 5), r(.075, 0, 0, "Gems", 2000), r(.10, 0, 0, "Truegold", 16)],
      [r(.45, 120), r(.10, 0, 6), r(.10, 0, 0, "Forgehammer", 7), r(.075, 0, 0, "Mythic General Hero Shard", 2), r(.10, 0, 0, "Lucky Hero Gear Chest", 7), r(.075, 0, 0, "Gems", 3000), r(.10, 0, 0, "Truegold", 24)],
      [r(.45, 160), r(.10, 0, 8), r(.10, 0, 0, "Forgehammer", 10), r(.10, 0, 0, "Mythic General Hero Shard", 2), r(.075, 0, 0, "Lucky Hero Gear Chest", 10), r(.075, 0, 0, "Gems", 4000), r(.10, 0, 0, "Truegold", 32)],
    ],
    glimmering: [
      [r(.45, 200), r(.125, 0, 0, "Forgehammer", 12), r(.10, 0, 0, "Mythic General Hero Shard", 3), r(.125, 0, 0, "Lucky Hero Gear Chest", 12), r(.10, 0, 0, "Gems", 5000), r(.10, 0, 0, "Truegold", 40)],
      [r(.45, 300), r(.125, 0, 0, "Forgehammer", 20), r(.10, 0, 0, "Mythic General Hero Shard", 4), r(.125, 0, 0, "Lucky Hero Gear Chest", 20), r(.10, 0, 0, "Gems", 8000), r(.10, 0, 0, "Truegold", 60)],
      [r(.45, 400), r(.125, 0, 0, "Forgehammer", 25), r(.10, 0, 0, "Mythic General Hero Shard", 5), r(.125, 0, 0, "Lucky Hero Gear Chest", 25), r(.10, 0, 0, "Gems", 10000), r(.10, 0, 0, "Truegold", 80)],
    ],
  };
  const GRAND = {
    regular: { mc: 100, items: [["Lucky Hero Gear Chest", 2], ["Truegold", 8]] },
    precious: { mc: 200, items: [["Lucky Hero Gear Chest", 4], ["Truegold", 16]] },
    glimmering: { mc: 500, items: [["Lucky Hero Gear Chest", 10], ["Truegold", 40]] },
  };
  const TIERS = [
    { key: "regular", label: "Regular Wish" },
    { key: "precious", label: "Precious Wish" },
    { key: "glimmering", label: "Glimmering Wish" },
  ];
  // Pool of each of the 10 Paths: rows 0–4, then columns 0–4 (0 = Pool I, 1 = II, 2 = III).
  const PATH_POOL = [0, 0, 0, 1, 2, 1, 1, 1, 1, 2];

  // Box-count rewards: Wish Boxes opened → reward.
  const BOX_REWARDS = [
    { at: 5, wb: 5 }, { at: 10, mc: 500 }, { at: 30, wb: 25 }, { at: 60, mc: 1000 }, { at: 100, wb: 50 },
    { at: 200, mc: 2500 }, { at: 350, wb: 100 }, { at: 500, mc: 5000 }, { at: 650, wb: 150 }, { at: 800, mc: 10000 },
    { at: 1000, wb: 250 }, { at: 1250, mc: 12000 }, { at: 1500, wb: 300 },
  ];
  const bcWB = new Int32Array(4001), bcMC = new Int32Array(4001); // cumulative after k boxes (k ≤ 4000; flat after)
  for (let k = 1; k <= 4000; k++) {
    const hit = BOX_REWARDS.find((x) => x.at === k);
    bcWB[k] = bcWB[k - 1] + (hit && hit.wb ? hit.wb : 0);
    bcMC[k] = bcMC[k - 1] + (hit && hit.mc ? hit.mc : 0);
  }
  const boxWB = (k) => bcWB[Math.min(k, 4000)];
  const boxMC = (k) => bcMC[Math.min(k, 4000)];

  // ---------- Wish Box sources ----------
  // Free, assumed all done. Christmas Symphony's mission 15 needs 2,500 top-up points.
  const FREE = [
    { key: "jingle", name: "Gift's Jingle", sub: "free track, 4,000 Gift Points from Daily Drills", wb: 30,
      items: [["1hr General Speed", 8], ["1h Const. Speedup", 4], ["1h Research Speed", 2], ["1h Training Speed", 2], ["Mythic General Hero Shard", 1]] },
    { key: "greet", name: "Holiday Greetings", sub: "free track, 7 daily logins", wb: 5,
      items: [["Forgehammer", 1], ["Mythic General Hero Shard", 2], ["Gems", 1000], ["3hr General Speed", 1], ["Lucky Hero Gear Chest", 1]] },
    { key: "sym", name: "Christmas Symphony", sub: "chests for missions 1–14", wb: 70,
      items: [["Truegold", 80], ["Mythic Conquest Skill Book", 4], ["Skin Token", 80]] },
  ];
  const TOPUP_NEED = 2500;
  const SYM_BONUS = { wb: 65, items: [["Truegold", 90], ["Mythic Expedition Skill Manual", 4], ["Mythic General Hero Shard", 2], ["Skin Token", 130]] };
  // Event packs, once each. Top-up points assumed at 100 per US$1.
  const PACKS = [
    { key: "wish", name: "Heartfelt Wish", where: "Holiday Greetings", priceUSD: 0.99, points: 100, wb: 15,
      items: [["Mythic General Hero Shard", 3], ["Gems", 2000], ["3hr General Speed", 4]] },
    { key: "heart", name: "Heartfelt Gift", where: "Gift's Jingle", priceUSD: 4.99, points: 500, wb: 60,
      items: [["Gems", 1500], ["Mythic General Hero Shard", 8], ["100 XP Enhancement", 4], ["Mythic Conquest Skill Book", 5], ["Mythic Expedition Skill Manual", 5], ["Gold Key", 4], ["Governor Stamina", 10]] },
    { key: "prem", name: "Premium Gift", where: "Gift's Jingle", priceUSD: 19.99, points: 2000, wb: 300,
      items: [["Gems", 6000], ["Forgehammer", 100], ["100 XP Enhancement", 64], ["3hr General Speed", 30]] },
  ];

  // ---------- Merry Gift Shop (days 323–448) ----------
  const SHOP = [
    { id: "lucky22", item: "Lucky Hero Gear Chest", qty: 1, tokens: 22, limit: 25 * EVENT_DAYS, daily: 25 },
    { id: "echo", item: "Wish Echo (Permanent)", qty: 1, tokens: 45000, limit: 1, cosmetic: "City skin" },
    { id: "plate", item: "Gift Dispatch Nameplate (Permanent)", qty: 1, tokens: 1500, limit: 1, cosmetic: "Nameplate" },
    { id: "emote", item: "Action Emote: Winter Giftfall", qty: 1, tokens: 500, limit: 1, cosmetic: "Emote" },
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

  // ---------- simulation ----------
  // Each sim is one player opening boxes forever; we record, after k boxes, the Merry Credits and Wish Boxes
  // the board has paid so far (box-count rewards are added separately, they're the same for everyone).
  const SIMS = 600;
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (list, x) => { for (const e of list) { if (x < e.p) return e; x -= e.p; } return list[list.length - 1]; };
  let sims = [], simLen = 0;
  function simulate(K) {
    if (K <= simLen) return;
    K = Math.max(K, simLen * 2, 1200);
    sims = [];
    for (let s = 0; s < SIMS; s++) {
      const rand = rng(1000003 * (s + 1));
      const mc = new Int32Array(K + 1), wb = new Int32Array(K + 1);
      const slots = new Int8Array(50), lit = new Uint8Array(25);
      let k = 0, tier = "regular";
      while (k < K) {
        for (let i = 0; i < 50; i++) slots[i] = i < 25 ? i : -1;
        for (let i = 49; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = slots[i]; slots[i] = slots[j]; slots[j] = t; }
        lit.fill(0);
        let nLit = 0, paths = 0, m = mc[k], w = wb[k];
        for (let d = 0; d < 50 && nLit < 25 && k < K; d++) {
          const t = slots[d];
          if (t >= 0) {
            lit[t] = 1; nLit++;
            const row = (t / 5) | 0, col = t % 5;
            let rowDone = true, colDone = true;
            for (let i = 0; i < 5; i++) { if (!lit[row * 5 + i]) rowDone = false; if (!lit[i * 5 + col]) colDone = false; }
            const pay = (path) => {
              const e = pick(POOLS[tier][PATH_POOL[path]], rand());
              m += e.mc; w += e.wb; paths++;
              if (paths === 3) m += GRAND[tier].mc;
            };
            if (rowDone) pay(row);
            if (colDone) pay(5 + col);
          }
          k++; mc[k] = m; wb[k] = w;
        }
        // next round's tier: 1% per Path lit
        const up = rand() < paths / 100;
        tier = tier === "regular" ? (up ? "precious" : "regular") : tier === "precious" ? (up ? "glimmering" : "regular") : "regular";
      }
      sims.push({ mc, wb });
    }
    simLen = K;
  }
  // Boxes a sim opens with `start` boxes in hand: keep opening while any are left.
  // -1 if the sim isn't long enough yet.
  function opensFor(sim, start) {
    let k = 0;
    while (k < start + sim.wb[k] + boxWB(k)) { k++; if (k >= simLen) return -1; }
    return k;
  }

  // ---------- luck ----------
  const LUCK = [
    { key: "lucky", label: "Lucky", q: 0.75, note: "Merry Credits 1 in 4 players beat: better than most." },
    { key: "typical", label: "Typical", q: 0.5, note: "Merry Credits half of players reach: the middle outcome." },
    { key: "unlucky", label: "Unlucky", q: 0.25, note: "Merry Credits 3 in 4 players reach: plan with this to be fairly safe." },
    { key: "worst", label: "Very unlucky", q: 0.05, note: "Merry Credits 19 in 20 players reach: about as bad as it gets." },
  ];
  const luck = (key) => LUCK.find((l) => l.key === key) || LUCK[1];
  const cache = new Map();
  // Merry Credits (and boxes opened) at a luck level, starting with `start` Wish Boxes.
  function outcome(start, luckKey) {
    const id = start + "|" + luckKey;
    if (cache.has(id)) return cache.get(id);
    simulate(Math.ceil((start + 900) / 0.8) + 50);
    let ks = sims.map((s) => opensFor(s, start));
    while (ks.includes(-1)) { simulate(simLen * 2); ks = sims.map((s) => opensFor(s, start)); }
    const rows = sims.map((s, i) => { const k = ks[i]; return { k, mc: s.mc[k] + boxMC(k), wb: s.wb[k] + boxWB(k) }; });
    rows.sort((a, b) => a.mc - b.mc);
    const q = luck(luckKey).q;
    const at = rows[Math.min(rows.length - 1, Math.max(0, Math.round(q * (rows.length - 1))))];
    const out = { mc: at.mc, opens: at.k, back: at.wb, boxMC: boxMC(at.k), boardMC: at.mc - boxMC(at.k) };
    cache.set(id, out);
    return out;
  }

  // ---------- expected items from the board ----------
  // Average per full round by tier, mixed by how often each tier comes up when every round lights all 10 Paths.
  const MIX = { regular: 1 / 1.11, precious: 0.1 / 1.11, glimmering: 0.01 / 1.11 };
  const BOXES_PER_ROUND = 49;
  function roundAvg(tier) {
    const items = new Map(); let mc = GRAND[tier].mc, wb = 0;
    GRAND[tier].items.forEach(([it, q]) => items.set(it, (items.get(it) || 0) + q));
    PATH_POOL.forEach((p) => POOLS[tier][p].forEach((e) => {
      mc += e.mc * e.p; wb += e.wb * e.p;
      if (e.item) items.set(e.item, (items.get(e.item) || 0) + e.qty * e.p);
    }));
    return { mc, wb, items };
  }
  const ROUND = Object.fromEntries(TIERS.map((t) => [t.key, roundAvg(t.key)]));
  function boardItems(opens) {
    const rounds = opens / BOXES_PER_ROUND, m = new Map();
    TIERS.forEach((t) => { for (const [it, q] of ROUND[t.key].items) m.set(it, (m.get(it) || 0) + q * MIX[t.key] * rounds); });
    return m;
  }

  // ---------- your boxes ----------
  // u: { bought: {key: 0|1}, extra: boxes from elsewhere, topup: true if 2,500 top-up points come from other packs }
  function topupPoints(u) { return PACKS.reduce((a, p) => a + (u.bought[p.key] ? p.points : 0), 0); }
  const symFull = (u) => !!u.topup || topupPoints(u) >= TOPUP_NEED;
  function boxes(u) {
    const free = FREE.reduce((a, f) => a + f.wb, 0) + (symFull(u) ? SYM_BONUS.wb : 0);
    const packs = PACKS.reduce((a, p) => a + (u.bought[p.key] ? p.wb : 0), 0);
    const extra = Math.max(0, Math.floor(u.extra || 0));
    return { free, packs, extra, total: free + packs + extra, symFull: symFull(u) };
  }
  const spendUSD = (u) => Math.round(PACKS.reduce((a, p) => a + (u.bought[p.key] ? p.priceUSD : 0), 0) * 100) / 100;
  function run(u, luckKey) {
    const b = boxes(u), o = outcome(b.total, luckKey);
    return { boxes: b, ...o };
  }
  // Cheapest packs not yet bought so Merry Credits reach `need`. null if all of them aren't enough.
  function cheapest(u, need, luckKey) {
    const left = PACKS.filter((p) => !u.bought[p.key]);
    const combos = [];
    for (let mask = 0; mask < 1 << left.length; mask++) {
      const add = left.filter((_, i) => mask & (1 << i));
      combos.push({ add, price: Math.round(add.reduce((a, p) => a + p.priceUSD, 0) * 100) / 100 });
    }
    combos.sort((a, b) => a.price - b.price);
    for (const c of combos) {
      const v = withPlan(u, c);
      if (run(v, luckKey).mc >= need) return { price: c.price, add: c.add, wb: boxes(v).total - boxes(u).total };
    }
    return null;
  }
  function withPlan(u, plan) {
    const v = { ...u, bought: { ...u.bought } };
    if (plan) plan.add.forEach((p) => (v.bought[p.key] = 1));
    return v;
  }
  // Extra Wish Boxes (beyond every event pack) needed to reach `need`.
  function extraFor(u, need, luckKey) {
    const all = withPlan(u, { add: PACKS });
    const base = boxes(all).total;
    if (outcome(base, luckKey).mc >= need) return 0;
    let lo = 0, hi = 64;
    while (outcome(base + hi, luckKey).mc < need) { lo = hi; hi *= 2; if (hi > 20000) return Infinity; }
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (outcome(base + mid, luckKey).mc >= need) hi = mid; else lo = mid; }
    return hi;
  }
  function packItems(u) {
    const m = new Map();
    const add = (list) => list.forEach(([it, q]) => m.set(it, (m.get(it) || 0) + q));
    FREE.forEach((f) => add(f.items));
    if (symFull(u)) add(SYM_BONUS.items);
    PACKS.forEach((p) => { if (u.bought[p.key]) add(p.items); });
    return m;
  }

  // ---------- shop ----------
  function cartMarks(shop, cart) {
    return shop.reduce((a, s) => a + s.tokens * Math.min((cart && cart[s.id]) || 0, s.limit), 0);
  }
  // Spend credits within limits: wishlist first, then `rest`, then every other row in `order`.
  function shopSpend(shop, credits, cart, rest, order) {
    const out = new Map(), got = {};
    let left = credits, short = 0;
    const add = (s, n) => {
      n = Math.max(0, Math.min(n, s.limit - (got[s.id] || 0), Math.floor(left / s.tokens)));
      if (!n) return 0;
      out.set(s.item, (out.get(s.item) || 0) + n * s.qty);
      left -= n * s.tokens; got[s.id] = (got[s.id] || 0) + n;
      return n;
    };
    shop.forEach((s) => { const want = Math.min((cart && cart[s.id]) || 0, s.limit); if (want) short += want - add(s, want); });
    const main = shop.find((s) => s.id === rest);
    if (main) add(main, Infinity);
    (order || shop).forEach((s) => { if (!s.cosmetic) add(s, Infinity); });
    return { items: out, left, short, got };
  }

  window.XM = {
    EVENT_DAYS, POOLS, GRAND, TIERS, PATH_POOL, BOX_REWARDS, boxWB, boxMC, FREE, TOPUP_NEED, SYM_BONUS, PACKS, SHOP,
    LUCK, luck, outcome, ROUND, MIX, BOXES_PER_ROUND, boardItems, topupPoints, boxes, spendUSD, run, cheapest, withPlan,
    extraFor, packItems, cartMarks, shopSpend,
  };
})();
