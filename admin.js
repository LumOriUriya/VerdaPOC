// VERDA admin: Google sign-in (LumOriUriya only), products (verda.products, photo upload to the "verda" bucket), orders (verda.orders).
(function () {
  const ADMIN_EMAIL = "lumoriuriya@gmail.com";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (!window.supabase) { $("loginView").hidden = false; $("loginMsg").textContent = "לא ניתן לטעון את רכיב ההתחברות. נסו לרענן."; return; }
  const sb = window.supabase.createClient(window.DB.url, window.DB.key);
  const products = () => sb.schema(window.DB.schema).from("products");
  const orders = () => sb.schema(window.DB.schema).from("orders");
  const nf = new Intl.NumberFormat("he-IL");
  let rows = [], editing = null;
  function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2400); }
  const thumb = (r) => r.image_url ? esc(r.image_url) : `img/${esc(r.img || "p-oil")}-540.webp`;

  // ---------- auth (same flow as the sibling sites) ----------
  async function route() {
    const { data } = await sb.auth.getSession();
    const email = data.session?.user?.email?.toLowerCase();
    if (email && email !== ADMIN_EMAIL) { await sb.auth.signOut(); $("loginMsg").textContent = `${email} לא מורשה לניהול האתר.`; return route(); }
    $("loginView").hidden = !!email; $("appView").hidden = !email;
    if (email) loadProducts();
  }
  $("googleBtn").onclick = async () => {
    $("loginMsg").textContent = "";
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { login_hint: ADMIN_EMAIL, prompt: "select_account" } } });
    if (error) $("loginMsg").textContent = error.message;
  };
  $("logoutBtn").onclick = async () => { await sb.auth.signOut(); route(); };

  // ---------- tabs ----------
  document.querySelector(".tabs").onclick = (e) => {
    const b = e.target.closest(".tab"); if (!b) return;
    document.querySelectorAll(".tab").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    $("productsPane").hidden = b.dataset.tab !== "products"; $("ordersPane").hidden = b.dataset.tab !== "orders";
    b.dataset.tab === "orders" ? loadOrders() : loadProducts();
  };

  // ---------- products ----------
  async function loadProducts() {
    $("productsBody").innerHTML = `<tr><td colspan="6">טוען…</td></tr>`;
    const { data, error } = await products().select("*").order("sort");
    if (error) { $("productsNote").textContent = "הטבלה עוד לא קיימת: צריך להריץ את supabase/setup.sql ולהוסיף את verda ל-Exposed schemas."; $("productsBody").innerHTML = ""; return; }
    rows = data; $("productsNote").textContent = `${rows.length} מוצרים. השינויים מופיעים באתר מיד.`;
    $("productsBody").innerHTML = rows.map((r) => `<tr>
      <td><img class="th" src="${thumb(r)}" alt="" width="54" height="68" /></td>
      <td>${esc(r.name?.he || r.name?.en || r.id)}</td><td>${r.tag === "new" ? "חדש" : r.tag === "fav" ? "אהוב" : ""}</td>
      <td>${(r.sizes || []).map((s) => `<bdi>${s.ml} מ״ל: ₪${nf.format(s.price)}</bdi>`).join("<br>")}</td>
      <td>${r.active ? "כן" : "לא"}</td>
      <td><button class="btn btn-line sm" type="button" data-id="${esc(r.id)}">עריכה<span class="sr"> ${esc(r.name?.he || r.id)}</span></button></td></tr>`).join("");
  }
  $("productsBody").onclick = (e) => { const b = e.target.closest("button[data-id]"); if (b) openEdit(rows.find((r) => r.id === b.dataset.id)); };
  function sizesUI(sizes) {
    const list = sizes.length ? sizes : [{ ml: "", price: "" }];
    $("sizesEd").innerHTML = [0, 1, 2].map((i) => {
      const s = list[i] || { ml: "", price: "" };
      return `<div class="sz-row"><label>מ״ל<input type="number" min="1" class="s-ml" value="${esc(s.ml)}" ${i === 0 ? "required" : ""} /></label><label>₪<input type="number" min="0" class="s-pr" value="${esc(s.price)}" ${i === 0 ? "required" : ""} /></label></div>`;
    }).join("");
  }
  function openEdit(r) {
    editing = r || null;
    $("editTitle").textContent = r ? "עריכת מוצר" : "מוצר חדש";
    $("f_id").value = r?.id || ""; $("f_id").readOnly = !!r;
    ["he", "en", "ru", "ar"].forEach((l) => ($("n_" + l).value = r?.name?.[l] || ""));
    $("f_tag").value = r?.tag || ""; $("f_sort").value = r?.sort ?? rows.length + 1;
    $("f_active").checked = r ? !!r.active : true; $("f_img").value = "";
    sizesUI(r?.sizes || []);
    $("delBtn").hidden = !r;
    $("editMsg").textContent = ""; $("editDlg").showModal();
  }
  $("newBtn").onclick = () => openEdit(null);
  $("cancelBtn").onclick = () => $("editDlg").close();
  $("delBtn").onclick = async () => {
    if (!editing || !confirm("למחוק את המוצר?")) return;
    const { error } = await products().delete().eq("id", editing.id);
    if (error) $("editMsg").textContent = error.message; else { $("editDlg").close(); toast("נמחק"); loadProducts(); }
  };
  $("editForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("saveBtn"); btn.disabled = true; $("editMsg").textContent = "";
    try {
      const id = $("f_id").value.trim();
      if (!/^[a-z0-9_-]{2,40}$/.test(id)) throw new Error("המזהה: אותיות קטנות באנגלית, ספרות ומקף בלבד.");
      const rec = { id, name: {}, tag: $("f_tag").value || null, sort: Math.round(+$("f_sort").value || 0), active: $("f_active").checked, updated_at: new Date().toISOString() };
      ["he", "en", "ru", "ar"].forEach((l) => { const v = $("n_" + l).value.trim(); if (v) rec.name[l] = v; });
      rec.sizes = [...document.querySelectorAll(".sz-row")].map((row) => ({ ml: Math.round(+row.querySelector(".s-ml").value || 0), price: Math.round(+row.querySelector(".s-pr").value || 0) })).filter((s) => s.ml > 0 && s.price > 0);
      if (!rec.sizes.length) throw new Error("צריך לפחות גודל אחד עם מחיר.");
      const file = $("f_img").files[0];
      if (file) {
        if (file.size > 8 * 1024 * 1024) throw new Error("התמונה גדולה מ־8MB.");
        const ext = (file.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
        const path = `products/${id}-${Date.now()}.${ext}`;
        const up = await sb.storage.from("verda").upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw up.error;
        rec.image_url = sb.storage.from("verda").getPublicUrl(path).data.publicUrl;
      }
      const q = editing ? products().update(rec).eq("id", editing.id) : products().insert(rec);
      const { error } = await q;
      if (error) throw error;
      $("editDlg").close(); toast("נשמר. מופיע באתר."); loadProducts();
    } catch (err) { $("editMsg").textContent = err.message || String(err); } finally { btn.disabled = false; }
  };

  // ---------- orders (read, mark done, delete) ----------
  async function loadOrders() {
    $("ordersBody").innerHTML = `<tr><td colspan="9">טוען…</td></tr>`;
    const { data, error } = await orders().select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { $("ordersNote").textContent = "לא ניתן לקרוא הזמנות: " + error.message; $("ordersBody").innerHTML = ""; return; }
    $("ordersNote").textContent = data.length ? `${data.length} הזמנות, החדשות למעלה.` : "אין עדיין הזמנות.";
    $("ordersBody").innerHTML = data.map((r) => `<tr>
      <td><bdi>${new Date(r.created_at).toLocaleString("he-IL")}</bdi></td><td>${esc(r.name)}</td>
      <td><a href="mailto:${esc(r.email)}" dir="ltr">${esc(r.email)}</a></td><td>${esc(r.city)}</td>
      <td class="msgcell">${(r.items || []).map((i) => `<bdi>${esc(i.qty)} × ${esc(i.name)} ${esc(i.ml)}ml</bdi>`).join("<br>")}</td>
      <td><bdi>₪${nf.format(r.total)}</bdi></td><td>${esc(r.lang || "")}</td>
      <td><button class="btn btn-line sm" type="button" data-done="${r.id}" data-st="${r.status === "done" ? "new" : "done"}">${r.status === "done" ? "טופל" : "חדש"}<span class="sr">, החלפת סטטוס</span></button></td>
      <td><button class="btn btn-danger sm" type="button" data-id="${r.id}">מחיקה<span class="sr"> של ההזמנה של ${esc(r.name)}</span></button></td></tr>`).join("");
  }
  $("ordersBody").onclick = async (e) => {
    const d = e.target.closest("button[data-done]");
    if (d) { const { error } = await orders().update({ status: d.dataset.st }).eq("id", +d.dataset.done); if (error) toast(error.message); else loadOrders(); return; }
    const b = e.target.closest("button[data-id]"); if (!b || !confirm("למחוק את ההזמנה?")) return;
    const { error } = await orders().delete().eq("id", +b.dataset.id);
    if (error) toast(error.message); else { toast("נמחק"); loadOrders(); }
  };

  sb.auth.onAuthStateChange(() => {});
  route();
})();
