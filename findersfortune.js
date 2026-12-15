// Finder's Fortune: data and math. The page (findersfortune.html) draws everything.
// Chapters are cleared stage by stage with Buttery Bones; a chapter's rewards are only
// claimed once every stage in it is cleared. Royal Cans (10 bones each) carry over
// between events, Buttery Bones don't.
(function () {
  "use strict";

  const BONES_PER_CAN = 10;
  const START_BONES = 60;   // given at the start of the event
  const DAILY_BONES = 60;   // login mission, once a day
  const GUIDE_FREE_BONES = 60; // free path of the Finder's Guide, assumed fully collected
  const POPUP_BONES = 10;      // free popup pack before Finder Power Pack 2

  // Reward names match the Value Guide masterlist where we know them.
  // `guess: true` marks names that haven't been confirmed from the game yet.
  const SPEED = "5m General Speed";
  const ITEMS = {
    paw: { name: "Finder XP" }, // levels you up for the Finder passes; not on the masterlist
    tg: { name: "Truegold" },
    shard: { name: "Mythic General Hero Shard" },
    hammer: { name: "Forgehammer" },
    speed: { name: SPEED },
    island: { name: "Island Decoration", guess: true },
    chest: { name: "Governor Gear Mats Chest" },
  };
  const R = (k, q) => [ITEMS[k].name, q];

  // Stages cost 10 Buttery Bones in chapters 1-7 and 15 from chapter 8.
  const CHAPTERS = [
    { n: 1, stages: 5, rewards: [R("paw", 500), R("tg", 6), R("shard", 2), R("hammer", 9), R("speed", 30)] },
    { n: 2, stages: 6, rewards: [R("paw", 600), R("tg", 9), R("shard", 2), R("hammer", 10), R("speed", 40)] },
    { n: 3, stages: 8, rewards: [R("paw", 800), R("tg", 18), R("shard", 3), R("hammer", 12), R("speed", 60)] },
    { n: 4, stages: 8, rewards: [R("paw", 800), R("tg", 21), R("shard", 3), R("hammer", 15), R("speed", 80)] },
    { n: 5, stages: 10, rewards: [R("paw", 1000), R("island", 1), R("tg", 50), R("shard", 3), R("hammer", 24)] },
    { n: 6, stages: 12, rewards: [R("paw", 1200), R("island", 1), R("tg", 75), R("chest", 30), R("shard", 3)] },
    { n: 7, stages: 12, rewards: [R("paw", 1200), R("island", 1), R("tg", 75), R("chest", 30), R("shard", 3)] },
    { n: 8, stages: 12, rewards: [R("paw", 1800), R("island", 1), R("tg", 90), R("chest", 40), R("shard", 5)] },
    { n: 9, stages: 12, rewards: [R("paw", 1800), R("island", 1), R("tg", 90), R("chest", 40), R("shard", 5)] },
    { n: 10, stages: 12, rewards: [R("paw", 2400), R("island", 1), R("tg", 90), R("chest", 40), R("shard", 5)] },
  ];
  const COSTS = CHAPTERS.map((c, i) => (i >= 7 ? 15 : 10)); // bones per stage: 10 in chapters 1-7, 15 from chapter 8

  // Packs that give Royal Cans. More to come.
  // `pass: true` packs pay out by Finder level; `cans` and `items` are the totals for all levels
  // ("All Level Rewards"), assuming you collect them all during the event.
  const PACKS = [
    {
      key: "guide", name: "Treasure Guide", priceUSD: 4.99, cans: 6, limit: 1, pass: true,
      note: "Finder's Guide paid path · +10% Finder XP",
      items: [
        ["Gems", 2000], ["Truegold", 90], ["Lucky Hero Gear Chest", 8], ["Focusbell", 200],
        ["Emote", 1], ["Mythic General Hero Shard", 7], ["Mythic Expedition Skill Manual", 2], ["1hr General Speed", 6],
      ],
    },
    {
      key: "trove", name: "Trove Map", priceUSD: 9.99, cans: 12, limit: 1, pass: true,
      note: "Finder's Guide paid path · +20% Finder XP",
      items: [
        ["Gems", 5000], ["Truegold", 135], ["Lucky Hero Gear Chest", 20], ["Focusbell", 400],
        ["Forgehammer", 30], ["Mythic Conquest Skill Manual", 8], ["Mythic Expedition Skill Manual", 4], ["3hr General Speed", 3], ["10K EXP Potion", 1],
      ],
    },
    {
      key: "power2", name: "Finder Power Pack 2", priceUSD: 4.99, cans: 5, limit: 1,
      items: [
        ["Focusbell", 100], ["Gems", 2500], ["Mythic General Hero Shard", 5], ["Truegold", 50],
        ["1hr General Speed", 25], ["Yellow Badge", 25], ["Purple Chest", 2000], ["Wooden Crate", 1],
      ],
    },
    {
      key: "power3", name: "Finder Power Pack 3", priceUSD: 9.99, cans: 8, limit: 1,
      items: [
        ["Focusbell", 200], ["Gems", 5000], ["Mythic General Hero Shard", 10], ["Truegold", 100],
        ["1hr General Speed", 50],
      ],
    },
    {
      key: "power4", name: "Finder Power Pack 4", priceUSD: 19.99, cans: 12, limit: 1,
      items: [
        ["Focusbell", 400], ["Gems", 10000], ["Mythic General Hero Shard", 20], ["Truegold", 200],
        ["1hr General Speed", 100],
      ],
    },
    {
      key: "power5", name: "Finder Power Pack 5", priceUSD: 49.99, cans: 24, limit: 2,
      items: [
        ["Focusbell", 1000], ["Gems", 25000], ["Mythic General Hero Shard", 40], ["Truegold", 400],
        ["1hr General Speed", 200],
      ],
    },
  ];

  // ---------- progress ----------
  // Spend `bones` stage by stage from (chapter index ci, stages already cleared s).
  // Returns where you end up and which chapters you finish on the way.
  function progress(costs, ci, s, bones) {
    const cleared = [];
    let spent = 0, spentClear = 0;
    while (ci < CHAPTERS.length) {
      const c = costs[ci];
      if (!(c > 0) || bones - spent < c) break;
      spent += c; s++;
      if (s >= CHAPTERS[ci].stages) { cleared.push(ci); ci++; s = 0; spentClear = spent; }
    }
    const done = ci >= CHAPTERS.length;
    const toNext = done ? 0 : (CHAPTERS[ci].stages - s) * costs[ci] - (bones - spent);
    return { ci, s, spent, spentClear, left: bones - spent, cleared, done, toNext };
  }

  // Bones you have this event: loose Buttery Bones (gone when the event ends) and Royal Cans.
  function budget(u, extraCans) {
    // Finder's Guide free path and the free popup are added unless already collected (then
    // they're in "on hand" or spent). Same for Royal Cans from packs bought this event.
    const loose = u.bones + u.loginDays * DAILY_BONES + (u.guideSpent ? 0 : GUIDE_FREE_BONES) + (u.popupSpent ? 0 : POPUP_BONES);
    const cans = u.cans + (u.packCans || 0) + (extraCans || 0);
    return { loose, cans, total: loose + cans * BONES_PER_CAN };
  }
  // Spend smart: loose bones first, and open a Royal Can only when it helps finish a chapter.
  // Stage progress resets each event, so cans spent on a chapter you don't finish are lost.
  // `full` is how far everything would go (for "how short am I"); `end` is where you really stop.
  function play(costs, ci, s, b, opened) {
    const full = progress(costs, ci, s, b.total);
    const need = Math.max(0, Math.ceil((full.spentClear - b.loose) / BONES_PER_CAN));
    const open = opened == null ? Math.min(b.cans, need) : Math.min(b.cans, opened);
    const end = progress(costs, ci, s, b.loose + open * BONES_PER_CAN);
    return { full, end, opened: open, kept: b.cans - open };
  }

  // A fresh run of the event: everyone starts at chapter 1 with the free bones.
  const FRESH_BONES = START_BONES + 3 * DAILY_BONES + GUIDE_FREE_BONES + POPUP_BONES;

  // What finishing each chapter costs in Royal Cans, from a starting point with `loose` bones.
  function canLadder(costs, ci, s, loose) {
    const out = [];
    let cum = 0, prevCans = 0;
    for (let i = ci; i < CHAPTERS.length; i++) {
      cum += (CHAPTERS[i].stages - (i === ci ? s : 0)) * costs[i];
      const cans = Math.max(0, Math.ceil((cum - loose) / BONES_PER_CAN));
      out.push({ ci: i, bones: cum, cans, step: cans - prevCans });
      prevCans = cans;
    }
    return out;
  }


  // The Royal Can plan: open cans only in amounts that finish a chapter. Go up to the last chapter
  // at the cheap stage cost (chapter 7); past it (15-bone stages, 18 cans an Island Decoration
  // instead of 12) only with cans you won't need for next event's chapters 5-7.
  // u = { ci, s }: where this event starts. perRun = cans expected before next event.
  const LAST_CHEAP = COSTS.findIndex((c) => c > COSTS[0]) - 1;
  function canPlan(costs, u, loose, cans, perRun) {
    const lad = canLadder(costs, u.ci, u.s, loose);
    const freshTo7 = (canLadder(costs, 0, 0, FRESH_BONES).find((r) => r.ci === LAST_CHEAP) || { cans: 0 }).cans;
    const reserve = Math.max(0, freshTo7 - (perRun || 0));
    let open = 0, held = null, short = null;
    for (const r of lad) {
      if (r.cans > cans) { short = r; break; }
      if (r.ci > LAST_CHEAP && cans - r.cans < reserve) { held = r; break; }
      open = r.cans;
    }
    const cleared = progress(costs, u.ci, u.s, loose + open * BONES_PER_CAN).cleared;
    return { lad, open, kept: cans - open, held, short, reserve, cleared };
  }
  // Best way to split Royal Cans across this event and the next few runs.
  // starts[e] = { ci, s, loose } for each run; perEvent cans arrive before each later run.
  // valueOf(ci) = dollar worth of a chapter's rewards. Ties go to using cans sooner, but only
  // ever in amounts that exactly finish a chapter.
  function canSchedule(costs, starts, cans0, perEvent, valueOf) {
    const E = starts.length;
    const maxPool = Math.min(2000, cans0 + perEvent * E);
    // f[e][k] = reward value from opening k cans in run e (only finished chapters count).
    const f = starts.map((st) => {
      const lad = canLadder(costs, st.ci, st.s, st.loose);
      const row = new Float64Array(maxPool + 1);
      lad.forEach((r) => { if (r.cans <= maxPool) for (let k = r.cans; k <= maxPool; k++) row[k] += valueOf(r.ci); });
      return row;
    });
    const V = Array.from({ length: E + 1 }, () => new Float64Array(maxPool + 1));
    const pick = Array.from({ length: E }, () => new Int32Array(maxPool + 1));
    for (let e = E - 1; e >= 0; e--) {
      for (let c = 0; c <= maxPool; c++) {
        let best = -1, bk = 0;
        for (let k = 0; k <= c; k++) {
          if (k > 0 && f[e][k] === f[e][k - 1]) continue; // these cans wouldn't finish anything
          const nc = Math.min(maxPool, c - k + (e + 1 < E ? perEvent : 0));
          const v = f[e][k] + V[e + 1][nc];
          if (v >= best - 1e-9) { best = Math.max(best, v); bk = k; }
        }
        V[e][c] = best; pick[e][c] = bk;
      }
    }
    const runs = [];
    let c = Math.min(maxPool, cans0);
    for (let e = 0; e < E; e++) {
      const k = pick[e][c];
      const st = starts[e];
      const base = progress(costs, st.ci, st.s, st.loose).cleared;
      const withCans = progress(costs, st.ci, st.s, st.loose + k * BONES_PER_CAN).cleared;
      runs.push({ have: c, open: k, saved: c - k, free: base, gained: withCans.filter((x) => !base.includes(x)), value: f[e][k] - f[e][0] });
      c = Math.min(maxPool, c - k + (e + 1 < E ? perEvent : 0));
    }
    return { runs, total: V[0][Math.min(maxPool, cans0)] };
  }

  function rewardItems(chapters) {
    const m = new Map();
    chapters.forEach((ci) => CHAPTERS[ci].rewards.forEach(([it, q]) => m.set(it, (m.get(it) || 0) + q)));
    return m;
  }
  function packItems(add) {
    const m = new Map();
    add.forEach(({ key, n }) => {
      const p = PACKS.find((x) => x.key === key);
      p.items.forEach(([it, q]) => m.set(it, (m.get(it) || 0) + q * n));
    });
    return m;
  }

  // Every way to buy from what's left of each pack (limits are small).
  // Packs are bought in order: the paid paths (Treasure Guide → Trove Map) and the power packs
  // (2 → 3 → 4 → 5) each unlock one after another, so a pack only counts once every pack before it
  // in its line is bought up to its limit. `counts` is how many of each you'd have in total.
  const chains = () => [PACKS.filter((p) => p.pass), PACKS.filter((p) => !p.pass)];
  function inOrder(counts) {
    return chains().every((line) => line.every((p, i) => !(counts[p.key] > 0) || line.slice(0, i).every((q) => (counts[q.key] || 0) >= q.limit)));
  }
  // Drop anything bought out of order (keeps what's valid from the start of each line).
  function ordered(counts) {
    const out = { ...counts };
    chains().forEach((line) => { let ok = true; line.forEach((p) => { if (!ok) out[p.key] = 0; ok = ok && (out[p.key] || 0) >= p.limit; }); });
    return out;
  }
  function combos(remaining) {
    let out = [{ add: [], price: 0, cans: 0 }];
    PACKS.forEach((p) => {
      const max = remaining[p.key] || 0;
      const next = [];
      out.forEach((c) => {
        for (let n = 0; n <= max; n++) {
          next.push(n ? { add: [...c.add, { key: p.key, n }], price: c.price + p.priceUSD * n, cans: c.cans + p.cans * n } : c);
        }
      });
      out = next;
    });
    return out.sort((a, b) => a.price - b.price || b.cans - a.cans);
  }

  // ---------- values (Mira's KS Value Guide) ----------
  const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=";
  const VALUES_URL = SHEET + "552825098";
  const VALUES_PAGE = "https://mirakingshot.github.io/ks-value-guide/masterlist.html";
  const DERIVED_SPEEDS = { [SPEED]: 1 / 12, "3hr General Speed": 3 };
  // Saved 2026-12-15 (Value Guide masterlist): dollars per item.
  const VALUES_SNAPSHOT = withDerived({
    "Gems": { unit: 4.7 / 25000 },
    "Lucky Hero Gear Chest": { unit: 0.19625 },
    "Truegold": { unit: 0.0713636 },
    "1hr General Speed": { unit: 0.104667 },
    "Forgehammer": { unit: 0.19625 },
    "Governor Gear Mats Chest": { unit: 0.172794 },
    "Mythic General Hero Shard": { unit: 0.45 },
  });
  // Other General Speed sizes are priced from the 1hr one when the masterlist has no row for them.
  function withDerived(m) {
    const hr = m["1hr General Speed"];
    if (hr) for (const [name, f] of Object.entries(DERIVED_SPEEDS)) if (!m[name]) m[name] = { unit: hr.unit * f, derived: true };
    return m;
  }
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
    return withDerived(m);
  }
  // Pack contents from the Value Guide's "popups" tab (rows whose recurring event is Finder's
  // Fortune). Updates PACKS in place so the page always matches the guide; Royal Cans become `cans`.
  const POPUPS_URL = SHEET + "1633366585";
  function applyPacks(csv) {
    const byName = new Map();
    for (const r of parseCSV(csv)) {
      if (!r.pack || !/finder/i.test(r.recurring || r.event || "")) continue;
      const p = byName.get(r.pack) || { name: r.pack, priceUSD: money(r.price), limit: parseInt(r.limit, 10) || 1, cans: 0, items: [] };
      const qty = money(r.qty);
      if (/royal can/i.test(r.item)) p.cans += qty;
      else if (r.item && qty > 0) p.items.push([r.item, qty]);
      byName.set(r.pack, p);
    }
    let changed = 0;
    for (const s of byName.values()) {
      if (!s.cans) continue; // only packs that give Royal Cans matter here
      const have = PACKS.find((p) => p.name.toLowerCase() === s.name.toLowerCase());
      if (have) Object.assign(have, { priceUSD: s.priceUSD || have.priceUSD, limit: s.limit, cans: s.cans, items: s.items, live: true });
      else PACKS.push({ key: s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), ...s, pass: /guide|map/i.test(s.name), live: true });
      changed++;
    }
    return changed;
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

  window.FF = {
    LAST_CHEAP, canPlan,
    BONES_PER_CAN, START_BONES, DAILY_BONES, GUIDE_FREE_BONES, POPUP_BONES, ITEMS, CHAPTERS, COSTS, PACKS,
    FRESH_BONES, progress, budget, play, canLadder, canSchedule, rewardItems, packItems, combos, inOrder, ordered,
    VALUES_URL, VALUES_PAGE, VALUES_SNAPSHOT, parseValues, withDerived, valueItems, POPUPS_URL, applyPacks,
  };
})();
