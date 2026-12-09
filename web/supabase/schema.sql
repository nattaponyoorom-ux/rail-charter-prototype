-- =====================================================================
--  ฐานข้อมูลเว็บเช่ารถโดยสารจัดเฉพาะ (Supabase / PostgreSQL)
--  วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run
--  รันซ้ำได้ (ไม่ลบข้อมูลเดิม) ใช้เมื่อแก้ไฟล์นี้แล้วอยากอัปเดตฐานข้อมูล
--
--  ตาราง
--    site_config       ค่าเว็บ (รถ อัตรา สถานี ที่เที่ยว ประกาศ เงื่อนไข) 1 แถว · ทุกคนอ่านได้
--    bookings          คิวรถ (ไม่มีชื่อ/เบอร์โทร) · ทุกคนอ่านได้ ใช้ตรวจวันว่าง · ori/stn = สถานีต้นทาง/ปลายทางที่เลือก
--    booking_contacts  ชื่อ หน่วยงาน เบอร์โทร · เฉพาะเจ้าหน้าที่
--    staff             บัญชีที่เป็นเจ้าหน้าที่ · อ่านผ่าน API ไม่ได้
--    changes           ประวัติการแก้ไข (ใคร ทำอะไร เมื่อไร) · เฉพาะเจ้าหน้าที่
--    staff_events      ปฏิทินงานของเจ้าหน้าที่ (นัดหมาย ประชุม) · เฉพาะเจ้าหน้าที่
--    ratings           ผลประเมินความพึงพอใจหลังเดินทาง · เฉพาะเจ้าหน้าที่อ่านได้
--    login_log         ใครเข้า/ออกระบบหลังบ้านเมื่อไร · เฉพาะเจ้าหน้าที่อ่านได้ เขียนผ่าน log_login
--  แอดมินเพิ่ม/ลบบัญชีและตั้งรหัสผ่านจากหน้าเว็บผ่าน add_staff_account / remove_staff / set_staff_password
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

create table if not exists public.staff (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  email    text,
  added_at timestamptz not null default now()
);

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
create policy "staff reads logins" on public.login_log for select to authenticated using ((select public.is_staff()));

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
  if v_price < 1 or v_people < 0 or v_people > 9999 then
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
  insert into public.booking_contacts (ref, name, org, phone) values (v_ref, v_name, v_org, v_phone);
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

-- ---------- ประวัติการเข้าสู่ระบบ ----------
-- เรียกหลังเข้าสู่ระบบและก่อนออก · อีเมลอ่านจาก token ไม่รับจากหน้าเว็บ · บัญชีที่ไม่ใช่เจ้าหน้าที่บันทึกเป็น 'denied'
create or replace function public.log_login(p_event text, p_agent text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := left(coalesce(auth.jwt() ->> 'email', ''), 200);
begin
  if auth.uid() is null then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if p_event is null or p_event not in ('login', 'logout') then raise exception 'BAD_INPUT event' using errcode = '22023'; end if;
  if (select count(*) from public.login_log l where l.email = v_email and l.at > now() - interval '10 minutes') >= 30 then return; end if;
  insert into public.login_log (email, event, agent)
  values (v_email, case when public.is_staff() then p_event else 'denied' end, left(coalesce(p_agent, ''), 120));
end $$;

-- ---------- บัญชีแอดมิน (เฉพาะเจ้าหน้าที่เรียกได้ ทุกคนมีสิทธิ์เท่ากัน) ----------
create or replace function public.list_staff()
returns table (email text, added_at timestamptz, last_sign_in_at timestamptz, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  return query
    select u.email::text, s.added_at, u.last_sign_in_at, s.user_id = auth.uid()
      from public.staff s join auth.users u on u.id = s.user_id
     order by s.added_at, u.email;
end $$;

-- เพิ่มแอดมิน → 'created' สร้างบัญชีใหม่ (ยืนยันอีเมลแล้ว ใช้เข้าได้เลย) / 'restored' อีเมลมีบัญชีอยู่แล้ว ตั้งรหัสใหม่ให้
-- รหัสผ่านเก็บแบบเข้ารหัส bcrypt แบบเดียวกับ Supabase Auth (ไม่มีใครอ่านรหัสจริงได้)
create or replace function public.add_staff_account(p_email text, p_password text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id    uuid;
  v_new   boolean := false;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if length(v_email) > 120 or v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'BAD_EMAIL' using errcode = '22023'; end if;
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then raise exception 'BAD_PASSWORD' using errcode = '22023'; end if;
  select u.id into v_id from auth.users u where lower(u.email) = v_email limit 1;
  if v_id is not null and exists (select 1 from public.staff s where s.user_id = v_id) then raise exception 'DUP_STAFF' using errcode = '23505'; end if;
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
  insert into public.staff (user_id, email) values (v_id, v_email);
  insert into public.changes (message) values ('เพิ่มบัญชีเจ้าหน้าที่ ' || v_email);
  return case when v_new then 'created' else 'restored' end;
end $$;

create or replace function public.set_staff_password(p_email text, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_id uuid;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then raise exception 'BAD_PASSWORD' using errcode = '22023'; end if;
  select s.user_id into v_id from public.staff s join auth.users u on u.id = s.user_id where lower(u.email) = v_email limit 1;
  if v_id is null then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now() where id = v_id;
  insert into public.changes (message) values ('เปลี่ยนรหัสผ่านของบัญชีเจ้าหน้าที่ ' || v_email);
end $$;

-- ลบแอดมิน (ลบตัวเองไม่ได้ จึงเหลืออย่างน้อย 1 คนเสมอ) · ประวัติที่คนนั้นเคยทำยังอยู่
create or replace function public.remove_staff(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_id uuid;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select s.user_id into v_id from public.staff s join auth.users u on u.id = s.user_id where lower(u.email) = v_email limit 1;
  if v_id is null then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if v_id = auth.uid() then raise exception 'DEL_SELF' using errcode = '22023'; end if;
  delete from public.staff where user_id = v_id;
  begin
    delete from auth.users where id = v_id;   -- ลบบัญชีเข้าสู่ระบบด้วย
  exception when others then null;            -- ลบบัญชีไม่ได้ก็ไม่เป็นไร หมดสิทธิ์เจ้าหน้าที่แล้ว
  end;
  insert into public.changes (message) values ('ลบบัญชีเจ้าหน้าที่ ' || v_email);
end $$;

revoke all on function public.log_login(text, text) from public, anon;
revoke all on function public.list_staff() from public, anon;
revoke all on function public.add_staff_account(text, text) from public, anon;
revoke all on function public.set_staff_password(text, text) from public, anon;
revoke all on function public.remove_staff(text) from public, anon;
grant execute on function public.log_login(text, text) to authenticated;
grant execute on function public.list_staff() to authenticated;
grant execute on function public.add_staff_account(text, text) to authenticated;
grant execute on function public.set_staff_password(text, text) to authenticated;
grant execute on function public.remove_staff(text) to authenticated;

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

-- ---------- อัปเดตแบบเรียลไทม์ (ไม่รวมข้อมูลผู้ติดต่อ) ----------
-- ปฏิทินงานและผลประเมิน: ระบบเรียลไทม์ส่งให้เฉพาะผู้ที่อ่านได้ตาม RLS (เจ้าหน้าที่)
do $$
declare t text;
begin
  foreach t in array array['bookings', 'site_config', 'staff_events', 'ratings'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- ที่เก็บภาพรถ (ทุกคนดูได้ เฉพาะเจ้าหน้าที่อัปโหลด) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-images', 'car-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff uploads car images" on storage.objects;
create policy "staff uploads car images" on storage.objects for insert to authenticated
  with check (bucket_id = 'car-images' and (select public.is_staff()));

-- =====================================================================
--  เจ้าหน้าที่คนแรก (ทำหลังสร้างบัญชีที่ Authentication → Users → Add user)
--  คนต่อไปเพิ่มจากหลังบ้าน เมนู ฐานข้อมูลกลาง ได้เลย
--  เปลี่ยนอีเมลแล้วรันเฉพาะบรรทัดนี้:
--
--  insert into public.staff (user_id, email)
--  select id, email from auth.users where email = 'staff@example.com'
--  on conflict (user_id) do nothing;
-- =====================================================================
