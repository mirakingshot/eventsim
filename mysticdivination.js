// Mystic Divination calculator — pure logic, no DOM.
//
// The game (in-game rules + "Chances of Contents", checked 2026-12-07):
// - A board is 10 face-down cards: your Wish Reward and 9 cards from 6 prize pools
//   (3 from pool 1, 2 from pool 2, 1 each from pools 3-6).
// - Opening cards costs 1, 2, 3, 4, 6, 8, 12, 15, 20, 25 Fortune Tokens in turn.
// - Which card you open is weighted (per card): Wish 1.79%, pool 1 19.95%, pool 2 7.67%,
//   pool 3 7.67%, pool 4 9.21%, pool 5 3.07%, pool 6 3.07%. Cards already opened drop out
//   and the rest scale up.
// - Pool 4 is always a ×2 multiplier. Pool 3 can be ×3 and pool 6 can be ×4 or ×5 (their odds
//   inside the pool). A multiplier raises the next reward card, the Wish included; two in a row
//   add up (×2 then ×3 = ×5); a multiplier still waiting is lost on a new round.
// - Finding the Wish starts a new round for free. Starting one before costs 15 tokens before any
//   card, then 14, 13, 10, 6, 5, 4, 3, 2, 1 after 1-9 cards.
// - Milestone Rewards: milestones at 20/100/250/750 tokens spent (cards and new rounds);
//   the first two give 5 and 12 tokens back.
// - Event: 2 days. Free tokens: 1 a day from the free pack + 22 a day from Daily Missions.
//   Five Fortune Token Packs, once a day each. Tokens carry over to the next run.
// Reward sets, prize pools and pack contents are from the game config (via kingshotpacks.com).
(function () {
  "use strict";

  const CARD_COST = [1, 2, 3, 4, 6, 8, 12, 15, 20, 25]; // cost of the 1st..10th card
  const RESET_COST = [15, 14, 13, 10, 6, 5, 4, 3, 2, 1, 0]; // new round after 0..10 cards
  const SLOTS = [3, 2, 1, 1, 1, 1]; // cards from each prize pool
  const PICK = [19.95, 7.67, 7.67, 9.21, 3.07, 3.07]; // in-game chance per card
  const WISH_PICK = 1.79;
  const EVENT_DAYS = 2;
  const FREE_PER_DAY = 1 + 22;

  // ---------- prize pools: [item, qty, weight] or ["×", times, weight] ----------
  const M = (t, w) => ["×", t, w || 100];
  function pools(main, mainQ, p1Gems) {
    // main = "Truegold" or "Forgehammer"; mainQ = quantities [p1 hi, p1 lo, p2 hi, p2 lo, p5...]
    const p1 = [[main, mainQ[0], 50], [main, mainQ[1], 100], ["3h General Speedup", 1, 100], ["1h Construction Speedup", 1, 100],
      ["1h Training Speedup", 1, 100], ["1h Research Speedup", 1, 100], ["1h General Speedup", 1, 100],
      ["5m Construction Speedup", 3, 150], ["5m Training Speedup", 3, 150], ["5m Research Speedup", 3, 150], ["5m General Speedup", 3, 150],
      ["100K Bread", 1, 300], ["100K Wood", 1, 300], ["100K Stone", 1, 300], ["100K Iron", 1, 300], ["10K Hero XP", 2, 100],
      ["100 Gems", p1Gems, 100], ["100 Gems", 1, 100], ["Charm Design", 3, 100], ["Charm Design", 1, 100],
      ["100 Enhancement XP Part", 3, 100], ["100 Enhancement XP Part", 1, 100]];
    const p2 = [[main, mainQ[2], 50], [main, mainQ[3], 100], ["8h General Speedup", 1, 100], ["3h General Speedup", 2, 100], ["3h General Speedup", 1, 100],
      ["1h Construction Speedup", 3, 100], ["1h Training Speedup", 3, 100], ["1h Research Speedup", 3, 100], ["1h General Speedup", 3, 100],
      ["1M Bread", 1, 100], ["1M Wood", 1, 100], ["1M Stone", 1, 100], ["1M Iron", 1, 100], ["50K Hero XP", 4, 100],
      ["100 Gems", 15, 100], ["100 Gems", 5, 100], ["Charm Design", 5, 100], ["Charm Design", 2, 100],
      ["100 Enhancement XP Part", 6, 100], ["100 Enhancement XP Part", 2, 100]];
    const p5 = [...mainQ.slice(4).map((q) => [main, q, 100]), ["8h General Speedup", 2, 100], ["8h General Speedup", 1, 100],
      ["3h General Speedup", 2, 100], ["3h General Speedup", 1, 100], ["1h Construction Speedup", 5, 100], ["1h Training Speedup", 5, 100],
      ["1h Research Speedup", 5, 100], ["1h General Speedup", 5, 100], ["1,000 Gems", 5, 100], ["1,000 Gems", 10, 100],
      ["Charm Design", 5, 100], ["100 Enhancement XP Part", 8, 100]];
    return [p1, p2, [...p2, M(3)], [M(2)], p5, [...p5, M(4), M(5)]];
  }
  const TG_POOLS = pools("Truegold", [10, 5, 15, 8, 30, 20, 10], 5);
  const FORGE_POOLS = pools("Forgehammer", [2, 1, 3, 2, 5, 4], 10);
  const TG_MILESTONES = [
    { spent: 20, tokens: 5, items: [["5m Construction Speedup", 1], ["5m Training Speedup", 1]] },
    { spent: 100, tokens: 12, items: [["1h Construction Speedup", 1], ["1h Training Speedup", 1]] },
    { spent: 250, tokens: 0, items: [["Truegold Chest", 3], ["3h General Speedup", 2]] },
    { spent: 750, tokens: 0, items: [["Truegold", 100], ["3h General Speedup", 4]] },
  ];
  const FORGE_MILESTONES = [
    TG_MILESTONES[0], TG_MILESTONES[1],
    { spent: 250, tokens: 0, items: [["Forgehammer", 10], ["3h General Speedup", 2]] },
    { spent: 750, tokens: 0, items: [["Forgehammer", 30], ["3h General Speedup", 3]] },
  ];
  // Reward sets grow with server age. `wishes` are the 4 Wish Rewards you can pick.
  const tgSet = (group, tg, fh, sp, gems) => ({ group, pools: TG_POOLS, milestones: TG_MILESTONES,
    wishes: [["Truegold", tg], ["Forgehammer", fh], ["1h General Speedup", sp], ["1,000 Gems", gems]] });
  const SETS = [
    { group: 1, pools: FORGE_POOLS, milestones: FORGE_MILESTONES,
      wishes: [["Forgehammer", 12], ["1h Construction Speedup", 40], ["1h Training Speedup", 40], ["1h Research Speedup", 40]] },
    tgSet(101, 60, 14, 50, 20),
    tgSet(102, 70, 16, 60, 22),
    tgSet(103, 85, 18, 75, 25),
    tgSet(104, 105, 18, 90, 30),
    tgSet(105, 130, 18, 105, 35),
    tgSet(106, 150, 18, 120, 40),
  ];
  const DEFAULT_GROUP = 104;

  // Fortune Token Packs: once a day each.
  const pk = (key, name, priceUSD, tokens, gems, xp, res) => ({ key, name, priceUSD, tokens, limit: EVENT_DAYS,
    items: [["Gems", gems], ["10K Hero XP", xp], ...res] });
  const PACKS = [
    pk("common", "Common Fortune Token Pack", 4.99, 50, 2500, 2, [["10K Bread", 1000], ["10K Wood", 1000], ["10K Stone", 200]]),
    pk("uncommon", "Uncommon Fortune Token Pack", 9.99, 90, 5000, 4, [["10K Bread", 2000], ["10K Wood", 2000], ["10K Stone", 400]]),
    pk("rare", "Rare Fortune Token Pack", 19.99, 170, 10000, 8, [["10K Bread", 4000], ["10K Wood", 4000], ["10K Stone", 800]]),
    pk("epic", "Epic Fortune Token Pack", 49.99, 340, 25000, 20, [["100K Bread", 1000], ["100K Wood", 1000], ["100K Stone", 200]]),
    pk("mythic", "Mythic Fortune Token Pack", 99.99, 550, 50000, 40, [["100K Bread", 2000], ["100K Wood", 2000], ["100K Stone", 400]]),
  ];

  // ---------- values: game item names → Value Guide masterlist ----------
  const ALIAS = {
    "1h General Speedup": ["1hr General Speed", 1], "3h General Speedup": ["3hr General Speed", 1], "5m General Speedup": ["5m General Speed", 1],
    "8h General Speedup": ["1hr General Speed", 8],
    "1h Construction Speedup": ["1h Const. Speedup", 1], "1h Training Speedup": ["1h Training Speed", 1], "1h Research Speedup": ["1h Research Speed", 1],
    "5m Training Speedup": ["5m Training Speed", 1], "5m Construction Speedup": ["1h Const. Speedup", 1 / 12], "5m Research Speedup": ["1h Research Speed", 1 / 12],
    "100 Gems": ["Gems", 100], "1,000 Gems": ["Gems", 1000], "100 Enhancement XP Part": ["100 XP Enhancement", 1],
  };
  // Dollars for one of `name`, or 0 if the masterlist has no price.
  function unitValue(name, values) {
    const a = ALIAS[name];
    if (a) { const v = values[a[0]]; return v ? v.unit * a[1] : 0; }
    const v = values[name];
    return v ? v.unit : 0;
  }
  const isPriced = (name, values) => unitValue(name, values) > 0;

  // ---------- pools: chance a card is an item, its multipliers, average item ----------
  function poolStats(set, values) {
    return set.pools.map((p) => {
      const tw = p.reduce((a, x) => a + x[2], 0);
      let item = 0, val = 0;
      const mults = [], items = new Map();
      p.forEach(([name, q, w]) => {
        const pr = w / tw;
        if (name === "×") { mults.push({ t: q, p: pr }); return; }
        item += pr; val += pr * q * unitValue(name, values);
        items.set(name, (items.get(name) || 0) + pr * q);
      });
      // value / items given the card is an item
      if (item > 0) { val /= item; for (const [k, v] of items) items.set(k, v / item); }
      return { item, mults, val, items };
    });
  }

  // ---------- board states ----------
  // counts c[0..5] of unopened cards per pool, and the waiting multiplier p (1 = none).
  const NC = 192; // 4*3*2*2*2*2 count combinations
  const enc = (c) => c[0] + 4 * (c[1] + 3 * (c[2] + 2 * (c[3] + 2 * (c[4] + 2 * c[5]))));
  const MAXP = 11;
  const nextP = (p, t) => (p === 1 ? t : p + t);
  const START = SLOTS.slice();

  // Expected per-round totals under a policy (decide(c, n, p) → true to open the next card).
  // Returns { cost, wish (multiplied), finds, value, poolHits[6] (multiplied item cards), cards }.
  function evalPolicy(stats, decide, wishVal) {
    const memo = new Map();
    function f(c, p) {
      const key = enc(c) * MAXP + p;
      if (memo.has(key)) return memo.get(key);
      const n = 9 - c.reduce((a, b) => a + b, 0);
      const r = { cost: 0, wish: 0, finds: 0, value: 0, hits: [0, 0, 0, 0, 0, 0], cards: 0 };
      if (n > 0 && !decide(c, n, p)) { r.cost = RESET_COST[n]; memo.set(key, r); return r; }
      r.cost = CARD_COST[n]; r.cards = 1;
      const T = c.reduce((a, k, i) => a + k * PICK[i], 0) + WISH_PICK;
      const qw = WISH_PICK / T;
      r.wish += qw * p; r.finds += qw; r.value += qw * p * wishVal;
      for (let i = 0; i < 6; i++) {
        if (!c[i]) continue;
        const q = (c[i] * PICK[i]) / T, s = stats[i];
        const c2 = c.slice(); c2[i]--;
        const add = (pr, sub, gain) => {
          r.cost += pr * sub.cost; r.wish += pr * sub.wish; r.finds += pr * sub.finds; r.value += pr * (sub.value + gain); r.cards += pr * sub.cards;
          for (let j = 0; j < 6; j++) r.hits[j] += pr * sub.hits[j];
        };
        if (s.item > 0) { const pr = q * s.item; r.hits[i] += pr * p; add(pr, f(c2, 1), p * s.val); }
        s.mults.forEach((m) => add(q * m.p, f(c2, nextP(p, m.t)), 0));
      }
      memo.set(key, r);
      return r;
    }
    return f(START, 1);
  }

  // Best rule for long-run reward per token (wishes or dollars): solve max E[reward] - λ·E[cost]
  // per round and update λ to the ratio until it settles (Dinkelbach).
  function bestPolicy(stats, wishVal, objective) {
    const wv = objective === "value" ? wishVal : 1, iv = objective === "value";
    let lambda = 0, decide = () => true;
    for (let it = 0; it < 40; it++) {
      const memo = new Map(), choice = new Map();
      const V = (c, p) => {
        const key = enc(c) * MAXP + p;
        if (memo.has(key)) return memo.get(key);
        const n = 9 - c.reduce((a, b) => a + b, 0);
        const T = c.reduce((a, k, i) => a + k * PICK[i], 0) + WISH_PICK;
        let go = -lambda * CARD_COST[n] + (WISH_PICK / T) * p * wv;
        for (let i = 0; i < 6; i++) {
          if (!c[i]) continue;
          const q = (c[i] * PICK[i]) / T, s = stats[i];
          const c2 = c.slice(); c2[i]--;
          if (s.item > 0) go += q * s.item * ((iv ? p * s.val : 0) + V(c2, 1));
          s.mults.forEach((m) => { go += q * m.p * V(c2, nextP(p, m.t)); });
        }
        let best = go, open = true;
        if (n > 0) { const stop = -lambda * RESET_COST[n]; if (stop > go + 1e-12) { best = stop; open = false; } }
        memo.set(key, best); choice.set(key, open);
        return best;
      };
      V(START, 1);
      const ch = choice;
      decide = (c, n, p) => ch.get(enc(c) * MAXP + p) !== false;
      const r = evalPolicy(stats, decide, wishVal);
      const next = (objective === "value" ? r.value : r.wish) / r.cost;
      if (Math.abs(next - lambda) < 1e-12) break;
      lambda = next;
    }
    return decide;
  }

  // Named rules to compare.
  function strategies(stats, wishVal) {
    const list = [
      { key: "best-wish", label: "Best for Wish Rewards", note: "The rule that wins the most Wish Rewards per token", decide: bestPolicy(stats, wishVal, "wish") },
      { key: "best-value", label: "Best for total value", note: "Most regular-pack value per token, counting every card", decide: bestPolicy(stats, wishVal, "value") },
      { key: "win", label: "Play until the Wish", note: "Never start a new round early", decide: () => true },
    ];
    for (let k = 1; k <= 9; k++) {
      list.push({ key: "r" + k, label: `New round after ${k} card${k > 1 ? "s" : ""}`, note: "Even with a multiplier waiting", decide: (c, n) => n < k });
      list.push({ key: "rm" + k, label: `After ${k} card${k > 1 ? "s" : ""}, finish a multiplier`, note: "But open one more card if a multiplier is waiting", decide: (c, n, p) => n < k || p > 1 });
    }
    return list;
  }

  // ---------- a whole event: tokens in, rounds played until they run out ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // Plays `tokens` by the rule `decide`, `runs` times with a fixed seed so results don't jump.
  // Stops when the next card (or a needed new round) can't be paid; what's left stays banked.
  function simulate(set, stats, decide, tokens, runs, seed) {
    const rand = rng(seed || 12345);
    const ms = set.milestones;
    const wishCounts = [], hits = [0, 0, 0, 0, 0, 0];
    let wishSum = 0, findSum = 0, leftSum = 0, spentSum = 0;
    const msReached = new Array(ms.length).fill(0);
    for (let r = 0; r < runs; r++) {
      let have = tokens, spent = 0, mi = 0, wish = 0;
      let c = START.slice(), p = 1, n = 0;
      const pay = (x) => { have -= x; spent += x; while (mi < ms.length && spent >= ms[mi].spent) have += ms[mi++].tokens; };
      for (;;) {
        if (n > 0 && !decide(c, n, p)) {
          if (have < RESET_COST[n] + CARD_COST[0]) break;
          pay(RESET_COST[n]); c = START.slice(); p = 1; n = 0;
          continue;
        }
        if (have < CARD_COST[n]) break;
        pay(CARD_COST[n]);
        const T = c.reduce((a, k, i) => a + k * PICK[i], 0) + WISH_PICK;
        let x = rand() * T;
        if (x < WISH_PICK) { wish += p; findSum++; c = START.slice(); p = 1; n = 0; continue; }
        x -= WISH_PICK;
        let i = 0;
        for (; i < 5; i++) { const w = c[i] * PICK[i]; if (x < w) break; x -= w; }
        while (!c[i]) i = (i + 5) % 6; // float edge: land on a card that is still there
        c[i]--; n++;
        const s = stats[i];
        let y = rand(), mult = 0;
        for (const m of s.mults) { if (y < m.p) { mult = m.t; break; } y -= m.p; }
        if (mult) p = nextP(p, mult);
        else { hits[i] += p; p = 1; }
      }
      wishCounts.push(wish); wishSum += wish; leftSum += have; spentSum += spent;
      for (let k = 0; k < mi; k++) msReached[k]++;
    }
    wishCounts.sort((a, b) => a - b);
    const q = (t) => wishCounts[Math.min(runs - 1, Math.floor(t * runs))];
    return {
      wish: wishSum / runs, finds: findSum / runs, left: leftSum / runs, spent: spentSum / runs,
      p10: q(0.1), p50: q(0.5), p90: q(0.9), none: wishCounts.filter((w) => w === 0).length / runs,
      hits: hits.map((h) => h / runs), milestones: msReached.map((m) => m / runs),
    };
  }

  // Items from a simulated event: Wish Rewards, cards (by pool averages) and milestones.
  function eventItems(set, stats, wish, sim) {
    const m = new Map();
    const add = (k, v) => { if (v) m.set(k, (m.get(k) || 0) + v); };
    add(wish[0], wish[1] * sim.wish);
    stats.forEach((s, i) => { for (const [k, q] of s.items) add(k, q * sim.hits[i]); });
    set.milestones.forEach((ms, i) => ms.items.forEach(([k, q]) => add(k, q * sim.milestones[i])));
    return m;
  }
  function packItems(bought) {
    const m = new Map();
    PACKS.forEach((p) => { const n = bought[p.key] || 0; if (n) p.items.forEach(([k, q]) => m.set(k, (m.get(k) || 0) + q * n)); });
    return m;
  }
  const packTokens = (bought) => PACKS.reduce((a, p) => a + p.tokens * (bought[p.key] || 0), 0);
  const spendUSD = (bought) => PACKS.reduce((a, p) => a + p.priceUSD * (bought[p.key] || 0), 0);

  // ---------- Value Guide ----------
  const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=";
  const VALUES_URL = SHEET + "552825098";
  const VALUES_PAGE = "https://mirakingshot.github.io/ks-value-guide/masterlist.html";
  // Saved 2026-12-15 (Value Guide masterlist): dollars per item.
  const VALUES_SNAPSHOT = {
    "Gems": { unit: 4.7 / 25000 }, "Truegold": { unit: 0.0713636 }, "Forgehammer": { unit: 0.19625 },
    "1hr General Speed": { unit: 0.104667 }, "3hr General Speed": { unit: 0.314 }, "5m General Speed": { unit: 0.00872222 },
    "1h Const. Speedup": { unit: 0.104667 }, "1h Training Speed": { unit: 0.104667 }, "1h Research Speed": { unit: 0.104667 },
    "5m Training Speed": { unit: 0.00872222 }, "Charm Design": { unit: 0.0741 }, "100 XP Enhancement": { unit: 0.112143 },
  };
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

  window.MD = {
    CARD_COST, RESET_COST, SLOTS, PICK, WISH_PICK, EVENT_DAYS, FREE_PER_DAY, SETS, DEFAULT_GROUP, PACKS,
    unitValue, isPriced, poolStats, evalPolicy, bestPolicy, strategies, simulate, eventItems, packItems, packTokens, spendUSD,
    VALUES_URL, VALUES_PAGE, VALUES_SNAPSHOT, parseValues, valueItems,
  };
})();
