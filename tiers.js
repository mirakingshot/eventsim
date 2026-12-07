// Event tiers for the home page: each recurring event ranked by what $100 spent on it gets you.
// Needs the simulators' logic files (adventurestall.js, alchemy.js, findersfortune.js,
// mysticdivination.js, voyage.js) loaded first.
//
// One rule for every event: a fresh player with the simulator's default settings spends up to $100
// on the event's packs, picking the mix that adds the most value. Value is everything the packs add
// on top of the free rewards: their own items, plus what the event currency turns into (milestones,
// chapter rewards, Wish Rewards...), at Value Guide prices. In events with a shop, each coin or
// voucher is worth the average value per coin of the shop's top 3 items. The score is value ÷ spend.
(function () {
  "use strict";

  const BUDGET = 100;
  const TIERS = [
    { tier: "S", min: 3 },
    { tier: "A", min: 2.5 },
    { tier: "B", min: 2 },
    { tier: "C", min: 1.5 },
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
      for (let n = 0; n <= p.limit && price + n * p.price <= BUDGET + 1e-9; n++) {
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
    let best = null;
    for (const m of mixes(packs, ok)) {
      if (!m.price) continue;
      const v = valueOf(m.add);
      if (!best || v > best.value + 1e-9 || (Math.abs(v - best.value) < 1e-9 && m.price < best.price)) best = { ...m, value: v };
    }
    return best;
  }
  const itemsWorth = (items, valueItems, V) => valueItems(items, V).total;

  // ---------- Adventure Stall: coins (packs + milestone coins from points) ----------
  function adventure(csv) {
    const AS = window.AS, V = csv ? AS.parseValues(csv) : AS.VALUES_SNAPSHOT;
    const rate = top3(AS.SHOP.map((s) => { const v = V[s.item]; return v ? (v.unit * s.qty) / s.coins : 0; }));
    const packVal = Object.fromEntries(AS.PACKS.map((p) => [p.key, itemsWorth(AS.packItems({ [p.key]: 1 }), AS.valueItems, V)]));
    const coins = (add) => AS.run({ banked: 0, bought: add }).coins;
    const base = coins({});
    const r = bestMix(AS.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), null,
      (add) => (coins(add) - base) * rate + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0));
    return r && { ...r, names: AS.PACKS, unit: "coin", rate };
  }

  // ---------- Alchemy Junction: brews → orders (typical luck) → vouchers, plus milestones and path items ----------
  function alchemy(csv, shopCsv) {
    const AJ = window.AJ, cfg = AJ.DEFAULTS, V = csv ? AJ.parseValues(csv) : AJ.VALUES_SNAPSHOT;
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
  function finders(csv) {
    const FF = window.FF, V = csv ? FF.parseValues(csv) : FF.VALUES_SNAPSHOT;
    const chVal = FF.CHAPTERS.map((_, i) => itemsWorth(FF.rewardItems([i]), FF.valueItems, V));
    const fresh = { ci: 0, s: 0 }, freeCleared = FF.progress(FF.COSTS, 0, 0, FF.FRESH_BONES).cleared;
    const gain = (list) => list.filter((i) => !freeCleared.includes(i)).reduce((a, i) => a + chVal[i], 0);
    const canWorth = (cans) => {
      const now = FF.canPlan(FF.COSTS, fresh, FF.FRESH_BONES, cans, 0);
      const next = FF.canPlan(FF.COSTS, fresh, FF.FRESH_BONES, now.kept, 0);
      return gain(now.cleared) + gain(next.cleared);
    };
    const packVal = Object.fromEntries(FF.PACKS.map((p) => [p.key, itemsWorth(FF.packItems([{ key: p.key, n: 1 }]), FF.valueItems, V)]));
    const passes = FF.PACKS.filter((p) => p.pass);
    const ok = (add) => passes.every((x, i) => !add[x.key] || passes.slice(0, i).every((y) => add[y.key]));
    const r = bestMix(FF.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), ok, (add) => {
      const cans = Object.entries(add).reduce((a, [k, n]) => a + n * FF.PACKS.find((p) => p.key === k).cans, 0);
      return canWorth(cans) + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0);
    });
    return r && { ...r, names: FF.PACKS };
  }

  // ---------- Mystic Divination: tokens played until the Wish (simulated), plus pack items ----------
  function mystic(csv) {
    const MD = window.MD, V = csv ? MD.parseValues(csv) : MD.VALUES_SNAPSHOT;
    const set = MD.SETS.find((s) => s.group === MD.DEFAULT_GROUP), wish = set.wishes[0];
    const stats = MD.poolStats(set, V), wv = MD.unitValue(wish[0], V) * wish[1];
    const win = MD.strategies(stats, wv).find((x) => x.key === "win");
    const free = MD.EVENT_DAYS * MD.FREE_PER_DAY;
    const cache = new Map(); // played-out events depend only on the tokens
    const play = (tokens) => {
      if (!cache.has(tokens)) cache.set(tokens, itemsWorth(MD.eventItems(set, stats, wish, MD.simulate(set, stats, win.decide, tokens, 3000, 20261207)), MD.valueItems, V));
      return cache.get(tokens);
    };
    const packVal = Object.fromEntries(MD.PACKS.map((p) => [p.key, itemsWorth(MD.packItems({ [p.key]: 1 }), MD.valueItems, V)]));
    const base = play(free);
    const r = bestMix(MD.PACKS.map((p) => ({ key: p.key, price: p.priceUSD, limit: p.limit })), null, (add) => {
      const tokens = free + Object.entries(add).reduce((a, [k, n]) => a + n * MD.PACKS.find((p) => p.key === k).tokens, 0);
      return play(tokens) - base + Object.entries(add).reduce((a, [k, n]) => a + n * packVal[k], 0);
    });
    return r && { ...r, names: MD.PACKS };
  }

  // ---------- Voyage (each one): Compasses → voyages → chests (best merge) and milestones, plus pack items ----------
  function voyage(csv, evKey) {
    const WV = window.WV, cfg = WV.DEFAULTS, V = csv ? WV.parseValues(csv) : WV.VALUES_SNAPSHOT;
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

  const shortName = (n) => n.replace(/ (Fortune Token|Adventure Coin|Sails Aloft) Pack$/, "").replace(/ Pack$/, "");
  const mixText = (r) => r.names.filter((p) => r.add[p.key]).map((p) => `${r.add[p.key] > 1 ? r.add[p.key] + "× " : ""}${shortName(p.name || p.key)}`).join(" + ");

  // Every recurring event, with its simulator link. Returns them best first.
  function rank(csv, shopCsv) {
    const list = [
      { label: "Finder's Fortune", href: "findersfortune.html", run: () => finders(csv) },
      { label: "Mystic Divination", href: "mysticdivination.html", run: () => mystic(csv) },
      { label: "Adventure Stall", href: "adventurestall.html", run: () => adventure(csv) },
      { label: "Alchemy Junction", href: "alchemy.html", run: () => alchemy(csv, shopCsv) },
      { label: "Voyage of Light", href: "voyage.html?event=light", run: () => voyage(csv, "light") },
      { label: "Windward Voyage", href: "voyage.html?event=windward", run: () => voyage(csv, "windward") },
      { label: "Wavebound Voyage", href: "voyage.html?event=wavebound", run: () => voyage(csv, "wavebound") },
    ];
    return list.map((e) => {
      let r = null;
      try { r = e.run(); } catch (err) { /* leave it out if its logic isn't loaded */ }
      if (!r || !r.price) return null;
      const ratio = r.value / r.price;
      return { label: e.label, href: e.href, spent: r.price, value: r.value, ratio, tier: tierOf(ratio), mix: mixText(r), capped: r.price < BUDGET - 5 };
    }).filter(Boolean).sort((a, b) => b.ratio - a.ratio);
  }

  window.KSTiers = { BUDGET, TIERS, rank };
})();
