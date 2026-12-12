// Buccaneer Bounty calculator — pure logic, no DOM.
//
// Model (game data as listed on kingshotpacks.com/buccaneer-bounty, checked 2026-12-08; the luck
// spread is fitted to sgt_slayer3's Emporium of Enigma simulator, 100,000 runs):
// - Corsair Keys open chests on a board of 9. A chest costs 60 keys and gives 1 Treasure Point;
//   refreshing the board costs 90 keys, with 3 free refreshes a day. Chests are Regular, Exquisite
//   (Silver) or Splendid (Gold). Chests drop Pearls of Enigma, some keys back and other items.
// - Three ways to open: Gold only (refresh after), Silver + Gold (refresh after) or open all 9
//   (the board refreshes for free). Pearls and points per key are the long-run averages.
// - Free keys: Harbor Drill missions 120 a day for 7 days (240 with the Harbor Tome), its pass
//   240 keys (600 with the Tome), and Treasure Hunt Chests (2 keys each): 1 a day (2 with the Tome)
//   plus 30 at the 50-point milestone.
// - Corsair Key Packs: 7 tiers, one of each a day (tier 7 up to 3), bought in any order.
// - Pearls buy items in the Emporium of Enigma (open 8 days). Treasure-point milestones pay
//   Pearls and items. Shop and milestones are the server day 313+ ones (editable in the page).
(function () {
  "use strict";

  const DAYS = 7; // key days (missions, packs)
  const SHOP_DAYS = 8; // Emporium days (daily items)
  const OPEN = 60, REFRESH = 90, FREE_REFRESH = 3, BOARD = 9;
  const DRILL = { day: 120, dayTome: 240, track: 240, trackTome: 600, thc: 1, thcTome: 2 };
  const THC_KEYS = 2;
  const TOME = { key: "tome", name: "Harbor Tome", priceUSD: 4.99,
    items: [["Gems", 1500], ["10,000 Hero XP", 3], ["Mythic Conquest Skill Book", 5], ["Mythic Expedition Skill Manual", 5],
      ["Mythic General Hero Shard", 8], ["100 XP Enhancement", 2], ["Gold Key", 4], ["Governor Stamina", 10]] };
  const THC_ITEMS = [["Gems", 18], ["10K Resource Supply Chest", 5], ["5m General Speed", 3]];

  // Corsair Key Packs: one of each tier a day, in any order; tier 7 up to 3 a day.
  const PACKS = [
    { tier: 1, priceUSD: 0.99, keys: 120, perDay: 1 },
    { tier: 2, priceUSD: 2.99, keys: 360, perDay: 1 },
    { tier: 3, priceUSD: 4.99, keys: 500, perDay: 1 },
    { tier: 4, priceUSD: 9.99, keys: 900, perDay: 1 },
    { tier: 5, priceUSD: 19.99, keys: 1700, perDay: 1 },
    { tier: 6, priceUSD: 49.99, keys: 3500, perDay: 1 },
    { tier: 7, priceUSD: 99.99, keys: 6000, perDay: 3 },
  ];
  PACKS.forEach((p) => { p.key = "t" + p.tier; p.name = "Corsair Key Pack " + p.tier; p.limit = p.perDay * DAYS; });

  // ---------- chests ----------
  const KINDS = [
    { kind: "regular", label: "Regular", weight: 6750 },
    { kind: "exquisite", label: "Silver (Exquisite)", weight: 2400 },
    { kind: "splendid", label: "Gold (Splendid)", weight: 850 },
  ];
  // Average drops per chest (keys back included), server day 313+.
  const DROPS = {
    regular: { Gems: 1.8, Truegold: 0.46, "10K Resource Supply Chest": 0.5, "5m General Speed": 0.3, "Mythic General Hero Shard": 0.24, "Lucky Hero Gear Chest": 0.08, keys: 0.2, pearls: 1.752 },
    exquisite: { Gems: 4.86, Truegold: 1.05, "10K Resource Supply Chest": 1.35, "5m General Speed": 0.81, "Mythic General Hero Shard": 0.29, "Lucky Hero Gear Chest": 0.08, keys: 0.54, pearls: 4.22 },
    splendid: { Gems: 16.2, Truegold: 2, "10K Resource Supply Chest": 4.5, "5m General Speed": 2.7, "Mythic General Hero Shard": 0.35, "Lucky Hero Gear Chest": 0.08, keys: 1.8, pearls: 13.4 },
  };
  // Ways to open. net = keys a round costs after keys back (paid refresh included where used).
  const RULES = [
    { key: "gold", label: "Gold only", sub: "Open the Gold chests, then refresh", open: ["splendid"], refresh: true, ppk: 0.076203, pts: 0.005687, net: 134.523 },
    { key: "silver", label: "Silver + Gold", sub: "Open Silver and Gold chests, then refresh", open: ["splendid", "exquisite"], refresh: true, ppk: 0.073649, pts: 0.011124, net: 262.953 },
    { key: "all", label: "Open all 9", sub: "Open every chest; the board refreshes for free", open: ["splendid", "exquisite", "regular"], refresh: false, ppk: 0.055963, pts: 0.016783, net: 536.242 },
  ];
  const rule = (k) => RULES.find((r) => r.key === k) || RULES[0];
  const opened = (r) => KINDS.filter((k) => r.open.includes(k.kind)).map((k) => ({ ...k, n: (BOARD * k.weight) / 10000 }));

  // ---------- Emporium of Enigma ----------
  // Server day 313+. `perDay` items reset daily for the 8 Emporium days; `limit` is the event total.
  // `note` marks skins; `filler` the resource chest (not a goal item).
  const SHOP = [
    { key: "forge", item: "Forgehammer", qty: 3, price: 6, perDay: 5 },
    { key: "dock", item: "Treasure Dock", note: "city skin", qty: 1, price: 1500, limit: 1 },
    { key: "glutton", item: "Great Golden Glutton", note: "fish march skin", qty: 1, price: 420, limit: 1 },
    { key: "marauder", item: "Hexed Marauder", note: "bomb march skin", qty: 1, price: 280, limit: 1 },
    { key: "widget", item: "Gen 5 Custom Hero Widget Chest", qty: 1, price: 10, limit: 200 },
    { key: "shard", item: "Mythic General Hero Shard", qty: 1, price: 10, limit: 10 },
    { key: "xp", item: "100 XP Enhancement", qty: 1, price: 2, limit: 50 },
    { key: "petfood", item: "Pet Food", qty: 1600, price: 5, limit: 200 },
    { key: "petadv", item: "Pet Adv. Mats Chest", qty: 4, price: 10, limit: 100 },
    { key: "taming", item: "Advanced Taming Mark", qty: 1, price: 10, limit: 200 },
    { key: "truegold", item: "Truegold", qty: 1, price: 2, limit: 100 },
    { key: "speed", item: "1hr General Speed", qty: 1, price: 1, limit: 25 },
    { key: "res", item: "100K Resource Supply Chest", qty: 1, price: 1, limit: 99999, filler: true },
  ];
  SHOP.forEach((s) => { if (s.perDay) s.limit = s.perDay * SHOP_DAYS; });
  const plain = (list) => list.map(({ key, item, note, filler, qty, price, perDay, limit }) => {
    const row = { key, item, qty, price };
    if (note) row.note = note;
    if (filler) row.filler = true;
    if (perDay) row.perDay = perDay; else row.limit = limit;
    return row;
  });
  const DEFAULT_SHOP = plain(SHOP);
  // Presets players can load in the page's "Edit shop" popup.
  const SHOP_PRESETS = [{ key: "default", name: "Default (Server 1584)", shop: DEFAULT_SHOP }];
  // Replace the shop in place (everything reads SHOP).
  function setShop(list) {
    SHOP.length = 0;
    list.forEach((s) => {
      const row = { key: s.key, item: s.item, qty: +s.qty, price: +s.price };
      if (s.note) row.note = s.note;
      if (s.filler) row.filler = true;
      if (s.perDay) { row.perDay = +s.perDay; row.limit = row.perDay * SHOP_DAYS; } else row.limit = +s.limit;
      SHOP.push(row);
    });
  }

  // The Value Guide's shops sheet (columns shop, item, tokens, qty, reoccuring). Its "Buccaneer
  // Bounty" rows set each item's Pearl price and amount per buy; limits, skins and the resource
  // chest stay as above. An item new to the sheet is added with no real limit.
  const SHOPS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=1629320599";
  const EVENT_NAME = "Buccaneer Bounty";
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
  const num = (s) => parseFloat(String(s).replace(/[$,\s]/g, ""));
  // Applies the sheet to the default shop (and the live shop if it's still the default).
  // Returns true when anything changed.
  function applyShopCsv(csv) {
    const rows = parseCSV(csv).filter((r) => (r.reoccuring || r.recurring || r.reoccurring || "").toLowerCase() === EVENT_NAME.toLowerCase() && r.item && num(r.tokens) > 0);
    if (!rows.length) return false;
    const wasDefault = JSON.stringify(plain(SHOP)) === JSON.stringify(DEFAULT_SHOP);
    const before = JSON.stringify(DEFAULT_SHOP);
    rows.forEach((r) => {
      const qty = num(r.qty) > 0 ? num(r.qty) : 1, price = num(r.tokens);
      const hit = DEFAULT_SHOP.find((s) => s.item.toLowerCase() === r.item.toLowerCase());
      if (hit) { hit.qty = qty; hit.price = price; }
      else DEFAULT_SHOP.splice(DEFAULT_SHOP.length - 1, 0, { key: "x-" + r.item.toLowerCase().replace(/[^a-z0-9]+/g, "-"), item: r.item, qty, price, limit: 9999 });
    });
    if (JSON.stringify(DEFAULT_SHOP) === before) return false;
    if (wasDefault) setShop(DEFAULT_SHOP);
    return true;
  }

  // Treasure-point milestones (server day 313+).
  const MILESTONES = [
    { points: 5, item: "Gems", qty: 1000 },
    { points: 10, item: "Mythic Conquest Skill Book", qty: 10 },
    { points: 20, item: "Pearl", qty: 30 },
    { points: 30, item: "Mythic Expedition Skill Manual", qty: 10 },
    { points: 50, item: "Treasure Hunt Chest", qty: 30 },
    { points: 100, item: "Gen 5 Custom Hero Widget Chest", qty: 20 },
    { points: 150, item: "Pearl", qty: 100 },
    { points: 200, item: "Mythic General Hero Shard", qty: 20 },
    { points: 300, item: "Pearl", qty: 200 },
    { points: 500, item: "Gen 5 Custom Hero Widget Chest", qty: 30 },
  ];

  // ---------- luck ----------
  // Chest Pearls vary: the simulator's spread (27,340 keys, Silver + Gold: 25th 1,956, median
  // 2,104, 5th 1,756 Pearls) fits a normal curve with a standard deviation of about 4.9 × √Pearls.
  // z is how far from the average a luck setting sits.
  const SPREAD = 4.9;
  const LUCK = [
    { key: "lucky", label: "Lucky", z: 0.674, note: "Chest Pearls only 1 in 4 players beat: better than most." },
    { key: "typical", label: "Typical", z: 0, note: "Average chest Pearls: the middle outcome." },
    { key: "unlucky", label: "Unlucky", z: -0.674, note: "Chest Pearls 3 in 4 players beat: plan with this to be fairly safe." },
    { key: "worst", label: "Very unlucky", z: -1.645, note: "Chest Pearls 19 in 20 players beat: plan with this to be safe." },
  ];
  const luck = (k) => LUCK.find((l) => l.key === k) || LUCK[1];
  const lucky = (avg, z) => Math.max(0, avg + z * SPREAD * Math.sqrt(Math.max(0, avg)));

  // ---------- keys → pearls ----------
  function ctx(o) {
    return { z: luck(o.luck).z, tome: !!o.tome, banked: Math.max(0, Math.floor(o.banked) || 0), bankedPearls: Math.max(0, Math.floor(o.bankedPearls) || 0), ms: MILESTONES, drops: DROPS };
  }
  // Free keys before milestones.
  function freeKeys(c) {
    const missions = (c.tome ? DRILL.dayTome : DRILL.day) * DAYS;
    const track = c.tome ? DRILL.trackTome : DRILL.track;
    const thcChests = (c.tome ? DRILL.thcTome : DRILL.thc) * DAYS;
    return { missions, track, thcChests, thc: thcChests * THC_KEYS, banked: c.banked, total: missions + track + thcChests * THC_KEYS + c.banked };
  }
  const msItem = (c, item, pts) => c.ms.reduce((a, m) => a + (m.item === item && pts >= m.points ? m.qty : 0), 0);
  // Keys that can go into chests: free refreshes stretch them for the refresh rules (each of the
  // first 21 rounds skips the 90-key refresh).
  function effective(keys, r) {
    if (!r.refresh) return keys;
    const free = FREE_REFRESH * DAYS;
    const e = keys / (1 - REFRESH / r.net);
    return e / r.net <= free ? e : keys + REFRESH * free;
  }
  // Everything `keys` (all keys you'll have, before milestone chests) turns into with rule `r`.
  function outcome(c, keys, r) {
    let k = keys, e = effective(k, r), pts = e * r.pts;
    const thc = msItem(c, "Treasure Hunt Chest", pts);
    if (thc) { k += thc * THC_KEYS; e = effective(k, r); pts = e * r.pts; }
    const pearls = lucky(e * r.ppk, c.z) + msItem(c, "Pearl", pts) + c.bankedPearls;
    return { keys: k, eff: e, points: pts, pearls, msThc: msItem(c, "Treasure Hunt Chest", pts), chests: e * r.pts };
  }
  // Fewest total keys for `need` pearls (null if none needed).
  function keysFor(c, need, r) {
    if (outcome(c, 0, r).pearls >= need) return 0;
    let lo = 0, hi = 1;
    while (outcome(c, hi, r).pearls < need) { hi *= 2; if (hi > 1e8) return Infinity; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (outcome(c, m, r).pearls >= need) hi = m; else lo = m; }
    return hi;
  }

  // ---------- cheapest packs ----------
  // Any tier can be bought on its own: one of each a day (tier 7: three), for 7 days.
  // Bounded knapsack over the packs still on sale, in steps of 20 keys: the cheapest price for
  // each amount, then the cheapest amount that covers the need.
  const KSTEP = 20;
  const mixPrice = (c) => c.reduce((a, n, i) => a + n * PACKS[i].priceUSD, 0);
  const mixKeys = (c) => c.reduce((a, n, i) => a + n * PACKS[i].keys, 0);
  const boughtArr = (b) => PACKS.map((p) => Math.max(0, Math.floor((b && b[p.key]) || 0)));
  // Bought counts within each pack's limit.
  function ordered(b) {
    const c = boughtArr(b), out = {};
    PACKS.forEach((p, i) => { out[p.key] = Math.min(c[i], p.limit); });
    return out;
  }
  const knapMemo = new Map();
  function knap(have) {
    const key = have.join(",") + "|" + PACKS.map((p) => p.limit).join(",");
    if (knapMemo.has(key)) return knapMemo.get(key);
    const copies = [];
    PACKS.forEach((p, i) => { for (let n = have[i]; n < p.limit; n++) copies.push({ i, w: p.keys / KSTEP, c: Math.round(p.priceUSD * 100) }); });
    const maxU = copies.reduce((a, x) => a + x.w, 0);
    const INF = 1e15;
    const dp = new Float64Array(maxU + 1).fill(INF); dp[0] = 0;
    const take = copies.map(() => new Uint8Array(maxU + 1));
    copies.forEach((x, j) => {
      for (let k = maxU; k >= x.w; k--) { const v = dp[k - x.w] + x.c; if (v < dp[k]) { dp[k] = v; take[j][k] = 1; } }
    });
    // best[k]: the cheapest exact amount at or above k units.
    const best = new Int32Array(maxU + 2).fill(-1);
    for (let k = maxU; k >= 0; k--) {
      const nxt = best[k + 1];
      best[k] = dp[k] < INF && (nxt < 0 || dp[k] <= dp[nxt]) ? k : nxt;
    }
    const mixAt = (k) => {
      const add = new Array(PACKS.length).fill(0);
      for (let j = copies.length - 1; j >= 0 && k > 0; j--) if (take[j][k]) { add[copies[j].i]++; k -= copies[j].w; }
      return add;
    };
    const out = { maxKeys: maxU * KSTEP, cheapest(keys) {
      const k = Math.max(0, Math.ceil(keys / KSTEP));
      if (k > maxU || best[k] < 0) return null;
      return { add: mixAt(best[k]), usd: dp[best[k]] / 100, keys: best[k] * KSTEP };
    }, within(usd) {
      // The most keys a budget buys: the largest amount whose cheapest price fits.
      const cap = Math.round(usd * 100) + 0.5;
      for (let k = maxU; k > 0; k--) if (dp[k] <= cap) return { add: mixAt(k), usd: dp[k] / 100, keys: k * KSTEP };
      return { add: new Array(PACKS.length).fill(0), usd: 0, keys: 0 };
    } };
    knapMemo.set(key, out);
    return out;
  }

  // Cheapest packs on top of `bought` for `need` pearls with rule `r`.
  function plan(o, need, r) {
    const c = ctx(o), free = freeKeys(c).total;
    const have = boughtArr(o.bought), haveKeys = mixKeys(have);
    const total = keysFor(c, need, r);
    const base = { rule: r, need, totalKeys: total };
    if (total <= free + haveKeys) return { ...base, add: new Array(PACKS.length).fill(0), mix: have, addUSD: 0, addKeys: 0, reachable: true };
    if (!isFinite(total)) return { ...base, reachable: false };
    const hit = knap(have).cheapest(total - free - haveKeys);
    if (!hit) return { ...base, reachable: false };
    return { ...base, add: hit.add, mix: have.map((n, i) => n + hit.add[i]), addUSD: hit.usd, addKeys: hit.keys, reachable: true };
  }
  // For each budget (dollars), the most keys the packs still on sale buy.
  function keysWithin(bought, budgets) {
    const k = knap(boughtArr(bought));
    return budgets.map((u) => k.within(u));
  }
  // Best plan over the rules (cheapest, then fewest keys). Optionally fixed to one rule.
  function best(o, need, ruleKey) {
    const plans = RULES.map((r) => plan(o, need, r));
    const ok = plans.filter((p) => p.reachable);
    const pickPlan = ruleKey && ruleKey !== "auto" ? plans.find((p) => p.rule.key === ruleKey) : ok.sort((a, b) => a.addUSD - b.addUSD || a.totalKeys - b.totalKeys)[0];
    return { plan: pickPlan || plans[0], plans };
  }

  // Day-by-day layout of a mix: each tier on the earliest days (tier 7: up to 3 a day).
  // Packs day by day: the ones you have fill the earliest days, the rest go from day d0 (0-based) on.
  function byDay(c, have, d0 = 0) {
    have = have || c;
    const days = [];
    for (let d = 0; d < DAYS; d++) days.push({ n: PACKS.map(() => 0) });
    PACKS.forEach((p, i) => {
      let h = Math.min(have[i] || 0, c[i]), r = c[i] - h;
      for (let d = 0; d < DAYS && h > 0; d++) { const k = Math.min(p.perDay, h); days[d].n[i] += k; h -= k; }
      for (let d = d0; d < DAYS && r > 0; d++) { const k = Math.min(p.perDay - days[d].n[i], r); if (k > 0) { days[d].n[i] += k; r -= k; } }
    });
    days.forEach((d) => {
      d.price = d.n.reduce((a, n, i) => a + n * PACKS[i].priceUSD, 0);
      d.keys = d.n.reduce((a, n, i) => a + n * PACKS[i].keys, 0);
    });
    return days;
  }
  // ---------- items ----------
  // Average items from opening chests with rule `r` using `eff` effective keys (keys back and
  // pearls are counted elsewhere).
  function chestItems(c, eff, r) {
    const m = new Map();
    const rounds = eff / r.net;
    opened(r).forEach((k) => {
      Object.entries(c.drops[k.kind]).forEach(([item, q]) => { if (item !== "keys" && item !== "pearls") m.set(item, (m.get(item) || 0) + q * k.n * rounds); });
    });
    return m;
  }
  function msItems(c, pts) {
    const m = new Map();
    c.ms.forEach((x) => { if (pts >= x.points && x.item !== "Pearl" && x.item !== "Treasure Hunt Chest") m.set(x.item, (m.get(x.item) || 0) + x.qty); });
    return m;
  }
  function thcItems(n) {
    const m = new Map();
    THC_ITEMS.forEach(([it, q]) => m.set(it, q * n));
    return m;
  }

  window.BB = {
    DAYS, SHOP_DAYS, OPEN, REFRESH, FREE_REFRESH, BOARD, DRILL, THC_KEYS, TOME, PACKS, KINDS, RULES, MILESTONES,
    SHOP, DEFAULT_SHOP, SHOP_PRESETS, setShop, plainShop: plain, SHOPS_URL, applyShopCsv, rule, opened, ctx, freeKeys, outcome, keysFor, plan, best, keysWithin, byDay, ordered, mixPrice, mixKeys,
    chestItems, msItems, thcItems, LUCK, luck,
  };
})();
