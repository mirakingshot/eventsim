// New Year Event (January 2027): the New Year's Convoy shop and shop-goal math. Pure logic, no DOM.
//
// The shop loads live from the Value Guide's shops tab (rows whose event is "New Year Event"), so a price changed
// there changes here. SHOP_SNAPSHOT is only used when the sheet can't be loaded.
//
// Known so far, from the in-game text and the board before the event opened:
// - A match costs 1 Wow Voucher and fills a 3×3 grid with four-leaf clovers from Wow Boxes.
// - Two clovers of the same design are a Snap, which pays Wow Points and Wow Coins.
// - Wow Points unlock chests (the first at 50). Wow Coins are spent in the New Year's Convoy.
// - Bonanza: all nine designs different, all nine identical, or enough Snaps in one match. It opens the Bounty Gift stage.
//
// TO ADD when the event opens, before the page can turn coins into vouchers and dollars (see winterwishes.js for the
// shape the Christmas planner uses): the number of designs and their odds, whether snapped clovers are replaced,
// points and coins per Snap, the Snaps needed for a Bonanza, Bounty Gift rewards, chest milestones, free vouchers
// (daily missions and so on), and the voucher packs. Then add the event to tiers.js too.
(function () {
  "use strict";

  const EVENT = "New Year Event", COIN = "Wow Coin", VOUCHER = "Wow Voucher";
  const SHOPS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?single=true&output=csv&gid=1629320599";
  const SHOP_PAGE = "https://mirakingshot.github.io/ks-value-guide/event.html?e=New%20Year%20Event";

  const COSMETIC = /\bskin\b|nameplate|emote|avatar|frame/i;
  // One shop row. The id is made from the row itself, so saved picks survive the sheet being reordered.
  const entry = (item, tokens, qty, limit) => ({
    id: `${item}|${qty}|${tokens}`.toLowerCase(), item, tokens, qty, cosmetic: COSMETIC.test(item),
    limit: limit || (COSMETIC.test(item) ? 1 : null), // null: the limit isn't known yet
  });
  // Saved 2026-12-30.
  const SHOP_SNAPSHOT = [
    ["Lucky Hero Gear Chest", 22], ["City Skin", 45000], ["Truegold", 13], ["Mithril", 750], ["Mythic General Hero Shard", 100],
    ["Lucky Hero Gear Chest", 33], ["Forgehammer", 33], ["Governor Gear Mats Chest", 33], ["Artisans Vision", 13],
    ["Charm Design", 14], ["Charm Guide", 14], ["1hr General Speed", 15], ["1h Training Speed", 18],
  ].map(([item, tokens]) => entry(item, tokens, 1));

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
      const s = entry(r.item, num(r.tokens), num(r.qty) > 0 ? num(r.qty) : 1, num(r.limit) > 0 ? num(r.limit) : null);
      if (!seen.has(s.id)) seen.set(s.id, s);
    }
    return [...seen.values()];
  }

  const picked = (shop, cart) => shop.map((s) => ({ s, n: Math.min((cart || {})[s.id] || 0, s.limit || Infinity) })).filter((x) => x.n > 0);
  const coinsFor = (shop, cart) => picked(shop, cart).reduce((a, { s, n }) => a + s.tokens * n, 0);
  function itemsFor(shop, cart) {
    const m = new Map();
    picked(shop, cart).forEach(({ s, n }) => m.set(s.item, (m.get(s.item) || 0) + n * s.qty));
    return m;
  }

  window.NY = { EVENT, COIN, VOUCHER, SHOPS_URL, SHOP_PAGE, SHOP_SNAPSHOT, parseShop, picked, coinsFor, itemsFor };
})();
