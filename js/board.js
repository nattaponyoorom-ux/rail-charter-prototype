// =====================================================================
//  หลังบ้าน: จัดหน้าภาพรวมด้วยตนเอง (โหลดก่อน staff.js)
//  กดปุ่ม "จัดหน้านี้" แล้วลากกล่องเพื่อย้าย เพิ่ม นำออก หรือเปลี่ยนขนาดได้ · ใช้ปุ่มลูกศรในกล่องแทนการลากได้
//  บันทึกแยกตามบัญชีเจ้าหน้าที่: ฐานข้อมูล (my_overview / save_my_overview) + สำเนาในเครื่อง (ใช้ระหว่างที่ส่งไม่สำเร็จ)
//  เพิ่มกล่องใหม่: ใส่การ์ดใน #t-overview (staff.html) แล้วเพิ่มแถวใน OV ต่อท้าย
// =====================================================================
// [รหัส, ชื่อ, การ์ด, ความกว้างเริ่มต้น (ส่วนใน 12), ขนาดเล็กสุด 1–3, ไอคอน, คำอธิบาย]
const OV = [
  ['rent', 'ค่าเช่าที่สำรองรถแล้ว', '#rentCard', 5, 1, 'baht', 'ยอดรวมและยอดสะสม 90 วันล่าสุด'],
  ['stats', 'ตัวเลขสรุป', '#stats', 4, 1, 'grid', 'ตัวเลขสำคัญ เลือกแสดงได้ทีละรายการ'],
  ['today', 'งานที่ต้องดำเนินการวันนี้', '#todayCard', 3, 1, 'bell', 'เรื่องเร่งด่วนจากการแจ้งเตือน'],
  ['months', 'ค่าเช่าตามช่วงที่เดินทาง', '#monCard', 6, 2, 'chart', 'กราฟแท่งรายเดือนหรือรายสัปดาห์'],
  ['flow', 'สถานะคำขอ', '#flowCard', 3, 1, 'inbox', 'จำนวนและยอดค่าเช่าของแต่ละสถานะ'],
  ['top', 'รถที่มียอดเช่าสูงสุด', '#topCard', 3, 1, 'star', 'อันดับรถตามยอดค่าเช่า'],
  ['cal', 'ปฏิทิน', '#wCal', 8, 2, 'calendar', 'คิวรถ นัดหมาย และวันปิดรถรายเดือน'],
  ['day', 'รายละเอียดวันที่เลือก', '#wDay', 4, 1, 'file', 'จำนวนรถว่างและงานของวันที่เลือกในปฏิทิน'],
  ['up', 'งานที่จะถึง', '#wUp', 4, 1, 'clock', 'การเดินทาง กำหนดยื่นหนังสือ และนัดหมาย'],
  ['free', 'ค้นหารถว่างตามวัน', '#freeCard', 12, 1, 'search', 'จำนวนรถว่างในช่วงวันที่กำหนด']];
const OV_STATS = ['รอยืนยัน', 'สำรองรถแล้ว', 'เดินทางใน 7 วัน', 'ยังรอรับชำระ', 'ค่าเช่าที่สำรองรถแล้ว', 'รถว่างวันนี้'];   // เพิ่มต่อท้ายเท่านั้น: ค่าที่บันทึกไว้อ้างด้วยลำดับ
const OV_SIZE = ['', 'เล็ก', 'กลาง', 'เต็มแถว'];
const ovRow = k => OV.find(w => w[0] === k), ovName = k => ovRow(k)[1], ovLv = n => n <= 4 ? 1 : n < 12 ? 2 : 3;

// ---------- ค่าที่บันทึก ----------
// จอแคบ: งานวันนี้มาก่อน · own = จัดลำดับเองแล้ว (ไม่เปลี่ยนตามขนาดจอ)
const ovOrder = () => { const k = OV.map(w => w[0]); return innerWidth <= 900 ? ['today', ...k.filter(x => x !== 'today')] : k; };
const ovDefault = () => ({ order: ovOrder(), off: [], statOff: [4], statOrder: OV_STATS.map((_, i) => i), size: {}, own: false, at: 0 });   // ยอดค่าเช่ามีกล่องของตัวเองแล้ว
function ovClean(p) {
  const d = ovDefault(), ids = OV.map(w => w[0]), nums = d.statOrder;
  if (!p || typeof p !== 'object') return d;
  const pickK = a => (Array.isArray(a) ? a : []).filter((k, i, l) => ids.includes(k) && l.indexOf(k) === i);
  const pickN = a => (Array.isArray(a) ? a : []).filter((n, i, l) => nums.includes(n) && l.indexOf(n) === i);
  d.own = p.own === true;
  if (d.own) d.order = [...new Set([...pickK(p.order), ...ids])];
  d.off = pickK(p.off);
  if (Array.isArray(p.statOff)) d.statOff = pickN(p.statOff);
  d.statOrder = [...new Set([...pickN(p.statOrder), ...nums])];
  for (const [k, , , base, min] of OV) { const n = p.size?.[k]; if ([1, 2, 3].includes(n) && n >= min && n !== ovLv(base)) d.size[k] = n; }
  d.at = Number.isFinite(p.at) ? p.at : 0;
  return d;
}
let ovPref = ovDefault(), ovDone = false, ovDirty = false, ovState = '', ovT = 0, ovBusy = false;
const ovKey = () => 'charterOv:' + (SB_ON ? sbUser?.id || '' : 'local');
const ovCan = () => SB_ON && sbStaff && !(sbSchema !== null && sbSchema < 20261226);   // ฐานข้อมูลยังไม่มีที่เก็บ: เก็บในเครื่องนี้ไปก่อน
const ovLocal = () => { try { localStorage.setItem(ovKey(), JSON.stringify({ ...ovPref, dirty: ovDirty })); } catch {} };
function ovSave() {
  ovPref.at = Date.now(); ovDirty = true; ovLocal();
  clearTimeout(ovT); ovState = 'wait'; ovT = setTimeout(ovPush, 900); ovSay();
}
async function ovPush() {
  clearTimeout(ovT);
  if (!ovDirty || ovBusy) return;
  if (!ovCan()) { ovState = 'local'; return ovSay(); }
  const at = ovPref.at; ovBusy = true;
  try {
    await withTimeout(sbSaveOverview(ovPref), 12000);
    if (ovPref.at === at) { ovDirty = false; ovState = 'ok'; ovLocal(); }
  } catch (e) {
    ovState = 'err'; console.warn('บันทึกการจัดหน้าไม่สำเร็จ', e.message);
    if (!ovEd) toast('ยังส่งการจัดหน้าขึ้นฐานข้อมูลไม่สำเร็จ บันทึกในเครื่องนี้แล้ว ระบบจะส่งอีกครั้งเมื่อเข้าใช้ครั้งถัดไป', true);   // แถบจัดหน้าปิดไปแล้ว
  }
  ovBusy = false; ovSay();
  if (ovDirty && ovPref.at !== at) ovPush();   // มีการแก้ระหว่างที่กำลังส่ง
}
// อ่านค่าของบัญชีที่เข้าสู่ระบบ: ฐานข้อมูลก่อน ยกเว้นในเครื่องมีค่าใหม่กว่าที่ยังส่งไม่สำเร็จ
// คืน false = อ่านจากฐานข้อมูลไม่สำเร็จและไม่มีสำเนาในเครื่อง (ห้ามเปิดโหมดจัดหน้า ไม่เช่นนั้นค่าเริ่มต้นจะบันทึกทับ)
async function ovLoad() {
  if (ovEd) return true;
  let p = null, old = false, ok = true;
  try {
    p = JSON.parse(localStorage.getItem(ovKey()));
    if (!p && (p = JSON.parse(localStorage.getItem('charterOv')))) { old = true; localStorage.removeItem('charterOv'); }   // ค่าจากรุ่นก่อนที่เก็บรวมทั้งเครื่อง: ให้บัญชีแรกที่เข้าใช้
  } catch {}
  ovPref = ovClean(p); ovDirty = old || p?.dirty === true;
  if (old) { ovPref.at = 1; ovLocal(); }
  if (ovCan()) try {
    const s = await withTimeout(sbOverview(), 8000);
    if (ovEd) return true;
    if (s && !(ovDirty && ovPref.at > (s.at || 0))) { ovPref = ovClean(s); ovDirty = false; ovLocal(); }
    else if (ovDirty) ovPush();
  } catch (e) { ok = !!p; console.warn('อ่านการจัดหน้าไม่สำเร็จ', e.message); }
  if (ovDone && !ovEd) ovLayout();
  return ok;
}

// ---------- วางกล่องในตาราง 12 ส่วน ----------
$('#ovbar').insertAdjacentHTML('afterend', '<div class="ovwait" id="ovWait" role="status"><span class="sronly">กำลังโหลดข้อมูล…</span><i class="skel cell"></i><i class="skel cell"></i><i class="skel cell"></i></div><div class="ovgrid" id="ovGrid" hidden></div><p class="card muted" id="ovNone" hidden>ยังไม่มีกล่องในหน้านี้ เลือก "จัดหน้านี้" แล้วเลือก "เพิ่มกล่อง"</p>');
OV.forEach(([k, , sel]) => { const w = document.createElement('div'); w.className = 'wd'; w.dataset.k = k; w.append($(sel)); $('#ovGrid').append(w); });
const ovBox = k => $(`#ovGrid > [data-k="${k}"]`);
const ovNums = () => ovPref.statOrder.filter(j => !ovPref.statOff.includes(j));
const ovOn = k => !ovPref.off.includes(k) && (k !== 'stats' || ovNums().length > 0);
const ovShown = () => ovPref.order.filter(ovOn);
const ovSizeOf = k => ovPref.size[k] || ovLv(ovRow(k)[3]);
// 12 = จอกว้าง · 2 = สองกล่องต่อแถว · 1 = คอลัมน์เดียว (คิดเป็น rem จึงตามขนาดตัวอักษรด้วย)
let ovCols = 12;
const ovColsNow = () => { const w = $('#ovGrid').clientWidth / parseFloat(getComputedStyle(document.documentElement).fontSize); return !w ? ovCols : w >= 58 ? 12 : w >= 36 ? 2 : 1; };
function ovSpan(k) {
  const base = ovRow(k)[3], n = ovPref.size[k];
  if (ovCols === 1) return 12;
  if (ovCols === 2) return n ? (n === 1 ? 6 : 12) : base <= 5 ? 6 : 12;
  return n ? [0, 4, 6, 12][n] : base;
}
function ovPlace(keys) {
  const out = [], items = keys.map(k => ({ k, span: ovSpan(k), own: !!ovPref.size[k] && ovCols === 12, rows: 1 }));
  let row = [], sum = 0, r = 1;
  const close = () => {   // ขยายกล่องที่ไม่ได้เลือกขนาดเองให้เต็มแถว
    if (!row.length) return;
    const grow = row.filter(x => !x.own).sort((a, b) => b.span - a.span);
    for (let i = 0; grow.length && sum < 12; i++, sum++) grow[i % grow.length].span++;
    let c = 1; row.forEach(x => { x.col = c; x.row = r; c += x.span; out.push(x); });
    r++; row = []; sum = 0;
  };
  for (let i = 0; i < items.length; i++) {
    const x = items[i];
    if (x.k === 'cal' && ovCols === 12 && x.span <= 8) {   // ปฏิทินสูงกว่ากล่องอื่น: ซ้อนกล่องเล็กข้างปฏิทินได้ 2 กล่อง
      const left = row.length === 1 && row[0].span <= 4, side = left ? [row.pop()] : [];
      if (left) sum = 0; else close();
      while (side.length < 2 && items[i + 1]?.span <= 4) side.push(items[++i]);
      if (side.length) {
        const w = 12 - x.span; x.rows = side.length; x.row = r; x.col = left ? w + 1 : 1;
        side.forEach((s, n) => { s.span = w; s.col = left ? 1 : x.span + 1; s.row = r + n; });
        out.push(x, ...side); r += side.length; continue;
      }
    }
    if (sum + x.span > 12) close();
    row.push(x); sum += x.span;
  }
  close();
  return out;
}
function ovLayout(dom = true) {
  $('#ovWait')?.remove(); $('#ovGrid').hidden = false;   // ก่อนข้อมูลมาครบแสดงโครงรอ ไม่แสดงกล่องที่ยังไม่ได้จัดให้พอดีจอ
  ovCols = ovColsNow();
  if (!ovPref.own) ovPref.order = ovOrder();
  const g = $('#ovGrid'), keys = ovShown();
  OV.forEach(([k]) => ovBox(k).classList.toggle('wd-off', !keys.includes(k)));
  ovPlace(keys).forEach(x => { const s = ovBox(x.k).style; s.gridColumn = `${x.col} / span ${x.span}`; s.gridRow = `${x.row} / span ${x.rows}`; });
  // ลำดับใน HTML ตามที่จัดไว้ (แป้นพิมพ์และโปรแกรมอ่านหน้าจอ) · ระหว่างลากยังไม่ย้าย เพื่อไม่ให้การแตะหลุด
  if (dom) [...keys, ...OV.map(w => w[0]).filter(k => !keys.includes(k))].forEach((k, i) => { const el = ovBox(k); if (g.children[i] !== el) g.insertBefore(el, g.children[i] || null); });
  $('#ovNone').hidden = keys.length > 0 || ovEd;
  const go = { '#wCal': 'cal', '#wUp': 'up', '#freeCard': 'free' };
  $$('#ovGo [data-ovgo]').forEach(b => b.hidden = !ovOn(go[b.dataset.ovgo]));
  $('#ovGo').hidden = !$('#ovGo button:not([hidden])');
  if (ovEd && dom) ovTools();
}
{
  let was = '';
  new ResizeObserver(() => { const now = ovColsNow() + (innerWidth <= 900 ? 'n' : ''); if (now === was) return; was = now; if (ovDone && !ovDrag) ovLayout(); }).observe($('#ovGrid'));
}

// ---------- โหมดจัดหน้า ----------
let ovEd = false, ovWas = '', ovDrag = null;
const ovTell = t => { $('#ovLive').textContent = ''; setTimeout(() => { $('#ovLive').textContent = t; }, 30); };
function ovSay() {
  const who = SB_ON ? staffLogin() : '', el = $('#ovWhere'); if (!el) return;
  el.textContent = ovState === 'wait' ? 'กำลังบันทึก' : ovState === 'ok' ? `บันทึกในบัญชี ${who} แล้ว`
    : ovState === 'err' ? 'ยังส่งขึ้นฐานข้อมูลไม่สำเร็จ บันทึกในเครื่องนี้แล้ว ระบบจะส่งอีกครั้งเมื่อเข้าใช้ครั้งถัดไป'
    : ovState === 'local' || !ovCan() ? 'บันทึกเฉพาะในเครื่องนี้' : `บันทึกแยกตามบัญชี ${who}`;
}
const ovBtn = (act, k, name, icon, off = false) => `<button type="button" class="wdb" data-wd="${act}" data-of="${k}" aria-label="${name}" title="${name}"${off ? ' disabled' : ''}>${ic(icon, 18)}</button>`;
// ปุ่มประจำกล่อง: นำออก · เลื่อนก่อนหน้า/ถัดไป · ขนาด
function ovTools() {
  const at = document.activeElement?.closest?.('#ovGrid .wdb'), keep = at && [at.dataset.wd, at.dataset.of], keys = ovShown();
  $$('#ovGrid > .wd > .wdt').forEach(x => x.remove());
  keys.forEach((k, i) => {
    const n = ovName(k), min = ovRow(k)[4];
    ovBox(k).insertAdjacentHTML('afterbegin', `<div class="wdt" role="group" aria-label="จัดกล่อง ${n}">${ovBtn('del', k, `นำกล่อง ${n} ออก`, 'minus')}<b>${n}</b>
      <span class="wdm">${ovBtn('prev', k, `เลื่อน ${n} ไปก่อนหน้า`, 'left', !i)}${ovBtn('next', k, `เลื่อน ${n} ไปถัดไป`, 'right', i === keys.length - 1)}
      ${min < 3 && ovCols > 1 && !(ovCols === 2 && min === 2) ? `<button type="button" class="wdb wds" data-wd="size" data-of="${k}" aria-label="ขนาดของ ${n}: ${OV_SIZE[ovSizeOf(k)]} กดเพื่อเปลี่ยน" title="เปลี่ยนขนาด">${OV_SIZE[ovSizeOf(k)]}</button>` : ''}<i class="wdg" title="ลากเพื่อย้าย">${ic('grip', 18)}</i></span></div>`);
  });
  OV.forEach(([k, , sel]) => { if (k !== 'stats') $(sel).inert = true; });   // ระหว่างจัดหน้า เนื้อหาในกล่องกดไม่ได้
  if (keep) ovFocus(...keep);
}
function ovFocus(act, k) {
  const f = a => $(`#ovGrid .wdb[data-wd="${a}"][data-of="${k}"]:not(:disabled)`);
  (f(act) || f(act === 'next' ? 'prev' : 'next') || f('del'))?.focus({ preventScroll: true });
}
function ovEdit(on) {
  if (ovEd === on) return;
  if (!on) ovDrop(true);
  ovEd = on;
  $('#ovbar').classList.toggle('on', on); $('#t-overview').classList.toggle('editing', on);
  $('#ovTools').hidden = on; $('#ovEditBar').hidden = !on;
  if (on) { ovWas = JSON.stringify(ovPref); ovState = ''; ovSay(); overview(); ovLayout(); icons(); $('#ovAdd').focus({ preventScroll: true }); }
  else {
    $$('#ovGrid .wdt').forEach(x => x.remove()); OV.forEach(([, , sel]) => { $(sel).inert = false; });
    ovPush(); overview(); ovLayout(); icons(); $('#ovEdit').focus({ preventScroll: true });
  }
}
// ย้ายด้วยแอนิเมชันสั้น ๆ จากตำแหน่งเดิม (ปิดเมื่อผู้ใช้เลือกลดการเคลื่อนไหวหรือโหมดใช้งานง่าย)
const ovItems = () => $$('#ovGrid > .wd:not(.wd-off), #stats > .sw');
const ovRects = () => new Map(ovItems().map(e => { const r = e.getBoundingClientRect(); return [e, { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }]; }));
const ovStill = () => ovItems().forEach(e => e.getAnimations().forEach(x => x.cancel()));   // หยุดแอนิเมชันก่อนวัดตำแหน่งจริง
function ovFlip(fn) {
  const a = ovRects(); fn(); ovStill();
  const b = ovRects(), by = e => { const o = a.get(e), n = b.get(e); return o && n ? [o.x - n.x, o.y - n.y] : [0, 0]; }, home = by(ovBox('stats'));
  if (!calm()) b.forEach((n, e) => {
    let [x, y] = by(e); if (a.has(e) && e.matches('.sw')) { x -= home[0]; y -= home[1]; }   // ตัวเลขสรุปเคลื่อนไปกับกล่องแม่อยู่แล้ว
    if (Math.abs(x) > 1 || Math.abs(y) > 1) e.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
  });
  return b;
}
const ovList = st => st ? ovNums().map(String) : ovShown();
function ovPut(st, list) {
  if (st) ovPref.statOrder = [...list.map(Number), ...ovPref.statOrder.filter(j => !list.includes(String(j)))];
  else { ovPref.order = [...list, ...ovPref.order.filter(k => !list.includes(k))]; ovPref.own = true; }
}
const ovLabel = (st, k) => st ? OV_STATS[k] : ovName(k);
function ovAct(act, of) {
  const st = /^\d$/.test(of), l = ovList(st), i = l.indexOf(of), name = ovLabel(st, of);
  if (act === 'size') {
    const base = ovLv(ovRow(of)[3]), min = ovRow(of)[4], n = ovSizeOf(of) === 3 ? min : ovSizeOf(of) + 1;
    if (n === base) delete ovPref.size[of]; else ovPref.size[of] = n;
    ovFlip(() => ovLayout()); ovSave(); return ovTell(`${name} ขนาด${OV_SIZE[n]}`);
  }
  if (act === 'del') {
    if (st) ovPref.statOff = [...ovPref.statOff, +of]; else ovPref.off = [...ovPref.off, of];
    ovFlip(() => { overview(); ovLayout(); }); ovSave(); ovTell(`นำ ${name} ออกแล้ว`);
    const next = ovList(st)[Math.min(i, ovList(st).length - 1)];
    return next != null ? ovFocus('del', next) : $('#ovAdd').focus();
  }
  const j = i + (act === 'next' ? 1 : -1); if (i < 0 || j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]]; ovPut(st, l);
  ovFlip(() => { if (st) overview(); ovLayout(); }); ovSave(); ovFocus(act, of); ovTell(`${name} อยู่ลำดับที่ ${j + 1} จาก ${l.length}`);
  (st ? $(`#stats > [data-k="${of}"]`) : ovBox(of)).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' });
}
function ovAddBox(of) {
  if (/^\d$/.test(of)) {   // กล่องตัวเลขสรุปถูกนำออกอยู่ = แสดงเฉพาะรายการที่เพิ่ม
    ovPref.statOff = (ovPref.off.includes('stats') ? ovPref.statOrder : ovPref.statOff).filter(j => j !== +of);
    ovPref.off = ovPref.off.filter(k => k !== 'stats');
  }
  else {
    ovPref.off = ovPref.off.filter(k => k !== of);
    if (of === 'stats' && !ovNums().length) ovPref.statOff = ovDefault().statOff;
    ovPut(false, [...ovShown().filter(k => k !== of), of]);   // กล่องที่เพิ่มอยู่ท้ายหน้า แล้วลากไปตำแหน่งที่ต้องการ
  }
  ovSave(); overview(); ovLayout(); icons();
}
// ---------- รายการกล่องที่เพิ่มได้ ----------
let ovNew = '', ovGal = [];   // กล่องที่ยังไม่แสดงอยู่บนสุด (จัดลำดับตอนเปิดครั้งเดียว ปุ่มจึงไม่ขยับขณะกด)
function ovGallery() {
  const row = (k, on, icon, name, desc) => `<li>${icon ? `<span class="dh-ic">${ic(icon, 18)}</span>` : ''}<span class="gt"><b>${name}</b>${desc ? `<small>${desc}</small>` : ''}</span>
    <button type="button" class="btn small ${on ? 'line' : 'grad'}" data-ovg="${k}" data-on="${on ? 1 : ''}" aria-label="${on ? 'นำออก' : 'เพิ่ม'} ${name}">${on ? 'นำออก' : 'เพิ่ม'}</button></li>`;
  const f = document.activeElement?.dataset?.ovg;
  $('#ovAddList').innerHTML = `<ul class="ovgal">${ovGal.map(ovRow).map(([k, n, , , , i, d]) => row(k, ovOn(k), i, n, d)).join('')}</ul>
    <h3>รายการในกล่องตัวเลขสรุป</h3><ul class="ovgal nums">${OV_STATS.map((n, j) => row(j, ovOn('stats') && !ovPref.statOff.includes(j), '', n)).join('')}</ul>`;
  if (f != null) $(`#ovAddList [data-ovg="${f}"]`)?.focus();
}
$('#ovAdd').onclick = () => { ovNew = ''; ovGal = OV.map(w => w[0]).sort((a, b) => ovOn(a) - ovOn(b)); ovGallery(); $('#ovAddDlg').showModal(); };
$('#ovAddList').onclick = e => {
  const b = e.target.closest('[data-ovg]'); if (!b) return;
  const k = b.dataset.ovg, num = /^\d$/.test(k), name = ovLabel(num, k);
  if (b.dataset.on) {
    if (num) ovPref.statOff = [...ovPref.statOff, +k]; else ovPref.off = [...ovPref.off, k];
    ovSave(); overview(); ovLayout(); icons(); if (ovNew === k) ovNew = '';
  } else { ovAddBox(k); ovNew = k; }
  ovGallery(); $('#ovAddSay').textContent = `${b.dataset.on ? 'นำออก' : 'เพิ่ม'} ${name} แล้ว`;
};
$('#ovAddDlg').addEventListener('close', () => {   // ปิดแล้วพาไปยังกล่องที่เพิ่งเพิ่ม
  $('#ovAddSay').textContent = '';
  const el = ovNew && (/^\d$/.test(ovNew) ? $(`#stats > [data-k="${ovNew}"]`) : ovBox(ovNew)); if (!el) return;
  el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); el.classList.add('new'); setTimeout(() => el.classList.remove('new'), 1600); ovFocus('prev', ovNew);
});
$('#ovAddDlg').onclick = e => { if (e.target === $('#ovAddDlg') || e.target.closest('[data-close-add]')) $('#ovAddDlg').close(); };
// อ่านค่าล่าสุดของบัญชีก่อนเริ่มจัด: กันค่าเริ่มต้นหรือค่าเก่าในเครื่องนี้บันทึกทับค่าที่จัดไว้จากเครื่องอื่น
let ovWait = false;
$('#ovEdit').onclick = async () => {
  if (ovWait || ovEd) return;
  const b = $('#ovEdit'); ovWait = true; b.setAttribute('aria-busy', 'true');
  let ok = false;
  try { ok = await ovLoad(); } finally { ovWait = false; b.removeAttribute('aria-busy'); }
  if (!ok) return toast('อ่านการจัดหน้าที่บันทึกไว้ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง', true);
  if (curTab === 'overview') { overview(); ovEdit(true); }
};
$('#ovOk').onclick = () => ovEdit(false);
$('#ovCancel').onclick = () => { if (JSON.stringify(ovPref) !== ovWas) { ovPref = ovClean(JSON.parse(ovWas)); ovSave(); } ovEdit(false); };
$('#ovReset').onclick = async () => {
  if (!(await ask({ title: 'คืนค่าการจัดหน้าเริ่มต้นหรือไม่', ok: 'คืนค่าเริ่มต้น', no: 'ยกเลิก', body: 'ตำแหน่ง ขนาด และกล่องที่นำออกจะกลับเป็นค่าเริ่มต้น เฉพาะบัญชีนี้' }))) return;
  ovPref = ovDefault(); ovSave(); ovFlip(() => { overview(); ovLayout(); }); icons(); ovTell('คืนค่าการจัดหน้าเริ่มต้นแล้ว'); $('#ovAdd').focus({ preventScroll: true });
};
$('#ovGrid').addEventListener('click', e => { const b = e.target.closest('.wdb'); if (b && ovEd) ovAct(b.dataset.wd, b.dataset.of); });

// ---------- ลากกล่อง (เมาส์ ปากกา นิ้ว) ----------
//   เมาส์: กดแล้วลากได้ทั้งกล่อง · นิ้ว: ลากที่ปุ่มจุดได้ทันที หรือแตะกล่องค้างไว้ (แตะแล้วปัด = เลื่อนหน้าตามปกติ)
function ovStart(d) {
  ovStill();
  const r = d.el.getBoundingClientRect();
  d.on = true; d.dx = d.x0 - r.left; d.dy = d.y0 - r.top; d.list = ovList(d.st); d.start = d.list.join(); d.last = '';
  const g = d.ghost = document.createElement('div'); g.className = 'ovghost editing' + (d.st ? ' stats' : ''); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  const c = d.el.cloneNode(true); c.style.gridColumn = c.style.gridRow = c.style.order = ''; g.append(c); g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
  $('.app').append(g); d.el.classList.add('drag'); d.rects = ovRects();
  try { $('#ovGrid').setPointerCapture(d.id); } catch {}
  ovMoveTo(d); ovScroll();
}
function ovMoveTo(d) {
  d.ghost.style.transform = `translate(${d.x - d.dx}px, ${d.y - d.dy}px)`;
  if (d.at && Math.hypot(d.x - d.at[0], d.y - d.at[1]) < 12) return;
  const px = d.x + scrollX, py = d.y + scrollY, box = d.st ? '#stats > .sw' : '#ovGrid > .wd:not(.wd-off)';
  const els = $$(box), hit = els.find(e => { const r = d.rects.get(e); return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; });
  let to;
  if (hit) {
    if (hit === d.el) return;
    const r = d.rects.get(hit), after = r.w > $('#ovGrid').clientWidth * .7 || ovCols === 1 && !d.st ? py > r.y + r.h / 2 : px > r.x + r.w / 2;
    to = d.list.filter(k => k !== d.k); to.splice(to.indexOf(hit.dataset.k) + (after ? 1 : 0), 0, d.k);
  } else {
    if (d.st || py < Math.max(...els.map(e => { const r = d.rects.get(e); return r ? r.y + r.h : 0; }))) return;
    to = [...d.list.filter(k => k !== d.k), d.k];   // ต่ำกว่าทุกกล่อง = ท้ายหน้า
  }
  if (to.join() === d.list.join() || (to.join() === d.last && d.at && Math.hypot(d.x - d.at[0], d.y - d.at[1]) < 40)) return;   // กันสลับไปมาตรงรอยต่อ
  d.last = d.list.join(); d.list = to; d.at = [d.x, d.y];
  ovPut(d.st, to);
  d.rects = ovFlip(() => { if (d.st) ovNumOrder(); else ovLayout(false); });
}
const ovNumOrder = () => { const l = ovNums(); $$('#stats > .sw').forEach(e => { const i = l.indexOf(+e.dataset.k); e.style.order = i; e.classList.toggle('odd', l.length % 2 === 1 && i === l.length - 1); }); };
// ลากไปชิดขอบบนหรือล่าง: เลื่อนหน้าให้เอง
function ovScroll() {
  const d = ovDrag; if (!d?.on) return;
  const top = Math.max(0, $('#ovbar').getBoundingClientRect().bottom), v = d.y < top + 48 ? d.y - top - 48 : d.y > innerHeight - 72 ? d.y - innerHeight + 72 : 0;
  if (v) { const was = scrollY; scrollBy({ top: Math.max(-16, Math.min(16, v / 4)), behavior: 'instant' }); if (scrollY !== was) { if (d.at) d.at = [1e6, 1e6]; ovMoveTo(d); } }
  requestAnimationFrame(ovScroll);
}
// วางกล่อง · back = ยกเลิก กลับไปตำแหน่งเดิม
function ovDrop(back) {
  const d = ovDrag; ovDrag = null; if (!d) return;
  clearTimeout(d.t); if (!d.on) return;
  try { $('#ovGrid').releasePointerCapture(d.id); } catch {}
  if (back) ovPut(d.st, d.start.split(',')), ovPref.own = d.own;
  const end = () => { d.ghost.remove(); d.el.classList.remove('drag'); };
  ovFlip(() => { overview(); ovLayout(); }); icons();
  const el = d.st ? $(`#stats > [data-k="${d.k}"]`) : d.el, r = el?.getBoundingClientRect();
  if (d.st) el?.classList.add('drag');
  const done = () => { end(); el?.classList.remove('drag'); };
  if (calm() || !r) done();
  else { const a = d.ghost.animate([{ transform: d.ghost.style.transform }, { transform: `translate(${r.left}px, ${r.top}px)` }], { duration: 160, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = done; setTimeout(done, 400); }
  const i = ovList(d.st).indexOf(d.k);
  if (!back && d.list.join() !== d.start) { ovSave(); ovTell(`${ovLabel(d.st, d.k)} อยู่ลำดับที่ ${i + 1} จาก ${d.list.length}`); }
}
$('#ovGrid').addEventListener('pointerdown', e => {
  if (!ovEd || ovDrag || e.button || !e.isPrimary || e.target.closest('button.wdb')) return;
  const sw = e.target.closest('#stats > .sw'), el = sw || e.target.closest('.wd'); if (!el) return;
  const d = ovDrag = { el, st: !!sw, k: el.dataset.k, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, own: ovPref.own, touch: e.pointerType === 'touch', on: false };
  if (!d.touch) e.preventDefault();   // ไม่ให้ลากเลือกข้อความ
  else if (e.target.closest('.wdg')) ovStart(d);
  else d.t = setTimeout(() => { if (ovDrag === d) ovStart(d); }, 280);
});
addEventListener('pointermove', e => {
  const d = ovDrag; if (!d || e.pointerId !== d.id) return;
  d.x = e.clientX; d.y = e.clientY;
  if (d.on) return ovMoveTo(d);
  const far = Math.hypot(d.x - d.x0, d.y - d.y0);
  if (d.touch) { if (far > 10) ovDrop(true); } else if (far > 4) ovStart(d);
});
addEventListener('pointerup', e => { if (ovDrag && e.pointerId === ovDrag.id) ovDrop(false); });
addEventListener('pointercancel', e => { if (ovDrag && e.pointerId === ovDrag.id) ovDrop(true); });
addEventListener('blur', () => { if (ovDrag) ovDrop(true); });
$('#ovGrid').addEventListener('touchmove', e => { if (ovDrag?.on) e.preventDefault(); }, { passive: false });
$('#ovGrid').addEventListener('contextmenu', e => { if (ovEd) e.preventDefault(); });
$('#ovGrid').addEventListener('dragstart', e => { if (ovEd) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !ovEd || document.querySelector('dialog[open]')) return;
  if (ovDrag?.on) { ovDrop(true); ovTell('ยกเลิกการย้าย'); } else ovEdit(false);
});
