// Shared sidebar for Mira's Kingshot event simulators.
// Include with <script src="nav.js"></script> on any page. It draws the left nav,
// the Value Guide tile and a phone menu, and adds the "ksn-on" class to <body>.
//
// To add a simulator, add an entry to PAGES (the home page lists it automatically).
// Recurring events are listed first, alphabetically; one-time seasonal events set `seasonal` (the season's name)
// and `retired: true` once they're over, which keeps the page but marks it retired.
// `children` are views inside one page (matched by URL parameters), so a page like
// Voyage keeps its sub-events together.
(function () {
  "use strict";

  const HOME = { href: "index.html", label: "Home", icon: "home" };

  const PAGES = [
    {
      href: "voyage.html", label: "Voyage", icon: "ship",
      blurb: "Milestones your Compasses reach, the cheapest packs for the next one, and the best way to merge your chests.",
      tags: ["Milestones", "Pack planner", "Chest merging"],
      children: [
        { href: "voyage.html?event=windward", label: "Windward", sub: "Gov Gear", params: { event: "windward" } },
        { href: "voyage.html?event=wavebound", label: "Wavebound", sub: "Charms", params: { event: "wavebound" } },
        { href: "voyage.html?event=light", label: "Light", sub: "Hero Gear", params: { event: "light" }, isDefault: true },
      ],
    },
    {
      href: "alchemy.html", label: "Alchemy Junction", icon: "flask",
      blurb: "Pick the shop items or brew milestone you want and see the cheapest packs to get there, with your luck.",
      tags: ["Shop wishlist", "Milestones", "Pack planner"],
    },
    // Hidden until the Christmas Festival starts and its full pack list is in (the page is still at christmas.html):
    // {
    //   href: "christmas.html", label: "Christmas Festival", icon: "gift",
    //   seasonal: "Christmas Festival", // one-time seasonal event
    //   blurb: "Christmas Wishes: the Merry Gift Shop items you want and the packs that get you there. Snow Hunt: the shovels each stage takes and the cheapest Finder Sets.",
    //   tags: ["Shop wishlist", "Stage planner", "Pack planner"],
    //   children: [
    //     { href: "christmas.html?event=wishes", label: "Christmas Wishes", params: { event: "wishes" }, isDefault: true },
    //     { href: "christmas.html?event=snow", label: "Snow Hunt", params: { event: "snow" } },
    //   ],
    // },
    {
      href: "luckycabin.html", label: "Lucky Cabin", icon: "clover",
      seasonal: "Harvest Festival", retired: true, // one-time seasonal event: kept, marked retired
      blurb: "Pick the Lucky Shop items you want and see the cheapest Lucky Packs to get there, with your wheel luck.",
      tags: ["Shop wishlist", "Wheel odds", "Pack planner"],
    },
    {
      href: "findersfortune.html", label: "Finder's Fortune", icon: "paw",
      blurb: "How far your Buttery Bones and Royal Cans go, and whether buying more cans gets you the next chapter's rewards.",
      tags: ["Chapter rewards", "Pack value"],
    },
    {
      href: "adventurestall.html", label: "Adventure Stall", icon: "stall",
      blurb: "Pick the Adventure Stall items you want and see the cheapest coin packs to get there, milestones included.",
      tags: ["Shop wishlist", "Milestones", "Pack planner"],
    },
    {
      href: "buccaneer.html", label: "Buccaneer Bounty", icon: "chest",
      blurb: "Pick the Emporium items you want and see the Pearls, Corsair Keys and cheapest key packs to get there, day by day.",
      tags: ["Shop wishlist", "Chest strategy", "Pack planner"],
    },
    {
      href: "mysticdivination.html", label: "Mystic Divination", icon: "cards",
      blurb: "How many Wish Rewards your Fortune Tokens win, the best way to play the cards, and whether a token pack is worth it.",
      tags: ["Card odds", "Best strategy", "Pack value"],
    },
    {
      href: "treasureraiders.html", label: "Treasure Raiders", icon: "pickaxe",
      blurb: "How many floors your Pickaxes clear, how many Ultimate Treasures that wins, and what it takes to reach each milestone floor.",
      tags: ["Floor odds", "Milestones", "Pack value"],
    },
    // Hidden until its simulation is fixed (the page is still at fantasy-theater.html):
    // {
    //   href: "fantasy-theater.html", label: "Fantasy Theater", icon: "mask",
    //   blurb: "How much you need to spend on Fantasy Amulets to reach a token target, simulated thousands of times.",
    //   tags: ["Spend estimate", "Claim floor"],
    // },
  ];

  const GUIDE = {
    href: "https://mirakingshot.github.io/ks-value-guide/",
    title: "Mira's Master Value Guide",
    text: "All individual item values have been sourced from normal packs and compiled here into a masterlist.",
    cta: "Open the guide",
  };

  // External links in the sidebar (open in a new tab).
  const LINKS = [
    { href: "https://mirakingshot.github.io/", label: "My other projects", icon: "grid" },
  ];

  const ICONS = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
    ship: '<path d="M4 15l1.6 4.2a1 1 0 00.9.8h11a1 1 0 00.9-.8L20 15"/><path d="M3 15h18"/><path d="M12 3v12"/><path d="M12 4l6 9h-6"/><path d="M12 7l-4 6h4"/>',
    mask: '<path d="M4 5c3 1.3 5.3 1.3 8 0 2.7 1.3 5 1.3 8 0v6a8 8 0 01-16 0z"/><path d="M8.5 10.5h1.5M14 10.5h1.5"/><path d="M9 14.5c1.8 1.3 4.2 1.3 6 0"/>',
    flask: '<path d="M9.5 3h5"/><path d="M10 3v6.2L5.2 17.4A2.4 2.4 0 007.3 21h9.4a2.4 2.4 0 002.1-3.6L14 9.2V3"/><path d="M7.4 14.5h9.2"/>',
    clover: '<path d="M12 12c-1.8-2.6-5.5-3-5.5-5.4A2.6 2.6 0 0112 5.2a2.6 2.6 0 015.5 1.4C17.5 9 13.8 9.4 12 12z"/><path d="M12 12c1.8 2.6 5.5 3 5.5 5.4a2.6 2.6 0 01-5.5 1.4 2.6 2.6 0 01-5.5-1.4C6.5 15 10.2 14.6 12 12z" transform="rotate(90 12 12)"/><path d="M12 12l2.5 8"/>',
    stall: '<path d="M4 10h16"/><path d="M5 10l1.5-5h11L19 10"/><path d="M4 10c0 1.4 1.1 2.2 2.7 2.2S9.3 11.4 9.3 10c0 1.4 1.1 2.2 2.7 2.2s2.7-.8 2.7-2.2c0 1.4 1.1 2.2 2.6 2.2S20 11.4 20 10"/><path d="M6 12.2V20h12v-7.8"/><path d="M10 20v-4.5h4V20"/>',
    cards: '<rect x="3.5" y="6" width="10" height="14" rx="1.8" transform="rotate(-10 8.5 13)"/><rect x="10.5" y="4" width="10" height="14" rx="1.8" transform="rotate(8 15.5 11)"/><path d="M15.6 8.6l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>',
    paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="10.5" cy="5.8" r="1.8"/><circle cx="14.5" cy="5.8" r="1.8"/><circle cx="18" cy="9" r="1.8"/><path d="M12.5 11c-2.6 0-5 3.2-5 5.6 0 1.6 1.2 2.4 2.6 2.4 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.8 2.6-2.4 0-2.4-2.4-5.6-5-5.6z"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18M12 9v11"/><path d="M12 9c-1.5-3.5-6-4-6-1.5S10 9 12 9zM12 9c1.5-3.5 6-4 6-1.5S14 9 12 9z"/>',
    chest: '<path d="M4 10a4 4 0 014-4h8a4 4 0 014 4v9a1 1 0 01-1 1H5a1 1 0 01-1-1z"/><path d="M4 11h16"/><rect x="10.5" y="9.5" width="3" height="4" rx=".8"/><path d="M8 6v14M16 6v14"/>',
    pickaxe: '<path d="M5 20L15.5 9.5"/><path d="M4.5 9C9 4 15 3.5 20 6.5c-3-.4-5.8.5-8 2.2"/><path d="M15.3 12.2C17 10 17.9 7.2 17.5 4c2.6 5 2.1 10.4-2.4 14.4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    out: '<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M18 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V7a1 1 0 011-1h4"/>',
  };
  const svg = (k, cls) => `<svg class="${cls || "ksn-ico"}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;

  const CSS = `
  :root {
    --ksn-w: 248px; --ksn-bg: #ffffff; --ksn-ink: #2b2b2e; --ksn-muted: #9a9a9f; --ksn-line: #efeee9;
    --ksn-accent: #f06a6a; --ksn-accent-ink: #ffffff; --ksn-soft: #f7f6f2; --ksn-hover: #f9f8f5;
    --ksn-grad: #f06a6a;
  }
  body.ksn-on { padding-left: var(--ksn-w); }
  .ksn {
    position: fixed; inset: 0 auto 0 0; width: var(--ksn-w); z-index: 40;
    display: flex; flex-direction: column; gap: 4px; padding: 26px 18px 18px;
    background: var(--ksn-bg); color: var(--ksn-ink); border-right: 1px solid var(--ksn-line);
    font-family: inherit; overflow-y: auto;
  }
  .ksn a { color: inherit; text-decoration: none; }
  .ksn-brand { display: flex; align-items: center; gap: 10px; padding: 0 10px 24px; }
  .ksn-logo { width: 30px; height: 30px; flex: none; }
  .ksn-brand b { display: block; font-size: 16px; font-weight: 600; letter-spacing: -.01em; line-height: 1.15; }
  .ksn-brand small { display: block; font-size: 11px; color: var(--ksn-muted); }
  .ksn-label { font-size: 11px; color: var(--ksn-muted); padding: 12px 12px 6px; letter-spacing: .02em; }
  .ksn-ico { width: 19px; height: 19px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .ksn-item {
    display: flex; align-items: center; gap: 14px; padding: 10px 14px; border-radius: 10px;
    font-size: 14px; font-weight: 500; color: var(--ksn-muted); transition: background .15s, color .15s;
  }
  .ksn-item:hover { background: var(--ksn-hover); color: var(--ksn-ink); }
  .ksn-item { position: relative; }
  .ksn-item.on { background: var(--ksn-soft); color: var(--ksn-ink); font-weight: 600; }
  .ksn-item.on .ksn-ico { color: var(--ksn-accent); }
  .ksn-retired { margin-left: auto; font-size: 10px; font-weight: 600; padding: 1px 7px; border-radius: 6px; background: var(--ksn-hover); color: var(--ksn-muted); letter-spacing: .02em; }
  .ksn-item.ksn-old:not(.on) { color: var(--ksn-muted); }
  .ksn-item.ksn-old { white-space: nowrap; }
  .ksn-retired { flex: none; }
  .ksn-ext .ksn-out { width: 13px; height: 13px; margin-left: auto; opacity: .55; stroke-width: 2.2; }
  .ksn-item.on::before { content: ""; position: absolute; left: -13px; top: 50%; width: 10px; height: 10px; margin-top: -5px; border-radius: 50%; background: var(--ksn-accent); }
  .ksn-subs { list-style: none; margin: 2px 0 8px 23px; padding: 0 0 0 16px; border-left: 1.5px solid var(--ksn-line); }
  .ksn-subs a {
    display: flex; justify-content: space-between; align-items: baseline; gap: 8px;
    padding: 6px 10px; margin: 2px 0; border-radius: 8px; font-size: 13px; color: var(--ksn-muted);
  }
  .ksn-subs a small { font-size: 11px; opacity: .8; }
  .ksn-subs a:hover { background: var(--ksn-hover); color: var(--ksn-ink); }
  .ksn-subs a.on { color: var(--ksn-ink); font-weight: 600; background: var(--ksn-soft); }
  .ksn-subs a::before { content: ""; width: 7px; height: 7px; border-radius: 50%; flex: none; align-self: center; margin-right: -2px; background: #f06a6a; }
  .ksn-subs li:nth-child(2) a::before { background: #74bd4f; }
  .ksn-subs li:nth-child(3) a::before { background: #f2a93b; }
  .ksn-subs a span { margin-right: auto; }
  .ksn-spacer { flex: 1; min-height: 18px; }
  .ksn-brand, .ksn-label, .ksn nav { flex-shrink: 0; }

  /* Value Guide tile — a warm card with hills and a moon, like a balance card */
  .ksn-tile {
    flex-shrink: 0; display: block; position: relative; overflow: hidden; border-radius: 18px;
    padding: 16px 16px 92px; color: var(--ksn-ink);
    background: linear-gradient(170deg, #fffaf2 0%, #fde9cf 100%); border: 1px solid #f6e4cb;
    box-shadow: 0 12px 28px rgba(200, 140, 60, .14); transition: transform .15s, box-shadow .15s;
  }
  .ksn-tile:hover { transform: translateY(-2px); box-shadow: 0 16px 34px rgba(200, 140, 60, .22); }
  .ksn-tile-kicker { display: flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 600; color: #b26c0a; letter-spacing: .04em; text-transform: uppercase; }
  .ksn-tile-kicker .ksn-logo { width: 16px; height: 16px; }
  .ksn-tile-title { font-size: 21px; font-weight: 700; line-height: 1.15; margin: 10px 0 6px; letter-spacing: -.01em; }
  .ksn-tile-title em { font-style: normal; color: var(--ksn-accent); }
  .ksn-tile-text { font-size: 12px; line-height: 1.45; color: var(--ksn-muted); margin-bottom: 12px; }
  .ksn-tile-cta {
    display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 10px;
    background: var(--ksn-grad); color: #fff; font-size: 12.5px; font-weight: 600;
    box-shadow: 0 8px 18px rgba(240, 106, 106, .3);
  }
  .ksn-tile-cta .ksn-ico { width: 14px; height: 14px; stroke-width: 2.2; }
  .ksn-tile-art { position: absolute; left: 0; right: 0; bottom: 0; height: 84px; pointer-events: none; }
  .ksn-tile-art svg { width: 100%; height: 100%; display: block; }

  .ksn-top { display: none; }
  .ksn-scrim { display: none; }
  @media (max-width: 900px) {
    body.ksn-on { padding-left: 0; }
    .ksn { transform: translateX(-100%); transition: transform .22s ease; box-shadow: 0 0 40px rgba(0, 0, 0, .2); }
    body.ksn-open .ksn { transform: none; }
    body.ksn-open .ksn-scrim { display: block; position: fixed; inset: 0; background: rgba(20, 22, 50, .35); z-index: 39; }
    .ksn-top {
      display: flex; align-items: center; gap: 10px; padding: 12px 16px; position: sticky; top: 0; z-index: 30;
      background: var(--ksn-bg); color: var(--ksn-ink); border-bottom: 1px solid var(--ksn-line);
    }
    .ksn-top b { font-size: 15px; font-weight: 600; }
    .ksn-burger {
      width: 38px; height: 38px; display: grid; place-items: center; border-radius: 10px; padding: 0; box-shadow: none;
      background: var(--ksn-hover); color: var(--ksn-ink); border: 1px solid var(--ksn-line); cursor: pointer;
    }
    .ksn-close { position: absolute; top: 22px; right: 14px; }
  }
  @media (min-width: 901px) { .ksn-close { display: none; } }

  /* Active events calendar (same idea as the Value Guide's) */
  .ksn-cal { position: absolute; top: 22px; right: 28px; z-index: 25; }
  .ksn-bell {
    all: unset; box-sizing: border-box; cursor: pointer; position: relative; width: 40px; height: 40px;
    display: grid; place-items: center; border-radius: 50%; color: var(--ksn-ink); transition: background .15s;
  }
  .ksn-bell:hover, .ksn-bell[aria-expanded="true"] { background: #fff; }
  .ksn-bell:focus-visible { outline: 2px solid var(--ksn-accent); outline-offset: 3px; }
  .ksn-bell .ksn-ico { width: 21px; height: 21px; }
  .ksn-badge {
    position: absolute; top: -2px; right: -2px; min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box;
    border-radius: 999px; background: var(--ksn-accent); color: #fff; font-size: 10.5px; font-weight: 700;
    display: grid; place-items: center; border: 2px solid #faf9f6;
  }
  .ksn-badge[hidden], .ksn-evpop[hidden] { display: none; }
  .ksn-evpop {
    position: absolute; right: 0; top: 48px; width: 320px; max-width: calc(100vw - 32px); box-sizing: border-box;
    background: #fff; border-radius: 20px; box-shadow: 0 20px 50px rgba(90, 70, 40, .16); padding: 14px 16px 10px; color: var(--ksn-ink);
  }
  .ksn-evpop-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
  .ksn-evpop-head strong { font-size: 15px; font-weight: 700; }
  .ksn-evpop-x { all: unset; cursor: pointer; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; color: var(--ksn-muted); }
  .ksn-evpop-x:hover { background: var(--ksn-soft); }
  .ksn-evpop-x .ksn-ico { width: 16px; height: 16px; }
  .ksn-evlist { list-style: none; margin: 0; padding: 0; }
  .ksn-ev { display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid var(--ksn-line); }
  .ksn-evlist .ksn-ev:first-child { border-top: 0; }
  .ksn-ev-dot { flex: none; width: 9px; height: 9px; margin-top: 6px; border-radius: 50%; background: #5bb36a; box-shadow: 0 0 0 4px #e3f3e5; }
  .ksn-ev.upcoming .ksn-ev-dot { background: #e9b949; box-shadow: 0 0 0 4px #fbf0d4; }
  .ksn-ev-main { display: flex; flex-direction: column; min-width: 0; }
  .ksn-ev-main strong { font-size: 14px; font-weight: 600; }
  .ksn-ev-main span { font-size: 12px; color: var(--ksn-muted); }
  /* Go button: a round arrow at the end of each event row, straight to its simulator */
  .ksn-ev { align-items: center; }
  .ksn-ev-dot { align-self: flex-start; }
  .ksn-ev-main { flex: 1; }
  .ksn-ev-go {
    flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%;
    background: var(--kd-primary, var(--ksn-accent)); color: #fff; text-decoration: none; box-shadow: 0 3px 10px rgba(199, 74, 39, .25);
  }
  .ksn-ev-go svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .ksn-ev.upcoming .ksn-ev-go { background: var(--ksn-soft); color: var(--ksn-ink); box-shadow: inset 0 0 0 1px var(--ksn-line); }
  .ksn-ev-go:active { transform: scale(.94); }
  @media (hover: hover) and (pointer: fine) {
    .ksn-ev-go { transition: transform .2s cubic-bezier(.23, 1, .32, 1); }
    .ksn-ev-go:hover { transform: translateX(2px); }
  }
  .ksn-ev-sub { margin: 10px 0 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--ksn-muted); }
  .ksn-ev-none { font-size: 13px; color: var(--ksn-muted); margin: 4px 0 8px; }
  /* "Event ended ..." line next to a simulator's title */
  .ksn-evstat { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 500; color: var(--ksn-muted); white-space: nowrap; }
  .ksn-evstat::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #c9c7c2; }
  .ksn-evstat.active { color: #3f8a4c; }
  .ksn-evstat.active::before { background: #5bb36a; box-shadow: 0 0 0 3px #e3f3e5; }
  .ksn-evstat.upcoming::before { background: #e9b949; }
  @media (max-width: 900px) { .ksn-cal { position: fixed; top: 11px; right: 14px; z-index: 35; } }

  /* ---------- shared motion for the simulator pages ----------
     Panels rise in once on load, staggered by --ksn-i (set in mount). Fill mode is "backwards" so no
     transform is left on a panel afterwards: a leftover one would trap popovers under the next panel.
     Values that change on every click (KPIs, tables) don't move on purpose. */
  @keyframes ksn-rise { from { opacity: 0; transform: translateY(10px); } }
  @keyframes ksn-fade { from { opacity: 0; } }
  @keyframes ksn-pop { from { opacity: 0; transform: scale(.96) translateY(6px); } }
  .sub-head, .board .panel { animation: ksn-rise 460ms cubic-bezier(0.23, 1, 0.32, 1) backwards; animation-delay: calc(var(--ksn-i, 0) * 60ms); }
  .board button { transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), background-color 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease; }
  .board button:not(:disabled):active { transform: scale(.97); transition-duration: 100ms; }
  .board .ctile, .board .pack, .board .fixed-row { transition: background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease; }
  .board dialog[open] { animation: ksn-pop 220ms cubic-bezier(0.23, 1, 0.32, 1); }
  .board dialog[open]::backdrop { animation: ksn-fade 220ms ease-out; }
  /* Shop tiles: "Clear" sits next to "Max" once an item has an amount. */
  .ctile .ct-clear { color: #6b6b70; }
  .ctile .ct-clear:hover { border-color: #6b6b70; color: #2b2b2e; }
  /* Packs already bought, listed in a plan above the ones still to buy (KSNav.ownedRow). */
  .buy-list li.owned { opacity: .55; }
  .buy-list li.owned > span:last-child { text-decoration: line-through; }
  .ksn-owned-tag { display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: 999px; background: #efeee9; color: #6b6b70; font-size: 10.5px; font-weight: 600; white-space: nowrap; vertical-align: 1px; }
  @media (prefers-reduced-motion: reduce) {
    .sub-head, .board .panel, .board dialog[open] { animation-name: ksn-fade; }
    .board button:not(:disabled):active { transform: none; }
  }
  `;

  // Each copy needs its own gradient id: the phone bar's copy is hidden on desktop,
  // and a shared id would point the visible logo at the hidden gradient.
  const LOGO = (id) => `<svg class="ksn-logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f06a6a"/><stop offset="1" stop-color="#f2a93b"/></linearGradient></defs><path d="M16 3l11 8-11 18L5 11z" fill="url(#${id})"/><path d="M5 11h22M16 3l-4 8 4 18 4-18z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/></svg>`;

  // Soft hills and a crescent moon along the bottom of the tile.
  const ART = `<svg viewBox="0 0 212 84" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M168 14a13 13 0 1 0 10 22 11 11 0 1 1-10-22z" fill="#f2a93b"/>
    <circle cx="140" cy="20" r="1.4" fill="#f2a93b"/><circle cx="196" cy="48" r="1.2" fill="#f2a93b"/><circle cx="120" cy="40" r="1" fill="#f2a93b"/>
    <path d="M0 62c22-14 40-18 62-8s38 10 58-4 46-14 70-2 22 10 22 10v26H0z" fill="#f9d7b0"/>
    <path d="M0 72c26-10 48-8 70 0s44 6 66-4 52-6 76 6v14H0z" fill="#f6c393"/>
    <path d="M0 80c30-6 60-4 92 0s70 2 120-6v14H0z" fill="#f2b07a"/>
  </svg>`;

  const fileOf = (url) => {
    const p = new URL(url, location.href).pathname.split("/").pop();
    return p || "index.html";
  };
  function matches(child) {
    const q = new URLSearchParams(location.search);
    return Object.entries(child.params || {}).every(([k, v]) => q.get(k) === v);
  }

  function itemHTML(p, cur) {
    const on = fileOf(p.href) === cur;
    let subs = "";
    if (p.children && p.children.length) {
      const hit = on ? p.children.find(matches) || p.children.find((c) => c.isDefault) : null;
      subs = `<ul class="ksn-subs">${p.children.map((c) =>
        `<li><a href="${c.href}"${c === hit ? ' class="on" aria-current="page"' : ""}><span>${c.label}</span>${c.sub ? `<small>${c.sub}</small>` : ""}</a></li>`).join("")}</ul>`;
    }
    const tag = p.retired ? `<span class="ksn-retired">Retired</span>` : "";
    return `<a class="ksn-item${on ? " on" : ""}${p.retired ? " ksn-old" : ""}" href="${p.href}"${on ? ' aria-current="page"' : ""}>${svg(p.icon)}${p.label}${tag}</a>${subs}`;
  }

  function render() {
    const cur = fileOf(location.href);
    return `
      <button type="button" class="ksn-burger ksn-close" aria-label="Close menu">${svg("close")}</button>
      <a class="ksn-brand" href="${HOME.href}">${LOGO("ksnlg-side")}<span><b>Mira's KS</b><small>Event simulators</small></span></a>
      <nav aria-label="Site">${itemHTML(HOME, cur)}</nav>
      <div class="ksn-label">Recurring events</div>
      <nav aria-label="Recurring events">${PAGES.filter((p) => !p.seasonal).sort((a, b) => a.label.localeCompare(b.label)).map((p) => itemHTML(p, cur)).join("")}</nav>
      ${PAGES.some((p) => p.seasonal) ? `<div class="ksn-label">Seasonal events</div>
      <nav aria-label="Seasonal events">${PAGES.filter((p) => p.seasonal).map((p) => itemHTML(p, cur)).join("")}</nav>` : ""}
      <div class="ksn-label">More</div>
      <nav aria-label="More">${LINKS.map((l) => `<a class="ksn-item ksn-ext" href="${l.href}" target="_blank" rel="noopener">${svg(l.icon)}${l.label}${svg("out", "ksn-ico ksn-out")}</a>`).join("")}</nav>
      <div class="ksn-spacer"></div>
      <a class="ksn-tile" href="${GUIDE.href}" target="_blank" rel="noopener">
        <div class="ksn-tile-kicker">${LOGO("ksnlg-tile")}Where values come from</div>
        <div class="ksn-tile-title">Mira's Master <em>Value</em> Guide</div>
        <div class="ksn-tile-text">${GUIDE.text}</div>
        <span class="ksn-tile-cta">${GUIDE.cta} ${svg("out")}</span>
        <div class="ksn-tile-art">${ART}</div>
      </a>`;
  }

  function mount() {
    if (document.getElementById("ksn")) return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    // Entrance order for the page's panels: top to bottom, capped so lower ones don't wait long.
    document.querySelectorAll(".board .panel").forEach((p, i) => p.style.setProperty("--ksn-i", Math.min(i + 1, 7)));
    const aside = document.createElement("aside");
    aside.className = "ksn"; aside.id = "ksn"; aside.setAttribute("aria-label", "Site");
    aside.innerHTML = render();
    const top = document.createElement("div");
    top.className = "ksn-top";
    top.innerHTML = `<button type="button" class="ksn-burger" aria-label="Open menu" aria-controls="ksn">${svg("menu")}</button>${LOGO("ksnlg-top")}<b>Mira's KS</b>`;
    const scrim = document.createElement("div");
    scrim.className = "ksn-scrim";
    document.body.prepend(scrim);
    document.body.prepend(aside);
    document.body.prepend(top);
    document.body.classList.add("ksn-on");
    const open = (v) => document.body.classList.toggle("ksn-open", v);
    top.querySelector(".ksn-burger").onclick = () => open(true);
    aside.querySelector(".ksn-close").onclick = () => open(false);
    scrim.onclick = () => open(false);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") open(false); });
    mountCal();
  }

  // ---------- events calendar ----------
  // Event dates come from the Value Guide's events tab (event, start, end, simulator). They follow
  // the game's UTC reset: a start date begins at 00:00 UTC, an end date runs until 23:59 UTC.
  const EVENTS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTRHqvowpJsZVEXMTkBAK2orlNrEuHnkpcbK_c_-dA4YNPxhzq95mzzxm3OxVjh33QylX-W1IIWj-c/pub?gid=1816018587&single=true&output=csv";
  const EVENTS_KEY = "ksn-events-v1", EVENTS_TTL = 10 * 60 * 1000;
  let events = null, eventsP = null;
  // Event rows with their status and simulator view, loaded once per page.
  function getEvents() {
    if (!eventsP) eventsP = loadEvents().then((rows) => (events = rows.map((e) => ({ ...e, st: status(e), view: viewOf(e) }))));
    return eventsP;
  }

  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
    return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()])));
  }
  function parseDate(v, endOfDay) {
    if (!v) return null;
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v.trim());
    const p = iso ? null : new Date(v);
    if (p && isNaN(p)) return null;
    const [y, m, d] = iso ? [+iso[1], +iso[2] - 1, +iso[3]] : [p.getFullYear(), p.getMonth(), p.getDate()];
    return new Date(endOfDay ? Date.UTC(y, m, d, 23, 59, 59, 999) : Date.UTC(y, m, d));
  }
  const shortDate = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  function status(e) {
    const start = parseDate(e.start), end = parseDate(e.end, true), now = new Date();
    if (end && now > end) return { state: "past", label: "Ended " + shortDate(end), start, end };
    if (start && now < start) return { state: "upcoming", label: "Starts " + shortDate(start), start, end };
    return { state: "active", label: end ? "Active until " + shortDate(end) : "Active", start, end };
  }
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  // Which simulator view an event row belongs to: by its simulator link, else by name.
  function viewOf(e) {
    if (e.simulator) {
      try {
        const u = new URL(e.simulator, location.href);
        const file = u.pathname.split("/").pop() || "index.html";
        const page = PAGES.find((p) => fileOf(p.href) === file);
        if (page) return { page, href: file + u.search, params: Object.fromEntries(u.searchParams) };
      } catch (err) { /* bad link */ }
    }
    const page = PAGES.find((p) => norm(p.label) === norm(e.event) || norm(p.seasonal) === norm(e.event));
    return page ? { page, href: page.href, params: {} } : null;
  }
  function loadEvents() {
    try {
      const c = JSON.parse(sessionStorage.getItem(EVENTS_KEY) || "null");
      if (c && Date.now() - c.at < EVENTS_TTL) return Promise.resolve(c.rows);
    } catch (err) { /* no storage */ }
    return fetch(EVENTS_URL).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }).then((t) => {
      const rows = parseCSV(t).filter((r) => r.event);
      try { sessionStorage.setItem(EVENTS_KEY, JSON.stringify({ at: Date.now(), rows })); } catch (err) { /* ignore */ }
      return rows;
    });
  }
  const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function calHTML() {
    return `<button type="button" class="ksn-bell" aria-haspopup="dialog" aria-expanded="false" aria-controls="ksnEvpop" aria-label="Active events">${svg("cal")}<span class="ksn-badge" hidden></span></button>
      <div class="ksn-evpop" id="ksnEvpop" role="dialog" aria-label="Active events" hidden>
        <div class="ksn-evpop-head"><strong>Active events</strong><button type="button" class="ksn-evpop-x" aria-label="Close">${svg("close")}</button></div>
        <div class="ksn-evpop-body"><p class="ksn-ev-none">Loading…</p></div>
      </div>`;
  }
  function mountCal() {
    const main = document.querySelector("main");
    if (!main || document.getElementById("ksnCal")) return;
    const box = document.createElement("div");
    box.className = "ksn-cal"; box.id = "ksnCal"; box.innerHTML = calHTML();
    main.prepend(box);
    const btn = box.querySelector(".ksn-bell"), pop = box.querySelector(".ksn-evpop");
    const setOpen = (o) => { pop.hidden = !o; btn.setAttribute("aria-expanded", String(o)); if (o) pop.querySelector(".ksn-evpop-x").focus(); };
    btn.addEventListener("click", (e) => { e.stopPropagation(); setOpen(pop.hidden); });
    pop.querySelector(".ksn-evpop-x").addEventListener("click", () => { setOpen(false); btn.focus(); });
    document.addEventListener("click", (e) => { if (!pop.hidden && !box.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) { setOpen(false); btn.focus(); } });
    getEvents().then(() => { drawCal(); drawStatus(); })
      .catch(() => { box.querySelector(".ksn-evpop-body").innerHTML = `<p class="ksn-ev-none">Couldn't load the event calendar.</p>`; });
  }
  function drawCal() {
    const box = document.getElementById("ksnCal");
    if (!box || !events) return;
    const now = events.filter((e) => e.view && e.st.state === "active").sort((a, b) => (a.st.end || Infinity) - (b.st.end || Infinity));
    const soon = events.filter((e) => e.view && e.st.state === "upcoming").sort((a, b) => a.st.start - b.st.start);
    const badge = box.querySelector(".ksn-badge");
    badge.textContent = now.length; badge.hidden = !now.length;
    const row = (e) => `<li class="ksn-ev ${e.st.state}"><span class="ksn-ev-dot"></span><div class="ksn-ev-main"><strong>${escH(e.event)}</strong><span>${escH(e.st.label)}</span>` +
      `</div>` + (e.view ? `<a class="ksn-ev-go" href="${escH(e.view.href)}" aria-label="Open the ${escH(e.event)} simulator" title="Open the simulator"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></a>` : "") + `</li>`;
    box.querySelector(".ksn-evpop-body").innerHTML =
      (now.length ? `<ul class="ksn-evlist">${now.map(row).join("")}</ul>` : `<p class="ksn-ev-none">No events running right now.</p>`) +
      (soon.length ? `<p class="ksn-ev-sub">Coming up</p><ul class="ksn-evlist">${soon.map(row).join("")}</ul>` : "");
  }
  // On a simulator page: when its event last ran (or is running / starts next), next to the title.
  function drawStatus() {
    const old = document.getElementById("ksnEvstat");
    if (old) old.remove();
    const title = document.querySelector(".page-head .page-title");
    if (!title || !events) return;
    const cur = fileOf(location.href), page = PAGES.find((p) => fileOf(p.href) === cur);
    if (!page) return;
    // For a page with views (Voyage), the view in the URL, or the default one.
    const child = page.children ? page.children.find(matches) || page.children.find((c) => c.isDefault) : null;
    const want = child ? child.params : {};
    const mine = events.filter((e) => e.view && e.view.page === page &&
      Object.entries(want).every(([k, v]) => e.view.params[k] === v));
    if (!mine.length) return;
    const active = mine.find((e) => e.st.state === "active");
    const next = mine.filter((e) => e.st.state === "upcoming").sort((a, b) => a.st.start - b.st.start)[0];
    const last = mine.filter((e) => e.st.state === "past").sort((a, b) => b.st.end - a.st.end)[0];
    let cls, text;
    if (active) { cls = "active"; text = `Event live · ${active.st.end ? "ends " + shortDate(active.st.end) : "running now"}`; }
    else if (next) { cls = "upcoming"; text = `Next event starts ${shortDate(next.st.start)}${last ? ` · last ended ${shortDate(last.st.end)}` : ""}`; }
    else { cls = "past"; text = `Event ended ${shortDate(last.st.end)}`; }
    const el = document.createElement("span");
    el.id = "ksnEvstat"; el.className = "ksn-evstat " + cls; el.textContent = text;
    title.appendChild(el);
  }

  window.KSNav = {
    pages: PAGES,
    guide: GUIDE,
    icon: svg,
    events: getEvents, // Promise of event rows: { event, start, end, simulator, st: { state, label, start, end }, view }
    shortDate,
    // A plan line for a pack already bought: greyed out, tagged, its price struck through (it's paid).
    ownedRow: (labelHTML, priceText) => `<li class="owned"><span>${labelHTML} <span class="ksn-owned-tag">Already bought</span></span><span>${priceText}</span></li>`,
    // Pages that change their URL without reloading (e.g. switching voyage) call this.
    refresh() {
      const a = document.getElementById("ksn");
      if (!a) return;
      a.innerHTML = render();
      a.querySelector(".ksn-close").onclick = () => document.body.classList.remove("ksn-open");
      drawStatus();
    },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
