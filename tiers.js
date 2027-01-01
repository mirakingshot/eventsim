// Event tiers for the home page: each event ranked by what $100 spent on it gets you (the recurring events, plus
// seasonal ones until nav.js marks them `retired: true`). Needs the simulators' logic files (adventurestall.js, alchemy.js, buccaneer.js,
// findersfortune.js, mysticdivination.js, treasureraiders.js, voyage.js, winterwishes.js, newyear.js) loaded first.
//
// One rule for every event: a fresh player with the simulator's default settings spends up to $100
// on the event's packs, picking the mix that adds the most value. Value is everything the packs add
// on top of the free rewards: their own items, plus what the event currency turns into (milestones,
// chapter rewards, Wish Rewards...), at Value Guide prices. In events with a shop, each coin or
// voucher is worth the average value per coin of the shop's top 3 items. The score is value ÷ spend.
(function () {
  "use strict";

  const BUDGET = 100; // default budget; rank() takes another
  const BUDGETS = [20, 50, 100, 200, 500];
  let budget = BUDGET; // the budget rank() is working with
  let mysticCache = { key: null, m: new Map() };
  const TIERS = [
    { tier: "S", min: 3 },
    { tier: "A", min: 2.5 },
    { tier: "B", min: 2 },
    { tier: "C", min: 1.5 },
    { tier: "D", min: 1.3 },
    { tier: "F", min: 0 },
  ];
  const tierOf = (x) => TIERS.find((t) => x >= t.min).tier;
  const sumMaps = (...ms) => {
    const out = new Map();
    ms.forEach((m) => { for (const [k, v] of m) out.set(k, (out.get(k) || 0) + v); });
    return out;
  };
  // Average value per currency of the shop's 3 best-value items.
  const top3 = (rates) => {
    const r = rates.filter((x) => x > 0).sort((a, b) => b - a).slice(0, 3);
    return r.length ? r.reduce((a, x) => a + x, 0) / r.length : 0;
  };

  // Every mix of packs within the budget. packs: [{ key, price, limit }]; ok(add) can reject a mix
  // (paid paths that need the one before them).
  function mixes(packs, ok) {
    const out = [];
    const walk = (i, add, price) => {
      if (i === packs.length) { if (!ok || ok(add)) out.push({ add: { ...add }, price }); return; }
      const p = packs[i];
      for (let n = 0; n <= p.limit && price + n * p.price <= budget + 1e-9; n++) {
        if (n) add[p.key] = n; else delete add[p.key];
        walk(i + 1, add, price + n * p.price);
      }
      delete add[p.key];
    };
    walk(0, {}, 0);
    return out;
  }
  // The mix that adds the most value (ties: the cheaper one).
  function bestMix(packs, ok, valueOf) {
    const all = packs.reduce((a, p) => a + p.price * p.limit, 0);
    let best = null, most = 0;
    for (const m of mixes(packs, ok)) {
      if (!m.price) continue;
      most = Math.max(most, m.price);
      const v = valueOf(m.add);
      if (!best || v > best.value + 1e-9 || (Math.abs(v - best.value) < 1e-9 && m.price < best.price)) best = { ...m, value: v };
    }
    if (best) {
      // `capped`: the event sells less than the budget, so every pack is in the mix.
      best.capped = all < budget - 1e-9 && best.price >= all - 0.01;
      // `stopped`: more packs were affordable but added nothing (e.g. every milestone already reached).
      best.stopped = !best.capped && most - best.price >= Math.min(...packs.map((p) => p.price)) - 1e-9;
    }
    return best;
  }
  const itemsWorth = (items, valueItems, V) => valueItems(items, V).total;

  // ---------- Adventure Stall: coins (packs + milestone coins from points) ----------
  function adventure(values) {
    const AS = window.AS, V = values || AS.VALUES_SNAPSHOT;
    const rate = top3(AS.SHOP.map((s) => { const v = V[s.item]; return v ? (v.unit * s.qty) / s.coins : 0; }));
    const packVal = Object.fromEntries(AS.PACKS.map((p) => [p.key, itemsWorth(AS.packItems({ [p.key]: 1 }), AS.valueItems, V)]));
    const coins = (add) => AS.run({ banked: 0, bought: add }).coins;
    const base = coins({});
    const r = bestMix(AS.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), null,
      (add) => (coins(add) - base) * rate + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0));
    return r && { ...r, names: AS.PACKS, unit: "coin", rate };
  }

  // ---------- Alchemy Junction: brews → orders (typical luck) → vouchers, plus milestones and path items ----------
  function alchemy(values, shopCsv) {
    const AJ = window.AJ, cfg = AJ.DEFAULTS, V = values || AJ.VALUES_SNAPSHOT;
    let shop = AJ.SHOP_SNAPSHOT;
    if (shopCsv) { const s = AJ.parseShop(shopCsv); if (s.length) shop = s; }
    const rate = top3(shop.map((s) => { const v = V[s.item]; return v ? (v.unit * s.qty) / s.tokens : 0; }));
    const p = 0.5; // typical luck, the simulator's default
    const paid = cfg.popup.filter((x) => x.priceUSD > 0);
    const user = (add) => ({ missionsPerDay: cfg.missionMaxPerDay, popup: Object.fromEntries(cfg.popup.map((x) => [x.key, x.priceUSD === 0 || !!add[x.key]])), bought: add });
    const worth = (add) => {
      const u = user(add), total = AJ.brews(cfg, u).total;
      const vouchers = AJ.vouchersFor(AJ.levelsCleared(total, p));
      return vouchers * rate + itemsWorth(sumMaps(AJ.milestoneItems(cfg, AJ.countedBrews(total, p)), AJ.packItems(cfg, u)), AJ.valueItems, V);
    };
    const base = worth({});
    const packs = [...paid.map((x) => ({ key: x.key, price: x.priceUSD, limit: 1 })),
      ...cfg.packs.map((k) => ({ key: k.key, price: k.priceUSD, limit: AJ.packLimit(cfg, k) }))];
    // Paths unlock in order.
    const ok = (add) => paid.every((x, i) => !add[x.key] || paid.slice(0, i).every((y) => add[y.key]));
    const r = bestMix(packs, ok, (add) => worth(add) - base);
    return r && { ...r, names: [...paid, ...cfg.packs], unit: "voucher", rate };
  }

  // ---------- Finder's Fortune: Royal Cans valued by the Royal Can plan (this event + next), plus pack items ----------
  function finders(values) {
    const FF = window.FF, V = values || FF.VALUES_SNAPSHOT;
    const chVal = FF.CHAPTERS.map((_, i) => itemsWorth(FF.rewardItems([i]), FF.valueItems, V));
    const fresh = { ci: 0, s: 0 }, freeCleared = FF.progress(FF.COSTS, 0, 0, FF.FRESH_BONES).cleared;
    const gain = (list) => list.filter((i) => !freeCleared.includes(i)).reduce((a, i) => a + chVal[i], 0);
    const canWorth = (cans) => {
      const now = FF.canPlan(FF.COSTS, fresh, FF.FRESH_BONES, cans, 0);
      const next = FF.canPlan(FF.COSTS, fresh, FF.FRESH_BONES, now.kept, 0);
      return gain(now.cleared) + gain(next.cleared);
    };
    const packVal = Object.fromEntries(FF.PACKS.map((p) => [p.key, itemsWorth(FF.packItems([{ key: p.key, n: 1 }]), FF.valueItems, V)]));
    const ok = (add) => FF.inOrder(add); // paths and power packs unlock in order
    const r = bestMix(FF.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), ok, (add) => {
      const cans = Object.entries(add).reduce((a, [k, n]) => a + n * FF.PACKS.find((p) => p.key === k).cans, 0);
      return canWorth(cans) + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0);
    });
    return r && { ...r, names: FF.PACKS };
  }

  // ---------- Mystic Divination: tokens played until the Wish (simulated), plus pack items ----------
  function mystic(values) {
    const MD = window.MD, V = values || MD.VALUES_SNAPSHOT;
    const set = MD.SETS.find((s) => s.group === MD.DEFAULT_GROUP), wish = set.wishes[0];
    const stats = MD.poolStats(set, V), wv = MD.unitValue(wish[0], V) * wish[1];
    const win = MD.strategies(stats, wv).find((x) => x.key === "win");
    const free = MD.EVENT_DAYS * MD.FREE_PER_DAY;
    // Played-out events depend only on the tokens. To keep big budgets quick, events are played at
    // every 25 tokens (1,000 each) and the totals in between are read off the line between them;
    // results are kept for the next budget.
    const STEP = 25, key = values || "saved";
    if (mysticCache.key !== key) mysticCache = { key, m: new Map() };
    const at = (T) => {
      if (!mysticCache.m.has(T)) mysticCache.m.set(T, itemsWorth(MD.eventItems(set, stats, wish, MD.simulate(set, stats, win.decide, T, 1000, 20261207)), MD.valueItems, V));
      return mysticCache.m.get(T);
    };
    const play = (tokens) => {
      if (tokens === free || tokens % STEP === 0) return at(tokens);
      const lo = Math.floor(tokens / STEP) * STEP, f = (tokens - lo) / STEP;
      return at(lo) * (1 - f) + at(lo + STEP) * f;
    };
    const packVal = Object.fromEntries(MD.PACKS.map((p) => [p.key, itemsWorth(MD.packItems({ [p.key]: 1 }), MD.valueItems, V)]));
    const base = play(free);
    const r = bestMix(MD.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), null, (add) => {
      const tokens = free + Object.entries(add).reduce((a, [k, n]) => a + n * MD.PACKS.find((p) => p.key === k).tokens, 0);
      return play(tokens) - base + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0);
    });
    return r && { ...r, names: MD.PACKS };
  }

  // ---------- Treasure Raiders: Pickaxes (with the daily and floor missions) → floors cleared (average luck, the first Ultimate Treasure), plus pack items ----------
  function raiders(values) {
    const TR = window.TR, V = values || TR.VALUES_SNAPSHOT;
    const prog = TR.progress(1, 0), treasure = TR.TREASURES[0], free = TR.EVENT_DAYS * TR.FREE_PER_DAY; // daily missions, no purchases
    const cache = new Map();
    const at = (T) => {
      if (!cache.has(T)) cache.set(T, itemsWorth(TR.eventItems(prog, TR.play(prog, T, treasure, "avg"), treasure), TR.valueItems, V));
      return cache.get(T);
    };
    const packVal = Object.fromEntries(TR.PACKS.map((p) => [p.key, itemsWorth(TR.packItems({ [p.key]: 1 }), TR.valueItems, V)]));
    const base = at(free);
    const r = bestMix(TR.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), null, (add) => {
      // Each pack bought on its own day also completes the "any purchase" mission (10 Pickaxes).
      const packs = Object.values(add).reduce((a, n) => a + n, 0);
      const T = free + TR.PURCHASE_MISSION * Math.min(TR.EVENT_DAYS, packs) + Object.entries(add).reduce((a, [k, n]) => a + n * TR.PACKS.find((p) => p.key === k).pickaxes, 0);
      return at(T) - base + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0);
    });
    return r && { ...r, names: TR.PACKS };
  }

  // ---------- Voyage (each one): Compasses → voyages → chests (best merge) and milestones, plus pack items ----------
  function voyage(values, evKey) {
    const WV = window.WV, cfg = WV.DEFAULTS, V = values || WV.VALUES_SNAPSHOT;
    const ev = WV.EVENTS.find((e) => e.key === evKey), set = WV.setForDay(ev, 250); // #1584's server age, as on the Voyage page
    const cache = new Map();
    const worth = (add) => {
      const st = { teams: 1, banked: 0, bought: add };
      const have = WV.voyages(cfg, 1, WV.compasses(cfg, st).total).voyages;
      if (!cache.has(have)) {
        const ch = WV.chestSplit(cfg, have), ms = WV.milestoneItems(set, have, null, true);
        cache.set(have, Math.max(...WV.WAYS.map((w) => itemsWorth(sumMaps(WV.chestItems(set, WV.afterMerge(cfg, ch, WV.mergesFor(cfg, w, ch)), true), ms), WV.valueItems, V))));
      }
      return cache.get(have) + itemsWorth(WV.packItems(cfg, st), WV.valueItems, V);
    };
    const base = worth({});
    const r = bestMix(cfg.packs.map((k) => ({ key: k.key, price: k.priceUSD, limit: k.limit })), null, (add) => worth(add) - base);
    return r && { ...r, names: cfg.packs };
  }

  // ---------- Buccaneer Bounty: keys → chests (best way to open, typical luck) → Pearls, chest drops, milestones ----------
  // Corsair Key Packs only give keys, so a mix's value is what its keys turn into. Value only grows
  // with keys, so the best mix is the most keys the budget buys (a knapsack over price), with and
  // without the Harbor Tome.
  function buccaneer(values, shopCsv) {
    const BB = window.BB, AS = window.AS, V = values || AS.VALUES_SNAPSHOT;
    if (shopCsv) BB.applyShopCsv(shopCsv);
    const widget = Object.keys(V).find((k) => /custom hero widget/i.test(k));
    const priced = (m) => { const out = new Map(); for (const [k, v] of m) { const n = !V[k] && /custom hero widget/i.test(k) && widget ? widget : k; out.set(n, (out.get(n) || 0) + v); } return out; };
    const worthOf = (m) => itemsWorth(priced(m), AS.valueItems, V);
    const rate = top3(BB.DEFAULT_SHOP.filter((s) => !s.filler).map((s) => { const v = V[s.item] || (/custom hero widget/i.test(s.item) && widget ? V[widget] : null); return v ? (v.unit * s.qty) / s.price : 0; }));
    const value = (packKeys, tome) => {
      const c = BB.ctx({ tome, banked: 0, bankedPearls: 0, luck: "typical" });
      const free = BB.freeKeys(c);
      return Math.max(...BB.RULES.map((r) => {
        const o = BB.outcome(c, free.total + packKeys, r);
        const items = sumMaps(BB.chestItems(c, o.eff, r), BB.msItems(c, o.points), BB.thcItems(free.thcChests + o.msThc), new Map(tome ? BB.TOME.items : []));
        return o.pearls * rate + worthOf(items);
      }));
    };
    const base = value(0, false);
    // Most keys for each spend in cents: bounded knapsack, one pack at a time.
    const B = Math.round(budget * 100);
    const most = (cap) => {
      let dp = new Float64Array(cap + 1).fill(-1); dp[0] = 0;
      const pick = [];
      BB.PACKS.forEach((p) => {
        const c = Math.round(p.priceUSD * 100), nd = new Float64Array(cap + 1).fill(-1), ch = new Uint8Array(cap + 1);
        for (let x = 0; x <= cap; x++) {
          for (let n = 0; n <= p.limit && n * c <= x; n++) {
            const prev = dp[x - n * c];
            if (prev < 0) continue;
            const k = prev + n * p.keys;
            if (k > nd[x]) { nd[x] = k; ch[x] = n; }
          }
        }
        dp = nd; pick.push(ch);
      });
      let bx = 0;
      for (let x = 0; x <= cap; x++) if (dp[x] > dp[bx]) bx = x;
      const add = {};
      for (let i = BB.PACKS.length - 1, x = bx; i >= 0; i--) { const n = pick[i][x]; if (n) add[BB.PACKS[i].key] = n; x -= n * Math.round(BB.PACKS[i].priceUSD * 100); }
      return { keys: dp[bx], price: bx / 100, add };
    };
    let best = null;
    [false, true].forEach((tome) => {
      const cap = B - (tome ? Math.round(BB.TOME.priceUSD * 100) : 0);
      if (cap < 0) return;
      const m = most(cap);
      const price = m.price + (tome ? BB.TOME.priceUSD : 0);
      if (!price) return;
      const v = value(m.keys, tome) - base;
      if (!best || v > best.value + 1e-9) best = { add: tome ? { ...m.add, tome: 1 } : m.add, price, value: v };
    });
    if (!best) return null;
    return { ...best, capped: false, stopped: false, names: [{ key: "tome", name: "Harbor Tome" }, ...BB.PACKS.map((p) => ({ key: p.key, name: "Key Pack " + p.tier }))] };
  }

  // ---------- Winter Wishes (seasonal): Wish Boxes (typical luck, every board cleared) → Winter Credits and board items, plus pack items ----------
  // Too many pack mixes to try them all (Winter Carol Pack 7 alone is 0–21), so candidate mixes come from a
  // knapsack over price that scores each pack as (Wish Boxes × a guessed worth per box) + its own items, for a
  // range of guesses; each candidate is then valued with the simulator, and the best one counts.
  function wishes(values) {
    const WW = window.WW, AS = window.AS, V = values || AS.VALUES_SNAPSHOT;
    const rate = top3(WW.SHOP.filter((s) => !s.cosmetic).map((s) => { const v = V[s.item]; return v ? (v.unit * s.qty) / s.tokens : 0; }));
    const startBoxes = WW.boxes({ bought: {} }).total;
    const gain = (p) => p.wb + (p.doublesDaily ? WW.DAILY_WB * WW.EVENT_DAYS : 0);
    const packVal = Object.fromEntries(WW.PACKS.map((p) => [p.key, itemsWorth(WW.packItems({ bought: { [p.key]: 1 } }), AS.valueItems, V)]));
    const worthAt = (n) => { const o = WW.outcome(n, "typical"); return o.credits * rate + itemsWorth(o.items, AS.valueItems, V); };
    const base = worthAt(startBoxes);
    const value = (add) => {
      const n = startBoxes + Object.entries(add).reduce((a, [k, c]) => a + c * gain(WW.PACKS.find((p) => p.key === k)), 0);
      return worthAt(n) - base + Object.entries(add).reduce((a, [k, c]) => a + c * packVal[k], 0);
    };
    const B = Math.round(budget * 100);
    const knap = (perBox) => {
      let dp = new Float64Array(B + 1).fill(-1); dp[0] = 0;
      const picks = [];
      WW.PACKS.forEach((p) => {
        const c = Math.round(p.priceUSD * 100), w = gain(p) * perBox + packVal[p.key], lim = WW.limitOf(p);
        const nd = new Float64Array(B + 1).fill(-1), ch = new Uint8Array(B + 1);
        for (let x = 0; x <= B; x++) for (let n = 0; n <= lim && n * c <= x; n++) {
          const prev = dp[x - n * c];
          if (prev >= 0 && prev + n * w > nd[x]) { nd[x] = prev + n * w; ch[x] = n; }
        }
        dp = nd; picks.push(ch);
      });
      let bx = 0;
      for (let x = 0; x <= B; x++) if (dp[x] > dp[bx]) bx = x;
      const add = {};
      for (let i = WW.PACKS.length - 1, x = bx; i >= 0; i--) { const n = picks[i][x]; if (n) add[WW.PACKS[i].key] = n; x -= n * Math.round(WW.PACKS[i].priceUSD * 100); }
      return { add, price: bx / 100 };
    };
    const cands = [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 1].map(knap).filter((m) => m.price);
    const boxesOf = (add) => startBoxes + Object.entries(add).reduce((a, [k, c]) => a + c * gain(WW.PACKS.find((p) => p.key === k)), 0);
    WW.outcome(Math.max(startBoxes, ...cands.map((m) => boxesOf(m.add))), "typical"); // simulate far enough once
    let best = null;
    for (const m of cands) {
      const v = value(m.add);
      if (!best || v > best.value + 1e-9 || (Math.abs(v - best.value) < 1e-9 && m.price < best.price)) best = { ...m, value: v };
    }
    if (!best) return null;
    const all = WW.PACKS.reduce((a, p) => a + p.priceUSD * WW.limitOf(p), 0);
    return { ...best, capped: all < budget - 1e-9, stopped: false, names: WW.PACKS, unit: "credit", rate };
  }

  // ---------- New Year Event (seasonal): Wow Vouchers (typical luck) → Wow Coins, Wow Chests and milestones, plus the packs' Gems ----------
  // Gems per dollar are about the same in every voucher pack, so the best mix of those is the one with the most vouchers.
  // It's tried with and without each New Voyage pass, which also carry items. Bounty Gift prizes aren't known: nothing.
  function newYear(values, shopCsv) {
    const NY = window.NY, AS = window.AS, V = values || AS.VALUES_SNAPSHOT, live = shopCsv ? NY.parseShop(shopCsv) : [];
    const rate = top3((live.length ? live : NY.SHOP_SNAPSHOT).filter((s) => !s.cosmetic).map((s) => { const v = V[s.item]; return v ? (v.unit * s.qty) / s.tokens : 0; }));
    const worth = (u) => { const r = NY.run(u, "typical"); return r.coins * rate + itemsWorth(sumMaps(r.items, NY.packItems(u)), AS.valueItems, V); };
    const base = worth({});
    let best = null;
    for (const m of NY.mixesWithin({}, budget)) {
      if (!m.price) continue;
      const value = worth(NY.withPlan({}, m)) - base;
      if (!best || value > best.value + 1e-9) best = { ...m, value };
    }
    if (!best) return null;
    const all = NY.PACKS.reduce((a, p) => a + p.priceUSD * NY.limitOf({}, p), 0);
    return { add: Object.fromEntries(best.add.map((p) => [p.key, p.n])), price: best.price, value: best.value, capped: all < budget - 1e-9, stopped: false, names: [...NY.PACKS.filter((p) => p.once), ...NY.PACKS.filter((p) => !p.once)], unit: "coin", rate };
  }

  const shortName = (n) => n.replace(/ Wow Voucher Pack/, "").replace(/ (Fortune Token|Adventure Coin|Sails Aloft|Searcher) Pack$/, "").replace(/ Pack$/, "");
  const mixText = (r) => r.names.filter((p) => r.add[p.key]).map((p) => `${r.add[p.key] > 1 ? r.add[p.key] + "× " : ""}${shortName(p.name || p.key)}`).join(" + ");

  // Seasonal events that are over (nav.js) leave the ranking, and with it the "#3 of 9" counts on event pages.
  const retired = (href) => !!window.KSNav && window.KSNav.pages.some((p) => p.retired && p.href === href.split("?")[0]);

  // Every event still in play, with its simulator link, for a budget (default $100). Returns them best first.
  function rank(values, shopCsv, spend) {
    budget = spend || BUDGET;
    const list = [
      { label: "Finder's Fortune", href: "findersfortune.html", run: () => finders(values) },
      { label: "Mystic Divination", href: "mysticdivination.html", run: () => mystic(values) },
      { label: "Treasure Raiders", href: "treasureraiders.html", run: () => raiders(values) },
      { label: "Adventure Stall", href: "adventurestall.html", run: () => adventure(values) },
      { label: "Buccaneer Bounty", href: "buccaneer.html", run: () => buccaneer(values, shopCsv) },
      { label: "Alchemy Junction", href: "alchemy.html", run: () => alchemy(values, shopCsv) },
      { label: "Voyage of Light", href: "voyage.html?event=light", run: () => voyage(values, "light") },
      { label: "Windward Voyage", href: "voyage.html?event=windward", run: () => voyage(values, "windward") },
      { label: "Wavebound Voyage", href: "voyage.html?event=wavebound", run: () => voyage(values, "wavebound") },
      { label: "Winter Wishes", href: "christmas.html", run: () => wishes(values) },
      { label: "New Year Event", href: "newyear.html", run: () => newYear(values, shopCsv) },
    ];
    return list.filter((e) => !retired(e.href)).map((e) => {
      let r = null;
      try { r = e.run(); } catch (err) { /* leave it out if its logic isn't loaded */ }
      if (!r || !r.price) return null;
      const ratio = r.value / r.price;
      return { label: e.label, href: e.href, spent: r.price, value: r.value, ratio, tier: tierOf(ratio), mix: mixText(r), capped: !!r.capped, stopped: !!r.stopped };
    }).filter(Boolean).sort((a, b) => b.ratio - a.ratio);
  }

  // What the live ranking uses, the same on every page: Value Guide masterlist prices (itemvalues.js), the shops tab
  // (Alchemy's and Buccaneer's shops) and the popups tab (Finder's packs, applied to FF.PACKS). Loaded once per page.
  // Resolves to { values, shopCsv, packs }; values is null if the prices couldn't be loaded.
  let livePromise = null, liveData = null;
  function live() {
    return livePromise ||= (async () => {
      const text = (u) => (u ? fetch(u).then((r) => (r.ok ? r.text() : null)).catch(() => null) : null);
      const [values, shopCsv, popups] = await Promise.all([
        window.ItemValues && window.AS ? window.ItemValues.load(window.AS.VALUES_URL, window.AS.parseValues).catch(() => null) : null,
        text(window.AJ && window.AJ.SHOPS_URL), text(window.FF && window.FF.POPUPS_URL),
      ]);
      let packs = 0;
      try { packs = popups ? window.FF.applyPacks(popups) : 0; } catch (e) { /* Finder's logic not loaded */ }
      return (liveData = { values: values && Object.keys(values).length ? values : null, shopCsv, packs });
    })();
  }

  // Where each retired event finished, for the chip on its page. Saved by hand from its last live ranking at the
  // default budget, so it no longer moves with prices or other events. Without an entry, the chip stays hidden.
  const SNAPSHOTS = {
    "christmas.html": { tier: "S", rank: 1, of: 10, ratio: 3.11, when: "Dec 2026" },
  };

  // An event page's tier chip (el) for the event at href. Drawn at once from saved prices, then again from live ones
  // after the page's own data has loaded (pass that load's promise as after), so it matches the home page's list.
  function chip(el, href, after) {
    if (retired(href)) {
      const s = SNAPSHOTS[href.split("?")[0]];
      el.hidden = !s;
      if (!s) return;
      el.dataset.t = s.tier;
      el.innerHTML = `<b>${s.tier}</b>Tier ${s.tier} · #${s.rank} of ${s.of} events for $${BUDGET} · ${s.when} snapshot`;
      el.title = `Where this event finished in ${s.when}: $${BUDGET} of packs got ${s.ratio.toFixed(1)}× its price in value. Tap for the current tier list.`;
      return;
    }
    const draw = (d) => {
      try {
        const all = rank(d && d.values, d && d.shopCsv, BUDGET), i = all.findIndex((e) => e.href === href);
        if (i < 0) { el.hidden = true; return; }
        const t = all[i], usd = t.spent.toLocaleString(undefined, { maximumFractionDigits: 0 });
        el.dataset.t = t.tier; el.hidden = false;
        el.innerHTML = `<b>${t.tier}</b>Tier ${t.tier} · #${i + 1} of ${all.length} events for $${BUDGET}`;
        el.title = t.mix ? `$${usd} on ${t.mix} gets ${t.ratio.toFixed(1)}× its price in value. Tap for the full tier list.` : "Tap for the full tier list.";
      } catch (e) { /* an event's logic isn't loaded */ }
    };
    const useLive = (d) => (d.values || d.packs ? d : null);
    el.dataset.href = href; // a page that switches events (Voyage) redraws the chip; only the latest one is updated
    if (liveData) return draw(useLive(liveData));
    draw(null);
    Promise.resolve(after).catch(() => {}).then(live).then((d) => { if (useLive(d) && el.dataset.href === href) draw(d); });
  }

  window.KSTiers = { BUDGET, BUDGETS, TIERS, rank, live, chip };
})();
