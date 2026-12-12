// Dusk Kingdom theme: the moving parts that go with kingdom.css.
// Include after nav.js: <script src="kingdom.js"></script>. It only adds decoration and motion:
//  - a castle-at-dusk sky behind each page's title (sized to end just under the board's battlements),
//  - a bottom dock on phones (Home, Tiers, the menu, the events calendar, the Value Guide),
//  - a slide between steps on the step-by-step pages (watches the pages' own .cur class),
//  - a small sparkle where buttons are tapped.
// Nothing here changes what a page calculates.
(function () {
  "use strict";
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = "cubic-bezier(0.23, 1, 0.32, 1)";

  // ---------- the sky ----------
  // Fixed-seed random so the stars sit in the same place on every page (no jump between pages).
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function skySVG() {
    let stars = "";
    for (let i = 0; i < 46; i++) {
      const x = (rnd() * 1200).toFixed(0), y = (6 + rnd() * 190).toFixed(0), r = (0.6 + rnd() * 0.9).toFixed(1);
      stars += `<circle class="kd-star" cx="${x}" cy="${y}" r="${r}" style="animation-delay:${(rnd() * 3.6).toFixed(2)}s"/>`;
    }
    const lantern = (x, y, s, d) => `<g class="kd-lantern" style="animation-delay:${d}s"><g transform="translate(${x} ${y}) scale(${s})">
      <circle r="17" fill="url(#kdGlow)"/><rect x="-6" y="-8" width="12" height="15" rx="4.5" fill="#ffb65c"/>
      <rect x="-6" y="-8" width="12" height="4" rx="2" fill="#ff9a4a"/><rect x="-2.5" y="7" width="5" height="2" rx="1" fill="#e0703a"/></g></g>`;
    const flag = (x, y, c) => `<path d="M${x} ${y + 18}V${y}" stroke="#2a1f57" stroke-width="2"/><path class="kd-flag" d="M${x} ${y}h16l-4 4.5 4 4.5H${x}z" fill="${c}"/>`;
    const win = (x, y) => `<path d="M${x} ${y + 9}v-5a3 3 0 016 0v5z" fill="#ffd27a"/>`;
    const merlons = (x, y, n, w) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * w * 2}" y="${y}" width="${w}" height="${w}" />`).join("");
    return `<svg class="kd-stars" viewBox="0 0 1200 200" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">${stars}</svg>
      <svg class="kd-land" viewBox="0 0 1200 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="kdGlow"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb65c" stop-opacity="0"/></radialGradient>
        <mask id="kdMoon"><rect width="1200" height="300" fill="#fff"/><circle cx="992" cy="40" r="20" fill="#000"/></mask>
      </defs>
      <circle cx="980" cy="48" r="22" fill="#fff1cf" mask="url(#kdMoon)"/>
      <circle cx="980" cy="48" r="38" fill="#fff1cf" opacity=".08" mask="url(#kdMoon)"/>
      ${lantern(640, 70, 0.8, 0)}${lantern(735, 128, 1, 1.6)}${lantern(820, 62, 0.7, 3.1)}${lantern(1170, 132, 0.9, 2.2)}${lantern(540, 120, 0.6, 4)}${lantern(410, 64, 0.55, 5.2)}
      <path d="M0 238c90-30 170-34 260-16s170 12 260-10 190-28 290-6 170 16 240 0 110-10 150-4v98H0z" fill="#6c52a8" opacity=".55"/>
      <path d="M560 300c60-44 140-70 250-72 90-2 150 8 220 26 70 18 130 12 170 2v44z" fill="#4b3889"/>
      <g fill="#30235f">
        <rect x="905" y="208" width="250" height="92"/>${merlons(905, 200, 13, 10)}
        <rect x="968" y="160" width="96" height="80"/>${merlons(968, 152, 5, 10)}
        <rect x="922" y="150" width="34" height="150"/><path d="M915 152l24-46 24 46z"/>
        <rect x="1080" y="140" width="38" height="160"/><path d="M1073 142l26-50 26 50z"/>
        <rect x="1002" y="112" width="30" height="60"/><path d="M996 114l21-48 21 48z"/>
      </g>
      ${flag(939, 88, "#f2836b")}${flag(1099, 74, "#f5c35a")}${flag(1017, 48, "#f2836b")}
      ${win(936, 175)}${win(936, 205)}${win(1096, 165)}${win(1096, 200)}${win(1014, 132)}${win(990, 182)}${win(1036, 182)}
      <path d="M1000 300v-34a16 16 0 0132 0v34z" fill="#1d1542"/>
      <path d="M0 300c70-22 150-30 240-20s160 12 220 20z" fill="#40307a" opacity=".8"/>
    </svg>`;
  }
  function mountSky() {
    const main = document.querySelector("main"), board = document.querySelector(".board");
    if (!main || !board || main.querySelector(".kd-sky")) return;
    const sky = document.createElement("div");
    sky.className = "kd-sky"; sky.setAttribute("aria-hidden", "true"); sky.innerHTML = skySVG();
    main.prepend(sky);
    const size = () => {
      const h = board.getBoundingClientRect().top - main.getBoundingClientRect().top + 60;
      sky.style.setProperty("--kd-sky-h", Math.max(160, Math.round(h)) + "px");
    };
    size();
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(size);
      document.querySelectorAll(".page-head, .sub-head").forEach((el) => ro.observe(el));
      ro.observe(main);
    }
    addEventListener("resize", size);
    addEventListener("load", size);
    if (document.fonts) document.fonts.ready.then(size);
  }

  // ---------- phone dock ----------
  const ICON = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
    shield: '<path d="M12 3l7 2.6v5.6c0 4.6-3 7.9-7 9.8-4-1.9-7-5.2-7-9.8V5.6z"/><path d="M9 11.5l2 2 4-4"/>',
    castle: '<path d="M4 21V9h3V6h2v3h2V4h2v5h2V6h2v3h3v12z"/><path d="M10 21v-4a2 2 0 014 0v4"/><path d="M4 12h16"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    scroll: '<path d="M7 4h10a2 2 0 012 2v12a2 2 0 01-2 2H8"/><path d="M7 4a2 2 0 00-2 2v1h4V6a2 2 0 00-2-2z"/><path d="M9 7v11a2 2 0 11-4 0v-1"/><path d="M12 9h4M12 13h4"/>',
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  function mountDock() {
    if (document.querySelector(".kd-dock")) return;
    const file = location.pathname.split("/").pop() || "index.html";
    const home = file === "index.html";
    const guide = (window.KSNav && window.KSNav.guide && window.KSNav.guide.href) || "https://mirakingshot.github.io/ks-value-guide/";
    const dock = document.createElement("nav");
    dock.className = "kd-dock"; dock.setAttribute("aria-label", "Quick links");
    dock.innerHTML =
      `<a href="index.html"${home ? ' class="on" aria-current="page"' : ""}>${ico("home")}<span>Home</span></a>` +
      `<a href="index.html#tierTitle">${ico("shield")}<span>Tiers</span></a>` +
      `<button type="button" class="kd-castle" aria-label="All simulators" aria-controls="ksn">${ico("castle")}<span>Events</span></button>` +
      `<button type="button" class="kd-calbtn" aria-label="Active events">${ico("cal")}<span>Calendar</span><b class="kd-badge" hidden></b></button>` +
      `<a href="${guide}" target="_blank" rel="noopener">${ico("scroll")}<span>Values</span></a>`;
    document.body.appendChild(dock);
    dock.querySelector(".kd-castle").addEventListener("click", (e) => {
      e.stopPropagation();
      document.body.classList.add("ksn-open");
    });
    dock.querySelector(".kd-calbtn").addEventListener("click", (e) => {
      e.stopPropagation(); // the calendar closes on outside clicks; this one opens it
      const bell = document.querySelector(".ksn-bell");
      if (bell) bell.click();
    });
    // Tiers on the home page: scroll there instead of reloading.
    if (home) dock.children[1].addEventListener("click", (e) => {
      const t = document.getElementById("tierTitle");
      if (!t) return;
      e.preventDefault();
      window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 20, behavior: reduce() ? "auto" : "smooth" });
    });
    if (window.KSNav && window.KSNav.events) {
      window.KSNav.events().then((rows) => {
        const n = rows.filter((r) => r.st.state === "active").length, b = dock.querySelector(".kd-badge");
        b.textContent = n; b.hidden = !n;
      }).catch(() => {});
    }
  }

  // ---------- step-by-step pages: slide between steps ----------
  function mountSteps() {
    const bar = document.getElementById("stepBar");
    const steps = [...document.querySelectorAll("[data-step]")];
    if (!bar || !steps.length) return;
    let cur = Math.max(1, ...steps.filter((s) => s.classList.contains("cur")).map((s) => +s.dataset.step));
    const progress = () => bar.style.setProperty("--kd-progress", ((cur - 1) / 2).toFixed(3));
    progress();
    let pending = null;
    const mo = new MutationObserver((recs) => {
      const shown = recs.map((r) => r.target).filter((el, i, a) => a.indexOf(el) === i && el.classList.contains("cur") && +el.dataset.step !== cur);
      if (!shown.length) return;
      const n = +shown[0].dataset.step, dir = n > cur ? 1 : -1;
      cur = n; progress();
      if (pending) cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        if (!document.body.classList.contains("steps")) return;
        steps.filter((s) => +s.dataset.step === n).forEach((el, i) => {
          el.animate(reduce() ? [{ opacity: 0 }, { opacity: 1 }]
            : [{ opacity: 0, transform: `translateX(${dir * 36}px)` }, { opacity: 1, transform: "none" }],
            { duration: 420, delay: i * 70, easing: ease, fill: "backwards" });
        });
        const crest = bar.querySelector('[aria-current="step"] span');
        if (crest && !reduce()) crest.animate([{ transform: "scale(.7) rotate(-8deg)" }, { transform: "scale(1.2) rotate(4deg)" }, { transform: "scale(1.12)" }], { duration: 480, easing: ease });
      });
    });
    steps.forEach((s) => mo.observe(s, { attributes: true, attributeFilter: ["class"] }));
  }

  // ---------- tap sparkles ----------
  function mountSparkles() {
    document.addEventListener("pointerdown", (e) => {
      if (reduce() || e.button > 0) return;
      const t = e.target.closest("button, a, summary, [role='tab'], .ctile, .ptile");
      if (!t || t.disabled) return;
      const s = document.createElement("span");
      s.className = "kd-spark"; s.style.left = e.clientX + "px"; s.style.top = e.clientY + "px";
      let html = "";
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5, d = 16 + Math.random() * 14;
        html += `<i style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px"></i>`;
      }
      s.innerHTML = html;
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 600);
    }, { passive: true });
  }

  // Dock / price-icon style being tried out: ?dock=a|b|c (remembered), default "a".
  function pickStyle() {
    let v = new URLSearchParams(location.search).get("dock");
    try { if (v) localStorage.setItem("kd-dock", v); else v = localStorage.getItem("kd-dock"); } catch (e) { /* no storage */ }
    document.documentElement.dataset.dock = /^[abc]$/.test(v || "") ? v : "a";
  }
  function mount() {
    pickStyle();
    if ((location.pathname.split("/").pop() || "index.html") === "index.html") document.body.classList.add("kd-home");
    mountSky();
    mountDock();
    mountSteps();
    mountSparkles();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
