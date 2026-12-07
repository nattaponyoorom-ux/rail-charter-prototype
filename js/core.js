// =====================================================================
//  ฟังก์ชันกลางที่ทุกหน้าใช้ร่วมกัน
// =====================================================================

// เมนูหน้าบ้าน — เพิ่ม/ลบเมนูที่นี่
const PAGES = [
  ['index.html', 'หน้าแรก'],
  ['cars.html', 'ประเภทรถ'],
  ['places.html', 'ที่เที่ยว'],
  ['quote.html', 'ตรวจคิวและราคา'],
  ['track.html', 'ติดตามสถานะ'],
  ['info.html', 'เงื่อนไขและติดต่อ'],
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const baht = n => Number(n).toLocaleString('th-TH') + ' บาท';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => new Date(s + 'T00:00');
const thDate = s => toDate(s).toLocaleDateString('th-TH', { dateStyle: 'long' });
const nowText = () => new Date().toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
const imgUrl = f => SITE.img + f;
const DEST = [...ZONES.near, ...ZONES.far];
const isNear = i => +i < ZONES.near.length;

// ---------- ที่เก็บข้อมูล (ต้นแบบ: เก็บในเบราว์เซอร์) ----------
const KEY = 'charterDemo.v2';
let memory = [];
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || memory; } catch { return memory; } }
function save(list) { memory = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} }
const findRef = ref => load().find(q => q.ref === String(ref).trim().toUpperCase());

// ---------- วันทำการ ----------
const isHoliday = d => HOLIDAYS.fixed.includes(iso(d).slice(5)) || HOLIDAYS.extra.includes(iso(d));
const isWorkday = d => d.getDay() % 6 !== 0 && !isHoliday(d);
const isWeekend = s => toDate(s).getDay() % 6 === 0;
function today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
// จำนวนวันทำการระหว่างวันนี้กับวันเดินทาง (ไม่นับวันนี้และวันเดินทาง)
function workdaysBetween(from, to) {
  let n = 0;
  for (let d = addDays(from, 1); d < to; d = addDays(d, 1)) if (isWorkday(d)) n++;
  return n;
}
const workdaysUntil = s => workdaysBetween(today(), toDate(s));
function firstBookable() { let d = today(); while (workdaysBetween(today(), d) < RULES.leadWorkdays) d = addDays(d, 1); return d; }
// วันสุดท้ายที่ยื่นหนังสือได้
function submitDeadline(s) { let d = addDays(toDate(s), -1); while (workdaysBetween(d, toDate(s)) < RULES.leadWorkdays) d = addDays(d, -1); return iso(d); }

// ---------- ราคาและคิว ----------
// คืนค่า null ถ้าตารางไม่มีราคานี้
function priceOf(car, dest, date, trip) {
  const C = CARS[car];
  if (!C || C.noDest.includes(+dest)) return null;
  return C.rates[isNear(dest) ? 'near' : 'far'][(isWeekend(date) ? 2 : 0) + (+trip)];
}
const holds = q => q.st >= 1;
function used(car, date, except) { return load().filter(q => q.car === +car && q.date === date && holds(q) && q.ref !== except).length; }
const free = (car, date) => CARS[car].cap - used(car, date);
function newRef() { const a = crypto.getRandomValues(new Uint32Array(2)); return 'DEMO-' + (a[0].toString(36) + a[1].toString(36)).slice(0, 6).toUpperCase(); }

// ---------- สถานะ ----------
function statusName(st) { return st == null ? 'ยังไม่ได้ส่งคำขอ' : (OFF[st] || FLOW[st]); }
function badge(st) {
  const cls = st == null ? 'muted' : st < 0 ? 'bad' : st === 0 ? 'warn' : 'ok';
  const icon = st == null ? '○' : st < 0 ? '✖' : st === 0 ? '⏳' : '✔';
  return `<span class="badge ${cls}">${icon} ${statusName(st)}</span>`;
}

// ---------- ใบประเมินราคา (ใช้ทั้งหน้าบ้านและหลังบ้าน) ----------
function quoteHTML(q) {
  const C = CARS[q.car];
  const deposit = q.who === 'gov' ? 'ได้รับผ่อนผัน' : baht(q.price * RULES.depositPct / 100);
  return `<article class="quote" id="print-area">
    <div class="quote-head">
      <div>
        <div class="brand-dark">${SITE.brand}</div>
        <h2>ใบประเมินราคาเบื้องต้น</h2>
        <p class="muted">ตัวอย่างเพื่อการศึกษา · ยังไม่ใช่การจองและไม่ใช่ใบเสร็จ</p>
      </div>
      <div class="qr">${q.st == null ? '<span class="muted small">QR จะแสดงหลังส่งคำขอ</span>' : ''}</div>
    </div>
    <dl class="meta">
      <dt>เลขอ้างอิง</dt><dd><b class="ref">${q.ref}</b></dd>
      <dt>สถานะ</dt><dd>${badge(q.st)}</dd>
      <dt>ออกเมื่อ</dt><dd>${q.made}</dd>
      <dt>ผู้ติดต่อ</dt><dd>${esc(q.name)}${q.org ? ' · ' + esc(q.org) : ''}<br>${esc(q.phone)}</dd>
      <dt>ยื่นหนังสือภายใน</dt><dd>${thDate(submitDeadline(q.date))}</dd>
    </dl>
    <table class="lines">
      <tr><td>รถ</td><td>${C.group} ${C.name}</td></tr>
      <tr><td>เส้นทาง</td><td>กรุงเทพ – ${DEST[q.dest]}</td></tr>
      <tr><td>วันเดินทาง</td><td>${thDate(q.date)} · ${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'} · ${isWeekend(q.date) ? 'อัตราเสาร์-อาทิตย์' : 'อัตราจันทร์-ศุกร์'}</td></tr>
      ${q.people ? `<tr><td>จำนวนผู้เดินทาง</td><td>${q.people} คน</td></tr>` : ''}
      <tr class="total"><td>ค่าเช่า (ต่อ${C.unit})</td><td>${baht(q.price)}</td></tr>
      <tr><td>เงินมัดจำ ${RULES.depositPct}% (หักเป็นส่วนหนึ่งของค่าเช่า)</td><td>${deposit}</td></tr>
      <tr><td>เงินประกันความเสียหาย (คืนเมื่อส่งมอบรถครบ)</td><td>${baht(q.price)}</td></tr>
    </table>
    <p class="small muted">ยังไม่รวมค่าเจ้าหน้าที่ควบคุมเครื่องเสียง ${baht(RULES.soundFee)}/เที่ยว และค่าเสียประโยชน์รอคอยกรณีรอเกิน ${RULES.waitHours} ชั่วโมง ·
    ${SITE.rateVersion} · ขบวนพิเศษต้องให้เจ้าหน้าที่ประเมิน</p>
  </article>`;
}
function drawQR(q) {
  const box = $('#print-area .qr');
  if (!box || q.st == null || !window.QRCode) return;
  box.innerHTML = '';
  new QRCode(box, { text: new URL('track.html?ref=' + q.ref, location.href).href, width: 120, height: 120 });
}

// ---------- ส่วนหัว/ท้าย ----------
function layout(active, staff = false) {
  const links = staff
    ? '<a href="index.html">← กลับหน้าเว็บลูกค้า</a>'
    : PAGES.map(([h, t]) => `<a href="${h}"${h === active ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `
    <a class="skip" href="#main">ข้ามไปเนื้อหา</a>
    <div class="demo">ต้นแบบโครงงานเพื่อการศึกษา ไม่ใช่เว็บไซต์ของการรถไฟแห่งประเทศไทย ใช้จองจริงไม่ได้</div>
    <header class="top">
      <a class="brand" href="index.html">${SITE.brand}${staff ? ' <span class="tag">หลังบ้าน</span>' : ''}</a>
      <button class="ghost menu" aria-expanded="false" aria-controls="nav">☰ เมนู</button>
      <nav id="nav" aria-label="เมนูหลัก">${links}</nav>
      <button class="ghost" id="zoom" aria-label="ขยายตัวอักษร">ก+</button>
    </header>`);
  document.body.insertAdjacentHTML('beforeend', `
    <footer class="foot"><div class="wrap">
      <div><b>${SITE.name}</b><br>${SITE.office}<br>โทร ${SITE.phone}</div>
      <div class="small">ข้อมูลอัตราและเงื่อนไขสรุปจาก railway.co.th · ${SITE.rateVersion}<br>
      ภาพตู้โดยสาร: การรถไฟแห่งประเทศไทย<br>${staff ? '' : '<a href="staff.html">สำหรับเจ้าหน้าที่</a>'}</div>
    </div></footer>`);
  const menu = $('.menu'), nav = $('#nav');
  menu.onclick = () => { const o = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', o); };
  const sizes = [18, 22, 26];
  let z = 0; try { z = +localStorage.getItem('charterZoom') || 0; } catch {}
  const apply = () => { document.documentElement.style.fontSize = sizes[z] + 'px'; $('#zoom').textContent = ['ก+', 'ก++', 'ก−'][z]; };
  $('#zoom').onclick = () => { z = (z + 1) % 3; try { localStorage.setItem('charterZoom', z); } catch {} apply(); };
  apply();
}

// การ์ดรถแบบย่อ
function carCard(C, i) {
  const min = Math.min(...C.rates.near);
  return `<article class="card car">
    ${C.imgs[0] ? `<img src="${imgUrl(C.imgs[0])}" alt="ภายใน${C.name}" loading="lazy">` : `<div class="noimg">ยังไม่มีภาพประกอบ</div>`}
    <div class="pad">
      <span class="chip" style="--c:${C.color}">${C.group}</span>
      <h3>${C.name}</h3>
      <p class="muted">${C.use}</p>
      <p>เริ่มต้น <b class="price">${baht(min)}</b> / ${C.unit}</p>
      <a class="btn line" href="quote.html?car=${i}">ตรวจคิวรถนี้</a>
    </div>
  </article>`;
}
function placeCard(p) {
  const prices = CARS.map((c, i) => priceOf(i, p.dest, '2001-01-01', 0)).filter(Boolean); // 2001-01-01 เป็นวันจันทร์ ใช้หาอัตราวันธรรมดา
  return `<article class="card place">
    <div class="icon" aria-hidden="true">${p.icon}</div>
    <h3>${p.name}</h3>
    <p class="muted">${p.desc}</p>
    <p class="small">ปลายทาง: ${DEST[p.dest]}<br>${isNear(p.dest) ? 'ระยะใกล้' : 'ระยะไกล'} · เริ่มต้น <b>${baht(Math.min(...prices))}</b></p>
    <a class="btn line" href="quote.html?dest=${p.dest}">ตรวจคิวไปที่นี่</a>
  </article>`;
}
