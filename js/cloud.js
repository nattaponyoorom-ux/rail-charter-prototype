// =====================================================================
//  เชื่อมข้อมูลกลาง มี 2 แบบ
//  1) Supabase (ถ้าใส่ SUPABASE.url/key ใน data.js): ฐานข้อมูล + เรียลไทม์ ผู้เช่าส่งคำขอเข้าคิวเอง เจ้าหน้าที่เข้าสู่ระบบด้วยอีเมล
//  2) GitHub (ค่าเริ่มต้น): ทุกคนอ่านคิวและอัตราจาก repo · เจ้าหน้าที่เขียนเมื่อใส่ token ในหน้าหลังบ้าน
// =====================================================================
const GH_API = 'https://api.github.com';

// ใช้ Supabase เมื่อใส่ค่าครบ และไม่ใช่ secret/service_role key (key แบบนี้ข้ามสิทธิ์ทั้งหมด ห้ามอยู่ในหน้าเว็บ)
const SB_ON = (() => {
  const { url, key } = typeof SUPABASE === 'object' ? SUPABASE : {};
  if (!url || !key) return false;
  let role = '';
  try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch {}
  if (/^sb_secret_/.test(key) || role === 'service_role') {
    console.error('SUPABASE.key เป็น secret/service_role key ห้ามใส่ในหน้าเว็บ ให้ใช้ Publishable/anon key — เว็บจะใช้ GitHub แทน');
    return false;
  }
  return /^https:\/\/[^\s"'<>]+$/.test(url);
})();
// ชื่อที่เก็บข้อมูลกลางในข้อความ เช่น `อัปเดตขึ้น${CLOUD}แล้ว` (เว้นวรรครอบคำภาษาอังกฤษ)
const CLOUD = SB_ON ? 'ฐานข้อมูล' : ' GitHub ';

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
  409: 'มีการแก้ไขไฟล์พร้อมกัน', 422: 'ไฟล์ถูกแก้ไขไปก่อนแล้ว',
};
const ghPut = (path, obj, sha, message, auth) => ghPutRaw(path, b64enc(JSON.stringify(obj, null, 1) + '\n'), sha, message, auth);

// ย่อภาพให้กว้างไม่เกิน 1600px แล้วแปลงเป็น JPEG (ไฟล์เล็ก เว็บโหลดเร็ว repo ไม่บวม)
async function shrinkImage(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('ไม่สามารถเปิดไฟล์ภาพได้')); im.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
// อัปโหลดภาพ 2 ขั้น (การ์ดอัปโหลดอยู่ที่ js/upload.js): ย่อภาพ → ส่งขึ้นที่เก็บไฟล์ คืนค่าที่ใส่ใน imgs ได้เลย
//   Supabase: ลิงก์เต็มของภาพในที่เก็บไฟล์ car-images · GitHub: path ใน repo เช่น images/cars/2026-12-08-ab12cd.jpg
async function prepImage(file) {
  if (!/^image\//.test(file.type)) throw new Error('ไม่ใช่ไฟล์ภาพ');
  if (file.size > 15e6) throw new Error('มีขนาดเกิน 15 MB');
  const dataUrl = await shrinkImage(file), blob = await (await fetch(dataUrl)).blob();
  return { dataUrl, blob, size: blob.size };
}
async function sendImage({ dataUrl, blob }, onSent = () => {}, signal) {
  const name = `${iso(today())}-${newRef().slice(5).toLowerCase()}.jpg`;
  if (SB_ON) {
    const sb = await sbInit(), key = 'cars/' + name;
    await sbSendFile(sb, 'car-images', key, blob, onSent, signal);
    return sb.storage.from('car-images').getPublicUrl(key).data.publicUrl;
  }
  const path = 'images/cars/' + name;
  await ghPutRaw(path, dataUrl.split(',')[1], null, 'เพิ่มภาพรถ ' + path);
  return path;
}
// ส่งไฟล์ด้วย XMLHttpRequest เพราะ fetch (ที่ไลบรารีใช้) ไม่บอกว่าส่งไปแล้วกี่ไบต์ · ที่อยู่และหัวเรื่องเหมือน storage.upload() ของไลบรารี สิทธิ์ตรวจที่ฐานข้อมูลเหมือนเดิม
const SEND_IDLE = 45000;   // ไม่มีความคืบหน้านานเท่านี้ = การเชื่อมต่อค้าง
async function sbSendFile(sb, bucket, key, blob, onSent, signal) {
  const token = (await sb.auth.getSession()).data?.session?.access_token; if (!token) throw new Error(needLogin());
  const body = new FormData(); body.append('cacheControl', '3600'); body.append('', blob);
  await new Promise((ok, no) => {
    const x = new XMLHttpRequest(); let t = 0;
    const end = (f, v) => { clearTimeout(t); signal?.removeEventListener('abort', cut); f(v); };
    const cut = () => { x.abort(); end(no, new Error('ยกเลิกแล้ว')); };
    const wait = () => { clearTimeout(t); t = setTimeout(() => { x.abort(); end(no, new Error('การเชื่อมต่อค้าง กรุณาลองอีกครั้ง')); }, SEND_IDLE); };
    if (signal?.aborted) return no(new Error('ยกเลิกแล้ว'));
    signal?.addEventListener('abort', cut);
    x.open('POST', `${SUPABASE.url}/storage/v1/object/${bucket}/${key}`);
    x.setRequestHeader('apikey', SUPABASE.key); x.setRequestHeader('authorization', 'Bearer ' + token); x.setRequestHeader('x-upsert', 'false');
    x.upload.onprogress = e => { wait(); onSent(Math.min(blob.size, e.loaded)); };
    x.onerror = () => end(no, new Error('เชื่อมต่อที่เก็บไฟล์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'));
    x.onload = () => { if (x.status >= 200 && x.status < 300) return end(ok); let m = ''; try { m = JSON.parse(x.responseText).message; } catch {} end(no, new Error(sbErr({ message: m || `ที่เก็บไฟล์ตอบกลับ ${x.status}` }))); };
    wait(); x.send(body);
  });
}
async function ghCheck(auth) {
  const r = await fetch(`${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}`, { headers: ghHeaders(auth), cache: 'no-store' });
  if (!r.ok) return { ok: false, msg: r.status === 401 ? 'token ไม่ถูกต้องหรือหมดอายุ' : r.status === 404 ? 'ไม่พบ repo หรือ token ไม่มีสิทธิ์เข้าถึง repo นี้' : 'GitHub ตอบกลับ ' + r.status };
  const j = await r.json();
  return j.permissions?.push ? { ok: true, msg: 'เชื่อมต่อสำเร็จ มีสิทธิ์ปรับปรุงข้อมูล' } : { ok: false, msg: 'token อ่านได้แต่ไม่มีสิทธิ์เขียน (ต้องเปิด Contents: Read and write)' };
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
const NET_COLS = ['dep', 'doc', 'appr', 'bal', 'fee', 'ask', 'step', 'stepAt'];
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function cleanRecord(b) {
  if (!b || typeof b !== 'object') return null;
  if (!/^DEMO-[A-Z0-9]{4,8}$/.test(b.ref) || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return null;
  if (!isInt(b.car, 0, CARS.length - 1) || !isInt(b.dest, 0, MAX_DESTS - 1) || !isInt(b.trip, 0, 1) || !isInt(b.st, -2, FLOW.length - 1)) return null;
  if (typeof b.price !== 'number') return null;
  // วันกลับ (เฉพาะไป-กลับ): ต้องไม่ก่อนวันไป และห่างไม่เกิน MAX_TRIP_DAYS วัน ไม่มี/ผิดรูปแบบ = กลับวันเดียวกัน
  const span = /^\d{4}-\d{2}-\d{2}$/.test(b.back || '') ? Math.round((toDate(b.back) - toDate(b.date)) / 864e5) : 0;
  const back = b.trip === 1 && span > 0 && span <= MAX_TRIP_DAYS ? b.back : undefined;
  // สถานีปลายทาง/ต้นทางที่เลือก (คำขอเก่าไม่มี = แสดงทั้งกลุ่ม / ต้นทางกรุงเทพ)
  const name = v => typeof v === 'string' ? v.replace(/[<>"`]/g, '').trim().slice(0, 60) : '';
  const stn = name(b.stn), ori = name(b.ori);
  // เวลาที่ส่งคำขอ (ISO) ใช้นับอายุคำขอที่รอตอบ · ไม่มีหรือผิดรูปแบบ = ไม่ทราบ (Postgres ให้ทศนิยม 6 หลัก ตัดเหลือ 3)
  const atRaw = typeof b.at === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(b.at) ? new Date(b.at.replace(/(\.\d{3})\d+/, '$1')) : null;
  const at = atRaw && !isNaN(atRaw) ? atRaw.toISOString() : '';
  // สถานะก่อนหน้า (ผู้ดูแลระบบแก้สถานะที่กดผิดได้ภายใน 24 ชั่วโมง) · มีช่องนี้เฉพาะข้อมูลที่อ่านครบจากฐานข้อมูล
  const u = b.undo, undo = u && isInt(u.st, -2, FLOW.length - 1) && !isNaN(new Date(u.at)) ? { st: u.st, at: new Date(u.at).toISOString() } : null;
  // เวลาที่ผู้เช่าแจ้งว่าขอรอคิวสำรอง · มีช่องนี้เฉพาะข้อมูลที่อ่านครบจากฐานข้อมูล ('' = ไม่ได้แจ้ง)
  const wait = b.wait && !isNaN(new Date(b.wait)) ? new Date(b.wait).toISOString() : '';
  // ขั้นตอนออนไลน์ (เวลาที่ชำระมัดจำ ยื่นหนังสือ อนุมัติ ชำระส่วนที่เหลือ ชำระค่าเลื่อน และเรื่องที่ผู้เช่าขอค้างไว้) · มีช่องเฉพาะข้อมูลจากฐานข้อมูลที่มีคอลัมน์นั้น
  const net = {}; for (const k of NET_COLS) if (k in b) net[k] = k === 'ask' ? (['move', 'cancel'].includes(b.ask) ? b.ask : '') : k === 'step' ? (b.step === 'done' || Object.hasOwn(UNIT_STEP, b.step) ? b.step : '') : b[k] && !isNaN(new Date(b[k])) ? new Date(b[k]).toISOString() : '';
  return {
    ...('undo' in b ? { undo } : {}), ...('wait' in b ? { wait } : {}), ...net,
    ref: b.ref, date: b.date, ...(back ? { back } : {}), car: b.car, dest: b.dest, ...(stn ? { stn } : {}), ...(ori ? { ori } : {}), trip: b.trip, st: b.st, price: b.price,
    ...(at ? { at } : {}), people: isInt(b.people, 0, 99999) ? b.people : 0,
    made: String(b.made || '').slice(0, 40), rateVersion: String(b.rateVersion || '').slice(0, 120),
    log: Array.isArray(b.log) ? b.log.slice(0, 50).map(l => ({ t: String(l.t || '').slice(0, 40), st: isInt(l.st, -2, 9) ? l.st : 0, by: String(l.by || '').slice(0, 60),
      ...(Array.isArray(l.adj) && l.adj.length === 2 && l.adj.every(n => Number.isInteger(n) && n >= 0 && n < 1e8) ? { adj: [l.adj[0], l.adj[1]] } : {}),
      ...(Array.isArray(l.move) && l.move.length === 2 && l.move.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d)) ? { move: [l.move[0], l.move[1]] } : {}), ...(isInt(l.q, 1, 999) ? { q: l.q } : {}), ...(l.undo === true ? { undo: true } : {}), ...(l.at && !isNaN(new Date(l.at)) ? { at: new Date(l.at).toISOString() } : {}) })) : [],
  };
}
// ข้อมูลที่เผยแพร่ได้ (ไม่มีชื่อ หน่วยงาน เบอร์โทร)
const publicView = q => cleanRecord(q);

// ---------- ข้อมูลรถจาก config.json ----------
const MAX_CARS = 30;
const cleanText = (v, n) => typeof v === 'string' ? v.replace(/[<>"`]/g, '').trim().slice(0, n).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, m => m.length === 2 ? m : '').trim() : null;   // ตัดกลางอีโมจิแล้วเหลือครึ่งตัว (surrogate เดี่ยว) → ทิ้ง ไม่งั้น encodeURIComponent ล้มและหน้าว่าง
const okImg = s => typeof s === 'string' && s.length <= 400 && !s.includes('..') &&
  (/^https:\/\/[^\s"'<>()`]+$/.test(s) || /^[\w.\/-]+\.(jpe?g|png|webp|gif)$/i.test(s));
const okRates = a => Array.isArray(a) && a.length === 4 && a.every(n => typeof n === 'number' && n >= 0 && n < 1e8);
const blankCar = () => ({ group: '', name: '', code: '', unit: 'คัน', cap: 1, color: CAR_COLORS[CARS.length % CAR_COLORS.length], use: '',
  imgs: [], features: [], rates: { near: [0, 0, 0, 0], far: [0, 0, 0, 0] }, noStn: [], hidden: false, seats: 0, wait: 0, about: '', src: null });
const okSrc = s => Array.isArray(s) && s.length === 2 && cleanText(s[0], 120) && /^https:\/\/[^\s"'<>()`]+$/.test(s[1] || '') && s[1].length <= 400;
const MAX_DESTS = 40, MAX_PLACES = 40, MAX_STATIONS = 1500;
// เพดานของเงื่อนไข (กันพิมพ์ผิดจนระบบนับวันไม่จบ เช่น ยื่นล่วงหน้า 1,000,000 วัน)
const RULE_MAX = { leadWorkdays: 120, depositPct: 100, payDays: 60, cancelDays: 120, cancelPct: 100, cancelMin: 1e6, changeFee: 1e6, soundFee: 1e6, waitHours: 240, replyDays: 30, offerDays: 30, keepDays: 3650 };
const RULE_MIN = { offerDays: 1 };   // ข้ออื่นเริ่มที่ 0
const SCHEMA_VER = 20261230;   // รุ่นของ supabase/schema.sql ที่หน้าเว็บรุ่นนี้ต้องการ (ฟังก์ชัน schema_version ในฐานข้อมูลต้องไม่ต่ำกว่านี้)

const cleanNames = a => [...new Set(a.map(n => cleanText(n, 60)).filter(Boolean))].slice(0, MAX_STATIONS);
// ชื่อสถานีที่ใช้อยู่ตอนนี้ (ชื่อเดิม aka → ชื่อปัจจุบัน) เช่น หาดใหญ่ → ชุมทางหาดใหญ่
const nowNames = a => [...new Set(a.map(n => stationOf(n)?.name ?? n))];
// ค่าเริ่มต้นเดิมของรถโอทอป (ก่อนใช้สมุดรหัส): ไม่ไป 5 สถานีปลายใต้ — ถ้าค่าเว็บยังเป็นรายการนี้พอดี (ยังไม่เคยแก้) ใช้ค่าเริ่มต้นใหม่ = ทุกสถานีที่ไกลเท่ากันหรือกว่า
const OLD_OTOP_NOSTN = ['ตรัง', 'หาดใหญ่', 'พัทลุง', 'ปาดังเบซาร์', 'สุไหงโก-ลก'];
const sameNames = (a, b) => a.length === b.length && a.every(n => b.includes(n));
// รวมค่าจาก config เข้ากับรถเดิม (ช่องที่ไม่มีหรือผิดรูปแบบ ใช้ค่าเดิม)
function mergeCar(base, c, dflt = base) {
  const out = { ...base };
  for (const [k, n] of [['group', 40], ['name', 80], ['code', 200], ['unit', 30], ['use', 200]]) {
    const t = cleanText(c[k], n);
    if (t !== null && (t || k === 'code' || k === 'use')) out[k] = k === 'use' ? freshText(t) : t;
  }
  if (isInt(c.cap, 0, 99)) out.cap = c.cap;
  if (/^#[0-9a-f]{6}$/i.test(c.color || '')) out.color = c.color;
  if (Array.isArray(c.imgs)) out.imgs = c.imgs.filter(okImg).slice(0, 12);
  if (!c.pic && !out.imgs?.length && dflt.imgs?.length) out.imgs = [...dflt.imgs];   // บันทึกไว้ก่อนเว็บมีรูปมาให้ (เช่น KIHA) → ใช้รูปที่มากับเว็บ · pic = บันทึกหลังจากนั้น ถ้าว่างแปลว่าตั้งใจเอาออก
  if (Array.isArray(c.features)) out.features = c.features.map(f => freshText(cleanText(f, 120))).filter(Boolean).slice(0, 20);
  // อัตราในฐานข้อมูลเป็น 0 ทั้งหมดจากรุ่นที่ยังไม่มีอัตรา แต่โค้ดมีอัตราเริ่มต้นแล้ว → ใช้ของโค้ด · บันทึกจากรุ่นนี้ (chk) = เจ้าหน้าที่ตั้งใจให้เป็น 0 ลูกค้าเห็น "สอบถาม"
  const allZero = r => r && [...r.near, ...r.far].every(n => !n);
  if (c.rates && okRates(c.rates.near) && okRates(c.rates.far) && !(!c.chk && allZero(c.rates) && !allZero(base.rates))) out.rates = { near: [...c.rates.near], far: [...c.rates.far] };
  if (Array.isArray(c.noStn)) {
    const names = nowNames(cleanNames(c.noStn));
    out.noStn = base.noStn?.length > names.length && sameNames(names, nowNames(OLD_OTOP_NOSTN)) ? base.noStn : names;
  }
  else if (Array.isArray(c.noDest)) {   // ค่าเว็บรุ่นเดิม: ลำดับกลุ่ม → กลุ่มที่รถไม่ไปคือกลุ่มไกล ๆ จึงไม่ไปสถานีที่ไกลตั้งแต่สถานีใกล้สุดของกลุ่มนั้นขึ้นไปด้วย
    const names = cleanNames(c.noDest.flatMap(i => DESTS[i]?.stations || []));
    const kms = names.map(n => stationOf(n)?.km).filter(k => k != null);
    out.noStn = nowNames(kms.length ? [...names, ...STATIONS.filter(s => s.km != null && s.km >= Math.min(...kms)).map(s => s.name)] : names);
  }
  if (typeof c.hidden === 'boolean') out.hidden = c.hidden;
  if (isInt(c.seats, 0, 9999)) out.seats = c.seats;
  if (isInt(c.wait, 0, 1e6)) out.wait = c.wait;
  if (typeof c.about === 'string') { out.about = cleanText(c.about, 600); out.about = freshText(ABOUT_WAS.get(out.about) ?? out.about); }
  if (c.src === null) out.src = null; else if (okSrc(c.src)) out.src = [cleanText(c.src[0], 120), c.src[1]];
  // ค่าเริ่มต้นรุ่นก่อนที่ตรวจแล้วไม่ถูก (was ใน data.js) และเจ้าหน้าที่ไม่ได้แก้เอง → ใช้ค่าที่ตรวจแล้ว
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const flat = v => v && v.near ? [...v.near, ...v.far] : v;
  // อัตราที่เจ้าหน้าที่แก้เองเป็นรายคัน: ห้ามเปลี่ยนหน่วยหรือที่นั่งเป็นชุด
  const own = dflt.was?.rates && ![dflt.was.rates, dflt.rates].some(x => same(flat(out.rates), flat(x)));
  for (const [k, old] of Object.entries(c.chk ? {} : dflt.was || {})) {
    if (own && (k === 'unit' || k === 'seats')) continue;
    const now = k === 'seats' ? out[k] || 0 : k === 'about' ? out[k] || '' : flat(out[k]);
    if (k === 'unit' && Array.isArray(old) ? old.includes(now) : same(now, flat(old))) out[k] = dflt[k];
    if (k === 'about' && !now && !out.src) out.src = dflt.src;
  }
  return out;
}
// สำเนากลุ่มสถานี (ใช้ตรวจคำขอในฐานข้อมูล และอ่านค่าเว็บรุ่นเดิม) · กลุ่มว่างเก็บเป็นกลุ่มซ่อนเพื่อไม่ให้ลำดับเลื่อน
function cleanDest(d) {
  const stations = Array.isArray(d?.stations) ? cleanNames(d.stations) : [];
  return { zone: d?.zone === 'far' ? 'far' : 'near', stations, hidden: !stations.length || d.hidden === true };
}
// สถานี: เลขรหัส ชื่อ หลักกิโล (กม. จากสถานีกรุงเทพ) สาย
function cleanStation(s) {
  if (!s || typeof s !== 'object') return null;
  const name = cleanText(s.name, 60);
  if (!name) return null;
  const km = typeof s.km === 'number' && s.km >= 0 && s.km <= 3000 ? Math.round(s.km * 100) / 100 : null;
  const aka = Array.isArray(s.aka) ? cleanNames(s.aka).slice(-10) : [];
  return { ...(isInt(s.code, 1, 99999) ? { code: s.code } : {}), name, km, line: isInt(s.line, 0, LINES.length - 1) ? s.line : 0, hidden: s.hidden === true,
    ...(km == null && s.far === true ? { far: true } : {}), ...(aka.length ? { aka } : {}) };
}
const uniqueStations = list => list.filter((s, i) => s && list.findIndex(x => x?.name === s.name || (s.code != null && x?.code === s.code)) === i);
const BASE_BY_CODE = new Map(BASE_STATIONS.map(s => [s.code, s]));
// ค่าเว็บเก็บเฉพาะสถานีที่ต่างจากสมุดรหัส (ซ่อน แก้ชื่อ แก้กม. ย้ายสาย) และสถานีที่เพิ่มเอง · สถานีอื่นใช้ค่าจากสมุดรหัสใน js/stations.js
const stationEdits = list => list.map(cleanStation).filter(s => {
  const b = s && BASE_BY_CODE.get(s.code);
  return s && (!b || b.name !== s.name || b.km !== s.km || b.line !== s.line || b.hidden !== s.hidden || (s.aka || []).join('|') !== (b.aka || []).join('|'));
}).filter(Boolean);
// สมุดรหัส + ค่าที่แก้ (edits) → รายชื่อสถานีทั้งหมด · hideNames = ค่าเว็บรุ่นเดิมที่ซ่อนทั้งกลุ่ม
function mergeStations(edits, hideNames = []) {
  const list = BASE_STATIONS.map(s => ({ ...s, ...(s.aka ? { aka: [...s.aka] } : {}) }));
  const at = new Map(list.map((s, i) => [s.code, i]));
  const custom = [];
  edits.forEach(e => {
    if (e.code == null) {   // ค่าเว็บรุ่นก่อนสมุดรหัสเก็บสถานีทั้งรายการ (ไม่มีเลขรหัส): ที่ตรงกับสมุดรหัสใช้ชื่อ ระยะทาง สายจากสมุดรหัส รับแค่สถานะซ่อน · ที่ไม่ตรง = สถานีที่เพิ่มเอง
      const j = list.findIndex(s => s.name === e.name || s.aka?.includes(e.name));
      if (j >= 0) { if (e.hidden) list[j] = { ...list[j], hidden: true }; } else custom.push({ ...e, ord: 100000 + custom.length });
      return;
    }
    const i = at.get(e.code);
    if (i == null) { custom.push({ ...e, ord: 100000 + custom.length }); return; }
    const b = list[i];
    list[i] = { ...b, name: e.name, km: e.km ?? b.km, line: e.line, hidden: e.hidden, ...(e.aka || b.aka ? { aka: e.aka || b.aka } : {}),
      ...(e.line !== b.line ? { ord: 50000 + b.ord } : {}) };
  });
  const hide = new Set(hideNames);
  return uniqueStations(list.concat(custom)).map(s => hide.has(s.name) || s.aka?.some(n => hide.has(n)) ? { ...s, hidden: true } : s).sort(byLine);
}
// สำเนากลุ่มจากรายชื่อสถานี: สายละ 2 กลุ่ม (ตามช่วงอัตรา) ฐานข้อมูลใช้ตรวจว่าสถานีที่ส่งมามีจริง
const groupsOf = stations => LINES.flatMap((_, line) => ['near', 'far'].map(zone => {
  const names = stations.filter(s => !s.hidden && s.line === line && bandOf(s) === zone).map(s => s.name);
  return { zone, stations: names, hidden: !names.length };
}));
DESTS.splice(0, DESTS.length, ...groupsOf(STATIONS));
// กลุ่มสถานีที่ฐานข้อมูลถืออยู่ (null = ยังไม่มีค่าเว็บในฐานข้อมูล) · ตรงกับรายชื่อสถานีของเว็บหรือยัง (ไม่ตรง = ต้องอัปเดตขึ้นฐานข้อมูล ไม่งั้นคำขอที่ใช้สถานีใหม่จะถูกปฏิเสธ)
let cfgDests = null;
const destsKey = g => JSON.stringify(g.map(x => [x.zone, !!x.hidden, [...x.stations].sort()]));
const stationsStale = () => SB_ON && Array.isArray(cfgDests) && destsKey(cfgDests) !== destsKey(groupsOf(STATIONS));
// ลิงก์ที่รับได้: https เท่านั้น (กัน javascript: / data:) · รูปรับเพิ่มไฟล์ที่มากับเว็บ (photos/...)
const httpsUrl = v => { const s = typeof v === 'string' ? v.trim() : ''; try { const u = s && s.length <= 2000 && new URL(s); return u && u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 2000 ? u.href : ''; } catch { return ''; } };   // ยาวเกิน 2000 = ไม่รับ (นับทั้งก่อนและหลังเข้ารหัสอักษรไทย ไม่ตัดจนลิงก์เพี้ยน และอ่านซ้ำได้ผลเดิม) · ลิงก์ที่ฝังชื่อผู้ใช้/รหัสผ่าน (user:pass@) ไม่รับ
const cleanImg = v => { const s = typeof v === 'string' ? v.trim() : ''; return /^photos\/[\w\-./]{1,200}$/.test(s) && !s.includes('..') ? s : httpsUrl(v); };
function cleanPlace(p) {
  if (!p || typeof p !== 'object') return null;
  const name = cleanText(p.name, 60); if (!name) return null;
  // ค่าเว็บรุ่นเดิมอ้างลำดับกลุ่ม (dest) — ใช้สถานีชื่อเดียวกับที่เที่ยว หรือสถานีแรกของกลุ่ม
  const group = DESTS[p.dest]?.stations || [];
  const stn = cleanText(p.stn, 60) || (group.includes(name) ? name : group[0]);
  const img = cleanImg(p.img), by = cleanText(p.by, 80) || '', link = httpsUrl(p.link);   // รูป เครดิตรูป ลิงก์ (ไม่บังคับ · เครดิตเก็บเมื่อมีรูป · หลังบ้านไม่ให้บันทึกรูปที่ไม่มีเครดิต)
  return stn ? { icon: cleanText(p.icon, 8) || '📍', name, stn: stationOf(stn)?.name || stn, desc: freshText(cleanText(p.desc, 200)) || '',
    ...(img && { img }), ...(img && by && { by }), ...(link && { link }) } : null;
}
// วันปิดรถ: กลุ่มรถต้องมีอยู่ ช่วงวันถูกต้อง (ไม่เกิน 1 ปี) · n = จำนวนที่ปิด (0 = ทั้งกลุ่ม)
const MAX_CLOSURES = 200;
const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(toDate(s));
function cleanClosure(c) {
  if (!c || typeof c !== 'object' || !isInt(c.car, 0, CARS.length - 1) || !isDay(c.from) || !isDay(c.to) || c.to < c.from) return null;
  if ((toDate(c.to) - toDate(c.from)) / 864e5 > 366) return null;
  return { id: /^[a-z0-9]{4,12}$/.test(c.id) ? c.id : `c${c.car}${c.from}${c.to}`.replace(/-/g, ''), car: c.car, from: c.from, to: c.to,
    n: isInt(c.n, 0, 99) ? c.n : 0, note: cleanText(c.note, 120) || '' };
}
const cleanHero = h => { const t1 = cleanText(h?.t1, 60), lead = cleanText(h?.lead, 240); return t1 ? { t1, t2: cleanText(h.t2, 60) || '', lead: lead || '' } : null; };
// ข้อความหน้าแรก: ว่างหรือเท่าค่าเริ่มต้น = ไม่เก็บ
const cleanHome = h => Object.fromEntries(HOME_FIELDS.map(([k, , n, d]) => [k, cleanText(h?.[k], n), d]).filter(([, t, d]) => t && t !== d).map(([k, t]) => [k, t]));
const MAX_FAQ = 10;
const cleanFaq = list => (Array.isArray(list) ? list : []).slice(0, MAX_FAQ).map(x => Array.isArray(x) ? [cleanText(x[0], 160), cleanText(x[1], 1000)] : []).filter(([q, a]) => q && a);
// แบบประเมินโครงงาน: [[ชื่อด้านหรือคำถาม, [ข้อ/ตัวเลือก…]]…] · รูปแบบผิด = ใช้ค่าเดิมในไฟล์
const cleanParts = (l, max, n) => (Array.isArray(l) ? l : []).slice(0, max).map(x => Array.isArray(x) && Array.isArray(x[1]) ? [cleanText(x[0], 120), x[1].slice(0, n).map(t => cleanText(t, 240)).filter(Boolean)] : []).filter(([t, i]) => t && i?.length);
function cleanSurvey(s) {
  const parts = cleanParts(s?.parts, 12, 12); if (!parts.length) return null;
  return { open: s.open === true, ver: isInt(s.ver, 1, 9999) ? s.ver : 1, verx: isInt(s.verx, 1, 9999) ? s.verx : 1, target: isInt(s.target, 1, 5000) ? s.target : 100, minAge: isInt(s.minAge, 0, 99) ? s.minAge : 18,
    intro: cleanText(s.intro, 1200) || '', groups: (Array.isArray(s.groups) ? s.groups : []).slice(0, 5).map(t => cleanText(t, 60)).filter(Boolean),
    facts: cleanParts(s.facts, 8, 12), parts, expert: cleanParts(s.expert, 12, 12) };
}
function applyConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return;
  if (typeof cfg.rateVersion === 'string' && cfg.rateVersion) SITE.rateVersion = cleanText(cfg.rateVersion, 120);
  // สถานีก่อน เพราะรถและที่เที่ยวอ้างถึง (ค่าเว็บรุ่นเดิมมีแต่กลุ่ม dests)
  //   ค่าเว็บรุ่นเดิมมีแต่กลุ่ม dests (ไม่มี stations): ใช้สมุดรหัสทั้งหมด ซ่อนเฉพาะสถานีในกลุ่มที่เคยซ่อนไว้
  const groups = Array.isArray(cfg.dests) && cfg.dests.length ? cfg.dests.slice(0, MAX_DESTS).map(cleanDest) : null;
  if (groups) DESTS.splice(0, DESTS.length, ...groups);
  cfgDests = groups;
  const edits = Array.isArray(cfg.stations) ? cfg.stations.slice(0, MAX_STATIONS).map(cleanStation).filter(Boolean) : [];
  const hidden = Array.isArray(cfg.stations) || !groups ? [] : groups.filter(g => g.hidden).flatMap(g => g.stations);
  STATIONS.splice(0, STATIONS.length, ...mergeStations(edits, hidden));
  (Array.isArray(cfg.cars) ? cfg.cars : []).slice(0, MAX_CARS).forEach((c, i) => {
    if (!c || typeof c !== 'object') return;
    if (CARS[i]) CARS[i] = mergeCar(CARS[i], c, CAR_BASE[i]);
    else if (i === CARS.length && cleanText(c.name, 80)) CARS.push(mergeCar(blankCar(), c));   // รถที่เพิ่มจากหลังบ้าน
  });
  if (Array.isArray(cfg.cars) && cfg.cars.length < CARS.length) CARS.length = Math.max(CAR_BASE.length, cfg.cars.length);   // รถที่ลบจากเครื่องอื่นแล้ว
  if (isInt(cfg.heroSec, 0, 60)) SITE.heroSec = cfg.heroSec;
  if (Array.isArray(cfg.heroes)) SITE.heroes = cfg.heroes.filter(okImg).slice(0, 8);
  const hero = cleanHero(cfg.hero), faq = cleanFaq(cfg.faq);
  if (hero) Object.assign(HERO, { ...hero, t2: freshText(hero.t2) });
  if (cfg.home && typeof cfg.home === 'object') { const h = cleanHome(cfg.home); HOME_FIELDS.forEach(([k]) => { HOME[k] = h[k]; }); }
  if (faq.length) FAQ.splice(0, FAQ.length, ...faq.map(([q, a]) => [freshText(q), FAQ_WAS.get(a) || freshText(a)]));
  const sv = cleanSurvey(cfg.survey); if (sv) Object.assign(SURVEY, sv);
  if (Array.isArray(cfg.holidaysExtra)) HOLIDAYS.extra = cfg.holidaysExtra.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (Array.isArray(cfg.closures)) CLOSURES.splice(0, CLOSURES.length, ...cfg.closures.slice(0, MAX_CLOSURES).map(cleanClosure).filter(Boolean));
  if (Array.isArray(cfg.places)) PLACES.splice(0, PLACES.length, ...cfg.places.slice(0, MAX_PLACES).map(cleanPlace).filter(Boolean));
  if (cfg.notice && typeof cfg.notice === 'object')
    Object.assign(NOTICE, { on: cfg.notice.on === true, level: cfg.notice.level === 'warn' ? 'warn' : 'info', text: cleanText(cfg.notice.text, 300) || '' });
  for (const k in ONLINE) ONLINE[k] = cfg.online?.[k] === true;
  for (const k in UNIT_NAME) { const v = cleanText(cfg.units?.[k], 40); if (v && v !== UNIT_NAME[k]) UNITS[k] = v; else delete UNITS[k]; }
  if (cfg.rules && typeof cfg.rules === 'object')
    for (const k of Object.keys(RULES)) if (isInt(cfg.rules[k], RULE_MIN[k] ?? 0, RULE_MAX[k] ?? 1e6)) RULES[k] = cfg.rules[k];
  if (cfg.contact && typeof cfg.contact === 'object') {
    const p = cleanText(cfg.contact.phone, 40), o = cleanText(cfg.contact.office, 200);
    if (p) SITE.phone = p; if (o) SITE.office = o;
  }
  const site = cfg.site && typeof cfg.site === 'object' ? cfg.site : {};
  SITE.brand = cleanText(site.brand, 40) || SITE.brand0; SITE.demo = site.demo !== false; SITE.foot = site.foot === 'box' ? 'box' : 'full';
  siteName();
}
// จำค่าเว็บล่าสุดไว้ในเครื่อง: เปิดหน้าครั้งต่อไปแสดงได้ทันทีโดยไม่ต้องรอฐานข้อมูล แล้วค่อยปรับเมื่อมีรุ่นใหม่ (เป็นข้อมูลสาธารณะ ไม่มีชื่อหรือเบอร์)
const CFG_KEY = 'charterCfg.v1';
function cacheConfig(cfg, ver) { try { localStorage.setItem(CFG_KEY, JSON.stringify({ ver, cfg })); } catch {} }
function applyCached() {
  if (!SB_ON) return;
  try { const c = JSON.parse(localStorage.getItem(CFG_KEY)); if (c && isInt(c.ver, 1, 1e9) && c.cfg) { applyConfig(c.cfg); cfgVersion = c.ver; } } catch {}
}
// สร้าง config.json จากข้อมูลปัจจุบันทั้งหมด — over ใช้แทนบางส่วน เช่น { cars: [...] }
const carConfig = (c, groups) => ({ group: c.group, name: c.name, code: c.code, unit: c.unit, cap: c.cap, color: c.color, use: c.use,
  imgs: c.imgs, features: c.features, rates: c.rates, noStn: c.noStn || [], hidden: !!c.hidden,
  noDest: groups.flatMap((g, i) => g.stations.length && g.stations.every(n => c.noStn?.includes(n)) ? [i] : []),   // สำหรับหน้าเว็บรุ่นเดิม
  seats: c.seats || 0, wait: c.wait || 0, about: c.about || '', src: c.src || null, chk: 1, pic: 1 });   // chk = บันทึกหลังตรวจข้อมูลรถแล้ว ค่าที่เจ้าหน้าที่ตั้งใช้ตามนั้น (ดู was ใน mergeCar)
function buildConfig(over = {}) {
  const cfg = {
    updated: new Date().toISOString(), rateVersion: SITE.rateVersion,
    cars: CARS, stations: STATIONS, places: PLACES, holidaysExtra: HOLIDAYS.extra, closures: CLOSURES,
    notice: NOTICE, rules: RULES, contact: { phone: SITE.phone, office: SITE.office }, site: { brand: SITE.brand, demo: SITE.demo, foot: SITE.foot }, heroes: SITE.heroes || [], heroSec: SITE.heroSec, hero: HERO, home: HOME, faq: FAQ, survey: SURVEY, online: ONLINE, units: UNITS, ...over,
  };
  const full = cfg.stations.map(cleanStation).filter(Boolean);   // รายชื่อสถานีทั้งหมดตอนนี้
  cfg.dests = groupsOf(full);
  cfg.stations = stationEdits(full);                               // เก็บเฉพาะที่ต่างจากสมุดรหัส
  cfg.cars = cfg.cars.map(c => carConfig(c, cfg.dests));
  cfg.places = cfg.places.map(p => ({ ...p, dest: Math.max(0, cfg.dests.findIndex(g => g.stations.includes(p.stn))) }));
  return JSON.parse(JSON.stringify(cfg));
}
// บันทึกค่าเว็บขึ้น GitHub: ดึงค่าล่าสุดก่อน (กันทับงานคนอื่น) → make(ค่าปัจจุบัน) คืนส่วนที่จะแทน → เผยแพร่ → ใช้ค่าใหม่
async function saveConfig(make, message) {
  if (!canWrite()) throw new Error(needLogin());
  for (let i = 0; i < 2; i++) {          // ถ้ามีคนแก้พร้อมกัน ดึงใหม่แล้วลองอีก 1 ครั้ง
    const info = await syncAll();
    const cfg = buildConfig(make() || {});
    try { await publishConfig(cfg, message); applyConfig(cfg); return info; }
    catch (e) { if (i || !/409|422/.test(e.message)) throw e; }
  }
}
// mark = ป้ายที่ติดให้รายการจากที่เก็บกลาง (Supabase ติด sb: true ไว้รู้ว่ารายการไหนมาจากฐานข้อมูล)
//   part = อ่านมาไม่ครบช่อง: ช่องที่ไม่ได้อ่าน (ประวัติ เวลาที่ส่ง รุ่นอัตรา) คงของเดิมในเครื่องไว้
function mergeQueue(bookings, mark = { pub: true }, part = false) {
  const local = load();
  (bookings || []).map(cleanRecord).filter(Boolean).forEach(rb => {
    if (part) { delete rb.log; delete rb.made; delete rb.rateVersion; }
    const i = local.findIndex(q => q.ref === rb.ref);
    if (i >= 0) Object.assign(local[i], rb, mark);
    else local.push({ ...rb, ...mark });
  });
  save(local);
}

let lastSync = { source: 'none', time: '' };
// หน้าไหนอ่านอะไร: config = ค่าเว็บอย่างเดียว (หน้าข้อมูล) · queue = ค่าเว็บ + คิวตั้งแต่วันนี้ + คำขอของเครื่องนี้ (ตรวจคิว ติดตาม) · all = ทั้งหมด (หลังบ้าน)
let sbScope = 'all';
const sbWant = new Set();   // เลขอ้างอิงที่ผู้ใช้ค้นในหน้านี้ (อ่านเพิ่มแม้เลยวันเดินทางแล้ว)
const netCut = (q, signal) => signal && q.abortSignal ? q.abortSignal(signal) : q;   // หมดเวลาแล้วยกเลิกคำขอจริง ไม่ปล่อยให้คำตอบที่มาช้าเขียนทับข้อมูลใหม่กว่า
async function syncAll() {
  if (SB_ON) {
    const ac = new AbortController(), cut = setTimeout(() => ac.abort(), 12000);
    try { await withTimeout(sbSync(ac.signal), 12000); lastSync = { source: sbLiveOn ? 'live' : 'sb', time: nowText() }; }
    catch (e) { lastSync = { source: 'sberr', time: nowText(), err: sbErr(e) }; }
    finally { clearTimeout(cut); }
    return lastSync;
  }
  const [c, q] = await Promise.all([readShared(GITHUB.configPath), readShared(GITHUB.queuePath)]);
  applyConfig(c.json);
  if (q.json) mergeQueue(q.json.bookings);
  lastSync = { source: q.source, time: nowText() };
  return lastSync;
}

// เขียนทีละรายการ: อ่านไฟล์ล่าสุด → แทนรายการนั้น → บันทึก (ลองใหม่ 1 ครั้งถ้ามีคนแก้พร้อมกัน)
async function publishRecord(q, message) {
  if (SB_ON) return sbPublish(q, message);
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
  if (SB_ON) {
    const sb = await sbInit();
    sbSaving = true;
    try { cfgVersion = sbData(await sb.rpc('save_config', { p_data: cfg, p_version: cfgVersion, p_message: message })); }
    finally { setTimeout(() => sbSaving = false, 3000); }   // ข่าวเรียลไทม์ของการบันทึกนี้อาจมาช้ากว่าคำตอบเล็กน้อย
    return;
  }
  const { sha } = await ghGet(GITHUB.configPath);
  await ghPut(GITHUB.configPath, cfg, sha, message);
}

// สิทธิ์แก้ข้อมูลกลาง: Supabase = เข้าสู่ระบบเป็นเจ้าหน้าที่ · GitHub = มี token
const canWrite = () => SB_ON ? sbStaff : !!ghToken();
const needLogin = () => SB_ON ? 'ต้องเข้าสู่ระบบเจ้าหน้าที่ก่อน (เมนู เจ้าหน้าที่และระบบ)' : 'ต้องเชื่อมต่อ GitHub ก่อน (เมนู เชื่อมต่อ GitHub)';
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('ฐานข้อมูลไม่ตอบสนอง')), ms))]);

// =====================================================================
//  Supabase
// =====================================================================
let sbReady = null, sbClient = null, sbUser = null, sbProfile = null, sbStaff = false, sbLiveOn = false, sbSaving = false, cfgVersion = 0;
const SB_MARK = { pub: true, sb: true };

// โหลดไลบรารีเมื่อใช้ครั้งแรก (หน้าเว็บที่ใช้ GitHub ไม่ต้องโหลด)
function sbInit() {
  return sbReady ||= (async () => {
    if (!window.supabase?.createClient) await new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = SUPABASE.sdk; if (SUPABASE.sri) { s.integrity = SUPABASE.sri; s.crossOrigin = 'anonymous'; } s.onload = ok; s.onerror = () => no(new Error('โหลดไลบรารี Supabase ไม่ได้'));
      document.head.append(s);
    });
    // จำการเข้าสู่ระบบไว้เฉพาะแท็บนี้ (sessionStorage): ปิดแท็บแล้วต้องใส่รหัสใหม่
    let storage; try { storage = window.sessionStorage; } catch {}
    return sbClient = window.supabase.createClient(SUPABASE.url, SUPABASE.key, storage ? { auth: { storage } } : undefined);
  })().catch(e => { sbReady = null; throw e; });
}

// แปลงข้อความผิดพลาดจากฐานข้อมูลเป็นภาษาคน
const SB_ERR = [
  [/LOCKED/, 'กรอกรหัสผ่านไม่ถูกต้องหลายครั้ง ระบบระงับการลบชั่วคราว กรุณารอประมาณ 10 นาทีแล้วลองอีกครั้ง'],
  [/invalid totp|invalid.*code|mfa_verification/i, 'รหัส 6 หลักไม่ถูกต้องหรือหมดอายุ กรุณาใช้รหัสล่าสุดในแอปพลิเคชัน และตรวจสอบว่าเวลาในโทรศัพท์ตั้งเป็นแบบอัตโนมัติ'],
  [/MFA_SELF/, 'กรุณายกเลิกการยืนยันตัวตนของบัญชีตนเองที่เมนู บัญชีของท่าน โดยใช้รหัส 6 หลัก'],
  [/aal2|insufficient_aal/i, 'ต้องยืนยันตัวตนขั้นที่สองก่อน กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่'],
  [/mfa.*(disabled|not enabled)/i, 'โปรเจกต์ Supabase ปิดการยืนยันตัวตนสองขั้นไว้ (Authentication → Multi-Factor)'],
  [/NO_CONSENT/, 'ผู้เช่าไม่ได้ยินยอมให้แสดงความคิดเห็นนี้'],
  [/NOT_ADMIN/, 'เฉพาะผู้ดูแลระบบเท่านั้นที่ทำรายการนี้ได้'],
  [/LAST_ADMIN/, 'ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน กรุณากำหนดเจ้าหน้าที่ท่านอื่นเป็นผู้ดูแลระบบก่อน'],
  [/BAD_ROLE/, 'ระดับเจ้าหน้าที่ไม่ถูกต้อง'],
  [/NOT_STAFF|row-level security|permission denied/i, 'บัญชีนี้ไม่มีสิทธิ์เจ้าหน้าที่'],
  [/BAD_LOGIN/, 'รหัสพนักงาน/ชื่อผู้ใช้ไม่ถูกต้อง (ยาว 3–30 ตัว ใช้ตัวอักษรไทย/อังกฤษ ตัวเลข . _ - ห้ามเว้นวรรค)'],
  [/BAD_NAME/, 'ชื่อ-นามสกุลยาวเกินไป (ไม่เกิน 60 ตัวอักษร)'],
  [/BAD_PASSWORD/, 'รหัสผ่านต้องยาวอย่างน้อย 15 ตัวอักษร (อักษรไทยไม่เกิน 24 ตัว อักษรอังกฤษไม่เกิน 72 ตัว)'],
  [/USE_FUNCTION/, 'ฐานข้อมูลไม่อนุญาตให้แก้ไขส่วนนี้โดยตรง กรุณาโหลดข้อมูลล่าสุดแล้วเปลี่ยนสถานะจากปุ่มในคำขอ'],
  [/TOO_LATE/, 'ไม่สามารถแก้ไขสถานะย้อนหลังได้ (เกิน 24 ชั่วโมง แก้ไขไปแล้ว 1 ครั้ง หรือผู้เช่าประเมินแล้ว)'],
  [/BAD_REASON/, 'กรุณาระบุเหตุผลอย่างน้อย 3 ตัวอักษร'],
  [/NEED_PHONE/, 'กรุณากรอกหมายเลขโทรศัพท์ 4 หลักท้ายที่ใช้ส่งคำขอ'],
  [/SURVEY_OFF/, 'ขณะนี้ยังไม่เปิดรับแบบประเมิน'],
  [/SURVEY_OLD/, 'ข้อคำถามเพิ่งถูกแก้ไข กรุณาโหลดหน้านี้ใหม่'],
  [/SURVEY_DUP/, 'มีชุดนี้ในระบบแล้ว (เลขชุดหรือผู้เชี่ยวชาญและรอบซ้ำกัน)'],
  [/SURVEY_ROUND1/, 'ยังไม่มีผลรอบที่ 1 ของผู้เชี่ยวชาญท่านนี้'],
  [/SURVEY_SOON/, 'รอบที่ 2 ต้องห่างจากรอบที่ 1 ไม่น้อยกว่า 14 วัน'],
  [/BAD_SURVEY/, 'คำตอบไม่ครบหรือรูปแบบไม่ถูกต้อง'],
  [/BAD_REFUND/, 'ยอดคืนเกินกว่ายอดที่บันทึกรับไว้ในสมุดรับเงิน'],
  [/BAD_VOID/, 'รายการรับเงินนี้มีการคืนเงินให้ผู้เช่าแล้ว กรุณายกเลิกรายการคืนเงินก่อน'],
  [/DUP_PAYMENT/, 'รายการนี้ได้บันทึกไว้แล้วเมื่อสักครู่'],
  [/BAD_PAYMENT/, 'จำนวนเงินหรือวันที่ไม่ถูกต้อง (วันที่ต้องไม่เกินวันนี้)'],
  [/MOVED_ONCE/, 'คำขอนี้เลื่อนวันเดินทางไปแล้ว 1 ครั้งตามระเบียบ'],
  [/BAD_CONFIG closures/, 'วันปิดรถบางรายการมีรูปแบบไม่ถูกต้อง'],
  [/DUP_LOGIN|DUP_STAFF|staff_login_key/, 'รหัสพนักงานหรือชื่อผู้ใช้นี้มีผู้ใช้งานแล้ว'],
  [/DEL_SELF/, 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้'],
  [/DUP_REF/, 'เลขอ้างอิงซ้ำ กรุณาตรวจคิวอีกครั้ง'],
  [/BAD_DATE/, 'วันเดินทางไม่ถูกต้อง'],
  [/BAD_BACK/, 'วันเดินทางกลับไม่ถูกต้อง'],
  [/BAD_EMAIL/, 'กรุณากรอกอีเมลให้ถูกต้อง 1 ที่อยู่ เช่น name@example.com'],
  [/NOT_UNIT/, 'งานนี้เป็นของฝ่ายอื่น บัญชีของท่านไม่มีสิทธิ์ดำเนินการ'],
  [/UNIT_OFF/, 'ขณะนี้ปิดการแยกงานตามฝ่าย กรุณาโหลดหน้านี้ใหม่'],
  [/UNIT_MOVED/, 'เรื่องนี้ถูกดำเนินการไปแล้วหรือย้ายไปขั้นอื่นแล้ว กรุณาตรวจสอบข้อมูลล่าสุด'],
  [/UNIT_STEP/, 'ขั้นนี้ต้องบันทึกที่เมนู "งานของฝ่าย"'],
  [/UNIT_PRICE/, 'ผู้อำนวยการกำลังพิจารณาหรือเห็นชอบราคานี้แล้ว หากต้องแก้ราคา ให้จัดทำใบเสนอราคาฉบับใหม่'],
  [/UNIT_PAID/, 'ผู้เช่าชำระเงินตามราคานี้แล้ว จึงเรียกคืนไม่ได้'],
  [/SAME_PERSON/, 'ผู้จัดทำใบเสนอราคาพิจารณาใบเสนอราคาของตนเองไม่ได้ ต้องให้บัญชีอื่นดำเนินการ'],
  [/QUOTE_OLD/, 'ใบเสนอราคาพ้นวันยืนราคาแล้ว กรุณาส่งกลับให้จัดทำใหม่'],
  [/QUOTE_PRICE/, 'ค่าเช่าของคำขอเปลี่ยนหลังจัดทำใบเสนอราคา กรุณาส่งเรื่องกลับให้จัดทำใบเสนอราคาใหม่'],
  [/BAD_QUOTE/, 'รายการในใบเสนอราคาไม่ถูกต้อง กรุณาตรวจสอบชื่อรายการ จำนวนเงิน และจำนวนวันยืนราคา'],
  [/STILL_DUE/, 'ยังมียอดค้างชำระ จึงบันทึกว่าชำระครบไม่ได้'],
  [/BAD_NOTICE/, 'กรุณากรอกเลขที่ประกาศเดินรถ'],
  [/UNIT_LATE/, 'บันทึกไว้เกิน 24 ชั่วโมงแล้ว จึงเรียกคืนไม่ได้'],
  [/ONLINE_OFF/, 'ขณะนี้ปิดให้บริการขั้นตอนนี้ทางออนไลน์ กรุณาโหลดหน้านี้ใหม่'],
  [/AMOUNT_CHANGED/, 'ยอดที่ต้องชำระเปลี่ยนไปแล้ว กรุณาตรวจสอบยอดล่าสุดแล้วดำเนินการอีกครั้ง'],
  [/NOTHING_DUE/, 'ไม่มียอดที่ต้องชำระในขณะนี้ รายการอาจบันทึกไปแล้ว'],
  [/NOT_APPROVED/, 'ชำระส่วนที่เหลือได้หลังเจ้าหน้าที่บันทึกการอนุมัติแล้ว'],
  [/BAD_DOC/, 'กรุณากรอกชื่อผู้ลงนามและวัตถุประสงค์ และทำเครื่องหมายยืนยัน'],
  [/DUP_ASK/, 'มีเรื่องที่รอเจ้าหน้าที่ตอบอยู่แล้ว กรุณารอผลหรือถอนเรื่องเดิมก่อน'],
  [/BAD_MAIL_URL/, 'ที่อยู่สคริปต์ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://script.google.com/macros/s/ และลงท้ายด้วย /exec'],
  [/BAD_TEL/, 'กรุณากรอกหมายเลขโทรศัพท์ที่ใช้ติดต่อได้จริง'],
  [/NEED_CALL/, 'ต้องโทรศัพท์ยืนยันกับผู้เช่าก่อนยืนยันคิว กรุณาโหลดหน้านี้ใหม่แล้วทำเครื่องหมายในกล่องยืนยัน'],
  [/OUT_OF_ORDER/, 'มีคำขอที่อยู่ลำดับก่อนและต้องการรถเดียวกัน กรุณาระบุเหตุผลที่ยืนยันคำขอนี้ก่อน'],
  [/BAD_CONTACT/, 'ชื่อหรือหมายเลขโทรศัพท์ไม่ถูกต้อง'],
  [/BAD_INPUT/, 'ข้อมูลคำขอไม่ถูกต้อง (รถหรือปลายทางอาจถูกปิดแล้ว)'],
  [/BAD_CONFIG/, 'ข้อมูลเว็บไซต์ไม่ถูกต้อง'],
  [/BUSY/, 'มีคำขอเข้ามาเป็นจำนวนมาก กรุณาลองอีกครั้งในภายหลัง'],
  [/BAD_STEP/, 'สถานะถูกเปลี่ยนไปก่อนแล้ว กรุณาโหลดข้อมูลล่าสุด'],
  [/DUP_RATING/, 'คำขอนี้ได้รับการประเมินความพึงพอใจแล้ว ขอขอบคุณ'],
  [/NOT_DONE/, 'สามารถประเมินได้หลังเดินทางเสร็จสิ้น'],
  [/BAD_RATING/, 'คะแนนไม่ถูกต้อง กรุณาให้คะแนน 1–5 ทุกข้อ'],
  [/NOT_FOUND/, 'ไม่พบคำขอนี้ในฐานข้อมูล'],
  [/AbortError|aborted/i, 'ฐานข้อมูลไม่ตอบสนอง'],
  [/CONFLICT 409/, 'มีการแก้ไขข้อมูลพร้อมกัน (409)'],
  [/Invalid login credentials/i, 'รหัสพนักงาน/ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง'],
  [/Email not confirmed/i, 'บัญชีนี้ยังไม่ได้ยืนยัน กรุณาให้ผู้ดูแลระบบเพิ่มบัญชีใหม่'],
  [/does not exist|Could not find the (table|function)|schema cache/i, 'ยังไม่ได้สร้างตารางในฐานข้อมูล (กรุณารัน supabase/schema.sql)'],
  [/Invalid API key|No API key/i, 'SUPABASE.key ไม่ถูกต้อง'],
  [/Failed to fetch|NetworkError|Load failed/i, 'ติดต่อฐานข้อมูลไม่ได้ (กรุณาตรวจสอบอินเทอร์เน็ต)'],
];
function sbErr(e) {
  const m = String(e?.message || e || '');
  const full = m.match(/FULL:(\d{4}-\d{2}-\d{2})/);
  if (full) return `คิววันที่ ${thDate(full[1])} เต็มแล้ว`;
  const closed = m.match(/CLOSED:(\d{4}-\d{2}-\d{2})/);
  if (closed) return `วันที่ ${thDate(closed[1])} ปิดรถกลุ่มนี้ (ซ่อมบำรุง) ไม่รับคำขอ`;
  return (SB_ERR.find(([re]) => re.test(m)) || [, m])[1];
}
const sbData = r => { if (r.error) throw new Error(sbErr(r.error)); return r.data; };

// แถวในตาราง bookings ↔ รายการในเว็บ
const fromRow = r => r && cleanRecord({ ref: r.ref, car: r.car, dest: r.dest, stn: r.stn, ori: r.ori, trip: r.trip, date: r.date, back: r.back || undefined,
  people: r.people, price: r.price, st: r.st, made: r.made, at: r.created_at, rateVersion: r.rate_version, log: r.log, ...(r.log ? { undo: r.st_prev != null && r.st_at ? { st: r.st_prev, at: evAt(r.st_at) } : null } : {}), ...('wait_at' in r ? { wait: r.wait_at ? evAt(r.wait_at) : '' } : {}),
  ...Object.fromEntries([['dep', 'dep_at'], ['doc', 'doc_at'], ['appr', 'appr_at'], ['bal', 'bal_at'], ['fee', 'fee_at'], ['ask', 'ask'], ['step', 'step'], ['stepAt', 'step_at']].filter(([, c]) => c in r).map(([k, c]) => [k, r[c] || ''])) });
const toRow = q => ({ ref: q.ref, car: q.car, dest: q.dest, stn: q.stn || '', ori: q.ori || '', trip: q.trip, date: q.date, back: q.back || null, people: q.people || 0,
  price: Math.round(q.price), st: q.st, made: q.made || '', rate_version: q.rateVersion || '', log: q.log || [] });
// msg = ข้อความถึงเจ้าหน้าที่ (คอลัมน์ msg ต้องเพิ่มในฐานข้อมูลด้วย schema.sql · ส่งเฉพาะเมื่อมีข้อความ)
const contactRow = q => ({ ref: q.ref, name: String(q.name || '').slice(0, 80), org: String(q.org || '').slice(0, 120), phone: String(q.phone || '').slice(0, 20),
  ...(q.msg ? { msg: String(q.msg).slice(0, 500) } : {}) });

// อ่านทั้งตาราง (ทีละ 1,000 แถว)
async function sbAll(table, cols, signal, only = q => q) {
  const sb = await sbInit(), out = [];
  for (let i = 0; i < 20; i++) {
    const rows = sbData(await netCut(only(sb.from(table).select(cols)).order('ref').range(i * 1000, i * 1000 + 999), signal));
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}
// dbc = ชื่อ/เบอร์ที่ดึงจากฐานข้อมูล (ต้องลบออกจากเครื่องเมื่อไม่ได้เข้าสู่ระบบ)
function mergeContacts(list) {
  const local = load(); let n = 0;
  list.forEach(c => { const q = local.find(x => x.ref === c.ref); if (q) { Object.assign(q, { name: c.name, org: c.org, phone: c.phone, dbc: true }); if (c.msg) q.msg = String(c.msg).slice(0, 500); else delete q.msg; if (c.email) q.email = String(c.email).slice(0, 120); else delete q.email; n++; } });
  if (n) save(local);
}
// ลบชื่อ/เบอร์โทรออกจากเครื่องนี้ (match = รายการที่ต้องลบ)
const dropContacts = match => save(load().map(q => { if (!match(q)) return q; const { name, org, phone, msg, email, dbc, ...r } = q; return r; }));
// คิวสำหรับนับวันว่าง: ไม่อ่านประวัติของแต่ละคำขอ (log) เพราะไม่ได้ใช้
//   dep_at ใช้จัดลำดับผู้ชำระมัดจำก่อน · ฐานข้อมูลที่ยังไม่ได้รัน schema.sql รุ่นนี้ไม่มีคอลัมน์: อ่านใหม่โดยไม่ขอคอลัมน์นั้น
let QUEUE_COLS = 'ref,car,dest,stn,ori,trip,date,back,people,price,st,created_at,dep_at';
async function sbQueue(signal, only) {
  try { return await sbAll('bookings', QUEUE_COLS, signal, only); }
  catch (e) { if (signal?.aborted || !QUEUE_COLS.endsWith(',dep_at') || !/dep_at|schema\.sql/.test(e.message)) throw e; QUEUE_COLS = QUEUE_COLS.replace(',dep_at', ''); return sbAll('bookings', QUEUE_COLS, signal, only); }
}
// หน้าข้อมูล (config) ต้องการแค่ค่าเว็บ 1 แถว: เรียกฐานข้อมูลตรง ไม่โหลดไลบรารี 57 KB · มีไลบรารีอยู่แล้วใช้ไลบรารี
const sbLite = () => !window.supabase?.createClient && !sbClient;
const sbRest = (path, opt = {}) => fetch(SUPABASE.url + '/rest/v1/' + path, { ...opt, headers: { apikey: SUPABASE.key, ...opt.headers } });
async function sbConfigLite(signal) {
  for (let i = 0; ; i++) {   // เน็ตสะดุดหรือฐานข้อมูลไม่พร้อมชั่วครู่: ลองใหม่ใน 1, 2, 4 วินาที เหมือนไลบรารี (syncAll จำกัดรวม 12 วินาที)
    let r, err; try { r = await sbRest('site_config?select=data,version&id=eq.1', { signal }); } catch (e) { err = e; }
    if (r?.ok) return (await r.json())[0] || null;
    if (i >= 3 || signal?.aborted || (r && ![503, 520].includes(r.status))) throw err || new Error((await r.json().catch(() => ({}))).message || 'HTTP ' + r.status);
    await new Promise(go => setTimeout(go, 1000 * 2 ** i));
    if (signal?.aborted) throw new Error('ฐานข้อมูลไม่ตอบสนอง');
  }
}
async function sbSync(signal) {
  if (sbScope === 'config' && sbLite()) {
    const cfg = await sbConfigLite(signal);
    if (signal?.aborted) throw new Error('ฐานข้อมูลไม่ตอบสนอง');
    if (cfg) { cfgVersion = cfg.version; applyConfig(cfg.data); if (cfg.version > 0) cacheConfig(cfg.data, cfg.version); }
    return;
  }
  const sb = await sbInit(), scope = sbScope, now = iso(today()), want = scope === 'queue' ? [...new Set([...mineRefs(), ...sbWant])].filter(r => /^DEMO-[A-Z0-9]{4,8}$/.test(r)) : [];
  const late = () => { if (signal?.aborted) throw new Error('ฐานข้อมูลไม่ตอบสนอง'); };
  const [cfg, rows, own] = await Promise.all([
    netCut(sb.from('site_config').select('data,version').eq('id', 1), signal).maybeSingle().then(sbData),
    scope === 'config' ? null : scope === 'queue' ? sbQueue(signal, q => q.or(`date.gte.${now},back.gte.${now}`)) : sbAll('bookings', '*', signal),
    want.length ? sbAll('bookings', '*', signal, q => q.in('ref', want)) : [],
  ]);
  late();
  if (cfg) { cfgVersion = cfg.version; applyConfig(cfg.data); if (cfg.version > 0) cacheConfig(cfg.data, cfg.version); }
  if (scope === 'config') return;
  // รายการกลางที่ฐานข้อมูลไม่มีแล้ว (ถูกลบ) ให้ลบจากเครื่องนี้ด้วย ไม่งั้นวันนั้นจะดูเหมือนรถไม่ว่าง
  //   ย้ายข้อมูลแล้ว (ค่าเว็บรุ่น ≥ 1) ฐานข้อมูลคือข้อมูลจริง: ลบทุกรายการกลางที่ไม่มีในฐานข้อมูล (รวมของยุค GitHub)
  //   ยังไม่ย้าย: ลบเฉพาะรายการที่เคยดึงจากฐานข้อมูล เก็บของยุค GitHub ไว้ให้ปุ่ม "ย้ายข้อมูล" ใช้
  //   คำขอที่ยังไม่ได้ส่งเข้าคิวกลาง (pub ไม่ใช่ true) ไม่ลบ · อ่านมาบางส่วน (queue) ตัดสินได้เฉพาะรายการที่ถามไป
  const onServer = new Set([...rows, ...own].map(r => r.ref)), migrated = cfgVersion > 0, asked = q => scope === 'all' || lastDay(q) >= now || want.includes(q.ref);
  save(load().filter(q => onServer.has(q.ref) || !(migrated ? q.pub : q.sb) || !asked(q)));
  const light = r => { const q = fromRow(r); if (q && scope === 'queue') { delete q.log; delete q.made; delete q.rateVersion; } return q; };
  mergeQueue(rows.map(light), SB_MARK, scope === 'queue');
  mergeQueue(own.map(fromRow), SB_MARK);
  if (sbStaff) {   // คอลัมน์ msg อาจยังไม่มีในฐานข้อมูลที่ยังไม่ได้รัน schema.sql ล่าสุด → ลองใหม่โดยไม่มี msg
    let cs; try { cs = await sbAll('booking_contacts', hasOnline() ? 'ref,name,org,phone,msg,email' : 'ref,name,org,phone,msg', signal); } catch { late(); cs = await sbAll('booking_contacts', 'ref,name,org,phone', signal); }
    late();
    if (scope === 'all') { const has = new Set(cs.map(c => c.ref)); dropContacts(q => q.dbc && !has.has(q.ref)); }   // ฐานข้อมูลลบชื่อและเบอร์ตามอายุแล้ว: ลบจากเครื่องนี้ด้วย
    mergeContacts(cs);
    if (hasChecks()) { const l = await sbAll('booking_checks', '*', signal); late(); CHECKS = new Map(l.map(c => [c.ref, c])); }
  }
}
// การตรวจสอบก่อนยืนยันคิว (โทรศัพท์ยืนยัน เหตุผลที่ข้ามลำดับ คำขอไม่จริง) · เก็บในหน่วยความจำเท่านั้น หน้าผู้เช่าไม่มีข้อมูลนี้
let CHECKS = new Map();
const hasChecks = () => sbSchema !== null && sbSchema >= 20261228;   // ฐานข้อมูลรุ่นเก่ายังไม่มีตารางและฟังก์ชันนี้
const hasUnits = () => sbSchema !== null && sbSchema >= 20261230;   // มีฝ่าย ขั้นของเรื่อง และใบเสนอราคาแล้ว
const hasOnline = () => sbSchema !== null && sbSchema >= 20261229;   // มีตารางและฟังก์ชันของขั้นตอนออนไลน์แล้ว
const isFake = q => q.st < 0 && !!CHECKS.get(q.ref)?.fake_at;
async function sbCheckOf(ref) {
  if (!sbStaff || !hasChecks()) return;
  try { const c = sbData(await (await sbInit()).from('booking_checks').select('*').eq('ref', ref).maybeSingle()); if (c) CHECKS.set(ref, c); else CHECKS.delete(ref); } catch {}
}
async function sbQueueWait(ref, on) { return fromRow(sbData(await (await sbInit()).rpc('queue_wait', { p_ref: ref, p_on: on }))); }

// เข้าสู่ระบบเจ้าหน้าที่ (Supabase Auth)
async function sbAuth() {
  const sb = await sbInit();
  const { data } = await sb.auth.getSession();
  sbUser = data?.session?.user || null;
  let isS = false;
  sbNeedMfa = false;
  if (sbUser && sb.auth.mfa) {   // เปิดยืนยันสองขั้นไว้ แต่ยังไม่ได้ใส่รหัส 6 หลัก: ยังไม่มีสิทธิ์ (ฐานข้อมูลก็ไม่ให้)
    const { data: lv } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    sbNeedMfa = lv?.nextLevel === 'aal2' && lv.currentLevel !== 'aal2';
  }
  if (sbUser && !sbNeedMfa) {
    const r = await sb.rpc('is_staff');
    if (r.error && !/permission|JWT|401|403|PGRST30/i.test(String(r.error.message || r.error.code || ''))) throw r.error;   // เครือข่าย/ฐานข้อมูลมีปัญหา: บอกเหตุผลที่ประตู ไม่เงียบ
    isS = r.data === true;
  }
  sbStaff = isS;
  sbProfile = null;
  if (sbStaff) sbSchema = await sbSchemaVer();
  if (sbStaff) {   // ชื่อและรหัสพนักงานของบัญชีนี้ (ยังไม่ได้รัน schema.sql ใหม่ = ไม่มีฟังก์ชัน → ใช้อีเมลแทน)
    for (let i = 0; i < 2 && !sbProfile; i++) {   // เน็ตช้า: ลองอีกครั้ง
      sbMeFail = false;
      try {
        const r = await withTimeout(sb.rpc('staff_me'), 6000);
        if (r.error) { sbMeFail = !/does not exist|Could not find|schema cache/i.test(r.error.message || ''); if (!sbMeFail) break; }
        sbProfile = (r.data || [])[0] || null;
      } catch { sbMeFail = true; }
    }
  }
  return sbStaff;
}
// เลขรุ่นของโครงสร้างฐานข้อมูล · 0 = รุ่นเก่าที่ยังไม่มีเลขรุ่น · null = ถามไม่ได้ (เครือข่าย)
let sbSchema = null;
async function sbSchemaVer() {
  try {
    const r = await withTimeout((await sbInit()).rpc('schema_version'), 6000);
    return r.error ? (/does not exist|could not find|schema cache/i.test(r.error.message || '') ? 0 : null) : +r.data || 0;
  } catch { return null; }
}
// ชื่อที่แสดง (ชื่อ-นามสกุล) และรหัสพนักงาน/ชื่อผู้ใช้ของคนที่เข้าสู่ระบบอยู่
const staffWho = () => sbProfile?.name || sbProfile?.login || sbUser?.email || '';
// ผู้ดูแลระบบ: จัดการบัญชีได้ · ฐานข้อมูลที่ยังไม่ได้รัน schema.sql รุ่นที่มีระดับ (ไม่มี role) ทุกคนมีสิทธิ์เท่ากันตามเดิม · ตัวกันจริงอยู่ในฐานข้อมูล
//   เรียก staff_me ไม่สำเร็จเพราะเน็ต (sbMeFail) = ถือเป็นเจ้าหน้าที่ไว้ก่อน ไม่แสดงเมนูที่กดแล้วใช้ไม่ได้
let sbMeFail = false;
const isAdmin = () => sbStaff && !sbMeFail && (sbProfile?.role ?? 'admin') === 'admin';
// ฝ่ายของบัญชีนี้ (ฐานข้อมูลตรวจสิทธิ์อีกชั้นด้วย in_unit) · ปิดสวิตช์หรือผู้ดูแลระบบ = ทุกฝ่าย · ยังไม่กำหนด = ฝ่ายรับเรื่อง
const myUnits = () => !ONLINE.units || isAdmin() ? Object.keys(UNIT_NAME) : sbProfile?.units?.length ? sbProfile.units : ['desk'];
const inUnit = (...k) => { const m = myUnits(); return k.some(x => m.includes(x)); };
const staffLogin = () => sbProfile?.login || sbUser?.email || '';

// ---------- เข้าสู่ระบบด้วยรหัสพนักงาน/ชื่อผู้ใช้ (ไม่ต้องมีอีเมลจริง) ----------
// Supabase Auth ระบุบัญชีด้วยอีเมล จึงแปลงรหัสพนักงานเป็น "อีเมลภายใน" ก่อนเข้าสู่ระบบ (ไม่มีการส่งอีเมลจริง)
//   SRT001 → srt001@staff.railcharter.local · ชื่อภาษาไทย → u + SHA-256 (32 ตัวอักษรแรก) · พิมพ์เป็นอีเมล (มี @) = บัญชีเดิม ใช้ตามที่พิมพ์
//   ★ ต้องตรงกับที่ฐานข้อมูลเก็บ (supabase/schema.sql ส่วน staff_add / staff_update ตรวจรูปแบบเดียวกัน) — แก้แล้วบัญชีเดิมจะเข้าไม่ได้
const STAFF_DOMAIN = 'staff.railcharter.local';
const LOGIN_RE = /^[A-Za-z0-9ก-ฺเ-๎๐-๙][A-Za-z0-9._ก-ฺเ-๎๐-๙-]{1,28}[A-Za-z0-9ก-ฺเ-๎๐-๙]$/;
function loginProblem(v) {
  v = String(v || '').trim();
  if (!v) return 'กรุณากรอกรหัสพนักงานหรือชื่อผู้ใช้';
  if (/\s/.test(v)) return 'ห้ามเว้นวรรคในรหัสพนักงาน/ชื่อผู้ใช้';
  if (v.includes('@')) return 'ไม่ต้องใช้อีเมล กรุณากรอกรหัสพนักงานหรือชื่อผู้ใช้';
  if (v.length < 3 || v.length > 30) return 'รหัสพนักงาน/ชื่อผู้ใช้ต้องยาว 3–30 ตัวอักษร';
  if (!LOGIN_RE.test(v) || v.includes('..')) return 'ใช้ได้เฉพาะตัวอักษรไทย/อังกฤษ ตัวเลข จุด ขีดล่าง ขีดกลาง และต้องขึ้นต้น-ลงท้ายด้วยตัวอักษรหรือตัวเลข';
  return '';
}
async function staffAuthEmail(login) {
  const v = String(login || '').trim().normalize('NFKC').toLowerCase();   // NFKC: สระอำที่พิมพ์ต่างแบบ (ำ / ํา) และตัวอักษรเต็มความกว้างให้ได้ผลเหมือนกัน
  if (v.includes('@')) return v;
  if (/^[a-z0-9._-]+$/.test(v)) return `${v}@${STAFF_DOMAIN}`;
  if (!window.crypto?.subtle) throw new Error('เบราว์เซอร์นี้ไม่รองรับการเข้าสู่ระบบด้วยชื่อภาษาไทย กรุณาใช้รหัสพนักงานที่เป็นตัวอักษรอังกฤษหรือตัวเลข');
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  return `u${[...h.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('')}@${STAFF_DOMAIN}`;
}
async function sbLogin(login, password) {
  const sb = await sbInit();
  sbData(await sb.auth.signInWithPassword({ email: await staffAuthEmail(login), password }));
  return sbAuth();
}
// ---------- ยืนยันตัวตนสองขั้น (แอปสร้างรหัส 6 หลัก) ----------
let sbNeedMfa = false;
const mfaData = r => { if (r.error) throw new Error(sbErr(r.error)); return r.data; };
async function sbMfaList() { const d = mfaData(await (await sbInit()).auth.mfa.listFactors()); return (d?.totp || []).filter(f => f.status === 'verified'); }
async function sbMfaVerify(code) {   // ตอนเข้าสู่ระบบ: ลองกับทุกเครื่องที่ผูกไว้
  const sb = await sbInit(), list = await sbMfaList(); let err = new Error('ไม่พบอุปกรณ์ที่ผูกไว้กับบัญชีนี้ กรุณาติดต่อผู้ดูแลระบบ');
  for (const f of list) { const r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code }); if (!r.error) return sbAuth(); err = new Error(sbErr(r.error)); }
  throw err;
}
async function sbMfaStart() {   // เริ่มผูกเครื่องใหม่ → { id, uri, secret } · ล้างรายการที่เคยเริ่มแล้วไม่ได้ยืนยัน
  const sb = await sbInit(), d = mfaData(await sb.auth.mfa.listFactors());
  for (const f of (d?.all || []).filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
  const e = mfaData(await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Rail Charter', friendlyName: `เครื่องที่ ${(d?.totp || []).filter(f => f.status === 'verified').length + 1} · ${iso(today())} ${newRef().slice(5, 8)}` }));
  return { id: e.id, uri: e.totp.uri, secret: e.totp.secret };
}
async function sbMfaConfirm(id, code) { mfaData(await (await sbInit()).auth.mfa.challengeAndVerify({ factorId: id, code })); sbLog('เปิดการยืนยันตัวตนสองขั้นของบัญชีตัวเอง'); }
// ลบเครื่อง · ยังมีเครื่องอื่น = ยืนยันด้วยรหัสจากเครื่องที่จะเก็บไว้ก่อน (Supabase ลดระดับการเข้าใช้ทันทีเมื่อลบเครื่องที่ใช้เข้ารอบนี้ และกันการลบจนเหลือแต่เครื่องที่ใช้ไม่ได้)
async function sbMfaOff(id, code) {
  const sb = await sbInit(), keep = (await sbMfaList()).filter(f => f.id !== id);
  if (keep.length) {
    let err = null;
    for (const f of keep) { const r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code }); err = r.error; if (!err) break; }
    if (err) throw new Error(sbErr(err));
  }
  mfaData(await sb.auth.mfa.unenroll({ factorId: id }));
  await sb.auth.refreshSession?.();
  if (await sbAuth()) sbLog('ลบเครื่องยืนยันตัวตนสองขั้นของบัญชีตัวเอง');
  return sbStaff;
}
async function sbResetMfa(id) { staffData(await (await sbInit()).rpc('staff_reset_mfa', { p_user: id })); }
async function sbLogout() {
  const sb = await sbInit();
  await sb.auth.signOut({ scope: 'local' });   // ออกเฉพาะเครื่องนี้
  sbUser = null; sbProfile = null; sbStaff = false;
  dropContacts(q => q.pub || q.dbc);   // เข้าสู่ระบบใหม่จะดึงกลับมา
}

// ---------- ประวัติการเข้าสู่ระบบ และชื่ออุปกรณ์ ----------
// ชื่อเบราว์เซอร์และระบบปฏิบัติการแบบสั้น ๆ สำหรับประวัติ
function deviceName() {
  const u = navigator.userAgent;
  const pick = list => (list.find(([re]) => re.test(u)) || [, 'อื่น ๆ'])[1];
  return pick([[/Edg\//, 'Edge'], [/OPR\//, 'Opera'], [/Line\//, 'LINE'], [/Chrome\/|CriOS/, 'Chrome'], [/Firefox\/|FxiOS/, 'Firefox'], [/Safari\//, 'Safari']])
    + ' · ' + pick([[/Windows/, 'Windows'], [/Android/, 'Android'], [/iPhone|iPad|iPod/, 'iOS'], [/Mac OS/, 'macOS'], [/Linux/, 'Linux']]);
}
// บันทึกการเข้า/ออกระบบ (ฐานข้อมูลอ่านอีเมลจาก token เอง) · ยังไม่ได้รัน schema.sql ใหม่ = ข้ามไป
async function sbLogLogin(event) {
  try { const sb = await sbInit(); await withTimeout(sb.rpc('log_login', { p_event: event, p_agent: deviceName() }), 5000); } catch {}
}
async function sbLogins(limit = 200) {
  const sb = await sbInit();
  return sbData(await sb.from('login_log').select('at,email,event,agent').order('at', { ascending: false }).limit(limit));
}
// ฟังก์ชันของเจ้าหน้าที่: NOT_FOUND หมายถึงไม่พบ "เจ้าหน้าที่" (ไม่ใช่ไม่พบคำขอ)
const staffData = r => {
  if (/NOT_FOUND/.test(r.error?.message || '')) throw new Error('ไม่พบเจ้าหน้าที่ท่านนี้ (อาจถูกลบไปแล้ว) กรุณากด "โหลดใหม่"');
  return sbData(r);
};
async function sbStaffList() {
  const sb = await sbInit();
  return sbData(await sb.rpc('staff_list'));
}
// ลองเข้าสู่ระบบด้วยบัญชีนั้นจริง ด้วยตัวเชื่อมต่อแยกที่ไม่จำ session (บัญชีของเราไม่เปลี่ยน)
async function sbCheckLogin(login, password) {
  const tmp = window.supabase.createClient(SUPABASE.url, SUPABASE.key,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'charter-check' } });
  const r = await tmp.auth.signInWithPassword({ email: await staffAuthEmail(login), password });
  if (r.error) throw new Error(sbErr(r.error));
  await tmp.auth.signOut({ scope: 'local' });
}
// เพิ่มเจ้าหน้าที่ → 'created' บัญชีใหม่ / 'restored' มีบัญชีนี้ในระบบอยู่แล้ว (ตั้งรหัสใหม่ให้)
async function sbAddStaff({ login, name, password, role = 'staff', units }) {
  const sb = await sbInit();
  const r = sbData(await sb.rpc('staff_add', { p_login: login, p_name: name, p_email: await staffAuthEmail(login), p_password: password, p_role: role }));
  try { await sbCheckLogin(login, password); }
  catch (e) {
    await sb.rpc('staff_remove', { p_user: r.id });
    throw new Error(`สร้างบัญชีแล้วแต่ทดสอบเข้าสู่ระบบไม่สำเร็จ (${e.message}) ระบบจึงยกเลิกบัญชีนี้ — กรุณาเพิ่มบัญชีที่ Supabase → Authentication → Users แทน`);
  }
  if (units?.length) await sbSetUnits(r.id, units);
  return r.how;
}
// แก้ชื่อและรหัสพนักงาน (รหัสผ่านไม่เปลี่ยน)
async function sbUpdateStaff(id, { login, name }) {
  const sb = await sbInit();
  staffData(await sb.rpc('staff_update', { p_user: id, p_login: login, p_name: name, p_email: await staffAuthEmail(login) }));
}
async function sbSetPassword(id, login, password) {
  const sb = await sbInit();
  staffData(await sb.rpc('staff_set_password', { p_user: id, p_password: password }));
  try { await sbCheckLogin(login, password); }
  catch (e) { throw new Error(`ตั้งรหัสผ่านแล้วแต่ทดสอบเข้าสู่ระบบด้วยรหัสใหม่ไม่สำเร็จ (${e.message}) กรุณาตั้งรหัสผ่านใหม่อีกครั้ง`); }
}
async function sbSetRole(id, role) {
  const sb = await sbInit();
  staffData(await sb.rpc('staff_set_role', { p_user: id, p_role: role }));
}
async function sbSetUnits(id, units) { staffData(await (await sbInit()).rpc('staff_set_units', { p_user: id, p_units: units })); }
async function sbRemoveStaff(id) {
  const sb = await sbInit();
  staffData(await sb.rpc('staff_remove', { p_user: id }));
}

// ผู้เช่าส่งคำขอเข้าคิวโดยตรง (ฐานข้อมูลตรวจข้อมูลอีกชั้น)
// เน็ตช้าหรือหลุด: รอไม่เกิน SUBMIT_WAIT แล้วถามฐานข้อมูลว่าคำขอนี้ถึงแล้วหรือยัง (ถึงแล้วแต่คำตอบหายกลางทาง / กดลองส่งซ้ำ = ถือว่าสำเร็จ)
let SUBMIT_WAIT = 20000;
async function sbSubmit(q) {
  const send = async () => {
    const sb = await sbInit();
    return sbData(await sb.rpc('submit_request', { p: {
      ref: q.ref, car: q.car, dest: q.dest, stn: q.stn || '', ori: q.ori || '', trip: q.trip, date: q.date, back: q.back || '', people: q.people || 0, price: q.price,
      made: q.made, rateVersion: q.rateVersion || '', name: q.name, org: q.org || '', phone: q.phone, msg: q.msg || '', ...(ONLINE.mail && q.email ? { email: q.email } : {}),
    } }));
  };
  const arrived = async () => {
    const sb = await sbInit();
    const d = sbData(await sb.from('bookings').select('ref,car,date,price,made').eq('ref', q.ref).maybeSingle());
    return !!d && d.car === q.car && d.date === q.date && d.price === q.price && d.made === String(q.made || '').slice(0, 40);
  };
  try { return await withTimeout(send(), SUBMIT_WAIT); }
  catch (e) {
    if (await withTimeout(arrived(), SUBMIT_WAIT / 2).catch(() => false)) return q.ref;
    throw e;
  }
}
// ---------- แชทผู้เช่า ↔ เจ้าหน้าที่ (ตาราง chat_* ใน supabase/schema.sql) ----------
// ผู้เช่าไม่เข้าสู่ระบบ ใช้รหัสสนทนาแบบสุ่มที่เก็บในเครื่องเป็นกุญแจ · เจ้าหน้าที่อ่านตารางโดยตรงได้ตาม RLS
async function sbChatSend(thread, body, o = {}) {
  const sb = await sbInit();
  return sbData(await sb.rpc('chat_send', { p_thread: thread, p_body: body, p_name: o.name || '', p_topic: o.topic || '', p_ref: o.ref || '' }));
}
async function sbChatFetch(thread, after = 0) {
  const sb = await sbInit();
  return sbData(await sb.rpc('chat_fetch', { p_thread: thread, p_after: after })) || [];
}
async function sbChatThreads() {
  const sb = await sbInit();
  return sbData(await sb.from('chat_threads').select('id,name,topic,ref,closed,created_at,last_at,last_customer_at,staff_read_at').order('last_at', { ascending: false }).limit(80)) || [];
}
async function sbChatMessages(thread) {
  const sb = await sbInit();
  return sbData(await sb.from('chat_messages').select('id,thread,who,by_name,body,created_at').eq('thread', thread).order('id', { ascending: true }).limit(300)) || [];
}
async function sbChatReply(thread, body) { const sb = await sbInit(); return sbData(await sb.rpc('chat_staff_reply', { p_thread: thread, p_body: body })); }
async function sbChatRead(thread) { const sb = await sbInit(); return sbData(await sb.rpc('chat_mark_read', { p_thread: thread })); }
async function sbChatDelete(thread) { const sb = await sbInit(); return sbData(await sb.rpc('chat_delete', { p_thread: thread })); }
// เจ้าหน้าที่ลบข้อมูลการจอง · ฐานข้อมูลตรวจรหัสผ่านของผู้ใช้ที่เข้าสู่ระบบอยู่ และเขียนประวัติเอง · คืน 'OK' | 'BAD_PASSWORD' | 'NOT_FOUND'
async function sbDeleteBooking(ref, password) { const sb = await sbInit(); return sbData(await sb.rpc('booking_delete', { p_ref: ref, p_password: password })); }
async function sbChatClosed(thread, closed) { const sb = await sbInit(); return sbData(await sb.rpc('chat_set_closed', { p_thread: thread, p_closed: closed })); }

// เจ้าหน้าที่เปลี่ยนสถานะ (ฐานข้อมูลตรวจคิวเต็มและลำดับขั้นอีกครั้ง) → รายการที่อัปเดตแล้ว
//   more = { called: โทรศัพท์ยืนยันแล้ว, skip: เหตุผลที่ยืนยันข้ามลำดับ, fake: คำขอไม่จริง }
async function sbSetStatus(q, st, msg, more) {
  const sb = await sbInit(), r = fromRow(sbData(await sb.rpc('set_booking_status', { p_ref: q.ref, p_st: st, p_t: nowText(), p_cap: CARS[q.car]?.cap ?? 0, p_msg: msg, ...(more && hasChecks() ? { p_more: more } : {}) })));
  if (more) await sbCheckOf(q.ref);
  return r;
}
// ผู้ดูแลระบบแก้สถานะที่กดผิด (ฐานข้อมูลตรวจ: ภายใน 24 ชั่วโมง ถอย 1 ขั้น ต้องมีเหตุผล และมีรถว่าง)
async function sbUndoStatus(ref, reason) {
  const sb = await sbInit();
  const r = fromRow(sbData(await sb.rpc('undo_booking_status', { p_ref: ref, p_reason: reason, p_t: nowText() }))); await sbCheckOf(ref); return r;
}
// เจ้าหน้าที่บันทึกทั้งรายการ (นำเข้าจากลิงก์ อัปรายการในเครื่อง ย้ายข้อมูล)
async function sbPublish(q, message) {
  const sb = await sbInit();
  sbData(await sb.from('bookings').upsert(toRow(publicView(q))));
  if (q.name) sbData(await sb.from('booking_contacts').upsert(contactRow(q)));
  sbLog(message);
  q.pub = true;
}
// ---------- ตัวนับรวมรายวัน (site_stats) สำหรับหน้าสถิติหลังบ้าน ----------
//   page:<หน้า> = เปิดหน้านั้น · dev:<อุปกรณ์> = อุปกรณ์ที่ใช้เข้าเว็บ (โทรศัพท์ แท็บเล็ต คอมพิวเตอร์)
//   นับแค่จำนวนครั้ง ไม่ส่งข้อมูลว่าใครหรือเลือกอะไร: visit = เข้าเว็บ (ครั้งเดียวต่อการเปิดเบราว์เซอร์) · check = ตรวจคิวและราคา · full:<รถ> = ตรวจแล้วไม่ว่าง
//   ฐานข้อมูลที่ยังไม่ได้รัน schema.sql รุ่นนี้: ไม่แจ้งผู้ใช้ และไม่ลองซ้ำจนถึงวันถัดไป
function sbBump(k) {
  const d = iso(today());
  try { if (!SB_ON || sbStaff || localStorage.getItem('charterNoStat') === d) return; } catch { return; }
  // มี session = เจ้าหน้าที่ที่เปิดหน้าลูกค้า ไม่นับ
  const off = m => { if (/could not find|schema cache|does not exist/i.test(m || '')) localStorage.setItem('charterNoStat', d); };
  if (sbLite()) {
    try { if ([sessionStorage, localStorage].some(s => Object.keys(s).some(n => /^sb-.+-auth-token/.test(n)))) return; } catch { return; }
    sbRest('rpc/bump_stat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_k: k }), keepalive: true }).then(async r => { if (!r.ok) off((await r.json()).message); }).catch(() => {});
    return;
  }
  sbInit().then(async sb => (await sb.auth.getSession()).data?.session ? null : sb.rpc('bump_stat', { p_k: k }))
    .then(r => { if (r && r.error) off(r.error.message); }).catch(() => {});
}
// นับครั้งเดียวต่อการเปิดเบราว์เซอร์ (ทั้งเข้าเว็บและตรวจราคา) สัดส่วนของแต่ละขั้นจึงเทียบกันได้
function bumpOnce(k) {
  if (lastSync.source === 'sberr') return;
  try { const n = 'charterBump_' + k; if (sessionStorage.getItem(n)) return; sessionStorage.setItem(n, '1'); } catch { return; }
  sbBump(k);
}
const devKind = () => !matchMedia('(pointer: coarse)').matches ? 'desktop' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
function countVisit(page) {   // page = ชื่อไฟล์ของหน้า เช่น cars.html
  bumpOnce('visit'); bumpOnce('dev:' + devKind());
  if (page && lastSync.source !== 'sberr') sbBump('page:' + page.replace('.html', ''));
}
const STATS_DAYS = 400;
async function sbSiteStats() { const sb = await sbInit();
  const out = [];   // ฐานข้อมูลส่งให้ครั้งละไม่เกิน 1,000 แถว: อ่านทีละหน้า ใหม่สุดก่อน · 1 ปีกับเศษของเดือนแรก (กราฟรายเดือนต้องได้เดือนเต็ม)
  for (let i = 0; i < 14; i++) {
    const part = sbData(await sb.from('site_stats').select('day,k,n').gte('day', iso(addDays(today(), -STATS_DAYS))).order('day', { ascending: false }).order('k').range(i * 1000, i * 1000 + 999)) || [];
    out.push(...part); if (part.length < 1000) break;
  }
  return out.reverse();
}
async function sbSetPrice(q, price, log, message) {
  const sb = await sbInit();
  const rows = sbData(await sb.from('bookings').update({ price, log }).eq('ref', q.ref).eq('st', q.st).eq('price', q.price).select('ref'));
  if (!rows || !rows.length) throw new Error('เจ้าหน้าที่ท่านอื่นได้แก้ไขคำขอนี้ก่อนแล้ว กรุณาตรวจสอบข้อมูลล่าสุดแล้วลองอีกครั้ง');
  sbLog(message);   // เหตุผลที่ปรับ · ตัวเลขเดิมและใหม่ฐานข้อมูลจดเองอีกชั้น (bookings_guard)
}
// การจัดหน้าภาพรวมของบัญชีที่เข้าสู่ระบบ (js/board.js) · ยังไม่เคยบันทึก = null
async function sbOverview() { return sbData(await (await sbInit()).rpc('my_overview')); }
async function sbSaveOverview(p) { sbData(await (await sbInit()).rpc('save_my_overview', { p })); }
function sbLog(message) { sbInit().then(sb => sb.rpc('log_change', { p_message: message })).then(() => {}, () => {}); }
// สำรองข้อมูลทั้งหมดเป็นไฟล์เดียว (ผู้ดูแลระบบ) · ไม่รวมบัญชีเจ้าหน้าที่และรหัสผ่าน · วิธีนำกลับดูคู่มือดูแลระบบ
const BACKUP = { site_config: 'id', bookings: 'ref', booking_contacts: 'ref', ratings: 'ref', staff_events: 'id', chat_threads: 'id', chat_messages: 'id', changes: 'id', login_log: 'id', site_stats: 'day', booking_payments: 'id', survey_responses: 'id', booking_checks: 'ref', booking_docs: 'ref', booking_asks: 'id', booking_tasks: 'id', booking_quotes: 'id' };
async function sbBackup(onStep = () => {}) {   // onStep(ตารางที่อ่านเสร็จแล้ว, ทั้งหมด, แถวที่อ่านแล้ว)
  const sb = await sbInit(), out = {}, all = Object.entries(BACKUP); let step = 0;
  for (const [t, key] of all) {
    onStep(step++, all.length, Object.values(out).reduce((s, r) => s + r.length, 0));
    out[t] = [];
    if (t === 'booking_checks' && !hasChecks() || ['booking_docs', 'booking_asks'].includes(t) && !hasOnline() || ['booking_tasks', 'booking_quotes'].includes(t) && !hasUnits()) continue;
    if (sbSchema !== null && sbSchema < 20261225 && ['booking_payments', 'survey_responses'].includes(t)) continue;   // ฐานข้อมูลยังไม่มีตารางนี้ ต้องสำรองส่วนอื่นได้ก่อนรัน SQL
    for (let i = 0; i < 100; i++) {
      let q = sb.from(t).select('*').order(key); if (t === 'site_stats') q = q.order('k');
      const part = sbData(await withTimeout(q.range(i * 1000, i * 1000 + 999), 20000)) || [];
      out[t].push(...part); if (part.length < 1000) break;
    }
  }
  return { app: 'rail-charter', schema: sbSchema, made: new Date().toISOString(), tables: out };
}
async function sbHistory(limit = 500) {
  const sb = await sbInit();
  return sbData(await sb.from('changes').select('at,by_email,message').order('at', { ascending: false }).limit(limit));
}

// ---------- ปฏิทินงานของเจ้าหน้าที่ (นัดหมาย ประชุม) ----------
//   Supabase: ตาราง staff_events (เฉพาะเจ้าหน้าที่) · GitHub: เก็บในเครื่องนี้เท่านั้น (ไม่เผยแพร่ เพราะ repo เป็นสาธารณะ)
const EVENT_KINDS = ['meet', 'meeting', 'other'];
let EVENTS = [], eventsErr = '';
const evGone = new Set();   // ลบแล้วแต่ยังเลิกทำได้: ไม่ให้กลับมาแสดงเมื่อโหลดใหม่หรือมีเหตุการณ์สด
const EV_KEY = 'charterEvents.v1';
function evAt(v) { const d = new Date(String(v).replace(/(\.\d{3})\d+/, '$1')); return isNaN(d) ? '' : d.toISOString(); }   // เวลาจากฐานข้อมูลมีไมโครวินาที: ตัดเหลือมิลลิวินาทีก่อนแปลง
function cleanEvent(e) {
  if (!e || typeof e !== 'object' || !EVENT_KINDS.includes(e.kind) || !isDay(e.starts) || !isDay(e.ends) || e.ends < e.starts) return null;
  const title = cleanText(e.title, 120); if (!title) return null;
  return { id: String(e.id || '').slice(0, 40), kind: e.kind, title, starts: e.starts, ends: e.ends,
    car: isInt(e.car, 0, CARS.length - 1) ? e.car : null, note: cleanText(e.note, 500) || '', by: String(e.created_by || e.by || '').slice(0, 120),
    at: /^\d{4}-\d{2}-\d{2}T/.test(e.created_at || e.at || '') ? evAt(e.created_at || e.at) : '',
    ver: typeof e.updated_at === 'string' ? e.updated_at.slice(0, 40) : '' };   // เวลาที่บันทึก (ใช้เรียงบันทึกภายใน)
}
const localEvents = () => { try { return (JSON.parse(localStorage.getItem(EV_KEY)) || []).map(cleanEvent).filter(Boolean); } catch { return []; } };
const saveLocalEvents = list => { try { localStorage.setItem(EV_KEY, JSON.stringify(list)); } catch {} };
async function loadEvents() {
  if (!SB_ON) { EVENTS = localEvents().filter(e => !evGone.has(e.id)); eventsErr = ''; return; }
  if (!sbStaff) { EVENTS = []; eventsErr = ''; return; }
  try {
    const sb = await withTimeout(sbInit(), 12000);
    const rows = [];
    for (let i = 0; i < 10; i++) {   // เซิร์ฟเวอร์ตอบสูงสุด 1000 แถวต่อครั้ง: ดึงทีละหน้า
      const part = sbData(await withTimeout(sb.from('staff_events').select('*').order('starts').order('id').range(i * 1000, i * 1000 + 999), 12000));
      rows.push(...part); if (part.length < 1000) break;
    }
    EVENTS = rows.map(cleanEvent).filter(e => e && !evGone.has(e.id));
    eventsErr = '';
  } catch (e) { EVENTS = []; eventsErr = e.message; }
}
async function saveEvent(ev) {
  const row = { kind: ev.kind, title: ev.title, starts: ev.starts, ends: ev.ends, car: ev.car, note: ev.note };
  if (!SB_ON) {
    const list = localEvents(), i = list.findIndex(x => x.id === ev.id), rec = cleanEvent({ ...row, id: ev.id || 'l' + newRef().slice(5).toLowerCase(), at: i >= 0 ? list[i].at : new Date().toISOString() });
    if (i >= 0) list[i] = rec; else list.push(rec);
    saveLocalEvents(list); EVENTS = list; return rec;
  }
  if (!canWrite()) throw new Error(needLogin());
  const sb = await sbInit();
  let got;
  if (ev.id) {   // แก้เฉพาะเมื่อยังเป็นรุ่นที่เปิดอ่านอยู่ (updated_at เดิม) · ไม่ตรง = มีคนแก้หรือลบไปแล้ว
    let u = sb.from('staff_events').update(row).eq('id', ev.id); if (ev.ver) u = u.eq('updated_at', ev.ver);
    got = (sbData(await u.select()) || [])[0];
    if (!got) { await loadEvents(); throw new Error('งานนี้เพิ่งถูกแก้ไขหรือลบจากเครื่องอื่น กรุณาปิดหน้าต่างนี้แล้วเปิดใหม่เพื่อดูข้อมูลล่าสุด'); }
  } else got = sbData(await sb.from('staff_events').insert(row).select().single());
  const rec = cleanEvent(got);
  EVENTS = [...EVENTS.filter(x => x.id !== rec.id), rec];
  sbLog(`${ev.id ? 'แก้ไขงานในปฏิทิน' : 'เพิ่มงานในปฏิทิน'}: ${rec.title} (${rec.starts})`);
  return rec;
}
async function deleteEvent(ev) {
  if (!SB_ON) { const list = localEvents().filter(x => x.id !== ev.id); saveLocalEvents(list); EVENTS = list; return; }
  if (!canWrite()) throw new Error(needLogin());
  const sb = await sbInit();
  sbData(await sb.from('staff_events').delete().eq('id', ev.id));
  EVENTS = EVENTS.filter(x => x.id !== ev.id);
  sbLog(`ลบงานในปฏิทิน: ${ev.title} (${ev.starts})`);
}

// ---------- ประเมินความพึงพอใจ (Supabase เท่านั้น) ----------
//   ฐานข้อมูลไม่บอกว่าคำขอใดประเมินแล้ว (ใช้จับคู่กับคะแนนรีวิวได้) เครื่องที่ส่งจึงจำเอง · เครื่องอื่นส่งซ้ำจะได้คำตอบว่าประเมินแล้วหลังยืนยันเบอร์
const RATED = 'charterRated';
const ratedRefs = () => { try { const l = JSON.parse(localStorage.getItem(RATED)); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch { return []; } };
const markRated = ref => { try { localStorage.setItem(RATED, JSON.stringify([...new Set([...ratedRefs(), ref])].slice(-50))); } catch {} };
//   phone = เบอร์โทร 4 ตัวท้าย ยืนยันว่าเป็นผู้เช่า (เลขอ้างอิงอย่างเดียวไม่พอ เพราะคิวเปิดให้ทุกคนอ่าน)
const RATE_FAIL = { BAD_PHONE: 'หมายเลขโทรศัพท์ 4 หลักท้ายไม่ตรงกับหมายเลขที่ใช้ส่งคำขอ', LOCKED: 'กรอกหมายเลขโทรศัพท์ไม่ตรงหลายครั้ง กรุณาลองอีกครั้งในอีก 1 ชั่วโมง',
  NO_CONTACT: 'คำขอนี้ไม่มีหมายเลขโทรศัพท์ในระบบแล้ว จึงยืนยันตัวผู้เช่าไม่ได้ กรุณาแจ้งเจ้าหน้าที่' };
async function sbRate(ref, scores, overall, comment, phone, pub = false) {
  const sb = await sbInit(), p = { p_ref: ref, p_scores: scores, p_overall: overall, p_comment: comment };
  const oldDb = r => r.error && /could not find|schema cache|does not exist/i.test(r.error.message || '');   // ฐานข้อมูลที่ยังไม่ได้รัน schema.sql รุ่นล่าสุด: ส่งแบบเดิม
  let r = await sb.rpc('submit_rating', { ...p, p_phone: phone, p_pub: pub });
  if (oldDb(r)) r = await sb.rpc('submit_rating', { ...p, p_phone: phone });
  if (oldDb(r)) r = await sb.rpc('submit_rating', p);
  const v = sbData(r); if (RATE_FAIL[v]) throw new Error(RATE_FAIL[v]);
}
// รีวิวในหน้าลูกค้า (js/reviews.js) · set_review = ผู้ดูแลระบบเลือกแสดงหรือไม่แสดงความคิดเห็น
async function sbReviews() {
  if (sbLite()) { const r = await sbRest('rpc/car_reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  return sbData(await (await sbInit()).rpc('car_reviews'));
}
async function sbSetReview(ref, show) { return sbData(await (await sbInit()).rpc('set_review', { p_ref: ref, p_show: show })); }
async function sbWithdrawReview(ref) { return sbData(await (await sbInit()).rpc('withdraw_review', { p_ref: ref })); }   // ผู้เช่าขอถอนความยินยอม
async function sbRatings() {
  const sb = await sbInit();
  return sbData(await sb.from('ratings').select('*').order('created_at', { ascending: false }).limit(2000));
}

// ---------- แบบประเมินโครงงาน (ตาราง survey_responses) ----------
async function sbSurveySend(p) { const sb = await sbInit(); return sbData(await sb.rpc('submit_survey', { p })); }
async function sbPages(table) {   // อ่านทั้งตาราง ทีละ 1,000 แถว เรียงตาม id
  const sb = await sbInit(), out = [];
  for (let i = 0; i < 20; i++) { const rows = sbData(await sb.from(table).select('*').order('id').range(i * 1000, i * 1000 + 999)) || []; out.push(...rows); if (rows.length < 1000) break; }
  return out;
}
const sbSurveyList = async () => (await sbPages('survey_responses')).sort((a, b) => a.created_at.localeCompare(b.created_at));
async function sbSurveySkip(id, reason) { const sb = await sbInit(); return sbData(await sb.rpc('survey_skip', { p_id: id, p_reason: reason })); }

// ---------- สมุดรับเงินและเลื่อนวันเดินทาง (เจ้าหน้าที่) ----------
const sbPayments = () => sbPages('booking_payments');
async function sbPayAdd(ref, kind, amount, on, doc, note) { const sb = await sbInit(); return sbData(await sb.rpc('add_payment', { p_ref: ref, p_kind: kind, p_amount: amount, p_on: on, p_doc: doc, p_note: note })); }
async function sbPayVoid(id, note) { const sb = await sbInit(); return sbData(await sb.rpc('void_payment', { p_id: id, p_note: note })); }
async function sbMove(q, date, back, price, reason) {
  const sb = await sbInit();
  return fromRow(sbData(await sb.rpc('move_booking', { p_ref: q.ref, p_date: date, p_back: back || null, p_price: price, p_reason: reason, p_t: nowText(), p_cap: CARS[q.car].cap })));
}

// ---------- ขั้นตอนออนไลน์ ----------
// ผู้เช่า: ทุกคำสั่งส่งเลขอ้างอิงกับหมายเลขโทรศัพท์เต็ม ฐานข้อมูลตรวจเองทุกครั้ง · คืน { status, row, due, doc, pays, asks }
async function sbTenant(fn, ref, phone, more = {}) {
  const d = sbData(await (await sbInit()).rpc(fn, { p_ref: ref, p_phone: phone, ...more })), r = d?.row && fromRow(d.row);
  if (r) mergeQueue([r], SB_MARK);
  return d || {};
}
// เจ้าหน้าที่: หนังสือที่ยื่นและเรื่องที่ผู้เช่าขอของคำขอหนึ่งรายการ (อ่านเมื่อเปิดดู ไม่เก็บในเครื่อง)
async function sbPapers(ref) {
  const sb = await sbInit(), [d, a] = await Promise.all([sb.from('booking_docs').select('*').eq('ref', ref).maybeSingle(), sb.from('booking_asks').select('*').eq('ref', ref).order('id', { ascending: false })]);
  return { doc: sbData(d), asks: sbData(a) || [] };
}
async function sbApprove(ref, train, notice, on = true) { return fromRow(sbData(await (await sbInit()).rpc('approve_booking', { p_ref: ref, p_train: train, p_notice: notice, p_on: on }))); }
async function sbDecline(ref, reply) { return fromRow(sbData(await (await sbInit()).rpc('decline_ask', { p_ref: ref, p_reply: reply }))); }
// งานของฝ่าย: อ่านเรื่องหนึ่งรายการ (ฐานข้อมูลส่งเฉพาะข้อมูลที่ฝ่ายนั้นใช้) และบันทึกผล ส่งเข้ากระบวนการ เรียกคืน → รายการที่อัปเดตแล้ว
async function sbUnitCase(ref) { return sbData(await (await sbInit()).rpc('unit_case', { p_ref: ref })); }
async function sbUnit(fn, args) { return fromRow(sbData(await (await sbInit()).rpc(fn, args))); }
async function sbMail(fn, args = {}) { return sbData(await (await sbInit()).rpc(fn, args)); }

// ---------- ตรวจการเชื่อมต่อ (อ่านอย่างเดียว ไม่แก้ข้อมูล) → [{ ok: true/false/null, name, detail }] ----------
async function sbDiagnose() {
  const out = [], add = (ok, name, detail = '') => out.push({ ok, name, detail });
  const fix = 'กรุณารัน supabase/schema.sql ใหม่ทั้งไฟล์ใน SQL Editor';
  add(SB_ON, 'ตั้งค่า url และ key ใน js/data.js', SB_ON ? `${new URL(SUPABASE.url).host} · ${SUPABASE.key.slice(0, 15)}…` : 'ยังไม่ได้ระบุ หรือระบุ secret key (ไม่อนุญาต)');
  if (!SB_ON) return out;
  let sb;
  try { sb = await withTimeout(sbInit(), 12000); add(true, 'โหลดไลบรารี Supabase'); }
  catch (e) { add(false, 'โหลดไลบรารี Supabase', e.message); return out; }
  const step = async (name, fn, hint) => {
    try { const d = await withTimeout(fn(), 12000); add(true, name, d || ''); }
    catch (e) { add(false, name, sbErr(e) + (hint ? ` → ${hint}` : '')); }
  };
  await step('อ่านค่าเว็บไซต์ (site_config)', async () => { const c = sbData(await sb.from('site_config').select('version').eq('id', 1).maybeSingle()); return c ? `รุ่นที่ ${c.version}` : 'ยังไม่มีข้อมูลค่าเว็บไซต์'; }, fix);
  add(!stationsStale(), 'รายชื่อสถานีในฐานข้อมูลตรงกับเว็บไซต์',
    stationsStale() ? 'ยังเป็นรุ่นเก่า → เข้าเมนู "สถานีและหลักกิโลเมตร" กด "ปรับปรุงรายชื่อสถานี" (มิฉะนั้นผู้เช่าจะไม่สามารถส่งคำขอที่ใช้สถานีใหม่ได้)' : `${STATIONS.filter(s => !s.hidden).length} สถานีที่เปิดให้เลือก`);
  { const v = await sbSchemaVer(); add(v === null ? null : v >= SCHEMA_VER, 'รุ่นโครงสร้างฐานข้อมูล', v === null ? 'ยังตรวจสอบไม่ได้' : v >= SCHEMA_VER ? `รุ่น ${v}` : `${v ? `รุ่น ${v}` : 'รุ่นเก่า'} ต้องการรุ่น ${SCHEMA_VER} → สำรองข้อมูลก่อน แล้ว${fix}`); }
  await step('อ่านคิวรถ (bookings)', async () => { const r = await sb.from('bookings').select('ref', { count: 'exact', head: true }); sbData(r); return `${r.count ?? 0} รายการ`; }, fix);
  await step('ช่องสถานีต้นทางและปลายทาง (bookings.ori, stn)', async () => { sbData(await sb.from('bookings').select('ori,stn').limit(1)); return 'พร้อมใช้งาน'; }, fix);
  await step('ข้อมูลผู้ติดต่อไม่เปิดเผยต่อบุคคลทั่วไป', async () => {
    const r = await sb.from('booking_contacts').select('ref').limit(1);
    if (sbStaff) { sbData(r); return 'เจ้าหน้าที่อ่านได้'; }
    if (!r.error && (r.data || []).length) throw new Error('บุคคลทั่วไปอ่านชื่อและหมายเลขโทรศัพท์ได้ — กรุณาตรวจสอบ RLS');
    return 'บุคคลทั่วไปอ่านไม่ได้';
  }, fix);
  // เรียกฟังก์ชันด้วยข้อมูลผิดโดยตั้งใจ: มีฟังก์ชันจะได้ข้อความ BAD_INPUT/BAD_RATING (ไม่มีอะไรถูกบันทึก)
  const probe = (name, call, expect) => step(name, async () => {
    const r = await call();
    if (r.error && expect.test(r.error.message)) return 'พร้อมใช้งาน';
    if (r.error) throw new Error(r.error.message);
    return 'พร้อมใช้งาน';
  }, fix);
  await probe('ฟังก์ชันส่งคำขอ (submit_request)', () => sb.rpc('submit_request', { p: { ref: 'x' } }), /BAD_INPUT/);
  await probe('ฟังก์ชันประเมินความพึงพอใจ (submit_rating)', () => sb.rpc('submit_rating', { p_ref: 'x', p_scores: [], p_overall: 0, p_comment: '' }), /BAD_RATING/);
  await step('รีวิวในหน้าลูกค้า (car_reviews)', async () => { sbData(await sb.rpc('car_reviews')); return 'พร้อมใช้งาน'; }, fix);
  await step('ตารางผลประเมิน (ratings)', async () => { sbData(await sb.rpc('has_rating', { p_ref: 'DEMO-0000' })); return 'พร้อมใช้งาน'; }, fix);
  await probe('ฟังก์ชันจัดการบัญชีเจ้าหน้าที่ (staff_list)', () => sb.rpc('staff_list'), /NOT_STAFF|NOT_ADMIN/);
  if (sbStaff) add(!!sbProfile?.role, 'ระดับเจ้าหน้าที่ (ผู้ดูแลระบบ / เจ้าหน้าที่)', sbProfile?.role ? 'พร้อมใช้งาน' : `ยังไม่มี → ${fix}`);
  await step('ประวัติการเข้าสู่ระบบ (login_log)', async () => {
    const r = await sb.from('login_log').select('email', { count: 'exact', head: true });
    if (r.error && !sbStaff && /permission denied/i.test(r.error.message)) return 'มีตาราง (ต้องเข้าสู่ระบบจึงจะเห็น)';
    sbData(r); return sbStaff ? `${r.count ?? 0} รายการ` : 'มีตาราง';
  }, fix);
  await step('ตัวนับผู้เข้าชมเว็บไซต์ (site_stats)', async () => {
    const r = await sb.from('site_stats').select('day', { count: 'exact', head: true });
    if (r.error && !sbStaff && /permission denied/i.test(r.error.message)) return 'มีตาราง (ต้องเข้าสู่ระบบจึงจะเห็น)';
    sbData(r); return 'พร้อมใช้งาน';
  }, fix);
  await step('ตารางปฏิทินงาน (staff_events)', async () => {
    const r = await sb.from('staff_events').select('id', { count: 'exact', head: true });
    if (r.error && !sbStaff && /permission denied/i.test(r.error.message)) return 'มีตาราง (ต้องเข้าสู่ระบบจึงจะเห็นงาน)';
    sbData(r); return sbStaff ? `${r.count ?? 0} งาน` : 'มีตาราง';
  }, fix);
  add(sbLiveOn ? true : null, 'การรับข้อมูลแบบเรียลไทม์ (Realtime)', sbLiveOn ? 'เชื่อมต่ออยู่' : 'ยังไม่เชื่อมต่อ (กรุณารอสักครู่แล้วตรวจสอบอีกครั้ง หรือตรวจสอบว่าเปิด Realtime ในโปรเจกต์แล้ว)');
  add(sbUser ? sbStaff : null, 'สิทธิ์เจ้าหน้าที่', !sbUser ? 'ยังไม่ได้เข้าสู่ระบบ' : sbStaff ? `${staffWho()} (${staffLogin()}) เป็นเจ้าหน้าที่` : `${staffLogin()} ยังไม่อยู่ในตาราง staff`);
  if (sbStaff) add(!!sbProfile, 'ชื่อและรหัสพนักงานของบัญชีนี้ (staff_me)', sbProfile ? `${sbProfile.name || '-'} · ${sbProfile.login}` : `ยังอ่านไม่ได้ → ${fix}`);
  return out;
}
async function sbContactOf(ref) {
  const sb = await sbInit();
  let r = await sb.from('booking_contacts').select(hasOnline() ? 'ref,name,org,phone,msg,email' : 'ref,name,org,phone,msg').eq('ref', ref);
  if (r.error) r = await sb.from('booking_contacts').select('ref,name,org,phone').eq('ref', ref);   // ฐานข้อมูลรุ่นเก่ายังไม่มีคอลัมน์ msg
  if (!r.error) mergeContacts(r.data || []);
}

// เจ้าหน้าที่: ฟังปฏิทินงานและผลประเมินใหม่ (ช่องแยก ถ้ายังไม่ได้รัน schema.sql ใหม่ ช่องหลักของคิวยังทำงานปกติ)
let sbStaffCh = null;
function sbLiveStaff(onChange) {
  if (!sbClient) return;
  if (sbStaffCh) { sbClient.removeChannel(sbStaffCh); sbStaffCh = null; }
  if (!sbStaff) return;
  sbStaffCh = sbClient.channel('charter-staff')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_events' }, p => {
      if (p.eventType === 'DELETE') { const id = p.old?.id; if (!id) return; EVENTS = EVENTS.filter(x => x.id !== id); return onChange('events'); }
      const e = cleanEvent(p.new); if (!e || evGone.has(e.id)) return;
      EVENTS = [...EVENTS.filter(x => x.id !== e.id), e];
      onChange('events', e);
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ratings' }, p => onChange('ratings', p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_threads' }, p => onChange('chatThread', p.eventType === 'DELETE' ? { id: p.old?.id, deleted: true } : p.new))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, p => onChange('chatMsg', p.new))
    .subscribe();
}

// ฟังการเปลี่ยนแปลงแบบเรียลไทม์ → onChange(ชนิด, รายการ, รายการเดิมในเครื่อง)
//   bookings = คิวเปลี่ยน · config = ค่าเว็บเปลี่ยน (mine = เราเพิ่งบันทึกเอง) · resync = ต่อใหม่หลังสัญญาณหลุด
let sbLiveCh = null;
function sbLive(onChange) {
  if (!sbClient) return;
  let first = true;
  if (sbLiveCh) sbClient.removeChannel(sbLiveCh);
  sbLiveCh = sbClient.channel('charter-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, async p => {
      if (p.eventType === 'DELETE') {   // ลบในฐานข้อมูล → ลบจากเครื่องนี้ (ข่าวการลบมีแค่เลขอ้างอิง)
        const ref = p.old?.ref; if (!ref) return;
        save(load().filter(q => q.ref !== ref || !q.sb));
        return onChange('bookings', { ref, deleted: true });
      }
      const r = fromRow(p.new); if (!r) return;
      const was = findRef(r.ref);
      mergeQueue([r], SB_MARK);
      if (sbStaff && !was?.name) await sbContactOf(r.ref);
      if (sbStaff && was?.st !== r.st) await sbCheckOf(r.ref);
      onChange('bookings', r, was);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'site_config' }, p => {
      if (!p.new || typeof p.new.version !== 'number' || p.new.version <= cfgVersion && !sbSaving) return;
      const mine = sbSaving || p.new.version === cfgVersion;
      cfgVersion = Math.max(cfgVersion, p.new.version); applyConfig(p.new.data);
      onChange('config', { mine });
    })
    .subscribe(status => {
      const on = status === 'SUBSCRIBED';
      sbLiveOn = on;
      // สัญญาณหลุดแล้วกลับมา หรือรอบแรกดึงข้อมูลไม่สำเร็จ: ดึงอีกครั้ง (ไม่ขึ้น "อัปเดตสด" จนกว่าจะได้ข้อมูลจริง)
      if (on && (!first || lastSync.source === 'sberr')) syncAll().then(info => { showSync(info); onChange('resync'); });
      if (on) first = false;
      if (on && lastSync.source !== 'sberr') lastSync = { source: 'live', time: nowText() };
      else if (!on && lastSync.source === 'live') lastSync = { ...lastSync, source: 'sb' };
      showSync(lastSync);
    });
}
