// VERDA living video (2026-12-20, "הכל וידאו"): free licensed Pexels 4K footage (CREDITS.md), built by tools/video_loops.py.
// hero (2026-12-20) = the hero film: three AI video clips of the hero still joined into one 12 s loop (tools/hero_film.py), plays the moment the page opens; banner = the same light over the products;
// leaf = dew drops on a swaying leaf beside the brand paragraph. Each video is muted/inline/looping, fades in only after `playing`,
// so the still photo underneath is the poster and the fallback (motion switch off / reduced motion: no video is loaded at all).
(() => {
  const html = document.documentElement;
  const vids = [...document.querySelectorAll("video.live")];
  const Q = { hero: matchMedia("(max-aspect-ratio: 1/1)"), banner: matchMedia("(max-width: 700px)"), leaf: matchMedia("(max-width: 900px)") };
  const V = "1", VH = "2";   // hero = the paid AI video hero film since 2026-12-20 (tools/hero_film.py)
  const on = () => html.dataset.motion !== "off";
  const seen = new Map();
  function srcFor(v) { const n = v.dataset.live, k = Q[n].matches ? "m" : "d"; if (n === "hero") v.poster = `video/hero-${k}.jpg?v=${VH}`; return `video/${n}-${k}.mp4?v=${n === "hero" ? VH : V}`; }
  function sync(v) {
    const want = on() && (v.dataset.live === "hero" || seen.get(v));
    if (!want) { if (!v.paused) v.pause(); if (!on()) v.classList.remove("on"); return; }
    const s = srcFor(v);
    if (v.dataset.src !== s) { v.dataset.src = s; v.classList.remove("on"); v.preload = "auto"; v.src = s; }
    if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  }
  vids.forEach((v) => {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.addEventListener("playing", () => { if (on()) v.classList.add("on"); });
    if (v.dataset.live === "hero") seen.set(v, true);
  });
  // phones may refuse play() on a later video: retry while a wanted video is still paused (never reload it)
  setInterval(() => vids.forEach((v) => { if (on() && v.src && v.paused && (v.dataset.live === "hero" || seen.get(v))) sync(v); }), 900);
  if ("IntersectionObserver" in window) {
    // the observer watches each video's box (the video itself is invisible until it plays)
    const io2 = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target.querySelector("video.live"); if (v) { seen.set(v, e.isIntersecting || v.dataset.live === "hero"); sync(v); } }), { rootMargin: "300px 0px" });
    vids.forEach((v) => io2.observe(v.parentElement));
  } else vids.forEach((v) => { seen.set(v, true); sync(v); });
  Object.values(Q).forEach((q) => q.addEventListener && q.addEventListener("change", () => vids.forEach(sync)));
  document.addEventListener("motionchange", () => vids.forEach(sync));
  vids.forEach(sync);
  // autoplay refused (low-power mode): the first touch, click or key starts the wanted videos
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, () => vids.forEach((v) => { if (on() && v.src && v.paused && (v.dataset.live === "hero" || seen.get(v))) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } }), { passive: true }));
  const hp = document.getElementById("heroPlay"), mb = document.getElementById("motionBtn");
  if (hp && mb) hp.addEventListener("click", () => { if (!on()) mb.click(); });
  // read-only test hook
  window.VERDA_LIVE = () => vids.map((v) => ({ name: v.dataset.live, src: v.dataset.src || "", on: v.classList.contains("on"), paused: v.paused, t: +v.currentTime.toFixed(2) }));
})();
