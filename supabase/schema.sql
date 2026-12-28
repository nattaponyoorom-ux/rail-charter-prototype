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
--    ratings           ผลประเมินความพึงพอใจหลังเดินทาง · เฉพาะเจ้าหน้าที่อ่านได้ · หน้าลูกค้าเห็นเฉพาะยอดรวมและความคิดเห็นที่อนุญาต ผ่าน car_reviews
--    booking_payments  สมุดรับเงินรายคำขอ · เฉพาะเจ้าหน้าที่ · เขียนผ่าน add_payment / void_payment
--    booking_checks    การโทรศัพท์ยืนยันก่อนยืนยันคิว เหตุผลที่ยืนยันข้ามลำดับ และคำขอไม่จริง · เฉพาะเจ้าหน้าที่ · เขียนผ่าน set_booking_status
--    survey_responses  คำตอบแบบประเมินโครงงาน (ไม่ระบุตัวตน) · อ่านได้เฉพาะเจ้าหน้าที่ · เขียนผ่าน submit_survey / survey_skip
--    chat_threads / chat_messages  แชทผู้เช่ากับเจ้าหน้าที่ (ผู้เช่าเข้าผ่าน chat_send / chat_fetch เท่านั้น)
--    login_log         ใครเข้า/ออกระบบหลังบ้านเมื่อไร (ชื่อ + รหัสพนักงาน) · เฉพาะผู้ดูแลระบบอ่านได้ เขียนผ่าน log_login
--  ผู้ดูแลระบบ (staff.role = admin) เพิ่ม/แก้/ลบบัญชี เปลี่ยนระดับ และตั้งรหัสผ่านจากหน้าเว็บผ่าน staff_add / staff_update / staff_set_role / staff_remove / staff_set_password
--  ผู้เช่าส่งคำขอผ่านฟังก์ชัน submit_request และส่งผลประเมินผ่าน submit_rating เท่านั้น (เขียนตารางตรงไม่ได้)
--  เจ้าหน้าที่เปลี่ยนสถานะผ่าน set_booking_status (ตรวจคิวเต็มและวันปิดรถในฐานข้อมูล กันยืนยันซ้อน)
--    rate_hits / rate_salt  นับจำนวนครั้งต่อผู้ส่ง (แฮชของ IP ผสมค่าสุ่มรายวัน เก็บไม่เกิน 1 วัน ไม่เก็บ IP จริง) · ไม่มีใครอ่านผ่าน API ได้
--  วันปิดรถ (ซ่อมบำรุง) เก็บใน site_config.data.closures เพราะหน้าลูกค้าต้องเห็นว่าวันนั้นไม่ว่าง
--  อายุข้อมูล: purge_old ลบผู้ติดต่อ แชท และบันทึกภายในที่เก่ากว่า rules.keepDays (หลังบ้าน เมนู ประกาศและเงื่อนไข · 0 = ไม่ลบเอง) ทำงานเมื่อเจ้าหน้าที่เข้าสู่ระบบหรือมีคำขอใหม่
--  ก่อนรันไฟล์นี้: สำรองข้อมูลก่อนทุกครั้ง · รันแล้วดูเลขรุ่นที่ หลังบ้าน → เจ้าหน้าที่และระบบ → ตรวจระบบ (ต้องตรงกับ SCHEMA_VER ใน js/cloud.js)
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

-- สถานะก่อนหน้าและเวลาที่เปลี่ยน: ใช้ให้ผู้ดูแลระบบแก้สถานะที่กดผิดภายใน 24 ชั่วโมง (undo_booking_status)
alter table public.bookings add column if not exists st_prev int check (st_prev between -2 and 4);
alter table public.bookings add column if not exists st_at timestamptz;
-- วันเดินทางเดิมก่อนเลื่อน (move_booking) · มีค่า = ใช้สิทธิ์เลื่อน 1 ครั้งแล้ว
alter table public.bookings add column if not exists moved_from date;
-- เวลาที่ผู้เช่าแจ้งว่าขอรอคิวสำรอง (queue_wait) · ว่าง = ยังไม่ได้แจ้ง · ลำดับในคิวใช้ created_at เสมอ ไม่ใช้ช่องนี้
alter table public.bookings add column if not exists wait_at timestamptz;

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

-- true = ผู้ประเมินยืนยันด้วยเบอร์โทร 4 ตัวท้ายที่ตรงกับคำขอ · false = ผลประเมินเก่าก่อนมีการยืนยัน
alter table public.ratings add column if not exists checked boolean not null default false;
-- รีวิวในหน้าลูกค้า · pub: ผู้เช่ายินยอมให้แสดงความคิดเห็น (true) ให้เฉพาะคะแนน (false) · ว่าง = ประเมินก่อนมีการแจ้งเรื่องรีวิว จึงไม่นำมาใช้
-- shown: ผู้ดูแลระบบตรวจความคิดเห็นแล้ว ให้แสดง (true) ไม่ให้แสดง (false) · ว่าง = รอตรวจ
alter table public.ratings add column if not exists pub boolean;
alter table public.ratings add column if not exists shown boolean;

-- นับจำนวนครั้งต่อผู้ส่ง กันคนเดียวใช้โควตาของทุกคน
create table if not exists public.rate_hits (
  k  text not null,
  h  text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_k on public.rate_hits (k, h, at);
create index if not exists rate_hits_at on public.rate_hits (at);
create table if not exists public.rate_salt (
  day  date primary key,
  salt text not null
);
alter table public.rate_hits enable row level security;
alter table public.rate_salt enable row level security;
revoke all on public.rate_hits, public.rate_salt from public, anon, authenticated;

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
-- ยืนยันตัวตนสองขั้น (แอปสร้างรหัส 6 หลัก · Supabase Auth MFA แบบ TOTP): บัญชีที่เปิดใช้แล้ว ต้องผ่านรหัสขั้นที่สองก่อน (aal2) จึงมีสิทธิ์เจ้าหน้าที่
--   บังคับที่ฐานข้อมูล: รู้รหัสผ่านอย่างเดียวแล้วเรียก API ตรงก็ไม่ได้สิทธิ์ · บัญชีที่ยังไม่เปิดใช้ เข้าได้ตามเดิม
--   อ่านตารางของ Supabase ไม่ได้ (โครงสร้างเปลี่ยน) = ถือว่ายังไม่เปิดใช้ เพื่อไม่ให้ทุกคนถูกล็อกออกพร้อมกัน
create or replace function public.has_mfa(p_user uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (select 1 from auth.mfa_factors f where f.user_id = p_user and f.status::text = 'verified');
exception when undefined_table or undefined_column or insufficient_privilege then return false;
end $$;
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' or not public.has_mfa(auth.uid());
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid()) and public.mfa_ok();
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and role = 'admin') and public.mfa_ok();
$$;

alter table public.site_config      enable row level security;
alter table public.bookings         enable row level security;
alter table public.booking_contacts enable row level security;
alter table public.staff            enable row level security;   -- ไม่มี policy = อ่านผ่าน API ไม่ได้
alter table public.changes          enable row level security;
alter table public.staff_events     enable row level security;
alter table public.ratings          enable row level security;   -- ผู้เช่าส่งผ่าน submit_rating เท่านั้น
alter table public.login_log        enable row level security;

-- การตรวจสอบก่อนยืนยันคิว (เจ้าหน้าที่เท่านั้น · ห้ามเก็บใน bookings เพราะทุกคนอ่านคิวได้)
create table if not exists public.booking_checks (
  ref       text primary key references public.bookings (ref) on delete cascade,
  called_at timestamptz,                                                     -- โทรศัพท์ยืนยันกับผู้เช่าเมื่อ
  called_by text not null default '' check (length(called_by) <= 160),
  skip_note text not null default '' check (length(skip_note) <= 160),       -- เหตุผลที่ยืนยันก่อนคำขอที่ส่งมาก่อน
  fake_at   timestamptz,                                                     -- ปิดเป็นคำขอไม่จริงเมื่อ (ไม่นับในสถิติ)
  fake_by   text not null default '' check (length(fake_by) <= 160)
);
alter table public.booking_checks enable row level security;
revoke all on public.booking_checks from public, anon, authenticated;
grant select on public.booking_checks to authenticated;
drop policy if exists "staff reads checks" on public.booking_checks;
create policy "staff reads checks" on public.booking_checks for select to authenticated using ((select public.is_staff()));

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
    exception when others then
      if (c ->> 'car') = p_car::text then v := v + 1000; end if;   -- รูปแบบผิด: ถือว่าปิดไว้ก่อน ดีกว่ารับจองวันที่ปิดรถ (save_config ไม่ให้บันทึกรูปแบบผิดอยู่แล้ว)
    end;
  end loop;
  return v;
end $$;

-- ---------- จำกัดจำนวนครั้งต่อผู้ส่ง ----------
-- รหัสผู้ส่ง = SHA-256 ของ IP + ค่าสุ่มที่เปลี่ยนทุกวัน (ค่าสุ่มถูกลบแล้วย้อนหา IP ไม่ได้) · ไม่ทราบ IP = null (ใช้เพดานรวมอย่างเดียว)
create or replace function public.client_hash() returns text
language plpgsql security definer set search_path = '' as $$
declare v_ip text; v_salt text; v_day date := (now() at time zone 'Asia/Bangkok')::date;
begin
  begin
    -- cf-connecting-ip เขียนโดยระบบหน้าด่านของ Supabase ผู้เรียกตั้งเองไม่ได้ · ไม่มี = ใช้ค่าแรกของ x-forwarded-for
    v_ip := btrim(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for'), ',', 1));
  exception when others then v_ip := null;
  end;
  if coalesce(v_ip, '') = '' then return null; end if;
  insert into public.rate_salt (day, salt) values (v_day, gen_random_uuid()::text || gen_random_uuid()::text) on conflict (day) do nothing;
  select r.salt into v_salt from public.rate_salt r where r.day = v_day;
  return encode(sha256(convert_to(v_ip || v_salt, 'UTF8')), 'hex');
end $$;
-- บันทึก 1 ครั้ง แล้วตอบว่าเกินเพดานหรือยัง (เพดานเผื่อโรงเรียนหรือเครือข่ายมือถือที่หลายคนใช้ IP เดียวกัน)
create or replace function public.too_many(p_k text, p_h text, p_max int, p_mins int default 10) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_h is null then return false; end if;
  delete from public.rate_hits r where r.at < now() - interval '1 day';
  delete from public.rate_salt r where r.day < (now() at time zone 'Asia/Bangkok')::date;
  insert into public.rate_hits (k, h) values (p_k, p_h);
  return (select count(*) from public.rate_hits r where r.k = p_k and r.h = p_h and r.at > now() - make_interval(mins => p_mins)) > p_max;
end $$;

-- ---------- อายุข้อมูล ----------
-- ลบชื่อ เบอร์โทร ข้อความ บันทึกภายใน และแชท เมื่อเลยวันเดินทางเกิน rules.keepDays วัน (แชทนับจากข้อความล่าสุดหรือวันเดินทาง แล้วแต่วันใดช้ากว่า) · ไม่ได้ตั้ง = 180 · 0 = ไม่ลบเอง
-- คงแถวคำขอไว้ (ไม่มีชื่อหรือเบอร์) เพื่อใช้ทำสถิติ · ประวัติการเข้าสู่ระบบเก็บ 180 วัน · คืนจำนวนรายการที่ลบ
create or replace function public.purge_old() returns int
language plpgsql security definer set search_path = '' as $$
declare v_keep int; v_day date := (now() at time zone 'Asia/Bangkok')::date; v_a int := 0; v_b int := 0;
begin
  select case when (c.data #>> '{rules,keepDays}') ~ '^[0-9]{1,4}$' then (c.data #>> '{rules,keepDays}')::int else 180 end
    into v_keep from public.site_config c where c.id = 1;
  v_keep := coalesce(v_keep, 180);
  delete from public.login_log l where l.at < now() - interval '180 days';
  delete from public.rate_hits r where r.at < now() - interval '1 day';
  delete from public.rate_salt r where r.day < v_day;
  if v_keep = 0 then return 0; end if;
  delete from public.staff_events e using public.bookings b
   where e.title in ('📝 ' || b.ref, '⏰ ' || b.ref) and coalesce(b.back, b.date) < v_day - v_keep;
  delete from public.booking_contacts x using public.bookings b
   where b.ref = x.ref and coalesce(b.back, b.date) < v_day - v_keep;
  get diagnostics v_a = row_count;
  delete from public.chat_threads t where t.last_at < now() - make_interval(days => v_keep)
    and not exists (select 1 from public.bookings b where b.ref = t.ref and coalesce(b.back, b.date) >= v_day - v_keep);   -- แชทของทริปที่ยังไม่ถึงหรือเพิ่งผ่านไป ยังไม่ลบ
  get diagnostics v_b = row_count;
  if v_a + v_b > 0 then
    insert into public.changes (by_email, message) values ('ระบบ', 'ลบข้อมูลส่วนบุคคลที่เก็บครบ ' || v_keep || ' วัน: ผู้ติดต่อ ' || v_a || ' รายการ การสนทนา ' || v_b || ' รายการ');
  end if;
  return v_a + v_b;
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
  -- เบอร์โทร: บ้าน 9 หลัก (02–05, 07) มือถือ 10 หลัก (06–09) และไม่ใช่เลขเดียวกันทั้งหมด (กติกาเดียวกับ normPhone / fakePhone ใน js/core.js)
  if v_phone !~ '^0([2-57][0-9]{7}|[6-9][0-9]{8})$' or v_phone ~ '^0([0-9])\1+$' then
    raise exception 'BAD_TEL' using errcode = '22023';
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
  -- ต่อผู้ส่ง 1 ราย: ไม่เกิน 20 คำขอใน 10 นาที
  if public.too_many('request', public.client_hash(), 20) then raise exception 'BUSY' using errcode = '53400'; end if;
  begin perform public.purge_old(); exception when others then null; end;   -- ลบข้อมูลที่เก็บครบกำหนด · ลบไม่ได้ก็ยังรับคำขอ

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

-- ---------- ตรวจว่ามีรถว่างทุกวันของการเดินทาง ----------
-- ล็อกรถกลุ่มนั้นก่อนนับ (2 คนกดพร้อมกันก็ไม่เกิน) · เต็ม = FULL:<วัน> · ปิดรถ = CLOSED:<วัน>
create or replace function public.check_room(p_ref text, p_car int, p_from date, p_to date, p_cap int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_cap int; v_day date; v_used int; v_closed int;
begin
  perform pg_advisory_xact_lock(hashtext('charter-car-' || p_car));
  select (c.data #>> array['cars', p_car::text, 'cap'])::int into v_cap from public.site_config c where c.id = 1;
  v_cap := coalesce(v_cap, p_cap);
  if v_cap is null then return; end if;   -- ยังไม่เคยเผยแพร่ข้อมูลรถ: ไม่มีจำนวนให้เทียบ
  for v_day in select d::date from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d loop
    v_closed := public.closed_units(p_car, v_day);
    if v_closed > 0 and v_closed >= v_cap then raise exception 'CLOSED:%', v_day using errcode = '23P01'; end if;
    select count(*) into v_used from public.bookings x
     where x.car = p_car and x.st >= 1 and x.ref <> p_ref
       and x.date <= v_day and coalesce(x.back, x.date) >= v_day;
    if v_used + v_closed >= v_cap then raise exception 'FULL:%', v_day using errcode = '23P01'; end if;
  end loop;
end $$;

-- ---------- ลำดับการพิจารณา: ส่งก่อน ได้พิจารณาก่อน ----------
-- จำนวนรถที่เหลือน้อยที่สุดในช่วงวัน (ไม่นับคำขอ p_ref)
create or replace function public.room_left(p_car int, p_from date, p_to date, p_cap int, p_ref text) returns int
language sql stable security definer set search_path = '' as $$
  select min(p_cap - public.closed_units(p_car, d::date)
             - (select count(*)::int from public.bookings x where x.car = p_car and x.st >= 1 and x.ref <> p_ref
                  and x.date <= d::date and coalesce(x.back, x.date) >= d::date))
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
$$;
-- เลขอ้างอิงของคำขอที่ส่งมาก่อน และจะไม่ได้รถถ้ายืนยันคำขอนี้ · ไม่มี = null
--   นับเฉพาะคำขอที่ยังรอยืนยัน ยังไม่ถึงวันเดินทาง และยังมีรถว่างให้อยู่ (กติกาเดียวกับ queueSpot ใน js/core.js)
create or replace function public.queue_ahead(p_ref text, p_cap int) returns text
language plpgsql stable security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_cap int; v_day date; v_n int; v_first text;
begin
  select * into b from public.bookings x where x.ref = p_ref;
  if not found then return null; end if;
  select (c.data #>> array['cars', b.car::text, 'cap'])::int into v_cap from public.site_config c where c.id = 1;
  v_cap := coalesce(v_cap, p_cap);
  if v_cap is null then return null; end if;
  for v_day in select d::date from generate_series(b.date::timestamp, coalesce(b.back, b.date)::timestamp, interval '1 day') d loop
    select count(*), (array_agg(x.ref order by x.created_at, x.ref collate "C"))[1] into v_n, v_first
      from public.bookings x
     where x.car = b.car and x.st = 0 and x.ref <> b.ref and x.date > (now() at time zone 'Asia/Bangkok')::date
       and (x.created_at < b.created_at or (x.created_at = b.created_at and x.ref collate "C" < b.ref collate "C"))
       and x.date <= v_day and coalesce(x.back, x.date) >= v_day
       and public.room_left(x.car, x.date, coalesce(x.back, x.date), v_cap, x.ref) > 0;
    if v_n > 0 and v_n >= public.room_left(b.car, v_day, v_day, v_cap, b.ref) then return v_first; end if;
  end loop;
  return null;
end $$;

-- ผู้เช่าแจ้งว่าขอรอคิวสำรอง หรือเลิกรอ (เจ้าหน้าที่บันทึก · เฉพาะคำขอที่ยังรอยืนยัน)
create or replace function public.queue_wait(p_ref text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if b.st <> 0 then raise exception 'BAD_STEP' using errcode = '22023'; end if;
  update public.bookings x set wait_at = case when coalesce(p_on, false) then coalesce(x.wait_at, now()) end where x.ref = p_ref returning * into b;
  insert into public.changes (message) values (p_ref || case when b.wait_at is null then ' ผู้เช่าไม่ขอรอคิวสำรอง' else ' ผู้เช่าขอรอคิวสำรอง' end);
  return to_jsonb(b);
end $$;
revoke all on function public.room_left(int, date, date, int, text) from public, anon, authenticated;
revoke all on function public.queue_ahead(text, int) from public, anon, authenticated;
revoke all on function public.queue_wait(text, boolean) from public, anon;
grant execute on function public.queue_wait(text, boolean) to authenticated;

-- ---------- เจ้าหน้าที่เปลี่ยนสถานะ ----------
-- ขั้นถัดไป (0→1→2→3→4) · ปฏิเสธ (0→-1) · ยกเลิก (1–3→-2)
-- ยืนยันคิว (0→1): ล็อกรถกลุ่มนั้นแล้วนับคิวทุกวันจนถึงวันกลับ เต็มหรือปิดรถแล้วไม่ให้ยืนยัน (2 คนกดพร้อมกันก็ไม่เกิน)
-- p_more (jsonb) = called: โทรศัพท์ยืนยันกับผู้เช่าแล้ว (ต้องมีเมื่อยืนยันคิว) · skip: เหตุผลที่ยืนยันก่อนคำขอที่ส่งมาก่อน (ต้องมีเมื่อข้ามลำดับ) · fake: ปิดเป็นคำขอไม่จริง
drop function if exists public.set_booking_status(text, int, text, int, text);
create or replace function public.set_booking_status(p_ref text, p_st int, p_t text, p_cap int default null, p_msg text default null, p_more jsonb default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_ahead text; v_ok boolean := false;
  v_skip text := left(btrim(regexp_replace(coalesce(p_more ->> 'skip', ''), '[<>"`]', '', 'g')), 120);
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
    perform public.check_room(b.ref, b.car, b.date, coalesce(b.back, b.date), coalesce(p_cap, 0));
    if coalesce(p_more ->> 'called', '') <> 'true' then raise exception 'NEED_CALL' using errcode = '22023'; end if;
    v_ahead := public.queue_ahead(b.ref, coalesce(p_cap, 0));
    if v_ahead is not null and length(v_skip) < 3 then raise exception 'OUT_OF_ORDER:%', v_ahead using errcode = '22023'; end if;
    v_ok := true;
  end if;

  update public.bookings
     set st = p_st, st_prev = b.st, st_at = now(),
         log = log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', p_st, 'by', 'เจ้าหน้าที่'))
   where ref = p_ref
  returning * into b;
  insert into public.changes (message) values (left(coalesce(p_msg, p_ref || ' → ' || p_st), 200));
  if v_ok then
    insert into public.booking_checks as k (ref, called_at, called_by, skip_note) values (p_ref, now(), public.staff_label(), case when v_ahead is null then '' else v_skip end)
      on conflict (ref) do update set called_at = excluded.called_at, called_by = excluded.called_by, skip_note = excluded.skip_note;
    if v_ahead is not null then
      insert into public.changes (message) values (left(p_ref || ' ยืนยันก่อน ' || v_ahead || ' ซึ่งส่งคำขอมาก่อน เหตุผล: ' || v_skip, 200));
    end if;
  elsif p_st = -1 and p_more ->> 'fake' = 'true' then
    insert into public.booking_checks as k (ref, fake_at, fake_by) values (p_ref, now(), public.staff_label())
      on conflict (ref) do update set fake_at = excluded.fake_at, fake_by = excluded.fake_by;
  end if;
  return to_jsonb(b);
end $$;

-- แก้สถานะที่กดผิด (เฉพาะผู้ดูแลระบบ · ภายใน 24 ชั่วโมง · ถอยได้ 1 ขั้น · ต้องมีเหตุผล) · กลับไปเป็นสถานะที่ถือคิวต้องมีรถว่างอยู่
create or replace function public.undo_booking_status(p_ref text, p_reason text, p_t text default '')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_reason text := left(btrim(regexp_replace(coalesce(p_reason, ''), '[<>"`]', '', 'g')), 120);
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if length(v_reason) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  select * into b from public.bookings where ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if b.st_prev is null or b.st_at is null or b.st_at < now() - interval '24 hours'
     or exists (select 1 from public.ratings r where r.ref = p_ref) then   -- ผู้เช่าประเมินแล้วก็แก้ไม่ได้
    raise exception 'TOO_LATE' using errcode = '22023';
  end if;
  if b.st < 1 and b.st_prev >= 1 then perform public.check_room(b.ref, b.car, b.date, coalesce(b.back, b.date), null); end if;
  if b.st = -1 then update public.booking_checks set fake_at = null, fake_by = '' where ref = p_ref; end if;   -- ไม่ใช่คำขอไม่จริงแล้ว
  insert into public.changes (message) values (left('แก้สถานะที่กดผิด ' || p_ref || ' (' || b.st || ' → ' || b.st_prev || ') เหตุผล: ' || v_reason, 200));
  update public.bookings
     set st = b.st_prev, st_prev = null, st_at = null,
         log = log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', b.st_prev, 'by', 'ผู้ดูแลระบบแก้สถานะที่กดผิด'))
   where ref = p_ref
  returning * into b;
  return to_jsonb(b);
end $$;

-- ---------- กติกาที่เลี่ยงไม่ได้ เมื่อเจ้าหน้าที่เขียนตาราง bookings โดยตรง ----------
-- หน้าเว็บเขียนตรงเพียง 2 กรณี: ปรับราคา และนำเข้าคำขอ (รับคำขอแทนผู้เช่า ย้ายข้อมูล) · เปลี่ยนสถานะต้องผ่าน set_booking_status เท่านั้น
--   แก้แถวเดิม: เปลี่ยนสถานะ รถ วัน หรือเส้นทางไม่ได้ · เพิ่มแถวที่ถือคิวแล้ว: ต้องมีรถว่าง · เปลี่ยนราคา: ฐานข้อมูลจดประวัติเอง
--   ฟังก์ชันในไฟล์นี้ทำงานในสิทธิ์เจ้าของ (current_user ไม่ใช่ authenticated) จึงไม่ถูกกันด้วยกติกานี้
create or replace function public.bookings_guard_check(o jsonb, n jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare k text; v_to date := coalesce((n ->> 'back')::date, (n ->> 'date')::date);
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if o is null then
    if (n ->> 'st')::int between 1 and 3 and v_to >= (now() at time zone 'Asia/Bangkok')::date then
      perform public.check_room(n ->> 'ref', (n ->> 'car')::int, (n ->> 'date')::date, v_to, null);
    end if;
    return;
  end if;
  foreach k in array array['ref', 'st', 'car', 'dest', 'stn', 'ori', 'trip', 'date', 'back', 'created_at', 'st_prev', 'st_at', 'moved_from', 'wait_at'] loop
    if (o -> k) is distinct from (n -> k) then raise exception 'USE_FUNCTION %', k using errcode = '42501'; end if;
  end loop;
  if (o ->> 'price') is distinct from (n ->> 'price') then
    insert into public.changes (message) values ('ปรับราคา ' || (n ->> 'ref') || ' จาก ' || (o ->> 'price') || ' เป็น ' || (n ->> 'price') || ' บาท (บันทึกโดยฐานข้อมูล)');
  end if;
end $$;
create or replace function public.bookings_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.created_at := now(); new.st_prev := null; new.st_at := null; new.moved_from := null; new.wait_at := null;
      perform public.bookings_guard_check(null, to_jsonb(new));
    else
      perform public.bookings_guard_check(to_jsonb(old), to_jsonb(new));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bookings_guard on public.bookings;
create trigger bookings_guard before insert or update on public.bookings
  for each row execute function public.bookings_guard();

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
  -- วันปิดรถต้องอ่านได้ทุกรายการ มิฉะนั้นวันนั้นจะเปิดรับคำขอโดยไม่ตั้งใจ
  if p_data ? 'closures' then
    if jsonb_typeof(p_data -> 'closures') <> 'array' then raise exception 'BAD_CONFIG closures' using errcode = '22023'; end if;
    begin
      if exists (select 1 from jsonb_array_elements(p_data -> 'closures') c
                 where (c ->> 'car')::int is null or (c ->> 'from')::date is null or (c ->> 'to')::date is null
                    or (c ->> 'to')::date < (c ->> 'from')::date or coalesce((c ->> 'n')::int, 0) < 0) then
        raise exception 'BAD' using errcode = '22023';
      end if;
    exception when others then raise exception 'BAD_CONFIG closures' using errcode = '22023';
    end;
  end if;
  -- หน้าเว็บรุ่นก่อนไม่รู้จักแบบประเมิน (survey) และข้อความหน้าแรก (home): บันทึกจากแท็บเก่าต้องไม่ลบค่าสองส่วนนี้
  update public.site_config set data = p_data
      || case when p_data ? 'survey' or not (data ? 'survey') then '{}'::jsonb else jsonb_build_object('survey', data -> 'survey') end
      || case when p_data ? 'home' or not (data ? 'home') then '{}'::jsonb else jsonb_build_object('home', data -> 'home') end, version = version + 1, updated_at = now()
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

-- ---------- ผู้เช่าประเมินความพึงพอใจ (ไม่ต้องล็อกอิน) ----------
-- ประเมินได้เมื่อเดินทางเสร็จสิ้น (สถานะ 4) ครั้งเดียวต่อคำขอ · คะแนนแต่ละด้าน 1–5
-- เลขอ้างอิงเปิดเผยอยู่ในคิว จึงต้องยืนยันว่าเป็นผู้เช่าด้วยเบอร์โทร 4 ตัวท้าย
--   คืน 'OK' | 'BAD_PHONE' ไม่ตรง | 'LOCKED' ผิดครบ 5 ครั้งใน 1 ชั่วโมง | 'NO_CONTACT' ไม่มีเบอร์ในระบบแล้ว · หน้าเว็บรุ่นเก่าที่ไม่ส่งเบอร์มา = NEED_PHONE (ไม่บันทึก)
--   p_pub = ยินยอมให้แสดงความคิดเห็นในหน้ารีวิว (หน้าเว็บรุ่นเก่าไม่ส่งมา = ว่าง ไม่นำไปแสดง)
drop function if exists public.submit_rating(text, jsonb, int, text);
drop function if exists public.submit_rating(text, jsonb, int, text, text);
create or replace function public.submit_rating(p_ref text, p_scores jsonb, p_overall int, p_comment text default '', p_phone text default null, p_pub boolean default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_st int; v_bad int; v_phone text; v_last text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 4);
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
  if (select count(*) from public.ratings r where r.created_at > now() - interval '10 minutes') >= 60 then raise exception 'BUSY' using errcode = '53400'; end if;
  if public.too_many('rating', public.client_hash(), 20) then raise exception 'BUSY' using errcode = '53400'; end if;
  if length(v_last) <> 4 then raise exception 'NEED_PHONE' using errcode = '22023'; end if;
  select regexp_replace(c.phone, '[^0-9]', '', 'g') into v_phone from public.booking_contacts c where c.ref = p_ref;
  if length(coalesce(v_phone, '')) < 9 then return 'NO_CONTACT'; end if;
  perform pg_advisory_xact_lock(hashtext('charter-rate-' || p_ref));
  if (select count(*) from public.rate_hits x where x.k = 'ratefail' and x.h = p_ref and x.at > now() - interval '1 hour') >= 5 then return 'LOCKED'; end if;
  if right(v_phone, 4) <> v_last then
    insert into public.rate_hits (k, h) values ('ratefail', p_ref);
    return 'BAD_PHONE';
  end if;
  -- บอกว่าประเมินแล้วหลังยืนยันเบอร์เท่านั้น (คนนอกใช้เลขอ้างอิงในคิวไล่ถามไม่ได้ว่าใครประเมินแล้ว)
  if exists (select 1 from public.ratings r where r.ref = p_ref) then raise exception 'DUP_RATING' using errcode = '23505'; end if;
  begin
    insert into public.ratings (ref, scores, overall, comment, checked, pub) values (p_ref, p_scores, p_overall, btrim(coalesce(p_comment, '')), true, p_pub);
  exception when unique_violation then
    raise exception 'DUP_RATING' using errcode = '23505';
  end;
  return 'OK';
end $$;

-- เดิมบอกทุกคนว่าคำขอใดประเมินแล้ว ซึ่งใช้จับคู่คะแนนในหน้ารีวิวกับคำขอได้ · ตั้งแต่ฐานข้อมูลรุ่น 20261227 ตอบ false เสมอ คงไว้ให้หน้าเว็บรุ่นเก่าทำงานต่อ
create or replace function public.has_rating(p_ref text) returns boolean
language sql stable security definer set search_path = '' as $$
  select false;
$$;

-- รีวิวในหน้าลูกค้า (ทุกคนอ่านได้): คะแนนนับทุกรายที่ยืนยันแล้ว ไม่ว่าความคิดเห็นจะแสดงหรือไม่ จึงซ่อนคะแนนต่ำไม่ได้
--   คะแนนของรายเดียวต้องเดาไม่ได้: ปรับคะแนนครั้งละ 3 ราย (รายที่ 4–5 รอจนครบ 6) จึงเทียบก่อนและหลังเพื่อหาคะแนนรายล่าสุดไม่ได้ · ไม่ครบ 3 รายไม่ส่งแม้จำนวน · ครบ 6 รายจึงส่งสัดส่วนและคะแนนรายด้าน
--   ความคิดเห็นแสดงเฉพาะที่ผู้เช่ายินยอมและผู้ดูแลระบบตรวจแล้ว (ล่าสุด 20 รายการต่อรถ) · ไม่ส่งเลขอ้างอิงและวันเดินทาง บอกเพียงเดือนที่ประเมิน
create or replace function public.car_reviews() returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (
    select b.car, x.ref, x.overall, x.scores, x.comment, x.created_at, (x.pub and x.shown is true and x.comment <> '') as open
    from public.ratings x join public.bookings b on b.ref = x.ref where x.checked and x.pub is not null
  ), b as (   -- เฉพาะชุดที่ครบ 3 ราย เรียงตามเวลาที่ประเมิน
    select * from (select r.*, row_number() over (partition by r.car order by r.created_at, r.ref) as k, count(*) over (partition by r.car) as total from r) z where z.k <= z.total / 3 * 3
  ), asp as (
    select r.car, e.ord, round(avg((e.v)::text::numeric), 4) as m from b r, jsonb_array_elements(r.scores) with ordinality e(v, ord) group by r.car, e.ord
  ), cars as (
    select r.car, count(*)::int as n, round(avg(r.overall), 4) as m,
      jsonb_build_array(count(*) filter (where r.overall = 1), count(*) filter (where r.overall = 2), count(*) filter (where r.overall = 3), count(*) filter (where r.overall = 4), count(*) filter (where r.overall = 5)) as d
    from b r group by r.car
  ), txt as (
    select r.*, row_number() over (partition by r.car order by r.created_at desc, r.ref) as i from r where r.open
  )
  select jsonb_build_object(
    'cars', coalesce((select jsonb_object_agg(c.car::text, jsonb_build_object('n', c.n, 'avg', c.m, 'd', case when c.n >= 6 then c.d end, 'a', case when c.n >= 6 then (select jsonb_agg(a.m order by a.ord) from asp a where a.car = c.car) end)) from cars c), '{}'::jsonb),
    'list', coalesce((select jsonb_agg(jsonb_build_object('car', t.car, 's', t.overall, 't', t.comment, 'm', to_char(t.created_at at time zone 'Asia/Bangkok', 'YYYY-MM')) order by t.created_at desc, t.ref) from txt t where t.i <= 20), '[]'::jsonb));
$$;

-- ผู้ดูแลระบบตรวจความคิดเห็น: แสดงหรือไม่แสดงในหน้าลูกค้า (ไม่เปลี่ยนคะแนนและข้อความ)
create or replace function public.set_review(p_ref text, p_show boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if p_show is null then raise exception 'BAD_INPUT' using errcode = '22023'; end if;
  update public.ratings r set shown = p_show where r.ref = p_ref and r.pub and r.comment <> '';
  if not found then raise exception 'NO_CONSENT' using errcode = '22023'; end if;
  insert into public.changes (message) values (left(p_ref || case when p_show then ' แสดงความคิดเห็นในหน้ารีวิว' else ' ไม่แสดงความคิดเห็นในหน้ารีวิว' end, 200));
end $$;

-- ผู้เช่าขอถอนความยินยอม: นำความคิดเห็นออกจากหน้ารีวิวถาวร (set_review เปิดกลับไม่ได้อีก) · คะแนนยังนับรวม
create or replace function public.withdraw_review(p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  update public.ratings r set pub = false, shown = false where r.ref = p_ref and r.pub;
  if not found then raise exception 'NO_CONSENT' using errcode = '22023'; end if;
  insert into public.changes (message) values (left(p_ref || ' ผู้เช่าถอนความยินยอมให้แสดงความคิดเห็นในหน้ารีวิว', 200));
end $$;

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
  if p_event = 'login' and public.is_staff() then
    begin perform public.purge_old(); exception when others then null; end;   -- ลบข้อมูลที่เก็บครบกำหนด · ลบไม่ได้ก็ยังเข้าสู่ระบบได้
  end if;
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
returns table (user_id uuid, login text, name text, added_at timestamptz, last_sign_in_at timestamptz, is_me boolean, role text, mfa boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  return query
    select s.user_id, coalesce(s.login, s.email), s.name, s.added_at, u.last_sign_in_at, s.user_id = auth.uid(), s.role, public.has_mfa(s.user_id)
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
  if p_password is null or length(p_password) < 15 or octet_length(p_password) > 72 then raise exception 'BAD_PASSWORD' using errcode = '22023'; end if;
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
  if p_password is null or length(p_password) < 15 or octet_length(p_password) > 72 then raise exception 'BAD_PASSWORD' using errcode = '22023'; end if;
  select coalesce(s.login, s.email), s.name into v_login, v_name from public.staff s where s.user_id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now() where id = p_user;
  begin   -- ตั้งรหัสใหม่แล้ว เครื่องอื่นที่เคยเข้าไว้ต้องเข้าใหม่ (เครื่องที่กำลังใช้อยู่ไม่หลุด) · สิทธิ์ที่ออกไปแล้วหมดอายุเองตามเวลาที่ Supabase ตั้งไว้
    delete from auth.sessions x where x.user_id = p_user and x.id::text is distinct from (auth.jwt() ->> 'session_id');
  exception when others then null;
  end;
  insert into public.changes (message) values ('เปลี่ยนรหัสผ่านของบัญชีเจ้าหน้าที่ ' || v_login || coalesce(' (' || nullif(v_name, '') || ')', ''));
end $$;

-- โทรศัพท์หาย: ผู้ดูแลระบบอีกคนยกเลิกการยืนยันสองขั้นของบัญชีนั้น (ของตัวเองทำไม่ได้ที่นี่ ต้องใช้รหัส 6 หลักที่หน้า "บัญชีของฉัน") · เครื่องที่เข้าไว้ต้องเข้าใหม่
create or replace function public.staff_reset_mfa(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_login text; v_name text;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if p_user is not distinct from auth.uid() then raise exception 'MFA_SELF' using errcode = '22023'; end if;
  select coalesce(s.login, s.email), s.name into v_login, v_name from public.staff s where s.user_id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  delete from auth.mfa_factors f where f.user_id = p_user;
  begin delete from auth.sessions x where x.user_id = p_user; exception when others then null; end;
  insert into public.changes (message) values ('ยกเลิกการยืนยันตัวตนสองขั้นของบัญชีเจ้าหน้าที่ ' || v_login || coalesce(' (' || nullif(v_name, '') || ')', ''));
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
revoke all on function public.has_mfa(uuid) from public, anon, authenticated;
revoke all on function public.mfa_ok() from public, anon, authenticated;
revoke all on function public.staff_reset_mfa(uuid) from public, anon;
grant execute on function public.staff_reset_mfa(uuid) to authenticated;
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
revoke all on function public.set_booking_status(text, int, text, int, text, jsonb) from public, anon;
revoke all on function public.save_config(jsonb, int, text) from public, anon;
revoke all on function public.log_change(text) from public, anon;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.closed_units(int, date) from public, anon, authenticated;
revoke all on function public.check_room(text, int, date, date, int) from public, anon, authenticated;
revoke all on function public.client_hash() from public, anon, authenticated;
revoke all on function public.too_many(text, text, int, int) from public, anon, authenticated;
revoke all on function public.purge_old() from public, anon, authenticated;
revoke all on function public.bookings_guard() from public, anon, authenticated;
revoke all on function public.bookings_guard_check(jsonb, jsonb) from public, anon;
revoke all on function public.undo_booking_status(text, text, text) from public, anon;
grant execute on function public.bookings_guard_check(jsonb, jsonb) to authenticated;   -- เรียกจาก trigger ตอนเจ้าหน้าที่เขียนตรง
grant execute on function public.undo_booking_status(text, text, text) to authenticated;
revoke all on function public.submit_rating(text, jsonb, int, text, text, boolean) from public;
revoke all on function public.car_reviews() from public;
revoke all on function public.set_review(text, boolean) from public, anon;
revoke all on function public.withdraw_review(text) from public, anon;
revoke all on function public.has_rating(text) from public;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.submit_request(jsonb) to anon, authenticated;
grant execute on function public.set_booking_status(text, int, text, int, text, jsonb) to authenticated;
grant execute on function public.save_config(jsonb, int, text) to authenticated;
grant execute on function public.log_change(text) to authenticated;
grant execute on function public.submit_rating(text, jsonb, int, text, text, boolean) to anon, authenticated;
grant execute on function public.car_reviews() to anon, authenticated;
grant execute on function public.set_review(text, boolean) to authenticated;
grant execute on function public.withdraw_review(text) to authenticated;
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
     or public.too_many('chat', public.client_hash(), 60)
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
declare v_ref text;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select t.ref into v_ref from public.chat_threads t where t.id = p_thread;
  if not found then return; end if;
  delete from public.chat_threads where id = p_thread;   -- ข้อความในสนทนาถูกลบตามด้วย (on delete cascade)
  perform public.log_change('ลบการสนทนาของผู้เช่า' || case when coalesce(v_ref, '') <> '' then ' ' || v_ref else '' end);   -- ไม่จดชื่อ เพราะลบแล้วต้องไม่เหลือชื่อในประวัติ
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
--   เก็บเฉพาะจำนวนครั้งต่อวัน ไม่มีข้อมูลบุคคล: visit = เข้าเว็บ, check = ตรวจคิวและราคา, full:<ลำดับรถ> = ตรวจแล้วไม่ว่าง, page:<หน้า> = เปิดหน้านั้น, dev:<อุปกรณ์> = อุปกรณ์ที่ใช้
--   เจ้าหน้าที่ทุกระดับดูได้อย่างเดียว ไม่มีสิทธิ์เพิ่ม แก้ไข หรือลบผ่าน API
create table if not exists public.site_stats (
  day date not null,
  k   text not null,
  n   int  not null default 0 check (n >= 0),
  primary key (day, k)
);
alter table public.site_stats drop constraint if exists site_stats_k_check;
alter table public.site_stats add constraint site_stats_k_check check (k ~ '^(visit|check|full:[0-9]{1,2}|page:(index|about|info|places|cars|quote|track|survey)|dev:(phone|tablet|desktop))$');
alter table public.site_stats enable row level security;
revoke all on public.site_stats from public, anon, authenticated;
grant select on public.site_stats to authenticated;
drop policy if exists "staff reads site stats" on public.site_stats;
create policy "staff reads site stats" on public.site_stats for select to authenticated using ((select public.is_staff()));

create or replace function public.bump_stat(p_k text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_k is null or p_k !~ '^(visit|check|full:[0-9]{1,2}|page:(index|about|info|places|cars|quote|track|survey)|dev:(phone|tablet|desktop))$' then raise exception 'BAD_INPUT' using errcode = '22023'; end if;
  if public.too_many(case when p_k ~ '^(page|dev):' then 'page' else 'stat' end, public.client_hash(), case when p_k ~ '^(page|dev):' then 400 else 120 end) then return; end if;   -- ผู้ส่งรายเดียวเปิดซ้ำจำนวนมาก: ไม่นับ
  insert into public.site_stats as s (day, k, n) values ((now() at time zone 'Asia/Bangkok')::date, p_k, 1)
  on conflict (day, k) do update set n = s.n + 1 where s.n < 1000000;
end $$;
revoke all on function public.bump_stat(text) from public;
grant execute on function public.bump_stat(text) to anon, authenticated;

-- ---------- สมุดรับเงินรายคำขอ (เฉพาะเจ้าหน้าที่) ----------
--   ห้ามเก็บใน bookings.log เพราะทุกคนอ่านคิวได้ · ไม่มีการลบ: ลงผิดให้ยกเลิกรายการพร้อมเหตุผล · ไม่เก็บเลขบัญชีหรือข้อมูลบัตร
create table if not exists public.booking_payments (
  id         bigint generated always as identity primary key,
  ref        text not null references public.bookings (ref) on delete cascade,
  kind       text not null check (kind in ('deposit', 'balance', 'refund')),   -- มัดจำ · ส่วนที่เหลือ · คืนเงิน
  amount     int  not null check (amount between 1 and 99999999),
  paid_on    date not null,
  doc_no     text not null default '' check (length(doc_no) <= 40),            -- เลขที่ใบเสร็จที่หน่วยงานการเงินออก
  note       text not null default '' check (length(note) <= 120),
  by_name    text not null default public.staff_label(),
  created_at timestamptz not null default now(),
  void_at    timestamptz,                                                      -- ยกเลิกรายการเมื่อ (ว่าง = ใช้อยู่)
  void_note  text not null default '' check (length(void_note) <= 160)
);
create index if not exists booking_payments_ref on public.booking_payments (ref);
alter table public.booking_payments enable row level security;
revoke all on public.booking_payments from public, anon, authenticated;
grant select on public.booking_payments to authenticated;
drop policy if exists "staff reads payments" on public.booking_payments;
create policy "staff reads payments" on public.booking_payments for select to authenticated using ((select public.is_staff()));

create or replace function public.add_payment(p_ref text, p_kind text, p_amount int, p_on date, p_doc text default '', p_note text default '') returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_net bigint; v_doc text := left(btrim(regexp_replace(coalesce(p_doc, ''), '[<>"`]', '', 'g')), 40);
  v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[<>"`]', '', 'g')), 120); v_day date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  perform 1 from public.bookings b where b.ref = p_ref for update;   -- ล็อกคำขอ: กดพร้อมกัน 2 เครื่องไม่ลงซ้ำ
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if p_kind is null or p_kind not in ('deposit', 'balance', 'refund') or p_amount is null or p_amount not between 1 and 99999999
     or p_on is null or p_on > v_day or p_on < v_day - 730 then raise exception 'BAD_PAYMENT' using errcode = '22023'; end if;
  if exists (select 1 from public.booking_payments x where x.ref = p_ref and x.kind = p_kind and x.amount = p_amount and x.paid_on = p_on and x.doc_no = v_doc
             and x.void_at is null and x.created_at > now() - interval '1 minute') then raise exception 'DUP_PAYMENT' using errcode = '23505'; end if;
  if p_kind = 'refund' then
    select coalesce(sum(case x.kind when 'refund' then -x.amount else x.amount end), 0) into v_net from public.booking_payments x where x.ref = p_ref and x.void_at is null;
    if p_amount > v_net then raise exception 'BAD_REFUND' using errcode = '22023'; end if;   -- คืนเกินยอดที่รับไว้ไม่ได้
  end if;
  insert into public.booking_payments (ref, kind, amount, paid_on, doc_no, note) values (p_ref, p_kind, p_amount, p_on, v_doc, v_note) returning id into v_id;
  insert into public.changes (message) values (left(p_ref || case p_kind when 'deposit' then ' รับมัดจำ ' when 'balance' then ' รับส่วนที่เหลือ ' else ' คืนเงิน ' end || p_amount || ' บาท' || case when v_doc <> '' then ' เลขที่ ' || v_doc else '' end, 200));
  return v_id;
end $$;
create or replace function public.void_payment(p_id bigint, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.booking_payments%rowtype; v_ref text; v_net bigint; v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[<>"`]', '', 'g')), 160);
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if length(v_note) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  select p.ref into v_ref from public.booking_payments p where p.id = p_id;
  perform 1 from public.bookings b where b.ref = v_ref for update;   -- ล็อกคำขอเหมือน add_payment
  update public.booking_payments p set void_at = now(), void_note = v_note where p.id = p_id and p.void_at is null returning * into x;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  select coalesce(sum(case p.kind when 'refund' then -p.amount else p.amount end), 0) into v_net from public.booking_payments p where p.ref = v_ref and p.void_at is null;
  if x.kind <> 'refund' and v_net < 0 then raise exception 'BAD_VOID' using errcode = '22023'; end if;   -- เงินก้อนนี้คืนผู้เช่าไปแล้ว ต้องยกเลิกรายการคืนก่อน
  insert into public.changes (message) values (left(x.ref || ' ยกเลิกรายการเงิน ' || x.amount || ' บาท เหตุผล: ' || v_note, 200));
end $$;
revoke all on function public.add_payment(text, text, int, date, text, text) from public, anon;
revoke all on function public.void_payment(bigint, text) from public, anon;
grant execute on function public.add_payment(text, text, int, date, text, text) to authenticated;
grant execute on function public.void_payment(bigint, text) to authenticated;

-- ---------- เลื่อนวันเดินทางหลังยืนยันคิว (ระเบียบให้เลื่อนได้ 1 ครั้ง · รถและเส้นทางเดิม) ----------
create or replace function public.move_booking(p_ref text, p_date date, p_back date, p_price int, p_reason text, p_t text default '', p_cap int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; o public.bookings%rowtype; v_reason text := left(btrim(regexp_replace(coalesce(p_reason, ''), '[<>"`]', '', 'g')), 100);
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if length(v_reason) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  select * into o from public.bookings x where x.ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if o.st not between 1 and 3 then raise exception 'BAD_STEP' using errcode = '22023'; end if;
  if o.moved_from is not null then raise exception 'MOVED_ONCE' using errcode = '22023'; end if;
  if p_date is null or p_date <= (now() at time zone 'Asia/Bangkok')::date or p_date > current_date + 730
     or (p_date = o.date and p_back is not distinct from o.back) then raise exception 'BAD_DATE' using errcode = '22023'; end if;
  if p_back is not null and (o.trip <> 1 or p_back <= p_date or p_back > p_date + 30) then raise exception 'BAD_BACK' using errcode = '22023'; end if;
  if p_price is null or p_price not between 0 and 99999999 then raise exception 'BAD_INPUT' using errcode = '22023'; end if;
  perform public.check_room(o.ref, o.car, p_date, coalesce(p_back, p_date), p_cap);
  update public.bookings x
     set date = p_date, back = p_back, price = p_price, moved_from = o.date,
         log = x.log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', o.st, 'by', 'เจ้าหน้าที่', 'move', jsonb_build_array(o.date, p_date))
           || case when p_price <> o.price then jsonb_build_object('adj', jsonb_build_array(o.price, p_price)) else '{}'::jsonb end)
   where x.ref = p_ref
  returning * into b;
  insert into public.changes (message) values (left(p_ref || ' เลื่อนวันเดินทาง ' || o.date || ' → ' || p_date || case when p_price <> o.price then ' ราคา ' || o.price || ' → ' || p_price else '' end || ' เหตุผล: ' || v_reason, 200));
  return to_jsonb(b);
end $$;
revoke all on function public.move_booking(text, date, date, int, text, text, int) from public, anon;
grant execute on function public.move_booking(text, date, date, int, text, text, int) to authenticated;

-- ---------- แบบประเมินโครงงาน (หน้า survey.html · ผลในหลังบ้าน สถิติ → ประเมินโครงงาน) ----------
--   ไม่เก็บชื่อ เบอร์โทร หรือ IP · อ่านได้เฉพาะเจ้าหน้าที่ · ไม่มีการลบ: คำตอบที่ใช้ไม่ได้ให้ทำเครื่องหมายไม่นำมาคำนวณพร้อมเหตุผล
--   ข้อคำถามอยู่ใน site_config.data.survey (แก้จากหลังบ้าน) · จำนวนข้อและตัวเลือกตรวจกับค่านั้นทุกครั้ง
create table if not exists public.survey_responses (
  id          uuid primary key,                      -- รหัสสุ่มจากเครื่องผู้ตอบ: ส่งซ้ำกี่ครั้งก็นับหนึ่ง
  kind        text not null check (kind in ('user', 'expert')),
  ver         int  not null,                         -- รุ่นของข้อคำถาม (survey.ver · ผู้เชี่ยวชาญ survey.verx)
  grp         int  not null default 0,               -- กลุ่มผู้ตอบ ลำดับเริ่มที่ 1 · 0 = ไม่ระบุ
  facts       int[] not null default '{}',           -- ข้อมูลพื้นฐาน: ลำดับตัวเลือกเริ่มที่ 1 · 0 = ไม่ตอบ
  scores      int[] not null,                        -- คะแนน 1–5 เรียงตามข้อ · 0 = ไม่ตอบ (เฉพาะกระดาษ)
  comment     text not null default '' check (length(comment) <= 1000),
  expert      int  not null default 0,               -- ผู้เชี่ยวชาญคนที่
  round       int  not null default 0,               -- รอบที่ 1 หรือ 2
  paper_no    text not null default '',              -- เลขชุดบนกระดาษ
  src         text not null check (src in ('web', 'paper')),
  answered_on date not null,
  secs        int  not null default 0,               -- เวลาที่ใช้ตอบบนเว็บ (วินาที)
  site_ver    text not null default '' check (length(site_ver) <= 20),   -- รุ่นของเว็บที่ผู้ตอบใช้
  skip_reason text not null default '' check (length(skip_reason) <= 120),   -- ไม่นำมาคำนวณเพราะ ('' = นำมาคำนวณ)
  created_at  timestamptz not null default now()
);
drop index if exists public.survey_paper_once;   -- ชุดที่คีย์ผิดและตัดออกแล้ว ต้องคีย์เลขเดิมใหม่ได้
create unique index survey_paper_once on public.survey_responses (ver, paper_no) where paper_no <> '' and skip_reason = '';
create unique index if not exists survey_expert_once on public.survey_responses (ver, expert, round) where kind = 'expert' and skip_reason = '';
alter table public.survey_responses enable row level security;
revoke all on public.survey_responses from public, anon, authenticated;
grant select on public.survey_responses to authenticated;
drop policy if exists "staff reads survey" on public.survey_responses;
create policy "staff reads survey" on public.survey_responses for select to authenticated using ((select public.is_staff()));

-- ส่งคำตอบ 1 ชุด · src = web: ใครก็ส่งได้เมื่อเปิดรับ ต้องตอบครบ · src = paper: เจ้าหน้าที่คีย์จากกระดาษ ข้อที่ไม่ตอบเป็น 0 ได้ (ผู้เชี่ยวชาญใช้ทางนี้)
create or replace function public.submit_survey(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare c jsonb; f jsonb; v_kind text; v_src text; v_paper boolean; v_id uuid; v_ver int; v_pver int; v_n int; v_low int; v_scores int[]; v_facts int[];
  v_grp int := 0; v_on date; v_secs int := 0; v_expert int := 0; v_round int := 0; v_no text := ''; v_first date; v_day date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if jsonb_typeof(p) is distinct from 'object' or pg_column_size(p) > 12000 then raise exception 'BAD_SURVEY' using errcode = '22023'; end if;
  v_kind := coalesce(p ->> 'kind', ''); v_src := coalesce(p ->> 'src', ''); v_paper := v_src = 'paper'; v_low := case when v_paper then 0 else 1 end;
  if v_kind not in ('user', 'expert') or v_src not in ('web', 'paper') or (v_kind = 'expert' and not v_paper) then raise exception 'BAD_SURVEY kind' using errcode = '22023'; end if;
  if v_paper and not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select s.data -> 'survey' into c from public.site_config s where s.id = 1;
  if c is null or (not v_paper and (c ->> 'open') is distinct from 'true') then raise exception 'SURVEY_OFF' using errcode = '22023'; end if;
  if not v_paper and (public.too_many('survey', public.client_hash(), 300, 60)   -- ทั้งโรงเรียนหรือทั้งสถานีใช้เลขเครือข่ายเดียวกันได้
     or (select count(*) from public.survey_responses r where r.created_at > now() - interval '10 minutes') >= 400
     or (select count(*) from public.survey_responses) >= 5000) then raise exception 'BUSY' using errcode = '53400'; end if;
  begin
    v_id := (p ->> 'id')::uuid; v_pver := (p ->> 'ver')::int;
    v_ver := (c ->> case v_kind when 'expert' then 'verx' else 'ver' end)::int;
    f := c -> case v_kind when 'expert' then 'expert' else 'parts' end;
    select coalesce(sum(jsonb_array_length(x -> 1)), 0) into v_n from jsonb_array_elements(f) x;
    select coalesce(array_agg(e::int order by o), '{}') into v_scores from jsonb_array_elements_text(p -> 'scores') with ordinality t(e, o);
    v_on := case when v_paper then (p ->> 'on')::date else v_day end;
    if v_kind = 'expert' then v_expert := (p ->> 'expert')::int; v_round := (p ->> 'round')::int; v_facts := '{}';
    else
      v_grp := coalesce((p ->> 'grp')::int, 0); v_secs := least(greatest(coalesce((p ->> 'secs')::int, 0), 0), 86400);
      select coalesce(array_agg(e::int order by o), '{}') into v_facts from jsonb_array_elements_text(p -> 'facts') with ordinality t(e, o);
    end if;
  exception when others then raise exception 'BAD_SURVEY format' using errcode = '22023';
  end;
  if v_ver is distinct from v_pver then raise exception 'SURVEY_OLD' using errcode = '22023'; end if;   -- ข้อคำถามถูกแก้ระหว่างที่ตอบ
  if v_id is null or v_n = 0 or cardinality(v_scores) <> v_n or exists (select 1 from unnest(v_scores) s where s is null or s not between v_low and 5)
     or v_on is null or v_on > v_day or v_on < v_day - 400 or length(coalesce(p ->> 'comment', '')) > 1000 then raise exception 'BAD_SURVEY value' using errcode = '22023'; end if;
  if v_kind = 'user' then
    if cardinality(v_facts) <> jsonb_array_length(c -> 'facts') or v_grp not between (case when jsonb_array_length(c -> 'groups') = 0 then 0 else v_low end) and jsonb_array_length(c -> 'groups')
       or exists (select 1 from unnest(v_facts) with ordinality t(v, i) where v is null or v not between v_low and jsonb_array_length(c #> array['facts', (i - 1)::text, '1'])) then
      raise exception 'BAD_SURVEY facts' using errcode = '22023';
    end if;
    if v_paper then
      v_no := upper(left(regexp_replace(coalesce(p ->> 'paper', ''), '[^0-9A-Za-z-]', '', 'g'), 12));
      if v_no = '' then raise exception 'BAD_SURVEY paper' using errcode = '22023'; end if;
    end if;
  else
    if v_expert is null or v_round is null or v_expert not between 1 and 9 or v_round not between 1 and 2 then raise exception 'BAD_SURVEY expert' using errcode = '22023'; end if;
    if v_round = 2 then   -- แบบเสนอโครงงานกำหนดให้ 2 รอบห่างกันไม่น้อยกว่า 2 สัปดาห์
      select r.answered_on into v_first from public.survey_responses r where r.kind = 'expert' and r.ver = v_ver and r.expert = v_expert and r.round = 1 and r.skip_reason = '';
      if v_first is null then raise exception 'SURVEY_ROUND1' using errcode = '22023'; end if;
      if v_on - v_first < 14 then raise exception 'SURVEY_SOON' using errcode = '22023'; end if;
    elsif exists (select 1 from public.survey_responses r where r.kind = 'expert' and r.ver = v_ver and r.expert = v_expert and r.round = 2 and r.skip_reason = '' and r.answered_on - v_on < 14) then
      raise exception 'SURVEY_SOON' using errcode = '22023';   -- คีย์รอบที่ 1 ใหม่ ต้องไม่ทำให้ระยะห่างเหลือน้อยกว่ากำหนด
    end if;
  end if;
  begin
    insert into public.survey_responses (id, kind, ver, grp, facts, scores, comment, expert, round, paper_no, src, answered_on, secs, site_ver)
    values (v_id, v_kind, v_ver, v_grp, v_facts, v_scores, btrim(coalesce(p ->> 'comment', '')), v_expert, v_round, v_no, v_src, v_on, v_secs, left(regexp_replace(coalesce(p ->> 'site', ''), '[^0-9a-z]', '', 'g'), 20))
    on conflict (id) do nothing;
  exception when unique_violation then raise exception 'SURVEY_DUP' using errcode = '23505';
  end;
  if v_paper then insert into public.changes (message) values ('บันทึกแบบประเมินโครงงานจากกระดาษ ' || case v_kind when 'expert' then 'ผู้เชี่ยวชาญคนที่ ' || v_expert || ' รอบที่ ' || v_round else 'ชุดที่ ' || v_no end); end if;
  return 'OK';
end $$;
-- ไม่นำคำตอบชุดนี้มาคำนวณ (ต้องมีเหตุผล) · เหตุผลว่าง = นำกลับมาคำนวณ
create or replace function public.survey_skip(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_reason text := left(btrim(regexp_replace(coalesce(p_reason, ''), '[<>"`]', '', 'g')), 120); x public.survey_responses%rowtype;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if v_reason <> '' and length(v_reason) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  begin update public.survey_responses r set skip_reason = v_reason where r.id = p_id returning * into x;
  exception when unique_violation then raise exception 'SURVEY_DUP' using errcode = '23505'; end;
  if x.id is null then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if v_reason = '' and x.kind = 'expert' and exists (select 1 from public.survey_responses r where r.kind = 'expert' and r.ver = x.ver and r.expert = x.expert and r.skip_reason = ''
     and r.round <> x.round and (r.answered_on - x.answered_on) * (r.round - x.round) < 14) then raise exception 'SURVEY_SOON' using errcode = '22023'; end if;
  insert into public.changes (message) values (left(case when v_reason = '' then 'นำคำตอบแบบประเมินกลับมาคำนวณ ' else 'ไม่นำคำตอบแบบประเมินมาคำนวณ ' end || left(p_id::text, 8) || case when v_reason = '' then '' else ' เหตุผล: ' || v_reason end, 200));
end $$;
revoke all on function public.submit_survey(jsonb) from public;
revoke all on function public.survey_skip(uuid, text) from public, anon;
grant execute on function public.submit_survey(jsonb) to anon, authenticated;
grant execute on function public.survey_skip(uuid, text) to authenticated;

-- ---------- การจัดหน้าภาพรวมของเจ้าหน้าที่แต่ละบัญชี ----------
-- เก็บเฉพาะลำดับ ขนาด และกล่องที่นำออก (ไม่มีข้อมูลผู้เช่า) · ตารางปิด อ่านและเขียนได้เฉพาะแถวของตนผ่านฟังก์ชัน · ลบบัญชีเจ้าหน้าที่ = ลบแถวนี้ด้วย
create table if not exists public.staff_prefs (
  user_id    uuid primary key references public.staff (user_id) on delete cascade,
  overview   jsonb not null check (jsonb_typeof(overview) = 'object' and octet_length(overview::text) <= 4000),
  updated_at timestamptz not null default now()
);
alter table public.staff_prefs enable row level security;
revoke all on public.staff_prefs from public, anon, authenticated;
create or replace function public.my_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  return (select p.overview from public.staff_prefs p where p.user_id = auth.uid());
end $$;
create or replace function public.save_my_overview(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 4000 then raise exception 'BAD_INPUT overview' using errcode = '22023'; end if;
  insert into public.staff_prefs as t (user_id, overview) values (auth.uid(), p)
  on conflict (user_id) do update set overview = excluded.overview, updated_at = now();
end $$;
revoke all on function public.my_overview() from public, anon;
revoke all on function public.save_my_overview(jsonb) from public, anon;
grant execute on function public.my_overview() to authenticated;
grant execute on function public.save_my_overview(jsonb) to authenticated;

-- ---------- เลขรุ่นของโครงสร้างฐานข้อมูล (แก้ไฟล์นี้ให้เพิ่มเลข และแก้ SCHEMA_VER ใน js/cloud.js ให้ตรงกัน) ----------
create or replace function public.schema_version() returns int
language sql immutable set search_path = '' as $$ select 20261228 $$;
revoke all on function public.schema_version() from public;
grant execute on function public.schema_version() to anon, authenticated;

-- ---------- ที่เก็บภาพรถ (ทุกคนดูได้ เฉพาะเจ้าหน้าที่อัปโหลด) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-images', 'car-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff uploads car images" on storage.objects;
create policy "staff uploads car images" on storage.objects for insert to authenticated
  with check (bucket_id = 'car-images' and (select public.is_staff()));

-- =====================================================================
--  ผู้ดูแลระบบคนแรก (ใช้กู้สิทธิ์ได้ด้วยถ้าไม่เหลือผู้ดูแลระบบ · ทำหลังสร้างบัญชีที่ Authentication → Users → Add user · ติ๊ก Auto Confirm User)
--  คนต่อไปเพิ่มจากหลังบ้าน เมนู ตั้งค่าเว็บ → เจ้าหน้าที่และระบบ → เจ้าหน้าที่ → เพิ่มเจ้าหน้าที่ ได้เลย (ใช้รหัสพนักงานหรือชื่อ ไม่ต้องมีอีเมล)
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
