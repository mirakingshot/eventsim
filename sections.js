// Mobile section jumper: a small floating button that lists the page's sections.
// Include with <script src="sections.js"></script>. Every element with a data-jump="Label"
// attribute becomes an entry; a <details> section is opened before scrolling to it, and the
// pill-tag inside it (if any) is shown as a short live note under the label.
// Only shows on screens 900px wide or less.
(function () {
  "use strict";

  const css = `
  .sj-btn { display: none; }
  @media (max-width: 900px) {
    .sj-btn {
      position: fixed; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); z-index: 40;
      display: grid; place-items: center; width: 52px; height: 52px; padding: 0; border: 0; border-radius: 50%;
      background: #2b2b2e; color: #fff; box-shadow: 0 8px 22px rgba(40, 30, 10, .28); cursor: pointer;
      transition: transform .15s;
    }
    .sj-btn:active { transform: scale(.94); }
    .sj-btn svg { width: 22px; height: 22px; }
  }
  .sj-sheet {
    position: fixed; right: 16px; bottom: calc(80px + env(safe-area-inset-bottom)); z-index: 41;
    width: min(280px, calc(100vw - 32px)); padding: 8px; border-radius: 16px; background: #fff;
    border: 1px solid #ecebe6; box-shadow: 0 14px 40px rgba(40, 30, 10, .22);
    font: 14px/1.4 "Poppins", system-ui, sans-serif; color: #2b2b2e;
  }
  .sj-sheet[hidden] { display: none; }
  .sj-sheet p { margin: 4px 10px 6px; font-size: 11px; font-weight: 600; color: #9a9a9f; letter-spacing: .04em; text-transform: uppercase; }
  .sj-sheet a { display: flex; flex-direction: column; padding: 9px 10px; border-radius: 10px; text-decoration: none; color: inherit; font-weight: 500; }
  .sj-sheet a small { font-size: 11.5px; font-weight: 400; color: #9a9a9f; }
  .sj-sheet a:hover, .sj-sheet a:focus-visible { background: #f4f4f1; outline: none; }
  .sj-sheet a.on { background: #fde4e2; }
  .sj-sheet a.on small { color: #c43f3f; }
  `;
  const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9"/></svg>`;
  const CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;

  function mount() {
    const secs = [...document.querySelectorAll("[data-jump]")];
    if (!secs.length) return;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "sj-btn"; btn.innerHTML = ICON;
    btn.setAttribute("aria-label", "Jump to a section"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "sjSheet");
    const sheet = document.createElement("nav");
    sheet.className = "sj-sheet"; sheet.id = "sjSheet"; sheet.hidden = true; sheet.setAttribute("aria-label", "Sections");
    document.body.append(sheet, btn);

    let current = secs[0];
    const note = (s) => { const t = s.querySelector(".pill-tag"); return t ? t.textContent.trim() : ""; };
    function draw() {
      sheet.innerHTML = `<p>Jump to</p>` + secs.map((s, i) => {
        const n = note(s);
        return `<a href="#${s.id}" data-i="${i}"${s === current ? ' class="on" aria-current="true"' : ""}>${s.dataset.jump}${n ? `<small>${n}</small>` : ""}</a>`;
      }).join("");
    }
    const setOpen = (o) => {
      if (o) draw();
      sheet.hidden = !o; btn.setAttribute("aria-expanded", String(o));
      btn.innerHTML = o ? CLOSE : ICON;
      if (o) { const a = sheet.querySelector("a.on") || sheet.querySelector("a"); if (a) a.focus(); }
    };
    btn.addEventListener("click", (e) => { e.stopPropagation(); setOpen(sheet.hidden); });
    sheet.addEventListener("click", (e) => {
      const a = e.target.closest("a[data-i]"); if (!a) return;
      e.preventDefault();
      const s = secs[+a.dataset.i];
      if (s.tagName === "DETAILS") s.open = true;
      setOpen(false);
      const top = s.getBoundingClientRect().top + window.scrollY - 64;
      window.scrollTo({ top, behavior: "smooth" });
      current = s;
    });
    document.addEventListener("click", (e) => { if (!sheet.hidden && !sheet.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) { setOpen(false); btn.focus(); } });

    // Track which section is on screen so the list can highlight it.
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) current = en.target; });
      }, { rootMargin: "-30% 0px -60% 0px" });
      secs.forEach((s) => io.observe(s));
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
