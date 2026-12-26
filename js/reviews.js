// =====================================================================
//  รีวิวจากผู้เช่า (หน้าแรก ประเภทรถ และตรวจคิว)
//  ข้อมูลจากฟังก์ชัน car_reviews() ในฐานข้อมูล: คะแนนรวมของรถแต่ละประเภท + ความคิดเห็นที่ผู้เช่ายินยอมและผู้ดูแลระบบตรวจแล้ว
//  ไม่มีชื่อ เบอร์โทร หรือเลขอ้างอิง · จำผลล่าสุดไว้ในเครื่องเพื่อแสดงทันทีในครั้งต่อไป
// =====================================================================
const REV_KEY = 'charterReviews.v1', REV_MIN = 3;   // ฐานข้อมูลปรับคะแนนครั้งละ 3 ราย และส่งสัดส่วนกับคะแนนรายด้านเมื่อครบ 6 ราย (คะแนนของรายเดียวต้องเดาไม่ได้)
let revErr = false;   // โหลดไม่สำเร็จและไม่มีผลที่จำไว้
let REVIEWS = null;   // { cars: { ลำดับรถ: { n, avg, d, a } }, list: [{ car, s, t, m }] }
function cleanReviews(r) {
  if (!r || typeof r !== 'object' || typeof r.cars !== 'object' || !Array.isArray(r.list)) return null;
  const cars = {}, num = x => typeof x === 'number' && x >= 1 && x <= 5, okCar = i => isInt(+i, 0, MAX_CARS - 1);   // รถที่เพิ่มจากหลังบ้านยังไม่อยู่ใน CARS ตอนอ่านผลที่จำไว้
  for (const [i, c] of Object.entries(r.cars || {})) {
    if (!okCar(i) || !c || !isInt(c.n, 1, 1e6) || !num(c.avg)) continue;
    cars[+i] = { n: c.n, avg: c.avg, d: Array.isArray(c.d) && c.d.length === 5 && c.d.every(x => isInt(x, 0, 1e6)) ? c.d : null,
      a: Array.isArray(c.a) && c.a.length >= RATING_ASPECTS.length && c.a.every(num) ? c.a.slice(0, RATING_ASPECTS.length) : null };
  }
  return { cars, list: r.list.filter(x => x && okCar(x.car) && isInt(x.s, 1, 5) && typeof x.t === 'string' && x.t.trim() && /^\d{4}-\d{2}$/.test(x.m)).slice(0, 300).map(x => ({ car: x.car, s: x.s, t: x.t.slice(0, 500), m: x.m })) };
}
try { REVIEWS = cleanReviews(JSON.parse(localStorage.getItem(REV_KEY))); } catch {}

const revNum = n => (+n.toFixed(1)).toLocaleString(LOC(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const revStars = v => `<span class="revstars" style="--v:${(v / 5 * 100).toFixed(1)}%" aria-hidden="true"></span>`;
const revMonth = m => toDate(m + '-01').toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
// คะแนนสั้น ๆ ข้างชื่อรถ · ยังไม่มีคะแนน = ไม่แสดงอะไร
function revShort(i, link = true) {
  const c = REVIEWS?.cars[i]; if (!c) return '';
  const inner = `<span class="revone" aria-hidden="true">★</span> <b>${revNum(c.avg)}</b> <span class="muted">(${c.n.toLocaleString(LOC())})</span><span class="sronly"> คะแนนจากผู้เช่า เต็ม 5</span>`;
  return link ? `<a class="revshort" href="cars.html#rev${i}">${inner}</a>` : `<span class="revshort">${inner}</span>`;
}
const revItem = (r, car = '') => `<li class="revitem"><p class="revtop">${revStars(r.s)}<span class="sronly">${r.s} จาก 5 ดาว</span>${car}</p>
  <blockquote lang="th" translate="no">${esc(r.t)}</blockquote><p class="small muted">ผู้เช่าที่เดินทางแล้ว · <span>${revMonth(r.m)}</span></p></li>`;

// กล่องรีวิวของรถ 1 ประเภท (หน้าประเภทรถ)
const revOpen = new Set();   // รถที่กดดูความคิดเห็นทั้งหมดแล้ว
function revBox(i) {
  const c = REVIEWS?.cars[i], head = `<h3>รีวิวจากผู้เช่า</h3>`;
  if (!SB_ON) return '';
  if (!REVIEWS) return `${head}<p class="muted">${revErr ? 'ยังโหลดรีวิวไม่ได้ในขณะนี้' : 'กำลังโหลดรีวิว…'}</p>`;   // จองที่ไว้ หน้าไม่ขยับเมื่อโหลดเสร็จ
  const list = REVIEWS.list.filter(r => r.car === i), all = revOpen.has(i), full = c?.d && c.a;
  return `${head}${!c ? `<p class="muted">${list.length ? '' : 'ยังไม่มีรีวิวที่แสดงได้ '}คะแนนเฉลี่ยจะแสดงเมื่อมีผู้ประเมินครบ ${REV_MIN} ราย</p>` : `<div class="revsum${full ? '' : ' few'}">
      <div class="revavg"><strong>${revNum(c.avg)}</strong><div>${revStars(c.avg)}<span class="small muted">จากผู้เช่า ${c.n.toLocaleString(LOC())} ราย</span></div></div>
      ${full ? `<ul class="revdist">${[5, 4, 3, 2, 1].map(k => `<li><span>${k} ดาว</span><i style="--w:${(c.d[k - 1] / c.n * 100).toFixed(1)}%"></i><b>${c.d[k - 1]}</b></li>`).join('')}</ul>` : ''}
      ${full ? `<dl class="revasp">${RATING_ASPECTS.map((t, k) => `<div><dt>${esc(t)}</dt><dd>${revNum(c.a[k])}</dd></div>`).join('')}</dl>` : ''}
    </div>`}
    ${list.length ? `<ul class="revlist">${(all ? list : list.slice(0, 3)).map(r => revItem(r)).join('')}</ul>${list.length > 3 && !all ? `<button type="button" class="btn small line" data-revall="${i}">ดูความคิดเห็นทั้งหมด ${list.length} รายการ</button>` : ''}` : ''}`;
}

// หน้าแรก: ความคิดเห็นล่าสุดของรถที่เปิดให้เช่า ไม่มี = ไม่แสดงหัวข้อ
function revHome() {
  const box = $('#homeRev'); if (!box) return;
  const open = new Set(shownCars().map(([, i]) => i)), l = (REVIEWS?.list || []).filter(r => open.has(r.car)).sort((a, b) => b.m.localeCompare(a.m)).slice(0, 3);
  box.hidden = !l.length;
  $('#homeRevList').innerHTML = l.map(r => revItem(r, `<a href="cars.html#rev${r.car}">${esc(CARS[r.car].name)}</a>`)).join('');
}
function drawReviews() {
  $$('[data-revbox]').forEach(e => { e.innerHTML = revBox(+e.dataset.revbox); });
  $$('[data-revshort]').forEach(e => { e.innerHTML = revShort(+e.dataset.revshort); e.hidden = !e.innerHTML; });
  revHome();
  document.dispatchEvent(new Event('reviews'));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-revall]'); if (!b) return;
  const i = +b.dataset.revall, box = b.closest('[data-revbox]'); revOpen.add(i); box.innerHTML = revBox(i);
  const next = $$('.revitem', box)[3]; if (next) { next.tabIndex = -1; next.focus({ preventScroll: true }); }   // ปุ่มหายไปแล้ว: โฟกัสอยู่ที่รายการแรกที่เพิ่งแสดง
});
// เรียกจาก boot() หลังโหลดค่าเว็บ · โหลดไม่ได้ (เน็ต หรือฐานข้อมูลยังไม่มีฟังก์ชันนี้) = คงผลที่จำไว้
async function loadReviews() {
  if (!SB_ON) return;
  try {
    const r = await withTimeout(sbReviews(), 12000), c = cleanReviews(r); if (!c) return;
    const was = JSON.stringify(REVIEWS); REVIEWS = c;
    try { localStorage.setItem(REV_KEY, JSON.stringify(c)); } catch {}
    if (JSON.stringify(c) !== was) drawReviews();
  } catch { if (!REVIEWS) { revErr = true; drawReviews(); } }
}
