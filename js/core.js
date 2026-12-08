// =====================================================================
//  ฟังก์ชันกลางที่ทุกหน้าใช้ร่วมกัน
// =====================================================================

// ---------- เมนู — เพิ่ม/ลบเมนูที่นี่ ----------
// [ลิงก์, ไอคอน, ชื่อ, คำอธิบาย]
const MENU = {
  service: [
    ['cars.html', 'train', 'ประเภทรถ', 'ภาพตู้ สิ่งอำนวยความสะดวก อัตราค่าเช่า'],
    ['quote.html', 'check', 'ตรวจคิวและราคา', 'รู้ว่าว่างหรือเต็ม พร้อมใบประเมิน'],
    ['track.html', 'search', 'ติดตามสถานะ', 'ค้นด้วยเลขอ้างอิงหรือ QR'],
  ],
  plan: [
    ['places.html', 'map', 'ที่เที่ยวตามเส้นทาง', 'จุดหมายและราคาเริ่มต้น'],
    ['info.html#rules', 'file', 'เงื่อนไขการเช่า', 'มัดจำ ยกเลิก เปลี่ยนแปลง'],
    ['info.html#faq', 'help', 'คำถามพบบ่อย', 'คำตอบเรื่องที่ถามบ่อย'],
  ],
  info: [
    ['info.html#contact', 'phone', 'ติดต่อเจ้าหน้าที่', 'ที่อยู่ เบอร์โทร ช่องทางยื่นหนังสือ'],
    ['about.html', 'book', 'เกี่ยวกับโครงงาน', 'ที่มา ยุทธศาสตร์ หลักการออกแบบ'],
    ['staff.html', 'shield', 'สำหรับเจ้าหน้าที่', 'จัดคิว ตรวจใบประเมิน อัปเดตข้อมูล'],
  ],
};
// แถบล่างบนมือถือ (ช่องกลางคือปุ่มใหญ่)
const PILLBAR = [['index.html', 'home', 'หน้าแรก'], ['cars.html', 'train', 'รถ'], ['quote.html', 'plus', 'ตรวจคิว'], ['track.html', 'search', 'ติดตาม'], ['info.html', 'help', 'ข้อมูล']];

// ---------- ตัวช่วย ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const baht = n => Number(n).toLocaleString('th-TH') + ' บาท';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => new Date(s + 'T00:00');
const thDate = s => toDate(s).toLocaleDateString('th-TH', { dateStyle: 'long' });
const nowText = () => new Date().toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
// ภาพ: ลิงก์เต็ม / ภาพที่มากับเว็บ (img/...) / ภาพที่อัปโหลดจากหลังบ้าน (images/...) อ่านตรงจาก repo จึงขึ้นทันที / ชื่อไฟล์บนเว็บการรถไฟฯ
const imgUrl = f => /^(https?:|data:|img\/)/.test(f) ? f
  : f.includes('/') ?`https://raw.githubusercontent.com/${GITHUB.owner}/${GITHUB.repo}/${GITHUB.branch}/${f}`
  : SITE.img + f;
const shownCars = () => CARS.map((c, i) => [c, i]).filter(([c]) => !c.hidden);   // [รถ, ลำดับเดิม] เฉพาะที่เปิดให้เช่า
const startPrice = C => { const p = C.rates.near.concat(C.rates.far).filter(n => n > 0); return p.length ? Math.min(...p) : null; };
const DEST = [...ZONES.near, ...ZONES.far];
const isNear = i => +i < ZONES.near.length;
function toast(msg, bad) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 4000);
}

// ---------- ที่เก็บข้อมูลในเครื่อง ----------
const KEY = 'charterDemo.v3';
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
function workdaysBetween(from, to) { let n = 0; for (let d = addDays(from, 1); d < to; d = addDays(d, 1)) if (isWorkday(d)) n++; return n; }
function firstBookable() { let d = today(); while (workdaysBetween(today(), d) < RULES.leadWorkdays) d = addDays(d, 1); return d; }
function submitDeadline(s) { let d = addDays(toDate(s), -1); while (workdaysBetween(d, toDate(s)) < RULES.leadWorkdays) d = addDays(d, -1); return iso(d); }

// ---------- ราคาและคิว ----------
function priceOf(car, dest, date, trip) {
  const C = CARS[car];
  if (!C || C.noDest.includes(+dest)) return null;
  const p = C.rates[isNear(dest) ? 'near' : 'far'][(isWeekend(date) ? 2 : 0) + (+trip)];
  return p > 0 ? p : null;   // 0 = ยังไม่มีอัตรา
}
const holds = q => q.st >= 1;
const used = (car, date, except) => load().filter(q => q.car === +car && q.date === date && holds(q) && q.ref !== except).length;
const free = (car, date) => CARS[car].cap - used(car, date);
function newRef() { const a = crypto.getRandomValues(new Uint32Array(2)); return 'DEMO-' + (a[0].toString(36) + a[1].toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, '0'); }

// ---------- สถานะ ----------
const statusName = st => st == null ? 'ยังไม่ได้ส่งคำขอ' : (OFF[st] || FLOW[st]);
function badge(st) {
  const cls = st == null ? 'muted' : st < 0 ? 'bad' : st === 0 ? 'warn' : 'ok';
  const icon = st == null ? '○' : st < 0 ? '✖' : st === 0 ? '⏳' : '✔';
  return `<span class="badge ${cls}">${icon} ${statusName(st)}</span>`;
}

// ---------- ลิงก์ส่งคำขอให้เจ้าหน้าที่ (ข้อมูลอยู่ในลิงก์) ----------
const toUrl64 = s => b64enc(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrl64 = s => b64dec(s.replace(/-/g, '+').replace(/_/g, '/'));
function packRequest(q) { return toUrl64(JSON.stringify([1, q.ref, q.who, q.name, q.org, q.phone, q.car, q.dest, q.trip, q.date, q.people, q.price, q.made])); }
function unpackRequest(s) {
  try {
    const a = JSON.parse(fromUrl64(s));
    if (a[0] !== 1) return null;
    const q = cleanRecord({ ref: a[1], who: a[2], car: a[6], dest: a[7], trip: a[8], date: a[9], people: a[10], price: a[11], made: a[12], st: 0 });
    if (!q) return null;
    return { ...q, name: String(a[3] || '').slice(0, 80), org: String(a[4] || '').slice(0, 120), phone: String(a[5] || '').slice(0, 20) };
  } catch { return null; }
}
const importLink = q => new URL('staff.html#import=' + packRequest(q), location.href).href;
const trackLink = ref => new URL('track.html?ref=' + ref, location.href).href;

// ---------- ใบประเมินราคา ----------
function quoteHTML(q) {
  const C = CARS[q.car];
  const deposit = q.who === 'gov' ? 'ได้รับผ่อนผัน' : baht(q.price * RULES.depositPct / 100);
  const contact = q.name ? `${esc(q.name)}${q.org ? ' · ' + esc(q.org) : ''}<br>${esc(q.phone)}` : '<span class="muted">เก็บไว้กับเจ้าหน้าที่ (ไม่เผยแพร่)</span>';
  return `<article class="quote">
    <div class="quote-head">
      <div>
        <div class="logo" style="font-size:.95rem"><span class="mark" style="width:24px;height:24px"></span>${SITE.brand}</div>
        <h2 style="margin-top:8px">ใบประเมินราคาเบื้องต้น</h2>
        <p class="muted small">ตัวอย่างเพื่อการศึกษา · ยังไม่ใช่การจองและไม่ใช่ใบเสร็จ</p>
      </div>
      <div class="qr">${q.st == null ? '<span class="muted small">QR จะแสดงหลังส่งคำขอ</span>' : ''}</div>
    </div>
    <dl class="meta">
      <dt>เลขอ้างอิง</dt><dd><b class="ref">${q.ref}</b></dd>
      <dt>สถานะ</dt><dd>${badge(q.st)}</dd>
      <dt>ออกเมื่อ</dt><dd>${esc(q.made)}</dd>
      <dt>ผู้ติดต่อ</dt><dd>${contact}</dd>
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
    <p class="small muted" style="margin-top:12px">ยังไม่รวมค่าเจ้าหน้าที่ควบคุมเครื่องเสียง ${baht(RULES.soundFee)}/เที่ยว และค่าเสียประโยชน์รอคอยกรณีรอเกิน ${RULES.waitHours} ชั่วโมง ·
    ${esc(q.rateVersion || SITE.rateVersion)} · ขบวนพิเศษต้องให้เจ้าหน้าที่ประเมิน</p>
  </article>`;
}

// ---------- ร่างหนังสือขอเช่า (ลดงานพิมพ์ของผู้เช่าและเจ้าหน้าที่) ----------
function letterHTML(q) {
  const C = CARS[q.car], blank = '..............................';
  const who = q.org ? esc(q.org) : (q.name ? esc(q.name) : blank);
  return `<article class="letter">
    <p class="r">เขียนที่ ${q.org ? esc(q.org) : blank}<br>วันที่ ${blank}</p>
    <p><b>เรื่อง</b> ขอเช่าเหมาคันรถโดยสาร<br><b>เรียน</b> ผู้อำนวยการฝ่ายบริการโดยสาร การรถไฟแห่งประเทศไทย<br>
    <b>สิ่งที่ส่งมาด้วย</b> ใบประเมินราคาเบื้องต้น เลขอ้างอิง ${q.ref}</p>
    <p class="indent">ด้วย ${who} มีความประสงค์ขอเช่า${C.name} (${C.group}) จำนวน 1 ${C.unit}
    เดินทาง${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'} จากสถานีกรุงเทพ ถึง ${DEST[q.dest]}
    ในวันที่ ${thDate(q.date)}${q.people ? ` ผู้เดินทางประมาณ ${q.people} คน` : ''}
    ค่าเช่าตามใบประเมิน ${baht(q.price)} ${q.who === 'gov' ? 'ทั้งนี้ หน่วยงานเป็นส่วนราชการ/รัฐวิสาหกิจ จึงขอผ่อนผันการวางเงินมัดจำ' : `พร้อมนี้ได้วางเงินมัดจำร้อยละ ${RULES.depositPct} จำนวน ${baht(q.price * RULES.depositPct / 100)}`}</p>
    <p class="indent">จึงเรียนมาเพื่อโปรดพิจารณา</p>
    <p class="c" style="margin-top:40px">ขอแสดงความนับถือ<br><br><br>(${q.name ? esc(q.name) : blank})<br>ตำแหน่ง ${blank}</p>
    <p class="small">ผู้ติดต่อ ${q.name ? esc(q.name) : blank} โทร ${q.phone ? esc(q.phone) : blank}</p>
  </article>`;
}

function drawQR(box, text, size = 120) {
  if (!box || !window.QRCode) return;
  box.innerHTML = '';
  new QRCode(box, { text, width: size, height: size, correctLevel: QRCode.CorrectLevel.L });
}
function printEl(el) {
  const d = el.closest('details'); if (d) d.open = true;
  document.body.classList.add('printing'); el.classList.add('print-me');
  print();
  document.body.classList.remove('printing'); el.classList.remove('print-me');
}

// ---------- ส่วนหัว เมนู และส่วนท้าย (หน้าบ้าน) ----------
function layout(active) {
  const here = (h) => h.split('#')[0] === active;
  const mi = ([h, i, t, d]) => `<a class="mi" href="${h}"${here(h) && !h.includes('#') ? ' aria-current="page"' : ''}><span class="ib">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span></a>`;
  const cur = h => here(h) ? ' aria-current="page"' : '';
  document.body.insertAdjacentHTML('afterbegin', `
  <a class="skip" href="#main">ข้ามไปเนื้อหา</a>
  <div class="demo">ต้นแบบโครงงานเพื่อการศึกษา ไม่ใช่เว็บไซต์ของการรถไฟแห่งประเทศไทย ใช้จองจริงไม่ได้</div>
  <div class="nav-wrap"><header class="nav">
    <a class="logo" href="index.html"><span class="mark"></span><b>${SITE.brand}</b></a>
    <nav class="links" aria-label="เมนูหลัก">
      <a href="index.html"${cur('index.html')}>หน้าแรก</a>
      <div class="has-mega"><button class="link" aria-expanded="false">บริการ ${ic('down')}</button>
        <div class="mega">
          <div><h4>เช่ารถ</h4>${MENU.service.map(mi).join('')}</div>
          <div><h4>วางแผนเดินทาง</h4>${MENU.plan.map(mi).join('')}</div>
          <div class="feat"><span class="tag">แนะนำ</span><b style="font-size:1.3rem">ตรวจคิวก่อนเดินทางมา</b>
            <span class="muted small">รู้ว่ารถว่างหรือเต็ม พร้อมราคาตามอัตราจริง</span>
            <a class="btn" href="quote.html" style="align-self:start">เริ่มตรวจคิว ${ic('arrow')}</a></div>
        </div></div>
      <a href="places.html"${cur('places.html')}>ที่เที่ยว</a>
      <a href="track.html"${cur('track.html')}>ติดตามสถานะ</a>
      <div class="has-mega"><button class="link" aria-expanded="false">ข้อมูล ${ic('down')}</button>
        <div class="mega" style="grid-template-columns:1fr 1fr">
          <div><h4>ข้อมูลการเช่า</h4>${MENU.plan.slice(1).map(mi).join('')}${mi(MENU.info[0])}</div>
          <div><h4>โครงงาน</h4>${MENU.info.slice(1).map(mi).join('')}</div>
        </div></div>
    </nav>
    <span class="sync" id="sync">กำลังโหลดคิว…</span>
    <button class="iconbtn" id="zoom" aria-label="ขยายตัวอักษร" title="ขยายตัวอักษร">ก+</button>
    <a class="btn cta" href="quote.html">ตรวจคิวและราคา ${ic('arrow')}</a>
    <button class="iconbtn burger" aria-label="เปิดเมนู" aria-expanded="false" aria-controls="drawer">${ic('menu')}</button>
  </header></div>
  <div class="drawer" id="drawer"><div class="scrim"></div>
    <nav class="panel" aria-label="เมนู">
      <div class="head"><a class="logo" href="index.html"><span class="mark"></span><b>${SITE.brand}</b></a>
        <button class="iconbtn" id="closeDrawer" aria-label="ปิดเมนู">${ic('x')}</button></div>
      ${mi(['index.html', 'home', 'หน้าแรก', 'ภาพรวมบริการ'])}
      <h4>เช่ารถ</h4>${MENU.service.map(mi).join('')}
      <h4>วางแผนเดินทาง</h4>${MENU.plan.map(mi).join('')}
      <h4>ข้อมูล</h4>${MENU.info.map(mi).join('')}
      <a class="btn grad" href="quote.html">ตรวจคิวและราคา ${ic('arrow')}</a>
    </nav></div>`);

  document.body.insertAdjacentHTML('beforeend', `
  <nav class="pillbar" aria-label="เมนูลัด">${PILLBAR.map(([h, i, t]) =>
    `<a href="${h}"${cur(h)}${i === 'plus' ? ` class="fab" aria-label="${t}"` : ''}>${ic(i)}${i === 'plus' ? '' : t}</a>`).join('')}</nav>
  <footer class="foot"><div class="wrap">
    <div><a class="logo" href="index.html" style="color:var(--ink)"><span class="mark"></span><b>${SITE.brand}</b></a>
      <p class="muted small" style="margin-top:10px">${SITE.office}<br>โทร ${SITE.phone}<br>ข้อมูลอัตราและเงื่อนไขสรุปจาก railway.co.th · ภาพตู้โดยสาร: การรถไฟแห่งประเทศไทย</p></div>
    <div><h4>บริการ</h4>${[...MENU.service, MENU.plan[0]].map(([h, , t]) => `<a href="${h}">${t}</a>`).join('')}</div>
    <div><h4>ข้อมูล</h4>${[...MENU.plan.slice(1), ...MENU.info].map(([h, , t]) => `<a href="${h}">${t}</a>`).join('')}</div>
  </div></footer>`);

  // เปิด/ปิดเมกะเมนูด้วยการคลิก (สำหรับจอสัมผัสและคีย์บอร์ด)
  $$('.has-mega').forEach(m => {
    const b = $('.link', m);
    b.onclick = e => { e.stopPropagation(); const o = !m.classList.contains('open'); $$('.has-mega').forEach(x => { x.classList.remove('open'); $('.link', x).setAttribute('aria-expanded', 'false'); }); m.classList.toggle('open', o); b.setAttribute('aria-expanded', o); };
  });
  document.addEventListener('click', e => { if (!e.target.closest('.has-mega')) $$('.has-mega').forEach(x => x.classList.remove('open')); });
  const drawer = $('#drawer'), burger = $('.burger');
  const setDrawer = o => { drawer.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); if (o) $('#closeDrawer').focus(); };
  burger.onclick = () => setDrawer(true);
  $('#closeDrawer').onclick = $('.scrim').onclick = () => setDrawer(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setDrawer(false); $$('.has-mega').forEach(x => x.classList.remove('open')); } });
  zoomControl();
}

function zoomControl() {
  const sizes = [18, 22, 26];
  let z = 0; try { z = +localStorage.getItem('charterZoom') || 0; } catch {}
  const apply = () => { document.documentElement.style.fontSize = sizes[z] + 'px'; $('#zoom').textContent = ['ก+', 'ก++', 'ก−'][z]; };
  $('#zoom').onclick = () => { z = (z + 1) % 3; try { localStorage.setItem('charterZoom', z); } catch {} apply(); };
  apply();
}

function showSync(info) {
  const el = $('#sync'); if (!el) return;
  const map = { github: ['ok', `คิวล่าสุด ${info.time.split(' ').pop()}`, `คิวล่าสุดจาก GitHub · ${info.time}`], pages: ['warn', 'คิวอาจช้า ~10 นาที', 'อ่านคิวจากไฟล์บน GitHub Pages ซึ่งอาจช้าประมาณ 10 นาที'], none: ['', 'ข้อมูลในเครื่องนี้', 'ยังอ่านคิวกลางไม่ได้ ใช้ข้อมูลในเครื่องนี้เท่านั้น'] };
  const [cls, text, full] = map[info.source] || map.none;
  el.className = 'sync ' + cls; el.textContent = text; el.title = full;
}

// เริ่มหน้า: วางเมนู → โหลดคิวและอัตราจาก GitHub → วาดเนื้อหา
async function boot(active, render) {
  layout(active);
  icons();
  showSync(await syncAll());
  render();
  icons();
}

// ---------- การ์ดที่ใช้หลายหน้า ----------
function carCard(C, i) {
  const from = startPrice(C);
  return `<article class="card car">
    ${C.imgs[0] ? `<img src="${esc(imgUrl(C.imgs[0]))}" alt="ภายใน${esc(C.name)}" loading="lazy">` : `<div class="noimg">${ic('train', 40)}</div>`}
    <div class="pad">
      <span class="chip" style="--c:${C.color}">${esc(C.group)}</span>
      <h3>${esc(C.name)}</h3>
      <p class="muted">${esc(C.use)}</p>
      ${C.features.length ? `<ul class="amen">${C.features.slice(0, 4).map(f => `<li>${ic('ok', 16)}${esc(f)}</li>`).join('')}${C.features.length > 4 ? `<li class="muted">และอีก ${C.features.length - 4} รายการ</li>` : ''}</ul>` : ''}
      <p>${from ? `เริ่มต้น <b class="price">${baht(from)}</b> / ${esc(C.unit)}` : '<b>สอบถามราคาจากเจ้าหน้าที่</b>'}</p>
      <a class="btn soft" href="quote.html?car=${i}">ตรวจคิวรถนี้ ${ic('arrow')}</a>
    </div>
  </article>`;
}
function placeCard(p) {
  const prices = shownCars().map(([c, i]) => priceOf(i, p.dest, '2001-01-01', 0)).filter(Boolean); // 1 ม.ค. 2001 เป็นวันจันทร์ ใช้หาอัตราวันธรรมดา
  return `<article class="card place">
    <div class="emoji" aria-hidden="true">${p.icon}</div>
    <h3 style="margin-top:8px">${p.name}</h3>
    <p class="muted">${p.desc}</p>
    <p class="small">${ic('map')} ${DEST[p.dest]}<br>${isNear(p.dest) ? 'ระยะใกล้' : 'ระยะไกล'}${prices.length ? ` · เริ่มต้น <b class="price">${baht(Math.min(...prices))}</b>` : ''}</p>
    <a class="btn soft" href="quote.html?dest=${p.dest}">ตรวจคิวไปที่นี่ ${ic('arrow')}</a>
  </article>`;
}
