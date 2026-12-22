// VERDA living video, plain-video version (2026-12-22). Free licensed Pexels footage (CREDITS.md) and the paid AI video hero film,
// each an ordinary muted looping <video> with <source media> files for phone and desktop (tools/plainvideo.py).
// - The hero autoplays (its poster is the hero photo underneath). The banner and the leaf have preload="none": one shared
//   observer, a screen ahead (rootMargin 100%), switches them to preload="auto" so they are buffered before the visitor arrives.
// - A second observer plays a video while it is on screen and pauses it when it leaves; play() is called only once the video
//   can play through (readyState >= 3), so it never starts on an empty buffer.
// - Each video fades in over its photo once it is really playing. Motion off (switch or reduced motion): nothing plays.
(() => {
  const html = document.documentElement;
  const vids = [...document.querySelectorAll("video.live")];
  const on = () => html.dataset.motion !== "off";
  vids.forEach((v) => {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    if (!v.poster && window.VPOSTER) window.VPOSTER(v);
    v.addEventListener("playing", () => { if (on()) v.classList.add("on"); });
    v.addEventListener("canplay", () => { if (v._want) { v._want = false; go(v); } });
  });
  const warm = (v) => { if (v.preload !== "auto") { v.preload = "auto"; if (v.readyState === 0) v.load(); } };
  function go(v) {
    if (!on() || !v._in) return;
    if (v.readyState >= 3) { if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } }
    else { v._want = true; warm(v); }
  }
  const ahead = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && on()) { warm(e.target._v); ahead.unobserve(e.target); }
  }), { rootMargin: "100% 0px" });
  // the observer watches each video's box (the video itself is transparent until it plays)
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target._v; v._in = e.isIntersecting;
    if (v._in) go(v); else { v._want = false; if (!v.paused) v.pause(); }
  }), { threshold: 0.01 });
  vids.forEach((v) => { v.parentElement._v = v; if (!v.autoplay) ahead.observe(v.parentElement); seen.observe(v.parentElement); });
  document.addEventListener("motionchange", () => vids.forEach((v) => {
    if (!on()) { v._want = false; v.pause(); v.classList.remove("on"); }
    else if (v._in) go(v); else if (!v.autoplay) ahead.observe(v.parentElement);
  }));
  // autoplay refused (low-power mode): the first touch, click or key starts the videos on screen
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, () => vids.forEach((v) => { if (on() && v._in && v.paused) go(v); }), { passive: true }));
  const hp = document.getElementById("heroPlay"), mb = document.getElementById("motionBtn");
  if (hp && mb) hp.addEventListener("click", () => { if (!on()) mb.click(); });
  // read-only test hook
  window.VERDA_LIVE = () => vids.map((v) => ({ name: v.dataset.live, src: (v.currentSrc || "").split("/").pop(), on: v.classList.contains("on"), paused: v.paused, t: +v.currentTime.toFixed(2) }));
})();
