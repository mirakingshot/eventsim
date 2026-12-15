// Adventure Stall calculator — pure logic, no DOM.
//
// Model (from kingshotpacks.com/adventure-stall, checked 2026-12-07):
// - The event runs 5 days. Daily missions give 20 Adventure Coins and 20 Adventure Points a day.
// - Spend missions: each day, spending 350 / 600 / 1,000 coins that day pays 15 / 20 / 30 more coins
//   (they stack, so up to 65 a day). No points. Counted only on days you hold enough coins: the
//   planner saves coins and spends them on the best days, with packs bought as early as allowed.
// - A one-time free Adventure Coin pack: 5 coins and 5 points.
// - Minstrel Legends free path: 25 coins and 25 points.
// - The Minstrel Legends pass ($4.99) doubles every mission's coins and points (daily and spend
//   missions), and adds items. It doesn't double the free path.
// - Every Adventure Coin pack gives as many Adventure Points as coins.
// - Adventure Point milestones pay extra coins (milestone coins don't add points).
// - Coins buy items in the Adventure Stall shop: daily items (2 a day) and limited items.
// - Coins left over from earlier events can be banked and spent too.
(function () {
  "use strict";

  const DAYS = 5;
  const DAILY = 20; // coins and points a day from daily missions
  const STEP = 20; // every pack's coins are a multiple of 20
  const FREE_PATH = 25; // Minstrel Legends free path: coins and points
  const FREE_PACK = 5; // one-time free Adventure Coin pack: coins and points
  // Daily spend missions (they stack). Doubled by Minstrel Legends; no points.
  const SPEND_MISSIONS = [
    { spend: 350, coins: 15 },
    { spend: 600, coins: 20 },
    { spend: 1000, coins: 30 },
  ];

  // Adventure Point milestones → coins.
  const MILESTONES = [
    { points: 50, coins: 25 },
    { points: 200, coins: 75 },
    { points: 500, coins: 150 },
    { points: 1000, coins: 200 },
    { points: 2000, coins: 300 },
    { points: 3000, coins: 400 },
    { points: 5000, coins: 600 },
  ];

  // Packs. `coins` also counts as Adventure Points. Minstrel Legends is the pass: no coins of its own,
  // it doubles the missions (see run). Item names match the Value Guide masterlist where it has them.
  const PACKS = [
    { key: "minstrel", name: "Minstrel Legends", priceUSD: 4.99, coins: 0, limit: 1, pass: true,
      items: [["Gems", 2500], ["Lucky Hero Gear Chest", 8], ["Mythic General Hero Shard", 8], ["100 XP Enhancement", 2]] },
    { key: "o1", name: "Ordinary Adventure Coin Pack 1", priceUSD: 0.99, coins: 20, perDay: 1, items: [["Gems", 500], ["10 VIP XP", 5], ["Lv.2 Custom Resource Chest", 40]] },
    { key: "o2", name: "Ordinary Adventure Coin Pack 2", priceUSD: 1.99, coins: 40, perDay: 1, items: [["Gems", 1000], ["10 VIP XP", 10], ["Lv.2 Custom Resource Chest", 80]] },
    { key: "o3", name: "Ordinary Adventure Coin Pack 3", priceUSD: 4.99, coins: 80, perDay: 1, items: [["Gems", 2500], ["10 VIP XP", 25], ["Lv.2 Custom Resource Chest", 200]] },
    { key: "unc", name: "Uncommon Adventure Coin Pack", priceUSD: 9.99, coins: 120, perDay: 1, items: [["Gems", 5000], ["100 VIP XP", 40], ["Lv.2 Custom Resource Chest", 400]] },
    { key: "rare", name: "Rare Adventure Coin Pack", priceUSD: 19.99, coins: 200, perDay: 1, items: [["Gems", 10000], ["100 VIP XP", 60], ["Lv.2 Custom Resource Chest", 800]] },
    { key: "epic", name: "Epic Adventure Coin Pack", priceUSD: 49.99, coins: 500, perDay: 1, items: [["Gems", 25000], ["1,000 VIP XP", 12], ["Lv.3 Custom Resource Chest", 200]] },
    { key: "mythic", name: "Mythic Adventure Coin Pack", priceUSD: 99.99, coins: 1000, perDay: 3, items: [["Gems", 50000], ["1,000 VIP XP", 20], ["Lv.3 Custom Resource Chest", 400]] },
  ];
  PACKS.forEach((p) => { if (!p.limit) p.limit = p.perDay * DAYS; });

  // Adventure Stall shop: coins per purchase, items per purchase, purchase limit.
  // Daily items reset every day (2 a day for 5 days).
  const SHOP = [
    { id: "d-tg", item: "Truegold", qty: 50, coins: 30, daily: 2 },
    { id: "d-shard", item: "Mythic General Hero Shard", qty: 12, coins: 50, daily: 2 },
    { id: "d-forge", item: "Forgehammer", qty: 60, coins: 100, daily: 2 },
    { id: "mithril", item: "Mithril", qty: 1, coins: 40, limit: 25 },
    { id: "cmhg", item: "Custom Mythic Hero Gear Chest", qty: 1, coins: 140, limit: 8 },
    { id: "deco", item: "Mythic General Decoration Component", qty: 1, coins: 10, limit: 300 },
    { id: "lucky", item: "Lucky Hero Gear Chest", qty: 24, coins: 50, limit: 30 },
    { id: "forge", item: "Forgehammer", qty: 24, coins: 50, limit: 30 },
    { id: "tg", item: "Truegold", qty: 13, coins: 10, limit: 50 },
    { id: "vision", item: "Artisans Vision", qty: 18, coins: 20, limit: 100 },
    { id: "thread", item: "Gilded Threads", qty: 90, coins: 20, limit: 100 },
    { id: "satin", item: "Satin", qty: 9000, coins: 20, limit: 100 },
    { id: "design", item: "Charm Design", qty: 15, coins: 20, limit: 100 },
    { id: "guide", item: "Charm Guide", qty: 15, coins: 20, limit: 100 },
    { id: "petfood", item: "Pet Food", qty: 3400, coins: 20, limit: 50 },
    { id: "petadv", item: "Pet Adv. Mats Chest", qty: 5, coins: 25, limit: 50 },
    { id: "taming", item: "Advanced Taming Mark", qty: 7, coins: 100, limit: 50 },
  ];
  SHOP.forEach((s) => { if (s.daily) s.limit = s.daily * DAYS; });
  const plain = (list) => list.map(({ id, item, qty, coins, daily, limit }) => (daily ? { id, item, qty, coins, daily } : { id, item, qty, coins, limit }));
  const DEFAULT_SHOP = plain(SHOP);

  // Shops differ by server age. Presets players can load in the page's "Edit shop" popup.
  const SHOP_PRESETS = [
    { key: "default", name: "Default (Server 1584)", shop: DEFAULT_SHOP },
    { key: "tan", name: "Server 1428-1558 (I'm Tan)", shop: [
      { id: "d-shard", item: "Mythic General Hero Shard", qty: 12, coins: 50, daily: 2 },
      { id: "d-forge", item: "Forgehammer", qty: 75, coins: 100, daily: 2 },
      { id: "d-tg", item: "Truegold", qty: 58, coins: 30, daily: 2 },
      { id: "mithril", item: "Mithril", qty: 1, coins: 40, limit: 25 },
      { id: "cmhg", item: "Custom Mythic Hero Gear Chest", qty: 1, coins: 120, limit: 9 },
      { id: "deco", item: "Mythic General Decoration Component", qty: 1, coins: 10, limit: 300 },
      { id: "lucky", item: "Lucky Hero Gear Chest", qty: 30, coins: 50, limit: 30 },
      { id: "forge", item: "Forgehammer", qty: 30, coins: 50, limit: 30 },
      { id: "tg", item: "Truegold", qty: 15, coins: 10, limit: 50 },
      { id: "vision", item: "Artisans Vision", qty: 28, coins: 20, limit: 100 },
      { id: "thread", item: "Gilded Threads", qty: 140, coins: 20, limit: 100 },
      { id: "satin", item: "Satin", qty: 14000, coins: 20, limit: 100 },
      { id: "design", item: "Charm Design", qty: 24, coins: 20, limit: 100 },
      { id: "guide", item: "Charm Guide", qty: 24, coins: 20, limit: 100 },
      { id: "petfood", item: "Pet Food", qty: 4800, coins: 20, limit: 50 },
      { id: "petadv", item: "Pet Adv. Mats Chest", qty: 7, coins: 25, limit: 50 },
      { id: "taming", item: "Advanced Taming Mark", qty: 10, coins: 100, limit: 50 },
      { id: "sp-gen", item: "1hr General Speed", qty: 9, coins: 10, limit: 200 },
      { id: "sp-research", item: "1h Research Speed", qty: 9, coins: 10, limit: 200 },
      { id: "sp-train", item: "1h Training Speed", qty: 9, coins: 10, limit: 200 },
      { id: "sp-5m", item: "5m General Speed", qty: 9, coins: 1, limit: 9999 },
    ] },
  ];
  // Replace the shop in place (everything reads SHOP). Daily items: `daily` a day for the event.
  function setShop(list) {
    SHOP.length = 0;
    list.forEach((s) => {
      const row = { id: s.id, item: s.item, qty: +s.qty, coins: +s.coins };
      if (s.daily) { row.daily = +s.daily; row.limit = row.daily * DAYS; } else row.limit = +s.limit;
      SHOP.push(row);
    });
  }

  // ---------- coins and points, day by day ----------
  const milestoneCoins = (pts) => MILESTONES.reduce((a, m) => a + (pts >= m.points ? m.coins : 0), 0);
  const packCoins = (bought) => PACKS.reduce((a, p) => a + p.coins * (bought[p.key] || 0), 0);
  const spendUSD = (bought) => PACKS.reduce((a, p) => a + p.priceUSD * (bought[p.key] || 0), 0);
  const passMult = (bought) => ((bought.minstrel || 0) > 0 ? 2 : 1);
  // Reaching spend step j in a day pays every step up to j.
  const SPEND_STEPS = SPEND_MISSIONS.map((m, i) => ({ spend: m.spend, coins: SPEND_MISSIONS.slice(0, i + 1).reduce((a, x) => a + x.coins, 0) }));

  // Pack coins by day: each pack is bought as early as its daily limit allows (coins keep, so
  // earlier is never worse). Packs already bought (`prior`) go from day 1 up to today; the rest
  // from today (`day`, 1-based) on.
  const dayOf = (u) => Math.min(DAYS, Math.max(1, Math.floor(u.day) || 1)) - 1;
  // How many of pack `p` you can still buy from today, after `had` already bought (they fill the
  // earliest days, today included).
  function leftFrom(p, had, d0) {
    if (!p.perDay) return Math.max(0, p.limit - had);
    const today = Math.max(0, Math.min(p.perDay, had - p.perDay * d0));
    return Math.max(0, Math.min(p.limit - had, p.perDay * (DAYS - d0) - today));
  }
  // Most of pack `p` you can have bought by the end of today.
  const boughtMax = (p, day) => (p.perDay ? Math.min(p.limit, p.perDay * (Math.min(DAYS, Math.max(1, day || 1)))) : p.limit);
  function packDays(bought, prior, d0) {
    const days = new Array(DAYS).fill(0);
    PACKS.forEach((p) => {
      const total = bought[p.key] || 0;
      if (!p.coins || !total) return;
      const per = p.perDay || total;
      const used = new Array(DAYS).fill(0);
      const place = (n, from) => {
        for (let d = from; d < DAYS && n > 0; d++) { const k = Math.min(per - used[d], n); if (k > 0) { used[d] += k; days[d] += k * p.coins; n -= k; } }
        if (n > 0) days[DAYS - 1] += n * p.coins;
      };
      const had = Math.min(total, prior[p.key] || 0);
      place(had, 0);
      place(total - had, d0);
    });
    return days;
  }

  // Most spend-mission coins from the coins arriving each day (`income`). Each day you may spend up
  // to what you hold; a step's coins can be spent toward the next step that same day. Unspent coins
  // carry over. Returns the coins and the step reached each day (0 = none, 1 = 350, 2 = 600, 3 = 1,000).
  const spendMemo = new Map();
  function bestSpend(income, mult) {
    const key = mult + "|" + income.join(",");
    if (spendMemo.has(key)) return spendMemo.get(key);
    let best = { coins: 0, levels: new Array(DAYS).fill(0) };
    const levels = new Array(DAYS).fill(0);
    const top = SPEND_STEPS[SPEND_STEPS.length - 1].coins * mult;
    const walk = (d, bal, got) => {
      if (d === DAYS) { if (got > best.coins) best = { coins: got, levels: levels.slice() }; return; }
      if (got + (DAYS - d) * top <= best.coins) return; // can't beat the best plan found
      if (best.coins === DAYS * top) return;
      bal += income[d];
      for (let j = SPEND_STEPS.length; j >= 1; j--) {
        const s = SPEND_STEPS[j - 1], before = j > 1 ? SPEND_STEPS[j - 2].coins * mult : 0;
        if (bal + before < s.spend) continue;
        levels[d] = j;
        walk(d + 1, bal - s.spend + s.coins * mult, got + s.coins * mult);
      }
      levels[d] = 0;
      walk(d + 1, bal, got);
    };
    walk(0, 0, 0);
    spendMemo.set(key, best);
    return best;
  }

  // u: { banked, bought, prior?, day? }. Everything you end the event with. `prior` is what was
  // already bought (default: all of `bought`), `day` today's event day (default 1). Minstrel Legends
  // counts only when `bought.minstrel` is set. Free pack on day 1; the free path is counted on the
  // last day.
  function run(u) {
    const mult = passMult(u.bought), packs = packDays(u.bought, u.prior || u.bought, dayOf(u));
    const income = [];
    let pts = 0, ms = 0;
    for (let d = 0; d < DAYS; d++) {
      let c = DAILY * mult + packs[d], p = DAILY * mult + packs[d];
      if (d === 0) { c += u.banked + FREE_PACK; p += FREE_PACK; }
      if (d === DAYS - 1) { c += FREE_PATH; p += FREE_PATH; }
      pts += p;
      const m = milestoneCoins(pts) - ms; ms += m;
      income.push(c + m);
    }
    const sp = bestSpend(income, mult);
    const daily = DAILY * DAYS * mult, packTotal = packCoins(u.bought);
    return {
      mult, daily, free: FREE_PATH, freePack: FREE_PACK, packs: packTotal, points: pts, ms,
      spend: sp.coins, spendLevels: sp.levels, banked: u.banked,
      coins: u.banked + daily + FREE_PATH + FREE_PACK + packTotal + ms + sp.coins,
    };
  }

  // ---------- cheapest packs for a coin target ----------
  // Bounded knapsack over the coin packs still on sale (in steps of 20 coins), cheapest price for each
  // amount; then the cheapest amount whose day-by-day run reaches the target. Minstrel Legends is the
  // player's own choice and isn't added here. Only what's still on sale from `u.day` counts: each
  // pack's daily limit for the days left.
  // Cheapest price (in cents) for every amount of pack coins still on sale, in steps of 20.
  function packDP(u) {
    const copies = [], d0 = dayOf(u);
    PACKS.forEach((p) => {
      if (!p.coins) return;
      const left = leftFrom(p, u.bought[p.key] || 0, d0);
      for (let i = 0; i < left; i++) copies.push({ key: p.key, w: p.coins / STEP, c: Math.round(p.priceUSD * 100) });
    });
    const maxU = copies.reduce((a, x) => a + x.w, 0);
    const INF = 1e15;
    const dp = new Float64Array(maxU + 1).fill(INF); dp[0] = 0;
    const take = copies.map(() => new Uint8Array(maxU + 1));
    copies.forEach((x, i) => {
      for (let k = maxU; k >= x.w; k--) {
        const v = dp[k - x.w] + x.c;
        if (v < dp[k]) { dp[k] = v; take[i][k] = 1; }
      }
    });
    const mixAt = (k) => {
      const n = {};
      for (let i = copies.length - 1; i >= 0 && k > 0; i--) if (take[i][k]) { n[copies[i].key] = (n[copies[i].key] || 0) + 1; k -= copies[i].w; }
      return n;
    };
    const plan = (k) => {
      const n = mixAt(k);
      const add = PACKS.filter((p) => n[p.key]).map((p) => ({ key: p.key, name: p.name, n: n[p.key], price: p.priceUSD, coins: p.coins }));
      return { price: dp[k] / 100, coins: k * STEP, add, n };
    };
    return { dp, maxU, INF, plan };
  }
  function cheapest(u, need) {
    u = { ...u, prior: u.prior || u.bought };
    if (run(u).coins >= need) return { price: 0, coins: 0, add: [] };
    const { dp, maxU, INF, plan } = packDP(u);
    const ks = [];
    for (let k = 1; k <= maxU; k++) if (dp[k] < INF) ks.push(k);
    ks.sort((a, b) => dp[a] - dp[b] || b - a);
    for (const k of ks) {
      const pl = plan(k), b = { ...u.bought };
      Object.entries(pl.n).forEach(([key, c]) => (b[key] = (b[key] || 0) + c));
      if (run({ ...u, bought: b }).coins < need) continue;
      return { price: pl.price, coins: pl.coins, add: pl.add };
    }
    return null;
  }
  // For each budget (USD): the most pack coins it buys from what's still on sale, at the lowest price
  // for that amount. More pack coins never mean fewer coins in total (they add points too).
  function bestWithin(u, budgets) {
    u = { ...u, prior: u.prior || u.bought };
    const { dp, maxU, plan } = packDP(u);
    return budgets.map((B) => {
      const cap = Math.round(B * 100);
      let best = 0;
      for (let k = maxU; k > 0; k--) if (dp[k] <= cap) { best = k; break; }
      if (!best) return { price: 0, coins: 0, add: [] };
      const pl = plan(best);
      return { price: pl.price, coins: pl.coins, add: pl.add };
    });
  }
  // How many more of pack `key` can still be bought from today, given everything in u.bought.
  const canBuy = (u, key) => { const p = PACKS.find((x) => x.key === key); return p.pass ? (u.bought[key] ? 0 : 1) : leftFrom(p, u.bought[key] || 0, dayOf(u)); };
  function withPlan(u, plan) {
    const b = { ...u.bought };
    if (plan) plan.add.forEach((a) => (b[a.key] = (b[a.key] || 0) + a.n));
    return { ...u, bought: b, prior: u.prior || u.bought };
  }
  // A plan's packs day by day from today: [{ day, packs: [{ name, n }], price }], days with none left out.
  function planDays(u, plan) {
    if (!plan) return [];
    const d0 = dayOf(u), out = [];
    for (let d = d0; d < DAYS; d++) out.push({ day: d + 1, packs: [], price: 0 });
    plan.add.forEach((a) => {
      const p = PACKS.find((x) => x.key === a.key);
      const had = u.bought[p.key] || 0;
      const today = p.perDay ? Math.max(0, Math.min(p.perDay, had - p.perDay * d0)) : 0;
      let n = a.n;
      for (let i = 0; i < out.length && n > 0; i++) {
        const k = p.perDay ? Math.min(p.perDay - (i === 0 ? today : 0), n) : n;
        if (k > 0) { out[i].packs.push({ name: p.name, n: k }); out[i].price += k * p.priceUSD; n -= k; }
      }
    });
    return out.filter((x) => x.packs.length);
  }

  // ---------- shop ----------
  const cartCoins = (cart) => SHOP.reduce((a, s) => a + s.coins * Math.min((cart && cart[s.id]) || 0, s.limit), 0);
  // Spend coins within limits: wishlist first, then `rest`, then every other row in `order`.
  function shopSpend(coins, cart, rest, order) {
    const out = new Map(), got = {};
    let left = coins, short = 0;
    const add = (s, n) => {
      n = Math.max(0, Math.min(n, s.limit - (got[s.id] || 0), Math.floor(left / s.coins)));
      if (!n) return 0;
      out.set(s.item, (out.get(s.item) || 0) + n * s.qty);
      left -= n * s.coins; got[s.id] = (got[s.id] || 0) + n;
      return n;
    };
    (order || SHOP).forEach((s) => { const want = Math.min((cart && cart[s.id]) || 0, s.limit); if (want) short += want - add(s, want); });
    const main = SHOP.find((s) => s.id === rest);
    if (main) add(main, Infinity);
    (order || SHOP).forEach((s) => add(s, Infinity));
    return { items: out, left, short, got };
  }

  // ---------- items ----------
  // Low-value pack filler left out of the item totals.
  const JUNK = /VIP XP|Custom Resource Chest/i;
  function packItems(bought) {
    const m = new Map();
    PACKS.forEach((p) => { const n = bought[p.key] || 0; if (n) p.items.forEach(([it, q]) => { if (!JUNK.test(it)) m.set(it, (m.get(it) || 0) + q * n); }); });
    return m;
  }

  // ---------- values (Mira's KS Value Guide) ----------
  const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=";
  const VALUES_URL = SHEET + "552825098";
  const VALUES_PAGE = "https://mirakingshot.github.io/ks-value-guide/masterlist.html";
  // Saved 2026-12-15 (Value Guide masterlist): dollars per item.
  const VALUES_SNAPSHOT = {
    "Gems": { unit: 4.7 / 25000 },
    "Truegold": { unit: 0.0713636 },
    "Mythic General Hero Shard": { unit: 0.45 },
    "Forgehammer": { unit: 0.19625 },
    "Mithril": { unit: 4.52 },
    "Custom Mythic Hero Gear Chest": { unit: 10.42 },
    "Lucky Hero Gear Chest": { unit: 0.19625 },
    "Artisans Vision": { unit: 0.0616825 },
    "Gilded Threads": { unit: 0.0138889 },
    "Satin": { unit: 0.000138889 },
    "Charm Design": { unit: 0.0741 },
    "Charm Guide": { unit: 0.0741 },
    "Pet Food": { unit: 0.000314 },
    "Pet Adv. Mats Chest": { unit: 0.261667 },
    "Advanced Taming Mark": { unit: 0.785 },
    "100 XP Enhancement": { unit: 0.112143 },
    "1hr General Speed": { unit: 0.104667 },
    "1h Research Speed": { unit: 0.104667 },
    "1h Training Speed": { unit: 0.104667 },
    "5m General Speed": { unit: 0.00872222 },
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
      const v = values[item];
      if (!v) { unpriced.push({ item, qty }); continue; }
      rows.push({ item, qty, unit: v.unit, value: v.unit * qty });
      total += v.unit * qty;
    }
    rows.sort((a, b) => b.value - a.value);
    return { rows, unpriced, total };
  }

  window.AS = {
    DAYS, DAILY, FREE_PATH, FREE_PACK, SPEND_MISSIONS, MILESTONES, DEFAULT_SHOP, SHOP_PRESETS, setShop, plainShop: plain, PACKS, SHOP, milestoneCoins, packCoins, spendUSD, run, cheapest, bestWithin, canBuy, withPlan, planDays, boughtMax,
    cartCoins, shopSpend, packItems, VALUES_URL, VALUES_PAGE, VALUES_SNAPSHOT, parseValues, valueItems,
  };
})();
