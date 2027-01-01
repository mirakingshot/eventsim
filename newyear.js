// New Year Event (January 2027): Wow Voucher matches, packs and the New Year's Convoy shop. Pure logic, no DOM.
//
// The shop loads live from the Value Guide's shops tab (rows whose event is "New Year Event"), so a price changed
// there changes here. SHOP_SNAPSHOT is only used when the sheet can't be loaded.
//
// Model (from the in-game Rules, Chances of Rewards and Limited Packs screens, 2027-01-01):
// - A match costs 1 Wow Voucher. It ends with 1 to 8 Snaps or a Bonanza, at the listed rates. 1 to 7 Snaps pay Wow Coins;
//   8 Snaps and a Bonanza open the Bounty Gift stage instead, which pays 3,000, 2,000 or 1,000 Wow Coins.
// - Wow Points: 2 per Snap, 2 per Lucky Clover, 20 for a Bonanza. 50 points open a Wow Chest, which gives one item.
// - Every voucher used counts toward the Total Wow Voucher Usage Reward milestones.
//
// Not known yet:
// - How many of the other doubled daily rewards (Hero XP, fireworks, 5m speedups) Year's Renewal adds. They aren't counted.
// - Shop limits come from the sheet's "limits" column. If one is blank, CHRISTMAS_LIMITS fills in for items the Winter Gift Shop
//   also had, and the rest have no known limit.
(function () {
  "use strict";

  const EVENT = "New Year Event", EVENT_DAYS = 7, COIN = "Wow Coin", VOUCHER = "Wow Voucher";
  const SHOPS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=1629320599";
  const SHOP_PAGE = "https://mirakingshot.github.io/ks-value-guide/event.html?e=New%20Year%20Event";

  const COSMETIC = /\bskin\b|nameplate|emote|avatar|frame|island decoration/i;
  // Limits of the same items in the Winter Gift Shop (winterwishes.js), by "item|coins" (or the item alone if its price changed).
  const CHRISTMAS_LIMITS = {
    "lucky hero gear chest|22": 25 * EVENT_DAYS, // 25 a day
    "truegold|13": 1600, "mithril": 60, "mythic general hero shard|100": 100, "lucky hero gear chest|33": 600, "forgehammer|33": 600,
    "governor gear mats chest|33": 600, "artisans vision|13": 1600, "charm design|14": 1300, "charm guide|14": 1300,
    "1hr general speed|15": 1200, "1h training speed|18": 9999,
  };
  // One shop row. The id is made from the row itself, so saved picks survive the sheet being reordered.
  const entry = (item, tokens, qty, limit) => {
    const cosmetic = COSMETIC.test(item), name = item.toLowerCase(), same = CHRISTMAS_LIMITS[`${name}|${tokens}`] || CHRISTMAS_LIMITS[name], one = /\bskin\b|nameplate|emote|avatar|frame/.test(name);
    return {
      id: `${item}|${qty}|${tokens}`.toLowerCase(), item, tokens, qty, cosmetic,
      limit: limit || same || (one ? 1 : 9999), assumed: !limit && !one, // assumed: not from the sheet
      noLimit: !limit && !same && !one, // nobody knows yet; 9,999 is only a cap for typing
    };
  };
  // Saved 2027-01-01.
  const SHOP_SNAPSHOT = [
    ["Lucky Hero Gear Chest", 22, 1, 175], ["City Skin", 45000, 1, 1], ["Truegold", 13, 1, 1600], ["Mithril", 800, 1, 30], ["Mythic General Hero Shard", 100, 1, 100],
    ["Lucky Hero Gear Chest", 33, 1, 600], ["Forgehammer", 33, 1, 600], ["General Master Emblem", 70, 1, 260], ["Masters Manuscript", 110, 100, 200], ["Elite Spices", 70, 1, 200],
    ["Governor Gear Mats Chest", 33, 1, 600], ["Artisans Vision", 13, 1, 1600], ["Charm Design", 14, 1, 1300], ["Charm Guide", 14, 1, 1300], ["1hr General Speed", 15, 1, 1200],
    ["1h Training Speed", 18, 1, 9999], ["Island Decoration", 2500, 1, 48],
  ].map(([item, tokens, qty, limit]) => entry(item, tokens, qty, limit));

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
  const num = (s) => parseFloat(String(s == null ? "" : s).replace(/[$,\s]/g, ""));
  // This event's shop rows. Rows that repeat an item at the same price count once.
  function parseShop(csv) {
    const seen = new Map();
    for (const r of parseCSV(csv)) {
      if ((r.event || "").toLowerCase() !== EVENT.toLowerCase() || !r.item || !(num(r.tokens) > 0)) continue;
      const s = entry(r.item, num(r.tokens), num(r.qty) > 0 ? num(r.qty) : 1, num(r.limits || r.limit) > 0 ? num(r.limits || r.limit) : null);
      if (!seen.has(s.id)) seen.set(s.id, s);
    }
    return [...seen.values()];
  }

  // ---------- what a match pays ----------
  const SNAPS = [
    { label: "1 Snap", p: 0.03572, coins: 5, points: 2 }, { label: "2 Snaps", p: 0.11613, coins: 10, points: 4 },
    { label: "3 Snaps", p: 0.16523, coins: 25, points: 6 }, { label: "4 Snaps", p: 0.22425, coins: 50, points: 8 },
    { label: "5 Snaps", p: 0.21875, coins: 100, points: 10 }, { label: "6 Snaps", p: 0.12678, coins: 200, points: 12 },
    { label: "7 Snaps", p: 0.08814, coins: 400, points: 14 }, { label: "8 Snaps", p: 0.015, coins: 0, points: 16, bounty: true },
    { label: "Bonanza", p: 0.01, coins: 0, points: 20, bounty: true },
  ];
  const CLOVERS = [0.20983, 0.38229, 0.20337, 0.13556, 0.04032, 0.01633, 0.0033, 0.00221, 0.00276, 0.00186, 0.00108, 0.00054, 0.00032, 0.00015, 0.00007, 0.00001]; // chance of 0, 1, 2… Lucky Clovers
  const CLOVER_POINTS = 2, CHEST_POINTS = 50;
  const BOUNTY = [{ label: "3 gold-framed gems", p: 0.3, coins: 3000 }, { label: "3 red gems", p: 0.3, coins: 2000 }, { label: "3 green gems", p: 0.4, coins: 1000 }];
  const CHEST = [
    ["Governor Gear Mats Chest", 34, 0.04], ["Truegold", 52, 0.24], ["Artisans Vision", 54, 0.09], ["Charm Design", 52, 0.09], ["Charm Guide", 52, 0.09],
    ["Mythic General Hero Shard", 10, 0.09], ["Lucky Hero Gear Chest", 20, 0.09], ["Forgehammer", 20, 0.09], ["100 XP Enhancement", 36, 0.09], ["1hr General Speed", 42, 0.09],
  ].map(([item, qty, p]) => ({ item, qty, p }));
  const avg = (list, f) => list.reduce((a, x, i) => a + f(x, i), 0);
  const BOUNTY_COINS = avg(BOUNTY, (b) => b.p * b.coins); // average of one Bounty Gift
  const AVERAGE = { // per match; coins include Bounty Gifts
    coins: avg(SNAPS, (s) => s.p * (s.bounty ? BOUNTY_COINS : s.coins)), bounty: avg(SNAPS, (s) => (s.bounty ? s.p : 0)),
    points: avg(SNAPS, (s) => s.p * s.points) + avg(CLOVERS, (p, n) => p * n * CLOVER_POINTS),
  };

  // Wow Vouchers used over the whole event → reward.
  const MILESTONES = [
    { at: 5, item: VOUCHER, qty: 2 }, { at: 10, item: COIN, qty: 200 }, { at: 15, item: VOUCHER, qty: 3 }, { at: 20, item: COIN, qty: 300 },
    { at: 25, item: VOUCHER, qty: 5 }, { at: 30, item: COIN, qty: 500 }, { at: 50, item: COIN, qty: 1000 }, { at: 70, item: VOUCHER, qty: 10 },
    { at: 100, item: "2027 Special Nameplate", qty: 1 }, { at: 150, item: COIN, qty: 2000 }, { at: 200, item: COIN, qty: 5000 },
    { at: 250, item: "2027 Special Chat Skin", qty: 1 }, { at: 400, item: COIN, qty: 10000 }, { at: 720, item: "Island Decoration", qty: 10 },
  ];

  // ---------- packs ----------
  // perDay: "Remaining today" on day 1. Their filler (VIP XP, resource chests, a crate) isn't listed: it isn't priced.
  const DAILY_FREE = 1; // vouchers in the Daily Free Pack
  // New Voyage: a free path and two paid ones (assumed fully collected), plus daily missions that Year's Renewal doubles.
  const DAILY_MISSIONS = 2, FREE_PATH = 4;
  const pack = (key, name, priceUSD, gems, vouchers, perDay) => ({ key, name: name + " Wow Voucher Pack", priceUSD, vouchers, perDay: perDay || 1, items: [["Gems", gems]] });
  const PACKS = [
    { ...pack("c1", "Common", 0.99, 500, 2), name: "Common Wow Voucher Pack 1" }, { ...pack("c2", "Common", 2.99, 1500, 4), name: "Common Wow Voucher Pack 2" },
    { ...pack("c3", "Common", 4.99, 2500, 6), name: "Common Wow Voucher Pack 3" }, pack("uncommon", "Uncommon", 9.99, 5000, 10), pack("rare", "Rare", 19.99, 10000, 18),
    pack("epic", "Epic", 49.99, 25000, 36), pack("mythic", "Mythic", 99.99, 50000, 60, 3),
    { key: "year", name: "Year's Renewal", once: true, doublesDaily: true, priceUSD: 4.99, vouchers: 6, cosmetic: "Avatar frame",
      items: [["Gems", 1500], ["Mythic General Hero Shard", 8], ["Mythic Conquest Skill Book", 5], ["Mythic Expedition Skill Manual", 5],
        ["10K Hero XP", 3], ["Gold Key", 4], ["100 XP Enhancement", 4], ["Governor Stamina", 10]] },
    { key: "incan", name: "Incandescent Renewal", once: true, priceUSD: 19.99, vouchers: 25, cosmetic: "City skin (14 days)",
      items: [["Gems", 6000], ["Forgehammer", 100], ["3hr General Speed", 30], ["100 XP Enhancement", 64]] },
  ];

  // ---------- simulated players ----------
  // Each of SIMS players plays up to MAX_SIM matches; coins[n] and points[n] are their totals after n matches.
  // Past MAX_SIM, every further match adds the average.
  const SIMS = 500, MAX_SIM = 2500;
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const draw = (chances, x) => { let i = 0; while (i < chances.length - 1 && x >= chances[i]) x -= chances[i++]; return i; };
  let players = null;
  function simulate() {
    const snaps = SNAPS.map((s) => s.p), gifts = BOUNTY.map((b) => b.p);
    players = Array.from({ length: SIMS }, (_, k) => {
      const rand = rng(1000003 * (k + 1)), coins = new Int32Array(MAX_SIM + 1), points = new Int32Array(MAX_SIM + 1);
      for (let n = 1; n <= MAX_SIM; n++) {
        const s = SNAPS[draw(snaps, rand())];
        coins[n] = coins[n - 1] + (s.bounty ? BOUNTY[draw(gifts, rand())].coins : s.coins);
        points[n] = points[n - 1] + s.points + CLOVER_POINTS * draw(CLOVERS, rand());
      }
      return { coins, points };
    });
  }
  const LUCK = [
    { key: "lucky", label: "Lucky", q: 0.75, note: "Wow Coins 1 in 4 players beat: better than most." },
    { key: "typical", label: "Typical", q: 0.5, note: "Wow Coins half of players reach: the middle outcome." },
    { key: "unlucky", label: "Unlucky", q: 0.25, note: "Wow Coins 3 in 4 players reach: plan with this to be fairly safe." },
    { key: "worst", label: "Very unlucky", q: 0.05, note: "Wow Coins 19 in 20 players reach: about as bad as it gets." },
  ];
  const luck = (key) => LUCK.find((l) => l.key === key) || LUCK[1];
  const cache = new Map();
  // n matches at a luck level: { coins won, chests opened (average) }.
  function matches(n, luckKey) {
    const id = n + "|" + luckKey;
    if (cache.has(id)) return cache.get(id);
    if (!players) simulate();
    const m = Math.min(n, MAX_SIM), more = n - m, all = players.map((p) => p.coins[m]).sort((a, b) => a - b);
    const out = {
      coins: all[Math.round(luck(luckKey).q * (SIMS - 1))] + Math.round(more * AVERAGE.coins),
      chests: players.reduce((a, p) => a + Math.floor(p.points[m] / CHEST_POINTS), 0) / SIMS + (more * AVERAGE.points) / CHEST_POINTS,
    };
    cache.set(id, out);
    return out;
  }

  // ---------- Wow Spree daily missions ----------
  // Reveal this many Lucky Clovers in a day → Wow Coins. All of them can be done on the same day.
  const SPREE = [{ clovers: 5, coins: 100 }, { clovers: 20, coins: 200 }, { clovers: 40, coins: 300 }, { clovers: 70, coins: 400 }];
  // Average mission coins for a day with m matches, from the exact chance of reaching each clover count.
  const dayCoins = [0], TOP = Math.max(...SPREE.map((s) => s.clovers));
  let dist = [1]; // chance of each clover total so far today; the last one, TOP, means "that many or more"
  function spreeDay(m) {
    while (dayCoins.length <= m) {
      const next = new Array(TOP + 1).fill(0);
      dist.forEach((p, a) => CLOVERS.forEach((q, b) => { next[Math.min(TOP, a + b)] += p * q; }));
      dist = next;
      dayCoins.push(SPREE.reduce((a, s) => a + s.coins * next.slice(s.clovers).reduce((x, p) => x + p, 0), 0));
      if (dayCoins.length > 200) break; // every mission is certain long before this
    }
    return dayCoins[Math.min(m, dayCoins.length - 1)];
  }
  // n matches spread evenly over the days left.
  function spreeCoins(n, days) {
    if (!days) return 0;
    const q = Math.floor(n / days), r = n % days;
    return Math.round(r * spreeDay(q + 1) + (days - r) * spreeDay(q));
  }

  // Play this many matches in a day → shards. Separate missions, so a 60-match day pays all of them.
  const ROUNDS = [{ matches: 5, qty: 1 }, { matches: 20, qty: 2 }, { matches: 35, qty: 3 }, { matches: 60, qty: 4 }], ROUND_ITEM = "Mythic General Hero Shard";
  // Shards from n matches spread evenly over the days left.
  function roundShards(n, days) {
    if (!days) return 0;
    const q = Math.floor(n / days);
    return ROUNDS.reduce((a, r) => a + r.qty * (q >= r.matches ? days : q === r.matches - 1 ? n % days : 0), 0);
  }

  // ---------- your plan ----------
  // u: { coins, vouchers: in hand now, used: vouchers already used this event, days: event days left counting today,
  //      owned: { passKey: true } for New Voyage passes already bought, path: New Voyage path vouchers still to collect (null: all of
  //      them, for the free path and the passes owned), bought: { packKey: how many to buy from here on } }
  const whole = (v) => Math.max(0, Math.floor(+v || 0));
  const daysOf = (u) => (u.days == null ? EVENT_DAYS : Math.min(EVENT_DAYS, whole(u.days)));
  const owns = (u, p) => !!(p.once && (u.owned || {})[p.key]);
  const limitOf = (u, p) => (p.once ? (owns(u, p) || !daysOf(u) ? 0 : 1) : p.perDay * daysOf(u));
  const pathMax = (u) => FREE_PATH + PACKS.reduce((a, p) => a + (owns(u, p) ? p.vouchers : 0), 0);
  const doubled = (u) => PACKS.some((p) => p.doublesDaily && (owns(u, p) || count(u, p)));
  const count = (u, p) => Math.min(limitOf(u, p), whole((u.bought || {})[p.key]));
  const left = (u, p) => limitOf(u, p) - count(u, p);
  const spendUSD = (u) => Math.round(PACKS.reduce((a, p) => a + count(u, p) * p.priceUSD, 0) * 100) / 100;
  function vouchers(u) {
    const have = whole(u.vouchers), free = DAILY_FREE * daysOf(u), packs = PACKS.reduce((a, p) => a + count(u, p) * p.vouchers, 0);
    const missions = DAILY_MISSIONS * daysOf(u) * (doubled(u) ? 2 : 1), path = u.path == null ? pathMax(u) : Math.min(pathMax(u), whole(u.path));
    return { have, free, missions, path, packs, total: have + free + missions + path + packs };
  }
  // Play `start` vouchers, and the ones milestones give back, after `used` already went in.
  function outcome(start, used, luckKey, days) {
    const reached = (m, n) => m.at > used && m.at <= used + n;
    const sum = (item, n) => MILESTONES.reduce((a, m) => a + (m.item === item && reached(m, n) ? m.qty : 0), 0);
    let n = start;
    for (let next; (next = start + sum(VOUCHER, n)) !== n;) n = next;
    const r = matches(n, luckKey), ms = sum(COIN, n), spree = spreeCoins(n, days), items = new Map();
    CHEST.forEach((c) => { if (r.chests) items.set(c.item, r.chests * c.p * c.qty); });
    const shards = roundShards(n, days);
    if (shards) items.set(ROUND_ITEM, (items.get(ROUND_ITEM) || 0) + shards);
    MILESTONES.forEach((m) => { if (m.item !== COIN && m.item !== VOUCHER && reached(m, n)) items.set(m.item, m.qty); });
    return { played: n, back: n - start, used: used + n, matchCoins: r.coins, msCoins: ms, spreeCoins: spree, roundShards: shards, won: r.coins + ms + spree, chests: r.chests, bounty: n * AVERAGE.bounty, items };
  }
  function run(u, luckKey) {
    const v = vouchers(u), o = outcome(v.total, whole(u.used), luckKey, daysOf(u));
    return { vouchers: v, ...o, coins: whole(u.coins) + o.won };
  }
  // plan.add: [{ key, n }] (n defaults to 1).
  function withPlan(u, plan) {
    const v = { ...u, bought: { ...(u.bought || {}) } };
    if (plan) plan.add.forEach((a) => (v.bought[a.key] = (v.bought[a.key] || 0) + (a.n || 1)));
    return v;
  }
  // Every useful mix of packs still on sale: cheapest first, each one giving more vouchers than any cheaper mix.
  // Wow Coins only grow with vouchers, so the cheapest mix for a goal is always on this list.
  const frontCache = new Map();
  function frontier(u) {
    const dbl = doubled(u), id = PACKS.map((p) => left(u, p)).join(",") + "|" + daysOf(u) + dbl;
    if (frontCache.has(id)) return frontCache.get(id);
    let front = [{ cents: 0, v: 0, n: {} }];
    for (const p of PACKS) {
      const cents = Math.round(p.priceUSD * 100), gain = p.vouchers + (p.doublesDaily && !dbl ? DAILY_MISSIONS * daysOf(u) : 0), next = [];
      for (const e of front) for (let k = 0; k <= left(u, p); k++) next.push({ cents: e.cents + k * cents, v: e.v + k * gain, n: k ? { ...e.n, [p.key]: k } : e.n });
      next.sort((a, b) => a.cents - b.cents || b.v - a.v);
      front = [];
      for (const e of next) if (!front.length || e.v > front[front.length - 1].v) front.push(e);
    }
    frontCache.set(id, front);
    return front;
  }
  const toPlan = (e) => ({ price: e.cents / 100, vouchers: e.v, add: PACKS.filter((p) => e.n[p.key]).map((p) => ({ ...p, n: e.n[p.key] })) });
  // Fewest extra vouchers (at most cap) that bring Wow Coins to `need` and vouchers used to `at` (a milestone; 0 for none);
  // Infinity if cap isn't enough.
  function vouchersFor(u, need, luckKey, from, cap, at) {
    const start = vouchers(u).total, used = whole(u.used);
    const enough = (n) => { const o = outcome(start + n, used, luckKey, daysOf(u)); return whole(u.coins) + o.won >= need && o.used >= (at || 0); };
    if (enough(from)) return from;
    if (!enough(cap)) return Infinity;
    let lo = from, hi = cap;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (enough(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  // Cheapest packs still on sale that get Wow Coins to `need` and vouchers used to `at`; null if even all of them fall short.
  function cheapest(u, need, luckKey, at) {
    const front = frontier(u), n = vouchersFor(u, need, luckKey, 0, front[front.length - 1].v, at);
    return isFinite(n) ? toPlan(front.find((e) => e.v >= n)) : null;
  }
  // For each budget in dollars, the mix within it that gives the most vouchers.
  function bestWithin(u, budgets) {
    const front = frontier(u);
    return budgets.map((B) => {
      let e = front[0];
      for (const f of front) { if (f.cents > Math.round(B * 100)) break; e = f; }
      return toPlan(e);
    });
  }
  // The mixes worth comparing within a budget: every set of New Voyage passes still for sale (they carry items of their
  // own), each filled up with the voucher packs that give the most vouchers for the rest.
  function mixesWithin(u, budget) {
    const passes = PACKS.filter((p) => p.once && left(u, p)), out = [], cents = (x) => Math.round(x * 100);
    const noPasses = (v) => ({ ...v, owned: Object.fromEntries(PACKS.filter((p) => p.once).map((p) => [p.key, true])) });
    for (let k = 0; k < 1 << passes.length; k++) {
      const take = passes.filter((_, n) => k & (1 << n)).map((p) => ({ ...p, n: 1 })), cost = take.reduce((a, p) => a + cents(p.priceUSD), 0);
      if (cost > cents(budget)) continue;
      const rest = bestWithin(noPasses(u), [(cents(budget) - cost) / 100])[0], add = [...take, ...rest.add];
      out.push({ price: (cost + cents(rest.price)) / 100, vouchers: vouchers(withPlan(u, { add })).total - vouchers(u).total, add });
    }
    return out;
  }
  // Vouchers beyond every event pack needed for `need` Wow Coins and `at` vouchers used (Infinity if past 10,000).
  function extraFor(u, need, luckKey, at) {
    const front = frontier(u), all = front[front.length - 1].v;
    return vouchersFor(u, need, luckKey, all, all + 10000, at) - all;
  }
  function packItems(u) {
    const m = new Map();
    PACKS.forEach((p) => { const n = count(u, p); if (n) p.items.forEach(([it, q]) => m.set(it, (m.get(it) || 0) + q * n)); });
    return m;
  }

  // ---------- shop ----------
  const coinsFor = (shop, cart) => shop.reduce((a, s) => a + s.tokens * Math.min((cart || {})[s.id] || 0, s.limit), 0);
  // Spend coins within limits: the wishlist first, then `rest`, then every other item, in the order `shop` is given.
  function shopSpend(shop, coins, cart, rest) {
    const items = new Map(), got = {};
    let left = coins, short = 0;
    const add = (s, n) => {
      n = Math.max(0, Math.min(n, s.limit - (got[s.id] || 0), Math.floor(left / s.tokens)));
      if (!n) return 0;
      items.set(s.item, (items.get(s.item) || 0) + n * s.qty);
      left -= n * s.tokens; got[s.id] = (got[s.id] || 0) + n;
      return n;
    };
    shop.forEach((s) => { const want = Math.min((cart || {})[s.id] || 0, s.limit); if (want) short += want - add(s, want); });
    const main = shop.find((s) => s.id === rest);
    if (main && !main.cosmetic) add(main, Infinity);
    shop.forEach((s) => { if (!s.cosmetic) add(s, Infinity); });
    return { items, left, short, got };
  }

  window.NY = {
    EVENT, EVENT_DAYS, COIN, VOUCHER, SHOPS_URL, SHOP_PAGE, SHOP_SNAPSHOT, parseShop, SNAPS, CLOVERS, CHEST_POINTS, BOUNTY, BOUNTY_COINS, CHEST, AVERAGE, MILESTONES, SPREE, spreeDay, spreeCoins, ROUNDS, ROUND_ITEM, roundShards, DAILY_FREE, DAILY_MISSIONS, FREE_PATH, PACKS,
    LUCK, luck, outcome, vouchers, run, daysOf, owns, pathMax, doubled, limitOf, count, left, spendUSD, withPlan, frontier, cheapest, bestWithin, mixesWithin, extraFor, packItems, coinsFor, shopSpend,
  };
})();
