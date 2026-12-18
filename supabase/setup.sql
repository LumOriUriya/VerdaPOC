-- VERDA (Lumou sector demo: cosmetics). Schema "verda" in "LumOU DB".
-- Run once in the Supabase SQL editor. Safe to re-run.
-- After running: Project Settings > API > Exposed schemas: add "verda".
--   products: public read of active rows; only LumOriUriya@gmail.com writes (the admin edits names, tags, sizes and prices).
--   orders:   anon may INSERT only (the checkout form); only the admin reads, updates the status or deletes.

create schema if not exists verda;

-- ---------- products ----------
create table if not exists verda.products (
  id          text primary key check (id ~ '^[a-z0-9_-]{2,40}$'),
  sort        integer not null default 0,
  active      boolean not null default true,
  name        jsonb not null,                        -- {"en": "...", "he": "...", "ru": "...", "ar": "..."}
  tag         text check (tag is null or tag in ('new', 'fav')),
  sizes       jsonb not null check (jsonb_typeof(sizes) = 'array' and jsonb_array_length(sizes) between 1 and 4),  -- [{"ml": 30, "price": 189}]
  img         text check (img is null or img ~ '^[a-z0-9-]{2,40}$'),   -- built-in photo key (img/<key>-540.webp)
  image_url   text check (image_url is null or image_url ~ '^https://'),
  updated_at  timestamptz not null default now()
);
alter table verda.products enable row level security;

drop policy if exists "products public read" on verda.products;
create policy "products public read" on verda.products for select to anon, authenticated
  using (active or lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "products admin write" on verda.products;
create policy "products admin write" on verda.products for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- ---------- orders (checkout requests; no payment is taken) ----------
create table if not exists verda.orders (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  city        text not null check (char_length(city) between 1 and 80),
  items       jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30 and pg_column_size(items) < 8000),
  total       integer not null check (total between 0 and 100000),   -- ILS, as shown to the visitor
  consent     boolean not null check (consent),
  lang        text check (lang is null or lang in ('he', 'en', 'ru', 'ar')),
  status      text not null default 'new' check (status in ('new', 'done'))
);
alter table verda.orders enable row level security;

drop policy if exists "orders anon insert" on verda.orders;
create policy "orders anon insert" on verda.orders for insert to anon, authenticated with check (consent and status = 'new');

drop policy if exists "orders admin read" on verda.orders;
create policy "orders admin read" on verda.orders for select to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "orders admin update" on verda.orders;
create policy "orders admin update" on verda.orders for update to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "orders admin delete" on verda.orders;
create policy "orders admin delete" on verda.orders for delete to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- ---------- grants (RLS above decides the rows) ----------
grant usage on schema verda to anon, authenticated;
revoke all on verda.products, verda.orders from anon, authenticated;
grant select on verda.products to anon, authenticated;
grant insert, update, delete on verda.products to authenticated;
grant insert (name, email, city, items, total, consent, lang) on verda.orders to anon, authenticated;
grant select, update (status), delete on verda.orders to authenticated;

-- ---------- storage: product photos uploaded in the admin (public read by URL, admin writes) ----------
insert into storage.buckets (id, name, public) values ('verda', 'verda', true) on conflict (id) do nothing;
drop policy if exists "verda admin select" on storage.objects;
drop policy if exists "verda admin insert" on storage.objects;
drop policy if exists "verda admin update" on storage.objects;
drop policy if exists "verda admin delete" on storage.objects;
create policy "verda admin select" on storage.objects for select to authenticated
  using (bucket_id = 'verda' and lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
create policy "verda admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'verda' and lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
create policy "verda admin update" on storage.objects for update to authenticated
  using (bucket_id = 'verda' and lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
create policy "verda admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'verda' and lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- ---------- seed (same as data.js; only fills an empty table) ----------
insert into verda.products (id, sort, name, tag, sizes, img) values
  ('face-oil',      1, '{"en":"Sorrel Leaf Face Oil","he":"שמן פנים עלי חומעה","ru":"Масло для лица «Щавель»","ar":"زيت الوجه بورق الحُمّاض"}', 'new', '[{"ml":30,"price":189},{"ml":50,"price":279}]', 'p-oil'),
  ('cleanser',      2, '{"en":"Gentle Cleanser","he":"תרחיץ עדין","ru":"Мягкое очищающее средство","ar":"منظّف لطيف"}', 'fav', '[{"ml":150,"price":129},{"ml":300,"price":209}]', 'p-cleanser'),
  ('barrier-cream', 3, '{"en":"Barrier Cream","he":"קרם מגן","ru":"Защитный крем","ar":"كريم الحاجز"}', 'fav', '[{"ml":50,"price":159},{"ml":100,"price":259}]', 'p-cream'),
  ('night-serum',   4, '{"en":"Night Serum","he":"סרום לילה","ru":"Ночная сыворотка","ar":"سيروم الليل"}', 'new', '[{"ml":30,"price":219},{"ml":50,"price":329}]', 'p-serum')
on conflict (id) do nothing;

notify pgrst, 'reload schema';
