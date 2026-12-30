// Home page banner extras (storybook look): she blinks, her heart cheek beats, her earring twinkles and the black cat peeks out.
// Hidden taps: her face (hearts), the crown (gems and coins), the cat ("meow!"). kingdom.js calls KDBanner(section) once the banner is on the page.
// The drawing uses the painting's own coordinates (1670 x 942). Its styles are in storybook.css under "banner extras".
window.KDBanner = (root) => {
  const NS = "http://www.w3.org/2000/svg", calm = matchMedia("(prefers-reduced-motion: reduce)");
  // Phones: the greeting sheet covers the bottom of the painting, so the cat, her bubble and the falling loot sit higher (matches .st-lift).
  const phone = matchMedia("(max-width: 600px)"), lift = () => (phone.matches ? 58 : 0);
  const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "st-fx"); svg.setAttribute("viewBox", "0 0 1670 942"); svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<defs>
      <clipPath id="stCatBody"><path d="M0 0H1254V800H890L850 818L815 838L808 870L812 954L835 973L850 1000L858 1030L862 1060V1085L857 1115L846 1140L833 1157L818 1168V1254H0z"/></clipPath>
      <clipPath id="stPoppies"><path d="M960 560H1330V870L1283 850L1285 841L1278 828L1262 819L1252 806L1238 800L1225 795L1208 793L1195 798L1180 798L1165 802L1155 812L1153 826L1160 837L1159 850L1150 851L1140 858L1132 871L1125 861L1120 850L1105 842L1090 825L1068 818L1045 818L1028 824L1010 826L997 836L996 850L960 880z"/></clipPath>
    </defs>
    <g class="st-lids" stroke="#6b3338" stroke-width="4" stroke-linecap="round"><g transform="translate(493 476.5) rotate(-14)"><ellipse rx="12.5" ry="16" fill="#fed2b8" stroke="none"/><path d="M-10-1Q0 9 10-1" fill="none"/></g><g transform="translate(575.5 452.5) rotate(-14)"><ellipse rx="10.5" ry="15" fill="#fed0b7" stroke="none"/><path d="M-8.5-1Q0 8 8.5-1" fill="none"/></g></g>
    <path class="st-cheek" fill="#fd8fa3" d="M479 504C474 499 463 502 463 510C463 518 474 521 485 523.5C493 516 497 508 495 502C492 495 482 495 479 504z"/>
    <g transform="translate(437 562) scale(1.1)"><path class="st-twinkle" fill="#fffdf2" d="M0-20C2.5-5 5-2.5 20 0C5 2.5 2.5 5 0 20C-2.5 5-5 2.5-20 0C-5-2.5-2.5-5 0-20z"/></g>
    <g clip-path="url(#stPoppies)"><g class="st-lift"><g class="st-cat"><g transform="translate(1012 684) scale(.205)"><g clip-path="url(#stCatBody)"><image href="images/story/cat.webp" width="1254" height="1254"/></g>
      <g class="st-catlids" fill="#6b4e5a" stroke="#4f2128" stroke-width="11" stroke-linecap="round"><ellipse cx="490" cy="630" rx="35" ry="54" stroke="none"/><path d="M460 636Q490 606 520 636" fill="none"/><ellipse cx="752" cy="626" rx="35" ry="54" stroke="none"/><path d="M722 632Q752 602 782 632" fill="none"/></g></g></g></g></g>
    <g class="st-bits"></g>
    <g class="st-hit" fill="transparent"><rect data-tap="face" x="420" y="370" width="210" height="190"/><rect data-tap="crown" x="940" y="60" width="180" height="145"/><rect data-tap="cat" x="1040" y="690" width="190" height="160"/></g>`;
  root.querySelector("img").after(svg);
  const bits = svg.querySelector(".st-bits"), lids = svg.querySelector(".st-lids");

  // One-off pieces, moved by a single frame loop through keyframes {at, x, y, r, s, o}; each is removed when it finishes.
  const lin = (t) => t, out = (t) => 1 - (1 - t) ** 3, live = new Set(); let raf = 0;
  function once(html, frames, dur, ease = lin, delay = 0) {
    const node = document.createElementNS(NS, "g"); node.innerHTML = html; node.setAttribute("opacity", 0); bits.append(node);
    frames = frames.reduce((a, f, i) => a.concat(i ? { ...a[i - 1], ...f } : { x: 0, y: 0, r: 0, s: 1, o: 1, ...f }), []);
    live.add({ node, frames, dur, ease, start: performance.now() + delay });
    if (!raf) raf = requestAnimationFrame(step);
  }
  function step(now) {
    raf = 0;
    live.forEach((t) => {
      if (now < t.start) return;
      const p = Math.min(1, (now - t.start) / t.dur), e = t.ease(p), f = t.frames; let i = 0; while (i < f.length - 2 && e > f[i + 1].at) i++;
      const a = f[i], b = f[i + 1], k = Math.min(1, Math.max(0, (e - a.at) / (b.at - a.at || 1))), v = (q) => a[q] + (b[q] - a[q]) * k;
      t.node.setAttribute("transform", `translate(${v("x").toFixed(1)} ${v("y").toFixed(1)}) rotate(${v("r").toFixed(1)}) scale(${v("s").toFixed(3)})`); t.node.setAttribute("opacity", v("o").toFixed(2));
      if (p >= 1) { live.delete(t); t.node.remove(); }
    });
    if (live.size) raf = requestAnimationFrame(step);
  }

  const LINE = 'stroke="#6b3a4e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const heart = (c) => `<path d="M0 14C-20 0-15-15-6-14Q-1-13 0-7Q1-13 6-14C15-15 20 0 0 14z" fill="${c}" ${LINE}/>`;
  const gem = (a, b) => `<path d="M-20-8L-11-20H11L20-8L0 20z" fill="${a}" ${LINE}/><path d="M-20-8H20M-7-8L0 20L7-8L0-20z" fill="${b}" stroke="#6b3a4e" stroke-width="1.5" stroke-linejoin="round"/>`;
  const coin = `<circle r="17" fill="#f6c552" ${LINE}/><circle r="10.5" fill="none" stroke="#c98a24" stroke-width="2.5"/>`;
  const loot = [gem("#b98be8", "#e2c8fb"), gem("#f490b2", "#ffd0df"), gem("#86b8f0", "#cfe5ff"), coin, coin];
  const taps = {
    face() {
      [0, 260].forEach((d) => { setTimeout(() => lids.classList.add("now"), d); setTimeout(() => lids.classList.remove("now"), d + 140); });
      if (calm.matches) return;
      for (let i = 0; i < 8; i++) { const x = 500 + R(-40, 90), sway = R(-50, 50);
        once(heart(pick(["#fd8fa3", "#f7a9c4", "#e4688a", "#c98be0"])), [{ at: 0, x, y: 470, s: .2, o: 0 }, { at: .15, y: 430, s: R(.8, 1.7), o: 1 }, { at: .6, x: x + sway, y: 290, r: sway / 3 }, { at: 1, x: x + sway * .3, y: R(120, 200), o: 0 }], R(1800, 2600), out, 200 + i * 120); }
    },
    crown() {
      if (calm.matches || live.size > 90) return;
      for (let i = 0; i < 38; i++) { const land = R(790, 915) - lift();
        once(pick(loot), [{ at: 0, x: R(40, 1630), y: -40, s: R(.8, 1.5), r: R(-200, 200) }, { at: .68, y: land, r: 0 }, { at: .8, y: land - 46, r: 12 }, { at: .92, y: land, r: 0 }, { at: 1, y: land, o: 0 }], R(1500, 2300), lin, R(0, 1500)); }
    },
    cat() {
      if (svg.classList.contains("pop")) return;
      const up = lift(); svg.classList.add("pop"); setTimeout(() => svg.classList.remove("pop"), 3600);
      once(`<path d="M-72-36H72Q92-36 92-16V14Q92 34 72 34H-44L-76 54L-68 34H-72Q-92 34-92 14V-16Q-92-36-72-36z" fill="#fffaf0" ${LINE}/><text y="12" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="42" font-weight="700" fill="#6b3a90">meow!</text>`,
        [{ at: 0, x: 1232, y: 716 - up, s: .2, o: 0 }, { at: .07, x: 1272, y: 676 - up, s: 1.12, o: 1 }, { at: .11, s: 1 }, { at: .9 }, { at: 1, s: .7, o: 0 }], 2500, lin, 420);
      if (calm.matches) return;
      for (let i = 0; i < 4; i++) { const x = 1140 + R(-60, 50); once(heart(pick(["#fd8fa3", "#c98be0"])), [{ at: 0, x, y: 718 - up, s: .3, o: 0 }, { at: .2, s: R(.7, 1.1), o: 1 }, { at: 1, x: x + R(-40, 40), y: R(530, 610) - up, o: 0 }], 1700, out, 700 + i * 220); }
    },
  };
  svg.addEventListener("click", (e) => { const k = e.target.dataset.tap; if (k) taps[k](); });
};
