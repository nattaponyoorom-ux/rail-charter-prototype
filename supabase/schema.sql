-- =====================================================================
--  ฐานข้อมูลเว็บเช่ารถโดยสารจัดเฉพาะ (Supabase / PostgreSQL)
--  วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run
--  รันซ้ำได้ (ไม่ลบข้อมูลเดิม) ใช้เมื่อแก้ไฟล์นี้แล้วอยากอัปเดตฐานข้อมูล
--
--  ตาราง
--    site_config       ค่าเว็บ (รถ อัตรา สถานี ที่เที่ยว ประกาศ เงื่อนไข) 1 แถว · ทุกคนอ่านได้
--    bookings          คิวรถ (ไม่มีชื่อ/เบอร์โทร) · ทุกคนอ่านได้ ใช้ตรวจวันว่าง · ori/stn = สถานีต้นทาง/ปลายทางที่เลือก
--    booking_contacts  ชื่อ หน่วยงาน เบอร์โทร · เฉพาะเจ้าหน้าที่
--    staff             บัญชีที่เป็นเจ้าหน้าที่ (รหัสพนักงาน/ชื่อผู้ใช้ + ชื่อ-นามสกุล) · อ่านผ่าน API ไม่ได้ ใช้ผ่าน staff_list
--    changes           ประวัติการแก้ไข (ใคร ทำอะไร เมื่อไร) · เฉพาะเจ้าหน้าที่
--    staff_events      ปฏิทินงานของเจ้าหน้าที่ (นัดหมาย ประชุม) · เฉพาะเจ้าหน้าที่
--    ratings           ผลประเมินความพึงพอใจหลังเดินทาง · เฉพาะเจ้าหน้าที่อ่านได้
--    chat_threads / chat_messages  แชทผู้เช่ากับเจ้าหน้าที่ (ผู้เช่าเข้าผ่าน chat_send / chat_fetch เท่านั้น)
--    login_log         ใครเข้า/ออกระบบหลังบ้านเมื่อไร (ชื่อ + รหัสพนักงาน) · เฉพาะผู้ดูแลระบบอ่านได้ เขียนผ่าน log_login
--  ผู้ดูแลระบบ (staff.role = admin) เพิ่ม/แก้/ลบบัญชี เปลี่ยนระดับ และตั้งรหัสผ่านจากหน้าเว็บผ่าน staff_add / staff_update / staff_set_role / staff_remove / staff_set_password
--  ผู้เช่าส่งคำขอผ่านฟังก์ชัน submit_request และส่งผลประเมินผ่าน submit_rating เท่านั้น (เขียนตารางตรงไม่ได้)
--  เจ้าหน้าที่เปลี่ยนสถานะผ่าน set_booking_status (ตรวจคิวเต็มและวันปิดรถในฐานข้อมูล กันยืนยันซ้อน)
--  วันปิดรถ (ซ่อมบำรุง) เก็บใน site_config.data.closures เพราะหน้าลูกค้าต้องเห็นว่าวันนั้นไม่ว่าง
-- =====================================================================

-- ---------- ตาราง ----------
create table if not exists public.site_config (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null default '{}'::jsonb,
  version    int not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.site_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.bookings (
  ref          text primary key check (ref ~ '^DEMO-[A-Z0-9]{4,8}$'),
  car          int not null check (car between 0 and 29),
  dest         int not null check (dest between 0 and 39),
  trip         int not null check (trip in (0, 1)),
  date         date not null,
  back         date,
  people       int not null default 0 check (people between 0 and 99999),
  price        int not null check (price between 0 and 99999999),
  st           int not null default 0 check (st between -2 and 4),
  made         text not null default '' check (length(made) <= 40),
  rate_version text not null default '' check (length(rate_version) <= 120),
  log          jsonb not null default '[]'::jsonb check (jsonb_typeof(log) = 'array'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- วันกลับ: เฉพาะไป-กลับ หลังวันไป และไม่เกิน 30 วัน (ตรงกับ MAX_TRIP_DAYS ใน js/data.js)
  constraint bookings_back_ok check (back is null or (trip = 1 and back > date and back <= date + 30))
);
create index if not exists bookings_car_date on public.bookings (car, date);
-- สถานีปลายทางที่ผู้เช่าเลือก (dest = กลุ่มปลายทางที่ใช้คิดราคา) · คำขอเก่าก่อนมีช่องนี้ = ว่าง
alter table public.bookings add column if not exists stn text not null default '' check (length(stn) <= 60);
-- สถานีต้นทางที่ผู้เช่าเลือก · ว่าง = กรุงเทพ (คำขอเก่า)
alter table public.bookings add column if not exists ori text not null default '' check (length(ori) <= 60);

create table if not exists public.booking_contacts (
  ref   text primary key references public.bookings (ref) on delete cascade,
  name  text not null default '' check (length(name) <= 80),
  org   text not null default '' check (length(org) <= 120),
  phone text not null default '' check (length(phone) <= 20)
);
-- ข้อความถึงเจ้าหน้าที่ที่ผู้เช่าพิมพ์ตอนส่งคำขอ (เฉพาะเจ้าหน้าที่อ่านได้ เหมือนชื่อและเบอร์โทร)
alter table public.booking_contacts add column if not exists msg text not null default '' check (length(msg) <= 500);

create table if not exists public.staff (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  email    text,                                  -- อีเมลที่ใช้ในระบบเข้าสู่ระบบ (บัญชีแบบรหัสพนักงาน = อีเมลภายใน ...@staff.railcharter.local)
  added_at timestamptz not null default now()
);
-- รหัสพนักงาน/ชื่อผู้ใช้ที่พิมพ์ตอนเข้าสู่ระบบ (บัญชีเดิมแบบอีเมล = ว่าง ใช้ email แทน) และชื่อ-นามสกุลที่แสดง
alter table public.staff add column if not exists login text check (login is null or length(login) between 3 and 120);
alter table public.staff add column if not exists name  text not null default '' check (length(name) <= 60);
-- ระดับ: admin = ผู้ดูแลระบบ (จัดการบัญชี ดูรหัสพนักงาน ตั้งรหัสผ่านใหม่ให้คนอื่น) · staff = เจ้าหน้าที่
--   ครั้งแรกที่รัน: บัญชีที่มีอยู่แล้วเป็นผู้ดูแลระบบทั้งหมด (สิทธิ์เท่าเดิม ไม่มีใครถูกล็อกออก) แล้วค่อยปรับระดับจากหลังบ้าน · บัญชีที่เพิ่มหลังจากนี้เริ่มเป็น staff
alter table public.staff add column if not exists role text not null default 'admin' check (role in ('admin', 'staff'));
alter table public.staff alter column role set default 'staff';
create unique index if not exists staff_login_key on public.staff (lower(login)) where login is not null;

create table if not exists public.changes (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  by_email text default (auth.jwt() ->> 'email'),
  message  text not null default ''
);

-- ปฏิทินงานของเจ้าหน้าที่ (วันปิดรถอยู่ใน site_config ไม่ใช่ตารางนี้)
create table if not exists public.staff_events (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'other' check (kind in ('meet', 'meeting', 'other')),
  title      text not null check (length(btrim(title)) between 1 and 120),
  starts     date not null,
  ends       date not null,
  car        int check (car between 0 and 29),
  note       text not null default '' check (length(note) <= 500),
  created_by text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_events_span check (ends >= starts and ends <= starts + 366)
);
create index if not exists staff_events_starts on public.staff_events (starts);

-- ผลประเมินความพึงพอใจ (1 คำขอ ประเมินได้ 1 ครั้ง หลังเดินทางเสร็จสิ้น)
create table if not exists public.ratings (
  ref        text primary key references public.bookings (ref) on delete cascade,
  scores     jsonb not null check (jsonb_typeof(scores) = 'array' and jsonb_array_length(scores) between 1 and 10),
  overall    int not null check (overall between 1 and 5),
  comment    text not null default '' check (length(comment) <= 500),
  created_at timestamptz not null default now()
);

-- ประวัติการเข้าสู่ระบบหลังบ้าน
create table if not exists public.login_log (
  id    bigint generated always as identity primary key,
  at    timestamptz not null default now(),
  email text not null default '' check (length(email) <= 200),
  event text not null check (event in ('login', 'logout', 'denied')),
  agent text not null default '' check (length(agent) <= 120)
);
create index if not exists login_log_at on public.login_log (at desc);

-- อัปเดตเวลาแก้ไขอัตโนมัติ
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();
drop trigger if exists staff_events_touch on public.staff_events;
create trigger staff_events_touch before update on public.staff_events
  for each row execute function public.touch_updated_at();

-- ---------- สิทธิ์ ----------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and role = 'admin');
$$;

alter table public.site_config      enable row level security;
alter table public.bookings         enable row level security;
alter table public.booking_contacts enable row level security;
alter table public.staff            enable row level security;   -- ไม่มี policy = อ่านผ่าน API ไม่ได้
alter table public.changes          enable row level security;
alter table public.staff_events     enable row level security;
alter table public.ratings          enable row level security;   -- ผู้เช่าส่งผ่าน submit_rating เท่านั้น
alter table public.login_log        enable row level security;

drop policy if exists "anyone reads config" on public.site_config;
create policy "anyone reads config" on public.site_config for select to anon, authenticated using (true);

drop policy if exists "anyone reads queue" on public.bookings;
create policy "anyone reads queue" on public.bookings for select to anon, authenticated using (true);
drop policy if exists "staff adds bookings" on public.bookings;
create policy "staff adds bookings" on public.bookings for insert to authenticated with check ((select public.is_staff()));
drop policy if exists "staff edits bookings" on public.bookings;
create policy "staff edits bookings" on public.bookings for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "staff reads contacts" on public.booking_contacts;
create policy "staff reads contacts" on public.booking_contacts for select to authenticated using ((select public.is_staff()));
drop policy if exists "staff adds contacts" on public.booking_contacts;
create policy "staff adds contacts" on public.booking_contacts for insert to authenticated with check ((select public.is_staff()));
drop policy if exists "staff edits contacts" on public.booking_contacts;
create policy "staff edits contacts" on public.booking_contacts for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "staff reads history" on public.changes;
create policy "staff reads history" on public.changes for select to authenticated using ((select public.is_staff()));

drop policy if exists "staff manages events" on public.staff_events;
create policy "staff manages events" on public.staff_events for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "staff reads ratings" on public.ratings;
create policy "staff reads ratings" on public.ratings for select to authenticated using ((select public.is_staff()));

drop policy if exists "staff reads logins" on public.login_log;
create policy "staff reads logins" on public.login_log for select to authenticated using ((select public.is_admin()));   -- เฉพาะผู้ดูแลระบบ

-- สิทธิ์ระดับตาราง (RLS ด้านบนกรองแถวอีกชั้น) — ให้เท่าที่เว็บใช้
revoke all on public.site_config, public.bookings, public.booking_contacts, public.staff, public.changes,
  public.staff_events, public.ratings, public.login_log from anon, authenticated;
grant select on public.site_config to anon, authenticated;
grant select on public.bookings to anon, authenticated;
grant insert, update on public.bookings to authenticated;
grant select, insert, update on public.booking_contacts to authenticated;
grant select on public.changes to authenticated;
grant select, insert, update, delete on public.staff_events to authenticated;
grant select on public.ratings to authenticated;
grant select on public.login_log to authenticated;

-- ---------- วันปิดรถ (ซ่อมบำรุง) ----------
-- จำนวนรถกลุ่ม p_car ที่ปิดในวัน p_day ตาม site_config.data.closures [{car, from, to, n}] · n = 0 คือปิดทั้งกลุ่ม
create or replace function public.closed_units(p_car int, p_day date) returns int
language plpgsql stable security definer set search_path = '' as $$
declare c jsonb; v int := 0; n int;
begin
  for c in select x from public.site_config s,
      jsonb_array_elements(case when jsonb_typeof(s.data -> 'closures') = 'array' then s.data -> 'closures' else '[]'::jsonb end) x
    where s.id = 1 loop
    begin
      if (c ->> 'car')::int = p_car and p_day between (c ->> 'from')::date and (c ->> 'to')::date then
        n := coalesce((c ->> 'n')::int, 0);
        v := v + case when n <= 0 then 1000 else n end;
      end if;
    exception when others then null;   -- ข้ามรายการที่รูปแบบผิด
    end;
  end loop;
  return v;
end $$;

-- ---------- ผู้เช่าส่งคำขอ (ไม่ต้องล็อกอิน) ----------
create or replace function public.submit_request(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_ref    text := p ->> 'ref';
  v_name   text := btrim(coalesce(p ->> 'name', ''));
  v_org    text := btrim(coalesce(p ->> 'org', ''));
  v_phone  text := regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9]', '', 'g');
  v_msg    text := left(btrim(regexp_replace(coalesce(p ->> 'msg', ''), '[<>`]', '', 'g')), 500);
  v_made   text := left(coalesce(p ->> 'made', ''), 40);
  v_stn    text := btrim(regexp_replace(coalesce(p ->> 'stn', ''), '[<>"`]', '', 'g'));
  v_ori    text := btrim(regexp_replace(coalesce(p ->> 'ori', ''), '[<>"`]', '', 'g'));
  v_today  date := (now() at time zone 'Asia/Bangkok')::date;
  v_car int; v_dest int; v_trip int; v_people int; v_price int; v_date date; v_back date;
  v_cars jsonb; v_dests jsonb; v_cap int; v_day date; v_closed int;
begin
  if jsonb_typeof(p) is distinct from 'object' or v_ref is null or v_ref !~ '^DEMO-[A-Z0-9]{4,8}$' then
    raise exception 'BAD_INPUT ref' using errcode = '22023';
  end if;
  begin
    v_car    := (p ->> 'car')::int;
    v_dest   := (p ->> 'dest')::int;
    v_trip   := (p ->> 'trip')::int;
    v_people := coalesce((p ->> 'people')::int, 0);
    v_price  := (p ->> 'price')::int;
    v_date   := (p ->> 'date')::date;
    v_back   := nullif(p ->> 'back', '')::date;
  exception when others then
    raise exception 'BAD_INPUT format' using errcode = '22023';
  end;
  if v_car is null or v_dest is null or v_trip not in (0, 1) or v_date is null or v_price is null then
    raise exception 'BAD_INPUT missing' using errcode = '22023';
  end if;
  -- รถและปลายทางต้องมีอยู่และเปิดให้เช่า (ถ้าเจ้าหน้าที่ตั้งค่าเว็บไว้แล้ว)
  select c.data -> 'cars', c.data -> 'dests' into v_cars, v_dests from public.site_config c where c.id = 1;
  if jsonb_typeof(v_cars) = 'array' and (v_car >= jsonb_array_length(v_cars) or (v_cars -> v_car ->> 'hidden') = 'true') then
    raise exception 'BAD_INPUT car' using errcode = '22023';
  end if;
  if jsonb_typeof(v_dests) = 'array' and (v_dest >= jsonb_array_length(v_dests) or (v_dests -> v_dest ->> 'hidden') = 'true') then
    raise exception 'BAD_INPUT dest' using errcode = '22023';
  end if;
  -- สถานีปลายทาง: ต้องอยู่ในกลุ่มปลายทางที่เลือก (ว่าง = เว็บรุ่นเก่าที่ยังไม่มีช่องเลือกสถานี)
  if length(v_stn) > 60 or (v_stn <> '' and jsonb_typeof(v_dests -> v_dest -> 'stations') = 'array'
      and not ((v_dests -> v_dest -> 'stations') ? v_stn)) then
    raise exception 'BAD_INPUT stn' using errcode = '22023';
  end if;
  -- สถานีต้นทาง: สถานีในกรุงเทพ (ต้องตรงกับ ORIGIN_BKK ใน js/data.js) หรือสถานีในกลุ่มปลายทางที่เปิดอยู่
  --   และต้องไม่ใช่สถานีเดียวกับปลายทาง (ว่าง = เว็บรุ่นเก่า ถือเป็นกรุงเทพ)
  if length(v_ori) > 60 or (v_ori <> '' and v_ori = v_stn)
     or (v_ori <> '' and v_ori not in ('กรุงเทพ', 'กรุงเทพอภิวัฒน์', 'ธนบุรี') and jsonb_typeof(v_dests) = 'array'
         and not exists (select 1 from jsonb_array_elements(v_dests) d
                         where coalesce(d ->> 'hidden', '') <> 'true' and jsonb_typeof(d -> 'stations') = 'array' and (d -> 'stations') ? v_ori)) then
    raise exception 'BAD_INPUT ori' using errcode = '22023';
  end if;
  if v_date <= v_today or v_date > v_today + 400 then
    raise exception 'BAD_DATE' using errcode = '22023';
  end if;
  if v_trip = 0 or v_back = v_date then v_back := null; end if;
  if v_back is not null and (v_back < v_date or v_back > v_date + 30) then
    raise exception 'BAD_BACK' using errcode = '22023';
  end if;
  if v_price < 1 or v_people < 1 or v_people > 9999 then   -- จำนวนผู้เดินทางบังคับกรอก
    raise exception 'BAD_INPUT number' using errcode = '22023';
  end if;
  if v_name = '' or length(v_name) > 80 or length(v_org) > 120 or length(v_phone) not between 9 and 10 then
    raise exception 'BAD_CONTACT' using errcode = '22023';
  end if;
  -- วันปิดรถ (ซ่อมบำรุง): ปิดทั้งกลุ่ม หรือปิดจนไม่เหลือรถให้เช่า ไม่รับคำขอ
  v_cap := case when (v_cars -> v_car ->> 'cap') ~ '^[0-9]{1,3}$' then (v_cars -> v_car ->> 'cap')::int end;
  for v_day in select d::date from generate_series(v_date::timestamp, coalesce(v_back, v_date)::timestamp, interval '1 day') d loop
    v_closed := public.closed_units(v_car, v_day);
    if v_closed >= 1000 or (v_closed > 0 and v_cap is not null and v_closed >= v_cap) then
      raise exception 'CLOSED:%', v_day using errcode = '23P01';
    end if;
  end loop;
  -- กันส่งรัว ๆ (ต้นแบบ: ทั้งระบบไม่เกิน 60 คำขอใน 10 นาที)
  if (select count(*) from public.bookings b where b.created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'BUSY' using errcode = '53400';
  end if;

  begin
    insert into public.bookings (ref, car, dest, stn, ori, trip, date, back, people, price, st, made, rate_version, log)
    values (v_ref, v_car, v_dest, v_stn, v_ori, v_trip, v_date, v_back, v_people, v_price, 0, v_made,
            left(coalesce(p ->> 'rateVersion', ''), 120),
            jsonb_build_array(jsonb_build_object('t', v_made, 'st', 0, 'by', 'ผู้เช่า (ส่งผ่านเว็บ)')));
  exception when unique_violation then
    raise exception 'DUP_REF' using errcode = '23505';
  end;
  insert into public.booking_contacts (ref, name, org, phone, msg) values (v_ref, v_name, v_org, v_phone, v_msg);
  return v_ref;
end $$;

-- ---------- เจ้าหน้าที่เปลี่ยนสถานะ ----------
-- ขั้นถัดไป (0→1→2→3→4) · ปฏิเสธ (0→-1) · ยกเลิก (1–3→-2)
-- ยืนยันคิว (0→1): ล็อกรถกลุ่มนั้นแล้วนับคิวทุกวันจนถึงวันกลับ เต็มหรือปิดรถแล้วไม่ให้ยืนยัน (2 คนกดพร้อมกันก็ไม่เกิน)
create or replace function public.set_booking_status(p_ref text, p_st int, p_t text, p_cap int default null, p_msg text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b        public.bookings%rowtype;
  v_cap    int;
  v_day    date;
  v_used   int;
  v_closed int;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select * into b from public.bookings where ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not ((p_st = b.st + 1 and b.st between 0 and 3)
       or (p_st = -1 and b.st = 0)
       or (p_st = -2 and b.st between 1 and 3)) then
    raise exception 'BAD_STEP % -> %', b.st, p_st using errcode = '22023';
  end if;

  if b.st = 0 and p_st = 1 then
    perform pg_advisory_xact_lock(hashtext('charter-car-' || b.car));
    select (c.data #>> array['cars', b.car::text, 'cap'])::int into v_cap from public.site_config c where c.id = 1;
    v_cap := coalesce(v_cap, p_cap, 0);
    for v_day in select d::date from generate_series(b.date::timestamp, coalesce(b.back, b.date)::timestamp, interval '1 day') d loop
      v_closed := public.closed_units(b.car, v_day);
      if v_closed > 0 and v_closed >= v_cap then raise exception 'CLOSED:%', v_day using errcode = '23P01'; end if;
      select count(*) into v_used from public.bookings x
       where x.car = b.car and x.st >= 1 and x.ref <> b.ref
         and x.date <= v_day and coalesce(x.back, x.date) >= v_day;
      if v_used + v_closed >= v_cap then raise exception 'FULL:%', v_day using errcode = '23P01'; end if;
    end loop;
  end if;

  update public.bookings
     set st = p_st,
         log = log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', p_st, 'by', 'เจ้าหน้าที่'))
   where ref = p_ref
  returning * into b;
  insert into public.changes (message) values (left(coalesce(p_msg, p_ref || ' → ' || p_st), 200));
  return to_jsonb(b);
end $$;

-- ---------- บันทึกค่าเว็บ (กันทับงานกัน: ต้องส่งเลขรุ่นที่อ่านมา) ----------
create or replace function public.save_config(p_data jsonb, p_version int, p_message text default '')
returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data) > 1000000 then
    raise exception 'BAD_CONFIG' using errcode = '22023';
  end if;
  update public.site_config set data = p_data, version = version + 1, updated_at = now()
   where id = 1 and version = p_version
  returning version into v;
  if v is null then raise exception 'CONFLICT 409' using errcode = '40001'; end if;
  insert into public.changes (message) values (left(coalesce(p_message, ''), 200));
  return v;
end $$;

-- บันทึกประวัติจากเว็บ (เช่น นำเข้าคำขอ ย้ายข้อมูล)
create or replace function public.log_change(p_message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  insert into public.changes (message) values (left(coalesce(p_message, ''), 200));
end $$;

-- ---------- ผู้เช่าประเมินความพึงพอใจ (ไม่ต้องล็อกอิน ใช้เลขอ้างอิง) ----------
-- ประเมินได้เมื่อเดินทางเสร็จสิ้น (สถานะ 4) ครั้งเดียวต่อคำขอ · คะแนนแต่ละด้าน 1–5
create or replace function public.submit_rating(p_ref text, p_scores jsonb, p_overall int, p_comment text default '')
returns void
language plpgsql security definer set search_path = '' as $$
declare v_st int; v_bad int;
begin
  if p_ref is null or p_ref !~ '^DEMO-[A-Z0-9]{4,8}$' then raise exception 'BAD_RATING ref' using errcode = '22023'; end if;
  select st into v_st from public.bookings where ref = p_ref;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if v_st <> 4 then raise exception 'NOT_DONE' using errcode = '22023'; end if;
  if jsonb_typeof(p_scores) is distinct from 'array' or jsonb_array_length(p_scores) not between 1 and 10 then
    raise exception 'BAD_RATING scores' using errcode = '22023';
  end if;
  select count(*) into v_bad from jsonb_array_elements(p_scores) s
   where jsonb_typeof(s) <> 'number' or s::text !~ '^[1-5]$';
  if v_bad > 0 or p_overall is null or p_overall not between 1 and 5 or length(coalesce(p_comment, '')) > 500 then
    raise exception 'BAD_RATING value' using errcode = '22023';
  end if;
  if (select count(*) from public.ratings r where r.created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'BUSY' using errcode = '53400';
  end if;
  begin
    insert into public.ratings (ref, scores, overall, comment) values (p_ref, p_scores, p_overall, btrim(coalesce(p_comment, '')));
  exception when unique_violation then
    raise exception 'DUP_RATING' using errcode = '23505';
  end;
end $$;

-- คำขอนี้ประเมินแล้วหรือยัง (ไม่เปิดเผยคะแนน)
create or replace function public.has_rating(p_ref text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ratings where ref = p_ref);
$$;

-- ---------- บัญชีเจ้าหน้าที่: เข้าสู่ระบบด้วยรหัสพนักงานหรือชื่อผู้ใช้ (ไม่ต้องใช้อีเมลจริง) ----------
--  Supabase Auth ระบุบัญชีด้วยอีเมล จึงให้หน้าเว็บแปลงรหัสพนักงาน/ชื่อผู้ใช้เป็น "อีเมลภายใน" แล้วเก็บใน auth.users.email
--    ตัวอย่าง  SRT001 → srt001@staff.railcharter.local   (ไม่มีการส่งอีเมลจริงไปที่นี่)
--    ชื่อภาษาไทย → u + แฮช SHA-256 ตัดเหลือ 32 ตัวอักษร   (คำนวณในหน้าเว็บ js/cloud.js ฟังก์ชัน staffAuthEmail)
--  staff.login = สิ่งที่พิมพ์ตอนเข้าสู่ระบบ · staff.name = ชื่อ-นามสกุลที่แสดงในประวัติ
--  บัญชีเดิมที่ใช้อีเมลจริง (staff.login ว่าง) ยังเข้าสู่ระบบด้วยอีเมลได้ตามเดิม
--  รหัสผ่านเก็บแบบเข้ารหัส bcrypt แบบเดียวกับ Supabase Auth (ไม่มีใครอ่านรหัสจริงได้)

-- ชื่อผู้ทำรายการที่แสดงในประวัติ: "ชื่อ (รหัสพนักงาน)" · บัญชีเดิมแบบอีเมลแสดงอีเมล
create or replace function public.staff_label() returns text
language sql stable security definer set search_path = '' as $$
  select left(coalesce(
    (select case when btrim(s.name) <> '' then s.name || ' (' || coalesce(s.login, s.email) || ')' else coalesce(s.login, s.email) end
       from public.staff s where s.user_id = auth.uid()),
    nullif(auth.jwt() ->> 'email', ''), ''), 200)
$$;
alter table public.changes      alter column by_email   set default public.staff_label();
alter table public.staff_events alter column created_by set default public.staff_label();

-- ---------- ประวัติการเข้าสู่ระบบ ----------
-- เรียกหลังเข้าสู่ระบบและก่อนออก · ชื่อผู้ใช้อ่านจาก token ไม่รับจากหน้าเว็บ · บัญชีที่ไม่ใช่เจ้าหน้าที่บันทึกเป็น 'denied'
create or replace function public.log_login(p_event text, p_agent text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_label text := public.staff_label();
begin
  if auth.uid() is null then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if p_event is null or p_event not in ('login', 'logout') then raise exception 'BAD_INPUT event' using errcode = '22023'; end if;
  if (select count(*) from public.login_log l where l.email = v_label and l.at > now() - interval '10 minutes') >= 30 then return; end if;
  insert into public.login_log (email, event, agent)
  values (v_label, case when public.is_staff() then p_event else 'denied' end, left(coalesce(p_agent, ''), 120));
end $$;

-- ---------- จัดการบัญชีเจ้าหน้าที่ (เฉพาะผู้ดูแลระบบ · เจ้าหน้าที่ตั้งรหัสผ่านของตัวเองได้) ----------
-- ฟังก์ชันรุ่นเก่าที่ใช้อีเมล (ถ้ามี) ลบทิ้ง เปลี่ยนมาใช้ชุด staff_* ด้านล่าง
drop function if exists public.list_staff();
drop function if exists public.add_staff_account(text, text);
drop function if exists public.set_staff_password(text, text);
drop function if exists public.remove_staff(text);
-- รุ่นก่อนมีระดับผู้ดูแล: คืนค่า/รับค่าไม่เหมือนกัน ต้องลบก่อนสร้างใหม่ (ห้ามเหลือ staff_add 4 ช่องไว้ เพราะไม่ตรวจระดับ)
drop function if exists public.staff_me();
drop function if exists public.staff_list();
drop function if exists public.staff_add(text, text, text, text);

-- บัญชีของตัวเอง (ชื่อที่แสดงมุมขวาบน) · ไม่ใช่เจ้าหน้าที่ = ไม่มีแถว
create or replace function public.staff_me() returns table (login text, name text, role text)
language sql stable security definer set search_path = '' as $$
  select coalesce(s.login, s.email), s.name, s.role from public.staff s where s.user_id = auth.uid()
$$;

create or replace function public.staff_list()
returns table (user_id uuid, login text, name text, added_at timestamptz, last_sign_in_at timestamptz, is_me boolean, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  return query
    select s.user_id, coalesce(s.login, s.email), s.name, s.added_at, u.last_sign_in_at, s.user_id = auth.uid(), s.role
      from public.staff s join auth.users u on u.id = s.user_id
     order by s.added_at, s.user_id;
end $$;

-- เพิ่มเจ้าหน้าที่ → {how: 'created' สร้างบัญชีใหม่ | 'restored' มีบัญชีนี้ในระบบอยู่แล้ว ตั้งรหัสใหม่ให้, id}
--   p_email = อีเมลภายในที่หน้าเว็บคำนวณจากรหัสพนักงาน (ตรวจรูปแบบ <ตัวอักษร>@staff.railcharter.local) · หน้าเว็บลองเข้าสู่ระบบจริงทันทีหลังสร้าง
--   รหัสพนักงาน 3–30 ตัว: ตัวอักษรไทย/อังกฤษ ตัวเลข . _ - (ขึ้นต้นและลงท้ายด้วยตัวอักษรหรือตัวเลข ห้ามเว้นวรรค)
create or replace function public.staff_add(p_login text, p_name text, p_email text, p_password text, p_role text default 'staff') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_login text := btrim(coalesce(p_login, ''));
  v_name  text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id    uuid;
  v_new   boolean := false;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if v_login !~ '^[A-Za-z0-9ก-ฺเ-๎๐-๙][A-Za-z0-9._ก-ฺเ-๎๐-๙-]{1,28}[A-Za-z0-9ก-ฺเ-๎๐-๙]$'
     or v_login ~ '\.\.'
     or v_email !~ '^[a-z0-9][a-z0-9._-]{0,62}@staff\.railcharter\.local$' then
    raise exception 'BAD_LOGIN' using errcode = '22023';
  end if;
  if length(v_name) > 60 then raise exception 'BAD_NAME' using errcode = '22023'; end if;
  if p_role is null or p_role not in ('admin', 'staff') then raise exception 'BAD_ROLE' using errcode = '22023'; end if;
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then raise exception 'BAD_PASSWORD' using errcode = '22023'; end if;
  if exists (select 1 from public.staff s where lower(s.login) = lower(v_login)) then raise exception 'DUP_LOGIN' using errcode = '23505'; end if;
  select u.id into v_id from auth.users u where lower(u.email) = v_email limit 1;
  if v_id is not null and exists (select 1 from public.staff s where s.user_id = v_id) then raise exception 'DUP_LOGIN' using errcode = '23505'; end if;
  if v_id is null then
    v_new := true;
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
        extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
        '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
        jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now());
  else
    update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = v_id;
  end if;
  insert into public.staff (user_id, email, login, name, role) values (v_id, v_email, v_login, v_name, p_role);
  insert into public.changes (message) values ('เพิ่มบัญชีเจ้าหน้าที่ ' || v_login || coalesce(' (' || nullif(v_name, '') || ')', '') || case when p_role = 'admin' then ' เป็นผู้ดูแลระบบ' else '' end);
  return jsonb_build_object('how', case when v_new then 'created' else 'restored' end, 'id', v_id);
end $$;

-- แก้ชื่อและรหัสพนักงาน (รหัสพนักงานเปลี่ยน = อีเมลภายในเปลี่ยนตาม · ครั้งหน้าเข้าสู่ระบบด้วยรหัสใหม่) · เปลี่ยนรหัสผ่านใช้ staff_set_password
create or replace function public.staff_update(p_user uuid, p_login text, p_name text, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_login text := btrim(coalesce(p_login, ''));
  v_name  text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  s       public.staff%rowtype;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select * into s from public.staff where user_id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if length(v_name) > 60 then raise exception 'BAD_NAME' using errcode = '22023'; end if;
  if position('@' in v_login) > 0 then
    -- บัญชีเดิมที่ใช้อีเมลจริง: ล็อกอินต้องเป็นอีเมลและตรงกับอีเมลที่เก็บ
    if length(v_login) > 120 or v_login !~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' or v_email <> lower(v_login) then
      raise exception 'BAD_LOGIN' using errcode = '22023';
    end if;
  elsif v_login !~ '^[A-Za-z0-9ก-ฺเ-๎๐-๙][A-Za-z0-9._ก-ฺเ-๎๐-๙-]{1,28}[A-Za-z0-9ก-ฺเ-๎๐-๙]$'
     or v_login ~ '\.\.'
     or v_email !~ '^[a-z0-9][a-z0-9._-]{0,62}@staff\.railcharter\.local$' then
    raise exception 'BAD_LOGIN' using errcode = '22023';
  end if;
  if exists (select 1 from public.staff x where x.user_id <> p_user and lower(coalesce(x.login, x.email)) = lower(v_login))
     or exists (select 1 from auth.users u where lower(u.email) = v_email and u.id <> p_user) then
    raise exception 'DUP_LOGIN' using errcode = '23505';
  end if;
  update public.staff set login = v_login, name = v_name, email = v_email where user_id = p_user;
  update auth.users set email = v_email, updated_at = now() where id = p_user and lower(coalesce(email, '')) <> v_email;
  begin
    update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_email)
     where user_id = p_user and provider = 'email';
  exception when others then null;   -- ตารางตัวตนของ Supabase รุ่นอื่นอาจต่างกัน: เข้าสู่ระบบใช้ auth.users.email อยู่แล้ว
  end;
  insert into public.changes (message) values ('แก้ไขบัญชีเจ้าหน้าที่ ' || v_login || coalesce(' (' || nullif(v_name, '') || ')', ''));
end $$;

create or replace function public.staff_set_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_login text; v_name text;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if p_user is distinct from auth.uid() and not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;   -- ของตัวเองตั้งได้ทุกคน ของคนอื่นเฉพาะผู้ดูแลระบบ
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then raise exception 'BAD_PASSWORD' using errcode = '22023'; end if;
  select coalesce(s.login, s.email), s.name into v_login, v_name from public.staff s where s.user_id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now() where id = p_user;
  insert into public.changes (message) values ('เปลี่ยนรหัสผ่านของบัญชีเจ้าหน้าที่ ' || v_login || coalesce(' (' || nullif(v_name, '') || ')', ''));
end $$;

-- เปลี่ยนระดับ (ต้องเหลือผู้ดูแลระบบอย่างน้อย 1 คนเสมอ)
create or replace function public.staff_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.staff%rowtype;
begin
  lock table public.staff in share row exclusive mode;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if p_role is null or p_role not in ('admin', 'staff') then raise exception 'BAD_ROLE' using errcode = '22023'; end if;
  select * into s from public.staff where user_id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if s.role = p_role then return; end if;
  if p_role = 'staff' and not exists (select 1 from public.staff x where x.role = 'admin' and x.user_id <> p_user) then
    raise exception 'LAST_ADMIN' using errcode = '22023';
  end if;
  update public.staff set role = p_role where user_id = p_user;
  insert into public.changes (message) values ('เปลี่ยนระดับบัญชีเจ้าหน้าที่ ' || coalesce(s.login, s.email) || coalesce(' (' || nullif(s.name, '') || ')', '')
    || case when p_role = 'admin' then ' เป็นผู้ดูแลระบบ' else ' เป็นเจ้าหน้าที่' end);
end $$;

-- ลบเจ้าหน้าที่ (ลบตัวเองไม่ได้ จึงเหลืออย่างน้อย 1 คนเสมอ) · ประวัติที่คนนั้นเคยทำยังอยู่
create or replace function public.staff_remove(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_login text; v_name text;
begin
  lock table public.staff in share row exclusive mode;   -- กันผู้ดูแลสองคนลบ/ลดระดับกันพร้อมกันจนไม่เหลือใคร
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select coalesce(s.login, s.email), s.name into v_login, v_name from public.staff s where s.user_id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if p_user = auth.uid() then raise exception 'DEL_SELF' using errcode = '22023'; end if;
  delete from public.staff where user_id = p_user;
  begin
    delete from auth.users where id = p_user;   -- ลบบัญชีเข้าสู่ระบบด้วย
  exception when others then null;              -- ลบบัญชีไม่ได้ก็ไม่เป็นไร หมดสิทธิ์เจ้าหน้าที่แล้ว
  end;
  insert into public.changes (message) values ('ลบบัญชีเจ้าหน้าที่ ' || v_login || coalesce(' (' || nullif(v_name, '') || ')', ''));
end $$;

revoke all on function public.log_login(text, text) from public, anon;
revoke all on function public.staff_label() from public, anon;
revoke all on function public.staff_me() from public, anon;
revoke all on function public.staff_list() from public, anon;
revoke all on function public.staff_add(text, text, text, text, text) from public, anon;
revoke all on function public.staff_set_role(uuid, text) from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.staff_update(uuid, text, text, text) from public, anon;
revoke all on function public.staff_set_password(uuid, text) from public, anon;
revoke all on function public.staff_remove(uuid) from public, anon;
grant execute on function public.log_login(text, text) to authenticated;
grant execute on function public.staff_label() to authenticated;
grant execute on function public.staff_me() to authenticated;
grant execute on function public.staff_list() to authenticated;
grant execute on function public.staff_add(text, text, text, text, text) to authenticated;
grant execute on function public.staff_set_role(uuid, text) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.staff_update(uuid, text, text, text) to authenticated;
grant execute on function public.staff_set_password(uuid, text) to authenticated;
grant execute on function public.staff_remove(uuid) to authenticated;

revoke all on function public.submit_request(jsonb) from public;
revoke all on function public.set_booking_status(text, int, text, int, text) from public, anon;
revoke all on function public.save_config(jsonb, int, text) from public, anon;
revoke all on function public.log_change(text) from public, anon;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.closed_units(int, date) from public, anon, authenticated;
revoke all on function public.submit_rating(text, jsonb, int, text) from public;
revoke all on function public.has_rating(text) from public;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.submit_request(jsonb) to anon, authenticated;
grant execute on function public.set_booking_status(text, int, text, int, text) to authenticated;
grant execute on function public.save_config(jsonb, int, text) to authenticated;
grant execute on function public.log_change(text) to authenticated;
grant execute on function public.submit_rating(text, jsonb, int, text) to anon, authenticated;
grant execute on function public.has_rating(text) to anon, authenticated;

-- ---------- แชทระหว่างผู้เช่ากับเจ้าหน้าที่ (ผู้ช่วย "น้องราง" ส่งต่อมาที่นี่) ----------
-- ผู้เช่าไม่ล็อกอิน: เครื่องผู้เช่าสร้างรหัสสนทนาแบบสุ่ม (24–40 ตัวอักษร) เก็บไว้ในเครื่อง รหัสนี้ใช้เป็นกุญแจ
-- อ่านและส่งข้อความได้เฉพาะสนทนาของตนผ่าน chat_send / chat_fetch (ตารางปิด ไม่มีใครอ่านตรงได้ ยกเว้นเจ้าหน้าที่)
-- จำกัดอัตราส่ง: ต่อสนทนา 30 ข้อความ/10 นาที · ทั้งระบบ 400 ข้อความ/10 นาที · สนทนาใหม่ 60/10 นาที
create table if not exists public.chat_threads (
  id               text primary key check (id ~ '^[A-Za-z0-9]{24,40}$'),
  name             text not null default '' check (length(name) <= 80),
  topic            text not null default '' check (length(topic) <= 200),
  ref              text not null default '' check (ref = '' or ref ~ '^DEMO-[A-Z0-9]{4,8}$'),
  closed           boolean not null default false,
  created_at       timestamptz not null default now(),
  last_at          timestamptz not null default now(),
  last_customer_at timestamptz not null default 'epoch',
  staff_read_at    timestamptz not null default 'epoch'
);
create table if not exists public.chat_messages (
  id         bigint generated always as identity primary key,
  thread     text not null references public.chat_threads(id) on delete cascade,
  who        text not null check (who in ('customer', 'staff')),
  by_name    text not null default '' check (length(by_name) <= 200),
  body       text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_thread_idx on public.chat_messages (thread, id);
create index if not exists chat_threads_last_idx on public.chat_threads (last_at desc);
alter table public.chat_threads  enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_threads, public.chat_messages from public, anon, authenticated;
grant select on public.chat_threads, public.chat_messages to authenticated;
drop policy if exists "staff reads chat threads" on public.chat_threads;
create policy "staff reads chat threads" on public.chat_threads for select to authenticated using ((select public.is_staff()));
drop policy if exists "staff reads chat messages" on public.chat_messages;
create policy "staff reads chat messages" on public.chat_messages for select to authenticated using ((select public.is_staff()));

create or replace function public.chat_send(p_thread text, p_body text, p_name text default '', p_topic text default '', p_ref text default '')
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '[<>"`]', '', 'g')), 80);
  v_topic text := left(btrim(regexp_replace(coalesce(p_topic, ''), '[<>"`]', '', 'g')), 200);
  v_ref text := upper(btrim(coalesce(p_ref, '')));
  v_id bigint;
begin
  if p_thread is null or p_thread !~ '^[A-Za-z0-9]{24,40}$' then raise exception 'BAD_INPUT thread' using errcode = '22023'; end if;
  if length(v_body) not between 1 and 1000 then raise exception 'BAD_INPUT body' using errcode = '22023'; end if;
  if v_ref <> '' and v_ref !~ '^DEMO-[A-Z0-9]{4,8}$' then v_ref := ''; end if;
  if exists (select 1 from public.chat_threads t where t.id = p_thread and t.closed) then raise exception 'CLOSED' using errcode = 'P0001'; end if;   -- เจ้าหน้าที่ปิดสนทนาแล้ว ผู้เช่าตอบกลับไม่ได้ (เริ่มสนทนาใหม่ได้ด้วยรหัสใหม่)
  if (select count(*) from public.chat_messages m where m.thread = p_thread and m.who = 'customer' and m.created_at > now() - interval '10 minutes') >= 30
     or (select count(*) from public.chat_messages m where m.who = 'customer' and m.created_at > now() - interval '10 minutes') >= 400
     or (not exists (select 1 from public.chat_threads t where t.id = p_thread)
         and (select count(*) from public.chat_threads t where t.created_at > now() - interval '10 minutes') >= 60) then
    raise exception 'BUSY' using errcode = '53400';
  end if;
  insert into public.chat_threads (id, name, topic, ref, last_at, last_customer_at) values (p_thread, v_name, v_topic, v_ref, now(), now())
  on conflict (id) do update set
    closed = false, last_at = now(), last_customer_at = now(),
    name = case when public.chat_threads.name = '' then excluded.name else public.chat_threads.name end,
    topic = case when excluded.topic <> '' then excluded.topic else public.chat_threads.topic end,
    ref = case when excluded.ref <> '' then excluded.ref else public.chat_threads.ref end;
  insert into public.chat_messages (thread, who, body) values (p_thread, 'customer', v_body) returning id into v_id;
  return v_id;
end $$;

-- ผู้เช่าดึงข้อความของสนทนาตนเอง (id > p_after) · มี 1 แถวเสมอถ้าสนทนามีอยู่ (id เป็นค่าว่างถ้าไม่มีข้อความใหม่) ใช้บอกสถานะปิดด้วย
drop function if exists public.chat_fetch(text, bigint);   -- เปลี่ยนคอลัมน์ที่คืนค่า (เพิ่ม staff_read_at = เจ้าหน้าที่อ่านถึงเมื่อไร)
create or replace function public.chat_fetch(p_thread text, p_after bigint default 0)
returns table (id bigint, who text, by_name text, body text, created_at timestamptz, closed boolean, staff_read_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.who, m.by_name, m.body, m.created_at, t.closed, t.staff_read_at
    from public.chat_threads t
    left join public.chat_messages m on m.thread = t.id and m.id > coalesce(p_after, 0)
   where t.id = p_thread
   order by m.id
   limit 200
$$;

create or replace function public.chat_staff_reply(p_thread text, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_body text := btrim(coalesce(p_body, '')); v_id bigint;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if length(v_body) not between 1 and 1000 then raise exception 'BAD_INPUT body' using errcode = '22023'; end if;
  if not exists (select 1 from public.chat_threads t where t.id = p_thread) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  insert into public.chat_messages (thread, who, by_name, body)
    values (p_thread, 'staff', coalesce(nullif(btrim((select s.name from public.staff s where s.user_id = auth.uid())), ''), 'เจ้าหน้าที่'), v_body)
    returning id into v_id;
  update public.chat_threads set last_at = now(), staff_read_at = now(), closed = false where id = p_thread;
  return v_id;
end $$;

create or replace function public.chat_mark_read(p_thread text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  update public.chat_threads set staff_read_at = now() where id = p_thread;
end $$;

create or replace function public.chat_set_closed(p_thread text, p_closed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  update public.chat_threads set closed = coalesce(p_closed, true), staff_read_at = now() where id = p_thread;
end $$;

create or replace function public.chat_delete(p_thread text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select t.name into v_name from public.chat_threads t where t.id = p_thread;
  if not found then return; end if;
  delete from public.chat_threads where id = p_thread;   -- ข้อความในสนทนาถูกลบตามด้วย (on delete cascade)
  perform public.log_change('ลบแชทผู้เช่า' || case when coalesce(v_name, '') <> '' then ' ' || left(v_name, 40) else '' end);
end $$;

-- ---------- ลบข้อมูลการจอง (เฉพาะเจ้าหน้าที่ ต้องยืนยันด้วยรหัสผ่านของตัวเอง + เขียนประวัติ) ----------
-- ลบคำขอ + ข้อมูลผู้ติดต่อ + ผลประเมิน (ตามด้วย on delete cascade) + บันทึก/นัดติดตามของคำขอนั้น
-- รหัสผ่านผิด: ไม่ลบ และบันทึกประวัติ · ผิด 5 ครั้งใน 10 นาที = ล็อกชั่วคราว (LOCKED)
create or replace function public.booking_delete(p_ref text, p_password text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_who text; v_email text; v_b record; v_ok boolean;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if p_ref is null or p_ref !~ '^DEMO-[A-Z0-9]{4,8}$' then raise exception 'BAD_INPUT' using errcode = '22023'; end if;
  if p_password is null or length(p_password) < 1 or octet_length(p_password) > 72 then return 'BAD_PASSWORD'; end if;
  select coalesce(nullif(s.name, ''), s.login, s.email), u.email,
         u.encrypted_password is not null and u.encrypted_password = extensions.crypt(p_password, u.encrypted_password)
    into v_who, v_email, v_ok
    from auth.users u left join public.staff s on s.user_id = u.id where u.id = auth.uid();
  if v_email is null then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if (select count(*) from public.changes c where c.by_email = public.staff_label() and c.at > now() - interval '10 minutes'
        and c.message like 'ใส่รหัสผ่านผิดตอนลบข้อมูลการจอง%') >= 5 then
    raise exception 'LOCKED' using errcode = '42501';
  end if;
  select * into v_b from public.bookings where ref = p_ref;
  if not found then return 'NOT_FOUND'; end if;
  if not coalesce(v_ok, false) then
    insert into public.changes (message) values ('ใส่รหัสผ่านผิดตอนลบข้อมูลการจอง ' || p_ref || ' (' || left(v_who, 40) || ')');
    return 'BAD_PASSWORD';
  end if;
  delete from public.staff_events where right(title, length(p_ref)) = p_ref and title ~ '^(📝|⏰) ';
  delete from public.bookings where ref = p_ref;   -- ผู้ติดต่อและผลประเมินถูกลบตามด้วย
  insert into public.changes (message) values (left('ลบข้อมูลการจอง ' || p_ref || ' (รถ ' || v_b.car || ' · เดินทาง ' || v_b.date || ' · สถานะ ' || v_b.st || ') โดย ' || left(v_who, 40), 200));
  return 'OK';
end $$;

revoke all on function public.chat_send(text, text, text, text, text) from public;
revoke all on function public.chat_fetch(text, bigint) from public;
revoke all on function public.chat_staff_reply(text, text) from public, anon;
revoke all on function public.chat_mark_read(text) from public, anon;
revoke all on function public.chat_set_closed(text, boolean) from public, anon;
revoke all on function public.chat_delete(text) from public, anon;
revoke all on function public.booking_delete(text, text) from public, anon;
grant execute on function public.chat_send(text, text, text, text, text) to anon, authenticated;
grant execute on function public.chat_fetch(text, bigint) to anon, authenticated;
grant execute on function public.chat_staff_reply(text, text) to authenticated;
grant execute on function public.chat_mark_read(text) to authenticated;
grant execute on function public.chat_set_closed(text, boolean) to authenticated;
grant execute on function public.chat_delete(text) to authenticated;
grant execute on function public.booking_delete(text, text) to authenticated;

-- ---------- อัปเดตแบบเรียลไทม์ (ไม่รวมข้อมูลผู้ติดต่อ) ----------
-- ปฏิทินงานและผลประเมิน: ระบบเรียลไทม์ส่งให้เฉพาะผู้ที่อ่านได้ตาม RLS (เจ้าหน้าที่)
do $$
declare t text;
begin
  foreach t in array array['bookings', 'site_config', 'staff_events', 'ratings', 'chat_threads', 'chat_messages'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- ตัวนับรวมรายวัน (หน้าสถิติหลังบ้าน) ----------
--   เก็บเฉพาะจำนวนครั้งต่อวัน ไม่มีข้อมูลบุคคล: visit = เข้าเว็บ, check = ตรวจคิวและราคา, full:<ลำดับรถ> = ตรวจแล้วไม่ว่าง
create table if not exists public.site_stats (
  day date not null,
  k   text not null check (k ~ '^(visit|check|full:[0-9]{1,2})$'),
  n   int  not null default 0 check (n >= 0),
  primary key (day, k)
);
alter table public.site_stats enable row level security;
revoke all on public.site_stats from public, anon, authenticated;
grant select on public.site_stats to authenticated;
drop policy if exists "staff reads site stats" on public.site_stats;
create policy "staff reads site stats" on public.site_stats for select to authenticated using ((select public.is_staff()));

create or replace function public.bump_stat(p_k text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_k is null or p_k !~ '^(visit|check|full:[0-9]{1,2})$' then raise exception 'BAD_INPUT' using errcode = '22023'; end if;
  insert into public.site_stats as s (day, k, n) values ((now() at time zone 'Asia/Bangkok')::date, p_k, 1)
  on conflict (day, k) do update set n = s.n + 1 where s.n < 1000000;
end $$;
revoke all on function public.bump_stat(text) from public;
grant execute on function public.bump_stat(text) to anon, authenticated;

-- ---------- ที่เก็บภาพรถ (ทุกคนดูได้ เฉพาะเจ้าหน้าที่อัปโหลด) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-images', 'car-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff uploads car images" on storage.objects;
create policy "staff uploads car images" on storage.objects for insert to authenticated
  with check (bucket_id = 'car-images' and (select public.is_staff()));

-- =====================================================================
--  ผู้ดูแลระบบคนแรก (ใช้กู้สิทธิ์ได้ด้วยถ้าไม่เหลือผู้ดูแลระบบ · ทำหลังสร้างบัญชีที่ Authentication → Users → Add user · ติ๊ก Auto Confirm User)
--  คนต่อไปเพิ่มจากหลังบ้าน เมนู ฐานข้อมูลกลาง → เจ้าหน้าที่ → เพิ่มเจ้าหน้าที่ ได้เลย (ใช้รหัสพนักงานหรือชื่อ ไม่ต้องมีอีเมล)
--
--  แบบ ก. ใช้อีเมลจริง  (เปลี่ยนอีเมลแล้วรันเฉพาะส่วนนี้):
--
--  insert into public.staff (user_id, email, role)
--  select id, email, 'admin' from auth.users where email = 'staff@example.com'
--  on conflict (user_id) do update set role = 'admin';
--
--  แบบ ข. ใช้รหัสพนักงาน  (สร้างบัญชีที่ Add user ด้วยอีเมล  srt001@staff.railcharter.local  แล้วรัน):
--
--  insert into public.staff (user_id, email, login, name, role)
--  select id, email, 'SRT001', 'ผู้ดูแลระบบ', 'admin' from auth.users where email = 'srt001@staff.railcharter.local'
--  on conflict (user_id) do update set role = 'admin';
--  → เข้าสู่ระบบที่หน้าหลังบ้านด้วยรหัสพนักงาน  SRT001  และรหัสผ่านที่ตั้งไว้ (ตั้งให้ยาวและไม่ซ้ำกับที่อื่น)
-- =====================================================================
