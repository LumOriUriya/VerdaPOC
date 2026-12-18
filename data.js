// VERDA: a fictional botanical skincare brand (Lumou sector demo). No real shop, person, address or phone number.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read products and insert orders only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "verda",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "accessibility@example.com", a11yChecked: "2026-12-18" };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for verda.products (the site works before setup.sql is run).
// sizes: [{ ml, price }] in ILS, the first size is the default. tag: "new" | "fav" | null.
window.PRODUCTS = [
  { id: "face-oil", sort: 1, tag: "new", img: "p-oil",
    name: { en: "Sorrel Leaf Face Oil", he: "שמן פנים עלי חומעה", ru: "Масло для лица «Щавель»", ar: "زيت الوجه بورق الحُمّاض" },
    sizes: [{ ml: 30, price: 189 }, { ml: 50, price: 279 }] },
  { id: "cleanser", sort: 2, tag: "fav", img: "p-cleanser",
    name: { en: "Gentle Cleanser", he: "תרחיץ עדין", ru: "Мягкое очищающее средство", ar: "منظّف لطيف" },
    sizes: [{ ml: 150, price: 129 }, { ml: 300, price: 209 }] },
  { id: "barrier-cream", sort: 3, tag: "fav", img: "p-cream",
    name: { en: "Barrier Cream", he: "קרם מגן", ru: "Защитный крем", ar: "كريم الحاجز" },
    sizes: [{ ml: 50, price: 159 }, { ml: 100, price: 259 }] },
  { id: "night-serum", sort: 4, tag: "new", img: "p-serum",
    name: { en: "Night Serum", he: "סרום לילה", ru: "Ночная сыворотка", ar: "سيروم الليل" },
    sizes: [{ ml: 30, price: 219 }, { ml: 50, price: 329 }] },
];
