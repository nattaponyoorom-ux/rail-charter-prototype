// =====================================================================
//  เชื่อมข้อมูลกับ GitHub
//  - ทุกคนอ่านคิวและอัตราจาก repo ได้ (ไม่ต้องล็อกอิน)
//  - เจ้าหน้าที่เขียนได้เมื่อใส่ token ของ GitHub ในหน้าหลังบ้าน
// =====================================================================
const GH_API = 'https://api.github.com';

function ghToken() { try { return sessionStorage.getItem('ghToken') || localStorage.getItem('ghToken') || ''; } catch { return ''; } }
function setGhToken(t, remember) {
  try {
    sessionStorage.removeItem('ghToken'); localStorage.removeItem('ghToken');
    if (t) (remember ? localStorage : sessionStorage).setItem('ghToken', t);
  } catch {}
}

const b64enc = s => { let b = ''; new TextEncoder().encode(s).forEach(c => b += String.fromCharCode(c)); return btoa(b); };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

function ghHeaders(auth) {
  return { Accept: 'application/vnd.github+json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}) };
}
async function ghGet(path, auth = ghToken()) {
  const url = `${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}/contents/${path}?ref=${GITHUB.branch}`;
  const r = await fetch(url, { headers: ghHeaders(auth), cache: 'no-store' });
  if (r.status === 404) return { json: null, sha: null };
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json();
  return { json: JSON.parse(b64dec(j.content)), sha: j.sha };
}
// เขียนไฟล์ (content เป็น base64 แล้ว) — ใช้ทั้งไฟล์ JSON และไฟล์ภาพ
async function ghPutRaw(path, content, sha, message, auth = ghToken()) {
  const url = `${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}/contents/${path}`;
  const body = { message, content, branch: GITHUB.branch, ...(sha ? { sha } : {}) };
  const r = await fetch(url, { method: 'PUT', headers: { ...ghHeaders(auth), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(GH_ERR[r.status] ? `${GH_ERR[r.status]} (GitHub ${r.status})` : 'GitHub ' + r.status);
}
const GH_ERR = {
  401: 'token ไม่ถูกต้องหรือหมดอายุ', 403: 'token ไม่มีสิทธิ์เขียน หรือถูกจำกัดการใช้งานชั่วคราว', 404: 'ไม่พบ repo หรือ token ไม่มีสิทธิ์เข้าถึง',
  409: 'มีการแก้ไฟล์พร้อมกัน', 422: 'ไฟล์ถูกแก้ไปก่อนแล้ว',
};
const ghPut = (path, obj, sha, message, auth) => ghPutRaw(path, b64enc(JSON.stringify(obj, null, 1) + '\n'), sha, message, auth);

// ย่อภาพให้กว้างไม่เกิน 1600px แล้วแปลงเป็น JPEG (ไฟล์เล็ก เว็บโหลดเร็ว repo ไม่บวม)
async function shrinkImage(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('เปิดไฟล์ภาพไม่ได้')); im.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
// อัปโหลดภาพรถขึ้น repo → คืนค่า path เช่น images/cars/2026-12-08-ab12cd.jpg
async function uploadCarImage(file) {
  if (!/^image\//.test(file.type)) throw new Error('ไฟล์นี้ไม่ใช่ภาพ');
  if (file.size > 15e6) throw new Error('ไฟล์ใหญ่เกิน 15 MB');
  const dataUrl = await shrinkImage(file);
  const path = `images/cars/${iso(today())}-${newRef().slice(5).toLowerCase()}.jpg`;
  await ghPutRaw(path, dataUrl.split(',')[1], null, 'เพิ่มภาพรถ ' + path);
  return { path, dataUrl };
}
async function ghCheck(auth) {
  const r = await fetch(`${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}`, { headers: ghHeaders(auth), cache: 'no-store' });
  if (!r.ok) return { ok: false, msg: r.status === 401 ? 'token ไม่ถูกต้องหรือหมดอายุ' : r.status === 404 ? 'ไม่พบ repo หรือ token ไม่มีสิทธิ์เข้าถึง repo นี้' : 'GitHub ตอบกลับ ' + r.status };
  const j = await r.json();
  return j.permissions?.push ? { ok: true, msg: 'เชื่อมต่อสำเร็จ มีสิทธิ์อัปเดตข้อมูล' } : { ok: false, msg: 'token อ่านได้แต่ไม่มีสิทธิ์เขียน (ต้องเปิด Contents: Read and write)' };
}

// อ่านไฟล์กลาง: GitHub API ก่อน (สดที่สุด) ถ้าไม่ได้ค่อยอ่านไฟล์จาก GitHub Pages
async function readShared(path) {
  if (GITHUB.owner) {
    try { const { json } = await ghGet(path); return { json, source: 'github' }; } catch {}
  }
  try {
    const r = await fetch(path + '?t=' + Date.now(), { cache: 'no-store' });
    if (r.ok) return { json: await r.json(), source: 'pages' };
  } catch {}
  return { json: null, source: 'none' };
}

// ---------- ตรวจข้อมูลที่อ่านมา (กันข้อมูลเสียหรือถูกแก้ผิดรูปแบบ) ----------
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function cleanRecord(b) {
  if (!b || typeof b !== 'object') return null;
  if (!/^DEMO-[A-Z0-9]{4,8}$/.test(b.ref) || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return null;
  if (!isInt(b.car, 0, CARS.length - 1) || !isInt(b.dest, 0, DEST.length - 1) || !isInt(b.trip, 0, 1) || !isInt(b.st, -2, FLOW.length - 1)) return null;
  if (typeof b.price !== 'number') return null;
  return {
    ref: b.ref, date: b.date, car: b.car, dest: b.dest, trip: b.trip, st: b.st, price: b.price,
    who: b.who === 'gov' ? 'gov' : 'general', people: isInt(b.people, 0, 99999) ? b.people : 0,
    made: String(b.made || '').slice(0, 40), rateVersion: String(b.rateVersion || '').slice(0, 120),
    log: Array.isArray(b.log) ? b.log.slice(0, 50).map(l => ({ t: String(l.t || '').slice(0, 40), st: isInt(l.st, -2, 9) ? l.st : 0, by: String(l.by || '').slice(0, 60) })) : [],
  };
}
// ข้อมูลที่เผยแพร่ได้ (ไม่มีชื่อ หน่วยงาน เบอร์โทร)
const publicView = q => cleanRecord(q);

// ---------- ข้อมูลรถจาก config.json ----------
const MAX_CARS = 30;
const cleanText = (v, n) => typeof v === 'string' ? v.replace(/[<>"`]/g, '').trim().slice(0, n) : null;
const okImg = s => typeof s === 'string' && s.length <= 400 && !s.includes('..') &&
  (/^https:\/\/[^\s"'<>()`]+$/.test(s) || /^[\w.\/-]+\.(jpe?g|png|webp|gif)$/i.test(s));
const okRates = a => Array.isArray(a) && a.length === 4 && a.every(n => typeof n === 'number' && n >= 0 && n < 1e8);
const blankCar = () => ({ group: '', name: '', code: '', unit: 'คัน', cap: 1, color: CAR_COLORS[CARS.length % CAR_COLORS.length], use: '',
  imgs: [], features: [], rates: { near: [0, 0, 0, 0], far: [0, 0, 0, 0] }, noDest: [], hidden: false, seats: 0, about: '', src: null });
const okSrc = s => Array.isArray(s) && s.length === 2 && cleanText(s[0], 120) && /^https:\/\/[^\s"'<>()`]+$/.test(s[1] || '') && s[1].length <= 400;
const MAX_DESTS = 40, MAX_PLACES = 40;
// เพดานของเงื่อนไข (กันพิมพ์ผิดจนระบบนับวันไม่จบ เช่น ยื่นล่วงหน้า 1,000,000 วัน)
const RULE_MAX = { leadWorkdays: 120, depositPct: 100, payDays: 60, cancelDays: 120, cancelPct: 100, cancelMin: 1e6, changeFee: 1e6, soundFee: 1e6, waitHours: 240 };

// รวมค่าจาก config เข้ากับรถเดิม (ช่องที่ไม่มีหรือผิดรูปแบบ ใช้ค่าเดิม)
function mergeCar(base, c) {
  const out = { ...base };
  for (const [k, n] of [['group', 40], ['name', 80], ['code', 200], ['unit', 30], ['use', 200]]) {
    const t = cleanText(c[k], n);
    if (t !== null && (t || k === 'code' || k === 'use')) out[k] = t;
  }
  if (isInt(c.cap, 0, 99)) out.cap = c.cap;
  if (/^#[0-9a-f]{6}$/i.test(c.color || '')) out.color = c.color;
  if (Array.isArray(c.imgs)) out.imgs = c.imgs.filter(okImg).slice(0, 12);
  if (Array.isArray(c.features)) out.features = c.features.map(f => cleanText(f, 120)).filter(Boolean).slice(0, 20);
  if (c.rates && okRates(c.rates.near) && okRates(c.rates.far)) out.rates = { near: [...c.rates.near], far: [...c.rates.far] };
  if (Array.isArray(c.noDest)) out.noDest = [...new Set(c.noDest.filter(d => isInt(d, 0, DEST.length - 1)))];
  if (typeof c.hidden === 'boolean') out.hidden = c.hidden;
  if (isInt(c.seats, 0, 9999)) out.seats = c.seats;
  if (typeof c.about === 'string') out.about = cleanText(c.about, 600);
  if (c.src === null) out.src = null; else if (okSrc(c.src)) out.src = [cleanText(c.src[0], 120), c.src[1]];
  return out;
}
// กลุ่มปลายทาง: ต้องมีสถานีอย่างน้อย 1 สถานี
function cleanDest(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.stations)) return null;
  const stations = [...new Set(d.stations.map(s => cleanText(s, 40)).filter(Boolean))].slice(0, 20);
  if (!stations.length) return null;
  return { zone: d.zone === 'far' ? 'far' : 'near', stations, hidden: d.hidden === true };
}
function cleanPlace(p) {
  if (!p || typeof p !== 'object' || !isInt(p.dest, 0, DESTS.length - 1)) return null;
  const name = cleanText(p.name, 60); if (!name) return null;
  return { icon: cleanText(p.icon, 8) || '📍', name, dest: p.dest, desc: cleanText(p.desc, 200) || '' };
}
function applyConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return;
  if (typeof cfg.rateVersion === 'string' && cfg.rateVersion) SITE.rateVersion = cleanText(cfg.rateVersion, 120);
  // ปลายทางก่อน เพราะรถและที่เที่ยวอ้างลำดับปลายทาง (แทนทีละกลุ่ม ไม่ลดจำนวนกลุ่มลง)
  if (Array.isArray(cfg.dests)) {
    cfg.dests.slice(0, MAX_DESTS).forEach((d, i) => {
      const c = cleanDest(d); if (!c) return;
      if (i < DESTS.length) DESTS[i] = c; else if (i === DESTS.length) DESTS.push(c);
    });
    refreshDest();
  }
  (Array.isArray(cfg.cars) ? cfg.cars : []).slice(0, MAX_CARS).forEach((c, i) => {
    if (!c || typeof c !== 'object') return;
    if (CARS[i]) CARS[i] = mergeCar(CARS[i], c);
    else if (i === CARS.length && cleanText(c.name, 80)) CARS.push(mergeCar(blankCar(), c));   // รถที่เพิ่มจากหลังบ้าน
  });
  if (Array.isArray(cfg.holidaysExtra)) HOLIDAYS.extra = cfg.holidaysExtra.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (Array.isArray(cfg.places)) PLACES.splice(0, PLACES.length, ...cfg.places.slice(0, MAX_PLACES).map(cleanPlace).filter(Boolean));
  if (cfg.notice && typeof cfg.notice === 'object')
    Object.assign(NOTICE, { on: cfg.notice.on === true, level: cfg.notice.level === 'warn' ? 'warn' : 'info', text: cleanText(cfg.notice.text, 300) || '' });
  if (cfg.rules && typeof cfg.rules === 'object')
    for (const k of Object.keys(RULES)) if (isInt(cfg.rules[k], 0, RULE_MAX[k] ?? 1e6)) RULES[k] = cfg.rules[k];
  if (cfg.contact && typeof cfg.contact === 'object') {
    const p = cleanText(cfg.contact.phone, 40), o = cleanText(cfg.contact.office, 200);
    if (p) SITE.phone = p; if (o) SITE.office = o;
  }
}
// สร้าง config.json จากข้อมูลปัจจุบันทั้งหมด — over ใช้แทนบางส่วน เช่น { cars: [...] }
const carConfig = c => ({ group: c.group, name: c.name, code: c.code, unit: c.unit, cap: c.cap, color: c.color, use: c.use,
  imgs: c.imgs, features: c.features, rates: c.rates, noDest: c.noDest, hidden: !!c.hidden,
  seats: c.seats || 0, about: c.about || '', src: c.src || null });
function buildConfig(over = {}) {
  const cfg = {
    updated: new Date().toISOString(), rateVersion: SITE.rateVersion,
    cars: CARS, dests: DESTS, places: PLACES, holidaysExtra: HOLIDAYS.extra,
    notice: NOTICE, rules: RULES, contact: { phone: SITE.phone, office: SITE.office }, ...over,
  };
  cfg.cars = cfg.cars.map(carConfig);
  cfg.dests = cfg.dests.map(d => ({ zone: d.zone, stations: d.stations, hidden: !!d.hidden }));
  return JSON.parse(JSON.stringify(cfg));
}
// บันทึกค่าเว็บขึ้น GitHub: ดึงค่าล่าสุดก่อน (กันทับงานคนอื่น) → make(ค่าปัจจุบัน) คืนส่วนที่จะแทน → เผยแพร่ → ใช้ค่าใหม่
async function saveConfig(make, message) {
  if (!ghToken()) throw new Error('ต้องเชื่อม GitHub ก่อน (เมนู เชื่อมต่อ GitHub)');
  for (let i = 0; i < 2; i++) {          // ถ้ามีคนแก้พร้อมกัน ดึงใหม่แล้วลองอีก 1 ครั้ง
    const info = await syncAll();
    const cfg = buildConfig(make() || {});
    try { await publishConfig(cfg, message); applyConfig(cfg); return info; }
    catch (e) { if (i || !/409|422/.test(e.message)) throw e; }
  }
}
function mergeQueue(bookings) {
  const local = load();
  (bookings || []).map(cleanRecord).filter(Boolean).forEach(rb => {
    const i = local.findIndex(q => q.ref === rb.ref);
    if (i >= 0) Object.assign(local[i], rb, { pub: true });
    else local.push({ ...rb, pub: true });
  });
  save(local);
}

let lastSync = { source: 'none', time: '' };
async function syncAll() {
  const [c, q] = await Promise.all([readShared(GITHUB.configPath), readShared(GITHUB.queuePath)]);
  applyConfig(c.json);
  if (q.json) mergeQueue(q.json.bookings);
  lastSync = { source: q.source, time: nowText() };
  return lastSync;
}

// เขียนทีละรายการ: อ่านไฟล์ล่าสุด → แทนรายการนั้น → บันทึก (ลองใหม่ 1 ครั้งถ้ามีคนแก้พร้อมกัน)
async function publishRecord(q, message) {
  for (let i = 0; i < 2; i++) {
    const { json, sha } = await ghGet(GITHUB.queuePath);
    const list = (json?.bookings || []).filter(b => b.ref !== q.ref);
    list.push(publicView(q));
    list.sort((a, b) => a.date.localeCompare(b.date));
    try { await ghPut(GITHUB.queuePath, { updated: new Date().toISOString(), bookings: list }, sha, message); q.pub = true; return; }
    catch (e) { if (i || !/409|422/.test(e.message)) throw e; }
  }
}
async function publishConfig(cfg, message) {
  const { sha } = await ghGet(GITHUB.configPath);
  await ghPut(GITHUB.configPath, cfg, sha, message);
}
