// Item values from Mira's KS Value Guide, worked out by the guide's own values.js so every page matches its
// masterlist (pack-price shares, "based on" links and chest contents included). Loaded once per page.
// ItemValues.load(rawUrl, parse) resolves to { item: { unit, source } }. If the guide's code can't be loaded, it reads
// the values tab directly (rawUrl, parsed by parse), which skips the masterlist's formulas.
(function () {
  const BASE = window.KS_VALUES_BASE || "https://mirakingshot.github.io/ks-value-guide/";
  const script = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => fail(new Error("couldn't load " + src));
    document.head.appendChild(s);
  });
  let guide = null;
  function masterlist() {
    return guide ||= (async () => {
      if (!window.KSValues) {
        if (!window.SHEETS) await script(BASE + "config.js");
        await script(BASE + "values.js");
      }
      const m = await window.KSValues.values();
      if (!Object.keys(m).length) throw new Error("empty masterlist");
      return m;
    })();
  }
  async function load(rawUrl, parse) {
    try { return await masterlist(); } catch (e) {
      console.warn("Value Guide masterlist unavailable, reading the values tab instead:", e);
      if (!rawUrl || !parse) throw e;
      const r = await fetch(rawUrl); if (!r.ok) throw new Error("HTTP " + r.status);
      const m = parse(await r.text());
      if (!Object.keys(m).length) throw new Error("empty sheet");
      return m;
    }
  }
  window.ItemValues = { load };
})();
