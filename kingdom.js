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

  // ---------- the scene: line-art castle among mountains at sunrise ----------
  // Drawn in an 800×600 box anchored bottom-centre. The sun group (.kd-sun) sits behind the mountains;
  // CSS moves it down by (1 - --sun), so it rises as --sun goes from 0 to 1.
  function skySVG() {
    const L = 'stroke="#c4603f" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"';
    // Pines: three full tiers with drooping edges on a little trunk, the side away from the sun in shadow.
    const pine = (x, y, h) => {
      const f = (n) => +n.toFixed(1), top = y - h;
      const P = (dx, dy) => `${f(x + dx * h)} ${f(top + dy * h)}`;
      // one side of the tree, top to bottom: tier tip, then a sagging curve in to the notch under it
      const TIERS = [[0.24, 0.36, 0.12, 0.31], [0.34, 0.64, 0.17, 0.58], [0.44, 0.92]];
      const side = (s) => TIERS.map(([a, b, c, d]) => `L${P(s * a, b)}` + (c == null ? "" : `Q${P(s * (a + c) / 2, Math.max(b, d) + 0.03)} ${P(s * c, d)}`)).join("");
      const flip = (s) => { // the same side drawn bottom to top, for closing the outline
        const out = [];
        for (let i = TIERS.length - 1; i >= 0; i--) {
          const [a, b, c, d] = TIERS[i];
          if (c != null) out.push(`L${P(s * c, d)}Q${P(s * (a + c) / 2, Math.max(b, d) + 0.03)} ${P(s * a, b)}`);
          else out.push(`L${P(s * a, b)}`);
        }
        return out.join("");
      };
      const body = `M${P(0, 0)}${side(1)}Q${P(0, 0.97)} ${flip(-1).slice(1)}z`;
      const s = x < 545 ? -1 : 1; // shadow on the side away from the sun
      return `<path d="M${P(-0.05, 0.9)}V${f(y)}h${f(0.1 * h)}V${f(top + 0.9 * h)}" fill="#eaa883"/>` +
        `<path d="${body}" fill="#fde7d0" stroke="none"/>` +
        `<path d="M${P(0, 0)}${side(s)}Q${P(s * 0.22, 0.95)} ${P(0, 0.94)}z" fill="#f8d2b0" stroke="none"/>` +
        `<path d="${body}" fill="none"/>`;
    };
    const pines = (list) => list.map(([x, y, h]) => pine(x, y, h)).join("");
    // Battlement blocks: n blocks of size w spread evenly so the first and last sit flush with the wall's edges (width W).
    const merlons = (x, y, n, w, W) => Array.from({ length: n }, (_, i) => `<rect x="${+(x + i * (W - w) / (n - 1)).toFixed(2)}" y="${y - w}" width="${w}" height="${w}" fill="#fff6ea"/>`).join("");
    const win = (x, y) => `<path d="M${x} ${y + 9}v-6a3 3 0 016 0v6z" fill="#ffd98a"/>`;
    const flag = (x, y) => `<path d="M${x} ${y}v-16"/><path class="kd-flag" d="M${x} ${y - 16}h14l-3.5 4 3.5 4H${x}z" fill="#ee6c4d"/>`;
    const cloud = (x, y, s) => `<g class="kd-cloud"><path transform="translate(${x} ${y}) scale(${s})" d="M0 20h70c8 0 12-6 8-12-3-5-10-6-14-3-2-8-12-12-20-8-4-6-14-7-19-1-5-1-12 2-12 8-6 0-9 4-7 9 1 4 4 7 8 7z" fill="#fff8ee"/></g>`;
    const bird = (x, y, s) => `<path class="kd-bird" d="M${x - 7 * s} ${y}q${3.5 * s} ${-4 * s} ${7 * s} 0q${3.5 * s} ${-4 * s} ${7 * s} 0" fill="none"/>`;
    // A mountain range from its ridge points (left to right): the fill, the face turned away from the sun
    // in shadow, snow on the taller peaks, then the outline on top.
    const SUN_X = 545;
    const range = (pts, o) => {
      const ln = pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
      const at = (a, b, t) => [+(a[0] + (b[0] - a[0]) * t).toFixed(1), +(a[1] + (b[1] - a[1]) * t).toFixed(1)];
      const poly = (ps) => "M" + ps.map((p) => p.join(" ")).join("L") + "z";
      let shade = "", snow = "";
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i], l = pts[i - 1], r = pts[i + 1];
        if (!(p[1] < l[1] && p[1] < r[1])) continue;
        const v = p[0] < SUN_X ? l : r; // shadow side
        shade += poly([p, v, [+(p[0] + (v[0] - p[0]) * 0.3).toFixed(1), Math.min(600, v[1] + 34)]]);
        const rise = Math.min(l[1], r[1]) - p[1];
        if (o.snow && rise >= o.snow) {
          const L = at(p, l, Math.min(0.62, 66 / (l[1] - p[1]))), R = at(p, r, Math.min(0.62, 66 / (r[1] - p[1])));
          const m1 = [+((L[0] + p[0]) / 2).toFixed(1), L[1] + 13], m3 = [+((R[0] + p[0]) / 2).toFixed(1), R[1] + 13];
          snow += poly([p, R, m3, [p[0], Math.round((L[1] + R[1]) / 2 - 12)], m1, L]);
        }
      }
      return `<path d="${ln}V600H${pts[0][0]}z" fill="${o.fill}" stroke="none"/>` +
        (shade ? `<path d="${shade}" fill="${o.shade}" stroke="none"/>` : "") +
        `<path d="${ln}" fill="none"${o.line ? ` stroke-opacity="${o.line}"` : ""}/>` +
        (snow ? `<path d="${snow}" fill="#fffaf3" stroke-opacity=".7"/>` : "");
    };
    // Wide screens see past the 800-wide centre: mirrored copies of the ranges, pines and ground fill x -800..1600.
    const ridge = "      " +
      // far: low, pale and hazy, peeking out behind everything
      range([[0, 352], [38, 326], [72, 340], [112, 296], [150, 324], [196, 282], [236, 312], [272, 298], [312, 332], [352, 306], [392, 280], [430, 306], [468, 292], [508, 318], [548, 288], [592, 314], [632, 296], [680, 326], [722, 300], [762, 318], [800, 306]], { fill: "#fdebdc", shade: "#fbe2cc", line: ".3" }) +
      // middle: the old ridge, now with shadowed faces and a little snow
      range([[0, 430], [55, 360], [95, 395], [150, 316], [200, 375], [240, 345], [300, 400], [360, 362], [400, 395], [450, 352], [510, 400], [560, 326], [620, 385], [670, 344], [720, 380], [765, 332], [800, 360]], { fill: "#fde3c9", shade: "#f9d3b1", snow: 42, line: ".8" }) +
      // near: the two big peaks either side of the castle
      range([[0, 385], [70, 300], [115, 345], [185, 238], [250, 350], [300, 320], [375, 460]], { fill: "#fbd6b6", shade: "#f7c9a4", snow: 40 }) +
      range([[425, 460], [500, 320], [550, 345], [615, 228], [690, 330], [735, 288], [800, 370]], { fill: "#fbd6b6", shade: "#f7c9a4", snow: 40 }) + "\n";
    const front = `      ${pines([[12, 478, 40], [44, 470, 50], [78, 482, 38], [108, 466, 54], [140, 478, 44]])}${pines([[660, 478, 44], [692, 466, 54], [722, 482, 38], [756, 470, 50], [788, 478, 40]])}
      ${pines([[180, 498, 34], [208, 492, 40], [238, 484, 48], [266, 476, 58], [292, 486, 44]])}${pines([[508, 486, 44], [534, 476, 58], [562, 484, 48], [592, 492, 40], [620, 498, 34]])}
      ${pines([[24, 520, 34], [62, 512, 42], [100, 522, 44], [150, 510, 44], [178, 502, 52], [206, 516, 38], [234, 500, 58], [264, 512, 46], [292, 504, 50], [318, 518, 36]])}
      ${pines([[482, 518, 36], [508, 504, 50], [536, 512, 46], [566, 500, 58], [594, 516, 38], [622, 502, 52], [650, 510, 44], [700, 522, 44], [738, 512, 42], [776, 520, 34]])}
      <path d="M0 600V552C130 530 250 570 400 556S650 528 800 550V600z" fill="#fdf1e4" stroke="none"/><path d="M0 552C130 530 250 570 400 556S650 528 800 550" fill="none"/>
`;
    return `<svg viewBox="-800 0 2400 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><radialGradient id="kdDomeFill" cx=".5" cy="1" r="1"><stop offset=".55" stop-color="#fff" stop-opacity=".12"/><stop offset=".92" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></radialGradient></defs><g ${L}>
      <g class="kd-sun">
        <circle cx="545" cy="262" r="205" fill="none" stroke-opacity=".18"/>
        <circle cx="545" cy="262" r="150" fill="none" stroke-opacity=".25"/>
        <circle cx="545" cy="262" r="105" fill="#fff1d6" fill-opacity=".6" stroke-opacity=".3"/>
        <circle cx="545" cy="262" r="70" fill="#ffd98a" stroke="none"/>
      </g>
      ${cloud(90, 215, 1.1)}${cloud(600, 196, 0.9)}${cloud(462, 240, 0.65)}
      ${bird(250, 222, 1)}${bird(276, 212, 0.8)}${bird(560, 172, 0.9)}
      <g transform="matrix(-1 0 0 1 0 0)">${ridge}${front}</g><g transform="matrix(-1 0 0 1 1600 0)">${ridge}${front}</g>
${ridge}      <path d="M230 600C280 480 520 480 570 600z" fill="#feead6"/>
      <g class="kd-keep">
        <path d="M298 496h204" stroke-opacity=".5"/>
        <rect x="362" y="358" width="76" height="90" fill="#fff6ea"/>${merlons(362, 358, 2, 7.6, 20.1)}${merlons(417.9, 358, 2, 7.6, 20.1)}
        <path d="M412 358v90" stroke-opacity=".2"/><rect x="412.6" y="358.6" width="24.8" height="88.8" fill="#fbe6d2" stroke="none"/>
        <rect x="387" y="296" width="26" height="62" fill="#fff6ea"/><rect x="404" y="296.6" width="8.4" height="60.8" fill="#fbe6d2" stroke="none"/>
        <path d="M380 298q20 7 40 0l-20-50z" fill="#f7a77f"/><path d="M400 248l9 52" stroke-opacity=".45"/>
        <rect x="340" y="372" width="22" height="76" fill="#fff6ea"/><rect x="438" y="372" width="22" height="76" fill="#fff6ea"/>
        <path d="M334 374q17 6 34 0l-17-44z" fill="#f7a77f"/><path d="M432 374q17 6 34 0l-17-44z" fill="#f7a77f"/>
        <rect x="318" y="446" width="164" height="50" fill="#fff6ea"/>${merlons(318, 446, 10, 8.2, 164)}
        <rect x="298" y="392" width="34" height="104" fill="#fff6ea"/><rect x="468" y="392" width="34" height="104" fill="#fff6ea"/>
        <rect x="320.6" y="392.6" width="10.8" height="102.8" fill="#fbe6d2" stroke="none"/><rect x="490.6" y="392.6" width="10.8" height="102.8" fill="#fbe6d2" stroke="none"/>
        <path d="M292 394q23 9 46 0l-23-62z" fill="#f7a77f"/><path d="M462 394q23 9 46 0l-23-62z" fill="#f7a77f"/>
        <path d="M315 332l8 60M485 332l8 60M351 330l6 42M449 330l6 42" stroke-opacity=".45"/>
        <path d="M298 406q17 5 34 0M468 406q17 5 34 0" fill="none" stroke-opacity=".4"/>
        ${flag(315, 332)}${flag(485, 332)}${flag(400, 248)}
        <path d="M310 420v-7a5 5 0 0110 0v7zM480 420v-7a5 5 0 0110 0v7zM310 456v-7a5 5 0 0110 0v7zM480 456v-7a5 5 0 0110 0v7z" fill="#ffd98a"/>
        <path d="M347 400v-6a4 4 0 018 0v6zM445 400v-6a4 4 0 018 0v6zM396 330v-8a4 4 0 018 0v8z" fill="#ffd98a"/>
        <circle cx="400" cy="384" r="8" fill="#ffd98a"/><path d="M400 376v16M392 384h16" stroke-opacity=".55"/>
        <path d="M372 412v-8a5 5 0 0110 0v8zM418 412v-8a5 5 0 0110 0v8z" fill="#ffd98a"/>
        <path d="M368 420h18v14l-9-5-9 5zM414 420h18v14l-9-5-9 5z" fill="#ee6c4d"/>
        <rect x="378" y="452" width="44" height="44" fill="#fff6ea"/>${merlons(378, 452, 3, 7.6, 44)}
        <path d="M386 496v-20a14 14 0 0128 0v20z" fill="#f28a63"/><path d="M393 496v-24M400 496v-26M407 496v-24M388 480h24M387 488h26" stroke-opacity=".55"/>
        <path d="M328 464h10M346 476h12M444 466h12M464 478h10M330 486h8M454 488h10M370 386h8M422 432h10M366 436h8" stroke-opacity=".3"/>
      </g>
      <g class="kd-dome" stroke="#fff">
        <path d="M236 506A164 296 0 0 1 564 506Z" fill="url(#kdDomeFill)" stroke-width="2.5"/>
        <path class="kd-dome-glint" d="M272 470A132 256 0 0 1 372 244" fill="none" stroke-width="3" stroke-opacity=".9"/>
        <path d="M258 506A142 170 0 0 1 542 506M282 506A118 66 0 0 1 518 506" fill="none" stroke-opacity=".45" stroke-dasharray="3 7"/>
        <path class="kd-dome-ring" d="M236 506A164 296 0 0 1 564 506" fill="none" stroke-width="2"/>
      </g>
${front}      <path d="M380 556c8 14 10 28 6 44M414 556c4 14 6 28 14 44" stroke-opacity=".5" fill="none"/>
    </g></svg>`;
  }
  // Event pages: a low band of rolling line-art hills with small pines and a far-off castle, calm behind the titles.
  function hillsSVG() {
    const L = 'stroke="#c4603f" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"';
    const pine = (x, y, h) => `<path d="M${x} ${y - h}l${-h * 0.32} ${h * 0.55}h${h * 0.16}l${-h * 0.22} ${h * 0.45}h${h * 0.76}l${-h * 0.22} ${-h * 0.45}h${h * 0.16}z" fill="#fde7d0"/>`;
    const pines = (list) => list.map(([x, y, h]) => pine(x, y, h)).join("");
    // Tiles of the 1600-wide band, every other one mirrored so edges meet, so wide screens see more hills instead of zooming in.
    const tile = `      <path d="M0 120C160 70 300 80 420 104S700 60 860 84 1160 50 1300 78 1520 70 1600 86V220H0z" fill="#fde3c9" stroke="none"/><path d="M0 120C160 70 300 80 420 104S700 60 860 84 1160 50 1300 78 1520 70 1600 86" fill="none"/>
      <path d="M0 150C200 110 380 120 560 142S900 112 1080 130 1400 108 1600 128V220H0z" fill="#fbd6b6" stroke="none"/><path d="M0 150C200 110 380 120 560 142S900 112 1080 130 1400 108 1600 128" fill="none"/>
      <path d="M0 186C240 160 480 168 720 182S1180 160 1600 176V220H0z" fill="#feead6" stroke="none"/><path d="M0 186C240 160 480 168 720 182S1180 160 1600 176" fill="none"/>
      ${pines([[90, 152, 34], [118, 148, 44], [146, 154, 30], [470, 142, 32], [498, 138, 42], [980, 132, 30], [1008, 128, 40], [1036, 134, 28], [1380, 120, 34], [1408, 116, 44], [1436, 122, 30]])}
      ${pines([[300, 182, 30], [326, 178, 38], [760, 184, 28], [1220, 170, 34], [1248, 166, 42], [1540, 176, 30]])}`;
    const tiles = [-3, -2, -1, 0, 1, 2, 3].map((k) => `<g transform="${k % 2 ? `matrix(-1 0 0 1 ${1600 * (k + 1)} 0)` : `translate(${1600 * k} 0)`}">${tile}</g>`).join("");
    return `<svg class="kd-hills" viewBox="-4800 0 11200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g ${L}>
      ${tiles}
      <g transform="translate(1180 46)"><rect x="0" y="22" width="44" height="20" fill="#fff6ea"/><rect x="6" y="6" width="9" height="36" fill="#fff6ea"/><rect x="29" y="6" width="9" height="36" fill="#fff6ea"/><path d="M3 7l7-14 7 14zM26 7l7-14 7 14z" fill="#f7a77f"/><path d="M33-7v-8"/><path class="kd-flag" d="M33-15h8l-2 2.5 2 2.5h-8z" fill="#ee6c4d"/></g>
    </g></svg>`;
  }
  // Storybook look (storybook.css, pages with <body class="story">): the painted banner on the home page,
  // and its castle behind each event page's title. Replaces the line-art scene; the page's own markup is unchanged.
  function mountStory(main, board) {
    const petals = `<span class="st-petals" aria-hidden="true">${"<i></i>".repeat(9)}</span>`;
    if (document.body.classList.contains("kd-home")) {
      const head = document.querySelector(".page-head"), hour = new Date().getHours();
      const day = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
      head.innerHTML = `<span class="st-eyebrow">#1584 · ${day} UTC</span><h1>Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, Governor</h1><p class="st-sub">Know what a pack is worth before you buy it.</p>`;
      const w = document.createElement("section");
      w.className = "st-welcome"; w.setAttribute("aria-label", "Welcome");
      w.innerHTML = `<img src="images/story/banner.webp" srcset="images/story/banner-small.webp 900w, images/story/banner.webp 1670w" sizes="(max-width: 900px) 100vw, 1200px" width="1670" height="942" alt="Mira's KS Value Sim: a red-haired witch in a purple hat resting in a flower meadow, looking out at a castle">${petals}`;
      if (window.KDBanner) window.KDBanner(w);
      // Until the painting arrives, its space shimmers and the extras drawn on top of it stay hidden.
      const pic = w.querySelector("img");
      if (!pic.complete) { w.classList.add("sk-tile", "is-loading"); ["load", "error"].forEach((n) => pic.addEventListener(n, () => w.classList.remove("sk-tile", "is-loading"), { once: true })); }
      // Two columns like the Value Guide's dashboard: banner and event calendar on the left, event tiers on the right, shortcuts across the full width below.
      const top = document.querySelector(".duo-top"), quick = document.querySelector(".hero");
      const cols = document.createElement("div"), left = document.createElement("div");
      cols.className = "st-cols"; left.className = "st-main";
      quick.before(cols);
      const tierCard = document.getElementById("tierCard"), calCard = document.getElementById("calCard"), right = document.createElement("div");
      left.append(calCard); right.className = "st-right"; tierCard.classList.add("st-side"); right.append(tierCard); cols.append(left, right, quick); top.remove();
      // Phones show the banner above the greeting, so it sits outside the columns there.
      const phone = matchMedia("(max-width: 900px)"), place = () => (phone.matches ? head.after(w) : left.prepend(w));
      place(); phone.addEventListener("change", place);
      document.querySelectorAll(".hero h2, .hero > div > p, .hero-kicker").forEach((el) => { el.hidden = true; });
      const hero = document.querySelector(".hero"); if (hero) { hero.removeAttribute("aria-labelledby"); hero.setAttribute("aria-label", "Simulators"); }
      return;
    }
    const sky = document.createElement("div");
    sky.className = "kd-sky st-sky"; sky.setAttribute("aria-hidden", "true"); sky.innerHTML = petals;
    main.prepend(sky);
    // The picture card ends just above the steps, and grows when "How this event works" is opened.
    const size = () => sky.style.setProperty("--kd-sky-h", Math.round(board.getBoundingClientRect().top - main.getBoundingClientRect().top - sky.offsetTop) + "px");
    size();
    if ("ResizeObserver" in window) { const ro = new ResizeObserver(size); document.querySelectorAll(".page-head, .sub-head").forEach((el) => ro.observe(el)); ro.observe(main); }
    addEventListener("load", size);
    if (document.fonts) document.fonts.ready.then(size);
  }
  function mountSky() {
    const main = document.querySelector("main"), board = document.querySelector(".board");
    if (!main || !board || main.querySelector(".kd-sky")) return;
    if (document.body.classList.contains("story")) { mountStory(main, board); return; }
    const sky = document.createElement("div");
    sky.className = "kd-sky"; sky.setAttribute("aria-hidden", "true");
    sky.innerHTML = document.body.classList.contains("kd-home") ? skySVG() : hillsSVG();
    main.prepend(sky);
    const home = document.body.classList.contains("kd-home");
    if (home) {
      // The home page's headline moves up into the scene; the hero card keeps the shortcuts.
      const head = document.querySelector(".page-head"), h2 = document.querySelector(".hero h2"), p = document.querySelector(".hero > div > p");
      const brand = document.createElement("div"); brand.className = "kd-brand";
      head.querySelectorAll("h1, .count").forEach((el) => brand.appendChild(el));
      head.appendChild(brand);
      // Third line of the wordmark: "made for #1584 · today's date" (UTC, the game's server time).
      const count = brand.querySelector(".count");
      if (count) { const d = document.createElement("span"); d.className = "kd-date"; d.textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(",", ""); count.append(" · ", d); }
      if (h2) { h2.closest(".hero").setAttribute("aria-label", "Simulators"); h2.hidden = true; }
      const k = document.querySelector(".hero-kicker"); if (k) k.style.display = "none";
      // Extra drifting clouds fill the wide sky on desktop (CSS hides them on phones).
      const puff = '<svg viewBox="0 0 92 30"><path d="M10 27h70c8 0 12-6 8-12-3-5-10-6-14-3-2-8-12-12-20-8-4-6-14-7-19-1-5-1-12 2-12 8-6 0-9 4-7 9 1 4 4 7 8 7z" fill="#fff8ee" stroke="#c4603f" stroke-width="1.3" stroke-linejoin="round"/><path d="M2 27h8" stroke="#c4603f" stroke-width="1.3" stroke-linecap="round"/></svg>';
      const clouds = document.createElement("div"); clouds.className = "kd-clouds";
      [[3, 9, 130, -1], [8, 28, 84, -1], [13, 5, 70, -1], [6, 40, 96, -1], [79, 9, 90, 1], [83, 23, 136, 1], [93, 14, 66, 1], [88, 39, 84, 1]]
        .forEach(([x, y, w, side], i) => { const c = document.createElement("i"); c.className = "d"; c.innerHTML = puff; c.style.cssText = `left:${x}%;top:${y}%;width:${w}px;--side:${side};--d:${22 + i * 3}s`; clouds.appendChild(c); });
      // Phones get their own set, filling the sky between the wordmark and the castle.
      [[-6, 40, 104, -1], [74, 42, 92, 1], [36, 49, 62, 1], [86, 53, 66, 1], [4, 52, 58, -1], [6, 6, 84, -1], [68, 4.5, 100, 1], [20, 10, 50, -1]]
        .forEach(([x, y, w, side], i) => { const c = document.createElement("i"); c.className = "m"; c.innerHTML = puff; c.style.cssText = `left:${x}%;top:${y}%;width:${w}px;--side:${side};--d:${18 + i * 4}s`; clouds.appendChild(c); });
      // Flapping birds glide slowly across, on every screen size.
      const wing = '<svg viewBox="0 0 24 12"><path class="kd-wing" d="M1 8q5.5-7 11 0q5.5-7 11 0" fill="none" stroke="#c4603f" stroke-width="1.5" stroke-linecap="round"/></svg>';
      [[22, 44, 20], [29, 42.5, 15], [60, 49, 18], [66, 47.5, 13], [46, 55, 14], [80, 37, 12], [30, 8.5, 16], [36, 7, 12], [86, 10, 13]]
        .forEach(([x, y, w], i) => { const b = document.createElement("i"); b.className = "kd-fly"; b.innerHTML = wing; b.style.cssText = `left:${x}%;top:${y}%;width:${w}px;--f:${(0.5 + (i % 3) * 0.12).toFixed(2)}s;--g:${14 + i * 3}s;animation-delay:${-i * 2.3}s`; clouds.appendChild(b); });
      sky.appendChild(clouds);
      // The sun starts low and rises as the page scrolls up.
      let raf = 0;
      const rise = () => { raf = 0; const v = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.36))); sky.style.setProperty("--sun", reduce() ? 1 : v.toFixed(3));
        // The title cloud dissipates as you scroll down.
        main.style.setProperty("--fade", Math.min(1, Math.max(0, scrollY / (innerHeight * 0.28))).toFixed(3)); };
      addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(rise); }, { passive: true });
      rise();
      // Phones: keep the scene below the headline text, so short screens get a taller sky instead of overlap.
      const fit = () => {
        if (innerWidth >= 900) { main.style.removeProperty("--kd-home-sky"); main.style.removeProperty("--kd-home-head"); return; }
        const last = head.querySelector(".kd-brand") || head; const top = main.getBoundingClientRect().top;
        const text = last.getBoundingClientRect().bottom - top, base = innerHeight * 0.8;
        const svgH = Math.min(base, innerWidth * 1.25), sky = Math.max(base, text + svgH * 0.72 + 12);
        main.style.setProperty("--kd-home-sky", Math.round(sky) + "px");
        main.style.setProperty("--kd-home-head", Math.round(sky - innerHeight * 0.08) + "px");
      };
      fit(); addEventListener("resize", fit);
      return;
    }
    // Event pages: a few drifting clouds and flapping birds up in the sky, clear of the title on the left.
    {
      const puff = '<svg viewBox="0 0 92 30"><path d="M10 27h70c8 0 12-6 8-12-3-5-10-6-14-3-2-8-12-12-20-8-4-6-14-7-19-1-5-1-12 2-12 8-6 0-9 4-7 9 1 4 4 7 8 7z" fill="#fff8ee" stroke="#c4603f" stroke-width="1.3" stroke-linejoin="round"/><path d="M2 27h8" stroke="#c4603f" stroke-width="1.3" stroke-linecap="round"/></svg>';
      const wing = '<svg viewBox="0 0 24 12"><path class="kd-wing" d="M1 8q5.5-7 11 0q5.5-7 11 0" fill="none" stroke="#c4603f" stroke-width="1.5" stroke-linecap="round"/></svg>';
      const layer = document.createElement("div"); layer.className = "kd-clouds kd-ev-sky";
      // Clouds and birds float in the strip just above the hills (measured from the bottom), plus one up in the corner.
      const at = (x, y) => (y < 0 ? `left:${x}%;top:${-y}%;` : `left:${x}%;bottom:${y}px;`);
      [[56, 166, 76], [84, 142, 52], [86, -4, 44]].forEach(([x, y, w], i) => { const c = document.createElement("i"); c.innerHTML = puff; c.style.cssText = `${at(x, y)}width:${w}px;--d:${20 + i * 5}s`; layer.appendChild(c); });
      [[52, 150, 14], [57, 157, 10], [77, 186, 12]].forEach(([x, y, w], i) => { const b = document.createElement("i"); b.className = "kd-fly"; b.innerHTML = wing; b.style.cssText = `${at(x, y)}width:${w}px;--f:${(0.5 + i * 0.1).toFixed(2)}s;--g:${15 + i * 4}s;animation-delay:${-i * 2}s`; layer.appendChild(b); });
      sky.appendChild(layer);
    }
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
      `<a href="${guide}" target="_blank" rel="noopener" class="kd-ext" aria-label="Values: Mira's Master Value Guide (opens another site)">${ico("scroll")}<span>Values<svg class="kd-ext-ico" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h5v5M9.5 2.5l-6 6"/></svg></span></a>`;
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
        const n = rows.filter((r) => r.view && r.st.state === "active").length, b = dock.querySelector(".kd-badge");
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

  // Easter egg: tap the castle and a white half-dome force field rises around it. Tap again to drop it.
  // A volley of arrows at the raised shield: each one flies in, strikes the dome with a ripple, and glances off.
  // The dome is the top half of an ellipse centred (400, 506), radii 164 × 296, in the scene's coordinates.
  // Pieces go straight into the scene with the kd-arrow class, and one frame loop moves them all by setting their
  // transform attribute (plain SVG attributes, so it behaves the same in every browser).
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, html) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (html) n.innerHTML = html; return n; };
  const ARROW = '<path d="M-34 0H-2" stroke="#8a4a2e" stroke-width="1.8"/><path d="M1 0l-9-4.2v8.4z" fill="#6b4434" stroke="#6b4434" stroke-width="1"/>' +
    '<path d="M-34 0l-6-4.5M-34 0l-6 4.5M-29 0l-6-4.5M-29 0l-6 4.5" stroke="#ee6c4d" stroke-width="1.6"/>';
  const BIT = { class: "kd-arrow", fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
  const EASE = { flight: (t) => 0.55 * t + 0.45 * t * t, out: (t) => 1 - (1 - t) ** 3, fall: (t) => t * t };
  const tweens = new Set();
  let tweenRaf = 0, volleyId = 0;
  // Move a piece through keyframes [{at, x, y, r, s, o}] (at: 0..1) over dur ms; resolves when done.
  function tween(node, frames, dur, ease) {
    // A keyframe that leaves out a value keeps the one before it (so a fade-only frame doesn't reset the position).
    frames = frames.reduce((all, f, i) => all.concat(i ? { ...all[i - 1], ...f } : f), []);
    return new Promise((done) => {
      tweens.add({ node, frames, dur, ease, start: performance.now(), done });
      if (!tweenRaf) tweenRaf = requestAnimationFrame(stepTweens);
    });
  }
  function stepTweens(now) {
    tweenRaf = 0;
    tweens.forEach((tw) => {
      if (!tw.node.isConnected) { tweens.delete(tw); return; }
      const p = Math.min(1, (now - tw.start) / tw.dur), e = tw.ease(p), f = tw.frames;
      let i = 0; while (i < f.length - 2 && e > f[i + 1].at) i++;
      const a = f[i], b = f[i + 1], k = b.at > a.at ? Math.min(1, Math.max(0, (e - a.at) / (b.at - a.at))) : 1;
      const v = (key, d) => { const x = a[key] ?? d, y = b[key] ?? x; return x + (y - x) * k; };
      tw.node.setAttribute("transform", `translate(${v("x", 0).toFixed(1)} ${v("y", 0).toFixed(1)}) rotate(${v("r", 0).toFixed(1)}) scale(${v("s", 1).toFixed(3)})`);
      tw.node.setAttribute("opacity", v("o", 1).toFixed(2));
      if (p >= 1) { tweens.delete(tw); tw.done(); }
    });
    if (tweens.size) tweenRaf = requestAnimationFrame(stepTweens);
  }
  function volley(sky) {
    const svg = sky.querySelector("svg");
    stopVolley(sky);
    if (!svg || reduce()) return;
    const id = volleyId, live = () => id === volleyId && svg.isConnected;
    const rand = (a, b) => a + Math.random() * (b - a);
    const shoot = () => {
      if (!live()) return;
      const side = Math.random() < 0.5 ? -1 : 1; // -1: from the left
      const t = (side < 0 ? rand(100, 162) : rand(18, 80)) * Math.PI / 180;
      const hx = 400 + 164 * Math.cos(t), hy = 506 - 296 * Math.sin(t);
      const sx = hx + side * rand(360, 520), sy = hy - rand(110, 260);
      const r = Math.atan2(hy - sy, hx - sx) * 180 / Math.PI;
      const a = el("g", { ...BIT, opacity: 0 }, ARROW);
      svg.appendChild(a);
      // Fades in over the first stretch of its flight, already moving.
      tween(a, [{ at: 0, x: sx, y: sy, r, o: 0 }, { at: 0.12, x: sx + (hx - sx) * 0.12, y: sy + (hy - sy) * 0.12, o: 1 }, { at: 1, x: hx, y: hy, r, o: 1 }], rand(420, 560), EASE.flight).then(() => {
        if (!live()) return;
        // Impact: a ring spreading on the dome's surface, and a quick white spark.
        const tilt = 90 - t * 180 / Math.PI;
        const ring = el("ellipse", { ...BIT, rx: 9, ry: 5, stroke: "#fff", "stroke-width": 2.2 });
        const spark = el("path", { ...BIT, d: "M0-9v-6M7-6l4-4M-7-6l-4-4M9 0h6M-9 0h-6", stroke: "#fff", "stroke-width": 1.8 });
        svg.append(ring, spark);
        tween(ring, [{ at: 0, x: hx, y: hy, r: tilt, s: 0.3, o: 1 }, { at: 1, s: 2.4, o: 0 }], 520, EASE.out).then(() => ring.remove());
        tween(spark, [{ at: 0, x: hx, y: hy, r: tilt, s: 0.5, o: 1 }, { at: 1, s: 1.3, o: 0 }], 300, EASE.out).then(() => spark.remove());
        // The arrow glances off: kicked back out (away from the dome) and up a little, then tumbles down and fades.
        tween(a, [{ at: 0, x: hx, y: hy, r, o: 1 }, { at: 0.2, x: hx + side * rand(10, 18), y: hy - rand(8, 16), r: r - side * 60 },
          { at: 1, x: hx + side * rand(26, 48), y: hy + rand(70, 110), r: r - side * rand(160, 260), o: 0 }], rand(560, 720), EASE.fall).then(() => a.remove());
      });
    };
    // Starts once the dome is up; arrows come in waves so it reads as a barrage.
    for (let i = 0; i < 20; i++) setTimeout(shoot, 850 + i * 120 + (i % 5) * 40 + Math.random() * 140);
  }
  function stopVolley(sky) { volleyId++; sky.querySelectorAll(".kd-arrow").forEach((n) => n.remove()); }

  function mountShield() {
    const skip = "a, button, input, select, textarea, label, summary, [role=button], .board, .wish-pill, .kd-dock, .ksn, .ksn-evpop, .kd-brand";
    let timer = 0;
    document.addEventListener("click", (e) => {
      const keep = document.querySelector(".kd-keep"), sky = document.querySelector(".kd-sky");
      if (!keep || !sky || e.target.closest(skip)) return;
      const r = keep.getBoundingClientRect();
      if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return;
      const on = !sky.classList.contains("kd-shield");
      sky.classList.remove("kd-shield", "kd-shield-off"); void sky.offsetWidth;
      sky.classList.add(on ? "kd-shield" : "kd-shield-off");
      clearTimeout(timer);
      if (on) volley(sky); else stopVolley(sky);
      if (on) timer = setTimeout(() => { sky.classList.remove("kd-shield"); sky.classList.add("kd-shield-off"); stopVolley(sky); }, 6000);
    });
  }

  // Goal tabs: a small "or" between the options, so it reads as pick one.
  function mountTabOr() {
    document.querySelectorAll(".goal-tabs").forEach((bar) => {
      [...bar.querySelectorAll(":scope > button")].slice(1).forEach((b) => {
        if (b.previousElementSibling && b.previousElementSibling.classList.contains("tab-or")) return;
        const s = document.createElement("span");
        s.className = "tab-or"; s.setAttribute("aria-hidden", "true"); s.textContent = "or";
        bar.insertBefore(s, b);
      });
    });
  }

  function mount() {
    mountTabOr();
    if ((location.pathname.split("/").pop() || "index.html") === "index.html") document.body.classList.add("kd-home");
    mountSky();
    mountDock();
    mountSteps();
    mountSparkles();
    mountShield();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
