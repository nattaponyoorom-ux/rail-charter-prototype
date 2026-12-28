// =====================================================================
//  ฟังก์ชันกลางที่ทุกหน้าใช้ร่วมกัน
// =====================================================================

// ---------- เมนู — เพิ่ม/ลบเมนูที่นี่ ----------
// [ลิงก์, ไอคอน, ชื่อ, คำอธิบาย]
const MENU = {
  service: [
    ['cars.html', 'train', 'ประเภทรถ', 'ภาพตู้ สิ่งอำนวยความสะดวก อัตราค่าเช่า'],
    ['quote.html', 'check', 'ตรวจคิวและราคา', 'ทราบสถานะว่างหรือเต็ม พร้อมใบประเมิน'],
    ['track.html', 'search', 'ติดตามสถานะ', 'ค้นหาด้วยเลขอ้างอิงหรือ QR'],
  ],
  plan: [
    ['places.html', 'map', 'สถานที่ท่องเที่ยวตามเส้นทาง', 'จุดหมายและราคาเริ่มต้น'],
    ['info.html#rules', 'file', 'เงื่อนไขการเช่า', 'มัดจำ ยกเลิก เปลี่ยนแปลง'],
    ['info.html#faq', 'help', 'คำถามที่พบบ่อย', 'คำตอบสำหรับข้อสงสัยทั่วไป'],
  ],
  info: [
    ['info.html#contact', 'phone', 'ติดต่อเจ้าหน้าที่', 'ที่อยู่ หมายเลขโทรศัพท์ ช่องทางยื่นหนังสือ'],
    ['about.html', 'book', 'เกี่ยวกับโครงงาน', 'ที่มา ยุทธศาสตร์ หลักการออกแบบ'],
    ['staff.html', 'shield', 'สำหรับเจ้าหน้าที่', 'จัดคิว ตรวจใบประเมิน ปรับปรุงข้อมูล'],
  ],
};
// แถบล่างบนมือถือ (ช่องกลางคือปุ่มใหญ่)
const PILLBAR = [['index.html', 'home', 'หน้าแรก'], ['cars.html', 'train', 'รถ'], ['quote.html', 'plus', 'ขอเช่า'], ['track.html', 'search', 'ติดตาม'], ['info.html', 'help', 'ข้อมูล']];

// ท้ายเว็บ: ปุ่มไอคอน 4 ปุ่มใต้ชื่อเว็บ และคอลัมน์ลิงก์
const FOOTQUICK = [['info.html#contact', 'phone', 'ติดต่อเจ้าหน้าที่'], ['quote.html', 'calendar', 'ตรวจคิวและราคา'], ['track.html', 'qr', 'ติดตามสถานะ'], ['info.html#faq', 'help', 'คำถามที่พบบ่อย']];
const footCol = (head, links, more = '') => `<div><h2>${head}</h2>${links.map(([h, , t]) => `<a href="${h}">${t}</a>`).join('')}${more}</div>`;

// ---------- ตัวช่วย ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const LOC = () => (window.I18N && I18N.loc) || 'th-TH';   // รูปแบบวันที่ตามภาษาที่เลือก (js/lang.js)
// เครื่องหมายถูกวาดเองพร้อมเศษกระดาษสีกระจายออก (ใช้ตอนส่งคำขอสำเร็จ/ส่งผลประเมินแล้ว) · play=false แสดงสภาพสุดท้ายโดยไม่เล่น
const okBurst = (play = true) => `<span class="okanim${play ? ' play' : ''}" aria-hidden="true"><svg viewBox="0 0 96 96"><circle class="ring" cx="48" cy="48" r="40"/><circle class="disc" cx="48" cy="48" r="27"/><path class="tk" d="M37 49l8 8 15-17"/></svg>${
  ['#17497D', '#047857', '#F59E0B', '#DB2777', '#2563EB', '#B91C1C'].flatMap((c, k) => [0, 1].map(j => `<i style="--a:${(k * 60 + j * 30 + 10)}deg;--c:${c};--d:${(j * 40)}ms"></i>`)).join('')}</span>`;
// จำนวนเงิน วันที่ และเบอร์โทรใช้ช่องว่างแบบไม่ตัดบรรทัด (nbsp) ตัวเลขจึงไม่หลุดจากหน่วยหรือชื่อเดือนบนมือถือ
const nbsp = s => String(s).replace(/ /g, '\u00a0'), plain = s => String(s).replace(/\u00a0/g, ' ');   // plain = ก่อนส่งออกเป็นข้อความล้วน (LINE คัดลอก ปฏิทิน)
const baht = n => nbsp(Number(n).toLocaleString('th-TH') + ' บาท');
const telText = () => nbsp(SITE.phone);
// ผู้ใช้ตั้ง "ลดการเคลื่อนไหว" ไว้ในเครื่อง
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => new Date(s + 'T00:00');
const thDate = s => nbsp(toDate(s).toLocaleDateString(LOC(), { dateStyle: 'long' }));
const thShort = s => nbsp(toDate(s).toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: '2-digit' }));   // 11 ธ.ค. 69
const nowText = () => new Date().toLocaleString(LOC(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });
// ภาพ: ลิงก์เต็ม / ภาพที่มากับเว็บ (img/...) / ภาพที่อัปโหลดจากหลังบ้าน (images/...) อ่านตรงจาก repo จึงขึ้นทันที / ชื่อไฟล์บนเว็บการรถไฟฯ
// รูปรถมีรุ่นเล็ก WebP ใน photos/cars (img/cars/ชุด/1.jpg → photos/cars/ชุด-1-640.webp สำหรับการ์ดและสไลด์ · -200.webp สำหรับรูปย่อ) · รูปอื่นใช้ไฟล์เดียว
const smallImg = f => /^photos\/cars\/[\w-]+\.jpg$/.test(f) ? f.replace(/\.jpg$/, '-640.webp') : f.replace(/^img\/cars\/([a-z-]+)\/(\d+)\.jpg$|^.*$/s, (_, d, n) => d ? `photos/cars/${d}-${n}-640.webp` : '');
const thumbImg = f => smallImg(f).replace('-640.webp', '-200.webp') || imgUrl(f);
const imgSet = (f, sizes) => smallImg(f) ? ` srcset="${smallImg(f)} 640w, ${f} 1280w" sizes="${sizes}"` : '';
const imgUrl = f => /^(https?:|data:|img\/|photos\/)/.test(f) ? f
  : f.includes('/') ?`https://raw.githubusercontent.com/${GITHUB.owner}/${GITHUB.repo}/${GITHUB.branch}/${f}`
  : SITE.img + f;
// คำถามพบบ่อย: ตัวเลขที่เจ้าหน้าที่แก้ได้ (มัดจำ, เวลารอ) ใช้ค่าปัจจุบันจาก RULES
const faqNow = (list = FAQ) => list.map(([q, a]) => [q, (ONLINE.on ? a.replace('ยื่นหนังสือขอเช่าฉบับจริงพร้อมเงินมัดจำ', `ยื่นหนังสือขอเช่า${ONLINE.pay ? 'และชำระเงินมัดจำ (ทดลอง) ' : ''}ในหน้าติดตามสถานะ`) : a).replace('เงินมัดจำ 50%', `เงินมัดจำ ${RULES.depositPct}%`).replace('ไม่คิดค่าบริการ 24 ชั่วโมง', `ไม่คิดค่าบริการ ${RULES.waitHours} ชั่วโมง`)]);
// คำถามทั้งหมดที่น้องรางใช้ตอบ: ที่แสดงบนหน้าเว็บ + คำถามอื่น + เรื่องที่ตัวเลขมาจาก RULES
const faqAll = () => { const R = RULES; return [...faqNow(), ...faqNow(FAQ_BOT),
  ...(R.replyDays ? [['หลังส่งคำขอ จะได้รับคำตอบเมื่อใด', `เจ้าหน้าที่จะตรวจสอบรถว่าง แล้วยืนยันหรือแจ้งว่าไม่สามารถยืนยันได้ ภายใน ${R.replyDays} วันทำการ นับจากวันที่ส่งคำขอ ตรวจสอบสถานะได้ที่หน้าติดตามสถานะ`]] : []),
  ['หากมีผู้ขอรถเดียวกันในวันเดียวกัน ผู้ใดได้คิวก่อน', `เจ้าหน้าที่พิจารณา${orderText()} และโทรศัพท์ยืนยันกับผู้เช่าก่อนยืนยันคิว หากรถเต็มแล้ว คำขอจะอยู่ในคิวสำรอง เมื่อมีรถว่าง เจ้าหน้าที่จะติดต่อตามลำดับ กรุณาตอบกลับภายใน ${R.offerDays} วันทำการ ตรวจสอบลำดับได้ที่หน้าติดตามสถานะ`],
  ['หากต้องการเลื่อนหรือยกเลิกการเดินทาง ต้องดำเนินการอย่างไร', `${ONLINE.on ? 'ส่งเรื่องในหน้าติดตามสถานะ' : 'แจ้งเป็นลายลักษณ์อักษร'}อย่างน้อย ${R.cancelDays} วันก่อนเดินทาง เลื่อนหรือเปลี่ยนได้ 1 ครั้ง ค่าธรรมเนียม ${baht(R.changeFee)} ต่อคัน ส่วนการยกเลิกคิดค่าธรรมเนียม ${R.cancelPct}% ของค่าเช่า (ไม่ต่ำกว่าคันละ ${baht(R.cancelMin)})`],
  ['หากลืมเลขอ้างอิง ต้องดำเนินการอย่างไร', `เครื่องที่ใช้ส่งคำขอจะมีรายการคำขอในหน้าติดตามสถานะ หากใช้เครื่องอื่น กรุณาติดต่อเจ้าหน้าที่ โทร. ${telText()} พร้อมแจ้งชื่อ หมายเลขโทรศัพท์ และวันเดินทาง`],
]; };
// หัวเว็บหน้าแรก: ใช้ทั้งหน้าแรกและภาพตัวอย่างในหลังบ้าน จึงหน้าตาเหมือนกันเสมอ
const heroTitle = h => `${esc(h.t1)}${h.t2 ? `<br><span>${esc(h.t2)}</span>` : ''}`;
const heroStats = () => [[shownCars().length, 'ประเภทรถให้เช่า'], [new Set(shownStations().map(s => s.name)).size, 'สถานีปลายทาง'], [RULES.leadWorkdays, 'วันทำการ ยื่นล่วงหน้า']]
  .map(([n, t]) => `<div><b class="grad-text">${n}</b>${t}</div>`).join('');
const shownCars = () => CARS.map((c, i) => [c, i]).filter(([c]) => !c.hidden);   // [รถ, ลำดับเดิม] เฉพาะที่เปิดให้เช่า
// ตราโรงเรียน (โลโก้ข้างชื่อเว็บ)
const MARK = (s = 34, alt = '') => `<img class="mark" src="${esc(SITE.schoolLogo)}" alt="${esc(alt)}" width="${s}" height="${s}" style="width:${s}px;height:${s}px">`;
const startPrice = C => { const p = (C.daily ? [C.rates.near[0], C.rates.far[0]] : C.rates.near.concat(C.rates.far)).filter(n => n > 0); return p.length ? Math.min(...p) : null; };
// ---------- สถานีและระยะทาง ----------
// หาสถานีตามชื่อ (รวมชื่อเดิมก่อนเปลี่ยนชื่อ aka เพื่อให้คำขอเก่ายังคิดระยะได้)
const stationOf = name => STATIONS.find(s => s.name === name) || STATIONS.find(s => s.aka?.includes(name));
// ช่วงอัตรา: ตามหลักกิโล · สถานีจากค่าเว็บรุ่นเดิมที่ยังไม่ใส่หลักกิโล ใช้ช่วงเดิม (far)
//   bandOf ใช้จัดกลุ่มสถานีในฐานข้อมูลด้วย ★ ห้ามเปลี่ยนเกณฑ์ · ราคาใช้ fareBand(รถ, สถานี)
//     รถเหมารายวัน (daily): นับระยะไป-กลับรวม · รถพ่วงขบวนประจำ: ตารางของการรถไฟฯ จัดชุมพรลงไปทางใต้ไว้ช่วงที่สอง แม้หลักกิโลไม่ถึง 501
const fareBand = (C, s) => C?.daily ? (s.km == null ? 'far' : s.km * 2 > FARE_KM ? 'far' : 'near')
  : s.line === 2 && s.km != null && s.km >= (stationOf('ชุมพร')?.km ?? FARE_KM) ? 'far' : bandOf(s);
const bandOf = s => s.km == null ? (s.far ? 'far' : 'near') : s.km > FARE_KM ? 'far' : 'near';
const kmText = km => km == null ? '' : `${Number(km).toLocaleString('th-TH', { maximumFractionDigits: 2 })}\u00a0กม.`;
// เรียงตามสาย แล้วตามลำดับในสมุดรหัส (ord) · สถานีที่เพิ่มเองต่อท้ายสาย
const byLine = (a, b) => a.line - b.line || (a.ord ?? 1e9) - (b.ord ?? 1e9) || (a.km ?? 1e9) - (b.km ?? 1e9) || a.name.localeCompare(b.name, 'th');
// สถานีที่ลูกค้าเลือกได้ เรียงตามสายและลำดับในสมุดรหัส
const shownStations = () => STATIONS.filter(s => !s.hidden).sort(byLine);
// เลขกลุ่มที่เก็บในคำขอ (ฐานข้อมูลใช้ตรวจว่าสถานีมีจริง)
const destCode = stn => Math.max(0, DESTS.findIndex(d => !d.hidden && d.stations.includes(stn)));
// ฐานข้อมูลรู้จักสถานีนี้แล้วหรือยัง (ใช้ Supabase: รายชื่อสถานีในฐานข้อมูลอาจยังเป็นรุ่นเก่า จนกว่าเจ้าหน้าที่จะอัปเดต)
const dbKnows = stn => DESTS.some(d => !d.hidden && d.stations.includes(stn));
// ชื่อปลายทางของคำขอ = สถานีที่เลือก (คำขอเก่าที่ยังไม่มีการเลือกสถานี แสดงทั้งกลุ่มเดิม)
const destName = q => q.stn || OLD_GROUPS[q.dest]?.join(', ') || '';
// สถานีต้นทาง: ว่าง (คำขอเก่า) = กรุงเทพ · สถานีในกรุงเทพไม่มีผลต่อราคา
const oriName = q => q.ori || ORIGIN_BKK[0];
const isBkk = s => !s || ORIGIN_BKK.includes(s) || s === 'สถานีกลางกรุงเทพอภิวัฒน์';
const sName = n => /^สถานี/.test(n) ? String(n) : 'สถานี' + n;   // กันคำว่า "สถานีสถานี…" เมื่อชื่อในสมุดรหัสมีคำนำหน้าอยู่แล้ว
const BOOK_AHEAD_DAYS = 400;   // ฐานข้อมูลรับคำขอล่วงหน้าไม่เกินนี้
const routeName = q => `${oriName(q)} – ${destName(q)}`;
// ระยะคิดค่าเช่า: สถานีปลายทาง และต้นทางนอกกรุงเทพ ใช้จุดที่ไกลกว่า (ข้อ 43 ก.(4) คิดจากสถานีกรุงเทพ)
//   → { band, km } (km = null เมื่อไม่รู้หลักกิโลแน่ชัด) หรือ null เมื่อไม่พบสถานี
function fareOf(q) {
  const pts = q.stn ? [stationOf(q.stn)] : (OLD_GROUPS[q.dest] || []).map(stationOf).filter(Boolean);
  if (!isBkk(q.ori)) pts.push(stationOf(q.ori));
  if (!pts.length || pts.some(p => !p)) return null;
  const km = q.stn && pts.every(p => p.km != null) ? Math.max(...pts.map(p => p.km)) : null;
  const C = CARS[q.car];
  return { band: pts.some(p => fareBand(C, p) === 'far') ? 'far' : 'near', km, daily: !!C?.daily };
}
const fareText = q => { const f = fareOf(q); return !f ? '' : `${f.km == null ? '' : f.daily ? `ระยะไป-กลับรวม ${kmText(f.km * 2)} · ` : `ระยะคิดค่าเช่า ${kmText(f.km)} · `}อัตราช่วง ${BAND_NAME[f.band]}${!f.daily && f.band === 'far' && f.km != null && f.km <= FARE_KM ? ' (ตามตารางของการรถไฟฯ สำหรับชุมพรลงไปทางใต้)' : ''}`; };
// ข้อความแจ้งผล · kind: ไม่ใส่ = สำเร็จ, 'info' = แจ้งให้ทราบ, true = ผิดพลาด
//   เรื่องเดียวกัน (key เดียวกัน) แทนที่กัน: ผลของสิ่งที่กดมี 1 กล่อง เหตุการณ์สด (key 'live') มี 1 กล่อง ข้อผิดพลาดไม่เกิน 2 · รวมไม่เกิน 3
function toastDrop(t) {
  const back = t.contains(document.activeElement) && t.parentNode?.from; t.remove();
  if (back) (back.isConnected ? back : document.getElementById('main'))?.focus({ preventScroll: true });   // ปิดด้วยแป้นพิมพ์แล้วกลับไปที่เดิม
}
function toast(msg, kind, key = '', act) {   // act = { label, run, ms } ปุ่มในข้อความ เช่น เลิกทำ (js/micro.js)
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.append(box); }
  const bad = kind === true, k = key || (bad ? String(msg) : 'done'), same = [...box.children].find(e => e.dataset.k === k);
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : kind === 'info' ? ' info' : '') + (same ? ' again' : ''); t.dataset.k = k; t.setAttribute('role', bad ? 'alert' : 'status');
  t.innerHTML = `<span class="toast-ic">${ic(bad ? 'alert' : kind === 'info' ? 'bell' : 'ok', 20)}</span><span class="toast-msg">${esc(msg)}</span>${act ? `<button type="button" class="toast-act">${act.label}</button>` : ''}<button type="button" class="toast-x" aria-label="ปิด">${ic('x', 18)}</button>`;
  t.onclick = e => { if (act && !e.target.closest('button')) return; toastDrop(t); if (e.target.closest('.toast-act')) act.run(); };
  t.addEventListener('focusin', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) box.from = e.relatedTarget; });
  if (same) { const on = same.contains(document.activeElement); same.replaceWith(t); if (on) t.querySelector('button').focus({ preventScroll: true }); } else box.append(t);
  const errs = box.querySelectorAll('.toast.bad'); if (errs.length > 2) toastDrop(errs[0]);
  if (box.children.length > 3) toastDrop([...box.children].find(e => e !== t && !e.classList.contains('bad')));
  const end = () => { if (t.matches(':hover, :focus-within')) setTimeout(end, 2000); else t.remove(); };   // กำลังชี้หรืออยู่ที่ปุ่มปิด: ยังไม่หาย
  setTimeout(end, act ? act.ms : bad ? 10000 : Math.min(9000, 3500 + String(msg).length * 40));
  return t;
}
const toastOff = key => document.querySelectorAll('#toasts .toast').forEach(e => { if (e.dataset.k === key) toastDrop(e); });   // ทำถูกต้องแล้ว ไม่ต้องเตือนเรื่องเดิมต่อ

// คัดลอกแล้ว: บอกผลที่ปุ่มที่กด 2 วินาทีแล้วกลับเป็นข้อความเดิม (ไม่มีข้อความลอยทับเนื้อหา) · โปรแกรมอ่านหน้าจออ่านจาก #sayLive
const copiedEnd = new WeakMap();   // ปุ่ม → คืนข้อความเดิมทันที (กดซ้ำระหว่างที่ยังแสดงผลอยู่ js/micro.js)
function copied(b, text = 'คัดลอกลิงก์แล้ว') {
  let live = document.getElementById('sayLive');
  if (!live) { live = document.createElement('span'); live.id = 'sayLive'; live.className = 'sronly'; live.setAttribute('role', 'status'); document.body.append(live); }
  live.textContent = ''; setTimeout(() => { live.textContent = text; }, 60);
  if (!b || b.classList.contains('copied')) return;
  const was = b.innerHTML; b.style.minWidth = b.offsetWidth + 'px'; b.classList.add('copied'); b.innerHTML = `${ic('ok', 16)} ${text}`;
  const end = () => { clearTimeout(tm); copiedEnd.delete(b); b.classList.remove('copied'); b.style.minWidth = ''; b.innerHTML = was; }, tm = setTimeout(end, 2000); copiedEnd.set(b, end);
}

// คลื่นจากจุดที่กดบนปุ่ม (ภาพพื้นหลังของปุ่มเอง ไม่เพิ่มอะไรในหน้า) · สไตล์อยู่ที่ .btn.wave
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.btn'); if (!b || b.disabled || e.button || b.classList.contains('okbtn') || calm()) return;
  const r = b.getBoundingClientRect(); b.classList.remove('wave'); void b.offsetWidth;
  b.style.setProperty('--rx', e.clientX - r.left + 'px'); b.style.setProperty('--ry', e.clientY - r.top + 'px'); b.classList.add('wave');
  b.addEventListener('animationend', x => { if (x.animationName === 'wave') b.classList.remove('wave'); }, { once: true });
}, { passive: true });

// ---------- ที่เก็บข้อมูลในเครื่อง ----------
const KEY = 'charterDemo.v3';
let memory = [];
function load() { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a.filter(q => q && typeof q === 'object') : memory; } catch { return memory; } }   // ค่าในเครื่องเสีย → ใช้ค่าเริ่มต้น ไม่ให้หน้าพังถาวร
function save(list) { memory = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} }
// สิ่งที่คนพิมพ์จริง: เลขไทย ตัวเลขเต็มความกว้าง เว้นวรรค ขีดสั้น/ขีดยาว วงเล็บ → แปลงให้ก่อนตรวจ
const asciiText = v => String(v ?? '').normalize('NFKC').replace(/[๐-๙]/g, c => c.charCodeAt(0) - 0x0E50);
// เบอร์โทร → ตัวเลขล้วน 9–10 หลัก (+66 = 0) · ไม่ใช่เบอร์ = ''
const normPhone = v => {
  const s = asciiText(v).replace(/[\s\-.()‐-―]/g, '').replace(/^(\+|00)660?(?=\d{8,9}$)/, '0').replace(/^66(?=\d{9}$)/, '0');
  return /^0(?:[2-57]\d{7}|[6-9]\d{8})$/.test(s) ? s : '';   // บ้าน 9 หลัก (02-05, 07) · มือถือ 10 หลัก (06-09) ต้องขึ้นต้นด้วย 0
};
// หมายเลขที่รูปแบบถูกแต่เป็นเลขเดียวกันทั้งหมด (0999999999): ไม่รับจากหน้าเว็บ (ฐานข้อมูลตรวจซ้ำ: BAD_TEL) · เจ้าหน้าที่รับแทนได้
const fakePhone = p => /^0(\d)\1+$/.test(p);
// อีเมล 1 ที่อยู่ (กติกาเดียวกับ submit_request ใน supabase/schema.sql)
const okEmail = v => v.length <= 120 && /^[A-Za-z0-9._%+-]{1,64}@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/.test(v);
const telError = v => { const p = normPhone(v); return !p ? 'กรุณากรอกหมายเลขโทรศัพท์ 9–10 หลัก' : fakePhone(p) ? 'กรุณากรอกหมายเลขโทรศัพท์ที่ใช้ติดต่อได้จริง' : ''; };
// เลขอ้างอิง → DEMO-XXXXXX (ไม่พิมพ์ DEMO ก็ได้ ตัวเล็กก็ได้) · รูปแบบอื่นคืนตามที่พิมพ์
const normRef = v => {
  const u = String(v).match(/[?&#]ref=([A-Za-z0-9_-]+)/i); if (u) v = u[1];   // วางลิงก์ติดตามทั้งเส้นลงช่องได้
  const raw = asciiText(v).trim().toUpperCase(), s = raw.replace(/[^A-Z0-9]/g, '');
  const m = s.match(/^DEMO([A-Z0-9]{4,8})$/) || s.match(/^([A-Z0-9]{6})$/);   // ไม่มี DEMO นำหน้า = ต้องครบ 6 ตัว ไม่เดาจากข้อความอื่น
  return m ? 'DEMO-' + m[1] : raw;
};
const findRef = ref => { const r = normRef(ref); return load().find(q => q.ref === r); };

// ---------- วันทำการ ----------
const isHoliday = d => HOLIDAYS.fixed.includes(iso(d).slice(5)) || HOLIDAYS.yearly.includes(iso(d)) || HOLIDAYS.extra.includes(iso(d));
const isWorkday = d => d.getDay() % 6 !== 0 && !isHoliday(d);
const isWeekend = s => toDate(s).getDay() % 6 === 0;
// วันนี้ตามเวลาประเทศไทยเสมอ (ฐานข้อมูลใช้เวลากรุงเทพ ผู้ใช้อยู่ต่างประเทศก็เห็นวันเดียวกัน)
const BKK_DAY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' });
function today() { return toDate(BKK_DAY.format(new Date())); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function workdaysBetween(from, to) { let n = 0; for (let d = addDays(from, 1); d < to; d = addDays(d, 1)) if (isWorkday(d)) n++; return n; }
// หนังสือยื่นได้เฉพาะวันทำการ: วันนี้เป็นวันหยุดให้เริ่มนับจากวันทำการถัดไป · กำหนดยื่นที่ตกวันหยุดเลื่อนมาเป็นวันทำการก่อนหน้า
// วันทำการที่ n นับจากวัน d (ไม่นับวัน d เอง)
function addWorkdays(d, n) { let x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); while (n > 0) { x = addDays(x, 1); if (isWorkday(x)) n--; } return x; }
// กำหนดที่เจ้าหน้าที่ควรตอบคำขอที่ยังรอยืนยัน = วันที่ส่ง + RULES.replyDays วันทำการ · ไม่รู้เวลาส่ง หรือปิดเป้าหมาย (0) = null
// ชำระส่วนที่เหลือภายใน = payDays วันทำการหลังวันที่ได้รับอนุมัติ (ไม่ช้ากว่าวันเดินทาง) · ยังไม่บันทึกการอนุมัติ = ว่าง
const apprDue = q => { if (!q.appr) return ''; const d = iso(addWorkdays(toDate(BKK_DAY.format(new Date(q.appr))), RULES.payDays)); return d > q.date ? q.date : d; };
function replyBy(q) {
  if (!RULES.replyDays || !q || q.st !== 0 || !q.at || q.wait) return null;   // ผู้เช่าขอรอคิวสำรองแล้ว = ได้รับคำตอบแล้ว ไม่นับว่าเกินกำหนด
  const t = new Date(q.at);
  return isNaN(t) ? null : addWorkdays(toDate(BKK_DAY.format(t)), RULES.replyDays);
}
const replyLate = q => { const by = replyBy(q); return !!by && by < today(); };
function firstBookable() { let s = today(); while (!isWorkday(s)) s = addDays(s, 1); let d = s; while (workdaysBetween(s, d) < RULES.leadWorkdays) d = addDays(d, 1); const tm = addDays(today(), 1); return d < tm ? tm : d; }   // อย่างน้อยพรุ่งนี้ (ฐานข้อมูลไม่รับคำขอวันเดินทางเป็นวันนี้)
function submitDeadline(s) { let d = addDays(toDate(s), -1); while (workdaysBetween(d, toDate(s)) < RULES.leadWorkdays) d = addDays(d, -1); while (!isWorkday(d)) d = addDays(d, -1); return iso(d); }
// กำหนดวันและเงินของคำขอ ใช้ร่วมกันในใบประเมิน หน้าติดตาม และไฟล์ปฏิทิน (.ics): ยื่นหนังสือ+มัดจำ ชำระที่เหลือ ยกเลิก ขอเลื่อน
// ขอเลื่อนต้องแจ้งเป็นหนังสือในวันทำการ: กำหนดตรงวันหยุดให้นับวันทำการก่อนหน้า
// มัดจำที่รับไว้แล้ว = คิดจากราคาตอนรับมัดจำ (ปรับราคาภายหลังไม่เปลี่ยนเงินที่จ่ายไปแล้ว) · ยังไม่รับ หรือประวัติไม่มี = null
function paidDeposit(q) {
  if (!(q.st >= 2)) return null;
  const L = q.log || []; let at = -1;
  L.forEach((l, i) => { if (l.st === 2 && !l.adj && !l.move && !l.undo) at = i; });
  if (at < 0) return null;
  const adj = L.slice(at + 1).find(l => l.adj);
  return Math.round((adj ? adj.adj[0] : q.price) * RULES.depositPct / 100);
}
// วันเดินทางกระชั้น: กำหนดยื่นหนังสือมาถึงก่อนหรือพร้อมกำหนดที่เจ้าหน้าที่ตอบคำขอ → ต้องโทร ไม่ใช่รอ
const tightDate = q => submitDeadline(q.date) <= iso(addWorkdays(today(), RULES.replyDays || 0));
const tightText = q => `<b>วันเดินทางนี้กระชั้นชิด</b> ต้องยื่นหนังสือภายใน ${thDate(submitDeadline(q.date))} กรุณาโทรศัพท์ติดต่อเจ้าหน้าที่ ${officeTel()} ทันทีหลังส่งคำขอ โดยไม่ต้องรอการตอบกลับ`;
function termsOf(q) {
  const deposit = paidDeposit(q) ?? Math.round(q.price * RULES.depositPct / 100), cancelBy = iso(addDays(toDate(q.date), -RULES.cancelDays));
  let changeBy = toDate(cancelBy); while (!isWorkday(changeBy)) changeBy = addDays(changeBy, -1);
  return { deposit, balance: q.price - deposit, due: submitDeadline(q.date), cancelBy, changeBy: iso(changeBy),
    fee: Math.min(q.price, Math.max(Math.round(q.price * RULES.cancelPct / 100), RULES.cancelMin)) };
}

// ---------- ราคาและคิว ----------
// ค่าเช่า: เที่ยวเดียวใช้อัตราของวันเดินทาง
// ไป-กลับ: ขาไปใช้อัตราของวันไป ขากลับใช้อัตราของวันกลับ ขาละครึ่งหนึ่งของราคาไป-กลับ (โทรพิมพ์ อดส. ที่ 5006)
//   เช่น ไปวันเสาร์ 54,000÷2 = 27,000 + กลับวันจันทร์ 43,200÷2 = 21,600 → 48,600 · ปัดขึ้นเป็นหลักร้อย (ข้อ 43 ก.(5))
// ระยะ: หลักกิโลของสถานีปลายทาง (ต้นทางนอกกรุงเทพใช้จุดที่ไกลกว่า) → เลือกช่วงอัตรา (fareOf)
// q = คำขอ { car, stn, dest, ori, date, trip, back } · รถที่ไม่ให้บริการสถานีต้นทางหรือปลายทาง (noStn) ไม่มีราคา
function serves(q) {
  const off = CARS[q.car]?.noStn || [], now = n => stationOf(n)?.name ?? n;
  if (q.stn ? off.includes(now(q.stn)) : OLD_GROUPS[q.dest]?.every(n => off.includes(n))) return false;
  return isBkk(q.ori) || !off.includes(now(q.ori));
}
function legsOf(q) {
  const C = CARS[q.car], f = fareOf(q);
  if (!C || !f || !serves(q)) return null;
  const r = C.rates[f.band], k = d => isWeekend(d) ? 2 : 0;
  if (C.daily) return r[0] > 0 ? [r[0] * (nights(q) + 1)] : null;   // เหมาทั้งขบวน: บาทต่อวัน × จำนวนวันตั้งแต่วันไปถึงวันกลับ (เที่ยวเดียวราคาเท่ากัน)
  if (!+q.trip) return r[k(q.date)] > 0 ? [r[k(q.date)]] : null;   // 0 = ยังไม่มีอัตรา
  const a = r[k(q.date) + 1], b = r[k(q.back || q.date) + 1];
  return a > 0 && b > 0 ? [Math.ceil(a / 200) * 100, Math.ceil(b / 200) * 100] : null;
}
// ราคาที่เจ้าหน้าที่ปรับเอง: ประวัติ (log) รายการล่าสุดที่มี adj = [ราคาเดิม, ราคาใหม่] และราคาปัจจุบันยังเท่ากับราคาที่ปรับไว้ แต่ไม่ตรงตารางอัตรา
function priceAdj(q) {
  const a = [...(q.log || [])].reverse().find(l => l.adj);
  return a && a.adj[1] === q.price && q.price !== priceOf(q) ? { from: a.adj[0], to: a.adj[1], quote: a.q } : null;
}
// ข้อความรายการในประวัติ (สถานะ หรือการปรับราคา)
const logText = l => l.move ? `เลื่อนวันเดินทาง ${thShort(l.move[0])} → ${thShort(l.move[1])}${l.adj ? ` ค่าเช่า ${baht(l.adj[0])} → ${baht(l.adj[1])}` : ''}` : l.adj ? `เจ้าหน้าที่ปรับราคา ${baht(l.adj[0])} → ${baht(l.adj[1])}` : statusName(l.st);
function priceOf(q) {
  const l = legsOf(q);
  return l ? l.reduce((s, n) => s + n, 0) : null;
}
const lastDay = q => q.trip && q.back ? q.back : q.date;           // วันสุดท้ายที่รถไม่ว่าง (ไป-กลับ = วันกลับ)
const covers = (q, day) => q.date <= day && day <= lastDay(q);
function daysOf(from, to) { const out = []; for (let d = toDate(from); iso(d) <= to && out.length <= MAX_TRIP_DAYS; d = addDays(d, 1)) out.push(iso(d)); return out; }
const tripDays = q => daysOf(q.date, lastDay(q));
const holds = q => q.st >= 1;
const used = (car, date, except) => load().filter(q => q.car === +car && covers(q, date) && holds(q) && q.ref !== except).length;
// วันปิดรถ (ซ่อมบำรุง): รายการที่ครอบวันนั้น · จำนวนที่ปิด (n = 0 คือทั้งกลุ่ม) · จำนวนที่ให้เช่าได้จริงในวันนั้น
const closuresOn = (car, day) => CLOSURES.filter(c => c.car === +car && c.from <= day && day <= c.to);
const closedUnits = (car, day) => closuresOn(car, day).reduce((s, c) => s + (c.n > 0 ? c.n : 1000), 0);
const capOn = (car, day) => Math.max(0, CARS[car].cap - closedUnits(car, day));
const isClosed = (car, day) => closedUnits(car, day) > 0 && capOn(car, day) === 0;
const free = (car, date) => capOn(car, date) - used(car, date);
// ว่างน้อยที่สุดตลอดช่วงวันไปถึงวันกลับ → { left, day, closed } วันที่ว่างน้อยที่สุด (closed = วันนั้นปิดรถ)
function freeSpan(car, from, to, except) {
  let best = { left: Infinity, day: from, closed: false };
  for (const d of daysOf(from, to || from)) { const l = capOn(car, d) - used(car, d, except); if (l < best.left) best = { left: l, day: d, closed: isClosed(car, d) }; }
  return best;
}
// ---------- ลำดับการพิจารณา (กติกาเดียวกับ queue_ahead ใน supabase/schema.sql แก้ต้องแก้คู่กัน) ----------
//   เปิดการชำระเงินทดลอง: ผู้ที่ชำระมัดจำแล้วอยู่ก่อน เรียงตามเวลาที่ชำระ จากนั้นเรียงตามเวลาที่ส่ง · ปิด: เรียงตามเวลาที่ส่งอย่างเดียว
// สรุปคิวครั้งเดียวต่อข้อมูลชุดหนึ่ง: held = จำนวนคิวที่ยืนยันแล้วต่อรถต่อวัน · wait = คำขอที่รอยืนยันและยังไม่ถึงวันเดินทาง เรียงตามลำดับการพิจารณา
let qxRaw = null, qxDay = '', qxPay = false, qx = { held: new Map(), wait: [] };
function queueIndex() {
  const now = iso(today()); let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
  if (raw !== null && raw === qxRaw && now === qxDay && qxPay === ONLINE.pay) return qx;
  const all = load(), held = new Map(); qxRaw = raw; qxDay = now; qxPay = ONLINE.pay;
  all.filter(holds).forEach(q => tripDays(q).forEach(d => { const k = q.car + '|' + d; held.set(k, (held.get(k) || 0) + 1); }));
  return qx = { held, wait: all.filter(q => q.st === 0 && q.date > now).sort((a, b) => sentFirst(a, b) ? -1 : 1) };
}
const paidKey = q => ONLINE.pay && q.dep || '9';
const sentFirst = (a, b) => paidKey(a) !== paidKey(b) ? paidKey(a) < paidKey(b) : (a.at || '9') === (b.at || '9') ? a.ref < b.ref : (a.at || '9') < (b.at || '9');   // ไม่รู้เวลาส่ง = ท้ายสุด
const orderText = () => ONLINE.pay ? 'โดยเรียงผู้ที่ชำระเงินมัดจำ (ทดลอง) ก่อน แล้วจึงเรียงตามเวลาที่ส่งคำขอ' : 'ตามลำดับเวลาที่ส่ง';
const heldOn = (car, day) => queueIndex().held.get(car + '|' + day) || 0;
const roomOn = (car, day) => capOn(car, day) - heldOn(car, day);
const waitingIn = (car, from, to, except) => queueIndex().wait.filter(x => x.car === +car && x.ref !== except && x.date <= (to || from) && lastDay(x) >= from);
// ลำดับของคำขอที่รอยืนยัน → { full = รถเต็มแล้ว (เป็นคิวสำรอง), no, total = ลำดับที่เท่าใดจากกี่คำขอที่ต้องการรถเดียวกัน, by = คำขอที่อยู่ลำดับก่อนและจะไม่ได้รถถ้ายืนยันคำขอนี้ก่อน }
function queueSpot(q) {
  if (!q || q.st !== 0) return null;
  const days = tripDays(q), full = days.some(d => roomOn(q.car, d) <= 0), R = waitingIn(q.car, q.date, lastDay(q), q.ref);
  const fit = R.filter(x => tripDays(x).every(d => roomOn(x.car, d) > 0)), on = (l, d) => l.filter(x => covers(x, d));
  const tight = days.filter(d => full ? roomOn(q.car, d) <= 0 : on(fit, d).length + 1 > roomOn(q.car, d));
  const C = (full ? R : fit).filter(x => tight.some(d => covers(x, d))), before = fit.filter(x => sentFirst(x, q));
  const d = days.find(d => { const n = on(before, d).length; return n && n >= roomOn(q.car, d); });
  return { full, no: C.filter(x => sentFirst(x, q)).length + 1, total: C.length + 1, by: d ? on(before, d)[0].ref : '' };
}
const nights = q => q.trip && q.back ? Math.round((toDate(q.back) - toDate(q.date)) / 864e5) : 0;
// วันที่ว่างใกล้เคียง (สูงสุด 3 วัน) — ไป-กลับ ต้องว่างทุกวันตลอดช่วงเท่าเดิม (len = จำนวนคืน) · except = เลขอ้างอิงที่ไม่นับ (คำขอที่กำลังจะเลื่อน)
function nearbyFree(car, date, len = 0, except) {
  const first = firstBookable(), out = [];
  for (let k = 1; k <= 60 && out.length < 3; k++)
    for (const d of [addDays(toDate(date), k), addDays(toDate(date), -k)])
      if (d >= first && d <= addDays(today(), BOOK_AHEAD_DAYS) && freeSpan(car, iso(d), iso(addDays(d, len)), except).left > 0 && out.length < 3) out.push(iso(d));
  return out.sort();
}
const REF_ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // ไม่มี 0 O 1 I L: อ่านทางโทรศัพท์หรือจดตามแล้วไม่สับสน
function newRef() { return 'DEMO-' + [...crypto.getRandomValues(new Uint8Array(6))].map(n => REF_ABC[n % REF_ABC.length]).join(''); }

// ---------- สถานะ ----------
const statusName = st => st == null ? 'ยังไม่ได้ส่งคำขอ' : (OFF[st] || FLOW[st]);
function badge(st) {
  const cls = st == null ? 'muted' : st < 0 ? 'bad' : st === 0 ? 'warn' : 'ok';
  const icon = st == null ? '' : st < 0 ? ic('x', 14) : st === 0 ? ic('clock', 14) : ic('ok', 14);
  return `<span class="badge ${cls}">${icon}${icon ? ' ' : ''}${statusName(st)}</span>`;
}

// ---------- ลิงก์ส่งคำขอให้เจ้าหน้าที่ (ข้อมูลอยู่ในลิงก์) ----------
const toUrl64 = s => b64enc(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrl64 = s => b64dec(s.replace(/-/g, '+').replace(/_/g, '/'));
// ช่องที่ 3 เดิมคือประเภทผู้เช่า (เลิกใช้แล้ว) เว้นว่างไว้ให้ลิงก์เก่ายังเปิดได้
// ช่องที่ 14 = วันกลับ, 15 = สถานีปลายทาง, 16 = สถานีต้นทาง (ลิงก์เก่าไม่มี = กลับวันเดียวกัน / แสดงทั้งกลุ่ม / กรุงเทพ)
function packRequest(q) { return toUrl64(JSON.stringify([1, q.ref, '', q.name, q.org, q.phone, q.car, q.dest, q.trip, q.date, q.people, q.price, q.made, q.back || '', q.stn || '', q.ori || ''])); }
function unpackRequest(s) {
  try {
    const a = JSON.parse(fromUrl64(s));
    if (a[0] !== 1) return null;
    const q = cleanRecord({ ref: a[1], car: a[6], dest: a[7], trip: a[8], date: a[9], people: a[10], price: a[11], made: a[12], back: a[13], stn: a[14], ori: a[15], st: 0 });
    if (!q) return null;
    return { ...q, name: String(a[3] || '').slice(0, 80), org: String(a[4] || '').slice(0, 120), phone: String(a[5] || '').slice(0, 20) };
  } catch { return null; }
}
const trackLink = ref => new URL('track.html?ref=' + ref, location.href).href;

// ---------- โทรหาเจ้าหน้าที่ (กดแล้วโทรได้บนมือถือ) ----------
function officeTel() {
  const n = (String(SITE.phone).match(/\d[\d -]{6,}\d/)?.[0] || '').replace(/\D/g, '');
  return n ? `<a class="tellink" href="tel:${n}">${esc(SITE.phone)}</a>` : esc(SITE.phone);
}

// ---------- คำขอที่ส่งจากเครื่องนี้ (เก็บเฉพาะเลขอ้างอิง) ----------
const MINE = 'charterMine';
function mineRefs() {
  try { const a = JSON.parse(localStorage.getItem(MINE)); return Array.isArray(a) ? a.filter(r => typeof r === 'string' && /^[A-Z0-9-]{4,24}$/.test(r)) : []; } catch { return []; }
}
function rememberMine(ref) {
  try { localStorage.setItem(MINE, JSON.stringify([ref, ...mineRefs().filter(r => r !== ref)].slice(0, 20))); } catch {}
}
// ล้างรายการ: ลบชื่อและเบอร์โทรของคำขอเหล่านั้น การค้นหาล่าสุด แชท และสิ่งที่กรอกค้างไว้ในแท็บ (สำหรับเครื่องที่ใช้ร่วมกัน)
const unsentMine = () => { if (typeof SB_ON === 'undefined' || !SB_ON) return []; const refs = new Set(mineRefs()); return load().filter(q => !q.pub && refs.has(q.ref)); };   // ส่งไม่สำเร็จ: ไม่มีชื่อและเบอร์แล้วส่งซ้ำไม่ได้ จึงลบทั้งรายการ
const unsentWarn = () => { const n = unsentMine().length; return n ? ` มีคำขอที่ยังส่งไม่สำเร็จ ${n} รายการ ซึ่งจะถูกลบและไม่สามารถส่งซ้ำได้` : ''; };
function forgetMine() {
  const refs = new Set(mineRefs()), gone = new Set(unsentMine().map(q => q.ref));
  save(load().filter(q => !gone.has(q.ref)).map(q => { if (!q.pub && !refs.has(q.ref)) return q; const { name, org, phone, msg, email, dbc, ...rest } = q; return rest; }));
  try { localStorage.removeItem(MINE); localStorage.removeItem('charterRated'); localStorage.removeItem('charterLast'); localStorage.removeItem('railChat'); sessionStorage.removeItem('charterDraft'); sessionStorage.removeItem('charterTrip'); sessionStorage.setItem('charterForgot', Date.now()); } catch {}
  window.helperForget?.();
}
// กดย้อนกลับหลังล้างข้อมูล: หน้าที่เบราว์เซอร์เก็บไว้ทั้งหน้าอาจยังแสดงชื่อเดิม จึงโหลดใหม่
{
  const born = Date.now();
  addEventListener('pageshow', e => { try { if (e.persisted && +sessionStorage.getItem('charterForgot') > born) location.reload(); } catch {} });
}

// ---------- ปฏิทินมือถือ (.ics) ----------
// ไฟล์ปฏิทินของคำขอ: วันเดินทาง · วันสุดท้ายที่ต้องยื่นหนังสือ (ถ้ายังไม่ได้ยื่น) · วันสุดท้ายยกเลิก/ขอเลื่อน (ยืนยันคิวแล้ว) · ไม่ใส่ชื่อหรือเบอร์โทร
function icsFor(q) {
  const text = v => String(v).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  // RFC 5545: บรรทัดยาวไม่เกิน 75 ไบต์ ตัดโดยไม่ผ่ากลางตัวอักษร
  const fold = line => { const enc = new TextEncoder(); let out = '', len = 0;
    for (const ch of line) { const n = enc.encode(ch).length; if (len + n > 74) { out += '\r\n '; len = 1; } out += ch; len += n; }
    return out; };
  const ymd = d => d.replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const C = CARS[q.car], L = s => window.I18N ? String(s).split('\n').map(I18N.t).join('\n') : s, car = L(C ? C.name : 'รถจัดเฉพาะ');
  const event = (id, from, to, title, desc, alarm) => ['BEGIN:VEVENT', `UID:${q.ref}-${id}@rail-charter`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(from)}`, `DTEND;VALUE=DATE:${ymd(iso(addDays(toDate(to), 1)))}`,
    `SUMMARY:${text(L(title))}`, `DESCRIPTION:${text(L(desc))}`, `URL:${trackLink(q.ref)}`, 'TRANSP:TRANSPARENT',
    ...(alarm ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(L(title))}`, `TRIGGER:${alarm}`, 'END:VALARM'] : []), 'END:VEVENT'];
  const note = `เลขอ้างอิง ${q.ref}\nสถานะตอนบันทึก: ${statusName(q.st)}\nตัวอย่างเพื่อการศึกษา ตรวจสอบสถานะล่าสุดได้ที่\n${trackLink(q.ref)}`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rail Charter student project//TH', 'CALSCALE:GREGORIAN',
    ...event('trip', q.date, lastDay(q), `${L('เดินทาง:')} ${car} ${L(routeName(q))}`, note, '-P1D')];
  const due = submitDeadline(q.date);
  if (q.st < 2 && due >= iso(today())) lines.push(...event('due', due, due, `ยื่นหนังสือขอเช่า (วันสุดท้าย) ${q.ref}`, note, '-P2D'));
  // ยืนยันคิวแล้ว: วันสุดท้ายที่ยกเลิกแบบคืนเงินได้ และวันสุดท้ายขอเลื่อน (เตือนล่วงหน้า 2 วัน) · วันเดียวกันรวมเป็นรายการเดียว
  if (q.st >= 1 && q.st < 4) {
    const T = termsOf(q), now = iso(today()), canCancel = T.cancelBy >= now, canChange = q.st >= 2 && T.changeBy >= now;
    const fee = `ค่าธรรมเนียมยกเลิกประมาณ ${baht(T.fee)} · ค่าธรรมเนียมเลื่อน ${baht(RULES.changeFee)} ต่อครั้ง\n`;
    if (canCancel && canChange && T.cancelBy === T.changeBy) lines.push(...event('cancel', T.cancelBy, T.cancelBy, `วันสุดท้ายแจ้งยกเลิกหรือขอเลื่อน ${q.ref}`, fee + note, '-P2D'));
    else {
      if (canChange) lines.push(...event('change', T.changeBy, T.changeBy, `วันสุดท้ายขอเลื่อน${ONLINE.on ? '' : ' (ยื่นหนังสือ)'} ${q.ref}`, fee + note, '-P2D'));
      if (canCancel) lines.push(...event('cancel', T.cancelBy, T.cancelBy, `วันสุดท้ายยกเลิกแบบคืนเงิน ${q.ref}`, fee + note, '-P2D'));
    }
  }
  return plain([...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n');
}
function saveIcs(q) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([icsFor(q)], { type: 'text/calendar;charset=utf-8' }));
  a.download = `rail-charter-${q.ref}.ics`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast('บันทึกไฟล์ปฏิทินแล้ว กรุณาเปิดไฟล์เพื่อเพิ่มลงในปฏิทิน');
}

// ---------- ใบประเมินราคา ----------
const rateName = (d, C) => C?.daily ? 'อัตราเหมาต่อวัน' : isWeekend(d) ? 'อัตราเสาร์-อาทิตย์' : 'อัตราจันทร์-ศุกร์';
// ค่าเสียประโยชน์รอคอยโดยประมาณ (ข้อ 45): รอไม่คิดค่าบริการช่วงแรก (RULES.waitHours) เกินคิดเป็นช่วงละ 24 ชม. ขึ้นกับเวลารถถึงและออกจริง
function waitEstimate(q) {
  const n = nights(q), fee = CARS[q.car]?.wait || 0;
  const over = d => Math.max(0, Math.ceil(d - RULES.waitHours / 24)) * fee;   // d วัน เกินช่วงไม่คิดค่าบริการกี่ช่วง
  return n ? { n, fee, lo: over(n), hi: over(n + 1) } : null;
}
// กล่อง "ถ้าเปลี่ยนใจ" บนใบประเมิน: กำหนดวันและเงินของทริปนี้ ตามเงื่อนไขที่ตั้งไว้หลังบ้าน (RULES) ก่อนส่งคำขอก็ดูได้
// ไม่แสดงเมื่อเดินทางเสร็จแล้ว ถูกปฏิเสธ/ยกเลิก หรือพ้นวันเดินทาง
function termsHTML(q) {
  if (q.st === 4 || q.st < 0 || q.date < iso(today())) return '';
  const T = termsOf(q), now = iso(today()), st = q.st == null ? 0 : q.st, rows = [];
  if (st < 2) rows.push(['ยื่นหนังสือขอเช่า พร้อมเงินมัดจำ', T.due >= now ? `ภายใน <b>${thDate(T.due)}</b><br>เงินมัดจำ <b>${baht(T.deposit)}</b> (${RULES.depositPct}%)` : `พ้นกำหนด (${thDate(T.due)}) แล้ว กรุณาติดต่อเจ้าหน้าที่`]);
  if (st < 3) rows.push(['ชำระค่าเช่าส่วนที่เหลือ', T.balance <= 0 ? (T.balance < 0 ? `ชำระไว้เกิน <b>${baht(-T.balance)}</b> เจ้าหน้าที่จะติดต่อเรื่องคืนเงิน` : 'ไม่มียอดค้างชำระ') : `<b>${baht(T.balance)}</b> ภายใน ${RULES.payDays} วันทำการหลังได้รับอนุมัติ<br><span class="small muted">เกินกำหนดจะยกเลิกการเช่าและริบเงินมัดจำ</span>`]);
  rows.push(['ยกเลิกหลังยืนยันคิว', T.cancelBy >= now
    ? `แจ้งภายใน <b>${thDate(T.cancelBy)}</b><br>ค่าธรรมเนียมประมาณ <b>${baht(T.fee)}</b> <span class="small muted">(${RULES.cancelPct}% ของค่าเช่า ไม่ต่ำกว่า ${baht(RULES.cancelMin)}) พ้นกำหนดไม่คืนค่าเช่า</span>`
    : 'พ้นกำหนดยกเลิกแบบคืนเงินแล้ว']);
  rows.push([ONLINE.on ? 'ขอเลื่อนวันเดินทาง (หลังยืนยันคิว)' : 'ขอเลื่อนวันเดินทาง (หลังยื่นหนังสือแล้ว)', T.changeBy >= now
    ? `เลื่อนได้ 1 ครั้ง ${ONLINE.on ? 'ส่งเรื่องในหน้าติดตามสถานะ' : 'แจ้งเป็นหนังสือ'}ภายใน <b>${thDate(T.changeBy)}</b><br>ค่าธรรมเนียม <b>${baht(RULES.changeFee)}</b> ต่อคัน`
    : 'พ้นกำหนดขอเลื่อนแล้ว']);
  return `<section class="terms" aria-labelledby="termsH-${q.ref}"><h3 id="termsH-${q.ref}">กรณีเปลี่ยนแปลงแผน · กำหนดสำคัญของการเดินทางนี้</h3>
    <table aria-labelledby="termsH-${q.ref}"><tbody>${rows.map(([h, t]) => `<tr><th scope="row">${h}</th><td>${t}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">ตามเงื่อนไขการเช่าที่ใช้ในปัจจุบัน · ดูรายละเอียดทั้งหมดได้ที่หน้า <a href="info.html#rules">เงื่อนไขและติดต่อ</a></p></section>`;
}
function quoteHTML(q) {
  const C = CARS[q.car];
  const deposit = baht(termsOf(q).deposit), terms = termsHTML(q);
  const legs = q.trip ? legsOf(q) : null, showLegs = legs && legs[0] + legs[1] === q.price;
  const w = waitEstimate(q);
  const contact = q.name ? `${esc(q.name)}${q.org ? ' · ' + esc(q.org) : ''}<br>${esc(q.phone)}` : `<span class="muted">${q.st == null ? 'ระบุเมื่อส่งคำขอ' : 'เก็บไว้กับเจ้าหน้าที่ (ไม่เผยแพร่)'}</span>`;
  return `<article class="quote">
    <div class="quote-head">
      <div>
        <div class="logo" style="font-size:1rem">${MARK(28, 'ตรา' + SITE.school)}${esc(SITE.brand)}</div>
        <h2 style="margin-top:8px">ใบประเมินราคาเบื้องต้น</h2>
        <p class="muted small">ตัวอย่างเพื่อการศึกษา · ยังไม่ใช่การจองและไม่ใช่ใบเสร็จ</p>
      </div>
      <div class="qr${q.st == null ? ' none' : ''}">${q.st == null ? '<span class="muted small">QR จะแสดงหลังส่งคำขอ</span>' : ''}</div>
    </div>
    <dl class="meta">
      <dt>เลขอ้างอิง</dt><dd><b class="ref">${q.ref}</b></dd>
      <dt>สถานะ</dt><dd>${badge(q.st)}</dd>
      <dt>ออกเมื่อ</dt><dd>${esc(q.made)}</dd>
      <dt>ผู้ติดต่อ</dt><dd>${contact}</dd>
      <dt>ยื่นหนังสือภายใน</dt><dd>${thDate(submitDeadline(q.date))}</dd>
    </dl>
    <table class="lines" aria-label="รายละเอียดราคา">
      <tr><th scope="row">รถ</th><td>${[C.group, C.name].filter(Boolean).join(' ')}</td></tr>
      <tr><th scope="row">เส้นทาง</th><td>${esc(sName(routeName(q)))}<br><span class="small muted">${fareText(q)}${isBkk(q.ori) ? '' : ' · ต้นทางนอกกรุงเทพ คิดระยะจากสถานีกรุงเทพ (ข้อ 43 ก.(4)) เจ้าหน้าที่ยืนยันขบวนและเวลาขึ้นรถ'}</span></td></tr>
      ${q.trip
        ? `<tr><th scope="row">วันเดินทาง</th><td>ไป-กลับ<br>ไป ${thDate(q.date)} <span class="small muted">(${rateName(q.date, C)})</span><br>กลับ ${thDate(lastDay(q))} <span class="small muted">(${rateName(lastDay(q), C)})</span></td></tr>`
        : `<tr><th scope="row">วันเดินทาง</th><td>${thDate(q.date)}<br><span class="small muted">เที่ยวเดียว · ${rateName(q.date, C)}</span></td></tr>`}
      ${q.people ? `<tr><th scope="row">จำนวนผู้เดินทาง</th><td>${q.people} คน</td></tr>` : ''}
      ${showLegs ? `<tr><th scope="row">ขาไป (ครึ่งหนึ่งของราคาไป-กลับ)</th><td>${baht(legs[0])}</td></tr><tr><th scope="row">ขากลับ (ครึ่งหนึ่งของราคาไป-กลับ)</th><td>${baht(legs[1])}</td></tr>` : ''}
      ${C.daily && w && priceOf(q) === q.price ? `<tr><th scope="row">คิดเป็นรายวัน</th><td>${w.n + 1} วัน × ${baht(Math.round(q.price / (w.n + 1)))}</td></tr>` : ''}
      <tr class="total"><th scope="row">ค่าเช่า (ต่อ${C.unit})</th><td>${baht(q.price)}</td></tr>
      ${q.people > 1 && C.seats && q.people <= C.seats ? `<tr><th scope="row">เฉลี่ยต่อคน (${q.people} คน)</th><td>ประมาณ ${baht(Math.ceil(q.price / q.people))}</td></tr>` : ''}
      <tr><th scope="row">${paidDeposit(q) == null ? `เงินมัดจำ ${RULES.depositPct}% (หักเป็นส่วนหนึ่งของค่าเช่า)` : 'เงินมัดจำที่รับแล้ว (หักเป็นส่วนหนึ่งของค่าเช่า)'}</th><td>${deposit}</td></tr>
      ${w && !C.daily ? `<tr><th scope="row">รถรอที่ปลายทาง ${w.n} คืน (ไม่คิดค่าบริการ ${RULES.waitHours} ชม. แรก)</th><td>${w.fee && !w.hi ? 'ไม่คิดค่ารอคอย' : w.fee ? `ค่ารอคอยประมาณ ${w.lo ? w.lo.toLocaleString('th-TH') + '–' : 'ไม่เกิน '}${baht(w.hi)}<br><span class="small muted">${C.unit.replace(/\s*\(.*\)$/, '')}ละ ${baht(w.fee)} ต่อ 24 ชม. คิดตามเวลาจริง</span>` : 'เจ้าหน้าที่ประเมินค่ารอคอย'}</td></tr>` : ''}
    </table>
    <p class="small muted" style="margin-top:12px">${C.daily ? 'ค่าเจ้าหน้าที่ควบคุมเครื่องเสียง (ถ้ามี) กรุณาสอบถามเจ้าหน้าที่' : `ยังไม่รวมค่าเจ้าหน้าที่ควบคุมเครื่องเสียง ${baht(RULES.soundFee)} ต่อคันต่อเที่ยว`}${w || C.daily ? '' : ` และค่าเสียประโยชน์รอคอยกรณีรอเกิน ${RULES.waitHours} ชั่วโมง`} ·
    ${C.daily ? '' : esc(q.rateVersion || SITE.rateVersion) + ' · '}${C.daily ? 'ราคาเหมาทั้งขบวนตามประกาศของการรถไฟฯ กรณีค้างคืนเจ้าหน้าที่จะยืนยันราคาอีกครั้ง' : 'ขบวนพิเศษต้องให้เจ้าหน้าที่ประเมิน'}<br>
    ต้องการส่วนลด ขอยกเว้นค่าเช่า หรือขอผ่อนผันเงินมัดจำ กรุณาติดต่อการรถไฟฯ โดยตรง โทร. ${esc(telText())}</p>
    ${terms && q.st == null ? `<details class="termsbox"><summary>กำหนดสำคัญ: ยื่นหนังสือภายใน ${thDate(submitDeadline(q.date))} · ยกเลิกมีค่าธรรมเนียม</summary>${terms}</details>` : terms}
  </article>`;
}

// ---------- ร่างหนังสือขอเช่า (ลดงานพิมพ์ของผู้เช่าและเจ้าหน้าที่) ----------
// d = หนังสือที่ยื่นทางออนไลน์ (booking_docs) · ไม่มี = ร่างสำหรับพิมพ์และลงนาม
function letterHTML(q, d = null) {
  if (d && !d.signed_at) d = null;
  const thDate = s => toDate(s).toLocaleDateString('th-TH', { dateStyle: 'long' });   // หนังสือถึงการรถไฟฯ เป็นไทยเสมอ ไม่ตามภาษาที่เลือก
  const C = CARS[q.car], blank = '..............................', name = d?.signer || q.name;
  const who = q.org ? esc(q.org) : (name ? esc(name) : blank);
  return `<article class="letter" lang="th" translate="no">
    <p class="r">เขียนที่ ${q.org ? esc(q.org) : d ? 'ยื่นทางเว็บไซต์ (ทดลอง)' : blank}<br>วันที่ ${d ? thDate(BKK_DAY.format(new Date(d.signed_at))) : blank}</p>
    <p><b>เรื่อง</b> ขอเช่าเหมาคันรถโดยสาร<br><b>เรียน</b> ผู้อำนวยการฝ่ายบริการโดยสาร การรถไฟแห่งประเทศไทย<br>
    <b>สิ่งที่ส่งมาด้วย</b> ใบประเมินราคาเบื้องต้น เลขอ้างอิง ${q.ref}</p>
    <p class="indent">ด้วย ${who} มีความประสงค์ขอเช่า${/^[A-Za-z]/.test(C.name) ? ' ' : ''}${C.name}${C.group && C.group !== C.name ? ` (${C.group})` : ''} จำนวน 1 ${C.unit}
    เดินทาง${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'} จาก${esc(sName(oriName(q)))} ถึง ${q.stn ? esc(sName(destName(q))) : esc(destName(q))}
    ${q.trip ? `ไปวันที่ ${thDate(q.date)} กลับวันที่ ${thDate(lastDay(q))}` : `ในวันที่ ${thDate(q.date)}`}${q.people ? ` ผู้เดินทางประมาณ ${q.people} คน` : ''}
    ค่าเช่าตามใบประเมิน ${baht(q.price)} ${d ? `โดย${q.dep ? 'ได้ชำระ' : 'จะชำระ'}เงินมัดจำผ่านระบบทดลอง` : 'พร้อมนี้ได้วางเงินมัดจำ'}ร้อยละ ${RULES.depositPct} จำนวน ${baht(termsOf(q).deposit)}</p>
    <p>วัตถุประสงค์ ${d ? esc(d.purpose) : blank + blank}<br>เวลาหรือขบวนที่ต้องการ ${d ? esc(d.train) || '-' : blank + blank}<br>เครื่องเสียง อาหาร และอุปกรณ์ที่นำขึ้นรถ ${d ? esc(d.extras) || '-' : blank}<br>ผู้ใช้เก้าอี้รถเข็นหรือต้องการความช่วยเหลือ ${d ? d.wheel : '..........'} คน</p>
    <p class="indent">จึงเรียนมาเพื่อโปรดพิจารณา</p>
    <p class="c" style="margin-top:32px">ขอแสดงความนับถือ<br>${d ? '' : '<br><br>'}(${name ? esc(name) : blank})<br>${d ? `${d.title ? `ตำแหน่ง ${esc(d.title)}<br>` : ''}<span class="small">ยืนยันทางเว็บไซต์เมื่อ ${nbsp(new Date(d.signed_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }))} (ระบบทดลอง)</span>` : `ตำแหน่ง ${blank}`}</p>
    <p class="small">ผู้ติดต่อ ${name ? esc(name) : blank} โทร. ${q.phone ? esc(q.phone) : d ? 'ตามที่ให้ไว้ในคำขอ' : blank}</p>
  </article>`;
}

// ร่างหนังสือขอเลื่อน (kind = 'change') หรือขอยกเลิก (kind = 'cancel') การเช่า ตามข้อ 44
// สรุปทริปสำหรับส่งต่อ (คัดลอก/LINE) เช่นให้หัวหน้าอนุมัติงบ · ไม่ใส่ชื่อ หน่วยงาน หรือเบอร์โทรของผู้เช่า
function tripSummary(q) {
  const C = CARS[q.car], last = lastDay(q), dep = termsOf(q).deposit;
  return [`ขอเช่ารถโดยสารจัดเฉพาะ · เลขอ้างอิง ${q.ref}`,
    `รถ: ${C.name}`,
    `เส้นทาง: ${sName(routeName(q))} (${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'})`,
    `วันเดินทาง: ${thDate(q.date)}${last !== q.date ? ` – กลับ ${thDate(last)}` : ''}`,
    q.people ? `ผู้เดินทาง: ${q.people} คน` : '',
    `ค่าเช่า: ${baht(q.price)} · มัดจำ ${RULES.depositPct}% = ${baht(dep)}${q.people > 1 && C.seats && q.people <= C.seats ? ` · เฉลี่ยคนละประมาณ ${baht(Math.ceil(q.price / q.people))}` : ''}`,
    q.st >= 0 ? `สถานะ: ${statusName(q.st)}` : '',
    q.st >= 0 && q.st < 2 ? `ยื่นหนังสือพร้อมมัดจำภายใน: ${thDate(submitDeadline(q.date))}` : '',
    q.pub ? `ติดตามสถานะ: ${trackLink(q.ref)}` : '',
    '(ต้นแบบโครงงานเพื่อการศึกษา ราคาเป็นการประเมินเบื้องต้น)'].filter(Boolean).map(l => plain(window.I18N ? I18N.t(l) : l)).join('\n');
}
// ลิงก์ไปหน้าตรวจคิวและราคา เติมรถ เส้นทาง รูปแบบ และจำนวนคนจากคำขอเดิม (ไม่เติมวัน เพราะเป็นการเช่าครั้งใหม่)
function repeatLink(q) {
  const p = new URLSearchParams({ car: q.car, ori: q.ori || ORIGIN_BKK[0], ...(q.stn ? { stn: q.stn } : {}), trip: q.trip, ...(q.people ? { people: q.people } : {}) });
  return 'quote.html?' + p;
}
function amendHTML(q, kind, to = {}) {   // to = { date, back } วันใหม่ที่ผู้เช่าเลือกไว้ (ถ้ามี จะเติมให้ในหนังสือ)
  const C = CARS[q.car], blank = '..............................', change = kind === 'change';
  const thDate = s => toDate(s).toLocaleDateString('th-TH', { dateStyle: 'long' });
  const who = q.org ? esc(q.org) : (q.name ? esc(q.name) : blank);
  return `<article class="letter" lang="th" translate="no">
    <p class="r">เขียนที่ ${q.org ? esc(q.org) : blank}<br>วันที่ ${blank}</p>
    <p><b>เรื่อง</b> ${change ? 'ขอเปลี่ยนแปลงการเดินทาง' : 'ขอยกเลิกการเช่ารถโดยสาร'}<br><b>เรียน</b> ผู้อำนวยการฝ่ายบริการโดยสาร การรถไฟแห่งประเทศไทย<br>
    <b>อ้างถึง</b> คำขอเช่าตามใบประเมินราคาเบื้องต้น เลขอ้างอิง ${q.ref}</p>
    <p class="indent">ตามที่ ${who} ได้ยื่นคำขอเช่า${/^[A-Za-z]/.test(C.name) ? ' ' : ''}${C.name}${C.group && C.group !== C.name ? ` (${C.group})` : ''} จำนวน 1 ${C.unit}
    เดินทาง${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'} จาก${esc(sName(oriName(q)))} ถึง ${q.stn ? esc(sName(destName(q))) : esc(destName(q))}
    ${q.trip ? `ไปวันที่ ${thDate(q.date)} กลับวันที่ ${thDate(lastDay(q))}` : `ในวันที่ ${thDate(q.date)}`} ค่าเช่า ${baht(q.price)} นั้น</p>
    ${change ? `<p class="indent">เนื่องจาก ${blank}${blank} จึงขอเปลี่ยนแปลงการเดินทางเป็น</p>
    <p class="indent">วันเดินทาง ${to.date ? `<b>${thDate(to.date)}</b>` : blank}${q.trip ? ` วันเดินทางกลับ ${to.date && to.back ? `<b>${thDate(to.back)}</b>` : blank}` : ''}</p>
    <p class="indent" style="margin-top:-8px">สถานีต้นทาง ${to.date ? esc(oriName(q)) : blank} สถานีปลายทาง ${to.date ? esc(destName(q)) : blank}${to.date ? ' (ไม่เปลี่ยน)' : ''}</p>
    <p class="indent">โดยรับทราบค่าธรรมเนียมการเปลี่ยนแปลง ${baht(RULES.changeFee)} ต่อคัน ตามระเบียบ</p>`
    : `<p class="indent">เนื่องจาก ${blank}${blank} จึงขอยกเลิกการเช่าดังกล่าว โดยรับทราบค่าธรรมเนียมการยกเลิกตามระเบียบ และขอรับเงินส่วนที่มีสิทธิ์ได้คืน (ถ้ามี)</p>`}
    <p class="indent">จึงเรียนมาเพื่อโปรดพิจารณา</p>
    <p class="c" style="margin-top:40px">ขอแสดงความนับถือ<br><br><br>(${q.name ? esc(q.name) : blank})<br>ตำแหน่ง ${blank}</p>
    <p class="small">ผู้ติดต่อ ${q.name ? esc(q.name) : blank} โทร. ${q.phone ? esc(q.phone) : blank}</p>
  </article>`;
}

function drawQR(box, text, size = 120) {
  if (!box || !window.QRCode) return;
  box.innerHTML = '';
  box.dataset.qr = text;   // เก็บข้อความไว้ วาดซ้ำให้ใหญ่และคมตอนพิมพ์ (printEl)
  new QRCode(box, { text, width: size, height: size, correctLevel: QRCode.CorrectLevel.L });
  if (!box.hasAttribute('aria-label')) { const s = 'QR ลิงก์ติดตามสถานะคำขอ'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', window.I18N ? I18N.t(s) : s); }   // ไลบรารีสร้างรูปที่ไม่มีชื่อ
  $$('img', box).forEach(i => i.alt = '');
  box.removeAttribute('title');   // ไลบรารีใส่ข้อความใน QR เป็นคำอธิบายเมื่อชี้
}

// ---------- พิมพ์เฉพาะ "กระดาษ" (ใบประเมิน · ร่างหนังสือ · ใบงานหลังบ้าน) ----------
// ทำสำเนากระดาษไปไว้ใน #printRoot (ลูกของ body) แล้วใส่ class "printing" ให้ body · ตอนพิมพ์ CSS (@media print ใน style.css) ซ่อนทุกอย่างอื่น
// ไม่ล้างทันทีหลัง print(): Safari/มือถือสร้างตัวอย่างหลังคำสั่งคืนค่าแล้ว ถ้าล้างเร็วไปจะพิมพ์ทั้งหน้าเว็บ
// จึงล้างเมื่อผู้ใช้กลับมาใช้หน้าเว็บ (แตะ/คลิก/กดแป้น) หรือเมื่อสั่งพิมพ์ใบใหม่ · ไม่ใช้ afterprint เพราะแต่ละเบราว์เซอร์ยิงเวลาไม่ตรงกัน (บางตัวยิงก่อนตัวอย่างพิมพ์สร้างเสร็จ หรือไม่ยิงบนมือถือ)
// name/ref = ชื่อเอกสาร (ขึ้นในหัวกระดาษและเป็นชื่อไฟล์ PDF)
let endPrint = null;
function printEl(el, name = '', ref = '') {
  if (!el) { toast('ไม่พบเอกสารที่จะพิมพ์ กรุณาโหลดหน้านี้ใหม่แล้วดำเนินการอีกครั้ง', true); return; }
  if (typeof window.print !== 'function') { toast('เบราว์เซอร์นี้ไม่รองรับการสั่งพิมพ์ กรุณาเปิดหน้านี้ด้วย Chrome หรือ Safari', true); return; }
  if (endPrint) endPrint();
  const root = document.createElement('div');
  root.id = 'printRoot'; root.setAttribute('aria-hidden', 'true');
  const copy = el.cloneNode(true);
  copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  const src = el.querySelectorAll('canvas'), dst = copy.querySelectorAll('canvas');
  src.forEach((c, i) => { try { dst[i].getContext('2d').drawImage(c, 0, 0); } catch {} });   // cloneNode ไม่คัดลอกภาพใน canvas
  root.append(copy);
  $$('.qr[data-qr]', copy).forEach(b => drawQR(b, b.dataset.qr, 300));                       // QR ของกระดาษพิมพ์ใหญ่ขึ้น ขอบคม
  document.body.append(root);
  const title0 = document.title;
  if (name) document.title = [window.I18N ? I18N.t(name) : name, ref].filter(Boolean).join(' ');
  document.body.classList.add('printing');
  const EV = ['pointerdown', 'keydown', 'touchstart'];   // ไม่ใช้ wheel: แทร็กแพดยังส่งแรงเฉื่อยตามหลังการคลิกได้ ทำให้ล้างเร็วเกินไป
  const end = () => {
    EV.forEach(t => removeEventListener(t, end, true)); removeEventListener('pagehide', end);
    document.body.classList.remove('printing'); root.remove(); document.title = title0;
    if (endPrint === end) endPrint = null;
  };
  endPrint = end;
  const t0 = performance.now();
  try { print(); } catch (e) { end(); toast('สั่งพิมพ์ไม่สำเร็จ กรุณาเปิดหน้านี้ด้วย Chrome หรือ Safari', true); return; }
  // เบราว์เซอร์มือถือคืนค่า print() ทันทีแล้วค่อยสร้างตัวอย่าง: แตะซ้ำสองสามวินาทีแรกต้องไม่ล้างกระดาษ ไม่งั้นได้หน้าว่าง
  // (เดสก์ท็อปค้างรอจนปิดตัวอย่างแล้ว จึงเริ่มฟังได้เลย)
  const arm = () => {
    if (endPrint !== end) return;
    EV.forEach(t => addEventListener(t, end, { capture: true, passive: true }));
    addEventListener('pagehide', end);
  };
  if (performance.now() - t0 > 400) arm(); else setTimeout(arm, 2500);
  // เบราว์เซอร์ในแอป (LINE/Facebook/Instagram ฯลฯ) มักสั่งพิมพ์ไม่ได้และไม่แจ้งอะไร
  if (/\bLine\/|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|TikTok|; wv\)/i.test(navigator.userAgent))
    toast('หากหน้าต่างพิมพ์ไม่แสดง กรุณาเปิดหน้านี้ด้วย Chrome หรือ Safari แล้วสั่งพิมพ์อีกครั้ง', 'info');
}

// ---------- ส่วนหัว เมนู และส่วนท้าย (หน้าบ้าน) ----------
function favicon() { if (!$('link[rel=icon]')) document.head.insertAdjacentHTML('beforeend', `<link rel="icon" href="${esc(SITE.schoolLogo)}">`); }
function layout(active) {
  favicon();
  const here = (h) => h.split('#')[0] === active;
  const mi = ([h, i, t, d]) => `<a class="mi" href="${h}"${here(h) && !h.includes('#') ? ' aria-current="page"' : ''}><span class="ib">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span></a>`;
  const cur = h => here(h) ? ' aria-current="page"' : '';
  const within = (...l) => l.includes(active) ? ' aria-current="true"' : '';   // ปุ่มเมนูย่อยที่หน้าปัจจุบันอยู่ข้างใน
  $('#top')?.remove();   // โครงหัวเว็บที่จองพื้นที่ไว้ในไฟล์ .html (หน้าไม่ขยับตอนเมนูขึ้น)
  document.body.insertAdjacentHTML('afterbegin', `
  <a class="skip" href="#main">ข้ามไปเนื้อหา</a>
  <div class="demo">ต้นแบบโครงงานเพื่อการศึกษา ไม่ใช่เว็บไซต์ของการรถไฟแห่งประเทศไทย ไม่สามารถใช้จองจริงได้</div>
  <div class="nav-wrap"><header class="nav">
    <a class="logo" href="index.html">${MARK(34, 'ตรา' + SITE.school)}<b>${esc(SITE.brand)}</b></a>
    <nav class="links" aria-label="เมนูหลัก">
      <a href="index.html"${cur('index.html')}>หน้าแรก</a>
      <div class="has-mega"><button class="link" aria-expanded="false"${within('cars.html', 'quote.html')}>บริการ ${ic('down')}</button>
        <div class="mega">
          <div><h4>เช่ารถ</h4>${MENU.service.map(mi).join('')}</div>
          <div><h4>วางแผนเดินทาง</h4>${MENU.plan.slice(0, 1).map(mi).join('')}</div>
          <div class="feat"><span class="tag">แนะนำ</span><b style="font-size:1.3rem">ทราบรถว่างก่อนวางแผนเดินทาง</b>
            <span class="muted small">ทราบว่ารถว่างหรือเต็ม พร้อมราคาตามอัตราจริง</span>
            <a class="btn" href="quote.html" style="align-self:start">ตรวจคิวและราคา ${ic('arrow')}</a></div>
        </div></div>
      <a href="places.html"${cur('places.html')}>สถานที่ท่องเที่ยว</a>
      <a href="track.html"${cur('track.html')}>ติดตามสถานะ</a>
      <div class="has-mega"><button class="link" aria-expanded="false"${within('info.html', 'about.html')}>ข้อมูล ${ic('down')}</button>
        <div class="mega" style="grid-template-columns:1fr 1fr">
          <div><h4>ข้อมูลการเช่า</h4>${MENU.plan.slice(1).map(mi).join('')}${mi(MENU.info[0])}</div>
          <div><h4>โครงงาน</h4>${MENU.info.slice(1).map(mi).join('')}</div>
        </div></div>
    </nav>
    <span class="sync" id="sync"${sbScope === 'config' && SB_ON ? ' hidden' : ''}>กำลังโหลดคิว…</span>
    ${window.I18N ? I18N.switcher() : ''}
    <button type="button" class="iconbtn" id="zoom">ก</button>
    <a class="btn ${cur('quote.html') ? 'line' : 'grad'} cta" href="quote.html">ขอเช่ารถ ${ic('arrow')}</a>
    <button class="iconbtn burger" aria-label="เปิดเมนู" aria-expanded="false" aria-controls="drawer">${ic('menu')}</button>
  </header></div>
  <div class="drawer" id="drawer"><div class="scrim"></div>
    <nav class="panel" aria-label="เมนู">
      <div class="head"><a class="logo" href="index.html">${MARK()}<b>${esc(SITE.brand)}</b></a>
        <button class="iconbtn" id="closeDrawer" aria-label="ปิดเมนู">${ic('x')}</button></div>
      ${window.I18N ? I18N.switcher('in-drawer') : ''}
      ${mi(['index.html', 'home', 'หน้าแรก', 'ภาพรวมบริการ'])}
      <h4>เช่ารถ</h4>${MENU.service.map(mi).join('')}
      <h4>วางแผนเดินทาง</h4>${MENU.plan.map(mi).join('')}
      <h4>ข้อมูล</h4>${MENU.info.map(mi).join('')}
      <a class="btn grad" href="quote.html">ขอเช่ารถ ${ic('arrow')}</a>
    </nav></div>`);

  document.body.insertAdjacentHTML('beforeend', `
  <nav class="pillbar" aria-label="เมนูลัด">${PILLBAR.map(([h, i, t]) =>
    `<a href="${h}"${cur(h)}${i === 'plus' ? ' class="fab"' : ''}>${i === 'plus' ? `<span class="dot">${ic(i)}</span>` : ic(i)}${t}</a>`).join('')}</nav>
  <footer class="foot"><div class="wrap footbox">
    <div class="foot-top">
      <div class="foot-id"><a class="logo" href="index.html">${MARK()}<b>${esc(SITE.brand)}</b></a>
        <p class="muted small" id="footContact">${esc(SITE.office)}<br>โทร. ${officeTel()}</p>
        <div class="foot-quick">${FOOTQUICK.map(([h, i, t]) => `<a class="iconbtn" href="${h}" aria-label="${t}" title="${t}">${ic(i)}</a>`).join('')}</div></div>
      ${footCol('บริการ', [...MENU.service, ['places.html', 'map', 'สถานที่ท่องเที่ยว']])}
      ${footCol('ข้อมูลการเช่า', [...MENU.plan.slice(1), MENU.info[0]])}
      ${footCol('โครงงาน', MENU.info.slice(1), '<a href="survey.html" data-survey hidden>ประเมินเว็บไซต์นี้</a>')}
    </div>
    <div class="foot-end small">
      <a class="school" href="about.html">${MARK(32, 'ตรา' + SITE.school)}<span>โครงงานนักเรียน<br><b>${esc(SITE.school)}</b></span></a>
      <nav aria-label="นโยบายของเว็บไซต์"><a href="info.html#privacy">ข้อมูลส่วนบุคคล</a><a href="info.html#terms">เงื่อนไขการใช้เว็บไซต์</a><a href="info.html#refs">แหล่งอ้างอิง</a></nav>
      <p class="demofoot">ต้นแบบโครงงานเพื่อการศึกษา ไม่ใช่เว็บไซต์ของการรถไฟแห่งประเทศไทย ไม่สามารถใช้จองจริงได้</p>
    </div>
  </div></footer>`);

  // เปิด/ปิดเมกะเมนูด้วยการคลิก (สำหรับจอสัมผัสและคีย์บอร์ด)
  $$('.has-mega').forEach(m => {
    const b = $('.link', m);
    b.onclick = e => { e.stopPropagation(); const o = !m.classList.contains('open'); $$('.has-mega').forEach(x => { x.classList.remove('open'); $('.link', x).setAttribute('aria-expanded', 'false'); }); m.classList.toggle('open', o); b.setAttribute('aria-expanded', o); };
  });
  const closeMega = ret => $$('.has-mega').forEach(x => { if (!x.classList.contains('open')) return; if (ret && x.contains(document.activeElement)) $('.link', x).focus(); x.classList.remove('open'); $('.link', x).setAttribute('aria-expanded', 'false'); });
  document.addEventListener('click', e => { if (!e.target.closest('.has-mega')) closeMega(false); });
  const drawer = $('#drawer'), burger = $('.burger');
  const setDrawer = o => {
    const was = drawer.classList.contains('open');
    drawer.classList.toggle('open', o); burger.setAttribute('aria-expanded', o);
    [...drawer.parentElement.children].forEach(el => { if (el !== drawer) el.inert = o; });   // เมนูเปิดอยู่ โฟกัสไม่หลุดไปหน้าด้านหลัง
    if (o) $('#closeDrawer').focus(); else if (was) burger.focus();
  };
  burger.onclick = () => setDrawer(true);
  $('#closeDrawer').onclick = $('.scrim').onclick = () => setDrawer(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setDrawer(false); closeMega(true); } });
  zoomControl();
  fitNav();
  addEventListener('resize', () => requestAnimationFrame(fitNav));
  addEventListener('load', fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  // ข้อความในแถบเมนูเปลี่ยนความกว้าง (แปลภาษา โหลดฟอนต์) → ตรวจใหม่
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => fitNav()); $$('.nav .logo, .nav .links, .nav .cta, .nav .langbtn').forEach(e => ro.observe(e)); }
}

// เมนูบนจอใหญ่ล้นแถบ (ภาษาอังกฤษ ตัวอักษรขยาย A+ หน้าต่างแคบ) → ใส่คลาส nav-tight ให้ใช้เมนูแบบมือถือ (ปุ่มเมนู + แถบล่าง) แทน ปุ่มจะไม่ถูกตัดขอบ
function fitNav() {
  const nav = $('.nav'); if (!nav) return;
  const root = document.documentElement;
  const over = () => nav.scrollWidth > nav.clientWidth + 1;
  root.classList.remove('nav-snug', 'nav-tight');
  if (over()) root.classList.add('nav-snug');        // ขั้นแรก: ซ่อนชื่อภาษาและลูกศรบนปุ่ม
  if (over()) root.classList.add('nav-tight');       // ยังไม่พอ: ยุบเมนูเป็นปุ่มสามขีด
}

// ขนาดตัวอักษร: ปุ่ม "ก" เปิดแผงลด/เพิ่มทีละ 10% (90–140%) จำค่าไว้ในเครื่อง · head.js ตั้งขนาดก่อนวาดหน้าด้วยสูตรเดียวกัน
function textSize() {
  let v = 100; try { v = +localStorage.getItem('charterZoom') || 0; v = [100, 120, 140][v] || v; } catch {}   // 0 1 2 = ค่าจากปุ่มรุ่นก่อน
  return Math.min(140, Math.max(90, Math.round(v / 10) * 10 || 100));
}
function zoomControl() {
  const btn = $('#zoom'), pick = document.createElement('div'); pick.className = 'zoompick'; btn.replaceWith(pick); pick.append(btn);
  btn.textContent = 'ก'; btn.title = 'ขนาดตัวอักษร'; btn.setAttribute('aria-label', 'ขนาดตัวอักษร'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'zoomPop');
  btn.insertAdjacentHTML('afterend', `<div class="zoompop" id="zoomPop" role="group" aria-label="ขนาดตัวอักษร" hidden>
    <div class="zoomhead"><b>ขนาดตัวอักษร</b><output id="zoomNow"></output></div>
    <div class="zoomrow"><button type="button" data-z="-10" aria-label="ลดขนาดตัวอักษร"><span>ก</span>−</button><button type="button" data-z="10" aria-label="เพิ่มขนาดตัวอักษร"><span>ก</span>+</button></div>
    <div class="zoombar" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
    <button type="button" class="zoomreset" data-z="0">กลับเป็นขนาดปกติ</button></div>`);
  const pop = $('#zoomPop'), out = $('#zoomNow'); let z = textSize(), dx = 0, dy = 0;
  const show = on => { pop.hidden = !on; btn.setAttribute('aria-expanded', on); if (on) { dx = dy = 0; pop.style.translate = ''; } };
  const apply = () => {
    const a = pop.getBoundingClientRect();
    document.documentElement.style.fontSize = z * 1.125 + '%'; out.textContent = z + '%';
    $$('.zoombar i', pop).forEach((b, i) => b.classList.toggle('on', 90 + i * 10 <= z));
    $$('[data-z]', pop).forEach(b => b.setAttribute('aria-disabled', z === { '-10': 90, 10: 140, 0: 100 }[b.dataset.z]));
    fitNav();
    if (!pop.hidden) { const b = pop.getBoundingClientRect(); dx += a.left - b.left; dy += a.top - b.top; pop.style.translate = `${dx}px ${dy}px`; }   // หัวเว็บขยับตามตัวอักษร แต่แผงอยู่ที่เดิม กดซ้ำได้โดยไม่ต้องเล็งใหม่
  };
  btn.onclick = () => show(pop.hidden);
  pop.onclick = e => {
    const b = e.target.closest('[data-z]'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
    z = +b.dataset.z ? Math.min(140, Math.max(90, z + +b.dataset.z)) : 100; try { localStorage.setItem('charterZoom', z); } catch {} apply();
  };
  document.addEventListener('click', e => { if (!pick.contains(e.target)) show(false); }, true);
  document.addEventListener('focusin', e => { if (!pick.contains(e.target)) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { show(false); btn.focus(); } });
  apply();
}

function showSync(info) {
  const el = $('#sync'); if (!el) return;
  const hm = String(info.time || '').split(' ').pop();
  const map = { github: ['ok', `คิวล่าสุด ${hm}`, `คิวล่าสุดจาก GitHub · ${info.time}`], pages: ['warn', 'คิวอาจล่าช้า ~10 นาที', 'อ่านคิวจากไฟล์บน GitHub Pages ซึ่งอาจล่าช้าประมาณ 10 นาที'], none: ['', 'ข้อมูลในเครื่องนี้', 'ไม่สามารถอ่านคิวส่วนกลางได้ ระบบใช้ข้อมูลในเครื่องนี้เท่านั้น'],
    live: ['ok live', 'ข้อมูลล่าสุด', `เชื่อมต่อฐานข้อมูลแบบเรียลไทม์ เมื่อข้อมูลเปลี่ยนแปลง หน้านี้จะปรับปรุงโดยอัตโนมัติ · ${info.time}`],
    sb: ['ok', `คิวล่าสุด ${hm}`, `คิวล่าสุดจากฐานข้อมูล · ${info.time}`],
    sberr: ['', 'ข้อมูลในเครื่องนี้', `ไม่สามารถเชื่อมต่อฐานข้อมูลได้: ${info.err || ''} · ระบบใช้ข้อมูลในเครื่องนี้เท่านั้น`] };
  const [cls, text, full] = map[info.source] || map.none;
  el.className = 'sync ' + cls; el.textContent = text; el.title = full;
  el.hidden = sbScope === 'config' && SB_ON && info.source !== 'sberr';   // หน้าข้อมูลไม่ได้อ่านคิว จึงไม่บอกว่าคิวล่าสุดเมื่อไร
  fitNav();
}

// ชื่อเว็บและแถบแจ้งต้นแบบตามที่ตั้งจากหลังบ้าน · จำไว้ในเครื่อง หน้าถัดไปจึงวาดชื่อถูกตั้งแต่แรก (แถบ: head.js ซ่อนก่อนวาด)
try { SITE.brand = (localStorage.getItem('charterBrand') || '').slice(0, 40) || SITE.brand; SITE.demo = localStorage.getItem('charterDemo') !== '0'; SITE.foot = localStorage.getItem('charterFoot') === 'box' ? 'box' : 'full'; } catch {}
function siteName() {
  $$('.logo b, [data-brand]').forEach(e => { if (e.textContent !== SITE.brand) e.textContent = SITE.brand; });
  document.documentElement.classList.toggle('nodemo', !SITE.demo);
  document.documentElement.classList.toggle('footcard', SITE.foot === 'box');   // ท้ายเว็บ: เต็มความกว้าง (ค่าเริ่มต้น) หรือแบบกล่อง
  try { localStorage.setItem('charterDemo', SITE.demo ? '1' : '0'); localStorage.setItem('charterBrand', SITE.brand); localStorage.setItem('charterFoot', SITE.foot); } catch {}
}
// ประกาศจากหลังบ้าน (แสดงใต้เมนูทุกหน้า) และข้อมูลติดต่อที่อาจถูกแก้จาก config
function siteBits() {
  const old = $('#notice'); if (old) old.remove();
  if (NOTICE.on && NOTICE.text) {
    const nav = $('.nav-wrap');
    nav?.insertAdjacentHTML('afterend', `<div id="notice" class="notice ${NOTICE.level === 'warn' ? 'warn' : ''}" role="${NOTICE.level === 'warn' ? 'alert' : 'status'}">
      ${ic(NOTICE.level === 'warn' ? 'alert' : 'megaphone')}<span>${esc(NOTICE.text)}</span></div>`);
  }
  const fc = $('#footContact'); if (fc) fc.innerHTML = `${esc(SITE.office)}<br>โทร. ${officeTel()}`;
  $$('.tel').forEach(e => e.innerHTML = officeTel());
  $$('[data-online]').forEach(e => { const k = e.dataset.online; e.hidden = k === 'off' ? ONLINE.on : !ONLINE[k]; });   // ข้อความคนละแบบเมื่อเปิดหรือปิดขั้นตอนออนไลน์
  $$('[data-survey]').forEach(e => e.hidden = !SURVEY.open);   // แสดงเมื่อหลังบ้านเปิดรับแบบประเมิน
  $$('.discount').forEach(e => e.textContent = `${DISCOUNT_NOTE()} โทร. ${telText()}`);   // หมายเหตุส่วนลด (ทุกหน้าที่มี)
}

// รอข้อมูลนาน (เน็ตช้า) ให้บอกว่ากำลังโหลด ไม่ให้เข้าใจว่าเว็บเสีย · รอไม่ถึง ms ไม่ขึ้นอะไรเลย
async function slowNote(p, ms = 1500) {
  const t = setTimeout(() => document.body.insertAdjacentHTML('beforeend',
    '<div class="loadnote" role="status">กำลังโหลดข้อมูลล่าสุด… หากอินเทอร์เน็ตช้าอาจใช้เวลาสักครู่</div>'), ms);
  try { return await p; }
  finally { clearTimeout(t); $$('.loadnote').forEach(e => e.remove()); }
}

// เริ่มหน้า: วางเมนู → โหลดคิวและอัตรา → วาดเนื้อหา → (Supabase) ฟังการเปลี่ยนแปลงแบบเรียลไทม์
//   render คืนฟังก์ชันได้ ใช้แทนการวาดใหม่ทั้งหน้าเมื่อข้อมูลเปลี่ยน: live(ชนิดที่เปลี่ยน, รายการคิวที่เปลี่ยน)
//   ไม่คืน = วาดใหม่ทั้งหน้าเมื่อค่าเว็บเปลี่ยน (รถ อัตรา สถานี ประกาศ)
//   หน้าที่ใช้คิว (QUEUE_PAGES) รอข้อมูลล่าสุดก่อนวาด และฟังเรียลไทม์ · หน้าข้อมูล: วาดทันทีจากค่าที่จำไว้ แล้ววาดใหม่เฉพาะเมื่อค่าเว็บมีรุ่นใหม่
const QUEUE_PAGES = ['quote.html', 'track.html'];
async function boot(active, render) {
  const queue = QUEUE_PAGES.includes(active);
  sbScope = queue ? 'queue' : 'config';
  if (window.I18N && I18N.ready) await withTimeout(I18N.ready, 6000).catch(() => {});   // อังกฤษ/จีน: รอไฟล์คำแปล (โหลดไม่ได้ = แสดงภาษาไทย)
  layout(active);
  icons();
  window.helperInit?.();   // ผู้ช่วย "น้องราง" (js/helper.js)
  let live, ver = null;
  if (!queue && SB_ON) { applyCached(); siteBits(); live = render(); icons(); watchSlides(); ver = cfgVersion; }
  showSync(await (ver === null ? slowNote(syncAll()) : syncAll()));
  countVisit(active); window.loadReviews?.();   // รีวิว (js/reviews.js) เฉพาะหน้าที่โหลดไฟล์นี้
  if (queue && lastSync.source === 'sberr' && !cfgVersion) applyCached();   // ติดต่อฐานข้อมูลไม่ได้: ใช้อัตราล่าสุดที่จำไว้ ให้ตรงกับหน้าข้อมูล
  if (ver === null || cfgVersion !== ver) {
    const was = $$('#main details').map(d => d.open), had = ver !== null;   // วาดซ้ำแล้วกล่องที่ผู้ใช้เปิดอ่านอยู่ยังเปิด
    siteBits(); live = render(); icons(); watchSlides();
    const now = $$('#main details'); if (had && now.length === was.length) now.forEach((d, i) => { if (was[i]) d.open = true; });
  }
  live ||= kinds => { if (kinds.has('config') || kinds.has('resync')) render(); };
  window.appReady?.();   // วาดหน้าเสร็จ (js/guard.js ไม่ต้องเตือน)
  const tell = (kinds, recs) => { siteBits(); live(kinds, recs); icons(); watchSlides(); };
  if (SB_ON && sbClient && queue) {
    let kinds = new Set(), recs = [], t;
    sbLive((kind, r) => {
      kinds.add(kind); if (kind === 'bookings') recs.push(r);
      clearTimeout(t);
      t = setTimeout(() => { const k = kinds, rs = recs; kinds = new Set(); recs = []; tell(k, rs); }, 200);
    });
  }
  // กดย้อนกลับแล้วเบราว์เซอร์คืนหน้าเดิมทั้งหน้า: คิวและอัตราที่เห็นอาจเก่าแล้ว ดึงใหม่
  addEventListener('pageshow', async e => {
    if (!e.persisted) return;
    const v = cfgVersion; showSync(await syncAll());
    if (queue || cfgVersion !== v) tell(new Set(['resync']), []);
  });
}

// ---------- สิ่งอำนวยความสะดวก: เลือกไอคอนจากคำในข้อความ ----------
const AMEN_ICONS = [
  [/ปรับอากาศ|แอร์/, 'snow'], [/ไมโครโฟน|เครื่องเสียง/, 'mic'], [/คาราโอเกะ|ดนตรี|เพลง/, 'music'],
  [/โทรทัศน์|ทีวี|จอ/, 'tv'], [/เตียง|ห้องนอน/, 'bed'], [/ห้องน้ำ|สุขา/, 'bath'],
  [/ครัว|กาแฟ|บาร์|อาหาร|เครื่องดื่ม/, 'cup'], [/ปลั๊ก|ชาร์จ/, 'plug'], [/wi-?fi|ไวไฟ|อินเทอร์เน็ต/i, 'wifi'],
  [/หน้าต่าง|ชมวิว/, 'eye'], [/เก้าอี้|เบาะ|โซฟา|ที่นั่ง/, 'seat'], [/ประตู|ป้าย/, 'ok'], [/ชั้นวาง|สินค้า/, 'grid'], [/โต๊ะ|ประชุม/, 'users'],
];
const amenIcon = t => (AMEN_ICONS.find(([re]) => re.test(t)) || [, 'ok'])[1];
const amenList = (list, cls = 'amen', max = 99) => list.length
  ? `<ul class="${cls}">${list.slice(0, max).map(f => `<li>${ic(amenIcon(f), 18)}<span>${esc(f)}</span></li>`).join('')}${list.length > max ? `<li class="muted"><span>และอีก ${list.length - max} รายการ</span></li>` : ''}</ul>` : '';

// ---------- สไลด์ภาพ (เลื่อนด้วยนิ้ว ลูกศร จุด หรือปุ่มคีย์บอร์ด · กดภาพเพื่อดูเต็มจอ) ----------
//   ภาพแรกโหลดทันที ภาพที่เหลือพักไว้ (data-src) แล้วเติมหลังหน้าโหลดเสร็จเมื่อสไลด์อยู่บนจอ หรือเมื่อผู้ใช้แตะสไลด์ (fillSlides)
const fillSlides = (root = document) => $$('.track img[data-src]', root).forEach(i => { if (i.dataset.srcset) i.srcset = i.dataset.srcset; i.src = i.dataset.src; i.removeAttribute('data-srcset'); i.removeAttribute('data-src'); });
const slideSeen = window.IntersectionObserver && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { slideSeen.unobserve(e.target); fillSlides(e.target); } }));
function watchSlides() {
  const go = () => $$('.slider').forEach(s => { if ($('.track img[data-src]', s)) slideSeen ? slideSeen.observe(s) : fillSlides(s); });
  document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
}
['pointerover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const s = e.target.closest?.('.slider'); if (s) fillSlides(s); }, { passive: true }));
addEventListener('beforeprint', () => fillSlides());
function slider(imgs, name, opt = {}) {
  if (!imgs.length) return `<div class="noimg ${opt.cls || ''}">${ic('train', 40)}<span class="small">ยังไม่มีภาพ</span></div>`;
  const n = imgs.length, srcs = imgs.map(f => esc(imgUrl(f))), sets = imgs.map(f => imgSet(f, opt.sizes || '(min-width: 1101px) 360px, (min-width: 500px) 90vw, 210px')), later = k => k && opt.cls !== 'big';
  return `<div class="slider ${opt.cls || ''}" data-name="${esc(name)}" tabindex="0" role="region" aria-roledescription="สไลด์ภาพ" aria-label="ภาพ${esc(name)} ${n} ภาพ ใช้ปุ่มลูกศรซ้ายขวาเพื่อเลื่อน">
    <div class="track" tabindex="-1">${srcs.map((s, k) => `<img ${later(k) ? `data-src="${s}"${sets[k].replace(' srcset=', ' data-srcset=')}` : `src="${s}"${sets[k]}`} alt="${esc(name)} ภาพที่ ${k + 1} จาก ${n}" ${opt.eager && k === 0 ? 'loading="eager" fetchpriority="high" decoding="async"' : `loading="lazy"${k ? ' fetchpriority="low"' : ''}`} data-k="${k}" draggable="false">`).join('')}</div>
    ${n > 1 ? `<button type="button" class="sbtn prev" aria-label="ภาพก่อนหน้า">${ic('left')}</button>
      <button type="button" class="sbtn next" aria-label="ภาพถัดไป">${ic('right')}</button>
      <div class="dots">${srcs.map((s, k) => `<button type="button" tabindex="-1" data-go="${k}" aria-label="ไปภาพที่ ${k + 1}" aria-current="${!k}"></button>`).join('')}</div>` : ''}
    <span class="count" aria-hidden="true">${ic('image', 14)} <b>1</b>/${n}</span>
    ${opt.zoom === false ? '' : `<button type="button" class="sbtn full" aria-label="ดูภาพเต็มจอ">${ic('expand')}</button>`}
  </div>`;
}
const slideIndex = s => { const t = $('.track', s); return Math.round(t.scrollLeft / Math.max(1, t.clientWidth)); };
function slideTo(s, k) {
  fillSlides(s);
  const t = $('.track', s), n = t.children.length, from = slideIndex(s);
  k = (k + n) % n;
  // เลื่อนนุ่มเฉพาะภาพถัดไป/ก่อนหน้า · กระโดดไปภาพไกล (กดภาพเล็ก/จุด) ให้ไปทันที
  const smooth = Math.abs(k - from) === 1 && !calm();
  t.scrollTo({ left: k * t.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  if (!smooth) slideMark(s);
}
function slideMark(s) {
  const k = slideIndex(s), c = $('.count b', s);
  if (c) c.textContent = k + 1;
  $$('.dots button', s).forEach((d, i) => d.setAttribute('aria-current', i === k));
  const g = s.nextElementSibling;   // ภาพเล็กใต้สไลด์ (หน้าประเภทรถ)
  if (g?.classList.contains('gthumbs')) {
    $$('[data-go]', g).forEach((b, i) => b.setAttribute('aria-current', i === k));
    const b = $(`[data-go="${k}"]`, g);   // แถวภาพเล็กเลื่อนตามภาพที่ดูอยู่
    if (b && g.scrollWidth > g.clientWidth) g.scrollTo({ left: b.offsetLeft - (g.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  }
}
function lightbox(s, k) {
  let d = $('#lightbox');
  if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="lightbox" class="lightbox" aria-label="ดูภาพเต็มจอ"><button type="button" class="iconbtn lbclose" aria-label="ปิด">' + ic('x') + '</button><div class="lbbody"></div></dialog>'); d = $('#lightbox'); d.addEventListener('click', e => { if (e.target === d || e.target.closest('.lbclose')) d.close(); }); }
  const imgs = $$('.track img', s).map(i => i.dataset.src || i.getAttribute('src'));
  $('.lbbody', d).innerHTML = slider(imgs, s.dataset.name, { cls: 'big', zoom: false, sizes: '100vw' });
  d.showModal();
  const ns = $('.slider', d); requestAnimationFrame(() => { $('.track', ns).scrollLeft = k * $('.track', ns).clientWidth; slideMark(ns); ns.focus(); });
}
document.addEventListener('click', e => {
  const s = e.target.closest('.slider'); if (!s) return;
  if (e.target.closest('.prev')) slideTo(s, slideIndex(s) - 1);
  else if (e.target.closest('.next')) slideTo(s, slideIndex(s) + 1);
  else if (e.target.closest('[data-go]')) slideTo(s, +e.target.closest('[data-go]').dataset.go);
  else if (e.target.closest('.full') || (e.target.matches('.track img') && !s.classList.contains('big'))) lightbox(s, slideIndex(s));
});
document.addEventListener('keydown', e => {
  const s = e.target.closest?.('.slider'); if (!s) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); slideTo(s, slideIndex(s) - 1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); slideTo(s, slideIndex(s) + 1); }
  if (e.key === 'Enter' && !s.classList.contains('big') && e.target === s) lightbox(s, slideIndex(s));
});
document.addEventListener('scroll', e => { const s = e.target.closest?.('.slider'); if (s) { fillSlides(s); slideMark(s); } }, true);

// ---------- การ์ดที่ใช้หลายหน้า ----------
function carCard(C, i) {
  const from = startPrice(C);
  return `<article class="card car">
    ${slider(C.imgs, C.name, { sizes: '210px' })}
    <div class="pad">
      <h3>${esc(C.name)}</h3>
      ${window.revShort ? `<p class="revline" data-revshort="${i}"${revShort(i) ? '' : ' hidden'}>${revShort(i)}</p>` : ''}
      <p class="muted">${esc(C.use)}</p>
      ${amenList(C.features, 'amen', 4)}
      <p class="pfrom"><span>${from ? `เริ่มต้น <b class="price">${baht(from)}</b> / ${esc(C.unit)}${C.daily ? '<span> ต่อวัน</span>' : ''}` : '<b>สอบถามราคาจากเจ้าหน้าที่</b>'}</span>${C.seats ? ` <span class="small muted">${C.seats} ที่นั่ง</span>` : ''}</p>
      <div class="actions" style="margin:12px 0 0"><a class="btn grad" href="quote.html?car=${i}" aria-label="ดูวันว่าง · ${esc(C.name)}">ดูวันว่าง ${ic('arrow')}</a>
        <a class="btn line" href="cars.html#car${i}" aria-label="รายละเอียด ${esc(C.name)}">รายละเอียด</a></div>
    </div>
  </article>`;
}
// รูป ลิงก์ และเครดิตของที่เที่ยว: ที่ตั้งไว้ที่ตัวสถานที่ (หลังบ้าน) มาก่อน ไม่มีก็ใช้ค่ามาตรฐาน PLACE_EXTRA ที่ชื่อตรงกัน
// ไม่ตั้งลิงก์เอง = เปิด Google Maps ค้นหาสถานที่นั้น
function placeInfo(p) {
  const d = PLACE_EXTRA[p.name] || {}, own = !!(p.img && p.by);   // ตั้งรูปเองพร้อมเครดิต → ใช้ของตัวเอง · รูปที่ไม่มีเครดิตไม่แสดง
  const q = d.q || [...new Set([p.name, p.stn])].join(' ');
  let enc; try { enc = encodeURIComponent(q); } catch { enc = encodeURIComponent(q.replace(/[\uD800-\uDFFF]/g, '')); }   // มีครึ่งอีโมจิ (surrogate เดี่ยว) → ตัดทิ้ง ไม่ให้ทั้งหน้าพัง
  return { img: own ? p.img : d.img || '', by: own ? p.by : d.by || '', src: own ? '' : d.src || '', custom: !!p.link,
    url: p.link || `https://www.google.com/maps/search/?api=1&query=${enc}` };
}
// รูปที่เที่ยวที่มากับเว็บมีรุ่น WebP กว้าง 400 และ 800px · first = การ์ดแรกบนจอ โหลดก่อนรูปอื่น
const placeSet = f => /^photos\/places\/[\w-]+\.jpg$/.test(f) ? ` srcset="${f.replace('.jpg', '-400.webp')} 400w, ${f.replace('.jpg', '-800.webp')} 800w" sizes="(min-width: 560px) 370px, 92vw"` : '';
function placeCard(p, first = false) {
  const prices = shownCars().map(([c, i]) => priceOf({ car: i, stn: p.stn, date: '2001-01-01', trip: 0 })).filter(Boolean); // 1 ม.ค. 2001 เป็นวันจันทร์ ใช้หาอัตราวันธรรมดา
  const st = stationOf(p.stn), pi = placeInfo(p), name = esc(p.name), url = esc(pi.url), out = 'target="_blank" rel="noopener noreferrer"';
  const more = pi.custom ? 'ข้อมูลเพิ่มเติม' : 'ดูแผนที่';
  return `<article class="card place">
    <div class="ph">
      <span class="noimg" aria-hidden="true">${ic('map', 36)}</span>
      ${pi.img ? `<a class="pimg" href="${url}" ${out} tabindex="-1" aria-hidden="true"><img src="${esc(pi.img)}"${placeSet(pi.img)} alt="${name}" width="800" height="533" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer" data-ph></a>` : ''}
    </div>
    <div class="pad">
      <h3>${name}</h3>
      <p class="muted">${esc(p.desc)}</p>
      <p class="small stnline">${ic('map')}<span><span>${esc(sName(p.stn))}</span>${st?.km != null ? ` <span class="nw muted">${kmText(st.km)}</span>` : ''}</span></p>
      ${prices.length ? `<p class="small pfrom">เริ่มต้น <b class="price">${baht(Math.min(...prices))}</b></p>` : ''}
      ${typeof placeTrip === 'function' ? placeTrip(p.name) : ''}
      <div class="actions">
        <a class="btn grad small" href="quote.html?stn=${encodeURIComponent(st?.name || p.stn)}" aria-label="ดูวันว่าง · ${name}">ดูวันว่าง ${ic('arrow', 16)}</a>
        <a class="btn line small" href="${url}" ${out} aria-label="${more} ${name} (เปิดแท็บใหม่)">${more} ${ic('ext', 16)}</a>
      </div>
    </div>
  </article>`;
}
// รายการเครดิตภาพใต้การ์ดที่เที่ยว: ชื่อไฟล์ต้นฉบับ ผู้ถ่าย สัญญาอนุญาต (ลิงก์ไปเนื้อหาสัญญา) และบอกว่าย่อ/ตัดภาพ
// สร้างจาก PLACE_EXTRA และเครดิตที่ตั้งเองในหลังบ้าน จึงตรงกับภาพบนการ์ดเสมอ (ผู้ถ่ายบางคนขอรูปแบบเครดิตไว้ เช่น ภาพพัทยา: ชื่อไฟล์ + from Wikimedia Commons + ผู้ถ่าย + สัญญา + ระบุว่าตัดภาพ)
const LICENSE_URL = { 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/' };
const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
function carCredits(cars) {
  const out = 'target="_blank" rel="noopener noreferrer"';
  return cars.flatMap(([C]) => C.imgs.filter(f => Object.prototype.hasOwnProperty.call(CAR_CREDIT, f)).map(f => {
    const [file, who, lic] = CAR_CREDIT[f];
    return `<li><b>${esc(C.name)}</b> · <a href="${COMMONS}${encodeURIComponent(file.replace(/ /g, '_'))}" ${out} translate="no">“${esc(file)}”</a> จาก Wikimedia Commons โดย <span translate="no">${esc(who)} · <a href="${LICENSE_URL[lic]}" ${out}>${esc(lic)}</a></span> · <span>ย่อขนาดและตัดภาพ</span></li>`;
  })).join('');
}
function creditList(list) {
  const out = 'target="_blank" rel="noopener noreferrer"';
  return list.map(p => {
    const pi = placeInfo(p); if (!pi.img || !pi.by) return '';
    const i = pi.by.lastIndexOf(' · '), who = i > 0 ? pi.by.slice(0, i) : pi.by, lic = i > 0 ? pi.by.slice(i + 3) : '';
    let file = ''; try { file = pi.src ? decodeURIComponent(pi.src.split('/wiki/File:')[1] || '').replace(/_/g, ' ') : ''; } catch { file = ''; }
    const licHtml = !lic ? '' : ' · ' + (Object.prototype.hasOwnProperty.call(LICENSE_URL, lic) ? `<a href="${LICENSE_URL[lic]}" ${out}>${esc(lic)}</a>` : esc(lic));
    return `<li><b>${esc(p.name)}</b> · ${file ? `<a href="${esc(pi.src)}" ${out} translate="no">“${esc(file)}”</a> จาก Wikimedia Commons โดย ` : ''}<span translate="no">${esc(who)}${licHtml}</span>${pi.src ? ' · <span>ย่อขนาดและตัดภาพ</span>' : ''}</li>`;
  }).join('');
}
// รูปที่เที่ยวโหลดไม่ขึ้น (ออฟไลน์ ไฟล์หาย) → ซ่อนรูปกับเครดิต เหลือพื้นอ่อนและอีโมจิของการ์ด
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.srcset) return t.removeAttribute('srcset');   // ไม่มีรุ่นเล็ก: ใช้รูปเต็ม
  if (t && t.tagName === 'IMG' && t.hasAttribute('data-ph')) t.closest('.ph')?.classList.add('off'); }, true);
const shownPlaces = () => PLACES.filter(p => { const st = stationOf(p.stn); return st && !st.hidden; });
