-- =====================================================================
--  Café Arôme — database upgrade v2
--  Products catalogue · floor plan tables · table reservations · receipts
--
--  Run ONCE in Supabase → SQL Editor → New query → Run.
--  Safe to re-run: every statement checks whether it already exists.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PRODUCTS (public menu, managed from the dashboard)
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  price       numeric(8,2) not null check (price >= 0),
  category    text not null,
  image_url   text,
  available   boolean not null default true,
  featured    boolean not null default false,
  created_at  timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Menu is public" on public.products;
create policy "Menu is public" on public.products
  for select to anon, authenticated using (true);

drop policy if exists "Manager manages products" on public.products;
create policy "Manager manages products" on public.products
  for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------
-- 2. CAFÉ TABLES (floor plan)
--    pos_x / pos_y are percentages of the floor plan (0–100)
-- ---------------------------------------------------------------------
create table if not exists public.cafe_tables (
  id         uuid primary key default gen_random_uuid(),
  label      text not null unique,
  seats      int  not null check (seats between 1 and 12),
  zone       text not null default 'Indoor',
  shape      text not null default 'square' check (shape in ('round','square','rect')),
  pos_x      numeric(5,2) not null default 50 check (pos_x between 0 and 100),
  pos_y      numeric(5,2) not null default 50 check (pos_y between 0 and 100),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.cafe_tables enable row level security;

drop policy if exists "Floor plan is public" on public.cafe_tables;
create policy "Floor plan is public" on public.cafe_tables
  for select to anon, authenticated using (true);

drop policy if exists "Manager manages tables" on public.cafe_tables;
create policy "Manager manages tables" on public.cafe_tables
  for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------
-- 3. RESERVATIONS — new columns (existing rows are kept)
-- ---------------------------------------------------------------------
alter table public.reservations add column if not exists table_id     uuid references public.cafe_tables(id) on delete set null;
alter table public.reservations add column if not exists slot         text;
alter table public.reservations add column if not exists code         text;
alter table public.reservations add column if not exists notes        text;
alter table public.reservations add column if not exists confirmed_at timestamptz;

create unique index if not exists reservations_code_key on public.reservations (code);

-- One active booking per table and time slot: makes double booking impossible,
-- even if two visitors click "Reserve" at the same second.
create unique index if not exists reservations_one_booking_per_table_slot
  on public.reservations (table_id, date, slot)
  where table_id is not null and status in ('Pending', 'Confirmed');

-- Remember when the manager confirmed a reservation (printed on the receipt)
create or replace function public.set_confirmed_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'Confirmed' and (old.status is distinct from 'Confirmed') then
    new.confirmed_at := now();
  end if;
  return new;
end $$;

drop trigger if exists reservations_confirmed_at on public.reservations;
create trigger reservations_confirmed_at before update on public.reservations
  for each row execute function public.set_confirmed_at();

-- Visitors no longer insert directly: they go through create_reservation(),
-- which validates everything (and cannot be used to self-confirm a booking).
drop policy if exists "Anyone can book a table"  on public.reservations;
drop policy if exists "Allow anonymous inserts"  on public.reservations;
drop policy if exists "Allow public read"        on public.reservations;

drop policy if exists "Manager can read reservations" on public.reservations;
create policy "Manager can read reservations" on public.reservations
  for select to authenticated using (true);

drop policy if exists "Manager can update reservations" on public.reservations;
create policy "Manager can update reservations" on public.reservations
  for update to authenticated using (true) with check (true);

drop policy if exists "Manager can delete reservations" on public.reservations;
create policy "Manager can delete reservations" on public.reservations
  for delete to authenticated using (true);

-- ---------------------------------------------------------------------
-- 4. TIME SLOTS (2-hour seatings, matches the opening hours)
--    Mon–Sat 08:00–20:00 · Sun 09:00–17:00
-- ---------------------------------------------------------------------
create or replace function public.reservation_slots(p_date date)
returns text[] language sql immutable as $$
  select case when extract(isodow from p_date) = 7
    then array['09:00','11:00','13:00','15:00']
    else array['08:00','10:00','12:00','14:00','16:00','18:00']
  end
$$;

-- ---------------------------------------------------------------------
-- 5. FUNCTIONS FOR VISITORS (they only see what they need)
-- ---------------------------------------------------------------------

-- Which tables are already taken for a date + slot? Returns ids only, no personal data.
create or replace function public.get_taken_tables(p_date date, p_slot text)
returns setof uuid
language sql stable security definer set search_path = public as $$
  select r.table_id
  from reservations r
  where r.table_id is not null
    and r.date::date = p_date
    and r.slot = p_slot
    and r.status in ('Pending', 'Confirmed')
$$;

-- Create a reservation request. Returns the reservation code (e.g. AR-7KQ2XM).
create or replace function public.create_reservation(
  p_name text, p_email text, p_date date, p_slot text,
  p_guests int, p_table_id uuid, p_notes text default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_table  cafe_tables%rowtype;
  v_code   text;
  v_chars  constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if coalesce(trim(p_name), '') = '' or length(p_name) > 80 then
    raise exception 'INVALID_NAME';
  end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email) > 120 then
    raise exception 'INVALID_EMAIL';
  end if;
  if p_date < current_date or p_date > current_date + 60 then
    raise exception 'INVALID_DATE';
  end if;
  if not (p_slot = any (reservation_slots(p_date))) then
    raise exception 'INVALID_SLOT';
  end if;
  if p_date = current_date and p_slot::time <= (now() at time zone 'Africa/Tunis')::time then
    raise exception 'SLOT_PASSED';
  end if;

  select * into v_table from cafe_tables where id = p_table_id and active;
  if not found then
    raise exception 'INVALID_TABLE';
  end if;
  if p_guests < 1 or p_guests > v_table.seats then
    raise exception 'TOO_MANY_GUESTS';
  end if;

  loop
    v_code := 'AR-';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from reservations where code = v_code);
  end loop;

  begin
    insert into reservations (name, email, date, time, slot, guests, table_id, notes, code, status)
    values (trim(p_name), lower(trim(p_email)), p_date, p_slot::time, p_slot,
            p_guests, p_table_id, nullif(trim(p_notes), ''), v_code, 'Pending');
  exception when unique_violation then
    raise exception 'TABLE_TAKEN';
  end;

  return v_code;
end $$;

-- Look up one reservation: needs BOTH the code and the e-mail used to book.
create or replace function public.get_reservation(p_code text, p_email text)
returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'code', r.code, 'name', r.name, 'date', r.date::date, 'slot', coalesce(r.slot, left(r.time::text, 5)),
    'guests', r.guests, 'status', r.status, 'notes', r.notes,
    'table_label', t.label, 'zone', t.zone,
    'created_at', r.created_at, 'confirmed_at', r.confirmed_at)
  from reservations r
  left join cafe_tables t on t.id = r.table_id
  where upper(r.code) = upper(trim(p_code))
    and lower(r.email) = lower(trim(p_email))
  limit 1
$$;

revoke all on function public.get_taken_tables(date, text)                       from public;
revoke all on function public.create_reservation(text, text, date, text, int, uuid, text) from public;
revoke all on function public.get_reservation(text, text)                         from public;
grant execute on function public.get_taken_tables(date, text)                       to anon, authenticated;
grant execute on function public.create_reservation(text, text, date, text, int, uuid, text) to anon, authenticated;
grant execute on function public.get_reservation(text, text)                         to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. PRODUCT IMAGES (Supabase Storage)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Manager uploads product images" on storage.objects;
create policy "Manager uploads product images" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images');

drop policy if exists "Manager updates product images" on storage.objects;
create policy "Manager updates product images" on storage.objects
  for update to authenticated using (bucket_id = 'product-images');

drop policy if exists "Manager deletes product images" on storage.objects;
create policy "Manager deletes product images" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images');

-- ---------------------------------------------------------------------
-- 7. STARTER DATA (only inserted when the tables are empty)
-- ---------------------------------------------------------------------
insert into public.products (name, description, price, category, image_url, featured)
select * from (values
  ('Espresso',       'Strong and bold, a single shot of our house blend', 3.50, 'Hot Drinks',  'assets/image/espr.png',      true),
  ('Cappuccino',     'Rich espresso with velvety milk foam',             4.50, 'Hot Drinks',  'assets/image/cappu.png',     true),
  ('Café Latte',     'Smooth espresso with steamed milk',                5.00, 'Hot Drinks',  'assets/image/latte.png',     false),
  ('Iced Coffee',    'Cool and refreshing, served over ice',             8.00, 'Cold Drinks', 'assets/image/icecoffee.png', true),
  ('Frappuccino',    'Sweet, blended and topped with cream',             8.00, 'Cold Drinks', 'assets/image/frap.png',      true),
  ('Croissant',      'Flaky, buttery and baked every morning',           4.00, 'Pastries',    'assets/image/croi.png',      false),
  ('Cinnamon Roll',  'Soft swirl with cinnamon and glaze',               6.50, 'Pastries',    'assets/image/spi.png',       false),
  ('Chocolate Cake', 'Moist dark chocolate layers',                      8.00, 'Desserts',    'assets/image/choc.png',      false),
  ('Pancakes',       'Soft and fluffy, with maple syrup',                7.50, 'Desserts',    'assets/image/pan.png',       false)
) as v(name, description, price, category, image_url, featured)
where not exists (select 1 from public.products);

insert into public.cafe_tables (label, seats, zone, shape, pos_x, pos_y)
select * from (values
  ('T1', 2, 'Indoor',  'round',  14, 18), ('T2', 2, 'Indoor',  'round',  14, 50),
  ('T3', 2, 'Indoor',  'round',  14, 82), ('T4', 4, 'Indoor',  'square', 38, 22),
  ('T5', 4, 'Indoor',  'square', 38, 62), ('T6', 4, 'Indoor',  'square', 60, 22),
  ('T7', 4, 'Indoor',  'square', 60, 62), ('T8', 6, 'Indoor',  'rect',   85, 42),
  ('P1', 2, 'Terrace', 'round',  18, 30), ('P2', 2, 'Terrace', 'round',  18, 72),
  ('P3', 4, 'Terrace', 'square', 48, 30), ('P4', 4, 'Terrace', 'square', 48, 72),
  ('P5', 6, 'Terrace', 'rect',   80, 50)
) as v(label, seats, zone, shape, pos_x, pos_y)
where not exists (select 1 from public.cafe_tables);
