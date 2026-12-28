-- =====================================================================
--  ฐานข้อมูลเว็บเช่ารถโดยสารจัดเฉพาะ (Supabase / PostgreSQL)
--  วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run
--  รันซ้ำได้ (ไม่ลบข้อมูลเดิม) ใช้เมื่อแก้ไฟล์นี้แล้วอยากอัปเดตฐานข้อมูล
--
--  ตาราง
--    site_config       ค่าเว็บ (รถ อัตรา สถานี ที่เที่ยว ประกาศ เงื่อนไข) 1 แถว · ทุกคนอ่านได้
--    bookings          คิวรถ (ไม่มีชื่อ/เบอร์โทร) · ทุกคนอ่านได้ ใช้ตรวจวันว่าง · ori/stn = สถานีต้นทาง/ปลายทางที่เลือก
--    booking_contacts  ชื่อ หน่วยงาน เบอร์โทร อีเมล · เฉพาะเจ้าหน้าที่
--    staff             บัญชีที่เป็นเจ้าหน้าที่ (รหัสพนักงาน/ชื่อผู้ใช้ + ชื่อ-นามสกุล) · อ่านผ่าน API ไม่ได้ ใช้ผ่าน staff_list
--    changes           ประวัติการแก้ไข (ใคร ทำอะไร เมื่อไร) · เฉพาะเจ้าหน้าที่
--    staff_events      ปฏิทินงานของเจ้าหน้าที่ (นัดหมาย ประชุม) · เฉพาะเจ้าหน้าที่
--    ratings           ผลประเมินความพึงพอใจหลังเดินทาง · เฉพาะเจ้าหน้าที่อ่านได้ · หน้าลูกค้าเห็นเฉพาะยอดรวมและความคิดเห็นที่อนุญาต ผ่าน car_reviews
--    booking_payments  สมุดรับเงินรายคำขอ · เฉพาะเจ้าหน้าที่ · เขียนผ่าน add_payment / void_payment
--    booking_checks    การโทรศัพท์ยืนยันก่อนยืนยันคิว เหตุผลที่ยืนยันข้ามลำดับ และคำขอไม่จริง · เฉพาะเจ้าหน้าที่ · เขียนผ่าน set_booking_status
--    booking_docs      หนังสือขอเช่าที่ผู้เช่ายื่นทางออนไลน์ · เฉพาะเจ้าหน้าที่ · ผู้เช่าเขียนผ่าน tenant_sign
--    booking_asks      คำขอเลื่อนวันหรือยกเลิกที่ผู้เช่าส่งทางออนไลน์ · เฉพาะเจ้าหน้าที่ · ผู้เช่าเขียนผ่าน tenant_ask
--    booking_tasks     ผลงานของแต่ละฝ่ายต่อคำขอ (ใคร ตัดสินอย่างไร เมื่อไร) · เฉพาะเจ้าหน้าที่ · เขียนผ่าน unit_act / unit_undo
--    booking_quotes    ใบเสนอราคาแต่ละฉบับ แก้ย้อนหลังไม่ได้ · เฉพาะเจ้าหน้าที่ · ผู้เช่าเห็นเฉพาะฉบับที่ผู้อำนวยการเห็นชอบแล้ว ผ่าน tenant_view
--    mail_box / mail_log  ที่อยู่ของสคริปต์ส่งอีเมลและรหัส · เวลาที่ส่ง (ไม่เก็บที่อยู่อีเมล) · ไม่มีใครอ่านผ่าน API ได้ ผู้ดูแลระบบใช้ผ่าน mail_state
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
-- ขั้นตอนออนไลน์ (ทดลอง) · ทุกคนอ่านตารางนี้ได้ จึงเก็บเพียงเวลา ไม่มีจำนวนเงินหรือชื่อ
--   dep_at / bal_at / fee_at = เวลาที่ชำระมัดจำ ส่วนที่เหลือ และค่าธรรมเนียมเลื่อนแบบทดลอง · doc_at = เวลาที่ยื่นหนังสือขอเช่า · appr_at = เวลาที่เจ้าหน้าที่บันทึกการอนุมัติ
--   ask = เรื่องที่ผู้เช่าขอและยังไม่ได้รับคำตอบ
alter table public.bookings add column if not exists dep_at timestamptz;
alter table public.bookings add column if not exists doc_at timestamptz;
alter table public.bookings add column if not exists appr_at timestamptz;
alter table public.bookings add column if not exists bal_at timestamptz;
alter table public.bookings add column if not exists fee_at timestamptz;
alter table public.bookings add column if not exists ask text not null default '' check (ask in ('', 'move', 'cancel'));
-- เรื่องอยู่ที่ขั้นใดของกระบวนการแยกตามฝ่าย และตั้งแต่เมื่อไร (ว่าง = ไม่ได้ใช้) · ฝ่ายของแต่ละขั้นดูที่ step_unit · ผู้เช่าเห็นได้ จึงมีเฉพาะชื่อขั้น
alter table public.bookings add column if not exists step text not null default '' check (step in ('', 'pre', 'car', 'quote', 'sign', 'pay', 'run', 'issue', 'fix', 'done'));
alter table public.bookings add column if not exists step_at timestamptz;

create table if not exists public.booking_contacts (
  ref   text primary key references public.bookings (ref) on delete cascade,
  name  text not null default '' check (length(name) <= 80),
  org   text not null default '' check (length(org) <= 120),
  phone text not null default '' check (length(phone) <= 20)
);
-- ข้อความถึงเจ้าหน้าที่ที่ผู้เช่าพิมพ์ตอนส่งคำขอ (เฉพาะเจ้าหน้าที่อ่านได้ เหมือนชื่อและเบอร์โทร)
alter table public.booking_contacts add column if not exists msg text not null default '' check (length(msg) <= 500);
-- อีเมลสำหรับรับใบประเมินและความคืบหน้า (ไม่บังคับ)
alter table public.booking_contacts add column if not exists email text not null default '' check (length(email) <= 120);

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
-- ฝ่ายที่บัญชีนี้สังกัด (เลือกได้หลายฝ่าย · ว่าง = ฝ่ายรับเรื่อง) · มีผลเมื่อเปิดสวิตช์ "แยกงานตามฝ่าย" · ผู้ดูแลระบบทำได้ทุกฝ่าย
alter table public.staff add column if not exists units text[] not null default '{}' check (units <@ array['desk', 'head', 'check', 'sales', 'ticket', 'ops']);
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

-- เปิด/ปิดขั้นตอนออนไลน์จากหลังบ้าน (site_config.data.online) · on = ยื่นหนังสือ เลื่อน ยกเลิก · pay = ชำระเงินทดลอง · mail = ส่งอีเมล · units = แยกงานตามฝ่าย · ไม่ได้ตั้ง = ปิด
create or replace function public.online_on(p_k text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (c.data #>> array['online', p_k]) = 'true' from public.site_config c where c.id = 1), false)
$$;
revoke all on function public.online_on(text) from public, anon, authenticated;

-- ---------- สิทธิ์รายฝ่าย ----------
--   desk รับเรื่อง · head ผู้อำนวยการ · check หน่วยตรวจสอบรถ · sales การตลาด · ticket ห้องตั๋วหมู่คณะ · ops ฝ่ายเดินรถ (ชื่อที่แสดงแก้ได้จากหลังบ้าน)
--   ปิดสวิตช์ = เจ้าหน้าที่ทุกคนทำได้ทุกเรื่องเหมือนเดิม · เปิดสวิตช์ = ทำได้เฉพาะเรื่องของฝ่ายตน (บัญชีที่ยังไม่กำหนดฝ่าย = desk) ผู้ดูแลระบบทำได้ทุกฝ่าย
create or replace function public.in_unit(variadic p_units text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() and (not public.online_on('units') or public.is_admin()
    or exists (select 1 from public.staff s where s.user_id = auth.uid() and (case when s.units = '{}' then array['desk'] else s.units end) && p_units))
$$;
create or replace function public.need_unit(variadic p_units text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.in_unit(variadic p_units) then raise exception 'NOT_UNIT' using errcode = '42501'; end if;
end $$;
revoke all on function public.in_unit(text[]) from public, anon;
revoke all on function public.need_unit(text[]) from public, anon, authenticated;
grant execute on function public.in_unit(text[]) to authenticated;   -- ใช้ใน policy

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
create policy "staff adds bookings" on public.bookings for insert to authenticated with check ((select public.in_unit('desk')));
drop policy if exists "staff edits bookings" on public.bookings;
create policy "staff edits bookings" on public.bookings for update to authenticated
  using ((select public.in_unit('desk'))) with check ((select public.in_unit('desk')));

drop policy if exists "staff reads contacts" on public.booking_contacts;
create policy "staff reads contacts" on public.booking_contacts for select to authenticated using ((select public.in_unit('desk', 'ticket')));
drop policy if exists "staff adds contacts" on public.booking_contacts;
create policy "staff adds contacts" on public.booking_contacts for insert to authenticated with check ((select public.in_unit('desk')));
drop policy if exists "staff edits contacts" on public.booking_contacts;
create policy "staff edits contacts" on public.booking_contacts for update to authenticated
  using ((select public.in_unit('desk'))) with check ((select public.in_unit('desk')));

drop policy if exists "staff reads history" on public.changes;
create policy "staff reads history" on public.changes for select to authenticated using ((select public.in_unit('desk', 'ticket')));   -- ข้อความอาจมีชื่อผู้เช่า

drop policy if exists "staff manages events" on public.staff_events;
create policy "staff manages events" on public.staff_events for all to authenticated
  using ((select public.in_unit('desk', 'ticket'))) with check ((select public.in_unit('desk', 'ticket')));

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
-- ลบชื่อ เบอร์โทร อีเมล ข้อความ หนังสือที่ยื่นออนไลน์ บันทึกภายใน และแชท เมื่อเลยวันเดินทางเกิน rules.keepDays วัน (แชทนับจากข้อความล่าสุดหรือวันเดินทาง แล้วแต่วันใดช้ากว่า) · ไม่ได้ตั้ง = 180 · 0 = ไม่ลบเอง
-- คงแถวคำขอไว้ (ไม่มีชื่อหรือเบอร์) เพื่อใช้ทำสถิติ · ประวัติการเข้าสู่ระบบเก็บ 180 วัน · คืนจำนวนรายการที่ลบ
create or replace function public.purge_old() returns int
language plpgsql security definer set search_path = '' as $$
declare v_keep int; v_day date := (now() at time zone 'Asia/Bangkok')::date; v_a int := 0; v_b int := 0;
begin
  select case when (c.data #>> '{rules,keepDays}') ~ '^[0-9]{1,4}$' then (c.data #>> '{rules,keepDays}')::int else 180 end
    into v_keep from public.site_config c where c.id = 1;
  v_keep := coalesce(v_keep, 180);
  delete from public.login_log l where l.at < now() - interval '180 days';
  delete from public.mail_log l where l.at < now() - interval '180 days';
  delete from public.rate_hits r where r.at < now() - interval '1 day';
  delete from public.rate_salt r where r.day < v_day;
  if v_keep = 0 then return 0; end if;
  delete from public.staff_events e using public.bookings b
   where e.title in ('📝 ' || b.ref, '⏰ ' || b.ref) and coalesce(b.back, b.date) < v_day - v_keep;
  delete from public.booking_docs x using public.bookings b where b.ref = x.ref and coalesce(b.back, b.date) < v_day - v_keep;
  delete from public.booking_asks x using public.bookings b where b.ref = x.ref and coalesce(b.back, b.date) < v_day - v_keep;
  delete from public.booking_tasks x using public.bookings b where b.ref = x.ref and coalesce(b.back, b.date) < v_day - v_keep;
  delete from public.booking_quotes x using public.bookings b where b.ref = x.ref and coalesce(b.back, b.date) < v_day - v_keep;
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
  v_email  text := btrim(coalesce(p ->> 'email', ''));   -- หน้าเว็บรุ่นเก่าไม่ส่งมา = ว่าง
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
  -- อีเมล 1 ที่อยู่เท่านั้น (ห้ามเครื่องหมายจุลภาค มิฉะนั้นจะส่งได้หลายผู้รับ) · กติกาเดียวกับ okEmail ใน js/core.js
  if v_email <> '' and (length(v_email) > 120 or v_email !~ '^[A-Za-z0-9._%+-]{1,64}@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$') then
    raise exception 'BAD_EMAIL' using errcode = '22023';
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
  insert into public.booking_contacts (ref, name, org, phone, msg, email) values (v_ref, v_name, v_org, v_phone, v_msg, v_email);
  perform public.mail_out(v_ref, 'new');   -- ส่งไม่ได้ก็ยังรับคำขอ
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

-- ---------- ลำดับการพิจารณา: ชำระมัดจำก่อน แล้วจึงส่งก่อน ----------
-- จำนวนรถที่เหลือน้อยที่สุดในช่วงวัน (ไม่นับคำขอ p_ref)
create or replace function public.room_left(p_car int, p_from date, p_to date, p_cap int, p_ref text) returns int
language sql stable security definer set search_path = '' as $$
  select min(p_cap - public.closed_units(p_car, d::date)
             - (select count(*)::int from public.bookings x where x.car = p_car and x.st >= 1 and x.ref <> p_ref
                  and x.date <= d::date and coalesce(x.back, x.date) >= d::date))
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
$$;
-- เลขอ้างอิงของคำขอที่อยู่ลำดับก่อน และจะไม่ได้รถถ้ายืนยันคำขอนี้ · ไม่มี = null
--   เปิดการชำระเงินทดลอง: ผู้ที่ชำระมัดจำแล้วอยู่ก่อน เรียงตามเวลาที่ชำระ (dep_at เวลาของฐานข้อมูล) ที่เหลือเรียงตามเวลาที่ส่ง · ปิด: เรียงตามเวลาที่ส่งอย่างเดียว
--   นับเฉพาะคำขอที่ยังรอยืนยัน ยังไม่ถึงวันเดินทาง และยังมีรถว่างให้อยู่ (กติกาเดียวกับ queueSpot ใน js/core.js)
create or replace function public.queue_ahead(p_ref text, p_cap int) returns text
language plpgsql stable security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_cap int; v_day date; v_n int; v_first text; v_pay boolean := public.online_on('pay'); v_end timestamptz := 'infinity';
begin
  select * into b from public.bookings x where x.ref = p_ref;
  if not found then return null; end if;
  select (c.data #>> array['cars', b.car::text, 'cap'])::int into v_cap from public.site_config c where c.id = 1;
  v_cap := coalesce(v_cap, p_cap);
  if v_cap is null then return null; end if;
  for v_day in select d::date from generate_series(b.date::timestamp, coalesce(b.back, b.date)::timestamp, interval '1 day') d loop
    select count(*), (array_agg(x.ref order by case when v_pay then coalesce(x.dep_at, v_end) else v_end end, x.created_at, x.ref collate "C"))[1] into v_n, v_first
      from public.bookings x
     where x.car = b.car and x.st = 0 and x.ref <> b.ref and x.date > (now() at time zone 'Asia/Bangkok')::date
       and (case when v_pay then coalesce(x.dep_at, v_end) else v_end end, x.created_at, x.ref collate "C")
         < (case when v_pay then coalesce(b.dep_at, v_end) else v_end end, b.created_at, b.ref collate "C")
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
  perform public.need_unit('desk');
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
-- p_more (jsonb) = called: โทรศัพท์ยืนยันกับผู้เช่าแล้ว (ต้องมีเมื่อยืนยันคิว) · skip: เหตุผลที่ยืนยันก่อนคำขอที่อยู่ลำดับก่อน (ต้องมีเมื่อข้ามลำดับ) · fake: ปิดเป็นคำขอไม่จริง
drop function if exists public.set_booking_status(text, int, text, int, text);
create or replace function public.set_booking_status(p_ref text, p_st int, p_t text, p_cap int default null, p_msg text default null, p_more jsonb default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_ahead text; v_ok boolean := false;
  v_skip text := left(btrim(regexp_replace(coalesce(p_more ->> 'skip', ''), '[<>"`]', '', 'g')), 120);
begin
  perform public.need_unit('desk');
  select * into b from public.bookings where ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not ((p_st = b.st + 1 and b.st between 0 and 3)
       or (p_st = -1 and b.st = 0)
       or (p_st = -2 and b.st between 1 and 3)) then
    raise exception 'BAD_STEP % -> %', b.st, p_st using errcode = '22023';
  end if;

  -- แยกงานตามฝ่าย: ชำระครบแล้ว (2→3) บันทึกโดยห้องตั๋วหมู่คณะที่ขั้น pay ใน unit_act เท่านั้น
  --   เดินทางเสร็จสิ้น (3→4) ต้องครบทุกขั้นก่อน เว้นแต่พ้นวันเดินทางแล้ว (ให้ปิดงานที่ค้างได้)
  if public.online_on('units') and (p_st = 3 or p_st = 4 and b.step not in ('', 'done') and coalesce(b.back, b.date) >= (now() at time zone 'Asia/Bangkok')::date) then
    raise exception 'UNIT_STEP' using errcode = '22023';
  end if;

  if b.st = 0 and p_st = 1 then
    perform public.check_room(b.ref, b.car, b.date, coalesce(b.back, b.date), coalesce(p_cap, 0));
    if coalesce(p_more ->> 'called', '') <> 'true' then raise exception 'NEED_CALL' using errcode = '22023'; end if;
    v_ahead := public.queue_ahead(b.ref, coalesce(p_cap, 0));
    if v_ahead is not null and length(v_skip) < 3 then raise exception 'OUT_OF_ORDER:%', v_ahead using errcode = '22023'; end if;
    v_ok := true;
  end if;
  -- ปฏิเสธคำขอที่ชำระมัดจำทดลองไว้: ลงรายการคืนเงินทดลองเต็มจำนวน
  if p_st = -1 then perform public.trial_refund(p_ref); end if;
  if p_st < 0 then update public.booking_asks a set done_at = now(), done_by = public.staff_label(), ok = (a.kind = 'cancel') where a.ref = p_ref and a.done_at is null; end if;

  update public.bookings
     set st = p_st, st_prev = b.st, st_at = now(), ask = case when p_st < 0 then '' else ask end, dep_at = case when p_st = -1 then null else dep_at end,
         step = case when p_st = 2 and public.online_on('units') then 'pre' when p_st in (2, 3) then '' else step end, step_at = case when p_st in (2, 3) then now() else step_at end,
         log = log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', p_st, 'by', 'เจ้าหน้าที่', 'at', now()))
   where ref = p_ref
  returning * into b;
  insert into public.changes (message) values (left(coalesce(p_msg, p_ref || ' → ' || p_st), 200));
  if v_ok then
    insert into public.booking_checks as k (ref, called_at, called_by, skip_note) values (p_ref, now(), public.staff_label(), case when v_ahead is null then '' else v_skip end)
      on conflict (ref) do update set called_at = excluded.called_at, called_by = excluded.called_by, skip_note = excluded.skip_note;
    if v_ahead is not null then
      insert into public.changes (message) values (left(p_ref || ' ยืนยันก่อน ' || v_ahead || ' ซึ่งอยู่ลำดับก่อน เหตุผล: ' || v_skip, 200));
    end if;
  elsif p_st = -1 and p_more ->> 'fake' = 'true' then
    insert into public.booking_checks as k (ref, fake_at, fake_by) values (p_ref, now(), public.staff_label())
      on conflict (ref) do update set fake_at = excluded.fake_at, fake_by = excluded.fake_by;
  end if;
  if p_more ->> 'fake' is distinct from 'true' then
    perform public.mail_out(p_ref, case p_st when 1 then 'queue' when 2 then 'got' when 3 then 'paid' when 4 then 'done' when -1 then 'reject' else 'cancel' end);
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
  if public.online_on('units') and (b.st = 2 and b.step not in ('', 'pre')
     or b.st = 3 and b.step <> '' and exists (select 1 from public.booking_tasks k where k.ref = p_ref and k.void_at is null and k.done_at >= b.st_at)) then raise exception 'UNIT_STEP' using errcode = '22023'; end if;   -- ฝ่ายอื่นดำเนินการต่อแล้ว ต้องเรียกคืนงานของฝ่ายก่อน
  if b.st < 1 and b.st_prev >= 1 then perform public.check_room(b.ref, b.car, b.date, coalesce(b.back, b.date), null); end if;
  if b.st = -1 then   -- ไม่ใช่คำขอไม่จริงแล้ว · ยกเลิกรายการคืนเงินทดลองที่ลงให้ตอนปฏิเสธ และคืนเวลาที่ชำระเดิม
    update public.booking_checks set fake_at = null, fake_by = '' where ref = p_ref;
    update public.booking_payments p set void_at = now(), void_note = 'แก้สถานะที่กดผิด' where p.ref = p_ref and p.trial and p.kind = 'refund' and p.void_at is null and p.created_at >= b.st_at;
    if found then select min(p.created_at) into b.dep_at from public.booking_payments p where p.ref = p_ref and p.trial and p.kind = 'deposit' and p.void_at is null; end if;
  end if;
  insert into public.changes (message) values (left('แก้สถานะที่กดผิด ' || p_ref || ' (' || b.st || ' → ' || b.st_prev || ') เหตุผล: ' || v_reason, 200));
  update public.bookings
     set st = b.st_prev, st_prev = null, st_at = null, dep_at = b.dep_at, appr_at = case when b.st_prev < 2 then null else appr_at end, step = case when b.st in (2, 3) then '' else step end,
         log = log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', b.st_prev, 'by', 'ผู้ดูแลระบบแก้สถานะที่กดผิด', 'undo', true))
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
  perform public.need_unit('desk');
  if o is null then
    if (n ->> 'st')::int between 1 and 3 and v_to >= (now() at time zone 'Asia/Bangkok')::date then
      perform public.check_room(n ->> 'ref', (n ->> 'car')::int, (n ->> 'date')::date, v_to, null);
    end if;
    if (n ->> 'st')::int between 2 and 3 and public.online_on('units') and not public.is_admin() then raise exception 'UNIT_STEP' using errcode = '22023'; end if;   -- ข้ามขั้นของฝ่ายอื่นไม่ได้
    return;
  end if;
  foreach k in array array['ref', 'st', 'car', 'dest', 'stn', 'ori', 'trip', 'date', 'back', 'created_at', 'st_prev', 'st_at', 'moved_from', 'wait_at', 'dep_at', 'doc_at', 'appr_at', 'bal_at', 'fee_at', 'ask', 'step', 'step_at'] loop
    if (o -> k) is distinct from (n -> k) then raise exception 'USE_FUNCTION %', k using errcode = '42501'; end if;
  end loop;
  if (o ->> 'price') is distinct from (n ->> 'price') then
    -- ราคาที่ผู้อำนวยการเห็นชอบแล้วต้องแก้ด้วยใบเสนอราคาฉบับใหม่
    if o ->> 'step' in ('sign', 'pay', 'run', 'issue', 'done') and public.online_on('units') then raise exception 'UNIT_PRICE' using errcode = '22023'; end if;
    insert into public.changes (message) values ('ปรับราคา ' || (n ->> 'ref') || ' จาก ' || (o ->> 'price') || ' เป็น ' || (n ->> 'price') || ' บาท (บันทึกโดยฐานข้อมูล)');
  end if;
end $$;
create or replace function public.bookings_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.created_at := now(); new.st_prev := null; new.st_at := null; new.moved_from := null; new.wait_at := null;
      new.dep_at := null; new.doc_at := null; new.appr_at := null; new.bal_at := null; new.fee_at := null; new.ask := ''; new.step := ''; new.step_at := null;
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
  perform public.need_unit('desk');
  if jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data) > 1000000 then
    raise exception 'BAD_CONFIG' using errcode = '22023';
  end if;
  if p_data ? 'online' and jsonb_typeof(p_data -> 'online') is distinct from 'object' then raise exception 'BAD_CONFIG online' using errcode = '22023'; end if;
  -- สวิตช์แยกงานตามฝ่ายเป็นตัวกำหนดสิทธิ์ของทุกบัญชี: เปิดหรือปิดได้เฉพาะผู้ดูแลระบบ
  if p_data #> '{online,units}' is not null and not public.is_admin()
     and exists (select 1 from public.site_config c where c.id = 1 and coalesce(c.data #> '{online,units}', 'false'::jsonb) is distinct from p_data #> '{online,units}') then
    raise exception 'NOT_ADMIN' using errcode = '42501';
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
  -- หน้าเว็บรุ่นก่อนไม่รู้จักแบบประเมิน (survey) ข้อความหน้าแรก (home) สวิตช์ (online) และชื่อฝ่าย (units): บันทึกจากแท็บเก่าต้องไม่ลบค่าเหล่านี้
  update public.site_config set data = p_data
      || case when p_data ? 'survey' or not (data ? 'survey') then '{}'::jsonb else jsonb_build_object('survey', data -> 'survey') end
      || case when p_data ? 'home' or not (data ? 'home') then '{}'::jsonb else jsonb_build_object('home', data -> 'home') end
      || case when data ? 'online' then jsonb_build_object('online', (data -> 'online') || coalesce(p_data -> 'online', '{}'::jsonb)) else '{}'::jsonb end
      || case when p_data ? 'units' or not (data ? 'units') then '{}'::jsonb else jsonb_build_object('units', data -> 'units') end, version = version + 1, updated_at = now()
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
create or replace function public.staff_me() returns table (login text, name text, role text, units text[])
language sql stable security definer set search_path = '' as $$
  select coalesce(s.login, s.email), s.name, s.role, s.units from public.staff s where s.user_id = auth.uid()
$$;

create or replace function public.staff_list()
returns table (user_id uuid, login text, name text, added_at timestamptz, last_sign_in_at timestamptz, is_me boolean, role text, mfa boolean, units text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  return query
    select s.user_id, coalesce(s.login, s.email), s.name, s.added_at, u.last_sign_in_at, s.user_id = auth.uid(), s.role, public.has_mfa(s.user_id), s.units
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

-- กำหนดฝ่ายของบัญชี (เฉพาะผู้ดูแลระบบ)
create or replace function public.staff_set_units(p_user uuid, p_units text[]) returns text[]
language plpgsql security definer set search_path = '' as $$
declare s public.staff%rowtype; v text[];
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select coalesce(array_agg(distinct x order by x), '{}') into v from unnest(coalesce(p_units, '{}')) x;
  if not v <@ array['desk', 'head', 'check', 'sales', 'ticket', 'ops'] then raise exception 'BAD_INPUT units' using errcode = '22023'; end if;
  select * into s from public.staff where user_id = p_user for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if s.units = v then return v; end if;
  update public.staff set units = v where user_id = p_user;
  insert into public.changes (message) values (left('กำหนดฝ่ายของบัญชี ' || coalesce(s.login, s.email) || ' เป็น '
    || coalesce((select string_agg(public.unit_label(x), ' ') from unnest(v) x), 'ฝ่ายรับเรื่อง (ค่าเริ่มต้น)'), 200));
  return v;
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
revoke all on function public.staff_set_units(uuid, text[]) from public, anon;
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
grant execute on function public.staff_set_units(uuid, text[]) to authenticated;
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
create policy "staff reads chat threads" on public.chat_threads for select to authenticated using ((select public.in_unit('desk', 'ticket')));
drop policy if exists "staff reads chat messages" on public.chat_messages;
create policy "staff reads chat messages" on public.chat_messages for select to authenticated using ((select public.in_unit('desk', 'ticket')));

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
  perform public.need_unit('desk', 'ticket');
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
  perform public.need_unit('desk', 'ticket');
  update public.chat_threads set staff_read_at = now() where id = p_thread;
end $$;

create or replace function public.chat_set_closed(p_thread text, p_closed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.need_unit('desk', 'ticket');
  update public.chat_threads set closed = coalesce(p_closed, true), staff_read_at = now() where id = p_thread;
end $$;

create or replace function public.chat_delete(p_thread text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ref text;
begin
  perform public.need_unit('desk', 'ticket');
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
  perform public.need_unit('desk');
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
-- trial = รายการชำระเงินทดลอง (ไม่มีเงินจริง) · fee = ค่าธรรมเนียมเลื่อนวันเดินทาง ไม่นับรวมกับค่าเช่า
alter table public.booking_payments add column if not exists trial boolean not null default false;
alter table public.booking_payments drop constraint if exists booking_payments_kind_check;
alter table public.booking_payments add constraint booking_payments_kind_check check (kind in ('deposit', 'balance', 'refund', 'fee'));
create index if not exists booking_payments_ref on public.booking_payments (ref);
alter table public.booking_payments enable row level security;
revoke all on public.booking_payments from public, anon, authenticated;
grant select on public.booking_payments to authenticated;
drop policy if exists "staff reads payments" on public.booking_payments;
create policy "staff reads payments" on public.booking_payments for select to authenticated using ((select public.in_unit('desk', 'ticket')));   -- ฝ่ายอื่นได้ยอดจาก unit_case

create or replace function public.add_payment(p_ref text, p_kind text, p_amount int, p_on date, p_doc text default '', p_note text default '') returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_net bigint; v_doc text := left(btrim(regexp_replace(coalesce(p_doc, ''), '[<>"`]', '', 'g')), 40);
  v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[<>"`]', '', 'g')), 120); v_day date := (now() at time zone 'Asia/Bangkok')::date;
begin
  perform public.need_unit('desk', 'ticket');
  perform 1 from public.bookings b where b.ref = p_ref for update;   -- ล็อกคำขอ: กดพร้อมกัน 2 เครื่องไม่ลงซ้ำ
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if p_kind is null or p_kind not in ('deposit', 'balance', 'refund', 'fee') or p_amount is null or p_amount not between 1 and 99999999
     or p_on is null or p_on > v_day or p_on < v_day - 730 then raise exception 'BAD_PAYMENT' using errcode = '22023'; end if;
  if exists (select 1 from public.booking_payments x where x.ref = p_ref and x.kind = p_kind and x.amount = p_amount and x.paid_on = p_on and x.doc_no = v_doc
             and x.void_at is null and x.created_at > now() - interval '1 minute') then raise exception 'DUP_PAYMENT' using errcode = '23505'; end if;
  if p_kind = 'refund' then
    select coalesce(sum(case x.kind when 'refund' then -x.amount when 'fee' then 0 else x.amount end), 0) into v_net from public.booking_payments x where x.ref = p_ref and x.void_at is null;
    if p_amount > v_net then raise exception 'BAD_REFUND' using errcode = '22023'; end if;   -- คืนเกินยอดที่รับไว้ไม่ได้
  end if;
  -- คืนเงินของคำขอที่ชำระแบบทดลองทั้งหมด = รายการทดลองด้วย
  insert into public.booking_payments (ref, kind, amount, paid_on, doc_no, note, trial) values (p_ref, p_kind, p_amount, p_on, v_doc, v_note,
    p_kind = 'refund' and coalesce((select bool_and(x.trial) from public.booking_payments x where x.ref = p_ref and x.void_at is null and x.kind in ('deposit', 'balance')), false)) returning id into v_id;
  insert into public.changes (message) values (left(p_ref || case p_kind when 'deposit' then ' รับมัดจำ ' when 'balance' then ' รับส่วนที่เหลือ ' when 'fee' then ' รับค่าธรรมเนียมเลื่อน ' else ' คืนเงิน ' end || p_amount || ' บาท' || case when v_doc <> '' then ' เลขที่ ' || v_doc else '' end, 200));
  return v_id;
end $$;
create or replace function public.void_payment(p_id bigint, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.booking_payments%rowtype; v_ref text; v_net bigint; v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[<>"`]', '', 'g')), 160);
begin
  perform public.need_unit('desk', 'ticket');
  if length(v_note) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  select p.ref into v_ref from public.booking_payments p where p.id = p_id;
  perform 1 from public.bookings b where b.ref = v_ref for update;   -- ล็อกคำขอเหมือน add_payment
  update public.booking_payments p set void_at = now(), void_note = v_note where p.id = p_id and p.void_at is null returning * into x;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  select coalesce(sum(case p.kind when 'refund' then -p.amount when 'fee' then 0 else p.amount end), 0) into v_net from public.booking_payments p where p.ref = v_ref and p.void_at is null;
  if x.kind <> 'refund' and v_net < 0 then raise exception 'BAD_VOID' using errcode = '22023'; end if;   -- เงินก้อนนี้คืนผู้เช่าไปแล้ว ต้องยกเลิกรายการคืนก่อน
  if x.trial then   -- ยกเลิกรายการทดลอง: ผู้เช่าต้องชำระใหม่ และเสียลำดับที่ได้จากการชำระ
    update public.bookings b set dep_at = case when x.kind = 'deposit' then null else b.dep_at end, bal_at = case when x.kind = 'balance' then null else b.bal_at end,
      fee_at = case when x.kind = 'fee' then null else b.fee_at end where b.ref = v_ref;
  end if;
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
  perform public.need_unit('desk');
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
     set date = p_date, back = p_back, price = p_price, moved_from = o.date, ask = '',
         -- แยกงานตามฝ่าย: วันเปลี่ยนแล้วต้องตรวจความพร้อมของรถและทำใบเสนอราคาใหม่ (ยังไม่ผ่านการอนุมัติเบื้องต้น = กลับไปขั้นนั้น)
         step = case when x.step = '' then ''
                     when exists (select 1 from public.booking_tasks k where k.ref = x.ref and k.step = 'pre' and k.result = 'ok' and k.void_at is null) or o.st = 3 then 'car' else 'pre' end,
         step_at = case when x.step = '' then x.step_at else now() end,
         appr_at = case when x.step <> '' and public.online_on('units') and x.st = 2 and x.bal_at is null then null else x.appr_at end,
         log = x.log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', o.st, 'by', 'เจ้าหน้าที่', 'move', jsonb_build_array(o.date, p_date))
           || case when p_price <> o.price then jsonb_build_object('at', now(), 'adj', jsonb_build_array(o.price, p_price)) else '{}'::jsonb end)
   where x.ref = p_ref
  returning * into b;
  insert into public.changes (message) values (left(p_ref || ' เลื่อนวันเดินทาง ' || o.date || ' → ' || p_date || case when p_price <> o.price then ' ราคา ' || o.price || ' → ' || p_price else '' end || ' เหตุผล: ' || v_reason, 200));
  if b.step <> '' then
    update public.booking_docs d set train_no = '', notice_no = '' where d.ref = p_ref;   -- เลขขบวนและประกาศของวันเดิมใช้ไม่ได้แล้ว
    update public.booking_quotes k set state = 'void' where k.ref = p_ref and k.state = 'wait';
    insert into public.booking_tasks (ref, step, unit, opened_at, by_name, result, note, next) values (p_ref, 'move', 'desk', o.step_at, public.staff_label(), 'move', o.date || ' → ' || p_date, b.step);
  end if;
  update public.booking_asks a set done_at = now(), done_by = public.staff_label(), ok = (a.kind = 'move') where a.ref = p_ref and a.done_at is null;
  perform public.mail_out(p_ref, 'move');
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

-- ---------- ขั้นตอนออนไลน์ของผู้เช่า (ทดลอง · เปิดหรือปิดจากหลังบ้าน) ----------
--   ผู้เช่าไม่มีบัญชี จึงยืนยันตัวตนทุกครั้งด้วยเลขอ้างอิงและหมายเลขโทรศัพท์เต็มที่ให้ไว้ตอนส่งคำขอ (เลขอ้างอิงเปิดเผยอยู่ในคิว ใช้อย่างเดียวไม่ได้)
--   การชำระเงินเป็นการจำลอง ไม่มีการรับเงินจริง และไม่เก็บเลขบัญชี เลขบัตร หรือภาพสลิป
create or replace function public.clean_text(p text, p_n int) returns text
language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>"`]', '', 'g'), '\s+', ' ', 'g')), p_n)
$$;
-- หนังสือขอเช่าที่ยื่นทางออนไลน์ และเลขขบวน/เลขประกาศเดินรถที่เจ้าหน้าที่บันทึกตอนอนุมัติ
create table if not exists public.booking_docs (
  ref       text primary key references public.bookings (ref) on delete cascade,
  signer    text not null default '' check (length(signer) <= 80),
  title     text not null default '' check (length(title) <= 80),     -- ตำแหน่ง
  purpose   text not null default '' check (length(purpose) <= 200),
  train     text not null default '' check (length(train) <= 120),    -- เวลาหรือขบวนที่ต้องการ
  extras    text not null default '' check (length(extras) <= 200),   -- เครื่องเสียง อาหาร อุปกรณ์
  wheel     int  not null default 0 check (wheel between 0 and 999),  -- ผู้ใช้เก้าอี้รถเข็นหรือต้องการความช่วยเหลือ
  signed_at timestamptz,
  train_no  text not null default '' check (length(train_no) <= 60),
  notice_no text not null default '' check (length(notice_no) <= 60),
  appr_by   text not null default ''
);
create table if not exists public.booking_asks (
  id      bigint generated always as identity primary key,
  ref     text not null references public.bookings (ref) on delete cascade,
  kind    text not null check (kind in ('move', 'cancel')),
  date    date,
  back    date,
  why     text not null default '' check (length(why) <= 200),
  at      timestamptz not null default now(),
  done_at timestamptz,                                               -- ว่าง = รอเจ้าหน้าที่ตอบ
  done_by text not null default '',
  ok      boolean,                                                   -- ดำเนินการให้แล้ว · ไม่อนุญาต · ว่างเมื่อผู้เช่าถอนเรื่อง
  reply   text not null default '' check (length(reply) <= 200)
);
create index if not exists booking_asks_ref on public.booking_asks (ref);
create unique index if not exists booking_asks_open on public.booking_asks (ref) where done_at is null;
-- ผลงานของแต่ละฝ่าย (1 แถว = 1 การตัดสิน · ขั้นที่กำลังรออยู่ดูที่ bookings.step) · prev = ค่าก่อนกด ใช้เรียกคืน
create table if not exists public.booking_tasks (
  id        bigint generated always as identity primary key,
  ref       text not null references public.bookings (ref) on delete cascade,
  step      text not null,
  unit      text not null,
  opened_at timestamptz,
  done_at   timestamptz not null default now(),
  by_name   text not null default '',
  result    text not null,
  note      text not null default '' check (length(note) <= 300),
  next      text not null default '',
  prev      jsonb not null default '{}',
  void_at   timestamptz,                                               -- เรียกคืนแล้ว (กดผิด)
  void_by   text not null default '',
  void_note text not null default '' check (length(void_note) <= 160)
);
create index if not exists booking_tasks_ref on public.booking_tasks (ref, id);
-- ใบเสนอราคา · wait = รอเห็นชอบ ok = เห็นชอบแล้ว back = ให้แก้ไข old = มีฉบับใหม่แทน void = เรียกคืน
create table if not exists public.booking_quotes (
  id        bigint generated always as identity primary key,
  ref       text not null references public.bookings (ref) on delete cascade,
  no        int  not null,
  rent      int  not null,
  lines     jsonb not null default '[]',                               -- ค่าใช้จ่ายอื่น [{t: รายการ, n: บาท (ลบ = ส่วนลด)}]
  total     int  not null check (total between 1 and 99999999),
  note      text not null default '' check (length(note) <= 300),
  valid_to  date not null,
  made_at   timestamptz not null default now(),
  made_by   text not null default '',
  made_uid  uuid,
  signed_at timestamptz,
  signed_by text not null default '',
  state     text not null default 'wait' check (state in ('wait', 'ok', 'back', 'old', 'void')),
  unique (ref, no)
);
create unique index if not exists booking_quotes_ok on public.booking_quotes (ref) where state = 'ok';
create unique index if not exists booking_quotes_wait on public.booking_quotes (ref) where state = 'wait';
alter table public.booking_tasks enable row level security;
alter table public.booking_quotes enable row level security;
revoke all on public.booking_tasks, public.booking_quotes from public, anon, authenticated;
grant select on public.booking_tasks, public.booking_quotes to authenticated;
drop policy if exists "staff reads tasks" on public.booking_tasks;
create policy "staff reads tasks" on public.booking_tasks for select to authenticated using ((select public.is_staff()));
drop policy if exists "staff reads quotes" on public.booking_quotes;
create policy "staff reads quotes" on public.booking_quotes for select to authenticated using ((select public.is_staff()));

alter table public.booking_docs enable row level security;
alter table public.booking_asks enable row level security;
revoke all on public.booking_docs, public.booking_asks from public, anon, authenticated;
grant select on public.booking_docs, public.booking_asks to authenticated;
drop policy if exists "staff reads docs" on public.booking_docs;
create policy "staff reads docs" on public.booking_docs for select to authenticated using ((select public.in_unit('desk', 'ticket')));
drop policy if exists "staff reads asks" on public.booking_asks;
create policy "staff reads asks" on public.booking_asks for select to authenticated using ((select public.in_unit('desk', 'ticket')));

-- ตรวจว่าเป็นผู้เช่าของคำขอนี้ · คืน 'OK' | 'BAD_PHONE' | 'LOCKED' | 'NO_CONTACT'
--   ผิด 5 ครั้งต่อผู้ส่ง 1 ราย หรือ 50 ครั้งรวมทุกราย ใน 1 ชั่วโมง = พัก (เพดานรวมสูงกว่า เพื่อไม่ให้ผู้อื่นใช้เลขอ้างอิงในคิวมาปิดกั้นผู้เช่าตัวจริงได้ง่าย)
create or replace function public.tenant_check(p_ref text, p_phone text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_phone text; v_who text := public.client_hash(); v_in text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if p_ref is null or p_ref !~ '^DEMO-[A-Z0-9]{4,8}$' then raise exception 'BAD_INPUT ref' using errcode = '22023'; end if;
  if public.too_many('tenant', v_who, 120) or public.too_many('tenant', 'all', 1200) then raise exception 'BUSY' using errcode = '53400'; end if;
  perform pg_advisory_xact_lock(hashtext('charter-tenant-' || p_ref));
  if (select count(*) from public.rate_hits x where x.k = 'tenantfail' and x.h = p_ref and x.at > now() - interval '1 hour') >= 50
     or (select count(*) from public.rate_hits x where x.k = 'tenantfail' and x.h = p_ref || ':' || coalesce(v_who, '') and x.at > now() - interval '1 hour') >= 5 then return 'LOCKED'; end if;
  select regexp_replace(c.phone, '[^0-9]', '', 'g') into v_phone from public.booking_contacts c where c.ref = p_ref;
  if length(coalesce(v_phone, '')) < 9 then return 'NO_CONTACT'; end if;
  if v_phone <> v_in then
    insert into public.rate_hits (k, h) values ('tenantfail', p_ref), ('tenantfail', p_ref || ':' || coalesce(v_who, ''));
    return 'BAD_PHONE';
  end if;
  return 'OK';
end $$;
-- ยอดที่ชำระได้ในขณะนี้ (0 = ไม่มี) · คำนวณที่นี่ที่เดียว หน้าเว็บเพียงนำไปแสดง
-- ราคาของคำขอเมื่อเปลี่ยนเป็นสถานะ p_st (ใช้เมื่อรับเงินแล้วแต่ไม่ได้ลงสมุด · วิธีเดียวกับ paidDeposit ใน js/core.js)
create or replace function public.price_at(b public.bookings, p_st int) returns int
language sql immutable set search_path = '' as $$
  select coalesce((select (e.v #>> '{adj,0}')::int from jsonb_array_elements(b.log) with ordinality e(v, n)
    where e.v ? 'adj' and e.n > (select max(x.n) from jsonb_array_elements(b.log) with ordinality x(v, n) where x.v ->> 'st' = p_st::text and not (x.v ? 'adj' or x.v ? 'move' or x.v ? 'undo'))
    order by e.n limit 1), b.price)
$$;
revoke all on function public.price_at(public.bookings, int) from public, anon, authenticated;
create or replace function public.tenant_due(b public.bookings) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_pct int; v_fee int; v_rules jsonb; v_dep int; v_net bigint; v_has boolean; v_paid boolean; v_back boolean; v_full int; v_got bigint; v_at timestamptz;
begin
  select c.data -> 'rules' into v_rules from public.site_config c where c.id = 1;
  v_pct := case when v_rules ->> 'depositPct' ~ '^[0-9]{1,3}$' then (v_rules ->> 'depositPct')::int else 50 end;
  v_fee := case when v_rules ->> 'changeFee' ~ '^[0-9]{1,7}$' then (v_rules ->> 'changeFee')::int else 1600 end;
  v_dep := round(case when b.st in (2, 3) then public.price_at(b, 2) else b.price end * v_pct / 100.0);
  select coalesce(sum(case p.kind when 'refund' then -p.amount when 'fee' then 0 else p.amount end), 0), coalesce(bool_or(p.kind = 'deposit'), false), coalesce(bool_or(p.kind = 'fee'), false), coalesce(bool_or(p.kind = 'refund'), false)
    into v_net, v_has, v_paid, v_back from public.booking_payments p where p.ref = b.ref and p.void_at is null;
  -- เงินที่รับแล้ว (วิธีเดียวกับ received ใน js/desk.js) · รับมัดจำแล้วแต่ไม่ได้ลงสมุดรับเงิน = ถือว่ารับตามอัตรา
  v_got := v_net + case when v_has or v_back then 0 else v_dep end;
  if b.st = 3 and not v_back then   -- ชำระครบแล้ว: เงินก่อนราคาเปลี่ยนนับอย่างน้อยเท่าราคาตอนนั้น (สมุดอาจลงไม่ครบ) แล้วบวกส่วนต่างที่รับหลังราคาเปลี่ยน
    v_full := public.price_at(b, 3);
    with l as (select e.v, e.n, e.v ? 'adj' a, e.v ->> 'st' = '3' and not (e.v ? 'adj' or e.v ? 'move' or e.v ? 'undo') paid,
                      case when e.v ->> 'at' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+(Z|[+-][0-9:]+)$' then (e.v ->> 'at')::timestamptz end t from jsonb_array_elements(b.log) with ordinality e(v, n)),
         p3 as (select max(l.n) n from l where l.paid)
    select coalesce((select l.t from l, p3 where l.a and l.n > p3.n order by l.n limit 1), (select l.t from l, p3 where l.n = p3.n), b.st_at, b.created_at) into v_at;
    select coalesce(sum(p.amount) filter (where x.late), 0), coalesce(sum(p.amount) filter (where not x.late), 0) into v_got, v_net
      from public.booking_payments p, lateral (select p.kind = 'balance' and p.created_at > v_at and p.paid_on >= (v_at at time zone 'Asia/Bangkok')::date late) x
     where p.ref = b.ref and p.void_at is null and p.kind <> 'fee';
    v_got := v_got + greatest(v_full, v_net + case when v_has or v_net >= v_full then 0 else v_dep end);
  end if;
  return jsonb_build_object(
    'deposit', case when b.st in (0, 1) and not v_has then v_dep else 0 end,
    'balance', case when b.st in (2, 3) then greatest(0, b.price - v_got) else 0 end,
    'fee', case when b.st between 1 and 3 and b.moved_from is not null and not v_paid
      and not exists (select 1 from public.booking_tasks k where k.ref = b.ref and k.step = 'pay' and k.result = 'waive' and k.void_at is null) then v_fee else 0 end);   -- waive = ห้องตั๋วหมู่คณะยกเว้นให้ พร้อมเหตุผล
end $$;
create or replace function public.tenant_view(p_ref text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', 'OK', 'row', to_jsonb(b), 'due', public.tenant_due(b),
    'doc', (select to_jsonb(d) - 'appr_by' from public.booking_docs d where d.ref = b.ref),
    'quote', (select jsonb_build_object('no', k.no, 'rent', k.rent, 'lines', k.lines, 'total', k.total, 'note', k.note, 'at', k.signed_at, 'valid', k.valid_to) from public.booking_quotes k
       where k.ref = b.ref and k.state = 'ok' and k.total = b.price and b.step in ('pay', 'run', 'issue', 'done') and public.online_on('units')),   -- เลื่อนวันหรือแก้ราคาแล้ว ฉบับเดิมใช้ไม่ได้
    'pays', coalesce((select jsonb_agg(jsonb_build_object('kind', p.kind, 'amount', p.amount, 'on', p.paid_on, 'doc', p.doc_no, 'trial', p.trial) order by p.id) from public.booking_payments p where p.ref = b.ref and p.void_at is null), '[]'::jsonb),
    'asks', coalesce((select jsonb_agg(to_jsonb(a) - 'done_by' order by a.id desc) from public.booking_asks a where a.ref = b.ref), '[]'::jsonb))
  from public.bookings b where b.ref = p_ref
$$;
create or replace function public.tenant_open(p_ref text, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := public.tenant_check(p_ref, p_phone);
begin
  return case when v = 'OK' then public.tenant_view(p_ref) else jsonb_build_object('status', v) end;
end $$;
-- ยื่นหนังสือขอเช่า (หลังยืนยันคิว จนกว่าเจ้าหน้าที่จะรับเรื่อง · ยื่นซ้ำ = แก้ฉบับเดิม)
create or replace function public.tenant_sign(p_ref text, p_phone text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text; b public.bookings%rowtype; v_signer text := public.clean_text(p ->> 'signer', 80); v_purpose text := public.clean_text(p ->> 'purpose', 200);
begin
  if not public.online_on('on') then raise exception 'ONLINE_OFF' using errcode = '22023'; end if;
  v := public.tenant_check(p_ref, p_phone);
  if v <> 'OK' then return jsonb_build_object('status', v); end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  if b.st <> 1 then raise exception 'BAD_STEP' using errcode = '22023'; end if;
  if length(v_signer) < 2 or length(v_purpose) < 3 or p ->> 'agree' is distinct from 'true' then raise exception 'BAD_DOC' using errcode = '22023'; end if;
  insert into public.booking_docs as d (ref, signer, title, purpose, train, extras, wheel, signed_at)
    values (p_ref, v_signer, public.clean_text(p ->> 'title', 80), v_purpose, public.clean_text(p ->> 'train', 120), public.clean_text(p ->> 'extras', 200),
            case when p ->> 'wheel' ~ '^[0-9]{1,3}$' then (p ->> 'wheel')::int else 0 end, now())
    on conflict (ref) do update set signer = excluded.signer, title = excluded.title, purpose = excluded.purpose, train = excluded.train, extras = excluded.extras, wheel = excluded.wheel, signed_at = excluded.signed_at;
  update public.bookings x set doc_at = now() where x.ref = p_ref;
  insert into public.changes (by_email, message) values ('ผู้เช่า (ออนไลน์)', p_ref || case when b.doc_at is null then ' ยื่นหนังสือขอเช่า' else ' แก้ไขหนังสือขอเช่าที่ยื่นไว้' end);
  return public.tenant_view(p_ref);
end $$;
-- ชำระเงินทดลอง · p_amount = ยอดที่ผู้เช่าเห็นบนหน้าจอ ต้องตรงกับที่ฐานข้อมูลคำนวณ
--   มัดจำ: ชำระได้ตั้งแต่รอยืนยันคิว (ใช้จัดลำดับ) ถ้ายังมีรถว่าง · ส่วนที่เหลือ: หลังได้รับอนุมัติ · fee: ค่าธรรมเนียมหลังเลื่อนวันเดินทาง
create or replace function public.tenant_pay(p_ref text, p_phone text, p_kind text, p_amount int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text; b public.bookings%rowtype; v_amt int; v_cap int; v_left int;
begin
  if not public.online_on('pay') then raise exception 'ONLINE_OFF' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('deposit', 'balance', 'fee') then raise exception 'BAD_PAYMENT' using errcode = '22023'; end if;
  v := public.tenant_check(p_ref, p_phone);
  if v <> 'OK' then return jsonb_build_object('status', v); end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  perform pg_advisory_xact_lock(hashtext('charter-car-' || b.car));   -- ผู้ชำระพร้อมกันของรถกลุ่มเดียวกันเข้าทีละราย เวลาจึงไม่เท่ากัน
  v_amt := (public.tenant_due(b) ->> p_kind)::int;
  if coalesce(v_amt, 0) < 1 then raise exception 'NOTHING_DUE' using errcode = '22023'; end if;
  if p_kind = 'deposit' and b.st = 0 then
    if b.date <= (now() at time zone 'Asia/Bangkok')::date then raise exception 'BAD_DATE' using errcode = '22023'; end if;
    select case when c.data #>> array['cars', b.car::text, 'cap'] ~ '^[0-9]{1,3}$' then (c.data #>> array['cars', b.car::text, 'cap'])::int end into v_cap from public.site_config c where c.id = 1;
    v_left := public.room_left(b.car, b.date, coalesce(b.back, b.date), v_cap, b.ref);
    if v_left <= 0 then raise exception 'FULL:%', b.date using errcode = '23P01'; end if;
  end if;
  if p_kind = 'balance' and (public.online_on('on') or public.online_on('units') and b.step <> '') and b.appr_at is null and b.st = 2 then raise exception 'NOT_APPROVED' using errcode = '22023'; end if;
  if p_amount is distinct from v_amt then raise exception 'AMOUNT_CHANGED' using errcode = '22023'; end if;
  insert into public.booking_payments (ref, kind, amount, paid_on, doc_no, trial, by_name)
    values (p_ref, p_kind, v_amt, (now() at time zone 'Asia/Bangkok')::date, 'TEST-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), true, 'ระบบชำระเงินทดลอง');
  update public.bookings x set dep_at = case when p_kind = 'deposit' then clock_timestamp() else x.dep_at end, bal_at = case when p_kind = 'balance' then clock_timestamp() else x.bal_at end,
    fee_at = case when p_kind = 'fee' then clock_timestamp() else x.fee_at end where x.ref = p_ref;
  insert into public.changes (by_email, message) values ('ผู้เช่า (ออนไลน์)', p_ref || case p_kind when 'deposit' then ' ชำระมัดจำ' when 'balance' then ' ชำระส่วนที่เหลือ' else ' ชำระค่าธรรมเนียมเลื่อน' end || ' (ทดลอง) ' || v_amt || ' บาท');
  return public.tenant_view(p_ref);
end $$;
-- ขอเลื่อน ('move') ขอยกเลิก ('cancel') หรือถอนเรื่องที่ขอไว้ ('none') · เจ้าหน้าที่เป็นผู้ดำเนินการ ระบบไม่เปลี่ยนคิวเอง
create or replace function public.tenant_ask(p_ref text, p_phone text, p_kind text, p_why text default '', p_date date default null, p_back date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text; b public.bookings%rowtype; v_why text := public.clean_text(p_why, 200); v_day date := (now() at time zone 'Asia/Bangkok')::date; v_cap int;
begin
  if not public.online_on('on') then raise exception 'ONLINE_OFF' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('move', 'cancel', 'none') then raise exception 'BAD_INPUT kind' using errcode = '22023'; end if;
  v := public.tenant_check(p_ref, p_phone);
  if v <> 'OK' then return jsonb_build_object('status', v); end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  if p_kind = 'none' then
    update public.booking_asks a set done_at = now(), done_by = 'ผู้เช่า' where a.ref = p_ref and a.done_at is null;
    update public.bookings x set ask = '' where x.ref = p_ref;
    if found and b.ask <> '' then insert into public.changes (by_email, message) values ('ผู้เช่า (ออนไลน์)', p_ref || ' ถอนเรื่องที่ขอไว้'); end if;
    return public.tenant_view(p_ref);
  end if;
  if b.ask <> '' then raise exception 'DUP_ASK' using errcode = '23505'; end if;
  if b.st not between (case when p_kind = 'move' then 1 else 0 end) and 3 or b.date <= v_day then raise exception 'BAD_STEP' using errcode = '22023'; end if;
  if length(v_why) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  if p_kind = 'move' then
    if b.moved_from is not null then raise exception 'MOVED_ONCE' using errcode = '22023'; end if;
    if p_date is null or p_date <= v_day or p_date > v_day + 400 or (p_date = b.date and p_back is not distinct from b.back) then raise exception 'BAD_DATE' using errcode = '22023'; end if;
    if p_back is not null and (b.trip <> 1 or p_back <= p_date or p_back > p_date + 30) then raise exception 'BAD_BACK' using errcode = '22023'; end if;
    select case when c.data #>> array['cars', b.car::text, 'cap'] ~ '^[0-9]{1,3}$' then (c.data #>> array['cars', b.car::text, 'cap'])::int end into v_cap from public.site_config c where c.id = 1;
    if public.room_left(b.car, p_date, coalesce(p_back, p_date), v_cap, b.ref) <= 0 then raise exception 'FULL:%', p_date using errcode = '23P01'; end if;
  end if;
  insert into public.booking_asks (ref, kind, date, back, why) values (p_ref, p_kind, case when p_kind = 'move' then p_date end, case when p_kind = 'move' then p_back end, v_why);
  update public.bookings x set ask = p_kind where x.ref = p_ref;
  insert into public.changes (by_email, message) values ('ผู้เช่า (ออนไลน์)', p_ref || case p_kind when 'move' then ' ขอเลื่อนวันเดินทางเป็น ' || p_date else ' ขอยกเลิก' end);
  return public.tenant_view(p_ref);
end $$;

-- คืนเงินทดลองทั้งหมดที่ยังไม่ได้คืน (ใช้เมื่อคำขอไม่ได้รับการยืนยัน)
create or replace function public.trial_refund(p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_net bigint;
begin
  select coalesce(sum(case p.kind when 'refund' then -p.amount else p.amount end), 0) into v_net from public.booking_payments p where p.ref = p_ref and p.trial and p.void_at is null;
  if v_net > 0 then
    insert into public.booking_payments (ref, kind, amount, paid_on, doc_no, trial, by_name, note)
      values (p_ref, 'refund', v_net, (now() at time zone 'Asia/Bangkok')::date, '', true, 'ระบบชำระเงินทดลอง', 'คืนเต็มจำนวน เพราะคำขอไม่ได้รับการยืนยัน');
  end if;
end $$;
-- เจ้าหน้าที่บันทึกการอนุมัติ พร้อมเลขขบวนและเลขประกาศเดินรถ (ถ้ามี) · p_on = false ยกเลิกการอนุมัติที่กดผิด (ก่อนผู้เช่าชำระส่วนที่เหลือ)
create or replace function public.approve_booking(p_ref text, p_train text default '', p_notice text default '', p_on boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; o public.bookings%rowtype;
begin
  perform public.need_unit('desk');
  if public.online_on('units') then raise exception 'UNIT_STEP' using errcode = '22023'; end if;   -- อนุมัติที่ขั้นของผู้อำนวยการใน unit_act
  select * into o from public.bookings x where x.ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if o.st not in (2, 3) or (p_on is false and (o.st <> 2 or o.bal_at is not null)) then raise exception 'BAD_STEP' using errcode = '22023'; end if;
  insert into public.booking_docs as d (ref, train_no, notice_no, appr_by) values (p_ref, public.clean_text(p_train, 60), public.clean_text(p_notice, 60), public.staff_label())
    on conflict (ref) do update set train_no = excluded.train_no, notice_no = excluded.notice_no, appr_by = excluded.appr_by;
  update public.bookings x set appr_at = case when p_on is false then null else coalesce(x.appr_at, now()) end where x.ref = p_ref returning * into b;
  insert into public.changes (message) values (p_ref || case when p_on is false then ' ยกเลิกการบันทึกอนุมัติ' when o.appr_at is null then ' บันทึกการอนุมัติ' else ' แก้ไขเลขขบวนหรือเลขประกาศเดินรถ' end);
  if o.appr_at is null and b.appr_at is not null then perform public.mail_out(p_ref, 'appr'); end if;
  return to_jsonb(b);
end $$;
-- ตอบผู้เช่าว่าดำเนินการตามที่ขอไม่ได้ (ดำเนินการให้ = ใช้ move_booking หรือ set_booking_status ตามเดิม ซึ่งปิดเรื่องให้เอง)
create or replace function public.decline_ask(p_ref text, p_reply text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_reply text := public.clean_text(p_reply, 200);
begin
  perform public.need_unit('desk');
  if length(v_reply) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  perform 1 from public.bookings x where x.ref = p_ref for update;
  update public.booking_asks a set done_at = now(), done_by = public.staff_label(), ok = false, reply = v_reply where a.ref = p_ref and a.done_at is null;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  update public.bookings x set ask = '' where x.ref = p_ref returning * into b;
  insert into public.changes (message) values (left(p_ref || ' ไม่อนุญาตตามที่ผู้เช่าขอ เหตุผล: ' || v_reply, 200));
  perform public.mail_out(p_ref, 'deny');
  return to_jsonb(b);
end $$;
revoke all on function public.clean_text(text, int) from public, anon, authenticated;
revoke all on function public.tenant_check(text, text) from public, anon, authenticated;
revoke all on function public.tenant_due(public.bookings) from public, anon, authenticated;
revoke all on function public.tenant_view(text) from public, anon, authenticated;
revoke all on function public.trial_refund(text) from public, anon, authenticated;
revoke all on function public.tenant_open(text, text) from public;
revoke all on function public.tenant_sign(text, text, jsonb) from public;
revoke all on function public.tenant_pay(text, text, text, int) from public;
revoke all on function public.tenant_ask(text, text, text, text, date, date) from public;
grant execute on function public.tenant_open(text, text) to anon, authenticated;
grant execute on function public.tenant_sign(text, text, jsonb) to anon, authenticated;
grant execute on function public.tenant_pay(text, text, text, int) to anon, authenticated;
grant execute on function public.tenant_ask(text, text, text, text, date, date) to anon, authenticated;
revoke all on function public.approve_booking(text, text, text, boolean) from public, anon;
revoke all on function public.decline_ask(text, text) from public, anon;
grant execute on function public.approve_booking(text, text, text, boolean) to authenticated;
grant execute on function public.decline_ask(text, text) to authenticated;

-- ---------- อีเมลถึงผู้เช่า (ใบประเมินเบื้องต้นและความคืบหน้า) ----------
--   ฐานข้อมูลส่งข้อมูลไปยังสคริปต์ Google Apps Script ของเจ้าของเว็บไซต์ ซึ่งส่งอีเมลจากบัญชี Gmail ของตน (วิธีตั้งค่าอยู่ใน อีเมลถึงผู้เช่า/วิธีติดตั้ง.md)
--   ที่อยู่สคริปต์และรหัสอยู่ใน mail_box ไม่มีใครอ่านตรงได้ · ส่งไม่สำเร็จไม่กระทบคำขอ · อย่าเปิด schema "net" ใน API ของ Supabase
do $$ begin create extension if not exists pg_net with schema extensions;
exception when others then raise notice 'เปิดส่วนขยาย pg_net ไม่ได้: % · ระบบอื่นใช้ได้ตามปกติ แต่ยังส่งอีเมลไม่ได้', sqlerrm; end $$;
create table if not exists public.mail_box (
  id int primary key default 1 check (id = 1),
  url text not null default '', key text not null default '', site text not null default '',   -- site = ที่อยู่เว็บไซต์ ใช้ทำลิงก์ในอีเมล
  updated_at timestamptz not null default now(), by_name text not null default ''
);
create table if not exists public.mail_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(), ref text not null default '', kind text not null default '',
  state text not null default 'sent' check (state in ('sent', 'cap', 'error')), req bigint, note text not null default ''   -- ไม่เก็บที่อยู่อีเมล
);
create index if not exists mail_log_at on public.mail_log (at);
alter table public.mail_box enable row level security;
alter table public.mail_log enable row level security;
revoke all on public.mail_box, public.mail_log from public, anon, authenticated;

create or replace function public.th_date(p date) returns text
language sql immutable set search_path = '' as $$
  select extract(day from p)::int || ' ' || (array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from p)::int] || ' ' || (extract(year from p)::int + 543)
$$;
-- เนื้อความของอีเมลแต่ละแบบ · ไม่ใส่ชื่อหรือข้อความที่ผู้ส่งคำขอพิมพ์เอง (กันผู้ไม่หวังดีใช้ระบบส่งข้อความถึงผู้อื่น)
create or replace function public.mail_body(p_ref text, p_kind text, p_site text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare b public.bookings%rowtype; d public.booking_docs%rowtype; a public.booking_asks%rowtype; c jsonb; v_pct int; v_on boolean := public.online_on('on'); v_pay boolean := public.online_on('pay');
  v_title text; v_intro text; v_next text := ''; v_rows jsonb; v_dep int;
begin
  select * into b from public.bookings x where x.ref = p_ref;
  if not found then return null; end if;
  select * into d from public.booking_docs x where x.ref = p_ref;
  select * into a from public.booking_asks x where x.ref = p_ref order by x.id desc limit 1;
  select s.data into c from public.site_config s where s.id = 1;
  v_pct := case when c #>> '{rules,depositPct}' ~ '^[0-9]{1,3}$' then (c #>> '{rules,depositPct}')::int else 50 end;
  v_dep := round(b.price * v_pct / 100.0);
  case p_kind
    when 'new' then v_title := 'ใบประเมินราคาเบื้องต้น'; v_intro := 'ระบบได้รับคำขอของท่านแล้ว เจ้าหน้าที่จะตรวจสอบและโทรศัพท์ติดต่อกลับเพื่อยืนยันคิว เอกสารนี้ยังไม่ใช่การจอง และไม่ใช่ใบเสร็จรับเงิน';
      v_next := case when v_pay then 'ท่านชำระเงินมัดจำแบบทดลองได้ที่หน้าติดตามสถานะ เมื่อมีหลายคำขอในช่วงวันเดียวกัน เจ้าหน้าที่พิจารณาผู้ที่ชำระก่อน' else 'ติดตามผลการพิจารณาได้ที่หน้าติดตามสถานะ' end;
    when 'queue' then v_title := 'ยืนยันคิวแล้ว'; v_intro := 'เจ้าหน้าที่ยืนยันคิวรถให้ท่านแล้ว';
      v_next := case when v_on and v_pay then 'กรุณายื่นหนังสือขอเช่าและชำระเงินมัดจำแบบทดลองที่หน้าติดตามสถานะ' when v_on then 'กรุณายื่นหนังสือขอเช่าที่หน้าติดตามสถานะ' else 'กรุณายื่นหนังสือขอเช่าพร้อมเงินมัดจำภายในกำหนดที่แสดงในหน้าติดตามสถานะ' end;
    when 'got' then v_title := 'รับหนังสือและเงินมัดจำแล้ว'; v_intro := 'เจ้าหน้าที่ได้รับหนังสือขอเช่าและเงินมัดจำครบถ้วน อยู่ระหว่างการเสนอขออนุมัติ'; v_next := 'ระบบจะแจ้งให้ทราบเมื่อได้รับอนุมัติ';
    when 'appr' then v_title := 'การเช่าได้รับอนุมัติแล้ว'; v_intro := 'การเช่ารถโดยสารของท่านได้รับอนุมัติแล้ว'; v_next := case when v_pay then 'กรุณาชำระค่าเช่าส่วนที่เหลือแบบทดลองที่หน้าติดตามสถานะ ภายในกำหนด' else 'กรุณาชำระค่าเช่าส่วนที่เหลือภายในกำหนดที่แสดงในหน้าติดตามสถานะ' end;
    when 'issue' then v_title := 'ใบยืนยันการเดินทางพร้อมแล้ว'; v_intro := 'เจ้าหน้าที่ออกใบยืนยันการเดินทาง (ตัวอย่าง) ให้ท่านแล้ว'; v_next := 'พิมพ์หรือบันทึกใบยืนยันได้ที่หน้าติดตามสถานะ';
    when 'paid' then v_title := 'ชำระค่าเช่าครบแล้ว'; v_intro := 'เจ้าหน้าที่ตรวจสอบแล้ว ท่านชำระค่าเช่าครบถ้วน'; v_next := case when b.step not in ('', 'done') then 'อยู่ระหว่างออกประกาศเดินรถ ระบบจะแจ้งเมื่อใบยืนยันการเดินทางพร้อม' when v_on then 'ใบยืนยันการเดินทาง (ตัวอย่าง) พร้อมให้พิมพ์ที่หน้าติดตามสถานะ' else 'ดูรายละเอียดการเดินทางได้ที่หน้าติดตามสถานะ' end;
    when 'done' then v_title := 'เดินทางเสร็จสิ้น'; v_intro := 'ขอบคุณที่ใช้บริการ'; v_next := 'กรุณาประเมินความพึงพอใจที่หน้าติดตามสถานะ เพื่อนำไปปรับปรุงบริการ';
    when 'reject' then v_title := 'ไม่สามารถยืนยันคำขอได้'; v_intro := 'ขออภัย เจ้าหน้าที่ไม่สามารถยืนยันคิวรถตามคำขอนี้ได้' || case when exists (select 1 from public.booking_payments p where p.ref = p_ref and p.trial and p.kind = 'refund' and p.void_at is null) then ' ระบบบันทึกการคืนเงินมัดจำแบบทดลองเต็มจำนวนแล้ว' else '' end; v_next := 'ท่านเลือกวันหรือรถอื่น แล้วส่งคำขอใหม่ได้';
    when 'cancel' then v_title := 'ยกเลิกการเช่าแล้ว'; v_intro := 'เจ้าหน้าที่บันทึกการยกเลิกการเช่านี้แล้ว'; v_next := 'รายละเอียดการคืนเงินเป็นไปตามเงื่อนไขการเช่า ดูได้ที่หน้าติดตามสถานะ';
    when 'move' then v_title := 'เลื่อนวันเดินทางแล้ว'; v_intro := 'เจ้าหน้าที่เลื่อนวันเดินทางจากวันที่ ' || public.th_date(coalesce(b.moved_from, b.date)) || ' ให้ท่านแล้ว วันเดินทางใหม่และค่าเช่าแสดงด้านล่าง'; v_next := 'ตรวจสอบค่าธรรมเนียมและยอดชำระเพิ่มเติม (ถ้ามี) ได้ที่หน้าติดตามสถานะ';
    when 'deny' then v_title := case when a.kind = 'cancel' then 'ผลการพิจารณาคำขอยกเลิก' else 'ผลการพิจารณาคำขอเลื่อนวันเดินทาง' end; v_intro := 'เจ้าหน้าที่ไม่สามารถดำเนินการตามที่ท่านขอได้ เหตุผล: ' || a.reply; v_next := 'การเช่าเดิมของท่านยังคงอยู่ตามรายละเอียดด้านล่าง';
    else return null;
  end case;
  v_rows := jsonb_build_array(jsonb_build_array('เลขอ้างอิง', b.ref), jsonb_build_array('รถ', coalesce(nullif(btrim(coalesce(c #>> array['cars', b.car::text, 'group'], '') || ' ' || coalesce(c #>> array['cars', b.car::text, 'name'], '')), ''), 'ดูในหน้าติดตามสถานะ')),
    jsonb_build_array('เส้นทาง', case when b.stn = '' then 'ดูในหน้าติดตามสถานะ' else coalesce(nullif(b.ori, ''), 'กรุงเทพ') || ' – ' || b.stn end || case when b.trip = 1 then ' (ไป-กลับ)' else ' (เที่ยวเดียว)' end),
    jsonb_build_array('วันเดินทาง', public.th_date(b.date) || case when b.back is not null then ' กลับ ' || public.th_date(b.back) else '' end));
  if b.people > 0 then v_rows := v_rows || jsonb_build_array(jsonb_build_array('ผู้เดินทาง', b.people || ' คน')); end if;
  v_rows := v_rows || jsonb_build_array(jsonb_build_array(case when p_kind = 'new' then 'ค่าเช่าโดยประมาณ' else 'ค่าเช่า' end, to_char(b.price, 'FM999,999,999') || ' บาท'));
  if p_kind in ('new', 'queue') then v_rows := v_rows || jsonb_build_array(jsonb_build_array('เงินมัดจำ ' || v_pct || '%', to_char(v_dep, 'FM999,999,999') || ' บาท (หักเป็นส่วนหนึ่งของค่าเช่า)')); end if;
  if p_kind in ('appr', 'paid', 'issue') and coalesce(d.train_no, '') <> '' then v_rows := v_rows || jsonb_build_array(jsonb_build_array('ขบวนรถ', d.train_no)); end if;
  if p_kind in ('appr', 'paid', 'issue') and coalesce(d.notice_no, '') <> '' then v_rows := v_rows || jsonb_build_array(jsonb_build_array('ประกาศเดินรถ', d.notice_no)); end if;
  return jsonb_build_object('subject', v_title || ' ' || b.ref, 'title', v_title, 'intro', v_intro, 'rows', v_rows, 'next', v_next,
    'link', p_site || 'track.html?ref=' || b.ref || case when p_kind = 'done' then '#rate' else '' end, 'button', case when p_kind = 'new' then 'เปิดใบประเมินราคาและติดตามสถานะ' else 'ดูสถานะคำขอ' end);
end $$;
-- ส่งข้อมูล 1 ฉบับไปยังสคริปต์ · เพดานรวม 90 ฉบับใน 24 ชั่วโมง (บัญชี Gmail ทั่วไปส่งได้ 100 ผู้รับต่อวัน) โดยกันไว้ 30 ฉบับให้เรื่องที่เจ้าหน้าที่แจ้ง
create or replace function public.mail_post(p_to text, p_ref text, p_kind text, p_body jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.mail_box%rowtype; v_req bigint; v_n int;
begin
  select * into m from public.mail_box x where x.id = 1;
  if not found or m.url = '' or m.key = '' then return 'NOT_SET'; end if;
  perform pg_advisory_xact_lock(hashtext('charter-mail'));
  select count(*) into v_n from public.mail_log l where l.state = 'sent' and l.at > now() - interval '1 day';
  if v_n >= (case when p_kind in ('new', 'test') then 60 else 90 end)
     or (p_kind = 'new' and public.too_many('mailto', encode(sha256(convert_to(lower(p_to) || m.key, 'UTF8')), 'hex'), 3, 1440)) then   -- ผู้รับ 1 รายได้ใบประเมินไม่เกิน 3 ฉบับต่อวัน
    insert into public.mail_log (ref, kind, state) values (p_ref, p_kind, 'cap'); return 'CAP';
  end if;
  begin
    v_req := net.http_post(url := m.url, body := p_body || jsonb_build_object('key', m.key, 'to', p_to), timeout_milliseconds := 20000);
    insert into public.mail_log (ref, kind, req) values (p_ref, p_kind, v_req);
  exception when others then
    insert into public.mail_log (ref, kind, state, note) values (p_ref, p_kind, 'error', left(sqlerrm, 120)); return 'ERROR';
  end;
  return 'OK';
end $$;
create or replace function public.mail_out(p_ref text, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_to text; v_body jsonb;
begin
  if not public.online_on('mail') then return; end if;
  select c.email into v_to from public.booking_contacts c where c.ref = p_ref;
  if coalesce(v_to, '') = '' then return; end if;
  v_body := public.mail_body(p_ref, p_kind, (select m.site from public.mail_box m where m.id = 1));
  if v_body is not null then perform public.mail_post(v_to, p_ref, p_kind, v_body); end if;
exception when others then null;   -- อีเมลมีปัญหาต้องไม่ทำให้คำขอหรือการเปลี่ยนสถานะล้ม
end $$;
-- ผู้ดูแลระบบ: ดูการตั้งค่าและผลการส่งล่าสุด (ไม่ส่งรหัสกลับ) · ตั้งที่อยู่สคริปต์ · ส่งทดสอบ
create or replace function public.mail_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_logs jsonb; v_net boolean := to_regclass('net._http_response') is not null; m public.mail_box%rowtype;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select * into m from public.mail_box x where x.id = 1;
  if v_net then   -- Supabase เก็บคำตอบของการส่งไว้ประมาณ 6 ชั่วโมง
    execute $q$ select jsonb_agg(z.j) from (select jsonb_build_object('at', l.at, 'ref', l.ref, 'kind', l.kind, 'state', l.state, 'note', l.note, 'code', r.status_code, 'late', r.timed_out,
        'ok', case when r.id is null then null else r.content like '%"ok":true%' end, 'said', case when r.content like '{%' then left(r.content, 120) else '' end) j
      from public.mail_log l left join net._http_response r on r.id = l.req order by l.id desc limit 10) z $q$ into v_logs;
  else
    select jsonb_agg(z.j) into v_logs from (select jsonb_build_object('at', l.at, 'ref', l.ref, 'kind', l.kind, 'state', l.state, 'note', l.note) j from public.mail_log l order by l.id desc limit 10) z;
  end if;
  return jsonb_build_object('net', v_net, 'url', coalesce(m.url, ''), 'site', coalesce(m.site, ''), 'set', coalesce(m.key, '') <> '', 'day', (select count(*) from public.mail_log l where l.state = 'sent' and l.at > now() - interval '1 day'), 'logs', coalesce(v_logs, '[]'::jsonb));
end $$;
create or replace function public.mail_set(p_url text, p_site text, p_new_key boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_key text; v_url text := btrim(coalesce(p_url, '')); v_site text := btrim(coalesce(p_site, ''));
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if v_url <> '' and v_url !~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]{20,200}/exec$' then raise exception 'BAD_MAIL_URL' using errcode = '22023'; end if;
  if v_site !~ '^https?://[A-Za-z0-9._~:/%-]{3,200}/$' then raise exception 'BAD_INPUT site' using errcode = '22023'; end if;
  insert into public.mail_box as m (id, url, site, by_name) values (1, v_url, v_site, public.staff_label())
    on conflict (id) do update set url = excluded.url, site = excluded.site, by_name = excluded.by_name, updated_at = now();
  if p_new_key or (select m.key = '' from public.mail_box m where m.id = 1) then   -- รหัสแสดงครั้งเดียวตอนสร้าง
    v_key := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    update public.mail_box m set key = v_key where m.id = 1;
  end if;
  insert into public.changes (message) values (case when v_key is null then 'ตั้งค่าที่อยู่สคริปต์ส่งอีเมล' else 'สร้างรหัสของสคริปต์ส่งอีเมลใหม่' end);
  return jsonb_build_object('key', v_key);
end $$;
create or replace function public.mail_test(p_to text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_site text;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  if coalesce(p_to, '') !~ '^[A-Za-z0-9._%+-]{1,64}@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$' then raise exception 'BAD_EMAIL' using errcode = '22023'; end if;
  select m.site into v_site from public.mail_box m where m.id = 1;
  return public.mail_post(p_to, '', 'test', jsonb_build_object('subject', 'ทดสอบการส่งอีเมล', 'title', 'ทดสอบการส่งอีเมล', 'intro', 'อีเมลฉบับนี้ส่งจากหลังบ้านของเว็บไซต์ หากท่านได้รับ แสดงว่าการตั้งค่าใช้งานได้',
    'rows', '[]'::jsonb, 'next', '', 'link', coalesce(v_site, ''), 'button', 'เปิดเว็บไซต์'));
end $$;
revoke all on function public.th_date(date) from public, anon, authenticated;
revoke all on function public.mail_body(text, text, text) from public, anon, authenticated;
revoke all on function public.mail_post(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.mail_out(text, text) from public, anon, authenticated;
revoke all on function public.mail_state() from public, anon;
revoke all on function public.mail_set(text, text, boolean) from public, anon;
revoke all on function public.mail_test(text) from public, anon;
grant execute on function public.mail_state() to authenticated;
grant execute on function public.mail_set(text, text, boolean) to authenticated;
grant execute on function public.mail_test(text) to authenticated;

-- ---------- กระบวนการแยกตามฝ่าย (ทดลอง · เปิดหรือปิดจากหลังบ้าน) ----------
--   เป็นขั้นตอนที่โครงงานเสนอ ยังไม่ใช่ระเบียบของการรถไฟฯ · ขั้น (bookings.step) → ฝ่ายที่รับผิดชอบ
--   pre อนุมัติเบื้องต้น → car ตรวจความพร้อมของรถ → quote จัดทำใบเสนอราคา → sign เห็นชอบใบเสนอราคา → pay ตรวจการชำระเงิน → run ออกประกาศเดินรถ → issue ออกใบยืนยันการเดินทาง → done
--   fix = กลับมาที่ฝ่ายรับเรื่อง เพื่อขอข้อมูลเพิ่ม แก้ไข หรือยกเลิก แล้วส่งกลับไปขั้นเดิม
create or replace function public.step_unit(p text) returns text
language sql immutable set search_path = '' as $$
  select case p when 'fix' then 'desk' when 'pre' then 'head' when 'car' then 'check' when 'quote' then 'sales' when 'sign' then 'head' when 'pay' then 'ticket' when 'run' then 'ops' when 'issue' then 'ticket' else '' end
$$;
-- ชื่อฝ่ายที่ตั้งจากหลังบ้าน (site_config.data.units) · ค่าเริ่มต้นตรงกับ UNIT_NAME ใน js/data.js
create or replace function public.unit_label(p text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim((select c.data #>> array['units', p] from public.site_config c where c.id = 1)), ''),
    case p when 'desk' then 'ฝ่ายรับเรื่อง' when 'head' then 'ผู้อำนวยการ' when 'check' then 'หน่วยตรวจสอบรถ' when 'sales' then 'การตลาด' when 'ticket' then 'ห้องตั๋วหมู่คณะ' when 'ops' then 'ฝ่ายเดินรถ' else p end)
$$;
-- ค่าเช่าก่อนรวมค่าใช้จ่ายอื่น: ราคาปัจจุบันมาจากใบเสนอราคาที่เห็นชอบแล้ว = ใช้ค่าเช่าในใบนั้น มิฉะนั้นจะบวกค่าใช้จ่ายซ้ำ
create or replace function public.quote_rent(b public.bookings) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select k.rent from public.booking_quotes k where k.ref = b.ref and k.state = 'ok' and k.total = b.price), b.price)
$$;
-- ข้อมูลของคำขอเท่าที่ฝ่ายนั้นจำเป็นต้องใช้
--   ชื่อ หน่วยงาน และเบอร์โทร: รับเรื่องและห้องตั๋วหมู่คณะ · ชื่อและหน่วยงาน: ผู้อำนวยการและการตลาด · ฝ่ายอื่นไม่เห็น
create or replace function public.unit_case(p_ref text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare b public.bookings%rowtype; v_tel boolean := public.in_unit('desk', 'ticket'); v_name boolean := public.in_unit('desk', 'ticket', 'head', 'sales');
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  select * into b from public.bookings x where x.ref = p_ref;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  return jsonb_build_object('row', to_jsonb(b), 'due', public.tenant_due(b), 'rent', public.quote_rent(b),
    'who', case when v_name then (select jsonb_build_object('name', c.name, 'org', c.org) || case when v_tel then jsonb_build_object('phone', c.phone) else '{}'::jsonb end from public.booking_contacts c where c.ref = p_ref) end,
    'doc', (select to_jsonb(d) - 'ref' - case when v_name then '{}'::text[] else array['signer', 'title', 'purpose'] end from public.booking_docs d where d.ref = p_ref),
    'quotes', coalesce((select jsonb_agg(to_jsonb(k) - 'made_uid' || jsonb_build_object('mine', k.made_uid is not distinct from auth.uid()) order by k.no desc) from public.booking_quotes k where k.ref = p_ref), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(to_jsonb(k) - 'prev' order by k.id) from public.booking_tasks k where k.ref = p_ref), '[]'::jsonb),
    'pays', coalesce((select jsonb_agg(jsonb_build_object('kind', p.kind, 'amount', p.amount, 'on', p.paid_on, 'trial', p.trial) order by p.id) from public.booking_payments p where p.ref = p_ref and p.void_at is null), '[]'::jsonb));
end $$;
-- ส่งคำขอที่รับหนังสือไว้ก่อนเปิดสวิตช์เข้าสู่กระบวนการ (คำขอใหม่เข้าเองเมื่อรับหนังสือและมัดจำแล้ว)
create or replace function public.unit_start(p_ref text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype;
begin
  perform public.need_unit('desk');
  if not public.online_on('units') then raise exception 'UNIT_OFF' using errcode = '22023'; end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if b.st not in (2, 3) or b.step <> '' then raise exception 'UNIT_MOVED' using errcode = '22023'; end if;
  update public.bookings x set step = case when b.st = 3 then 'run' when b.appr_at is not null then 'pay' else 'pre' end, step_at = now() where x.ref = p_ref returning * into b;
  insert into public.changes (message) values (left(p_ref || ' ส่งเรื่องไปที่' || public.unit_label(public.step_unit(b.step)), 200));
  return to_jsonb(b);
end $$;
-- บันทึกผลของขั้นปัจจุบัน แล้วส่งต่อฝ่ายถัดไป · p_step = ขั้นที่ผู้กดเห็นบนหน้าจอ (ฝ่ายอื่นกดไปก่อนแล้ว = ปฏิเสธ ไม่บันทึกซ้ำ)
--   p_data: t เวลาที่แสดงในประวัติ · quote: lines, days · run: train, notice
create or replace function public.unit_act(p_ref text, p_step text, p_result text, p_note text default '', p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; k public.booking_quotes%rowtype; f public.booking_tasks%rowtype; v_note text := public.clean_text(p_note, 300); v_unit text; v_next text; v_prev jsonb; v_t text := left(coalesce(p_data ->> 't', ''), 40);
  v_day date := (now() at time zone 'Asia/Bangkok')::date; v_rent int; v_total bigint; v_lines jsonb := '[]'::jsonb; v_no int; v_n int; v_days int; v_text text; i jsonb; v_mail text;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.online_on('units') then raise exception 'UNIT_OFF' using errcode = '22023'; end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if b.st not in (2, 3) or b.step in ('', 'done') or b.step is distinct from p_step
     or (p_data ? 'seen' and (date_trunc('milliseconds', (p_data #>> '{seen,at}')::timestamptz) is distinct from date_trunc('milliseconds', b.step_at) or not to_jsonb(b) @> ((p_data -> 'seen') - 'at')))   -- วัน ราคา หรือขั้นเปลี่ยนหลังเปิดหน้าจอ
  then raise exception 'UNIT_MOVED' using errcode = '22023'; end if;
  v_unit := public.step_unit(b.step);
  perform public.need_unit(v_unit);
  v_prev := jsonb_build_object('step', b.step, 'step_at', b.step_at, 'price', b.price, 'appr_at', b.appr_at, 'st', b.st);
  select * into f from public.booking_tasks x where x.ref = p_ref and x.void_at is null and x.next = 'fix' order by x.id desc limit 1;   -- ขั้นที่ส่งเรื่องกลับมา
  v_next := case b.step || ':' || coalesce(p_result, '')
    when 'pre:ok' then 'car' when 'pre:no' then 'fix' when 'pre:ask' then 'fix'
    when 'car:join' then 'quote' when 'car:new' then 'quote' when 'car:none' then 'fix' when 'car:ask' then 'fix'
    when 'quote:send' then 'sign' when 'quote:ask' then 'fix'
    when 'sign:ok' then 'pay' when 'sign:back' then 'quote'
    when 'pay:ok' then 'run' when 'pay:waive' then 'run' when 'pay:ask' then 'fix' when 'run:ok' then 'issue' when 'run:ask' then 'fix' when 'issue:ok' then 'done' when 'issue:back' then 'run'
    -- ส่งกลับขั้นเดิม · ราคาเปลี่ยนหลังผู้อำนวยการเห็นชอบ หรือขอฉบับใหม่ = จัดทำใบเสนอราคาอีกครั้ง
    when 'fix:back' then case when f.step in ('pay', 'run') and (b.price is distinct from (f.prev ->> 'price')::int or exists (select 1 from public.booking_quotes x where x.ref = p_ref and x.state = 'ok' and x.total <> b.price)) then 'quote' else coalesce(f.step, 'pre') end
    when 'fix:quote' then case when f.step in ('pay', 'run') then 'quote' end end;
  if v_next is null then raise exception 'BAD_STEP' using errcode = '22023'; end if;
  if (p_result in ('ask', 'no', 'none', 'back', 'waive') or b.step = 'fix') and length(v_note) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;

  if b.step = 'quote' and p_result = 'send' then
    v_rent := public.quote_rent(b); v_total := v_rent;
    if jsonb_typeof(coalesce(p_data -> 'lines', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_data -> 'lines', '[]'::jsonb)) > 8 then raise exception 'BAD_QUOTE' using errcode = '22023'; end if;
    for i in select * from jsonb_array_elements(coalesce(p_data -> 'lines', '[]'::jsonb)) loop
      v_text := public.clean_text(i ->> 't', 80);
      if length(v_text) < 2 or coalesce(i ->> 'n', '') !~ '^-?[0-9]{1,8}$' or (i ->> 'n')::int = 0 then raise exception 'BAD_QUOTE' using errcode = '22023'; end if;
      v_n := (i ->> 'n')::int; v_total := v_total + v_n; v_lines := v_lines || jsonb_build_array(jsonb_build_object('t', v_text, 'n', v_n));
    end loop;
    v_days := case when p_data ->> 'days' ~ '^[0-9]{1,2}$' then (p_data ->> 'days')::int else 0 end;
    if v_total not between 1 and 99999999 or v_days not between 1 and 60 then raise exception 'BAD_QUOTE' using errcode = '22023'; end if;
    select coalesce(max(x.no), 0) + 1 into v_no from public.booking_quotes x where x.ref = p_ref;
    update public.booking_quotes x set state = 'void' where x.ref = p_ref and x.state = 'wait';   -- ฉบับที่ค้างจากรอบก่อน
    insert into public.booking_quotes (ref, no, rent, lines, total, note, valid_to, made_by, made_uid) values (p_ref, v_no, v_rent, v_lines, v_total, v_note, v_day + v_days, public.staff_label(), auth.uid());
  elsif b.step = 'sign' then
    select * into k from public.booking_quotes x where x.ref = p_ref and x.state = 'wait' for update;
    if not found then raise exception 'UNIT_MOVED' using errcode = '22023'; end if;
    if p_result = 'ok' and k.made_uid is not distinct from auth.uid() then raise exception 'SAME_PERSON' using errcode = '42501'; end if;   -- ผู้จัดทำเห็นชอบเองไม่ได้ รวมถึงผู้ดูแลระบบ (ส่งกลับไปแก้ไขได้)
    if p_result = 'ok' then
      if k.valid_to < v_day then raise exception 'QUOTE_OLD' using errcode = '22023'; end if;
      if k.rent <> public.quote_rent(b) then raise exception 'QUOTE_PRICE' using errcode = '22023'; end if;   -- ค่าเช่าเปลี่ยนหลังทำใบเสนอราคา
      update public.booking_quotes x set state = 'old' where x.ref = p_ref and x.state = 'ok';
      update public.booking_quotes x set state = 'ok', signed_at = now(), signed_by = public.staff_label() where x.id = k.id;
      insert into public.booking_docs as d (ref, appr_by) values (p_ref, public.staff_label()) on conflict (ref) do update set appr_by = excluded.appr_by;
      update public.bookings x set price = k.total, appr_at = coalesce(x.appr_at, now()),
        log = case when k.total = b.price then x.log else x.log || jsonb_build_array(jsonb_build_object('t', v_t, 'st', b.st, 'by', 'เจ้าหน้าที่', 'q', k.no, 'at', now(), 'adj', jsonb_build_array(b.price, k.total))) end where x.ref = p_ref;
      v_mail := case when b.st = 2 then 'appr' end;
    else update public.booking_quotes x set state = 'back' where x.id = k.id;
    end if;
  elsif b.step = 'pay' and p_result <> 'ask' then
    if exists (select 1 from public.booking_quotes x where x.ref = p_ref and x.state = 'ok' and x.total <> b.price) then raise exception 'QUOTE_PRICE' using errcode = '22023'; end if;
    if (public.tenant_due(b) ->> 'balance')::int > 0 or (p_result = 'ok' and (public.tenant_due(b) ->> 'fee')::int > 0) then raise exception 'STILL_DUE' using errcode = '22023'; end if;
    if b.st = 2 then
      update public.bookings x set st = 3, st_prev = null, st_at = now(), log = x.log || jsonb_build_array(jsonb_build_object('t', v_t, 'st', 3, 'by', 'เจ้าหน้าที่', 'at', now())) where x.ref = p_ref;
      v_mail := 'paid';
    end if;
  elsif b.step = 'run' and p_result = 'ok' then
    if exists (select 1 from public.booking_quotes x where x.ref = p_ref and x.state = 'ok' and x.total <> b.price) then raise exception 'QUOTE_PRICE' using errcode = '22023'; end if;
    if length(public.clean_text(p_data ->> 'notice', 60)) < 1 then raise exception 'BAD_NOTICE' using errcode = '22023'; end if;
    insert into public.booking_docs as d (ref, train_no, notice_no) values (p_ref, public.clean_text(p_data ->> 'train', 60), public.clean_text(p_data ->> 'notice', 60))
      on conflict (ref) do update set train_no = excluded.train_no, notice_no = excluded.notice_no;
  elsif b.step = 'issue' and p_result = 'ok' then v_mail := 'issue';
  end if;

  insert into public.booking_tasks (ref, step, unit, opened_at, by_name, result, note, next, prev) values (p_ref, b.step, v_unit, b.step_at, public.staff_label(), p_result, v_note, v_next, v_prev);
  update public.bookings x set step = v_next, step_at = now() where x.ref = p_ref returning * into b;
  insert into public.changes (message) values (left(p_ref || ' ' || public.unit_label(v_unit) || ' บันทึกผล' || case when v_next = 'done' then ' ครบทุกขั้นแล้ว' else ' ส่งต่อ' || public.unit_label(public.step_unit(v_next)) end, 200));
  if v_mail is not null then perform public.mail_out(p_ref, v_mail); end if;
  return to_jsonb(b);
end $$;
-- เรียกคืนผลที่กดผิด (เฉพาะรายการล่าสุด ก่อนฝ่ายถัดไปดำเนินการ ภายใน 24 ชั่วโมง โดยฝ่ายเดิมหรือผู้ดูแลระบบ)
drop function if exists public.unit_undo(text, text, text);
create or replace function public.unit_undo(p_ref text, p_reason text, p_t text default '', p_at timestamptz default null) returns jsonb   -- p_at = step_at ที่เห็นบนจอ กันเรียกคืนผลของฝ่ายอื่นที่เพิ่งบันทึก
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; t public.booking_tasks%rowtype; v_reason text := public.clean_text(p_reason, 160);
begin
  if not public.is_staff() then raise exception 'NOT_STAFF' using errcode = '42501'; end if;
  if not public.online_on('units') then raise exception 'UNIT_OFF' using errcode = '22023'; end if;
  if length(v_reason) < 3 then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  select * into b from public.bookings x where x.ref = p_ref for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  select * into t from public.booking_tasks x where x.ref = p_ref and x.void_at is null order by x.id desc limit 1;
  if not found or b.st not in (2, 3) or t.result = 'move' or t.next <> b.step or (p_at is not null and date_trunc('milliseconds', p_at) is distinct from date_trunc('milliseconds', b.step_at)) then raise exception 'UNIT_MOVED' using errcode = '22023'; end if;
  perform public.need_unit(t.unit);
  if t.next = 'fix' and t.step in ('pay', 'run') and b.price is distinct from (t.prev ->> 'price')::int then raise exception 'QUOTE_PRICE' using errcode = '22023'; end if;   -- ราคาเปลี่ยนแล้ว ต้องให้ฝ่ายรับเรื่องส่งต่อเพื่อทำฉบับใหม่
  if t.done_at < now() - interval '24 hours' and not (t.step = 'quote' and t.result = 'send') then raise exception 'UNIT_LATE' using errcode = '22023'; end if;
  if t.step = 'quote' and t.result = 'send' then update public.booking_quotes x set state = 'void' where x.ref = p_ref and x.state = 'wait';
  elsif t.step = 'sign' and t.result = 'back' then update public.booking_quotes x set state = 'wait' where x.id = (select max(y.id) from public.booking_quotes y where y.ref = p_ref and y.state = 'back');
  elsif t.step = 'sign' then
    if exists (select 1 from public.booking_payments p where p.ref = p_ref and p.kind <> 'refund' and p.void_at is null and p.created_at >= t.done_at) then raise exception 'UNIT_PAID' using errcode = '22023'; end if;   -- ผู้เช่าชำระตามราคานี้แล้ว
    if not exists (select 1 from public.booking_quotes x where x.ref = p_ref and x.state = 'ok' and x.total = b.price) then raise exception 'UNIT_MOVED' using errcode = '22023'; end if;   -- ราคาเปลี่ยนหลังเห็นชอบ
    update public.booking_quotes x set state = 'wait', signed_at = null, signed_by = '' where x.ref = p_ref and x.state = 'ok';
    update public.booking_quotes x set state = 'ok' where x.id = (select max(y.id) from public.booking_quotes y where y.ref = p_ref and y.state = 'old');
    update public.bookings x set price = (t.prev ->> 'price')::int, appr_at = (t.prev ->> 'appr_at')::timestamptz,
      log = case when b.price = (t.prev ->> 'price')::int then x.log else x.log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', b.st, 'by', 'เจ้าหน้าที่แก้รายการที่กดผิด', 'at', now(), 'adj', jsonb_build_array(b.price, (t.prev ->> 'price')::int))) end where x.ref = p_ref;
  elsif t.step = 'pay' and t.result in ('ok', 'waive') and (t.prev ->> 'st')::int = 2 then
    update public.bookings x set st = 2, st_prev = null, st_at = null, log = x.log || jsonb_build_array(jsonb_build_object('t', left(coalesce(p_t, ''), 40), 'st', 2, 'by', 'เจ้าหน้าที่แก้รายการที่กดผิด', 'undo', true)) where x.ref = p_ref;
  elsif t.step = 'run' and t.result = 'ok' then update public.booking_docs d set train_no = '', notice_no = '' where d.ref = p_ref;
  end if;
  update public.booking_tasks x set void_at = now(), void_by = public.staff_label(), void_note = v_reason where x.id = t.id;
  update public.bookings x set step = t.step, step_at = (t.prev ->> 'step_at')::timestamptz where x.ref = p_ref returning * into b;
  insert into public.changes (message) values (left(p_ref || ' เรียกคืนผลของ' || public.unit_label(t.unit) || ' เหตุผล: ' || v_reason, 200));
  return to_jsonb(b);
end $$;
revoke all on function public.step_unit(text) from public, anon, authenticated;
revoke all on function public.unit_label(text) from public, anon, authenticated;
revoke all on function public.quote_rent(public.bookings) from public, anon, authenticated;
revoke all on function public.unit_case(text) from public, anon;
revoke all on function public.unit_start(text) from public, anon;
revoke all on function public.unit_act(text, text, text, text, jsonb) from public, anon;
revoke all on function public.unit_undo(text, text, text, timestamptz) from public, anon;
grant execute on function public.unit_case(text) to authenticated;
grant execute on function public.unit_start(text) to authenticated;
grant execute on function public.unit_act(text, text, text, text, jsonb) to authenticated;
grant execute on function public.unit_undo(text, text, text, timestamptz) to authenticated;

-- ---------- เลขรุ่นของโครงสร้างฐานข้อมูล (แก้ไฟล์นี้ให้เพิ่มเลข และแก้ SCHEMA_VER ใน js/cloud.js ให้ตรงกัน) ----------
create or replace function public.schema_version() returns int
language sql immutable set search_path = '' as $$ select 20261230 $$;
revoke all on function public.schema_version() from public;
grant execute on function public.schema_version() to anon, authenticated;

-- ---------- ที่เก็บภาพรถ (ทุกคนดูได้ เฉพาะเจ้าหน้าที่อัปโหลด) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-images', 'car-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff uploads car images" on storage.objects;
create policy "staff uploads car images" on storage.objects for insert to authenticated
  with check (bucket_id = 'car-images' and (select public.in_unit('desk')));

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
