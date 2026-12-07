// Adventure Stall calculator — pure logic, no DOM.
//
// Model (from kingshotpacks.com/adventure-stall, checked 2026-12-07):
// - The event runs 5 days. Daily missions give 20 Adventure Coins and 20 Adventure Points a day.
// - The Minstrel Legends pass ($4.99) doubles that: another 20 coins and 20 points a day.
// - Every Adventure Coin pack gives as many Adventure Points as coins.
// - Adventure Point milestones pay extra coins (milestone coins don't add points).
// - Coins buy items in the Adventure Stall shop: daily items (2 a day) and limited items.
// - Coins left over from earlier events can be banked and spent too.
(function () {
  "use strict";

  const DAYS = 5;
  const DAILY = 20; // coins and points a day from daily missions
  const STEP = 20; // every coin amount here is a multiple of 20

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

  // Packs. `coins` also counts as Adventure Points. Minstrel Legends is the pass: its coins are the
  // extra 20 a day for 5 days. Item names match the Value Guide masterlist where it has them.
  const PACKS = [
    { key: "minstrel", name: "Minstrel Legends", priceUSD: 4.99, coins: DAILY * DAYS, limit: 1, pass: true,
      items: [["Gems", 2500], ["Lucky Hero Gear Chest", 8], ["Mythic General Hero Shard", 8], ["Mythic Expedition Skill Manual", 5],
        ["Mythic Conquest Skill Manual", 5], ["Enhancement XP Part", 2], ["Gold Key", 4], ["10K EXP Potion", 3], ["10 Stamina", 10]] },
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
    { id: "d-shard", item: "Mythic General Hero Shard", qty: 10, coins: 50, daily: 2 },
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

  // ---------- coins and points ----------
  const milestoneCoins = (pts) => MILESTONES.reduce((a, m) => a + (pts >= m.points ? m.coins : 0), 0);
  const packCoins = (bought) => PACKS.reduce((a, p) => a + p.coins * (bought[p.key] || 0), 0);
  const spendUSD = (bought) => PACKS.reduce((a, p) => a + p.priceUSD * (bought[p.key] || 0), 0);
  // u: { banked, bought }. Everything you end the event with.
  function run(u) {
    const daily = DAILY * DAYS, packs = packCoins(u.bought);
    const points = daily + packs;
    const ms = milestoneCoins(points);
    return { daily, packs, points, ms, banked: u.banked, coins: u.banked + daily + packs + ms };
  }

  // ---------- cheapest packs for a coin target ----------
  // Pack coins are also points, so total coins depend only on pack coins P:
  //   coins(P) = banked + daily + P + milestones(daily + P).
  // Bounded knapsack over what's still on sale, in steps of 20 coins, minimising cents.
  function cheapest(u, need) {
    const base = run(u);
    if (base.coins >= need) return { price: 0, coins: 0, add: [] };
    const copies = [];
    PACKS.forEach((p) => {
      const left = p.limit - (u.bought[p.key] || 0);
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
    const coinsAt = (k) => base.coins + k * STEP + milestoneCoins(base.points + k * STEP) - base.ms;
    let best = -1;
    for (let k = 0; k <= maxU; k++) {
      if (dp[k] >= INF || coinsAt(k) < need) continue;
      if (best < 0 || dp[k] < dp[best] || (dp[k] === dp[best] && k > best)) best = k;
    }
    if (best < 0) return null;
    const n = {};
    for (let i = copies.length - 1, k = best; i >= 0 && k > 0; i--) if (take[i][k]) { n[copies[i].key] = (n[copies[i].key] || 0) + 1; k -= copies[i].w; }
    const add = PACKS.filter((p) => n[p.key]).map((p) => ({ key: p.key, name: p.name, n: n[p.key], price: p.priceUSD, coins: p.coins }));
    return { price: dp[best] / 100, coins: best * STEP, add };
  }
  function withPlan(u, plan) {
    const b = { ...u.bought };
    if (plan) plan.add.forEach((a) => (b[a.key] = (b[a.key] || 0) + a.n));
    return { ...u, bought: b };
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
    SHOP.forEach((s) => { const want = Math.min((cart && cart[s.id]) || 0, s.limit); if (want) short += want - add(s, want); });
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
  // Saved 2026-12-07: dollars per item.
  const VALUES_SNAPSHOT = {
    "Gems": { unit: 4.7 / 25000 },
    "Truegold": { unit: 0.0715 },
    "Mythic General Hero Shard": { unit: 0.45 },
    "Forgehammer": { unit: 0.1967 },
    "Mithril": { unit: 4.53 },
    "Custom Mythic Hero Gear Chest": { unit: 10.42 },
    "Lucky Hero Gear Chest": { unit: 0.1967 },
    "Artisans Vision": { unit: 0.062 },
    "Gilded Threads": { unit: 0.0139 },
    "Satin": { unit: 0.0001 },
    "Charm Design": { unit: 0.0741 },
    "Charm Guide": { unit: 0.0741 },
    "Pet Food": { unit: 0.0003 },
    "Pet Adv. Mats Chest": { unit: 0.2619 },
    "Advanced Taming Mark": { unit: 0.7858 },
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
    DAYS, DAILY, MILESTONES, PACKS, SHOP, milestoneCoins, packCoins, spendUSD, run, cheapest, withPlan,
    cartCoins, shopSpend, packItems, VALUES_URL, VALUES_PAGE, VALUES_SNAPSHOT, parseValues, valueItems,
  };
})();
