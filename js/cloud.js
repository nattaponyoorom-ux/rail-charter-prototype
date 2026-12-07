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
async function ghPut(path, obj, sha, message, auth = ghToken()) {
  const url = `${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}/contents/${path}`;
  const body = { message, content: b64enc(JSON.stringify(obj, null, 1) + '\n'), branch: GITHUB.branch, ...(sha ? { sha } : {}) };
  const r = await fetch(url, { method: 'PUT', headers: { ...ghHeaders(auth), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('GitHub ' + r.status);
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

function applyConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return;
  if (typeof cfg.rateVersion === 'string' && cfg.rateVersion) SITE.rateVersion = cfg.rateVersion.slice(0, 120);
  (cfg.cars || []).forEach((c, i) => {
    if (!CARS[i] || !c) return;
    if (isInt(c.cap, 0, 99)) CARS[i].cap = c.cap;
    const ok = a => Array.isArray(a) && a.length === 4 && a.every(n => typeof n === 'number' && n >= 0);
    if (c.rates && ok(c.rates.near) && ok(c.rates.far)) CARS[i].rates = { near: c.rates.near, far: c.rates.far };
  });
  if (Array.isArray(cfg.holidaysExtra)) HOLIDAYS.extra = cfg.holidaysExtra.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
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
