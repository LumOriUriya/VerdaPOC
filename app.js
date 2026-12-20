// VERDA page behaviour: wording, header, motion switch, hero shrink fallback, product rail, cart drawer, word fill, ritual tabs, order form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");
  const motionOn = () => html.dataset.motion !== "off";

  // ---------- header: phone menu ----------
  const burger = $("burger"), nav = $("nav"), hdr = $("hdr");
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });
  const hdrState = () => hdr.classList.toggle("scrolled", window.scrollY > 24);
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const mLabel = () => (mb.textContent = t(motionOn() ? "motionOff" : "motionOn"));
  mb.onclick = () => {
    html.dataset.motion = motionOn() ? "off" : "on";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- hero → rounded card: CSS scroll-driven animation; this is the fallback where it is not supported ----------
  const heroCard = $("heroCard"), shop = $("shop");
  const cssScroll = window.CSS && CSS.supports("animation-timeline: view()") && CSS.supports("timeline-scope: --a");
  html.classList.toggle("sda", !!cssScroll);
  if (!cssScroll) {
    let raf = 0;
    const tick = () => {
      raf = 0;
      if (!motionOn()) { heroCard.style.removeProperty("--p"); return; }
      const vh = innerHeight, top = shop.getBoundingClientRect().top; // the next section enters from the bottom
      const p = Math.min(1, Math.max(0, (vh - top) / vh));
      heroCard.style.setProperty("--p", p.toFixed(4));
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", req, { passive: true }); addEventListener("resize", req); document.addEventListener("motionchange", req); tick();
  }

  // ---------- products ----------
  const money = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  let products = window.PRODUCTS.slice();
  const pname = (p) => (p.name && (p.name[I.lang] || p.name.he || p.name.en)) || p.id;
  const pnameLang = (p) => (p.name && p.name[I.lang] ? I.lang : p.name && p.name.he ? "he" : "en");
  const sizeLabel = (ml) => t("ml", { n: ml });
  const chosen = {}; // product id → size index
  function imgFor(p) {
    if (p.image_url) return `<img src="${esc(p.image_url)}" alt="" width="1080" height="1350" loading="lazy" decoding="async" />`;
    const k = esc(p.img || "p-oil");
    return `<img src="img/${k}-540.webp" srcset="img/${k}-540.webp 540w, img/${k}-1080.webp 1080w, img/${k}-1728.webp 1728w" sizes="(max-width: 700px) 76vw, (max-width: 1100px) 40vw, 300px" alt="" width="1728" height="2160" loading="lazy" decoding="async" />`;
  }
  function renderRail() {
    $("rail").innerHTML = products.map((p) => {
      const si = chosen[p.id] || 0, s = p.sizes[si] || p.sizes[0];
      const tag = p.tag ? `<span class="chip">${esc(t("tag_" + p.tag))}</span>` : "";
      const sizes = p.sizes.map((z, i) => `<button type="button" class="sz" data-id="${esc(p.id)}" data-i="${i}" aria-pressed="${i === si}"><bdi>${esc(sizeLabel(z.ml))}</bdi></button>`).join("");
      return `<li class="card">
        <div class="card-img">${imgFor(p)}${tag}</div>
        <div class="card-body">
          <h3 class="card-name" lang="${pnameLang(p)}">${esc(pname(p))}</h3>
          <div class="sizes" role="group" aria-label="${esc(t("size"))}, ${esc(pname(p))}">${sizes}</div>
          <div class="card-row">
            <p class="price"><bdi>${esc(money.format(s.price))}</bdi></p>
            <button type="button" class="btn btn-au add" data-id="${esc(p.id)}">${esc(t("add"))}<span class="sr-only">, ${esc(pname(p))}</span></button>
          </div>
        </div>
      </li>`;
    }).join("");
  }
  $("rail").addEventListener("click", (e) => {
    const sz = e.target.closest(".sz");
    if (sz) {
      chosen[sz.dataset.id] = +sz.dataset.i;
      const card = sz.closest(".card"), p = products.find((x) => x.id === sz.dataset.id);
      card.querySelectorAll(".sz").forEach((b) => b.setAttribute("aria-pressed", b === sz));
      card.querySelector(".price bdi").textContent = money.format(p.sizes[+sz.dataset.i].price);
      return;
    }
    const add = e.target.closest(".add");
    if (add) addToCart(add.dataset.id, chosen[add.dataset.id] || 0, add);
  });
  renderRail();

  // live catalogue from verda.products (public read); the data.js copy stays if the table is not there yet
  const DB = window.DB;
  fetch(`${DB.url}/rest/v1/products?select=*&active=eq.true&order=sort`, { headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema } })
    .then((r) => (r.ok ? r.json() : null))
    .then((rows) => {
      if (!Array.isArray(rows) || !rows.length) return;
      products = rows.filter((r) => Array.isArray(r.sizes) && r.sizes.length).map((r) => Object.assign({}, r, { img: r.img || (window.PRODUCTS.find((x) => x.id === r.id) || {}).img }));
      if (products.length) { renderRail(); renderCart(); }
    })
    .catch(() => {});

  // ---------- cart (UI only; kept in this browser) ----------
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem("verdaCart") || "[]").filter((l) => l && l.id && l.qty > 0); } catch (e) { cart = []; }
  const save = () => { try { localStorage.setItem("verdaCart", JSON.stringify(cart)); } catch (e) {} };
  const lineInfo = (l) => { const p = products.find((x) => x.id === l.id); if (!p) return null; const s = p.sizes.find((z) => z.ml === l.ml) || p.sizes[0]; return { p, s }; };
  const totalOf = () => cart.reduce((sum, l) => { const i = lineInfo(l); return sum + (i ? i.s.price * l.qty : 0); }, 0);
  const countOf = () => cart.reduce((n, l) => n + l.qty, 0);
  const dlg = $("cart"), live = $("cartLive");
  let opener = null;

  function renderCart() {
    const lines = cart.map((l, idx) => ({ l, idx, i: lineInfo(l) })).filter((x) => x.i);
    $("cartList").innerHTML = lines.map(({ l, idx, i }) => {
      const n = esc(pname(i.p));
      return `<li class="line" data-idx="${idx}">
        <div class="line-img">${imgFor(i.p)}</div>
        <div class="line-body">
          <p class="line-name" lang="${pnameLang(i.p)}">${n}</p>
          <p class="line-size"><bdi>${esc(sizeLabel(i.s.ml))}</bdi></p>
          <div class="step" role="group" aria-label="${esc(t("qty"))}, ${n}">
            <button type="button" class="qb" data-act="dec" aria-label="${esc(t("dec", { name: pname(i.p) }))}"><span aria-hidden="true">&minus;</span></button>
            <output class="qn" aria-live="off"><bdi>${l.qty}</bdi></output>
            <button type="button" class="qb" data-act="inc" aria-label="${esc(t("inc", { name: pname(i.p) }))}"><span aria-hidden="true">+</span></button>
          </div>
        </div>
        <div class="line-end">
          <p class="line-price"><bdi>${esc(money.format(i.s.price * l.qty))}</bdi></p>
          <button type="button" class="linkbtn rm" data-act="rm">${esc(t("remove", { name: "" }).trim())}<span class="sr-only"> ${n}</span></button>
        </div>
      </li>`;
    }).join("");
    const empty = !lines.length;
    $("cartEmpty").hidden = !empty;
    $("checkoutBtn").disabled = empty;
    $("cartTotal").textContent = money.format(totalOf());
    const c = countOf();
    $("bagN").textContent = c; $("bagN").classList.toggle("has", c > 0);
    $("bagSr").textContent = t("bagN", { n: c });
  }
  function addToCart(id, si, btn) {
    const p = products.find((x) => x.id === id); if (!p) return;
    const s = p.sizes[si] || p.sizes[0];
    const l = cart.find((x) => x.id === id && x.ml === s.ml);
    if (l) l.qty = Math.min(20, l.qty + 1); else cart.push({ id, ml: s.ml, qty: 1 });
    save(); renderCart();
    openCart(btn);
    live.textContent = t("added", { name: pname(p), size: sizeLabel(s.ml) });
  }
  $("cartList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const li = b.closest(".line"), idx = +li.dataset.idx, l = cart[idx], info = lineInfo(l);
    const act = b.dataset.act;
    if (act === "inc") l.qty = Math.min(20, l.qty + 1);
    if (act === "dec") l.qty -= 1;
    if (act === "rm") l.qty = 0;
    const gone = l.qty <= 0;
    if (gone) cart.splice(idx, 1);
    save(); renderCart();
    live.textContent = gone ? t("cartGone", { name: pname(info.p) }) : t("cartNow", { name: pname(info.p), n: l.qty });
    // keep focus in place: same button on the same line, or the close button when the line is gone
    if (gone) { const rest = $("cartList").querySelectorAll(".line"); (rest[Math.min(idx, rest.length - 1)]?.querySelector(".qb[data-act=inc]") || $("cartX")).focus(); }
    else $("cartList").querySelector(`.line[data-idx="${idx}"] [data-act="${act}"]`)?.focus();
  });
  function openCart(from) {
    opener = from || document.activeElement;
    if (dlg.open) return;
    dlg.showModal(); html.classList.add("locked");
    $("cartX").focus();
  }
  function closeCart(restore = true) {
    if (!dlg.open) return;
    dlg.classList.add("closing");
    const done = () => { dlg.classList.remove("closing"); dlg.close(); html.classList.remove("locked"); if (restore && opener && opener.isConnected) opener.focus(); };
    if (motionOn()) setTimeout(done, 260); else done();
  }
  $("bagBtn").onclick = () => openCart($("bagBtn"));
  $("cartX").onclick = () => closeCart();
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeCart(); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeCart(); }); // the dimmed page behind the drawer
  // focus trap: Tab and Shift+Tab cycle inside the drawer (or the order form)
  function trap(box) {
    box.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const f = [...box.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null || x === document.activeElement);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  trap(dlg);
  renderCart();

  // ---------- order form → verda.orders (anon insert only) ----------
  const od = $("order"), form = $("orderForm"), st = $("fStatus");
  trap(od);
  const itemsText = () => cart.map((l) => { const i = lineInfo(l); return i ? `${l.qty} × ${pname(i.p)} (${sizeLabel(i.s.ml)}): ${money.format(i.s.price * l.qty)}` : ""; }).filter(Boolean).join("\n") + `\n${t("total")}: ${money.format(totalOf())}`;
  $("checkoutBtn").onclick = () => {
    if (!cart.length) return;
    closeCart(false);
    const open = () => { $("fItems").value = itemsText(); st.textContent = ""; st.className = "status"; od.showModal(); html.classList.add("locked"); $("fName").focus(); };
    if (motionOn()) setTimeout(open, 280); else open();
  };
  const closeOrder = () => { od.close(); html.classList.remove("locked"); $("bagBtn").focus(); };
  $("orderX").onclick = closeOrder;
  od.addEventListener("cancel", (e) => { e.preventDefault(); closeOrder(); });
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  function fieldErr(input, errId, msg) { input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    if (!cart.length) { st.textContent = t("fEmptyCart"); st.classList.add("bad"); return; }
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim(), city = $("fCity").value.trim();
    const ok = [
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fCity"), "eCity", city ? "" : t("fReq")),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]').focus(); return; }
    const items = cart.map((l) => { const i = lineInfo(l); return i ? { id: l.id, name: i.p.name?.en || l.id, ml: i.s.ml, qty: l.qty, price: i.s.price } : null; }).filter(Boolean);
    const btn = $("fSend"); btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/orders`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: nameV, email, city, items, total: totalOf(), consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); cart = []; save(); renderCart(); $("fItems").value = "";
      st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });

  // ---------- brand paragraph: fills word by word on scroll (ink 66% → 100%: unfilled words stay at 4.9:1 on paper) ----------
  const fill = $("fill");
  fill.innerHTML = t("brandP").split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
  const words = [...fill.querySelectorAll(".w")];
  let fillRaf = 0;
  function fillTick() {
    fillRaf = 0;
    if (!motionOn()) { words.forEach((w) => w.style.removeProperty("--a")); fill.classList.add("static"); return; }
    fill.classList.remove("static");
    const r = fill.getBoundingClientRect(), vh = innerHeight;
    // starts when the paragraph's top reaches 85% of the viewport, complete when its bottom reaches 45%
    const start = vh * 0.85, end = vh * 0.45;
    const p = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
    const n = words.length, x = p * (n + 1.5);
    words.forEach((w, i) => { const a = Math.min(1, Math.max(0, x - i)); w.style.setProperty("--a", (0.66 + 0.34 * a).toFixed(3)); });
  }
  const fillReq = () => { if (!fillRaf) fillRaf = requestAnimationFrame(fillTick); };
  addEventListener("scroll", fillReq, { passive: true }); addEventListener("resize", fillReq); document.addEventListener("motionchange", fillReq); fillTick();

  // ---------- ritual: morning / evening tabs, three steps each ----------
  const RIT = {
    am: [["st1", "am1", "cleanser"], ["st2", "am2", "face-oil"], ["st3", "am3", "barrier-cream"]],
    pm: [["st1", "pm1", "cleanser"], ["st2", "pm2", "night-serum"], ["st3", "pm3", "barrier-cream"]],
  };
  function renderRitual() {
    ["am", "pm"].forEach((k) => {
      $(k === "am" ? "panAm" : "panPm").innerHTML = `<ol class="steps">${RIT[k].map(([h, p, id], i) => {
        const prod = products.find((x) => x.id === id) || window.PRODUCTS.find((x) => x.id === id);
        return `<li class="stp">
          <span class="stp-n" aria-hidden="true">${i + 1}</span>
          <div class="stp-img">${prod ? imgFor(prod) : ""}</div>
          <div class="stp-t"><p class="stp-k">${esc(t("step", { n: i + 1 }))}</p><h3>${esc(t(h))}</h3><p>${esc(t(p))}</p></div>
        </li>`;
      }).join("")}</ol>`;
    });
  }
  renderRitual();
  const tabs = [$("tabAm"), $("tabPm")];
  function selTab(tab, focus) {
    tabs.forEach((x) => { const on = x === tab; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $(x.getAttribute("aria-controls")).hidden = !on; });
    if (focus) tab.focus();
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selTab(tab);
    tab.onkeydown = (e) => {
      const fwd = I.rtl ? "ArrowLeft" : "ArrowRight", back = I.rtl ? "ArrowRight" : "ArrowLeft";
      if (e.key === fwd || e.key === back) { e.preventDefault(); selTab(tabs[(i + 1) % 2], true); }
      if (e.key === "Home") { e.preventDefault(); selTab(tabs[0], true); }
      if (e.key === "End") { e.preventDefault(); selTab(tabs[1], true); }
    };
  });
  // a test hook (read-only): the cart total as a number
  window.VERDA = { total: totalOf, count: countOf };
})();
