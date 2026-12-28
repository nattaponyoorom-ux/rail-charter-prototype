// =====================================================================
//  หลังบ้านเจ้าหน้าที่
// =====================================================================
const STAFF = 'เจ้าหน้าที่';
const ALL_ST = [0, 1, 2, 3, 4, -1, -2];
let pick = -1, view = new Date(), selDay = iso(today());
view.setDate(1);
const DEFAULTS = JSON.parse(JSON.stringify({ cars: CARS.map(c => ({ cap: c.cap, rates: c.rates })), holidays: HOLIDAYS.extra, rateVersion: SITE.rateVersion }));
const ymLabel = ym => toDate(ym + '-01').toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
const bar = (label, n, max, color, extra = '', right = '') =>
  `<div><div style="display:flex;justify-content:space-between;gap:8px"><span>${label}</span>${right || `<b style="white-space:nowrap">${n}${extra}</b>`}</div>
   <div class="bar"><span style="width:${max ? Math.min(100, n / max * 100) : 0}%;--c:${color}"></span></div></div>`;
const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

// ---------- แถบด้านข้างและแท็บ ----------
// กลุ่มเมนูพับได้: กดหัวกลุ่มเพื่อเปิด/ปิด · เปิดหน้าใดในกลุ่มก็กางกลุ่มนั้นให้
function openGroup(g, on) { g.classList.toggle('open', on); $('.sgh', g).setAttribute('aria-expanded', String(on)); }
$$('.sgh').forEach(b => b.onclick = e => { e.stopPropagation(); openGroup(b.parentElement, !b.parentElement.classList.contains('open')); });
let curTab = 'overview';
try { history.replaceState({ staffTab: curTab }, ''); } catch {}
function show(tab, pop) {
  if (!tabOK(tab)) tab = unitLim() ? 'unit' : 'overview';   // บัญชีของฝ่ายอื่น: เฉพาะเมนูของตน (js/units.js)
  $$('.sg').forEach(g => { if ($(`.si[data-tab="${tab}"]`, g)) openGroup(g, true); });
  const menu = $(`.si[data-tab="${tab}"]`).dataset.in || tab;   // หน้าที่ไม่อยู่ในเมนู: เน้นเมนูที่หน้านั้นอยู่ใต้
  $$('.si[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === menu));
  $$('.tab').forEach(s => s.hidden = s.id !== 't-' + tab);
  $('#title').textContent = $(`.si[data-tab="${tab}"] .lbl`).textContent;
  sideOpen(false);
  if (tab !== 'overview') ovEdit(false);
  try { sessionStorage.setItem('charterStaffTab', tab); } catch {}
  // ปุ่มย้อนกลับของเบราว์เซอร์ = ย้อนไปแท็บก่อนหน้าในหลังบ้าน (ไม่ใช่ออกไปหน้าลูกค้า)
  if (!pop && tab !== curTab) { try { history.pushState({ staffTab: tab }, ''); } catch {} }
  curTab = tab;
  if (tab === 'ratings' && SB_ON && sbStaff && !RATINGS) loadRatings().then(() => { ratingsView(); alerts(); });
  if (tab === 'reports') { openStats(); monthFill(); }
  if (tab === 'survey') pjOpen();
  if (tab === 'visits') openVisits();
  if (tab === 'settings') heroPrev();   // วัดความกว้างได้เมื่อแท็บแสดงแล้ว
  if (tab === 'sb') {
    backupNote();
    accountViews(); mfaView(); $('#sbLoadHist').onclick();
    $('#migCard').hidden = !(cfgVersion === 0 && lastSync.source !== 'sberr');   // ย้ายข้อมูลครั้งแรก: เฉพาะฐานข้อมูลที่ยังว่าง
  }
  if (tab === 'unit') { unitView(); icons($('#t-unit')); }
  if (tab === 'chat') chatOpen();
}
$$('.si[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
// ปุ่มในข้อความที่วาดด้วยโค้ด: data-show = ไปแท็บนั้น · data-press = กดปุ่มอื่นแทน (ไม่ฝังคำสั่งใน HTML เพราะ CSP ไม่อนุญาต)
document.addEventListener('click', e => {
  const t = e.target.closest('[data-show]'), p = e.target.closest('[data-press]');
  if (t) show(t.dataset.show);
  if (p) $(p.dataset.press)?.click();
});
addEventListener('popstate', e => {
  const t = e.state && e.state.staffTab, b = t && $(`.si[data-tab="${t}"]`);
  if ($('.app').hidden) return;
  if (b && !b.hidden) show(t, true);
  else if (curTab !== 'overview') show('overview', true);
});
// รีเฟรชหน้าแล้วกลับมาที่แท็บเดิม (ไม่เด้งไปภาพรวม)
const savedTab = () => { try { return sessionStorage.getItem('charterStaffTab') || ''; } catch { return ''; } };
function restoreTab(t = savedTab()) {
  if (t === 'verify') t = 'requests';   // ไม่รู้ว่าเปิดคำขอไหนอยู่ กลับไปที่รายการ
  if (unitLim()) return show(t);
  if (!t || t === 'overview') return;
  const b = $(`.si[data-tab="${t}"]`);
  if (b && !b.hidden) show(t);
}
const sideOpen = on => { $('#side').classList.toggle('open', on); $('#burger').setAttribute('aria-expanded', String($('#side').classList.contains('open'))); };
$('#burger').onclick = () => sideOpen();
document.addEventListener('click', e => { if ($('#side').classList.contains('open') && !e.target.closest('#side, #burger')) sideOpen(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#side').classList.contains('open') && !document.querySelector('dialog[open]')) sideOpen(false); });
try { if (localStorage.getItem('sideMini') !== '0') $('#side').classList.add('mini'); } catch {}
$('#collapse').onclick = () => { const m = $('#side').classList.toggle('mini'); try { localStorage.setItem('sideMini', m ? '1' : '0'); } catch {} };

function render() { unitMenus(); unitView(); overview(); requests(); reports(); fleet(); cloudCard(); alerts(); ratingsView(); chatBadge(); }

// ---------- บันทึกขึ้นที่เก็บข้อมูลกลาง (Supabase หรือ GitHub) ----------
const setFlags = (ref, flags) => { const l = load(), q = l.find(x => x.ref === ref); if (q) { Object.assign(q, flags); save(l); } };
// ข้อมูลตัวอย่าง (ปุ่ม "สร้างข้อมูลตัวอย่าง") อยู่ในเครื่องนี้เท่านั้น ไม่อัปขึ้นฐานข้อมูล
const SAMPLE = [['คุณสมชาย', 'บริษัท ตัวอย่าง จำกัด'], ['คุณวิภา', 'มหาวิทยาลัยตัวอย่าง'], ['คุณอนันต์', 'ชมรมผู้สูงอายุตัวอย่าง'], ['คุณมาลี', 'กรมตัวอย่าง'],
  ['คุณประเสริฐ', 'สมาคมท่องเที่ยวตัวอย่าง'], ['คุณจิราพร', ''], ['คุณธนา', 'โรงเรียนตัวอย่าง'], ['คุณสุดา', 'บริษัท ทัวร์ตัวอย่าง จำกัด']];
const samplePhone = k => '08' + String(10000000 + k * 1234567).slice(0, 8);
const isSample = q => !q.pub && (q.demo === true || SAMPLE.some(([n], k) => q.name === n && q.phone === samplePhone(k)));

const resetSaid = s => s.source === 'sberr' ? toast('ยกเลิกการแก้ไขแล้ว แต่โหลดค่าล่าสุดไม่สำเร็จ กรุณาลองอีกครั้ง', true, 'reload') : (toastOff('reload'), toast('โหลดค่าล่าสุดแล้ว'));
const savedKind = text => /ไม่สำเร็จ/.test(text) || (/เครื่องนี้/.test(text) ? 'info' : '');   // บันทึกไม่ถึงฐานข้อมูล ห้ามขึ้นเครื่องหมายสำเร็จ
async function publish(q, msg) {
  if (isSample(q)) { toast('ข้อมูลตัวอย่าง บันทึกในเครื่องนี้เท่านั้น', 'info'); return false; }
  if (!canWrite()) { toast(`บันทึกในเครื่องนี้แล้ว (${SB_ON ? 'ยังไม่ได้เข้าสู่ระบบ' : 'ยังไม่ได้เชื่อมต่อ GitHub'})`, 'info'); return false; }
  try { await publishRecord(q, msg); setFlags(q.ref, { pub: true, retry: false }); toast(`บันทึกลง${CLOUD}แล้ว`); return true; }
  catch (e) { setFlags(q.ref, { retry: true }); toast(`บันทึกลง${CLOUD}ไม่สำเร็จ: ${e.message} (ระบบจะส่งซ้ำโดยอัตโนมัติ)`, true); return false; }
}
// คำขอที่ยังอยู่แค่ในเครื่องนี้ (เช่น ส่งไม่สำเร็จตอนเน็ตหลุด) อัปขึ้นฐานข้อมูลให้เองเมื่อเปิดหลังบ้านหรือดึงข้อมูล ไม่ต้องกด ไม่ถาม
//   ไม่รวมข้อมูลตัวอย่าง และคำขอเก่าที่วันเดินทางผ่านไปแล้ว (ยกเว้นที่รอส่งซ้ำ)
let pushing = false;
async function autoPush() {
  if (pushing || !canWrite() || !inUnit('desk') || lastSync.source === 'sberr') return;
  const now = iso(today());
  const list = load().filter(q => q.st != null && !q.pub && !isSample(q) && (q.retry || lastDay(q) >= now));
  if (!list.length) return;
  pushing = true;
  let n = 0;
  for (const q of list) {
    try { await publishRecord(q, `เพิ่มคำขอ ${q.ref}`); setFlags(q.ref, { pub: true, retry: false }); n++; }
    catch (e) { console.warn('ส่งคำขอขึ้นฐานข้อมูลไม่สำเร็จ', q.ref, e.message); }
  }
  pushing = false;
  if (n) { toast(`ส่งคำขอในเครื่องนี้ขึ้น${CLOUD}โดยอัตโนมัติแล้ว ${n} รายการ`); render(); icons(); }
}
// ใครทำอะไรกับคำขอล่าสุด (Supabase: ตาราง changes เห็นเฉพาะเจ้าหน้าที่ — ไม่เก็บอีเมลในคิวที่ทุกคนอ่านได้)
let CHANGES = [];
async function loadChanges() {
  if (!SB_ON || !sbStaff) { CHANGES = []; return; }
  try { CHANGES = await withTimeout(sbHistory(500), 12000); } catch { CHANGES = []; }
}
async function refresh() {
  $('#sync').textContent = 'กำลังโหลด…';
  showSync(await syncAll());
  await Promise.all([loadEvents(), loadRatings(), loadChanges(), loadChats(), loadPays(), ovLoad()]);   // ปฏิทินงาน ผลประเมิน ประวัติ (เฉพาะเจ้าหน้าที่)
  render();
  autoPush();
}
$('#refresh').onclick = refresh;
pullRefresh(refresh, () => !$('.app').hidden && !$('.ovbar.on'));

function cloudCard() {
  const on = canWrite(), tab = SB_ON ? 'sb' : 'github';
  const [title, text] = SB_ON
    ? (on ? ['● เข้าสู่ระบบแล้ว', `${esc(staffWho())}<br>การยืนยันคิวและการแก้ไขข้อมูลจะแสดงในทุกเครื่องทันที`]
      : sbUser ? ['○ บัญชีนี้ไม่ใช่เจ้าหน้าที่', 'ดูคิวได้ แต่ไม่สามารถยืนยันคิวหรือแก้ไขข้อมูลได้'] : ['○ ยังไม่เข้าสู่ระบบ', 'ดูคิวได้ แต่ไม่สามารถยืนยันคิวหรือแก้ไขข้อมูลได้'])
    : (on ? ['● เชื่อมต่อ GitHub แล้ว', 'การยืนยันคิวและการแก้ไขอัตราจะบันทึกลง repo ทันที'] : ['○ ยังไม่ได้เชื่อมต่อ GitHub', 'ขณะนี้แก้ไขได้เฉพาะในเครื่องนี้']);
  $('#ghCard').hidden = on;   // เข้าสู่ระบบแล้วไม่ต้องบอกซ้ำ (ชื่ออยู่แถบบน)
  $('#ghCard').innerHTML = `<b>${title}</b> ${text}
    <button class="btn small" style="margin-top:10px;background:#fff;color:var(--ink);border-color:#fff" data-show="${tab}">${on ? 'ตั้งค่า' : SB_ON ? 'เข้าสู่ระบบ' : 'เชื่อมต่อ'}</button>`;
}

// ---------- ภาพรวมและปฏิทินงาน ----------
// ประเภทงานในปฏิทิน: 3 แบบแรกระบบสร้างจากคิวเอง · ปิดรถเก็บในค่าเว็บ (ลูกค้าเห็นว่าไม่ว่าง) · ที่เหลือเป็นงานของเจ้าหน้าที่
const EV_TYPES = {
  trip:    { name: 'เดินทาง (สำรองรถแล้ว)', color: '#047857', icon: 'train' },
  pending: { name: 'คำขอรอยืนยัน', color: '#B45309', icon: 'inbox' },
  due:     { name: 'ครบกำหนดยื่นหนังสือ', color: '#DB2777', icon: 'file' },
  close:   { name: 'ปิดรถ / ซ่อมบำรุง', color: '#B91C1C', icon: 'wrench' },
  meet:    { name: 'นัดหมายผู้เช่า', color: '#2563EB', icon: 'users' },
  meeting: { name: 'ประชุม / อบรม', color: '#7C3AED', icon: 'book' },
  other:   { name: 'งานอื่น ๆ', color: '#475569', icon: 'calendar' },
};
const EDITABLE = ['close', 'meet', 'meeting', 'other'];
let evHide = new Set();
try { evHide = new Set(JSON.parse(localStorage.getItem('charterEvHide')) || []); } catch {}
const daysTo = day => Math.round((toDate(day) - today()) / 864e5);
const whenText = day => { const n = daysTo(day); return n === 0 ? 'วันนี้' : n === 1 ? 'พรุ่งนี้' : n > 0 ? `อีก ${n} วัน` : `${-n} วันก่อน`; };
const rangeText = (a, b) => a === b ? thDate(a) : `${thDate(a)} – ${thDate(b)}`;
const carOk = car => pick < 0 || car == null || car === pick;

// ---------- บันทึกภายในและนัดติดตามของคำขอ ----------
// เก็บใน staff_events (เฉพาะเจ้าหน้าที่ ผู้เช่าไม่เห็น ไม่ต้องแก้ฐานข้อมูล) โดยให้หัวข้อบอกว่าเป็นของคำขอไหน
//   "📝 DEMO-XXXX" = บันทึก (ไม่ขึ้นในปฏิทิน) · "⏰ DEMO-XXXX" = นัดติดตาม (ขึ้นในปฏิทินและแจ้งเตือนเมื่อถึงวัน)
const NOTE_MARK = '📝', FOLLOW_MARK = '⏰';
const evRef = e => { const m = /^(📝|⏰) (DEMO-[A-Z0-9]{4,8})$/.exec(e?.title || ''); return m ? { mark: m[1], ref: m[2] } : null; };
const isNoteEv = e => evRef(e)?.mark === NOTE_MARK;
const isFollowEv = e => evRef(e)?.mark === FOLLOW_MARK;
const notesOf = ref => EVENTS.filter(e => isNoteEv(e) && evRef(e).ref === ref).sort((a, b) => (b.at || b.starts).localeCompare(a.at || a.starts));
const followsOf = ref => EVENTS.filter(e => isFollowEv(e) && evRef(e).ref === ref).sort((a, b) => a.starts.localeCompare(b.starts));
const evLabel = e => isFollowEv(e) ? `ติดตาม ${evRef(e).ref}${e.note ? ' · ' + (e.note.length > 40 ? e.note.slice(0, 40) + '…' : e.note) : ''}` : e.title;

// รายการทั้งหมดในปฏิทินของวันหนึ่ง (ตามกลุ่มรถที่เลือก และประเภทที่เปิดแสดง)
function dayItems(day, all = load(), withHidden = false) {
  const out = [], on = t => withHidden || !evHide.has(t);
  all.forEach(q => {
    if (q.st == null || !carOk(q.car)) return;
    if (q.st >= 0 && q.st < 4 && covers(q, day) && on(q.st === 0 ? 'pending' : 'trip'))
      out.push({ type: q.st === 0 ? 'pending' : 'trip', ref: q.ref, color: EV_TYPES[q.st === 0 ? 'pending' : 'trip'].color, cls: q.st === 0 ? 'pending' : q.date !== day ? 'cont' : '',
        car: q.car, label: `${q.date !== day ? '(ต่อ) ' : ''}${q.org || q.name || q.ref}` });
    if ((q.st === 0 || q.st === 1) && submitDeadline(q.date) === day && on('due'))
      out.push({ type: 'due', ref: q.ref, color: EV_TYPES.due.color, cls: 'due', label: `ยื่นหนังสือ ${q.ref}` });
  });
  if (on('close')) CLOSURES.forEach(c => { if (carOk(c.car) && c.from <= day && day <= c.to)
    out.push({ type: 'close', closure: c, color: EV_TYPES.close.color, cls: 'closed', label: `ปิด ${CARS[c.car].name}${c.n ? ` ${c.n} ${CARS[c.car].unit}` : ''}` }); });
  EVENTS.forEach(e => { if (!isNoteEv(e) && carOk(e.car) && e.starts <= day && day <= e.ends && on(e.kind))
    out.push({ type: e.kind, ev: e, color: EV_TYPES[e.kind].color, cls: 'task', label: evLabel(e) }); });
  return out;
}

// หน้าภาพรวม (การจัดกล่องอยู่ใน js/board.js) · กำลังลากกล่องอยู่: รอวางก่อนแล้วค่อยวาดใหม่
function overview() {
  if (ovDrag?.on) return;
  if (!CARS[pick]) pick = -1;   // กลุ่มรถที่เลือกอยู่ถูกลบจากเครื่องอื่น
  const all = load().filter(q => !isFake(q)), a = all.filter(q => pick < 0 || q.car === pick), now = iso(today()), in7 = iso(addDays(today(), 7));
  const pend = all.filter(q => q.st === 0).length;
  setCount($('#cPending'), pend);
  const pk = document.activeElement?.closest?.('#pills [data-car]')?.dataset.car;
  $('#pills').innerHTML = [['ทุกกลุ่ม', -1, '#112438'], ...CARS.map((c, i) => [c.name, i, c.color])]
    .map(([n, i, c]) => { const k = all.filter(q => i < 0 || q.car === i).length;
      return `<button class="pill" style="--c:${c}" data-car="${i}" aria-pressed="${pick === i}">${n}${k ? `<b>${k}</b>` : ''}</button>`; }).join('');
  if (pk != null) $(`#pills [data-car="${pk}"]`)?.focus({ preventScroll: true });
  $('#carNow').textContent = pick < 0 ? 'ทุกกลุ่มรถ' : CARS[pick].name;
  const owe = a.filter(q => q.st === 1 || q.st === 2).reduce((n, q) => n + (q.st === 1 ? q.price : Math.max(0, termsOf(q).balance)), 0);
  const live = a.filter(q => q.st != null);
  const nums = [
    ['inbox', 'รอยืนยัน', a.filter(q => q.st === 0).length, a.some(q => q.st === 0 && (replyLate(q) || urgency(q).lv === 2)), '0'],
    ['ok', 'สำรองรถแล้ว', a.filter(q => q.st >= 1 && q.st < 4).length, false, '1'],
    ['calendar', 'เดินทางใน 7 วัน', a.filter(q => holds(q) && q.st < 4 && q.date >= now && q.date <= in7).length, false, 'upcoming'],
    ['baht', 'ยังรอรับชำระ', baht(owe), false, 'owe'],
    ['baht', 'ค่าเช่าที่สำรองรถแล้ว', baht(a.filter(q => q.st >= 1 && q.st < 4).reduce((s, q) => s + q.price, 0)), false, '1'],
    ['train', 'รถว่างวันนี้', (F => `${F.left} จาก ${F.cap}`)(freeSum(now, now)), false, 'free'],
  ].map((x, j) => [...x, j]);
  const sum = ovNums(), sf = document.activeElement?.closest?.('#stats .wdb'), sfoc = sf && [sf.dataset.wd, sf.dataset.of];
  $('#stats').innerHTML = sum.map(j => nums[j]).map(([i, t, n, hot, go, j]) => { const cap = dashCap(j, live, now, owe), b =
    `<button type="button" class="card statgo${hot ? ' hot' : ''}" ${ovEd ? 'inert ' : ''}data-go="${go}" aria-label="${t} ${n}${hot ? ' มีเรื่องพ้นกำหนดหรือด่วนมาก' : ''} — ${go === 'upcoming' ? 'ดูงานที่จะถึง' : go === 'free' ? 'ค้นหารถว่างตามวัน' : 'ดูรายการคำขอ'}"><span class="ib">${ic(i, 18)}</span><span class="sl">${t}</span><strong>${String(n).replace(/\sบาท$/, ' <small>บาท</small>')}</strong>${cap ? `<span class="sc">${cap}</span>` : ''}</button>`;
    if (!ovEd) return b;
    const i2 = sum.indexOf(j);   // กำลังจัดหน้า: แต่ละตัวเลขมีปุ่มนำออกและเลื่อนลำดับ
    return `<div class="sw${sum.length % 2 && i2 === sum.length - 1 ? ' odd' : ''}" data-k="${j}">${b}${ovBtn('del', j, `นำตัวเลข ${t} ออก`, 'minus')}<span class="wdm">${ovBtn('prev', j, `เลื่อน ${t} ไปก่อนหน้า`, 'left', !i2)}${ovBtn('next', j, `เลื่อน ${t} ไปถัดไป`, 'right', i2 === sum.length - 1)}</span></div>`; }).join('');
  if (sfoc) ovFocus(...sfoc);
  dashboard(all.filter(q => q.st != null), live);
  todayCard(all, now);
  if (!ovDone) { ovDone = true; ovLayout(); }

  freeView();
  $('#month').textContent = view.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const ym = iso(view).slice(0, 7), days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const counts = {};
  let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(view.getDay());
  for (let d = 1; d <= days; d++) {
    const day = `${ym}-${String(d).padStart(2, '0')}`;
    dayItems(day, all, true).forEach(x => counts[x.type] = (counts[x.type] || 0) + 1);
    const items = dayItems(day, all), shown = items.slice(0, 4);
    g += `<button class="day ${isWorkday(toDate(day)) ? '' : 'off'} ${day === now ? 'today' : ''} ${day === selDay ? 'sel' : ''}" data-day="${day}" aria-label="${thDate(day)} ${items.length} รายการ${shown.map(x => ` · ${EV_TYPES[x.type].name}: ${esc(x.label)}`).join('')}">
      <b>${d}</b>${shown.map(x => `<span class="ev ${x.cls}" style="--c:${x.color}" title="${esc(EV_TYPES[x.type].name)}: ${esc(x.label)}">${ic(EV_TYPES[x.type].icon, 16)}<span class="evt">${esc(x.label)}</span></span>`).join('')}${items.length > shown.length ? `<span class="more">+${items.length - shown.length}</span>` : ''}</button>`;
  }
  $('#cal').innerHTML = g;
  $('#evTypes').innerHTML = Object.entries(EV_TYPES).map(([k, t]) =>
    `<button type="button" class="evtype" data-type="${k}" aria-pressed="${!evHide.has(k)}" style="--c:${t.color}">${ic(t.icon, 16)} ${t.name}${counts[k] ? ` <b>${counts[k]}</b>` : ''}</button>`).join('');
  const warn = SB_ON && !sbStaff ? 'เข้าสู่ระบบเจ้าหน้าที่เพื่อดูและเพิ่มนัดหมาย/ประชุม (วันปิดรถแสดงให้ทุกคนเห็น)'
    : eventsErr ? `นัดหมาย/ประชุมยังใช้งานไม่ได้: ${eventsErr}` : !SB_ON ? 'โหมด GitHub: นัดหมาย/ประชุมเก็บในเครื่องนี้เท่านั้น · วันปิดรถเผยแพร่ขึ้น GitHub' : '';
  $('#evWarn').hidden = !warn; $('#evWarn').innerHTML = warn ? `${ic('help', 16)} ${esc(warn)}` : '';

  $('#dayTitle').textContent = 'คิวรถ ' + thDate(selDay);
  $('#occ').innerHTML = CARS.map((c, i) => {
    const u = used(i, selDay), cap = capOn(i, selDay), closed = closedUnits(i, selDay), p = all.filter(q => q.car === i && covers(q, selDay) && q.st === 0).length;
    const full = isClosed(i, selDay) ? 'ปิดรถ' : u >= cap ? 'เต็ม' : '';
    // แถบ = สัดส่วนที่ว่าง ขึ้นเฉพาะกลุ่มที่เหลือบางส่วน · ว่างทั้งหมด เต็ม หรือปิด = ข้อความอย่างเดียว
    const left = full ? 0 : cap - u, say = `<b class="${full ? 'full' : ''}" style="white-space:nowrap">${full ? full + (u !== cap ? ` · จองแล้ว ${u} จาก ${cap}` : '') : `ว่าง ${left} จาก ${cap}`}</b>`;
    return (left > 0 && left < cap ? bar(esc(c.name), left, cap, 'var(--brand)', '', say) : `<div class="rowhd"><span>${esc(c.name)}</span>${say}</div>`) +
      (closed && !isClosed(i, selDay) ? `<p class="small" style="margin:0;color:var(--bad)">ปิดซ่อมบำรุง ${closed} ${esc(c.unit)} (ปกติ ${c.cap})</p>` : '') +
      (p ? `<p class="small muted" style="margin:0">รอยืนยัน ${p} คำขอ</p>` : '');
  }).join('');
  const todays = dayItems(selDay, all, true);
  $('#dayEvents').innerHTML = todays.length ? `<h4 style="margin:20px 0 8px">งานในวันที่เลือก</h4>` + todays.map(x => itemRow(x, false)).join('') : '';

  // งานที่จะถึง: เดินทาง กำหนดยื่นหนังสือ ปิดรถ และงานของเจ้าหน้าที่ (เรียงตามวัน)
  const up = [];
  a.forEach(q => {
    if (q.st >= 0 && q.st < 4 && q.date >= now) up.push({ day: q.date, type: q.st === 0 ? 'pending' : 'trip', ref: q.ref, label: `${q.org || q.name || q.ref} · ${CARS[q.car].name}` });
    if ((q.st === 0 || q.st === 1) && submitDeadline(q.date) >= now) up.push({ day: submitDeadline(q.date), type: 'due', ref: q.ref, label: `${q.org || q.name || 'ผู้เช่า'} · ${q.ref}` });
  });
  CLOSURES.forEach(c => { if (carOk(c.car) && c.to >= now) up.push({ day: c.from > now ? c.from : now, type: 'close', closure: c, label: `ปิด ${CARS[c.car].name} ${rangeText(c.from, c.to)}` }); });
  EVENTS.forEach(e => { if (!isNoteEv(e) && carOk(e.car) && e.ends >= now) up.push({ day: e.starts > now ? e.starts : now, type: e.kind, ev: e, label: evLabel(e) }); });
  const due = up.filter(x => !evHide.has(x.type)).sort((x, y) => x.day.localeCompare(y.day)), list = upAll ? due : due.slice(0, 5);
  $('#upN').textContent = due.length ? `${due.length} งาน` : '';
  // จัดกลุ่มตามวัน: หัววัน (กดเพื่อไปวันนั้นในปฏิทิน) แล้วตามด้วยงานของวันนั้นแบบกะทัดรัด
  const byDay = new Map(); list.forEach(x => byDay.set(x.day, [...(byDay.get(x.day) || []), x]));
  $('#upcoming').innerHTML = list.length ? [...byDay].map(([day, xs]) => `<div class="upday"><button type="button" class="linkish upday-h" data-goday="${day}"><b>${thShort(day)}</b> <span class="small muted">${whenText(day)}</span><span class="upday-n">${xs.length}</span></button>${xs.map(x => itemRow(x, false)).join('')}</div>`).join('') + (due.length > list.length ? `<button type="button" class="btn small line" data-upall style="margin-top:12px">ดูเพิ่มอีก ${due.length - list.length} งาน</button>` : '') : '<p class="muted">ยังไม่มีงานที่จะถึง</p>';
}
let upAll = false;   // กดดูงานที่จะถึงทั้งหมด (จำจนกว่าจะรีเฟรช)
$('#upcoming').addEventListener('click', e => { if (!e.target.closest('[data-upall]')) return; const n = $$('#upcoming .upday-h').length; upAll = true; overview(); icons(); $$('#upcoming .upday-h')[n - 1]?.focus({ preventScroll: true }); });
// กล่อง "วันนี้ต้องทำอะไร": วันที่ + เรื่องเร่งด่วนจากระบบแจ้งเตือน (กดแล้วไปทำเรื่องนั้นได้เลย)
function todayCard(all, now) {
  // ใช้รายการเดียวกับหน้าแจ้งเตือน (alerts() คำนวณแล้วเรียกวาดซ้ำ) · จำนวนที่นั่งที่ยังไม่กรอกไม่ใช่งานของวัน อยู่ในแท็บแจ้งเตือน
  const urgent = a => a.level !== 'info' && !a.id.startsWith('sys:seats');
  const d = today(), todo = ALERTS.filter(urgent), go = all.filter(q => holds(q) && q.st < 4 && covers(q, now)).length;
  $('#todayTitle').textContent = d.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('#todaySub').textContent = `${isWorkday(d) ? 'วันทำการ' : 'วันหยุด (ไม่รับหนังสือ)'} · ${go ? `มีขบวนเดินทางวันนี้ ${go} คำขอ` : 'ไม่มีขบวนเดินทางวันนี้'} · ${todo.length ? `มี ${todo.length} เรื่องที่ควรตรวจสอบ` : 'ไม่มีเรื่องเร่งด่วน'}`;
  const shown = ALERTS.map((a, i) => [a, i]).filter(([a]) => urgent(a)).slice(0, 3);
  $('#todayList').innerHTML = shown.length ? `<div style="margin-top:12px">${shown.map(([a, i]) => `<button type="button" class="alert ${a.level}" data-alert="${i}">
      <span class="dot">${ic(a.icon, 18)}</span><span style="flex:1;min-width:0"><b>${esc(a.title)}</b><br><span class="small muted">${esc(a.detail)}</span></span>
      <span class="small go">เปิดดู ${ic('arrow', 14)}</span></button>`).join('')}</div>`
    : `<p class="small" style="margin:12px 0 0;color:var(--ok)">${ic('ok', 16)} ไม่มีคำขอรอยืนยันหรือเรื่องเร่งด่วนในขณะนี้</p>`;
  $('#todayAll').hidden = todo.length <= shown.length;
}
// แถวงาน 1 รายการ (ใช้ในงานวันนี้และงานที่จะถึง)
function itemRow(x, withDay) {
  const t = EV_TYPES[x.type], c = x.closure, e = x.ev, fu = e && isFollowEv(e);
  const sub = c ? `${rangeText(c.from, c.to)}${c.note ? ' · ' + esc(c.note) : ''}` : e ? `${rangeText(e.starts, e.ends)}${e.car != null ? ' · ' + esc(CARS[e.car].name) : ''}${e.note ? ' · ' + esc(e.note) : ''}` : x.car != null ? esc(CARS[x.car].name) : '';
  const btn = c ? `data-close="${c.id}"` : fu ? `data-note="${evRef(e).ref}"` : e ? `data-ev="${esc(e.id)}"` : x.ref ? `data-open="${x.ref}"` : '';
  const open = !c && !fu && !e && x.ref;   // แถวคิว: เปิดคำขอ · นัดติดตาม: เปิดบันทึกของคำขอ · งานอื่น: แก้ไข
  return `<div class="evrow" style="--c:${t.color}">
    <span class="dot">${ic(t.icon, 16)}</span>
    <div style="flex:1;min-width:0">${withDay ? `<button type="button" class="linkish" data-goday="${x.day}"><b>${thShort(x.day)}</b> <span class="small muted" style="white-space:nowrap">(${whenText(x.day)})</span></button><br>` : ''}
      <span class="small" style="color:${t.color};font-weight: 600">${fu ? 'นัดติดตามคำขอ' : t.name}</span><br>${esc(x.label)}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</div>
    ${btn ? `<button type="button" class="iconbtn evbtn" ${btn} title="${open ? 'เปิดคำขอ' : fu ? 'บันทึกและนัดติดตาม' : 'แก้ไข'}" aria-label="${open ? 'เปิดคำขอ ' + x.ref : fu ? 'เปิดบันทึกของ ' + evRef(e).ref : 'แก้ไข ' + esc(x.label)}">${ic(open ? 'search' : 'edit', 16)}</button>` : ''}</div>`;
}
function goDay(day) { selDay = day; view = toDate(day); view.setDate(1); show('overview'); if (!ovOn('day') && !ovOn('cal')) ovAddBox('day'); overview(); icons(); }
let verFrom = 'requests';   // หน้าที่กดเข้ามา ใช้กับปุ่มกลับ
$('#verBack').onclick = () => { show(verFrom); icons(); };
function openRef(ref) { if (unitLim()) return void openUnit(ref); if (curTab !== 'verify') verFrom = curTab; show('verify'); scrollTo(0, 0); $('#vf').ref.value = ref; verify(ref); icons(); }
$('#stats').onclick = e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  const go = b.dataset.go;
  if (go === 'free') { if (!ovOn('free')) ovAddBox('free'); $('#freeCard').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); $('#frFrom').focus({ preventScroll: true }); return; }
  const to = { 0: ['0', ''], 1: ['all', 'held'], owe: ['all', 'owe'], upcoming: ['all', 'week'] }[go] || [go, ''];
  if (go === 'upcoming' && ovOn('up')) { $('#upcoming').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  openReqs(...to);
};
function openReqs(tab, quick) { reqTab = tab; reqQuick = quick; reqLine = ''; resetReqExtra(); reqCar = pick >= 0 ? String(pick) : ''; reqDone = null; $('#q').value = ''; requests(); show('requests'); scrollTo(0, 0); }
dashStart();
$('#pills').onclick = e => { const b = e.target.closest('[data-car]'); if (b) { pick = +b.dataset.car; overview(); icons(); $('#carDrop').open = false; $('#carDrop > summary').focus(); } };
$('#cal').onclick = e => { const b = e.target.closest('[data-day]'); if (b) { selDay = b.dataset.day; overview(); icons(); $(`#cal [data-day="${selDay}"]`)?.focus(); } };
$('#prev').onclick = () => { view.setMonth(view.getMonth() - 1); overview(); icons(); };
$('#next').onclick = () => { view.setMonth(view.getMonth() + 1); overview(); icons(); };
$('#calToday').onclick = () => goDay(iso(today()));
$('#evTypes').onclick = e => {
  const b = e.target.closest('[data-type]'); if (!b) return;
  const k = b.dataset.type; evHide.has(k) ? evHide.delete(k) : evHide.add(k);
  try { localStorage.setItem('charterEvHide', JSON.stringify([...evHide])); } catch {}
  overview(); icons();
};
// ปุ่มในรายการงาน (เปิดคำขอ ไปวันที่ แก้ไขงาน/ปิดรถ)
$('#t-overview').addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-goday],[data-ev],[data-close]'); if (!t) return;
  if (t.dataset.open) openRef(t.dataset.open);
  else if (t.dataset.goday) {
    const far = t.closest('#monPick'), d = t.dataset.goday; goDay(d);
    if (far) { $('#wCal').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); $(`#cal [data-day="${d}"]`)?.focus({ preventScroll: true }); }   // ปฏิทินอยู่ใต้จอ
  }
  else if (t.dataset.ev) { const ev = EVENTS.find(x => x.id === t.dataset.ev); if (ev) openEv(ev.kind, ev); }
  else if (t.dataset.close) { const c = CLOSURES.find(x => x.id === t.dataset.close); if (c) openEv('close', c); }
});

// ---------- เพิ่ม/แก้งานในปฏิทิน และวันปิดรถ ----------
let evEdit = null;   // { kind, src } งานที่กำลังแก้ (src = ของเดิม หรือ null ถ้าเพิ่มใหม่)
const EF = k => $('#evForm').elements.namedItem(k);
function evFormUI() {
  const close = EF('kind').value === 'close';
  $('#evNWrap').hidden = !close;
  EF('car').required = close;
  EF('car').options[0].textContent = close ? 'เลือกกลุ่มรถที่ปิด' : 'ไม่ระบุ (ทุกกลุ่ม)';
  $('#evTitleHint').textContent = close ? 'เหตุผลที่ปิด (ข้อความนี้แสดงให้ลูกค้าเห็น) เช่น ซ่อมบำรุงประจำปี' : 'เช่น นัดหมายผู้เช่าเข้าชมรถ, ประชุมวางแผนคิวเดือนถัดไป';
  EF('title').placeholder = close ? 'ซ่อมบำรุง' : '';
  EF('note').closest('label').hidden = close;
  $('#evNoteHint').textContent = SB_ON ? 'เห็นเฉพาะเจ้าหน้าที่' : 'เก็บในเครื่องนี้เท่านั้น';
}
let evBusy = false;   // กำลังบันทึก/ลบงานในปฏิทิน
function openEv(kind = 'meet', src = null, day = selDay) {
  if (evBusy) return;   // รอให้บันทึกรายการก่อนหน้าเสร็จก่อน (ไม่สลับฟอร์มระหว่างบันทึก)
  evEdit = { kind, src };
  const f = $('#evForm'), close = kind === 'close';
  EF('kind').innerHTML = EDITABLE.map(k => `<option value="${k}" ${k === kind ? 'selected' : ''}>${EV_TYPES[k].name}</option>`).join('');
  EF('kind').disabled = !!src;   // แก้ของเดิมเปลี่ยนประเภทไม่ได้ (ปิดรถกับงานเก็บคนละที่)
  EF('car').innerHTML = '<option value=""></option>' + CARS.map((c, i) => `<option value="${i}">${esc([c.group, c.name].filter(Boolean).join(' '))}${c.hidden ? ' (ซ่อน)' : ''}</option>`).join('');
  EF('car').value = src ? (src.car ?? '') : (pick >= 0 ? String(pick) : '');
  EF('title').value = src ? (close ? src.note : src.title) : '';
  EF('starts').value = src ? (src.from || src.starts) : day;
  EF('ends').value = src ? (src.to || src.ends) : day;
  EF('n').value = close && src ? src.n : 0;
  EF('note').value = !close && src ? src.note : '';
  $('#evTitle').textContent = src ? 'แก้ไข: ' + EV_TYPES[kind].name : 'เพิ่มงานในปฏิทิน';
  $('#evDel').hidden = !src;
  $('#evRes').innerHTML = '';
  evFormUI();
  $('#evDlg').showModal();
  icons($('#evDlg'));
  (src ? EF('title') : EF('kind')).focus();
}
$('#addEv').onclick = () => openEv('meet', null, selDay);
$('#addEvDay').onclick = () => openEv('meet', null, selDay);
$('#evCancel').onclick = () => $('#evDlg').close();
$('#evForm').addEventListener('change', e => { if (e.target.name === 'kind') evFormUI(); if (e.target.name === 'starts' && EF('ends').value < EF('starts').value) EF('ends').value = EF('starts').value; });
// คิวที่ยืนยันแล้วซึ่งจะเกินจำนวนรถเมื่อปิด (ระบบไม่ยกเลิกให้ เจ้าหน้าที่ต้องติดต่อผู้เช่าเอง)
function closureClash(c, except) {
  const others = CLOSURES.filter(x => x.id !== except);
  const hit = new Set();
  const span = []; for (let x = toDate(c.from), n = 0; iso(x) <= c.to && n < 400; x = addDays(x, 1), n++) span.push(iso(x));
  for (const d of span) {
    const closed = others.filter(x => x.car === c.car && x.from <= d && d <= x.to).reduce((s, x) => s + (x.n > 0 ? x.n : 1000), 0) + (c.n > 0 ? c.n : 1000);
    const cap = Math.max(0, CARS[c.car].cap - closed), held = load().filter(q => q.car === c.car && holds(q) && q.st < 4 && covers(q, d));
    if (held.length > cap) held.forEach(q => hit.add(q.ref));
  }
  return [...hit];
}
$('#evForm').onsubmit = async e => {
  e.preventDefault();
  if (!evEdit || !$('#evDlg').open) return;   // ฟอร์มปิดไปแล้ว (บันทึกเสร็จ) ไม่บันทึกซ้ำ
  const kind = evEdit.src ? evEdit.kind : EF('kind').value, close = kind === 'close', res = $('#evRes');
  const starts = EF('starts').value, ends = EF('ends').value, car = EF('car').value === '' ? null : +EF('car').value;
  const title = cleanText(EF('title').value, 120) || (close ? 'ซ่อมบำรุง' : '');
  if (!starts || !ends) return res.innerHTML = note('bad', 'alert', 'กรุณาเลือกวันที่');
  if (ends < starts) return res.innerHTML = note('bad', 'alert', 'วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น');
  if ((toDate(ends) - toDate(starts)) / 864e5 > 366) return res.innerHTML = note('bad', 'alert', 'ช่วงวันที่ต้องไม่เกิน 1 ปี');
  if (close && car == null) return res.innerHTML = note('bad', 'alert', 'กรุณาเลือกกลุ่มรถที่ปิด');
  if (!close && !title) return res.innerHTML = note('bad', 'alert', 'กรุณาระบุหัวข้อ');
  if (evBusy) return;   // กำลังบันทึกอยู่ (กดซ้ำ/กด Enter ซ้ำ) ไม่ให้เกิดรายการซ้ำ
  evBusy = true;
  const end = busy(e.submitter);
  try {
    if (close) {
      if (!canWrite()) throw new Error(needLogin());
      const n = Math.min(99, Math.max(0, Math.round(+EF('n').value || 0)));
      const rec = { id: evEdit.src?.id || newRef().slice(5).toLowerCase(), car, from: starts, to: ends, n, note: title };
      const clash = closureClash(rec, evEdit.src?.id);
      if (clash.length && !(await ask({ title: 'ยืนยันการปิดรถหรือไม่?', ok: 'ยืนยันปิดรถ', no: 'กลับไปแก้ไข',
        body: `ช่วงวันที่นี้มีคิวที่ยืนยันแล้ว <b>${clash.length} รายการ</b> (${esc(clash.slice(0, 5).join(', '))}) หากปิดรถ จำนวนรถจะไม่เพียงพอ<br>ระบบจะไม่ยกเลิกคิวให้โดยอัตโนมัติ เจ้าหน้าที่ต้องติดต่อผู้เช่า` }))) return;
      res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
      showSync(await saveConfig(() => ({ closures: [...CLOSURES.filter(c => c.id !== rec.id), rec] }),
        `${evEdit.src ? 'แก้ไขการปิดรถ' : 'ปิดรถ'}: ${CARS[car].name} ${starts}${ends !== starts ? ' ถึง ' + ends : ''}${n ? ` (${n} ${CARS[car].unit})` : ''}`));
      toast(`บันทึกวันปิดรถลง${CLOUD}แล้ว หน้าตรวจคิวของลูกค้าจะแสดงว่าไม่ว่าง`);
    } else {
      await saveEvent({ id: evEdit.src?.id, kind, title, starts, ends, car, note: cleanText(EF('note').value, 500) || '' });
      toast(SB_ON ? 'บันทึกงานในปฏิทินแล้ว และแสดงในเครื่องของเจ้าหน้าที่ทุกเครื่องทันที' : 'บันทึกงานในเครื่องนี้แล้ว');
    }
    $('#evDlg').close();
    selDay = starts; view = toDate(starts); view.setDate(1); render(); icons();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'บันทึกไม่สำเร็จ: ' + esc(err.message)); }
  finally { evBusy = false; end(); }
};
// ลบงานหรือบันทึกแบบเลิกทำได้: ซ่อนทันที ลบในฐานข้อมูลเมื่อพ้นช่วงเลิกทำ
//   ปิดหน้าเว็บก่อนลบเสร็จ: จำเลขไว้ในเครื่องนี้ แล้วลบต่อเมื่อเข้าสู่ระบบครั้งถัดไป (evResume)
const EV_TRASH = 'charterEvTrash', evTrash = (id, on) => { try { const s = new Set(JSON.parse(localStorage.getItem(EV_TRASH)) || []); on ? s.add(id) : s.delete(id); s.size ? localStorage.setItem(EV_TRASH, JSON.stringify([...s])) : localStorage.removeItem(EV_TRASH); return [...s]; } catch { return []; } };
async function evResume() {
  const ids = evTrash('', false); if (!ids.length) return;
  for (const ev of EVENTS.filter(x => ids.includes(x.id))) { evTuck(ev); await evErase(ev); }
  ids.forEach(id => evTrash(id, false));   // ไม่อยู่ในปฏิทินแล้ว = ลบไปแล้ว
}
const evTuck = ev => { evGone.add(ev.id); evTrash(ev.id, true); EVENTS = EVENTS.filter(x => x.id !== ev.id); };
const evUntuck = ev => { evGone.delete(ev.id); evTrash(ev.id, false); if (!EVENTS.some(x => x.id === ev.id)) EVENTS = [...EVENTS, ev]; };
async function evErase(ev) {
  try { await deleteEvent(ev); evGone.delete(ev.id); evTrash(ev.id, false); }
  catch (e) { evUntuck(ev); render(); icons(); toast('ลบไม่สำเร็จ: ' + e.message, true); }
}
$('#evDel').onclick = async () => {
  if (!evEdit || !$('#evDlg').open) return;
  const { kind, src } = evEdit, res = $('#evRes');
  if (evBusy || !src) return;
  if (kind !== 'close') {
    $('#evDlg').close(); evTuck(src); render(); icons();
    return undoToast(`ลบ “${src.title}” แล้ว`, () => { evUntuck(src); render(); icons(); $(`#cal [data-day="${selDay}"]`)?.focus(); }, () => evErase(src));
  }
  const yes = await ask(
    { title: 'ยกเลิกการปิดรถนี้หรือไม่?', ok: 'ยกเลิกการปิดรถ', body: `${esc(CARS[src.car].name)} ${esc(rangeText(src.from, src.to))}<br>ลูกค้าจะจองวันดังกล่าวได้อีกครั้ง` });
  if (!yes || evBusy || !$('#evDlg').open) return;
  evBusy = true; $('#evDel').disabled = true;
  try {
    if (!canWrite()) throw new Error(needLogin());
    showSync(await saveConfig(() => ({ closures: CLOSURES.filter(c => c.id !== src.id) }), `ยกเลิกการปิดรถ: ${CARS[src.car].name} ${src.from}`));
    $('#evDlg').close(); toast('ลบแล้ว'); render(); icons();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ลบไม่สำเร็จ: ' + esc(err.message)); }
  finally { evBusy = false; $('#evDel').disabled = false; }
};

// ---------- คำขออนุมัติ ----------
// ปุ่มขั้นต่อไปของแต่ละสถานะ (สถานะเดินหน้าอย่างเดียว) · ถามยืนยันทุกครั้งก่อนอัปเดต
const NEXT_ACT = ['ยืนยันคิว', 'รับหนังสือและมัดจำแล้ว', 'รับชำระค่าเช่าครบแล้ว', 'เดินทางเสร็จสิ้น (ปิดงาน)'];
const REQ_TABS = [
  ['0', 'รอยืนยัน', q => q.st === 0], ['1', 'รอหนังสือ/มัดจำ', q => q.st === 1], ['2', 'รอชำระครบ', q => q.st === 2],
  ['3', 'รอเดินทาง', q => q.st === 3], ['4', 'เสร็จสิ้น', q => q.st === 4], ['off', 'ปฏิเสธ/ยกเลิก', q => q.st < 0 && !isFake(q)], ['fake', 'คำขอไม่จริง', q => isFake(q)], ['all', 'ทั้งหมด', () => true],
];
const reqTabOf = q => isFake(q) ? 'fake' : q.st < 0 ? 'off' : String(q.st);
const tabName = k => REQ_TABS.find(t => t[0] === k)[1];
let reqTab = '0', reqDone = null;   // reqDone = ผลการกดล่าสุด { ref, st, text }
// ตัวกรองด่วน (ตัดตามเรื่องที่ต้องรีบ ไม่ว่าสถานะไหน) · ซ้อนกับแท็บสถานะ
let reqQuick = '', reqLine = '';   // reqLine = สายของสถานีปลายทาง ('' = ทุกสาย, 0–3 = index ใน LINES)
const LINE_SHORT = ['เหนือ', 'อีสาน', 'ใต้', 'ตะวันออก'];
const reqLineOf = q => String(stationOf(q.stn)?.line ?? '');
const QUICK = now => {
  const live = q => q.st >= 0 && q.st < 4, soon3 = iso(addDays(today(), 3)), in14 = iso(addDays(today(), 14));
  return [
    ['week', 'เดินทางใน 7 วัน', q => live(q) && holds(q) && q.date >= now && q.date <= iso(addDays(today(), 7))],
    ['soon', 'เดินทางใน 14 วัน', q => live(q) && q.date >= now && q.date <= in14],
    ['dl', 'ใกล้ครบกำหนดยื่นหนังสือ', q => (q.st === 0 || q.st === 1) && q.date >= now && submitDeadline(q.date) <= soon3],
    ['late', 'รอเกินกำหนดตอบ', q => replyLate(q)],
    ['clash', 'มีคำขอซ้อนกัน', q => q.st === 0 && q.date > now && queueSpot(q).total > 1],
    ['wait', 'คิวสำรอง', q => q.st === 0 && !!q.wait],
    ['fu', 'มีนัดติดตาม', q => followsOf(q.ref).length > 0],
    ['gone', 'พ้นวันเดินทาง ยังไม่ปิดงาน', q => q.st >= 1 && q.st <= 3 && lastDay(q) < now],
    ['net', 'เรื่องออนไลน์รอดำเนินการ', q => !!netTodo(q)],
    ['price', 'ราคาไม่ตรงตาราง', q => q.st === 0 && q.date >= now && priceOf(q) !== q.price && !priceAdj(q)],
    ['held', 'สำรองรถแล้ว (ยังไม่ปิดงาน)', q => q.st >= 1 && q.st < 4],
    ['owe', 'ยังรอรับชำระ', q => q.st === 1 || q.st === 2],
    ['local', 'ยังส่งไม่สำเร็จ', q => !q.pub && canWrite() && !isSample(q)],
  ];
};
// ความสำคัญของคำขอ (ใช้เรียงและกรอง): รวมคะแนนจากเรื่องที่ต้องรีบ ยิ่งสูงยิ่งต้องทำก่อน
//   ด่วนมาก ≥ 100 · ด่วน ≥ 70 · ปกติ = ต่ำกว่านั้น · คำขอที่ปิดแล้ว/ปฏิเสธ/ยกเลิก = 0
const URG = ['ปกติ', 'ด่วน', 'ด่วนมาก'];
function urgency(q) {
  const now = iso(today()), why = [];
  let red = false;   // เรื่องที่แจ้งเตือนเป็นสีแดง (alertItems) ต้องเป็น "ด่วนมาก" ที่การ์ดและรายละเอียดด้วย
  if (q.st == null || q.st < 0 || q.st >= 4) return { s: 0, lv: 0, why };
  const last = lastDay(q), days = Math.round((toDate(q.date) - today()) / 864e5);   // วันก่อนเดินทาง (ติดลบ = ผ่านแล้ว)
  let s = [40, 30, 25, 20][q.st];   // รอยืนยันต้องตัดสินใจก่อน ขั้นถัดไปรองลงมา
  if (replyLate(q)) { red = true; s += 50; why.push('รอเกินกำหนดตอบ'); }
  if ((q.st === 0 || q.st === 1) && q.date >= now) {
    const dl = submitDeadline(q.date);
    if (dl < now) { red = true; s += 45; why.push('พ้นกำหนดยื่นหนังสือ'); } else if (dl <= iso(addDays(today(), 3))) { s += 40; why.push('ใกล้ครบกำหนดยื่นหนังสือ'); }
  }
  if (last < now && q.st >= 1) { s += 60; why.push(q.st === 3 ? 'เดินทางแล้ว รอปิดงาน' : 'พ้นวันเดินทาง ยังไม่ปิดงาน'); }
  else if (q.date < now) { s += 20; why.push(last >= now && q.st ? 'กำลังเดินทาง' : 'พ้นวันเดินทาง'); }
  else if (days <= 20) { s += 40 - 2 * days; if (days <= 7) why.push(days === 0 ? 'เดินทางวันนี้' : `เดินทางอีก ${days} วัน`); }
  const fu = followsOf(q.ref)[0];
  if (fu && fu.starts <= now) { s += 30; if (fu.starts < now) red = true; why.push(fu.starts < now ? 'พ้นกำหนดติดตาม' : 'ถึงกำหนดติดตาม'); }
  if (q.st === 0 && q.date >= now && priceOf(q) !== q.price && !priceAdj(q)) { s += 10; why.push('ราคาไม่ตรงตาราง'); }
  if (q.st === 0 && q.date <= now) red = true;
  const spot = q.st === 0 && q.date > now ? queueSpot(q) : null;
  if (spot?.full && !q.wait) { red = true; why.unshift('คิวเต็มหรือปิดรถ'); }
  if (canOffer(q, spot)) { red = true; why.unshift('มีรถว่างแล้ว โปรดติดต่อผู้เช่า'); }
  if (q.st >= 1 && q.st <= 3 && last >= now && tripDays(q).some(d => heldOn(q.car, d) > capOn(q.car, d))) { red = true; why.unshift('ตรงกับวันปิดรถ'); }
  if ((q.st === 1 || q.st === 2) && last >= now && days <= 3) { red = true; why.push('ยังชำระไม่ครบ'); }
  if (payLate(q) && last >= now && days > 3) { s = Math.max(s + 20, 70); why.push('พ้นกำหนดชำระครบ'); }
  if (payOwed(q) && last >= now) { s = Math.max(s, 70); why.push('ค้างชำระส่วนต่าง'); }
  { const t = netTodo(q); if (t && t[0] && last >= now) { s = Math.max(s, 70); why.push(t[1]); } }
  if (red) s = Math.max(s, 100);
  return { s, lv: s >= 100 ? 2 : s >= 70 ? 1 : 0, why };
}
// ตัวกรองเพิ่มเติมของหน้าคำขอ (ซ้อนกับแท็บสถานะ สาย และกรองด่วน) · ลำดับที่เลือกจำไว้ในเครื่อง
let reqSort = 'pri', reqUrg = '', reqCar = '', reqWin = '', reqTrip = '';
try { const v = localStorage.getItem('charterReqSort'); if (['pri', 'date', 'new'].includes(v)) reqSort = v; } catch {}
const reqExtra = () => reqUrg !== '' || reqCar !== '' || reqWin !== '' || reqTrip !== '';
const resetReqExtra = () => { reqUrg = reqCar = reqWin = reqTrip = ''; };
const telLink = p => p ? `<a href="tel:${esc(p.replace(/[^0-9+]/g, ''))}">${esc(p)}</a>` : '';
const noContact = () => `<span class="muted">${SB_ON && !canWrite() ? 'เข้าสู่ระบบเพื่อดูผู้ติดต่อ' : 'ไม่มีข้อมูลผู้ติดต่อในเครื่องนี้'}</span>`;

// คำขอที่ยังไม่ขึ้นฐานข้อมูล: autoPush ส่งซ้ำให้ ยกเว้นคำขอที่พ้นวันเดินทางแล้ว (ต้องกดเอง)
function unsent(q) {
  if (q.pub) return '';
  if (isSample(q)) return '<span class="badge muted">ข้อมูลตัวอย่าง (เครื่องนี้)</span>';
  if (!canWrite()) return '<span class="badge muted">ยังอยู่ในเครื่องนี้</span>';
  return `<span class="fact warn">ยังส่งไม่สำเร็จ${q.retry || lastDay(q) >= iso(today()) ? ' ระบบจะส่งซ้ำโดยอัตโนมัติ' : ''}</span> <button type="button" class="btn small line" data-act="push" data-ref="${q.ref}" aria-label="ส่งอีกครั้ง ${q.ref}">ส่งอีกครั้ง</button>`;
}
function actions(q) {
  const b = [];
  const L = t => `aria-label="${t} ${q.ref}"`;   // ชื่อปุ่มมีเลขอ้างอิงต่อท้าย (ปุ่มเดียวกันซ้ำทุกการ์ด)
  if (ONLINE.units && SB_ON && q.pub && (q.st === 2 || q.st === 3 && unitOpen(q) && lastDay(q) >= iso(today()))) b.push(unitBtn(q));
  else if (q.st >= 0 && q.st < 4) b.push(`<button type="button" class="btn ${q.st === 3 && lastDay(q) > iso(today()) ? 'soft' : 'grad'}" data-act="next" data-ref="${q.ref}" ${L(NEXT_ACT[q.st])}>${ic('ok', 18)} ${NEXT_ACT[q.st]}</button>`);
  if (q.st === 0) b.push(`<button type="button" class="btn danger" data-act="reject" data-ref="${q.ref}" ${L('ปฏิเสธ')}>${ic('x', 18)} ปฏิเสธ</button>`);
  b.push(queueBtns(q));
  if (q.st >= 1 && q.st < 4) b.push(`<button type="button" class="btn danger" data-act="cancel" data-ref="${q.ref}" ${L('ยกเลิกคิว')}>${ic('x', 18)} ยกเลิกคิว</button>`);
  return `<div class="actions" style="margin:0;gap:8px">${b.join('')}</div>`;
}
// ใครกดอะไรล่าสุด
function lastAction(q) {
  const c = CHANGES.find(c => c.message.startsWith(q.ref + ':') || c.message === `เพิ่มคำขอ ${q.ref}`);
  if (c) return `${c.message.startsWith('เพิ่ม') ? 'บันทึกเข้าคิว' : c.message.slice(q.ref.length + 1).trim()} · โดย ${c.by_email || '-'} · ${histTime(c.at)}`;
  const l = q.log?.[q.log.length - 1];
  return l ? `${logText(l)} · ${l.t} (${l.by})` : '';
}
// เหตุผลปฏิเสธ/ยกเลิก (เลือกในกล่องยืนยัน) · เขียนให้ต่อท้าย "เนื่องจาก…" ได้
const REASONS = {
  reject: ['คิวเต็มหรือปิดรถในวันที่ขอ', 'ยื่นคำขอใกล้วันเดินทางเกินไป (ไม่ทันกำหนดล่วงหน้า)', 'ข้อมูลในคำขอไม่ครบหรือไม่ถูกต้อง', 'ติดต่อผู้เช่าไม่ได้', 'ผู้เช่าขอยกเลิกเอง', 'ผู้เช่าไม่ตอบกลับภายในกำหนด'],
  cancel: ['ผู้เช่าขอยกเลิก', 'ไม่ได้ยื่นหนังสือและมัดจำตามกำหนด', 'ไม่ได้ชำระค่าเช่าตามกำหนด', 'รถปิดซ่อมหรือจัดรถให้ไม่ได้'],
  skip: ['ติดต่อผู้เช่ารายก่อนหน้าไม่ได้', 'ผู้เช่ารายก่อนหน้าไม่ตอบกลับภายในกำหนด', 'ผู้เช่ารายก่อนหน้าแจ้งสละสิทธิ์หรือขอเปลี่ยนวันเดินทาง', 'ข้อมูลหรือเอกสารของผู้เช่ารายก่อนหน้าไม่ครบถ้วน'],
  fake: ['ไม่มีผู้ใช้หมายเลขโทรศัพท์ที่แจ้งไว้', 'เจ้าของหมายเลขโทรศัพท์แจ้งว่าไม่ได้ส่งคำขอ', 'ข้อมูลผู้ติดต่อไม่ตรงกับความเป็นจริง', 'ส่งคำขอเพื่อทดลองระบบ'],
};
const REASON_RE = /^เหตุผลที่(ปฏิเสธ|ยกเลิก): /;
// เหตุผลที่บันทึกไว้เป็นบันทึกภายในของคำขอ (เจ้าหน้าที่ทุกคนเห็น ใช้ในข้อความแจ้งผู้เช่า)
const reasonOf = q => { const n = notesOf(q.ref).find(e => REASON_RE.test(e.note)); return n ? n.note.replace(REASON_RE, '') : ''; };
// ข้อความแจ้งผู้เช่าตามสถานะ เจ้าหน้าที่ส่งเองทาง LINE/SMS (เว็บไม่ส่งให้) · ไม่ใส่ชื่อหรือเบอร์โทรในข้อความ
function noticeText(q) {
  const dl = submitDeadline(q.date), { deposit: dep, balance } = termsOf(q), last = lastDay(q), now = iso(today());
  const payWhen = q.date <= now ? 'โดยด่วน' : iso(addWorkdays(today(), RULES.payDays)) >= q.date ? 'ก่อนวันเดินทาง' : `ภายใน ${RULES.payDays} วันทำการ`;
  const why = q.st < 0 ? reasonOf(q) : '';
  // ปฏิเสธเพราะวันนั้นเต็ม/ปิดรถ: เสนอวันใกล้เคียงที่ยังว่าง
  const spot = q.st === 0 && q.date > now ? queueSpot(q) : null;
  const alts = (q.st === -1 && freeSpan(q.car, q.date, last, q.ref).left <= 0) || spot?.full ? nearbyFree(q.car, q.date, q.trip ? nights(q) : 0, q.ref) : [];
  const next = q.st === -1 ? `คำขอนี้ไม่ได้รับการยืนยัน${why ? ` เนื่องจาก${why}` : ''} ขออภัยในความไม่สะดวก${alts.length ? `\nวันที่ใกล้เคียงที่ยังว่าง: ${alts.map(d => thDate(d)).join(', ')} (ส่งคำขอใหม่ผ่านเว็บไซต์ได้)` : ''}`
    : q.st === -2 ? `คิวของคำขอนี้ถูกยกเลิกแล้ว${why ? ` เนื่องจาก${why}` : ''}`
    : q.st === 0 && q.date < now ? 'พ้นวันเดินทางตามคำขอแล้วโดยยังไม่ได้ยืนยันคิว กรุณาติดต่อเจ้าหน้าที่'
    : spot?.full ? `ขณะนี้รถเต็มในวันที่ขอ ${q.wait ? `คำขอของท่านอยู่ในคิวสำรอง ลำดับที่ ${spot.no} เมื่อมีรถว่าง เจ้าหน้าที่จะติดต่อท่านตามลำดับ` : `กรุณาแจ้งเจ้าหน้าที่ว่าท่านประสงค์จะรอคิวสำรอง (ลำดับที่ ${spot.no}) หรือเปลี่ยนวันเดินทาง`}${alts.length ? `\nวันที่ใกล้เคียงที่ยังว่าง: ${alts.map(d => thDate(d)).join(', ')}` : ''}`
    : q.wait && spot?.no === 1 ? `ขณะนี้มีรถว่างในวันที่ขอแล้ว กรุณาแจ้งยืนยันแก่เจ้าหน้าที่ภายใน ${thDate(offersOf(q.ref)[0]?.starts || offerBy())} หากพ้นกำหนด เจ้าหน้าที่จะเสนอคิวให้ผู้เช่าลำดับถัดไป`
    : q.st === 0 ? `ได้รับคำขอแล้ว อยู่ระหว่างตรวจสอบคิว ยังไม่ใช่การยืนยันคิว${ONLINE.pay && !q.dep ? ' ท่านชำระเงินมัดจำแบบทดลองได้ในหน้าติดตามสถานะ' : ''}`
    : (q.st === 1 || q.st === 2) && last < iso(today()) ? 'พ้นวันเดินทางตามคำขอแล้ว กรุณาแจ้งเจ้าหน้าที่ว่าได้เดินทางหรือไม่'
    : q.st === 1 && ONLINE.on && q.doc && (q.dep || !ONLINE.pay) ? 'ได้รับหนังสือขอเช่าของท่านแล้ว อยู่ระหว่างตรวจสอบ'
    : q.st === 1 && ONLINE.on && dl >= now ? `ยืนยันคิวแล้ว กรุณายื่นหนังสือขอเช่า${ONLINE.pay && !q.dep ? `และชำระเงินมัดจำ ${baht(dep)} (ทดลอง)` : ''} ในหน้าติดตามสถานะ ภายใน ${thDate(dl)}`
    : q.st === 1 ? (dl >= iso(today()) ? `ยืนยันคิวแล้ว กรุณายื่นหนังสือขอเช่าพร้อมเงินมัดจำ ${baht(dep)} ภายใน ${thDate(dl)}`
      : `ยืนยันคิวแล้ว แต่พ้นกำหนดยื่นหนังสือ (${thDate(dl)}) กรุณาติดต่อเจ้าหน้าที่โดยด่วน`)
    : q.st === 2 && q.bal ? 'ได้รับการชำระส่วนที่เหลือแล้ว อยู่ระหว่างตรวจสอบ'
    : q.st === 2 && q.appr && balance > 0 ? `การเช่าได้รับอนุมัติแล้ว กรุณาชำระค่าเช่าส่วนที่เหลือ ${baht(balance)} ภายใน ${thDate(apprDue(q))}`
    : q.st === 2 ? `ได้รับหนังสือและเงินมัดจำแล้ว เมื่อได้รับอนุมัติ ${balance > 0 ? `กรุณาชำระค่าเช่าส่วนที่เหลือ ${baht(balance)} ${payWhen}` : balance < 0 ? `เจ้าหน้าที่จะติดต่อเรื่องคืนเงินส่วนเกิน ${baht(-balance)}` : 'ไม่มียอดค้างชำระ'}`
    : q.st === 3 && q.date < now && last >= now ? 'อยู่ระหว่างการเดินทางตามคำขอ หากมีเหตุขัดข้องกรุณาแจ้งเจ้าหน้าที่'
    : q.st === 3 ? (last < iso(today()) ? 'สิ้นสุดวันเดินทางแล้ว ขอบคุณที่ใช้บริการ เจ้าหน้าที่จะปิดงานและส่งแบบประเมินให้ท่าน' : 'ได้รับค่าเช่าครบแล้ว กรุณาเตรียมเดินทางตามวันที่ข้างต้น')
    : 'การเดินทางเสร็จสิ้นแล้ว ขอบคุณที่ใช้บริการ';
  return [`เรื่องคำขอเช่ารถโดยสาร เลขอ้างอิง ${q.ref}`,
    `รถ: ${CARS[q.car].name}`, `เส้นทาง: ${routeName(q)}`,
    `วันเดินทาง: ${thDate(q.date)}${last !== q.date ? ` กลับ ${thDate(last)}` : ''}`,
    '', next, '',
    q.st === 4 && SB_ON ? `กรุณาประเมินความพึงพอใจ: ${rateLink(q.ref)}` : `ติดตามสถานะ: ${trackLink(q.ref)}`,
    `สอบถามข้อมูล โทร. ${SITE.phone}`,
    '(ต้นแบบโครงงานเพื่อการศึกษา)'].map(plain).join('\n');
}
let noticePhone = '';
function openNotice(ref) {
  const q = findRef(ref); if (!q) return;
  noticePhone = String(q.phone || '').replace(/[^0-9+]/g, '');
  $('#msgWho').innerHTML = `${q.name ? `ถึง <b>${esc(q.name)}</b>${q.phone ? ' · ' + telLink(q.phone) : ''}` : 'ไม่มีข้อมูลผู้ติดต่อ'}${q.pub ? '' : '<br><span class="badge warn">คำขอนี้บันทึกอยู่ในเครื่องนี้เท่านั้น ผู้เช่าอาจเปิดลิงก์ติดตามแล้วไม่พบข้อมูล</span>'}`;
  $('#msgText').value = noticeText(q);
  $('#msgSms').hidden = !noticePhone;
  $('#msgDlg').showModal();
  $('#msgCopy').focus();
}
$('#msgCopy').onclick = async () => {
  try { await navigator.clipboard.writeText($('#msgText').value); toast('คัดลอกข้อความแล้ว'); $('#msgDlg').close(); }
  catch { $('#msgText').select(); toast('ไม่สามารถคัดลอกโดยอัตโนมัติได้ กรุณากดค้างที่ข้อความแล้วเลือกคัดลอก', true); }
};
// ใส่ลิงก์ตอนกด ข้อความที่เจ้าหน้าที่แก้แล้วจึงไปด้วย
$('#msgLine').onclick = e => { e.currentTarget.href = 'https://line.me/R/msg/text/?' + encodeURIComponent($('#msgText').value); };
$('#msgSms').onclick = e => { e.currentTarget.href = `sms:${noticePhone}?&body=${encodeURIComponent($('#msgText').value)}`; };
$('#msgClose').onclick = () => $('#msgDlg').close();

// อายุคำขอ (วัน) นับจากวันที่ส่ง · ไม่ทราบเวลาส่ง = null
// ค้นด้วยเบอร์โทรที่พิมพ์แบบคนใช้จริง (081-234-5678 / 081 234 5678 / +66812345678)
const phoneHit = (q, text) => { const dg = String(text).replace(/[\s\-.()+]/g, '').replace(/^66(?=\d{8,9}$)/, '0'); return /^\d{4,}$/.test(dg) && String(q.phone || '').includes(dg); };
const ageDays = q => { const t = q.at ? new Date(q.at) : null; return t && !isNaN(t) ? Math.max(0, Math.round((today() - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5)) : null; };
function reqCard(q) {
  const C = CARS[q.car], last = lastDay(q), now = iso(today()), dl = submitDeadline(q.date), who = lastAction(q);
  const f = q.st === 0 ? freeSpan(q.car, q.date, last, q.ref) : null, again = q.st === 0 && !priceAdj(q) ? priceOf(q) : q.price, adj = priceAdj(q);
  const nn = notesOf(q.ref).length, fus = followsOf(q.ref), fu = fus[0];
  const age = q.st === 0 ? ageDays(q) : null, by = replyBy(q), late = replyLate(q);
  const urg = urgency(q);
  // แต่ละเรื่อง = [ระดับ, ข้อความ] · เรื่องแรกที่ร้ายแรงที่สุดเป็นป้ายสี ที่เหลือเป็นข้อความธรรมดา
  const facts = [
    urg.lv > 0 && [urg.lv === 2 ? 'bad' : 'warn', `${URG[urg.lv]}${urg.why[0] ? ' · ' + urg.why[0] : ''}`],
    f && (f.left > 0 ? ['', `รถว่าง ${f.left} จาก ${C.cap} ${esc(C.unit)}`] : [q.wait ? '' : 'bad', `${f.closed ? 'ปิดรถ' : 'คิวเต็ม'}วันที่ ${thShort(f.day)}`]),
    queueFact(q),
    (() => { const t = netFact(q); return t && !urg.why[0]?.includes(t[1]) && t; })(),
    samePhone(q).length > 1 && [samePhone(q).length > 2 ? 'warn' : '', `หมายเลขโทรศัพท์นี้มีคำขอรอยืนยัน ${samePhone(q).length} รายการ`],
    isFake(q) && ['', 'คำขอไม่จริง ไม่นับในสถิติ'],
    adj && ['', `ราคาปรับโดยเจ้าหน้าที่ (ตาราง ${priceOf(q) == null ? 'ไม่มีอัตรา' : baht(priceOf(q))})`],
    again !== q.price && ['bad', `ราคาไม่ตรงตาราง (${again == null ? 'ไม่มีอัตรา' : 'ตาราง ' + baht(again)})`],
    q.st >= 0 && q.st < 4 && last < now && ['bad', 'วันเดินทางผ่านแล้ว'],
    (q.st === 0 || q.st === 1) && [dl < now && q.date >= now && !/พ้นกำหนดยื่น/.test(urg.why[0] || '') ? 'bad' : '', `ยื่นหนังสือภายใน ${thShort(dl)} (${whenText(dl)})`],   // แดงเฉพาะเมื่อยังไม่เดินทาง และป้ายยังไม่ได้บอกเรื่องนี้
    fu && [fu.starts < now ? 'bad' : fu.starts === now ? 'warn' : '', `ติดตาม ${thShort(fu.starts)} (${whenText(fu.starts)})${fus.length > 1 ? ` +${fus.length - 1}` : ''}`],
    payBy(q) && received(q) < q.price && !payLate(q) && ['', `ชำระครบภายใน ${thShort(payBy(q))}`],
    nn && ['', `บันทึก ${nn}`],
    age != null && [late ? 'bad' : '', `ส่งคำขอ${age === 0 ? 'วันนี้' : `แล้ว ${age} วัน`}${late ? ` · พ้นกำหนดตอบ ${thShort(iso(by))}` : by ? ` · ควรตอบภายใน ${thShort(iso(by))}` : ''}`],
  ].filter(Boolean);
  const top = facts.find(x => x[0] === 'bad') || facts.find(x => x[0] === 'warn');
  const tags = (top ? `<span class="badge ${top[0]}">${ic('alert', 14)} ${top[1]}</span>` : '') + facts.filter(x => x !== top).map(([c, t]) => `<span class="fact ${c}">${t}</span>`).join('');
  const steps = q.st >= 0 ? `<ol class="req-steps" aria-label="ความคืบหน้า">${['ส่งคำขอ', 'ยืนยันคิว', 'หนังสือและมัดจำ', 'ชำระครบ', 'เสร็จสิ้น']
    .map((t, i) => `<li class="${i <= q.st ? 'done' : i === q.st + 1 ? 'next' : ''}">${i <= q.st ? ic('check', 14) + ' ' : ''}${t}</li>`).join('')}</ol>` : '';
  return `<article class="card req s${q.st < 0 ? 'off' : q.st}${urg.lv === 2 ? ' hot' : ''}${reqDone?.ref === q.ref ? ' flash' : ''}" data-card="${q.ref}">
    <div class="req-head">${badge(q.st)}
      <span class="req-id"><b class="ref">${q.ref}</b></span>
      ${unsent(q)}
      <b class="req-price">${baht(q.price)}</b></div>
    <div class="req-body">
      <p>${q.name ? `<b>${esc(q.name)}</b>${q.org ? '<br>' + esc(q.org) : ''}${q.phone ? `<br>${ic('phone', 16)} ${telLink(q.phone)}` : ''}` : noContact()}</p>
      <p><span class="carname" style="--c:${C.color}">${esc(C.name)}</span><br><b>${esc(routeName(q))}</b><br><span class="small muted">${fareText(q).replace(/อัตราช่วง\s[\d,–]+\sกม\./, '<span style="white-space:nowrap">$&</span>')}</span></p>
      <p>${ic('calendar', 16)} <b>${thDate(q.date)}</b>${last !== q.date ? `<br>กลับ ${thDate(last)}` : ''}
        <br><span class="small muted">${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${q.people ? ` · ${q.people} คน` : ''} · ${whenText(q.date)}</span></p>
    </div>
    ${tags ? `<p class="req-tags">${tags}</p>` : ''}
    ${q.msg ? `<p class="req-msg"><b>ข้อความจากผู้เช่า:</b> ${esc(q.msg)}</p>` : ''}
    ${steps}
    ${who ? `<p class="small muted" style="margin:0 0 10px">${ic('clock', 14)} ล่าสุด: ${esc(who)}</p>` : ''}
    <div class="req-foot">${actions(q)}
      <div class="actions" style="margin:0;gap:8px">
        <button type="button" class="btn small line" data-open="${q.ref}" aria-label="ดูรายละเอียด ${q.ref}">${ic('file', 16)} ดูรายละเอียด</button>
        <button type="button" class="btn small line" data-msg="${q.ref}" aria-label="ข้อความแจ้งผู้เช่า ${q.ref}">${ic('send', 16)} ข้อความแจ้งผู้เช่า</button>
        <button type="button" class="btn small line" data-note="${q.ref}" aria-label="บันทึก/นัดติดตาม${nn + fus.length ? ` (${nn + fus.length})` : ''} ${q.ref}">${ic('edit', 16)} บันทึก/นัดติดตาม${nn + fus.length ? ` (${nn + fus.length})` : ''}</button>
        ${q.st === 4 && SB_ON ? `<button type="button" class="btn small line" data-copy="${esc(rateLink(q.ref))}" aria-label="ลิงก์แบบประเมิน ${q.ref}">${ic('copy', 16)} ลิงก์แบบประเมิน</button>` : ''}
      </div>
      <details class="req-more" data-more="${q.ref}" ${moreOpen.has(q.ref) ? 'open' : ''}><summary aria-label="เพิ่มเติม ${q.ref}">เพิ่มเติม</summary><div class="actions" style="margin:8px 0 0;gap:8px">
        ${q.st >= 0 && q.st <= 3 && !(unitLive(q) && !['pre', 'car', 'quote', 'fix'].includes(q.step)) ? `<button type="button" class="btn small line" data-price="${q.ref}" aria-label="ปรับราคา ${q.ref}">${ic('tag', 16)} ปรับราคา</button>` : ''}${deskBtns(q)}
        ${q.st >= 1 && q.st <= 3 ? `<button type="button" class="btn small line" data-handover="${q.ref}" aria-label="ใบตรวจรับ-ส่งมอบ ${q.ref}">${ic('print', 16)} ใบตรวจรับ-ส่งมอบ</button>` : ''}
        <button type="button" class="btn small line" data-copy="${esc(trackLink(q.ref))}" aria-label="ลิงก์ติดตาม ${q.ref}">${ic('copy', 16)} ลิงก์ติดตาม</button>
        ${(SB_ON && canWrite()) || !q.pub ? `<button type="button" class="btn small line danger" data-del="${q.ref}" aria-label="ลบข้อมูลการจอง ${q.ref}">${ic('trash', 16)} ลบข้อมูลการจอง</button>` : ''}
      </div></details></div>
  </article>`;
}
function requests() {
  const all = load().filter(q => q.st != null), text = $('#q').value.trim().toLowerCase();
  $('#reqTabs').innerHTML = REQ_TABS.filter(([k, , f]) => k !== 'fake' || reqTab === k || all.some(f)).map(([k, label, f]) => `<button type="button" class="tabbtn" data-req="${k}" aria-pressed="${!text && reqTab === k}">${label}${all.filter(f).length ? ` <b>${all.filter(f).length}</b>` : ''}</button>`).join('');
  const U = new Map(all.map(q => [q.ref, urgency(q)]));
  if ([...$('#reqCar').options].slice(1).map(o => o.textContent).join('|') !== CARS.map(c => c.name).join('|'))   // เขียนใหม่เฉพาะเมื่อรายการเปลี่ยน: ข้อมูลเข้ามาระหว่างเปิดรายการแล้วแป้นพิมพ์ยังใช้ได้
    $('#reqCar').innerHTML = '<option value="">ทุกกลุ่ม</option>' + CARS.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('');
  if (reqCar !== '' && !CARS[+reqCar]) reqCar = '';
  $('#reqSort').value = reqSort; $('#reqUrg').value = reqUrg; $('#reqCar').value = reqCar; $('#reqWin').value = reqWin; $('#reqTrip').value = reqTrip;
  const nowS = iso(today()), isRound = q => !!q.trip && q.trip !== '0';
  const extraOK = q => (reqCar === '' || String(q.car) === reqCar) && (reqTrip === '' || isRound(q) === (reqTrip === '1')) && (reqUrg === '' || U.get(q.ref).lv >= +reqUrg)
    && (reqWin === '' || (reqWin === 'w7' ? q.date >= nowS && q.date <= iso(addDays(today(), 7)) : reqWin === 'w30' ? q.date >= nowS && q.date <= iso(addDays(today(), 30)) : lastDay(q) < nowS));
  const base0 = text ? all.filter(q => [q.ref, q.name, q.org, q.phone, oriName(q), destName(q), ...[...notesOf(q.ref), ...followsOf(q.ref)].map(e => e.note)].join(' ').toLowerCase().includes(text) || phoneHit(q, text))
    : all.filter(REQ_TABS.find(t => t[0] === reqTab)[2]);
  const base = reqExtra() ? base0.filter(extraOK) : base0;
  const lineN = LINES.map((_, i) => base.filter(q => reqLineOf(q) === String(i)).length);
  $('#reqLines').innerHTML = `<span class="qlabel">สายปลายทาง</span>` + [['', 'ทุกสาย', base.length], ...LINES.map((_, i) => [String(i), LINE_SHORT[i], lineN[i]])]
    .map(([k, label, n]) => `<button type="button" class="tabbtn" data-line="${k}" aria-pressed="${k === reqLine}" aria-label="${k === '' ? 'ทุกสาย' : LINES[+k]} ${n} รายการ">${label} <b>${n}</b></button>`).join('');
  if (reqExtra() || reqLine !== '') $('#reqMore').open = true;   // มีตัวกรองทำงานอยู่ ต้องเห็น
  const lined = reqLine === '' ? base : base.filter(q => reqLineOf(q) === reqLine);
  const Q = QUICK(iso(today())), qf = Q.find(x => x[0] === reqQuick);
  const chips = Q.map(([k, label, f]) => { const n = lined.filter(f).length;
    return n || k === reqQuick ? `<button type="button" class="tabbtn" data-quick="${k}" aria-pressed="${k === reqQuick}">${label}${n ? ` <b>${n}</b>` : ''}</button>` : ''; }).join('');
  $('#reqQuick').hidden = !chips; $('#reqQuick').innerHTML = chips ? `<span class="qlabel">กรองด่วน</span>${chips}` : '';
  const dateAsc = (x, y) => x.date.localeCompare(y.date), dateDesc = (x, y) => y.date.localeCompare(x.date);
  const upcomingFirst = (x, y) => (y.date >= nowS) - (x.date >= nowS) || (x.date >= nowS ? dateAsc(x, y) : dateDesc(x, y));
  const cmp = reqSort === 'new' ? (x, y) => (y.at || '').localeCompare(x.at || '') || dateAsc(x, y)
    : reqSort === 'date' ? upcomingFirst
    : qf?.[0] === 'fu' ? (x, y) => followsOf(x.ref)[0].starts.localeCompare(followsOf(y.ref)[0].starts)
    : (x, y) => U.get(y.ref).s - U.get(x.ref).s || (reqTab === '4' || reqTab === 'off' ? dateDesc(x, y) : dateAsc(x, y));
  const rows = (qf ? lined.filter(qf[2]) : lined).sort(cmp);
  const moved = reqDone && !rows.some(q => q.ref === reqDone.ref);
  $('#reqNote').innerHTML = (reqDone ? note('ok', 'ok', `<b>${reqDone.ref}: ${statusName(reqDone.st)}</b> · ${esc(reqDone.text)} <button type="button" class="btn small soft" data-msg="${reqDone.ref}">${ic('send', 16)} ข้อความแจ้งผู้เช่า</button>${moved ? ` <button type="button" class="btn small line" data-req="${reqTabOf(reqDone)}">ดูในแท็บ "${tabName(reqTabOf(reqDone))}"</button>` : ''}`) : '')
    + (text ? `<p class="small muted">พบ ${rows.length} รายการ (ค้นหาจากทุกสถานะ)</p>` : '')
    + (reqExtra() ? `<p class="small muted">ตัวกรองเพิ่มเติม: ${[reqUrg !== '' && 'ความเร่งด่วน ' + (reqUrg === '2' ? 'ด่วนมาก' : 'ด่วนขึ้นไป'), reqCar !== '' && CARS[+reqCar].name, reqWin !== '' && $('#reqWin').selectedOptions[0].textContent, reqTrip !== '' && (reqTrip === '1' ? 'ไป-กลับ' : 'เที่ยวเดียว')].filter(Boolean).join(' · ')} · ${rows.length} รายการ <button type="button" class="btn small line" data-reqreset>ล้างตัวกรองเพิ่มเติม</button></p>` : '')
    + (reqLine !== '' ? `<p class="small muted">แสดงเฉพาะปลายทาง${LINES[+reqLine]} · ${rows.length} รายการ <button type="button" class="btn small line" data-line="">ล้างตัวกรองสาย</button></p>` : '')
    + (qf ? `<p class="small muted">กรองด่วน “${qf[1]}” · ${rows.length} รายการ <button type="button" class="btn small line" data-quick="">ล้างตัวกรอง</button></p>` : '');
  const at = document.activeElement?.closest?.('#table [data-card]'), btns = c => [...c.querySelectorAll('button, a, summary')], k = at ? btns(at).indexOf(document.activeElement) : -1;
  $('#table').innerHTML = rows.length ? rows.map(reqCard).join('')
    : `<div class="card" style="text-align:center"><p style="margin:0">${ic('ok', 32)}</p><p class="muted">${qf || reqLine !== '' || reqExtra() ? 'ไม่มีคำขอที่ตรงกับตัวกรองนี้' : text ? 'ไม่พบคำขอที่ค้นหา' : reqTab === '0' ? 'ไม่มีคำขอรอยืนยัน' : 'ไม่มีคำขอในหมวดนี้'}</p></div>`;
  if (k >= 0) { const c = $(`#table [data-card="${at.dataset.card}"]`); if (c) btns(c)[k]?.focus({ preventScroll: true }); }
}
$('#q').oninput = () => { reqDone = null; requests(); };
$('#t-requests').addEventListener('change', e => {
  const id = e.target.id;
  if (!/^req(Sort|Urg|Car|Win|Trip)$/.test(id)) return;
  if (id === 'reqSort') { reqSort = e.target.value; try { localStorage.setItem('charterReqSort', reqSort); } catch {} }
  else if (id === 'reqUrg') reqUrg = e.target.value; else if (id === 'reqCar') reqCar = e.target.value;
  else if (id === 'reqWin') reqWin = e.target.value; else if (id === 'reqTrip') reqTrip = e.target.value;
  reqDone = null; requests();
});
$('#t-requests').addEventListener('click', e => { if (e.target.closest('[data-reqreset]')) { resetReqExtra(); reqDone = null; requests(); $('#reqUrg').focus(); } });
// กล่อง "เพิ่มเติม" บนการ์ดที่เปิดค้าง: วาดใหม่ (ข้อมูลเข้าใหม่) แล้วยังเปิดอยู่
const moreOpen = new Set();
$('#table').addEventListener('toggle', e => { const r = e.target.dataset?.more; if (r) moreOpen[e.target.open ? 'add' : 'delete'](r); }, true);
$('#t-requests').addEventListener('click', e => {
  const ln = e.target.closest('#reqLines [data-line]'), tab = e.target.closest('[data-req]'), open = e.target.closest('[data-open]'), quick = e.target.closest('[data-quick]'), del = e.target.closest('[data-del]');
  if (del) openDel(del.dataset.del);
  else if (ln || e.target.closest('[data-line]')) { reqLine = (ln || e.target.closest('[data-line]')).dataset.line; reqDone = null; requests(); $(`#reqLines [data-line="${reqLine}"]`)?.focus(); }
  else if (quick) { const was = reqQuick; reqQuick = quick.dataset.quick === reqQuick ? '' : quick.dataset.quick; reqDone = null; requests();
    const k = $('#reqMore').open && $(`#reqQuick [data-quick="${reqQuick || was}"]`); (k || $('#reqMore > summary')).focus(); }
  else if (tab) { reqTab = tab.dataset.req; if (tab.closest('#reqNote')) { reqQuick = ''; reqLine = ''; resetReqExtra(); } reqDone = null; $('#q').value = ''; requests(); }
  else if (open) openRef(open.dataset.open);
});

// ---------- ลบข้อมูลการจอง (เจ้าหน้าที่) ----------
//   คำขอที่อยู่ในฐานข้อมูลกลาง: ต้องใส่รหัสผ่านของผู้ที่เข้าสู่ระบบอยู่ ฐานข้อมูลตรวจเองและเขียนประวัติ (booking_delete)
//   คำขอที่อยู่แค่ในเครื่องนี้ (ข้อมูลตัวอย่าง / ยังไม่ได้ส่งเข้าคิวกลาง): ลบในเครื่องนี้ ไม่มีรหัสผ่าน
let delRef = '', delBusy = false;
function openDel(ref) {
  const q = findRef(ref); if (!q) return;
  delRef = ref; const central = !!(SB_ON && q.pub && canWrite());
  $('#delForm').reset(); pwReset($('#delDlg')); $('#delRes').innerHTML = '';
  $('#delPwBox').hidden = !central;
  $('#delInfo').innerHTML = `<b>${esc(ref)}</b> · ${esc(CARS[q.car].name)} · ${esc(routeName(q))} · ${thDate(q.date)} · ${esc(statusName(q.st))}${central ? '' : '<br><span class="small muted">รายการนี้อยู่ในเครื่องนี้เท่านั้น ยังไม่ได้บันทึกในฐานข้อมูลกลาง</span>'}`;
  $('#delOk').disabled = false;
  $('#delDlg').showModal(); icons($('#delDlg'));
  (central ? $('#delPw') : $('#delNo')).focus();
}
$('#delNo').onclick = () => $('#delDlg').close();
$('#delForm').onsubmit = async e => {
  e.preventDefault(); if (delBusy) return;
  const q = findRef(delRef); if (!q) return $('#delDlg').close();
  const central = !!(SB_ON && q.pub && canWrite()), pw = $('#delPw').value, res = $('#delRes');
  if (central && !pw) { res.innerHTML = note('bad', 'alert', 'กรุณากรอกรหัสผ่านของท่าน'); return; }
  delBusy = true; $('#delOk').disabled = true;
  try {
    if (central) {
      const r = await sbDeleteBooking(delRef, pw);
      if (r === 'BAD_PASSWORD') { res.innerHTML = note('bad', 'alert', 'รหัสผ่านไม่ถูกต้อง ข้อมูลยังไม่ถูกลบ (ระบบบันทึกประวัติการกรอกรหัสผ่านไม่ถูกต้องไว้)'); $('#delPw').select(); icons($('#delDlg')); return; }
      if (r !== 'OK' && r !== 'NOT_FOUND') throw new Error('ลบไม่สำเร็จ');
    }
    save(load().filter(x => x.ref !== delRef));
    if (!central) for (const ev of EVENTS.filter(x => evRef(x)?.ref === delRef)) { try { await deleteEvent(ev); } catch {} }
    $('#delDlg').close(); toast(`ลบข้อมูลการจอง ${delRef} แล้ว`);
    reqDone = null; render(); icons();
    if (central) { await Promise.all([loadEvents(), loadChanges()]); render(); icons(); }
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ลบไม่สำเร็จ: ' + esc(err.message)); icons($('#delDlg')); }
  finally { delBusy = false; $('#delOk').disabled = false; $('#delPw').value = ''; }
};

// ---------- ปรับราคาคำขอ (เจ้าหน้าที่) ----------
//   ราคาใหม่เก็บที่ price ของคำขอ + ประวัติ (log) รายการ adj [เดิม, ใหม่] → ใบประเมิน เงินมัดจำ และหน้าติดตามของผู้เช่าใช้ราคาใหม่ · เหตุผลเก็บเป็นบันทึกภายใน
let priceRef = '', priceBusy = false;
function pricePreview() {
  const q = findRef(priceRef), n = Math.round(+$('#priceNew').value);
  if (!q || !(n >= 1)) { $('#pricePrev').textContent = ''; return; }
  const d = n - q.price, dep = Math.round(n * RULES.depositPct / 100), paid = paidDeposit(q);
  $('#pricePrev').innerHTML = `${d === 0 ? 'เท่ากับราคาปัจจุบัน' : `${d > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${baht(Math.abs(d))} (${Math.round(Math.abs(d) / q.price * 100)}%)`} · ${paid == null ? `มัดจำ ${RULES.depositPct}% = ${baht(dep)}` : q.st === 2 ? `รับมัดจำแล้ว ${baht(paid)} · ${n >= paid ? `คงเหลือ ${baht(n - paid)}` : `ต้องคืนเงินแก่ผู้เช่า ${baht(paid - n)}`}`
    : `ผู้เช่าชำระครบ ${baht(q.price)} แล้ว ส่วนต่างต้อง${d > 0 ? 'เรียกเก็บเพิ่ม' : 'คืน'}นอกระบบ`}`;
}
function openPrice(ref) {
  const q = findRef(ref); if (!q) return;
  priceRef = ref;
  const tbl = priceOf(q);
  $('#priceInfo').innerHTML = `<b>${esc(q.ref)}</b> · ${esc(CARS[q.car].name)} · ${esc(routeName(q))}<br>ราคาตามตารางอัตรา: <b>${tbl == null ? 'ไม่มีอัตรา' : baht(tbl)}</b> · ราคาปัจจุบัน: <b>${baht(q.price)}</b>${priceAdj(q) ? ' (เจ้าหน้าที่ปรับไว้แล้ว)' : ''}`;
  $('#priceNew').value = q.price; $('#priceWhy').value = ''; $('#priceRes').innerHTML = '';
  $('#priceTbl').hidden = tbl == null || tbl === q.price;
  pricePreview();
  $('#priceDlg').showModal(); $('#priceNew').focus(); $('#priceNew').select();
}
$('#priceNew').oninput = pricePreview;
$('#priceQuick').onclick = e => {
  const b = e.target.closest('[data-pq]'), q = findRef(priceRef); if (!b || !q) return;
  const k = b.dataset.pq;
  $('#priceNew').value = k === 'tbl' ? priceOf(q) ?? q.price : Math.round(q.price * (1 + +k / 100));
  pricePreview();
};
async function applyPrice(ref, price, why) {
  if (canWrite()) showSync(await syncAll());
  const list = load(), q = list.find(x => x.ref === ref);
  if (!q) throw new Error('ไม่พบคำขอนี้ในระบบ');
  if (q.st < 0 || q.st > 3) throw new Error('ปรับราคาได้เฉพาะคำขอที่ยังดำเนินการอยู่');
  const old = q.price;
  if (old === price) throw new Error('ราคาเท่ากับราคาเดิม');
  const msg = plain(`${ref}: ปรับราคา ${baht(old)} → ${baht(price)} — ${why}`).slice(0, 200);   // ข้อความที่เก็บใช้ช่องว่างธรรมดา ค้นหาได้
  const next = { price, log: [...(q.log || []), { t: nowText(), st: q.st, by: STAFF, at: new Date().toISOString(), adj: [old, price] }] };
  const keep = async () => {   // บันทึกในเครื่อง + เหตุผลเป็นบันทึกภายใน
    const l = load(), x = l.find(r => r.ref === ref); if (x) { Object.assign(x, next); save(l); }
    try { const d = iso(today()); await saveEvent({ kind: 'other', title: `${NOTE_MARK} ${ref}`, starts: d, ends: d, car: q.car, note: cleanText(plain(`ปรับราคา ${baht(old)} → ${baht(price)}: ${why}`), 400) }); } catch {}
  };
  // อยู่ในฐานข้อมูลแล้ว: ต้องบันทึกขึ้นฐานข้อมูลสำเร็จก่อนจึงเปลี่ยนในเครื่อง (ไม่งั้นการดึงข้อมูลครั้งถัดไปทับราคาใหม่หาย)
  if (q.pub && canWrite()) {
    if (lastSync.source === 'sberr') throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลได้ ราคายังไม่เปลี่ยนแปลง กรุณาลองอีกครั้ง');
    if (SB_ON) await sbSetPrice(q, price, next.log, msg); else await publishRecord({ ...q, ...next }, msg);
    await keep();
    return `บันทึกลง${CLOUD}แล้ว`;
  }
  await keep();
  if (isSample(q)) return 'ข้อมูลตัวอย่าง บันทึกในเครื่องนี้เท่านั้น';
  if (!canWrite()) return `บันทึกในเครื่องนี้แล้ว (${SB_ON ? 'ยังไม่ได้เข้าสู่ระบบ' : 'ยังไม่ได้เชื่อมต่อ GitHub'})`;
  try { await publishRecord({ ...q, ...next }, msg); setFlags(ref, { pub: true, retry: false }); return `บันทึกลง${CLOUD}แล้ว`; }
  catch (e) { setFlags(ref, { retry: true }); return `บันทึกในเครื่องนี้แล้ว แต่บันทึกลง${CLOUD}ไม่สำเร็จ (${e.message}) ระบบจะส่งซ้ำโดยอัตโนมัติ`; }
}
$('#priceForm').onsubmit = async e => {
  e.preventDefault();
  if (priceBusy || !priceRef) return;
  const res = $('#priceRes'), n = +$('#priceNew').value, why = cleanText($('#priceWhy').value, 150) || '', q = findRef(priceRef);
  if (!q) return res.innerHTML = note('bad', 'alert', 'ไม่พบคำขอนี้ในระบบ');
  if (!Number.isInteger(n) || n < 1 || n > 99999999) return res.innerHTML = note('bad', 'alert', 'ราคาต้องเป็นจำนวนเต็มบาท ตั้งแต่ 1 ถึง 99,999,999');
  if (n === q.price) return res.innerHTML = note('bad', 'alert', 'ราคาเท่ากับราคาปัจจุบัน จึงไม่ต้องแก้ไข');
  if (why.length < 3) return res.innerHTML = note('bad', 'alert', 'กรุณาระบุเหตุผลที่ปรับราคา (บันทึกภายใน ผู้เช่าไม่เห็น)');
  priceBusy = true; const end = busy(e.submitter);
  try {
    const text = await applyPrice(priceRef, n, why);
    const ref = priceRef;
    $('#priceDlg').close(); render(); if (normRef($('#vf').ref.value) === ref) verify(ref);
    icons(); toast(`ปรับราคาเป็น ${baht(n)} แล้ว · ${text}`, savedKind(text));
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ปรับราคาไม่สำเร็จ: ' + esc(err.message)); }
  finally { priceBusy = false; end(); }
};
$('#priceClose').onclick = () => $('#priceDlg').close();
$('#priceDlg').addEventListener('close', () => { priceRef = ''; });

// ---------- ใบตรวจรับ-ส่งมอบรถ (พิมพ์ A4 ให้เจ้าหน้าที่ทำเครื่องหมายและเขียนด้วยมือ แล้วลงนามผู้ส่งมอบ-ผู้รับมอบ) ----------
const HANDOVER_ITEMS = ['ที่นั่งและเบาะ (จำนวนและสภาพ)', 'ระบบปรับอากาศ', 'ไฟส่องสว่างและปลั๊กไฟ', 'ห้องน้ำและอ่างล้างมือ', 'ประตู หน้าต่าง และม่าน',
  'เครื่องเสียง / ไมโครโฟน (กรณีเช่า)', 'อุปกรณ์ดับเพลิงและกล่องยาปฐมพยาบาล', 'ความสะอาดภายในตู้', 'ป้ายและหมายเลขตู้'];
function handoverHTML(q) {
  const C = CARS[q.car], last = lastDay(q), box = '<span class="cb">☐</span>';
  const row = t => `<tr><td>${t}</td><td>${box} ปกติ ${box} ผิดปกติ</td><td>${box} ปกติ ${box} ผิดปกติ</td><td></td></tr>`;
  return `<article class="quote handover">
    <div class="quote-head"><div>
      <div class="logo" style="font-size:1rem">${MARK(28, 'ตรา' + SITE.school)}${esc(SITE.brand)}</div>
      <h2 style="margin-top:8px">ใบตรวจรับ-ส่งมอบรถโดยสาร</h2>
      <p class="muted small">เอกสารตัวอย่างเพื่อการศึกษา · ใช้ภายในของเจ้าหน้าที่</p></div></div>
    <dl class="meta">
      <dt>เลขอ้างอิง</dt><dd><b class="ref">${q.ref}</b></dd>
      <dt>ผู้เช่า</dt><dd>${q.name ? `${esc(q.name)}${q.org ? ' · ' + esc(q.org) : ''}${q.phone ? ' · ' + esc(q.phone) : ''}` : '................................................'}</dd>
      <dt>รถ</dt><dd>${esc([C.group, C.name].filter(Boolean).join(' '))} · หมายเลขตู้ ..............................</dd>
      <dt>เส้นทาง</dt><dd>สถานี${esc(routeName(q))}</dd>
      <dt>วันเดินทาง</dt><dd>${last !== q.date ? `${thDate(q.date)} – ${thDate(last)}` : thDate(q.date)}${q.people ? ` · ${q.people} คน` : ''}</dd>
    </dl>
    <table class="lines chk" aria-label="รายการตรวจรถ">
      <thead><tr><th scope="col">รายการตรวจ</th><th scope="col">ก่อนออกเดินทาง</th><th scope="col">หลังส่งคืน</th><th scope="col">หมายเหตุ / ความเสียหาย</th></tr></thead>
      <tbody>${HANDOVER_ITEMS.map(row).join('')}${row('อื่น ๆ ..........................................')}${row('อื่น ๆ ..........................................')}</tbody>
    </table>
    <div class="hobox"><b>บันทึกเพิ่มเติม</b></div>
    <div class="sign">
      <div>ผู้ส่งมอบ (เจ้าหน้าที่)<br><span class="small">วันที่ ........./........./.........</span></div>
      <div>ผู้รับมอบ (ผู้เช่า)<br><span class="small">วันที่ ........./........./.........</span></div>
      <div>ผู้รับคืน (เจ้าหน้าที่)<br><span class="small">วันที่ ........./........./.........</span></div>
    </div>
  </article>`;
}
function printHandover(ref) {
  const q = findRef(ref); if (!q) return;
  const d = document.createElement('div'); d.innerHTML = handoverHTML(q);
  printEl(d.firstElementChild, 'ใบตรวจรับ-ส่งมอบรถ', q.ref);
}

// ---------- กล่องบันทึกภายในและนัดติดตาม ----------
let noteRef = '', noteBusy = false;
const noteGone = new Map();   // ลบในกล่องนี้แล้วแต่ยังเลิกทำได้ · ลบจริงเมื่อปิดกล่อง
const goneRow = (e, what) => `<li class="gone"><div class="muted">ลบ${what}แล้ว</div><button type="button" class="btn small line" data-noteundo="${esc(e.id)}">เลิกทำ</button></li>`;
const noteWhen = e => e.at ? histTime(e.at) : thDate(e.starts);
function noteView() {
  const q = findRef(noteRef); if (!q) return;
  const now = iso(today()), fus = followsOf(noteRef), notes = notesOf(noteRef);
  $('#noteTitle').textContent = `บันทึกภายใน ${noteRef}`;
  $('#noteWho').innerHTML = `${q.name ? `${esc(q.name)}${q.org ? ' · ' + esc(q.org) : ''} · ` : ''}${esc(CARS[q.car].name)} · ${rangeText(q.date, lastDay(q))} · ${badge(q.st)}`;
  $('#noteHint').textContent = SB_ON ? 'เห็นเฉพาะเจ้าหน้าที่ ผู้เช่าไม่เห็น' : 'เก็บในเครื่องนี้เท่านั้น (โหมด GitHub ไม่เผยแพร่)';
  $('#noteList').innerHTML = (fus.length ? `<h3>นัดติดตาม</h3><ul class="notelist">${fus.map(e => noteGone.has(e.id) ? goneRow(e, 'นัดติดตาม') : `<li class="${e.starts < now ? 'late' : e.starts === now ? 'due' : ''}">
        <div><b>${thDate(e.starts)}</b> <span class="small muted">(${whenText(e.starts)})</span>${e.note ? `<br>${esc(e.note)}` : ''}</div>
        <div class="actions tight"><button type="button" class="btn small soft" data-fudone="${esc(e.id)}">${ic('ok', 16)} เสร็จสิ้น</button>
          <button type="button" class="iconbtn" data-notedel="${esc(e.id)}" title="ลบนัดติดตาม" aria-label="ลบนัดติดตามวันที่ ${thDate(e.starts)}">${ic('trash', 16)}</button></div></li>`).join('')}</ul>` : '')
    + (notes.length ? `<h3>บันทึก</h3><ul class="notelist">${notes.map(e => noteGone.has(e.id) ? goneRow(e, 'บันทึก') : `<li>
        <div><span class="small muted">${esc(noteWhen(e))}${e.by ? ' · ' + esc(e.by) : ''}</span><br>${esc(e.note)}</div>
        <div class="actions tight"><button type="button" class="iconbtn" data-notedel="${esc(e.id)}" title="ลบบันทึก" aria-label="ลบบันทึกเมื่อ ${esc(noteWhen(e))}">${ic('trash', 16)}</button></div></li>`).join('')}</ul>` : '')
    || '<p class="muted">ยังไม่มีบันทึกหรือนัดติดตามของคำขอนี้</p>';
  $('#noteDate').min = now;
}
function openNotes(ref) {
  const q = findRef(ref); if (!q) return;
  noteRef = ref; noteBusy = false;
  $('#noteText').value = ''; $('#noteDate').value = ''; $('#noteRes').innerHTML = '';
  noteView(); icons($('#noteDlg'));
  $('#noteDlg').showModal();
  $('#noteText').focus();
}
$('#noteQuick').onclick = e => {
  const b = e.target.closest('[data-nq]'); if (!b) return;
  $('#noteDate').value = iso(addDays(today(), +b.dataset.nq));
};
$('#noteForm').onsubmit = async e => {
  e.preventDefault();
  if (noteBusy || !noteRef || !$('#noteDlg').open) return;
  const q = findRef(noteRef), res = $('#noteRes'), day = $('#noteDate').value, text = cleanText($('#noteText').value, 400) || '';
  if (!q) return res.innerHTML = note('bad', 'alert', 'ไม่พบคำขอนี้ในระบบ');
  if (day && (isNaN(toDate(day)) || day < iso(today()) || (toDate(day) - today()) / 864e5 > 366)) return res.innerHTML = note('bad', 'alert', 'วันนัดติดตามต้องเป็นวันนี้หรือวันถัดไป (ไม่เกิน 1 ปี)');
  if (!day && !text) return res.innerHTML = note('bad', 'alert', 'กรุณากรอกบันทึกหรือเลือกวันนัดติดตามอย่างน้อยหนึ่งรายการ');
  noteBusy = true; const end = busy(e.submitter);
  try {
    const d = day || iso(today());
    await saveEvent({ kind: 'other', title: `${day ? FOLLOW_MARK : NOTE_MARK} ${noteRef}`, starts: d, ends: d, car: q.car, note: text });
    $('#noteText').value = ''; $('#noteDate').value = ''; res.innerHTML = '';
    noteView(); render(); icons();
    toast(day ? `ตั้งนัดติดตามวันที่ ${thShort(day)} แล้ว` : 'บันทึกแล้ว');
  } catch (err) { res.innerHTML = note('bad', 'alert', 'บันทึกไม่สำเร็จ: ' + esc(err.message)); }
  finally { noteBusy = false; end(); }
};
$('#noteList').onclick = async e => {
  const un = e.target.closest('[data-noteundo]');
  if (un) { const id = un.dataset.noteundo; undoPend.delete(noteGone.get(id)); noteGone.delete(id); evTrash(id, false); noteView(); icons($('#noteDlg')); return $(`#noteList [data-notedel="${id}"]`)?.focus(); }
  const done = e.target.closest('[data-fudone]'), del = e.target.closest('[data-notedel]'), res = $('#noteRes');
  const id = (done || del)?.dataset.fudone || del?.dataset.notedel, ev = EVENTS.find(x => x.id === id);
  if (!ev || noteBusy) return;
  if (del) {
    noteGone.set(id, ev); evTrash(id, true); undoPend.set(ev, () => evErase(ev)); noteView(); icons($('#noteDlg'));
    return $(`#noteList [data-noteundo="${id}"]`)?.focus();
  }
  if (!$('#noteDlg').open || noteBusy) return;
  noteBusy = true;
  try {
    if (done) {   // ทำแล้ว: เก็บเป็นบันทึกไว้ดูย้อนหลัง แล้วเอานัดออก
      await saveEvent({ kind: 'other', title: `${NOTE_MARK} ${noteRef}`, starts: iso(today()), ends: iso(today()), car: ev.car, note: cleanText(plain(`ติดตามแล้ว (นัด ${thShort(ev.starts)}): ${ev.note || 'ไม่มีรายละเอียด'}`), 400) });
    }
    await deleteEvent(ev);
    res.innerHTML = ''; noteView(); render(); icons();
  } catch (err) { res.innerHTML = note('bad', 'alert', (done ? 'บันทึกไม่สำเร็จ: ' : 'ลบไม่สำเร็จ: ') + esc(err.message)); noteView(); }
  finally { noteBusy = false; }
};
$('#noteClose').onclick = () => { $('#noteDlg').close(); noteCommit(); };
$('#noteDlg').addEventListener('close', () => { noteRef = ''; noteCommit(); });
function noteCommit() {   // ปิดกล่องแล้ว: ลบรายการที่ไม่ได้กดเลิกทำ
  if (!noteGone.size) return;
  const l = [...noteGone.values()]; noteGone.clear(); l.forEach(ev => { evTuck(ev); undoPend.delete(ev); }); render(); icons(); l.forEach(evErase);
}

// ---------- ถามยืนยันก่อนเปลี่ยนสถานะ ----------
let actNow = null, actBusy = false;   // actNow = { ref, from, st, kind }
//   skip = ยืนยันก่อนคำขอที่ส่งมาก่อน · fake = คำขอไม่จริง: ต้องระบุเหตุผล และผู้เช่าไม่เห็นเหตุผลนี้
const reasonBlock = (kind, pre) => `<label for="actReason" style="margin-top:12px">${kind === 'skip' ? 'เหตุผลที่ยืนยันคำขอนี้ก่อน' : 'เหตุผล'} <span class="hint">${kind === 'skip' || kind === 'fake' ? 'ต้องระบุ · เห็นเฉพาะเจ้าหน้าที่' : 'บันทึกไว้ในประวัติ และระบุในข้อความแจ้งผู้เช่า'}</span></label>
  <select id="actReason"><option value="">${kind === 'skip' || kind === 'fake' ? 'กรุณาเลือกเหตุผล' : 'ไม่ระบุเหตุผล'}</option>${REASONS[kind].map((r, i) => `<option value="${i}"${i === pre ? ' selected' : ''}>${r}</option>`).join('')}<option value="x">อื่น ๆ (โปรดระบุ)</option></select>
  <input id="actReasonText" maxlength="80" placeholder="ระบุเหตุผล" aria-label="เหตุผลอื่น ๆ" hidden style="margin-top:8px">`;
// เหตุผลที่เลือกในกล่องยืนยัน ('' = ไม่ระบุ)
const pickedReason = kind => {
  const sel = $('#actReason'); if (!sel || !REASONS[kind]) return '';
  return sel.value === 'x' ? (cleanText($('#actReasonText').value, 80) || '') : sel.value === '' ? '' : REASONS[kind][+sel.value] || '';
};
$('#actBody').addEventListener('change', e => {
  if (e.target.id !== 'actReason') return;
  const t = $('#actReasonText'); t.hidden = e.target.value !== 'x'; if (!t.hidden) t.focus();
});
// ปุ่มยืนยันกดได้เมื่อทำเครื่องหมายครบและระบุเหตุผลที่บังคับแล้ว (ฐานข้อมูลตรวจการโทรศัพท์และลำดับซ้ำ)
const actReady = () => { if (!actNow || actBusy) return; $('#actOk').disabled = actNow.blocked || ['#actPrice', '#actEnded', '#actCall'].some(id => $(id) && !$(id).checked) || (!!actNow.need && pickedReason(actNow.need).length < 3); };
['change', 'input'].forEach(ev => $('#actBody').addEventListener(ev, actReady));
const actTitle = (q, kind) => kind === 'fake' ? `ปิด ${q.ref} เป็นคำขอไม่จริงหรือไม่?` : kind === 'reject' ? `ปฏิเสธคำขอ ${q.ref} หรือไม่?` : kind === 'cancel' ? `ยกเลิกคิว ${q.ref} หรือไม่?`
  : [`ยืนยันคิว ${q.ref} หรือไม่?`, `รับหนังสือและมัดจำของ ${q.ref} แล้วหรือไม่?`, `${q.ref} ชำระค่าเช่าครบแล้วหรือไม่?`, `${q.ref} เดินทางเสร็จสิ้นแล้วหรือไม่?`][q.st];
function act(ref, kind) {
  const q = findRef(ref);
  if (!q) return;
  if (kind === 'push') return publish(q, `เพิ่มคำขอ ${ref}`).then(() => { render(); if (normRef($('#vf').ref.value) === ref) verify(ref); icons(); });
  if (actBusy) return;
  const st = kind === 'next' ? q.st + 1 : kind === 'cancel' ? -2 : -1, C = CARS[q.car];
  const f = st === 1 ? freeSpan(q.car, q.date, lastDay(q), q.ref) : null, again = st === 1 && !priceAdj(q) ? priceOf(q) : q.price;
  const blocked = f && f.left <= 0, early = st === 4 && lastDay(q) > iso(today()), now = iso(today()), dl = submitDeadline(q.date);
  const late = st !== 1 ? '' : q.date <= now ? '<b>ถึงหรือพ้นวันเดินทางแล้ว</b> ควรปฏิเสธเพื่อปิดคำขอ' : dl < now ? `<b>พ้นกำหนดยื่นหนังสือแล้ว</b> (${thDate(dl)}) กรุณาติดต่อผู้เช่าก่อนยืนยันคิว` : '';
  const need = kind === 'fake' ? 'fake' : st === 1 && !blocked && queueSpot(q)?.by ? 'skip' : '';   // เหตุผลที่ต้องระบุก่อนบันทึก
  actNow = { ref, from: q.st, st, kind, blocked, need };
  $('#actTitle').textContent = actTitle(q, kind);
  const ackPrice = st === 1 && !blocked && again !== q.price;   // ราคามาจากเครื่องผู้เช่า: ไม่ตรงตารางต้องกดรับทราบก่อนยืนยันคิว
  $('#actBody').innerHTML = `<table class="lines" aria-label="สรุปคำขอ"><tbody>
      <tr><td>ผู้ติดต่อ</td><td>${q.name ? `${esc(q.name)}${q.org ? ' · ' + esc(q.org) : ''}<br>${esc(q.phone || '')}` : noContact()}</td></tr>
      <tr><td>รถ</td><td>${esc(C.name)}</td></tr>
      <tr><td>เส้นทาง</td><td>${esc(routeName(q))}</td></tr>
      <tr><td>วันเดินทาง</td><td>${rangeText(q.date, lastDay(q))} · ${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}</td></tr>
      <tr><td>ค่าเช่า</td><td><b>${baht(q.price)}</b></td></tr>
      <tr><td>สถานะใหม่</td><td>${badge(st)}</td></tr></tbody></table>
    ${blocked ? note('bad', 'alert', `<b>ยืนยันไม่ได้:</b> ${esc(C.name)} ${f.closed ? 'ปิดรถ (ซ่อมบำรุง)' : 'เต็มแล้ว'}วันที่ ${thDate(f.day)}`) : ''}
    ${late ? note('bad', 'alert', late) : ''}
    <div id="actMore">${blocked ? '' : actExtra(q, st)}</div>
    ${again !== q.price ? note('', 'alert', `ราคาในคำขอไม่ตรงตารางปัจจุบัน (${again == null ? 'ไม่มีอัตรา' : baht(again)}) กรุณาตรวจสอบก่อนยืนยัน`) : ''}
    ${ackPrice ? '<label class="check"><input type="checkbox" id="actPrice"> ตรวจสอบแล้ว และยืนยันคิวด้วยราคาในคำขอนี้</label>' : ''}
    ${early ? note('bad', 'alert', `<b>ยังไม่ถึงวันสิ้นสุดการเดินทาง</b> (${thDate(lastDay(q))}) เมื่อปิดงานแล้ว ผู้เช่าจะประเมินความพึงพอใจได้ทันที`) + '<label class="check"><input type="checkbox" id="actEnded"> ยืนยันว่าการเดินทางสิ้นสุดแล้ว</label>' : ''}
    ${need === 'skip' ? reasonBlock('skip', -1) : ''}
    ${st === 1 && !blocked ? `<label class="check"><input type="checkbox" id="actCall"> <span>${walkIn(q) ? 'ได้ตรวจสอบรายละเอียดการเดินทางกับผู้เช่าแล้ว' : 'ได้โทรศัพท์ยืนยันรายละเอียดการเดินทางกับผู้เช่าแล้ว'} <span class="hint">ระบบบันทึกชื่อผู้ยืนยันและเวลา</span></span></label>` : ''}
    ${kind === 'fake' ? note('', 'help', 'ใช้เมื่อตรวจสอบแล้วว่าไม่มีผู้ประสงค์จะเช่ารถจริง คำขอนี้จะไม่นับในสถิติและการพยากรณ์ และผู้ส่งจะเห็นเพียงสถานะ “ปฏิเสธ”') : ''}
    ${st < 0 ? reasonBlock(kind, q.ask === 'cancel' && kind !== 'fake' ? (kind === 'reject' ? 4 : 0) : kind === 'reject' && freeSpan(q.car, q.date, lastDay(q), q.ref).left <= 0 ? 0 : -1) : ''}
    <p class="small muted">${st < 0 ? 'คำขอนี้จะไม่สำรองรถ' : st === 1 ? 'ระบบจะสำรองรถทันที' : 'บันทึกความคืบหน้าของคำขอ'} · ผู้เช่าเห็นสถานะใหม่ทันที · ${SB_ON && q.pub ? 'หากกดผิด ผู้ดูแลระบบแก้ไขได้ภายใน 24 ชั่วโมง' : '<b>ไม่สามารถเปลี่ยนกลับได้</b>'}</p>`;
  const ok = $('#actOk');
  ok.className = `btn ${st < 0 ? 'danger solid' : 'grad'}`;
  ok.textContent = kind === 'fake' ? 'ปิดเป็นคำขอไม่จริง' : st === -1 ? 'ปฏิเสธคำขอ' : st === -2 ? 'ยกเลิกคิว' : st === 1 ? 'ยืนยันคิว' : 'บันทึก';
  actReady(); ok.hidden = false;
  $('#actNo').disabled = false; $('#actNo').textContent = 'ย้อนกลับ';
  $('#actRes').innerHTML = '';
  $('#actDlg').showModal(); if (!blocked) actFresh(q, st);
  $('#actNo').focus({ preventScroll: true }); $('#actDlg').scrollTop = 0;   // จอเล็ก: เห็นเลขอ้างอิงและคำเตือนก่อน · เริ่มที่ปุ่ม "กลับไปก่อน" เสมอ กด Enter พลาดจึงไม่เปลี่ยนสถานะ
}
// อัปเดตสถานะจริง (หลังกดยืนยัน) → คืนข้อความผลลัพธ์
async function applyStatus(ref, from, st, reason = '', more) {   // more = ดู sbSetStatus ใน cloud.js
  if (canWrite()) showSync(await syncAll());   // ดึงคิวล่าสุดก่อน กันยืนยันซ้อน
  const list = load(), q = list.find(x => x.ref === ref);
  if (!q) throw new Error('ไม่พบคำขอนี้ในระบบ');
  if (q.st !== from) throw new Error(`สถานะถูกเปลี่ยนจากเครื่องอื่นแล้ว (สถานะปัจจุบัน: ${statusName(q.st)})`);
  if (st === 1) {   // ไป-กลับ: ต้องว่างทุกวันจนถึงวันกลับ
    const f = freeSpan(q.car, q.date, lastDay(q), q.ref);
    if (f.left <= 0) throw new Error(`ยืนยันไม่ได้: ${CARS[q.car].name} วันที่ ${thDate(f.day)} ${f.closed ? 'ปิดรถ (ซ่อมบำรุง)' : 'เต็มแล้ว'}`);
    const by = queueSpot(q)?.by;   // มีคำขอที่ส่งมาก่อนเพิ่งปรากฏหลังเปิดกล่อง
    if (by && !more?.skip) throw new Error(`คำขอ ${by} อยู่ลำดับก่อนและต้องการรถเดียวกัน กรุณาเปิดกล่องนี้อีกครั้งเพื่อระบุเหตุผล`);
  }
  const msg = `${ref}: ${statusName(st)}${reason ? ` — ${more?.fake ? 'คำขอไม่จริง: ' : ''}${reason}` : ''}`.slice(0, 200);
  // Supabase: เปลี่ยนสถานะในฐานข้อมูล (ตรวจคิวเต็มอีกชั้น กันเจ้าหน้าที่ 2 คนยืนยันพร้อมกันจนเกินจำนวนรถ)
  if (SB_ON && q.pub && canWrite()) {
    Object.assign(q, await sbSetStatus(q, st, msg, more), { pub: true }); save(list);
    return `บันทึกลง${CLOUD}แล้ว`;
  }
  q.st = st;
  (q.log = q.log || []).push({ t: nowText(), st, by: STAFF });
  save(list);
  if (isSample(q)) return 'ข้อมูลตัวอย่าง บันทึกในเครื่องนี้เท่านั้น';
  if (!canWrite()) return `บันทึกในเครื่องนี้แล้ว (${SB_ON ? 'ยังไม่ได้เข้าสู่ระบบ' : 'ยังไม่ได้เชื่อมต่อ GitHub'})`;
  try { await publishRecord(q, msg); setFlags(ref, { pub: true, retry: false }); return `บันทึกลง${CLOUD}แล้ว`; }
  catch (e) { setFlags(ref, { retry: true }); return `บันทึกในเครื่องนี้แล้ว แต่บันทึกลง${CLOUD}ไม่สำเร็จ (${e.message}) ระบบจะส่งซ้ำโดยอัตโนมัติ`; }
}
async function reasonNote(ref, text) {
  try { const d = iso(today()); await saveEvent({ kind: 'other', title: `${NOTE_MARK} ${ref}`, starts: d, ends: d, car: findRef(ref)?.car ?? null, note: cleanText(text, 400) }); } catch {}
}
$('#actOk').onclick = async () => {
  if (!actNow || actBusy) return;
  actBusy = true;
  const { ref, from, st, kind } = actNow, ok = $('#actOk'), no = $('#actNo'), reason = st < 0 ? pickedReason(kind) : '', skip = actNow.need === 'skip' ? pickedReason('skip') : '';
  const more = st === 1 ? { called: true, ...(skip ? { skip } : {}) } : kind === 'fake' ? { fake: true } : undefined;
  ok.disabled = no.disabled = true;
  ok.textContent = 'กำลังบันทึก…';
  try {
    const text = await applyStatus(ref, from, st, reason, more);
    await offerDone(ref);
    if (skip && !hasChecks()) reasonNote(ref, `เหตุผลที่ยืนยันก่อนคำขอที่อยู่ลำดับก่อน: ${skip}`);   // ฐานข้อมูลรุ่นใหม่จดเอง
    if (reason) {   // เก็บเหตุผลเป็นบันทึกภายในของคำขอ (ไม่ขึ้นหน้าลูกค้า) · บันทึกไม่ได้ก็ไม่กระทบการเปลี่ยนสถานะ
      await reasonNote(ref, `เหตุผลที่${kind === 'fake' ? 'ปิดเป็นคำขอไม่จริง' : st === -1 ? 'ปฏิเสธ' : 'ยกเลิก'}: ${reason}`);
    }
    reqDone = { ref, st, text };
    $('#actDlg').close();
    toast(savedKind(text) ? `${ref}: ${statusName(st)} · ${text}` : `${ref}: ${statusName(st)}`, savedKind(text));
    render(); icons();
    loadChanges().then(() => { requests(); });
    if (normRef($('#vf').ref.value) === ref) { verify(ref); icons(); }
  } catch (e) {
    $('#actRes').innerHTML = note('bad', 'alert', `เปลี่ยนสถานะไม่สำเร็จ: ${esc(e.message)}`);
    icons($('#actDlg'));
    ok.hidden = true;   // เหลือปุ่มปิดปุ่มเดียว ให้เปิดการ์ดใหม่ถ้าจะลองอีกครั้ง
    no.textContent = 'ปิด'; no.disabled = false; no.focus();
    showSync(await syncAll()); render(); icons();
  } finally { actBusy = false; }
};
$('#actNo').onclick = () => $('#actDlg').close();
// แก้สถานะที่กดผิด: เฉพาะผู้ดูแลระบบ ภายใน 24 ชั่วโมงหลังเปลี่ยน ถอยได้ 1 ขั้น ต้องระบุเหตุผล (ฐานข้อมูลตรวจซ้ำ)
const canUndo = q => SB_ON && isAdmin() && q.pub && q.undo && Date.now() - new Date(q.undo.at) < 864e5;
async function undoStatus(ref) {
  const q = findRef(ref); if (!q || !canUndo(q)) return;
  const yes = ask({ title: `แก้ไขสถานะ ${ref} กลับเป็น "${statusName(q.undo.st)}"`, ok: 'แก้ไขสถานะ', no: 'ไม่แก้ไข',
    body: `สถานะปัจจุบัน: ${badge(q.st)}<br>ผู้เช่าจะเห็นสถานะที่แก้ไขทันที และระบบจะบันทึกในประวัติพร้อมเหตุผล<label style="display:block;margin-top:12px">เหตุผล <input id="undoWhy" maxlength="120" placeholder="เช่น กดผิดรายการ"></label><p id="undoRes" role="alert"></p>` });
  const okb = $('#askOk'), why = $('#undoWhy'); okb.disabled = true; why.oninput = () => { okb.disabled = why.value.trim().length < 3; };
  let reason = ''; why.addEventListener('input', () => { reason = why.value.trim(); });
  if (!(await yes)) return;
  try {
    const r = await sbUndoStatus(ref, cleanText(reason, 120)); mergeQueue([r], SB_MARK);
    toast(`${ref}: ${statusName(r.st)}`); render(); if (curTab === 'verify') verify(ref); icons(); loadChanges();
  } catch (e) { toast('แก้ไขสถานะไม่สำเร็จ: ' + e.message, true); showSync(await syncAll()); render(); icons(); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-undo]'); if (b) undoStatus(b.dataset.undo); });
$('#actDlg').addEventListener('cancel', e => { if (actBusy) e.preventDefault(); });
// สัญญาณ close มาช้ากว่าคำสั่งปิด: ถ้าเปิดกล่องใหม่ไปแล้ว ห้ามล้างข้อมูลของกล่องใหม่ (ไม่งั้นปุ่ม "ใช่" กดไม่ติด)
$('#actDlg').addEventListener('close', () => { if (!$('#actDlg').open) actNow = null; });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) act(b.dataset.ref, b.dataset.act);
  const n = e.target.closest('[data-note]');
  if (n) openNotes(n.dataset.note);
  const tell = e.target.closest('[data-msg]');
  if (tell) openNotice(tell.dataset.msg);
  const pr = e.target.closest('[data-price]');
  if (pr) openPrice(pr.dataset.price);
  const h = e.target.closest('[data-handover]');
  if (h) printHandover(h.dataset.handover);
});

// ---------- รับคำขอแทนผู้เช่า (โทรศัพท์ / LINE / หน้าเคาน์เตอร์) ----------
let walkOri = null, walkDest = null, walkBusy = false;
const WK = k => $('#walkForm').elements.namedItem(k);
function walkInit() {
  const f = $('#walkForm');
  if (!walkOri) {
    walkOri = stationPicker($('#walkOri'), { name: 'ori', id: 'walkOriIn', placeholder: 'ค้นหารหัสหรือชื่อสถานี' });
    walkDest = stationPicker($('#walkDest'), { name: 'dest', id: 'walkDestIn', placeholder: 'ค้นหารหัสหรือชื่อสถานี' });
    walkOri.set(ORIGIN_BKK[0]);
    f.addEventListener('input', () => { $('#walkRes').innerHTML = ''; walkCalc(); });
    f.addEventListener('change', () => { $('#walkRes').innerHTML = ''; walkCalc(); });
  }
  const cur = WK('car').value;
  WK('car').innerHTML = shownCars().map(([c, i]) => `<option value="${i}">${esc(c.name)}</option>`).join('');
  if ([...WK('car').options].some(o => o.value === cur)) WK('car').value = cur;
  WK('date').min = iso(today());
  walkCalc();
}
// อ่านค่าจากฟอร์ม → { q, errs[], warns[] }   (q มีเฉพาะส่วนการเดินทาง ยังไม่ใส่ผู้ติดต่อ)
function walkRead() {
  const car = +WK('car').value, trip = +WK('trip').value, stn = WK('dest').value, ori = WK('ori').value, date = WK('date').value;
  const people = Math.max(0, parseInt(WK('people').value, 10) || 0), errs = [], warns = [];
  let back = trip ? WK('back').value : '';
  if (!(car >= 0) || !CARS[car]) errs.push('เลือกประเภทรถ');
  if (!ori) errs.push('เลือกสถานีต้นทาง');
  if (!stn) errs.push('เลือกสถานีปลายทาง');
  else if (ori === stn) errs.push('สถานีต้นทางกับปลายทางต้องเป็นคนละสถานี');
  if (!date) errs.push('เลือกวันเดินทาง');
  else if (toDate(date) < today()) errs.push('วันเดินทางผ่านมาแล้ว');
  let len = 0;
  if (trip && date) {
    if (!back) back = date;
    len = Math.round((toDate(back) - toDate(date)) / 864e5);
    if (len < 0) errs.push('วันเดินทางกลับต้องไม่ก่อนวันเดินทางไป');
    else if (len > MAX_TRIP_DAYS) errs.push(`วันเดินทางกลับต้องห่างจากวันเดินทางไปไม่เกิน ${MAX_TRIP_DAYS} วัน`);
  }
  const q = { car, dest: destCode(stn), stn, ori, trip, date, ...(len > 0 ? { back } : {}), people, rateVersion: SITE.rateVersion };
  if (!errs.length) {
    const price = priceOf(q);
    if (price == null) errs.push(`${CARS[car].name} ไม่ให้บริการเส้นทางนี้ หรือยังไม่มีอัตราในเว็บไซต์`);
    else q.price = price;
    if (toDate(date) < firstBookable()) warns.push(`เหลือเวลาก่อนวันเดินทางน้อยกว่า ${RULES.leadWorkdays} วันทำการ (ระเบียบให้ยื่นล่วงหน้า วันเดินทางเริ่มได้ตั้งแต่ ${thDate(iso(firstBookable()))}) เจ้าหน้าที่เป็นผู้พิจารณาว่าจะรับคำขอหรือไม่`);
    if (CARS[car].seats && people > CARS[car].seats) warns.push(`ผู้เดินทาง ${people} คน มากกว่าที่นั่ง ${CARS[car].seats} ที่ต่อ${CARS[car].unit} อาจต้องเช่าเพิ่ม`);
  }
  return { q, errs, warns, len };
}
// ตรวจคิวและราคาให้ดูทันทีขณะกรอก
function walkCalc() {
  const out = $('#walkOut'); if (!out) return;
  $('#walkBackWrap').hidden = WK('trip').value !== '1';
  const { q, errs, warns, len } = walkRead();
  if (errs.length) { out.innerHTML = `<p class="small muted" style="margin:14px 0 0">${ic('help', 16)} ${esc(errs[0])}${errs.length > 1 ? ` (และอีก ${errs.length - 1} ช่อง)` : ''}</p>`; return; }
  const C = CARS[q.car], last = lastDay(q), { left, day, closed } = freeSpan(q.car, q.date, last);
  const when = len > 0 ? `${thDate(q.date)} – ${thDate(last)}` : thDate(q.date), dep = Math.round(q.price * RULES.depositPct / 100);
  const offline = lastSync.source === 'sberr';
  let html = `<div class="note ${left > 0 && !offline ? 'ok' : 'bad'}">${ic(left > 0 && !offline ? 'ok' : 'alert')}<div>`;
  html += left > 0
    ? `<b>${offline ? 'ยังตรวจสอบคิวล่าสุดไม่ได้' : 'ว่าง'}</b> ${esc(C.name)} เหลือ ${left} จาก ${capOn(q.car, day)} ${esc(C.unit)} · ${when}`
    : `<b>${closed ? 'ปิดรถ' : 'เต็ม'}</b> ${esc(C.name)} วันที่ ${thDate(day)} ไม่สามารถรับคำขอนี้ได้ ${(() => { const alt = nearbyFree(q.car, q.date, len > 0 ? len : 0); return alt.length ? `<br>วันที่ว่างใกล้เคียง: ${alt.map(d => `<button type="button" class="btn small soft" data-walkdate="${d}">${thDate(d)}</button>`).join(' ')}` : '<br>ไม่มีวันว่างในช่วงใกล้เคียง กรุณาเลือกรถกลุ่มอื่น'; })()}`;
  html += `<br>${esc(routeName(q))} · ${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}<br>ค่าเช่า <b>${baht(q.price)}</b> · มัดจำ ${RULES.depositPct}% = ${baht(dep)} <span class="small muted">(${esc(fareText(q))})</span>`;
  html += warns.map(w => `<br><span class="small"><b>หมายเหตุ:</b> ${esc(w)}</span>`).join('') + '</div></div>';
  out.innerHTML = html;
  icons(out);
}
$('#walkOut').addEventListener('click', e => {
  const d = e.target.closest('[data-walkdate]')?.dataset.walkdate; if (!d) return;
  const len = WK('trip').value === '1' && WK('back').value && WK('date').value ? Math.max(0, Math.round((toDate(WK('back').value) - toDate(WK('date').value)) / 864e5)) : 0;
  WK('date').value = d; if (WK('trip').value === '1') WK('back').value = iso(addDays(toDate(d), len));
  walkCalc(); WK('date').focus();
});
function walkReset() {
  const f = $('#walkForm'); f.reset();
  walkDest.set(''); walkOri.set(ORIGIN_BKK[0]);
  $('#walkRes').innerHTML = ''; walkCalc();
}
$('#walkReset').onclick = () => { walkReset(); WK('name').focus(); };
$('#walkGo').onclick = () => { show('walk'); walkInit(); WK('name').focus(); };
$('#walkForm').onsubmit = async e => {
  e.preventDefault();
  if (walkBusy) return;
  const res = $('#walkRes'), bad = m => res.innerHTML = note('bad', 'alert', esc(m));
  const name = cleanText(WK('name').value, 80) || '', phone = normPhone(WK('phone').value);
  if (!name) { WK('name').focus(); return bad('กรุณากรอกชื่อผู้ติดต่อ'); }
  if (!phone) { WK('phone').focus(); return bad('กรุณากรอกหมายเลขโทรศัพท์ 9–10 หลัก'); }
  const { q, errs } = walkRead();
  if (errs.length) return bad(errs[0]);
  if (!(q.people > 0)) { WK('people').focus(); return bad('กรุณากรอกจำนวนผู้เดินทาง'); }
  if (!WK('consent').checked) { WK('consent').focus(); return bad('กรุณาทำเครื่องหมายยืนยันว่าผู้เช่ายินยอมให้เก็บชื่อและหมายเลขโทรศัพท์'); }
  if (!canWrite()) return bad(needLogin());
  const { left, day, closed } = freeSpan(q.car, q.date, lastDay(q));
  if (left <= 0) return bad(`${CARS[q.car].name} ${closed ? 'ปิดรถ' : 'เต็ม'}วันที่ ${thDate(day)} ไม่สามารถรับคำขอนี้ได้`);
  walkBusy = true; const end = busy($('#walkSave'));
  try {
    const via = WK('via').value, made = nowText();
    const rec = { ...q, ref: newRef(), made, at: new Date().toISOString(), st: 0, name, org: cleanText(WK('org').value, 120) || '', phone,
      log: [{ t: made, st: 0, by: `เจ้าหน้าที่ (รับทาง${via})` }] };
    save([...load(), rec]);
    const done = await publish(rec, `เพิ่มคำขอ ${rec.ref} (รับแทนผู้เช่าทาง${via})`);
    reqDone = { ref: rec.ref, st: 0, text: done ? `รับทาง${via} บันทึกลง${CLOUD}แล้ว` : `รับทาง${via} บันทึกในเครื่องนี้ (ระบบจะส่งซ้ำโดยอัตโนมัติ)` };
    reqTab = '0'; reqQuick = ''; reqLine = ''; resetReqExtra(); $('#q').value = '';
    walkReset(); render(); show('requests'); icons();
    if (done) toast(`บันทึกคำขอ ${rec.ref} แล้ว`);   // ไม่ถึงฐานข้อมูล: publish แจ้งไว้แล้ว ไม่แทนที่
  } catch (err) { bad('บันทึกไม่สำเร็จ: ' + err.message); }
  finally { walkBusy = false; end(); }
};

// ---------- ตรวจใบประเมิน ----------
const checkLine = t => `<p class="vline">${ic('ok', 20)}<span>${t}</span></p>`;   // เรื่องที่ตรวจแล้วผ่าน: ข้อความธรรมดา กล่องสีไว้ให้เรื่องที่ต้องทำ
let lastVer = '';   // เลขที่ตรวจล่าสุด (อัปเดตสดวาดซ้ำเฉพาะที่กดตรวจแล้ว ไม่ตรวจข้อความที่กำลังพิมพ์)
function verify(ref) {
  lastVer = String(ref || '');
  const q = findRef(ref);
  if (!q || q.st == null) {
    $('#vres').innerHTML = note('bad', 'alert', '<b>ไม่พบเลขอ้างอิงนี้ในคิว</b> ใบประเมินอาจไม่ถูกต้อง หรือยังไม่ได้บันทึกเข้าระบบ ห้ามรับเรื่องจนกว่าจะตรวจสอบ');
    return;
  }
  const tbl = priceOf(q), tblT = tbl == null ? 'ไม่มีอัตรา' : baht(tbl), last = lastDay(q), f = freeSpan(q.car, q.date, last, q.ref), u = urgency(q);
  $('#vres').innerHTML =
    (u.lv ? note(u.lv === 2 ? 'bad' : '', 'alert', `<b>${URG[u.lv]}</b> · ${u.why.join(' · ') || 'ใกล้วันเดินทาง'}`) : '') +
    (q.msg ? note('info', 'edit', `<b>ข้อความจากผู้เช่า:</b> ${esc(q.msg)}`) : '') +
    (priceAdj(q) ? note('ok', 'tag', `<b>พบในคิว · ราคาปรับโดยเจ้าหน้าที่</b> เป็น ${baht(q.price)} (ตารางอัตรา ${tblT})`)
      : tbl === q.price ? checkLine(`<b>พบในคิว และราคาตรงกับตารางอัตรา</b> (${baht(q.price)}) ไม่ต้องคำนวณใหม่`)
      : q.st === 0 ? note('bad', 'alert', `<b>ราคาในคิวไม่ตรงกับตารางอัตราปัจจุบัน</b> คิว ${baht(q.price)} · ตาราง ${tblT} — อาจมีการปรับอัตราหลังออกใบประเมิน`)
      : note('info', 'tag', `<b>พบในคิว</b> · ใช้ราคาที่ตกลงเมื่อยืนยันคิว ${baht(q.price)} (ตารางอัตราปัจจุบัน ${tblT})`)) +
    (q.st === 0 ? (f.left > 0 ? checkLine : t => note('bad', 'calendar', t))(f.left > 0 ? `${esc(CARS[q.car].name)} ${last !== q.date ? `ช่วง ${thDate(q.date)} – ${thDate(last)}` : `วันที่ ${thDate(q.date)}`}: ว่าง ${f.left} จาก ${capOn(q.car, f.day || q.date)} ${esc(CARS[q.car].unit)}`
      : `${esc(CARS[q.car].name)} ${f.closed ? 'ปิดรถ' : 'คิวเต็ม'}วันที่ ${thDate(f.day)}`) + queueNote(q) : '') +
    (q.pub ? '' : `<p>${unsent(q)}</p>`) +
    `<div class="split"><div>${quoteHTML(q)}</div>
    <div><div class="card vact"><h3>ดำเนินการ</h3>${actions(q)}
      <div class="actions" style="margin:12px 0 0"><button type="button" class="btn small line" data-msg="${q.ref}">${ic('send', 16)} ข้อความแจ้งผู้เช่า</button>${q.st >= 0 && q.st <= 3 && !(unitLive(q) && !['pre', 'car', 'quote', 'fix'].includes(q.step)) ? `<button type="button" class="btn small line" data-price="${q.ref}">${ic('tag', 16)} ปรับราคา</button>` : ''}${deskBtns(q)}${q.st >= 1 && q.st <= 3 ? `<button type="button" class="btn small line" data-handover="${q.ref}">${ic('print', 16)} ใบตรวจรับ-ส่งมอบ</button>` : ''}${canUndo(q) ? `<button type="button" class="btn small line" data-undo="${q.ref}">${ic('refresh', 16)} แก้ไขสถานะที่กดผิด</button>` : ''}<button type="button" class="btn small line" data-note="${q.ref}">${ic('edit', 16)} บันทึก/นัดติดตาม${notesOf(q.ref).length + followsOf(q.ref).length ? ` (${notesOf(q.ref).length + followsOf(q.ref).length})` : ''}</button></div>
      <h3 style="margin-top:20px">ประวัติ</h3><ul>${(q.log || []).map(l => `<li>${esc(l.t)} · ${logText(l)} <span class="small muted">(${esc(l.by)})</span></li>`).join('')}</ul>${deskInfo(q)}</div>${netHold(q)}
      ${q.st === 4 && SB_ON ? rateCard(q) : ''}</div></div>`;
  netFill(q.ref);
  drawQR($('#vres .qr'), trackLink(q.ref));
  if ($('#rateQR')) drawQR($('#rateQR'), rateLink(q.ref), 110);
}
// เดินทางเสร็จแล้ว: ส่งลิงก์/QR แบบประเมินความพึงพอใจให้ผู้เช่า และดูคะแนนที่ได้
const rateLink = ref => trackLink(ref) + '#rate';
function rateCard(q) {
  const r = (RATINGS || []).find(x => x.ref === q.ref);
  return `<div class="card" style="margin-top:20px"><h3>${ic('star')} ความพึงพอใจ</h3>
    ${r ? `<p><span class="stars" aria-label="${r.overall} จาก 5">${stars(r.overall)}</span> <b>${r.overall}/5</b> ${RATING_WORDS[r.overall]}</p>${r.comment ? `<p class="small">“${esc(r.comment)}”</p>` : ''}`
      : `<p class="small muted">ยังไม่ได้ประเมิน กรุณาส่งลิงก์หรือให้ผู้เช่าสแกน QR เพื่อประเมิน (ประเมินได้ครั้งเดียว)</p>
      <div class="toolbar" style="align-items:center"><div id="rateQR" role="img" aria-label="QR ลิงก์แบบประเมินความพึงพอใจ"></div>
        <button type="button" class="btn small line" data-copy="${esc(rateLink(q.ref))}">${ic('copy', 16)} คัดลอกลิงก์ประเมิน</button></div>`}</div>`;
}
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); copied(b); } catch { prompt('คัดลอกลิงก์นี้', b.dataset.copy); }
});
$('#vf').onsubmit = async e => { e.preventDefault(); showSync(await syncAll()); verify($('#vf').ref.value); };

// ---------- รถ อัตรา วันหยุด ----------
// ฟอร์มตั้งค่าที่แก้ค้างอยู่ (ยังไม่เผยแพร่) · เครื่องอื่นแก้ค่าเดียวกัน: ฟอร์มที่ไม่ได้แตะโหลดค่าใหม่ให้เลย ฟอร์มที่แก้ค้างเตือนค้างไว้
const cfgDirty = new Set();
const CFG_FORMS = { rateForm: ['#rateReset', () => rateForm(currentRates())], setForm: ['#resetSet', () => setForm()], 't-places': ['#resetPlaces', () => placeForm(true)] };
function cfgClean(id) { cfgDirty.delete(id); $(`#${id} .cfgnote`)?.remove(); }
function cfgChanged() {
  for (const [id, [btn, fill]] of Object.entries(CFG_FORMS)) {
    if (!cfgDirty.has(id)) { fill(); continue; }
    $(`#${id} .cfgnote`)?.remove();
    $('#' + id).insertAdjacentHTML('afterbegin', `<div class="note warn cfgnote" role="alert">${ic('alert')}<div><b>มีการแก้ไขข้อมูลเว็บไซต์จากเครื่องอื่น</b> หากเผยแพร่ในขณะนี้อาจทับค่าที่เพิ่งแก้ไข แนะนำให้โหลดค่าล่าสุดแล้วแก้ไขอีกครั้ง <button type="button" class="btn small line" data-press="${btn}">โหลดค่าล่าสุด</button></div></div>`);
  }
}
for (const id of Object.keys(CFG_FORMS)) {
  const mark = e => { if (e.type === 'input' || e.type === 'change' || e.target.closest('[data-hero], #heroAddUrl, #heroDefault, #addPlace, #placeList [data-up], #placeList [data-del]')) cfgDirty.add(id); };
  ['input', 'change', 'click'].forEach(t => $('#' + id).addEventListener(t, mark, true));   // ช่วง capture: ก่อนรายการถูกวาดใหม่
}
// ปุ่ม "ยกเลิกการแก้ไข" ของฟอร์มตั้งค่า: ถามก่อนเมื่อมีสิ่งที่พิมพ์ค้างไว้
const dropEdits = async id => !cfgDirty.has(id) || ask({ title: 'ยกเลิกการแก้ไขหรือไม่?', ok: 'ยกเลิกการแก้ไข', body: 'แบบฟอร์มจะกลับไปเป็นค่าที่ใช้งานจริงบนเว็บไซต์' });
// หัวตารางอัตรา (ใช้ทั้งหน้าอัตราและฟอร์มรถ) · รถเหมารายวันมีช่องเดียว
const RATE_COLS = ['จ–ศ เที่ยวเดียว', 'จ–ศ ไป-กลับ', 'ส–อา เที่ยวเดียว', 'ส–อา ไป-กลับ'], rateCols = C => C.daily ? ['บาทต่อวัน'] : RATE_COLS;
const rateHead = C => `<tr><th>${C.daily ? 'ระยะไป-กลับรวม' : 'ระยะทาง'}</th>${rateCols(C).map(t => `<th class="num">${t}</th>`).join('')}</tr>`;
function rateForm(src) {
  cfgClean('rateForm');
  const f = $('#rateForm');
  f.rateVersion.value = src.rateVersion;
  f.holidays.value = src.holidays.join('\n');
  $('#rateCars').innerHTML = CARS.map((C, i) => `<div class="card" style="margin-top:20px">
    <div class="toolbar"><div style="flex:1 1 260px"><h3 aria-level="2" style="margin:0">${C.name}</h3><span class="small muted">${[C.group, C.code].filter(Boolean).join(' · ')}</span></div>
      <label style="flex:0 1 220px">จำนวนที่ให้เช่าได้ต่อวัน <span class="hint nw">${C.unit}</span> <input type="number" min="0" max="99" name="cap${i}" value="${src.cars[i].cap}"></label></div>
    <div class="scroll shadow" style="margin-top:12px"><table class="ratetable" aria-label="อัตราค่าเช่า ${esc(C.name)}"><thead>${rateHead(C)}</thead><tbody>
    ${['near', 'far'].map(z => `<tr><td style="white-space:nowrap">${BAND_NAME[z]}</td>${src.cars[i].rates[z].slice(0, C.daily ? 1 : 4).map((n, k) => `<td data-label="${rateCols(C)[k]}"><input type="number" min="0" step="1" name="r${i}${z}${k}" value="${n}" aria-label="${C.name} ${BAND_NAME[z]} ${rateCols(C)[k]}"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div></div>`).join('');
}
const currentRates = () => ({ cars: CARS.map(c => ({ cap: c.cap, rates: c.rates })), holidays: HOLIDAYS.extra, rateVersion: SITE.rateVersion });
$('#rateReset').onclick = async () => { if (!(await dropEdits('rateForm'))) return; const s = await syncAll(); showSync(s); rateForm(currentRates()); resetSaid(s); };
$('#rateForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, num = n => f.elements.namedItem(n) ? Math.max(0, Math.round(+f.elements.namedItem(n).value || 0)) : null;
  const now = (n, cur) => { const el = f.elements.namedItem(n); return el.value === el.defaultValue ? cur : num(n); };   // ช่องที่ไม่ได้แก้ ใช้ค่ากลางล่าสุด ไม่ทับงานคนอื่น
  const okDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(toDate(d)) === d;   // ไม่รับวันที่ไม่มีจริง (02-30)
  const days = f.holidays.value.split(/\s+/).filter(Boolean).map(d => d.replace(/^2[4-6]\d\d(?=-)/, y => y - 543));   // พิมพ์ปี พ.ศ. ได้ เก็บเป็น ค.ศ. เสมอ
  const holidaysExtra = days.filter(okDay), bad = days.filter(d => !okDay(d));
  const blank = [...f.elements].filter(el => el.type === 'number' && el.value.trim() === '' && !el.disabled);
  if (blank.length) { blank[0].focus(); return toast(`มีช่องตัวเลขที่ยังว่าง ${blank.length} ช่อง กรุณากรอกให้ครบก่อนเผยแพร่ (กรอก 0 หากไม่ต้องการเปิดให้บริการ)`, true); }
  if (bad.length) return toast('รูปแบบวันหยุดไม่ถูกต้อง: ' + bad.slice(0, 3).join(', ') + ' (ต้องเป็นรูปแบบ 2570-02-21)', true);
  const rateVersion = cleanText(f.rateVersion.value, 120) || DEFAULTS.rateVersion;
  if (!canWrite()) return toast(needLogin(), true);
  const end = busy(e.submitter, 'กำลังเผยแพร่');
  try {
    // ดึงข้อมูลล่าสุดก่อน แล้วแทนเฉพาะจำนวนรถและอัตรา (รถที่ไม่มีช่องในฟอร์ม เช่น เพิ่งถูกเพิ่มโดยคนอื่น ใช้ค่าเดิม)
    showSync(await saveConfig(() => ({
      rateVersion, holidaysExtra,
      cars: CARS.map((c, i) => num('cap' + i) === null ? c : { ...c, cap: Math.min(99, now('cap' + i, c.cap)),
        rates: { near: [0, 1, 2, 3].map(k => now(`r${i}near${c.daily ? 0 : k}`, c.rates.near[c.daily ? 0 : k])), far: [0, 1, 2, 3].map(k => now(`r${i}far${c.daily ? 0 : k}`, c.rates.far[c.daily ? 0 : k])) } }),
    }), 'ปรับปรุงอัตราค่าเช่าและจำนวนรถ'));
    rateForm(currentRates()); render(); toast(`เผยแพร่อัตราขึ้น${CLOUD}แล้ว`);
  } catch (err) { toast('เผยแพร่ไม่สำเร็จ: ' + err.message, true); }
  finally { end(); }
};

// ---------- จัดการรถ: เพิ่ม/แก้ไข ภาพ สิ่งอำนวยความสะดวก ----------
let draft = null, draftIdx = -1, draftNew = false, draftBase = '';   // draftBase = ค่าตอนเปิดฟอร์ม ใช้ดูว่าฟอร์มนี้แก้อะไรไปบ้าง
const carEdited = () => !!draft && JSON.stringify(draft) !== draftBase;
// รวมเฉพาะช่องที่แก้ในฟอร์มนี้เข้ากับค่าล่าสุดของรถ (อัตราหรือจำนวนรถที่เพิ่งเผยแพร่จากหน้าอื่นหรือเครื่องอื่นไม่ถูกทับ)
function mergeDraft(live) {
  const b = JSON.parse(draftBase), out = { ...live }, same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  for (const k in draft) if (k !== 'rates' && !same(draft[k], b[k])) out[k] = draft[k];
  out.rates = Object.fromEntries(['near', 'far'].map(z => [z, draft.rates[z].map((v, i) => v === b.rates[z][i] ? live.rates[z][i] : v)]));
  return out;
}
const localPrev = {};                          // ภาพที่เพิ่งอัปโหลด แสดงจากเครื่องนี้ก่อน
const prevSrc = f => localPrev[f] || imgUrl(f);
const CF = k => $('#carForm').elements.namedItem(k);

function fleet() {
  $('#fleet').innerHTML = CARS.map((C, i) => `<article class="card ${C.hidden ? 'off' : ''}">
    ${C.imgs[0] ? `<img src="${esc(prevSrc(C.imgs[0]))}" alt="" loading="lazy">` : `<div class="noimg">${ic('train', 32)}</div>`}
    <div class="pad">
      ${C.hidden ? '<div><span class="badge bad">ซ่อนอยู่</span></div>' : ''}
      <b>${esc(C.name)}</b>
      <span class="small muted">ให้เช่าได้ ${C.cap} ${esc(C.unit)}/วัน · ภาพ ${C.imgs.length} · สิ่งอำนวยความสะดวก ${C.features.length} รายการ</span>
      ${startPrice(C) ? '' : '<span class="small" style="color:var(--bad);font-weight: 600">ยังไม่มีอัตราค่าเช่า</span>'}
      <button class="btn small soft" type="button" data-edit="${i}">${ic('edit')} แก้ไข</button>
    </div></article>`).join('');
}
$('#fleet').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) editCar(+b.dataset.edit); };
$('#addCar').onclick = () => {
  if (CARS.length >= MAX_CARS) return toast(`เพิ่มได้สูงสุด ${MAX_CARS} รายการ`, true);
  editCar(CARS.length);
};

function editCar(i) {
  const isNew = i >= CARS.length;
  draftIdx = i; draftNew = isNew;
  draft = JSON.parse(JSON.stringify(isNew ? blankCar() : CARS[i]));
  ['name', 'code', 'use', 'unit', 'cap'].forEach(k => CF(k).value = draft[k]);
  CF('seats').value = draft.seats || 0;
  CF('wait').value = draft.wait || 0;
  CF('about').value = draft.about || '';
  CF('srcName').value = draft.src?.[0] || ''; CF('srcUrl').value = draft.src?.[1] || '';
  CF('features').value = draft.features.join('\n');
  CF('off').checked = !!draft.hidden;
  $('#carDel').hidden = isNew;
  $('#carTitle').textContent = isNew ? 'เพิ่มรถใหม่' : 'แก้ไข: ' + draft.name;
  $('#swatches').innerHTML = [...new Set([...CAR_COLORS, draft.color])].map(c =>
    `<label style="--c:${c}" title="${c}"><input type="radio" name="color" value="${c}" ${c === draft.color ? 'checked' : ''} aria-label="สีป้าย ${c}"></label>`).join('');
  $('#carRateHead').innerHTML = rateHead(draft);
  $('#carRates').innerHTML = ['near', 'far'].map(z => `<tr><td style="white-space:nowrap">${BAND_NAME[z]}</td>${rateCols(draft).map((t, k) =>
    `<td data-label="${t}"><input type="number" min="0" step="1" name="cr${z}${k}" value="${draft.rates[z][k]}" aria-label="${BAND_NAME[z]} ${t}"></td>`).join('')}</tr>`).join('');
  draft.noStn ||= [];
  $('#carDests').innerHTML = LINES.map((line, i) => {
    const st = STATIONS.filter(s => s.line === i).sort(byLine), off = st.filter(s => draft.noStn.includes(s.name)).length;
    if (!st.length) return '';
    return `<details class="ndline" ${off ? 'open' : ''}><summary><b>${line}</b> <span class="small muted">${off ? `ไม่ให้บริการ ${off} จาก ${st.length} สถานี` : `ให้บริการทั้ง ${st.length} สถานี`}</span></summary>
      <label class="check small"><input type="checkbox" data-all ${off === st.length ? 'checked' : ''}> <b>ทั้งสาย</b></label>
      ${st.map(s => `<label class="check small"><input type="checkbox" name="nd" value="${esc(s.name)}" ${draft.noStn.includes(s.name) ? 'checked' : ''}> <span class="muted">${s.code ?? '–'}</span> ${esc(s.name)}${s.km == null ? '' : ` <span class="muted">${kmText(s.km)}</span>`}${s.hidden ? ' <span class="muted">(ซ่อนอยู่)</span>' : ''}</label>`).join('')}</details>`;
  }).join('');
  $('#carRes').innerHTML = '';
  carUp.reset(); upHint(); thumbs(); preview(); draftBase = JSON.stringify(draft);
  $('#fleetList').hidden = true; $('#carForm').hidden = false;
  show('fleet'); window.scrollTo(0, 0);
}
function closeCar() { draft = null; toastOff('undo'); $('#carForm').hidden = true; $('#fleetList').hidden = false; fleet(); }
$('#carBack').onclick = $('#carCancel').onclick = closeCar;

// อ่านค่าจากฟอร์มเข้า draft
function readDraft() {
  const num = v => Math.max(0, Math.round(+v || 0)), t = (k, n) => cleanText(CF(k).value, n);
  Object.assign(draft, {
    name: t('name', 80), code: t('code', 200), use: t('use', 200),
    unit: t('unit', 30) || 'คัน', cap: Math.min(99, num(CF('cap').value)),
    color: ($('#carForm input[name=color]:checked') || {}).value || draft.color,
    features: CF('features').value.split('\n').map(s => cleanText(s, 120)).filter(Boolean).slice(0, 20),
    rates: { near: [0, 1, 2, 3].map(k => num(CF('crnear' + (draft.daily ? 0 : k)).value)), far: [0, 1, 2, 3].map(k => num(CF('crfar' + (draft.daily ? 0 : k)).value)) },   // เหมารายวัน: ใช้ช่องแรกช่องเดียว
    noStn: [...$$('#carDests input[name=nd]:checked')].map(x => x.value),
    hidden: CF('off').checked,
    seats: Math.min(9999, num(CF('seats').value)),
    wait: Math.min(1e6, num(CF('wait').value)),
    about: cleanText(CF('about').value, 600) || '',
  });
  const sn = cleanText(CF('srcName').value, 120), su = CF('srcUrl').value.trim();
  draft.src = sn && okSrc([sn, su]) ? [sn, su] : null;
}
function preview() {
  if (!draft) return;
  readDraft();
  $('#carPreview').innerHTML = (draft.hidden ? note('bad', 'alert', 'รถนี้ถูกซ่อน ลูกค้าจะไม่เห็น') : '') +
    carCard({ ...draft, name: draft.name || 'ชื่อรถ', imgs: draft.imgs.map(prevSrc) }, draftIdx);
}
// "ทั้งสาย": ทำเครื่องหมาย/เอาเครื่องหมายสถานีในสายนั้นทั้งหมด
$('#carDests').addEventListener('change', e => { if (e.target.matches('[data-all]')) $$('input[name=nd]', e.target.closest('details')).forEach(x => x.checked = e.target.checked); });
$('#carForm').oninput = $('#carForm').onchange = e => { if (e.target.type !== 'file' && e.target.id !== 'imgUrlIn') preview(); };

// ภาพ
function thumbs() {
  $('#thumbs').innerHTML = draft.imgs.length ? draft.imgs.map((f, k) => `<div class="thumb ${k ? '' : 'main'}">
    <img src="${esc(prevSrc(f))}" alt="ภาพที่ ${k + 1}">
    <div class="row">${k ? `<button type="button" class="btn small line" data-img="main" data-k="${k}">${ic('star', 16)} ตั้งเป็นภาพหลัก</button>`
      : `<span class="small">${ic('star', 16)} ภาพหลัก</span>`}
      <button type="button" class="btn small danger" data-img="del" data-k="${k}" aria-label="นำออก · ภาพที่ ${k + 1}">${ic('x', 16)} นำออก</button></div></div>`).join('')
    : '<p class="muted" style="margin:0">ยังไม่มีภาพ</p>';
}
$('#thumbs').onclick = e => {
  const b = e.target.closest('[data-img]'); if (!b) return;
  const d = draft, k = +b.dataset.k, [f] = d.imgs.splice(k, 1);
  if (b.dataset.img === 'main') d.imgs.unshift(f);
  else undoToast('นำภาพออกแล้ว', () => { if (draft === d && !d.imgs.includes(f) && d.imgs.length < 12) { d.imgs.splice(k, 0, f); thumbs(); preview(); $(`#thumbs [data-img=del][data-k="${k}"]`)?.focus(); } });
  thumbs(); preview();
};
function upHint() {
  const on = canWrite();
  $('#imgFile').disabled = !on;
  $('#upHint').textContent = on ? 'ไม่เกิน 15 MB ต่อภาพ สูงสุด 12 ภาพต่อรถ ระบบย่อขนาดให้อัตโนมัติ' : '— ' + needLogin();
}
let carUpFor = null;   // รถที่เปิดอยู่ตอนเริ่มอัปโหลด: ปิดฟอร์มหรือเปิดรถคันอื่นแล้ว ภาพไม่ไปลงผิดคัน
const carUp = uploadBox($('#carUp'), {
  room: () => { carUpFor = draft; return draft ? 12 - draft.imgs.length : 0; }, alive: () => !!draft && draft === carUpFor,
  add: (path, dataUrl) => { localPrev[path] = dataUrl; draft.imgs.push(path); thumbs(); preview(); },
  done: 'กด "บันทึกและเผยแพร่" ด้านล่าง ภาพจึงจะแสดงบนเว็บไซต์',
});
$('#addImgUrl').onclick = () => {
  const u = $('#imgUrlIn').value.trim();
  if (!/^https:\/\//.test(u) || !okImg(u)) return toast('ลิงก์ภาพต้องขึ้นต้นด้วย https:// และไม่มีช่องว่าง', true);
  if (draft.imgs.length >= 12) return toast('เพิ่มภาพได้สูงสุด 12 ภาพต่อรถ', true);
  draft.imgs.push(u); $('#imgUrlIn').value = ''; thumbs(); preview();
};

// บันทึก
$('#carForm').onsubmit = async e => {
  e.preventDefault(); readDraft();
  const res = $('#carRes');
  if (carUp.busy) return res.innerHTML = note('bad', 'alert', 'กำลังอัปโหลดภาพ กรุณารอให้เสร็จหรือกดยกเลิกการอัปโหลดก่อนบันทึก');
  if (!draft.name) return res.innerHTML = note('bad', 'alert', 'กรุณาระบุชื่อรถ');
  if (CF('srcName').value.trim() && !draft.src) return res.innerHTML = note('bad', 'alert', 'ลิงก์แหล่งอ้างอิงต้องขึ้นต้นด้วย https://');
  if (!canWrite()) return res.innerHTML = note('bad', 'alert', needLogin());
  const isNew = draftNew;   // จำจากตอนเปิดฟอร์ม: ระหว่างนั้นเครื่องอื่นอาจเพิ่มรถแล้ว
  const end = busy(e.submitter);
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    // ดึงข้อมูลล่าสุดก่อน (กันทับงานของเจ้าหน้าที่คนอื่น) แล้วแทนเฉพาะรถคันนี้ / ต่อท้ายถ้าเป็นรถใหม่
    showSync(await saveConfig(() => {
      if (isNew && CARS.length >= MAX_CARS) throw new Error(`มีรถครบ ${MAX_CARS} รายการแล้ว`);
      const cars = CARS.slice();
      if (isNew) cars.push(draft); else cars[draftIdx] = mergeDraft(CARS[draftIdx]);
      return { cars };
    }, `${isNew ? 'เพิ่มรถ' : 'แก้ไขรถ'}: ${draft.name}`));
    toast(`${isNew ? 'เพิ่ม' : 'บันทึก'}รถ "${draft.name}" ลง${CLOUD}แล้ว`);
    closeCar(); if (!cfgDirty.has('rateForm')) rateForm(currentRates()); render();   // อัตรา/วันหยุดที่พิมพ์ค้างไว้อีกหน้าไม่หาย
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
  finally { end(); }
};

// ---------- สถานีและหลักกิโล ----------
// เพิ่ม/แก้/ซ่อน/ลบแล้วอัปเดตฐานข้อมูลทันที (ทำทีละคำสั่งตามลำดับ)
const clone = o => JSON.parse(JSON.stringify(o));
let stnLine = 0, stnSaving = Promise.resolve(), stnQuery = '';
const stnKm = v => { const n = Number(v); return String(v).trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 3000 ? Math.round(n * 100) / 100 : null; };
const stnUse = name => load().filter(q => q.st >= 0 && (q.stn === name || q.ori === name)).length;
const stnMsg = (text, bad) => $('#destRes').innerHTML = text ? `<span style="color:var(${bad ? '--bad' : '--ok'});font-weight: 600">${ic(bad ? 'x' : 'check', 14)} ${esc(text)}</span>` : '';
const stnRows = () => $$('#destList tr[data-s]');
const isBook = s => s.code != null && BASE_BY_CODE.has(s.code);               // สถานีจากสมุดรหัส (ลบไม่ได้ ซ่อนได้)
const nextCode = list => Math.max(9000, ...list.map(s => s.code || 0)) + 1;   // สถานีที่เพิ่มเอง ใช้เลขรหัสตั้งแต่ 9001
const stnMatch = (s, q) => fold(s.name).includes(fold(q)) || (/^\d+$/.test(q.trim()) && String(s.code ?? '').startsWith(q.trim()));
// รายชื่อสถานีในฐานข้อมูลตรงกับเว็บหรือยัง (ฐานข้อมูลใช้ตรวจสถานีของคำขอ) · ยังไม่ตรง = อัปเดตให้ (บันทึกค่าเว็บทุกครั้งอัปเดตรายชื่อนี้ด้วย)
let stnSyncing = false;
function stnSyncView(msg, bad) {
  const box = $('#stnSync'); if (!box) return;
  if (!SB_ON) { box.innerHTML = ''; return; }
  box.innerHTML = msg ? note(bad ? 'bad' : '', bad ? 'alert' : 'refresh', esc(msg))
    : stationsStale() ? note('bad', 'alert', 'รายชื่อสถานีในฐานข้อมูลยังเป็นรุ่นเก่า ลูกค้าจึงไม่สามารถส่งคำขอที่ใช้สถานีใหม่ได้จนกว่าจะปรับปรุงข้อมูล <button type="button" class="btn small grad" id="stnSyncBtn">ปรับปรุงรายชื่อสถานี</button>')
    : `<p class="small muted" style="margin:0 0 10px">${ic('check', 14)} รายชื่อสถานีในฐานข้อมูลตรงกับเว็บไซต์แล้ว (${STATIONS.filter(x => !x.hidden).length} สถานีที่เปิดให้เลือก)</p>`;
}
async function syncStations() {
  if (stnSyncing || !canWrite() || !inUnit('desk') || !stationsStale()) return;
  stnSyncing = true; stnSyncView('กำลังปรับปรุงรายชื่อสถานีในฐานข้อมูล…');
  let msg = '';
  try { showSync(await saveConfig(() => ({}), 'ปรับปรุงรายชื่อสถานีตามสมุดเลขรหัสแทนชื่อสถานี')); toast('ปรับปรุงรายชื่อสถานีในฐานข้อมูลแล้ว'); }
  catch (err) { msg = 'ปรับปรุงรายชื่อสถานีไม่สำเร็จ: ' + err.message; toast(msg, true); }
  finally { stnSyncing = false; destForm(); icons($('#t-dests')); if (msg) stnSyncView(msg, true); }
}
$('#stnSync')?.addEventListener('click', e => { if (e.target.closest('#stnSyncBtn')) syncStations(); });
let stnStale = false;   // มีข้อมูลใหม่แต่ยังไม่ได้วาด เพราะกำลังพิมพ์อยู่ในตาราง
function destForm() {
  const f = $('#stnForm');
  if (!f.line.options.length) f.line.innerHTML = LINES.map((l, i) => `<option value="${i}">${l}</option>`).join('');
  stnSyncView();
  $('#lineTabs').innerHTML = LINES.map((l, i) => `<button type="button" class="tabbtn" data-line="${i}" aria-pressed="${!stnQuery && i === stnLine}">${l} <b>${STATIONS.filter(s => s.line === i).length}</b></button>`).join('');
  const a = document.activeElement?.closest('select') || document.activeElement, inTable = $('#destList').contains(a);
  // ไม่วาดทับช่องที่กำลังพิมพ์ค้างอยู่ (จะวาดเมื่อออกจากตาราง)
  if (inTable && a.matches('input[type=number], input[data-k=name]') && a.value !== a.defaultValue) { stnStale = true; return; }
  stnStale = false;
  const keep = inTable && [a.closest('tr[data-s]')?.dataset.s, a.dataset.k];
  const rows = STATIONS.filter(s => stnQuery ? stnMatch(s, stnQuery) : s.line === stnLine).sort(byLine);
  $('#stnCount').textContent = stnQuery ? `พบ ${rows.length} สถานี (ค้นหาทุกสาย)` : `${rows.length} สถานีในสายนี้`;
  $('#destList').innerHTML = rows.length ? `<table class="stntable" aria-label="รายชื่อสถานี"><thead><tr><th>รหัส</th><th>ชื่อสถานี</th><th>หลักกิโลเมตร</th><th>สาย</th><th>ช่วงอัตรา (กลุ่ม 1–3)</th><th>ซ่อน</th><th></th></tr></thead><tbody>
    ${rows.map(s => `<tr data-s="${esc(s.name)}" class="${s.hidden ? 'off' : ''}">
      <td class="code">${s.code ?? '–'}</td>
      <td data-label="ชื่อสถานี"><input data-k="name" value="${esc(s.name)}" maxlength="60" aria-label="ชื่อสถานี ${esc(s.name)}"></td>
      <td data-label="หลักกิโลเมตร"><input data-k="km" type="number" min="0" max="3000" step="0.01" value="${s.km ?? ''}" placeholder="ยังไม่ระบุ" inputmode="decimal" aria-label="หลักกิโลเมตรของ ${esc(s.name)}"></td>
      <td data-label="สาย"><select data-k="line" aria-label="สายของ ${esc(s.name)}">${LINES.map((l, i) => `<option value="${i}" ${i === s.line ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
      <td data-label="ช่วงอัตรา (กลุ่ม 1–3)"><span class="nw">${BAND_NAME[fareBand(null, s)]}</span>${s.km == null ? '<br><span class="small" style="color:var(--bad)">กรุณาระบุหลักกิโลเมตร</span>' : ''}</td>
      <td class="hide"><label class="hidetog"><input data-k="hidden" type="checkbox" role="switch" class="sw" ${s.hidden ? 'checked' : ''} aria-label="ซ่อน ${esc(s.name)}"><span>ซ่อนสถานีนี้</span></label></td>
      <td class="del">${isBook(s) ? '' : `<button type="button" class="btn small danger" data-del aria-label="ลบ ${esc(s.name)}" title="ลบสถานีที่เพิ่มเอง">${ic('trash', 16)}<span class="lbl"> ลบ</span></button>`}</td></tr>`).join('')}
    </tbody></table>` : `<p class="muted">${stnQuery ? 'ไม่พบสถานีที่ค้นหา' : 'ยังไม่มีสถานีในสายนี้ กรุณาเพิ่มจากแบบฟอร์มด้านบน'}</p>`;
  if (keep) stnRows().find(r => r.dataset.s === keep[0])?.querySelector(`[data-k="${keep[1]}"]`)?.focus();
}
$('#destList').addEventListener('focusout', () => setTimeout(() => { if (stnStale && !$('#destList').contains(document.activeElement)) { destForm(); icons(); } }));
// change(ค่า) แก้สำเนา { stations, cars, places } ของค่าล่าสุดในฐานข้อมูล แล้วบันทึกทันที
function saveStations(change, message) {
  return stnSaving = stnSaving.then(async () => {
    $('#destRes').textContent = `กำลังบันทึกลง${CLOUD}…`;
    let ok = false;
    try {
      showSync(await saveConfig(() => { const v = { stations: clone(STATIONS), cars: clone(CARS), places: clone(PLACES) }; change(v); return v; }, message));
      ok = true;
      stnMsg(`${message} · บันทึกลง${CLOUD}แล้ว ${new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`);
      toast(message);
    } catch (err) { stnMsg(err.message, true); toast(err.message, true); }
    destForm(); placeForm(); render(); icons();
    return ok;
  });
}
$('#stnSearch').oninput = e => { stnQuery = e.target.value.trim(); destForm(); icons($('#t-dests')); };
$('#lineTabs').onclick = e => { const b = e.target.closest('[data-line]'); if (!b) return; stnQuery = ''; $('#stnSearch').value = ''; stnLine = +b.dataset.line; $('#stnForm').line.value = stnLine; destForm(); stnMsg(''); };
$('#stnForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, name = cleanText(f.elements.namedItem('name').value, 60), km = stnKm(f.km.value), line = +f.line.value;
  const bad = !name ? 'กรุณาระบุชื่อสถานี' : ORIGIN_BKK.includes(name) ? `${name} เป็นสถานีต้นทางในกรุงเทพอยู่แล้ว`
    : STATIONS.some(s => s.name === name) ? `มีสถานี "${name}" อยู่แล้ว กรุณาแก้ไขในตาราง` : km == null ? 'หลักกิโลเมตรต้องเป็นตัวเลข 0–3000' : '';
  if (bad) return stnMsg(bad, true);
  stnLine = line;
  const ok = await saveStations(v => {
    if (v.stations.some(s => s.name === name)) throw new Error(`มีสถานี "${name}" อยู่แล้ว`);
    if (v.stations.length >= MAX_STATIONS) throw new Error(`มีสถานีครบ ${MAX_STATIONS} แล้ว`);
    v.stations.push({ code: nextCode(v.stations), name, km, line, hidden: false });
  }, `เพิ่มสถานี ${name} กม. ${km} (${LINES[line]})`);
  if (ok) { f.reset(); f.line.value = stnLine; f.elements.namedItem('name').focus(); }
};
$('#destList').addEventListener('change', e => {
  const row = e.target.closest('[data-s]'), k = e.target.dataset.k; if (!row || !k) return;
  const old = row.dataset.s;
  if (e.target.matches('input[type=number], input[data-k=name]')) e.target.defaultValue = e.target.value;   // ส่งบันทึกแล้ว ไม่นับว่าพิมพ์ค้าง
  const value = k === 'hidden' ? e.target.checked : k === 'line' ? +e.target.value : k === 'km' ? stnKm(e.target.value) : cleanText(e.target.value, 60);
  if (k === 'name' && value === old) return;
  const bad = k === 'km' && value == null ? 'หลักกิโลเมตรต้องเป็นตัวเลข 0–3000'
    : k === 'name' && (!value || ORIGIN_BKK.includes(value) || STATIONS.some(s => s.name === value)) ? (value ? `ไม่สามารถใช้ชื่อ "${value}" ได้ (ซ้ำกับชื่อที่มีอยู่)` : 'กรุณาระบุชื่อสถานี') : '';
  if (bad) { e.target.value = k === 'km' ? (STATIONS.find(x => x.name === old)?.km ?? '') : old; e.target.defaultValue = e.target.value; return stnMsg(bad, true); }
  if (k === 'name') {   // รายการอื่นที่ยังไม่ได้บันทึกให้อ้างชื่อใหม่ด้วย (คำสั่งบันทึกทำตามลำดับ)
    row.dataset.s = value;
    placeDraft.forEach(p => { if (p.stn === old) p.stn = value; });
    $$('#carDests input[name=nd]').forEach(x => { if (x.value === old) x.value = value; });
  }
  saveStations(v => {
    const st = v.stations.find(x => x.name === old);
    if (!st) throw new Error(`สถานี ${old} ถูกแก้ไขจากเครื่องอื่นแล้ว`);
    if (k === 'km') { st.km = value; delete st.far; }
    else if (k === 'name') {
      if (v.stations.some(x => x.name === value)) throw new Error(`มีสถานี "${value}" อยู่แล้ว`);
      st.aka = [...(st.aka || []).filter(n => n !== value), old];   // คำขอเก่าที่ใช้ชื่อเดิมยังคิดระยะได้
      st.name = value;
      v.cars.forEach(c => c.noStn = (c.noStn || []).map(n => n === old ? value : n));
      v.places.forEach(p => { if (p.stn === old) p.stn = value; });
    } else st[k] = value;
  }, { name: `เปลี่ยนชื่อสถานี ${old} เป็น ${value}`, km: `แก้ไขหลักกิโลเมตร ${old} เป็น ${value}`, line: `ย้าย ${old} ไป${LINES[value]}`, hidden: `${value ? 'ซ่อน' : 'เปิดแสดง'}สถานี ${old}` }[k]);
});
$('#destList').addEventListener('click', async e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const name = b.closest('[data-s]').dataset.s, n = stnUse(name);
  if (!(await ask({ title: `ลบสถานี ${name} หรือไม่?`, ok: 'ลบสถานี',
    body: n ? `มีคำขอ <b>${n} รายการ</b>ใช้สถานีนี้ หากลบจะไม่สามารถตรวจสอบราคาของคำขอเหล่านั้นได้ (แนะนำให้เปิด “ซ่อน” แทน)` : 'เมื่อลบแล้ว ลูกค้าจะไม่สามารถเลือกสถานีนี้ได้' }))) return;
  saveStations(v => { v.stations = v.stations.filter(s => s.name !== name); v.cars.forEach(c => c.noStn = (c.noStn || []).filter(x => x !== name)); }, `ลบสถานี ${name}`);
});

// ---------- ที่เที่ยว ----------
let placeDraft = [], placeBase = '';   // placeBase = รายการตอนเปิดหน้า ใช้ดูว่าเครื่องอื่นแก้ไปแล้วหรือไม่
const placeStations = () => STATIONS.slice().sort(byLine);
function placeForm(reset) {
  if (reset) { placeDraft = clone(PLACES); placeBase = JSON.stringify(PLACES); cfgClean('t-places'); }
  $('#placeList').innerHTML = placeDraft.length ? placeDraft.map((p, i) => `<div class="card prow" data-p="${i}">
    <label>ชื่อสถานที่ <input data-k="name" value="${esc(p.name)}" maxlength="60"></label>
    <div class="lab"><label for="pstn${i}">สถานีปลายทาง</label><div class="pst" data-i="${i}"></div>${stationOf(p.stn) ? '' : `<span class="small" style="color:var(--bad)">สถานี "${esc(p.stn)}" ไม่มีในรายการแล้ว กรุณาเลือกใหม่</span>`}</div>
    <label class="pd">คำอธิบายโดยย่อ <input data-k="desc" value="${esc(p.desc)}" maxlength="200"></label>
    <div class="pa">
      <button type="button" class="btn small line" data-up="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">${ic('up', 16)}</button>
      <button type="button" class="btn small danger" data-del="${i}" aria-label="ลบ ${esc(p.name)}">${ic('trash', 16)} ลบ</button></div>
    <details class="px" ${p.img || p.by || p.link ? 'open' : ''}><summary>ภาพและลิงก์ (ไม่บังคับ)</summary>
    <p class="small muted">กรณีใช้ภาพ ต้องระบุที่มาของภาพด้วย และใช้เฉพาะภาพที่ได้รับอนุญาต</p>
    <label class="pm">ภาพ (ลิงก์ https) <input data-k="img" type="url" inputmode="url" value="${esc(p.img || '')}" maxlength="2000" placeholder="${PLACE_EXTRA[p.name] ? 'เว้นว่าง = ใช้ภาพมาตรฐานของระบบ' : 'https://…'}"></label>
    <label>ที่มาของภาพ (ต้องระบุหากมีภาพ) <input data-k="by" value="${esc(p.by || '')}" maxlength="80" placeholder="เช่น ชื่อผู้ถ่าย · CC BY 4.0"></label>
    <label class="pl">ลิงก์สถานที่ (เว้นว่าง = เปิด Google Maps โดยอัตโนมัติ) <input data-k="link" type="url" inputmode="url" value="${esc(p.link || '')}" maxlength="2000" placeholder="https://…"></label></details>
  </div>`).join('') : '<p class="muted">ยังไม่มีสถานที่ท่องเที่ยว</p>';
  $$('#placeList .pst').forEach(h => { const i = +h.dataset.i; stationPicker(h, { id: 'pstn' + i, data: { k: 'stn' }, list: placeStations, hiddenMark: true }).set(placeDraft[i].stn); });
}
const placeRead = e => { const row = e.target.closest('[data-p]'), k = e.target.dataset.k; if (row && k) placeDraft[+row.dataset.p][k] = e.target.value; };
$('#placeList').addEventListener('input', placeRead);
$('#placeList').addEventListener('change', placeRead);
$('#placeList').addEventListener('click', async e => {
  const del = e.target.closest('[data-del]'), up = e.target.closest('[data-up]');
  if (del) {
    const i = +del.dataset.del, p = placeDraft[i];
    if (!p) return;
    const list = placeDraft; list.splice(i, 1); placeForm();
    undoToast(`ลบ “${p.name || 'สถานที่นี้'}” แล้ว กด “เผยแพร่” เพื่อให้มีผลบนเว็บไซต์`, () => {   // เผยแพร่ไปแล้วก็นำกลับมาในแบบฟอร์มได้ แล้วเผยแพร่อีกครั้ง
      if (placeDraft !== list && placeDraft.some(x => x.name === p.name)) return;   // โหลดค่าเดิมกลับมาแล้ว
      if (placeDraft.length >= MAX_PLACES) return toast(`มีสถานที่ครบ ${MAX_PLACES} แห่งแล้ว จึงนำแห่งที่ลบกลับมาไม่ได้`, true);
      const k = Math.min(i, placeDraft.length); placeDraft.splice(k, 0, p); placeForm(); cfgDirty.add('t-places'); cfgChanged(); $(`[data-p="${k}"] [data-k=name]`)?.focus();
    });
  }
  if (up) { const i = +up.dataset.up; [placeDraft[i - 1], placeDraft[i]] = [placeDraft[i], placeDraft[i - 1]]; placeForm(); }
});
$('#addPlace').onclick = () => {
  if (placeDraft.length >= MAX_PLACES) return toast(`เพิ่มได้สูงสุด ${MAX_PLACES} แห่ง`, true);
  placeDraft.push({ icon: '📍', name: '', stn: shownStations()[0]?.name || '', desc: '' }); placeForm();
  $(`[data-p="${placeDraft.length - 1}"] [data-k=name]`).focus();
};
$('#resetPlaces').onclick = async () => { if (!(await dropEdits('t-places'))) return; const s = await syncAll(); showSync(s); placeForm(true); resetSaid(s); };
$('#savePlaces').onclick = async () => {
  const res = $('#placeRes'), list = placeDraft.map(cleanPlace); if ($('#savePlaces').disabled) return;
  const bad = list.findIndex(p => !p);
  if (bad >= 0) return res.innerHTML = note('bad', 'alert', `แถวที่ ${bad + 1}: กรุณาระบุชื่อสถานที่`);
  // ตัวกรองทิ้งรูป/ลิงก์ที่ไม่ใช่ https เงียบ ๆ และรูปที่ไม่มีเครดิตจะขึ้นเว็บโดยไม่มีชื่อผู้ถ่าย → บอกแถวที่มีปัญหาและไม่เผยแพร่
  for (const [i, d] of placeDraft.entries()) {
    const typed = k => typeof d[k] === 'string' && d[k].trim() !== '', c = list[i], row = `แถวที่ ${i + 1}: `;
    if (typed('img') && !c.img) return res.innerHTML = note('bad', 'alert', row + 'ลิงก์ภาพต้องขึ้นต้นด้วย https:// (ยาวไม่เกิน 2000 ตัวอักษร) หรือเป็นไฟล์ photos/…');
    if (typed('link') && !c.link) return res.innerHTML = note('bad', 'alert', row + 'ลิงก์สถานที่ต้องขึ้นต้นด้วย https:// (ยาวไม่เกิน 2000 ตัวอักษร ไม่ฝังชื่อผู้ใช้/รหัสผ่าน)');
    if (c.img && !c.by) return res.innerHTML = note('bad', 'alert', row + 'กรณีใช้ภาพ ต้องระบุชื่อผู้ถ่ายและสัญญาอนุญาตด้วย (เช่น ชื่อผู้ถ่าย · CC BY 4.0)');
  }
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…'); let fine = false; const end = busy($('#savePlaces'), 'กำลังเผยแพร่');
  try {
    let force = false, info;
    const send = () => saveConfig(() => { if (!force && JSON.stringify(PLACES) !== placeBase) throw new Error('SAME_PART'); return { places: list }; }, 'แก้ไขสถานที่ท่องเที่ยว');
    try { info = await send(); }
    catch (err) {
      if (err.message !== 'SAME_PART') throw err;
      if (!(await askOver('สถานที่ท่องเที่ยว'))) return res.innerHTML = note('', 'alert', 'ยังไม่ได้เผยแพร่ รายการที่แก้ไขไว้ยังอยู่ในหน้านี้');
      force = true; info = await send();
    }
    showSync(info);
    res.innerHTML = note('ok', 'ok', `เผยแพร่สถานที่ท่องเที่ยวขึ้น${CLOUD}แล้ว`); placeForm(true); fine = true;
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
  finally { end(fine && 'สำเร็จ'); }
};

// ---------- ประกาศ เงื่อนไข และข้อมูลติดต่อ ----------
const RULE_LABELS = {
  leadWorkdays: 'ยื่นล่วงหน้าไม่น้อยกว่า (วันทำการ)', depositPct: 'เงินมัดจำ (% ของค่าเช่า)', payDays: 'ชำระค่าเช่าเต็มจำนวนภายใน (วันทำการ)',
  cancelDays: 'ยกเลิกล่วงหน้าอย่างน้อย (วัน)', cancelPct: 'ค่าธรรมเนียมยกเลิก (%)', cancelMin: 'ค่าธรรมเนียมยกเลิกขั้นต่ำ (บาท/คัน)',
  changeFee: 'ค่าเปลี่ยนแปลงการเดินทาง (บาท/คัน)', soundFee: 'ค่าเจ้าหน้าที่ควบคุมเครื่องเสียง (บาท/คัน/เที่ยว)', waitHours: 'รอรับกลับไม่คิดค่าบริการสำหรับช่วงไม่เกิน (ชั่วโมง)',
  replyDays: 'เป้าหมายตอบคำขอภายใน (วันทำการ) · 0 = ปิด',
  offerDays: 'คิวสำรอง: ผู้เช่าตอบกลับภายใน (วันทำการ) นับจากวันที่เจ้าหน้าที่ติดต่อ',
  keepDays: 'จำนวนวันที่เก็บชื่อ หมายเลขโทรศัพท์ และการสนทนาหลังวันเดินทาง (การสนทนานับจากข้อความล่าสุดหรือวันเดินทาง แล้วแต่วันใดช้ากว่า) จากนั้นระบบจะลบโดยอัตโนมัติ · 0 = ไม่ลบโดยอัตโนมัติ',
};
const SF = k => $('#setForm').elements.namedItem(k);
// ---------- รูปหัวเว็บหน้าแรก ----------
//   heroDraft = รูปที่กำลังแก้ (0–1 รูป) · ว่าง = Royal Blossom · บันทึกพร้อมปุ่ม "เผยแพร่" ของแท็บนี้
let heroDraft = [];
function heroThumbs() {
  $('#heroThumbs').innerHTML = heroDraft.length ? `<div class="thumb main"><img src="${esc(prevSrc(heroDraft[0]))}" alt="ภาพส่วนหัวของหน้าแรก">
    <div class="row"><button type="button" class="btn small danger" data-hero="del">${ic('x', 16)} นำออก</button></div></div>` : '<p class="muted" style="margin:0">ยังไม่ได้กำหนด</p>';
  $('#heroNote').textContent = heroDraft.length ? 'ใช้ภาพนี้เป็นพื้นหลังส่วนหัวเว็บไซต์ เพิ่มภาพใหม่เพื่อแทนที่' : 'ใช้ค่าเริ่มต้น: ภายในขบวน Royal Blossom';
  const on = canWrite(); $('#heroFile').disabled = !on;
  $('#heroHint').textContent = on ? 'ไม่เกิน 15 MB ระบบย่อขนาดให้อัตโนมัติ' : 'กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนอัปโหลด';
}
$('#heroThumbs').onclick = e => {
  if (!e.target.closest('[data-hero]')) return;
  heroDraft = [];
  heroThumbs(); icons($('#heroThumbs')); formTouched();
};
const heroUp = uploadBox($('#heroUp'), {
  room: () => 1, alive: () => true, more: 'เปลี่ยนภาพอีกครั้ง', done: 'กด "เผยแพร่" ด้านล่าง ภาพจึงจะแสดงบนเว็บไซต์',
  add: (path, dataUrl) => { localPrev[path] = dataUrl; heroDraft = [path]; heroThumbs(); icons($('#heroThumbs')); formTouched(); },
});
$('#heroAddUrl').onclick = () => {
  const u = $('#heroUrl').value.trim();
  if (!/^https:\/\//.test(u) || !okImg(u)) return toast('ลิงก์ภาพต้องขึ้นต้นด้วย https:// และไม่มีช่องว่าง', true);
  heroDraft = [u]; $('#heroUrl').value = ''; heroThumbs(); icons($('#heroThumbs')); formTouched();
};
$('#heroDefault').onclick = () => { heroUp.reset(); heroDraft = []; heroThumbs(); formTouched(); };
const formTouched = () => $('#setForm').dispatchEvent(new Event('input', { bubbles: true }));   // แก้ด้วยปุ่ม: ถือว่าแก้ฟอร์มแล้ว และวาดตัวอย่างใหม่
// ---------- ข้อความหัวเว็บ + ภาพตัวอย่าง ----------
//   ตัวอย่างอยู่ใน iframe ที่กว้างเท่าจอจริง ใช้ CSS ชุดเดียวกับหน้าแรก แล้วย่อให้พอดีกล่อง จึงเห็นการตัดบรรทัดตรงกับของจริง
let heroW = innerWidth < 700 ? 390 : 1280;   // เปิดจากมือถือ: เริ่มที่ตัวอย่างแบบมือถือ (แบบคอมย่อแล้วอ่านไม่ออก)
$$('[data-hv]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.hv === heroW)));
const heroVal = () => ({ t1: cleanText(SF('heroT1').value, 60) || '', t2: cleanText(SF('heroT2').value, 60) || '', lead: cleanText(SF('heroLead').value, 240) || '' });
function heroPrev() {
  const box = $('#heroPrev'), h = heroVal(), img = heroDraft[0] ? prevSrc(heroDraft[0]) : HERO_DEFAULT.img;
  $('#heroLeft').textContent = `เหลือ ${240 - SF('heroLead').value.length} ตัวอักษร`;
  let fr = $('iframe', box);
  if (!fr) {
    box.innerHTML = '<iframe title="ตัวอย่างส่วนหัวของหน้าแรก" sandbox="allow-same-origin" tabindex="-1" scrolling="no"></iframe>';
    fr = $('iframe', box); fr.onload = () => { fr.dataset.ok = 1; heroPrev(); };
    fr.srcdoc = `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">${$$('link[rel="stylesheet"]').map(l => l.outerHTML).join('')}<style>html,body{overflow:hidden}*{animation:none!important;transition:none!important}</style></head><body class="home">
      <div class="demo">ต้นแบบโครงงานเพื่อการศึกษา ไม่ใช่เว็บไซต์ของการรถไฟแห่งประเทศไทย ไม่สามารถใช้จองจริงได้</div>
      <div class="nav-wrap"><header class="nav"><a class="logo">${MARK(34)}<b>${esc(SITE.brand)}</b></a><nav class="links"><a aria-current="page">หน้าแรก</a><a>บริการ</a><a>สถานที่ท่องเที่ยว</a><a>ติดตามสถานะ</a><a>ข้อมูล</a></nav><a class="btn cta">ขอเช่ารถ</a><span class="iconbtn burger">${ic('menu')}</span></header></div>
      <main id="main"><section class="hero"><img class="herobg" alt=""><div class="hero-in"><h1></h1><p class="lead"></p><div class="actions"><a class="btn grad">ตรวจคิวและราคา ${ic('arrow')}</a><a class="btn line">ดูประเภทรถ</a></div><div class="hero-stats"></div><p class="hero-cap small">ภายในขบวน SRT Royal Blossom</p></div></section></main></body></html>`;
  }
  const d = fr.contentDocument, k = Math.min(1, box.clientWidth / heroW);
  fr.style.width = heroW + 'px'; fr.style.height = '860px'; fr.style.transform = `scale(${k})`;
  if (box.clientWidth) { box.style.height = Math.round(860 * k) + 'px'; fr.style.left = Math.max(0, (box.clientWidth - heroW * k) / 2) + 'px'; }
  if (!fr.dataset.ok || !d?.querySelector('.hero h1')) return;
  d.querySelector('.hero h1').innerHTML = heroTitle(h);
  d.documentElement.classList.toggle('nodemo', !SF('demoOn').checked); d.querySelector('.logo b').textContent = cleanText(SF('brand').value, 40) || SITE.brand;
  const lead = d.querySelector('.lead'); lead.textContent = h.lead; lead.hidden = !h.lead;
  const bg = d.querySelector('.herobg'); if (bg.getAttribute('src') !== img) bg.src = img;
  d.querySelector('.hero-cap').hidden = !!heroDraft[0];
  d.querySelector('.hero-stats').innerHTML = heroStats();
  const hh = Math.ceil(d.querySelector('.hero').getBoundingClientRect().bottom) + 24;   // สูงตามเนื้อหาจริง (ข้อความยาวบนมือถือ)
  if (box.clientWidth && hh > 300) { fr.style.height = hh + 'px'; box.style.height = Math.round(hh * k) + 'px'; }
}
$$('[data-hv]').forEach(b => b.onclick = () => { heroW = +b.dataset.hv; $$('[data-hv]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); heroPrev(); });
addEventListener('resize', () => { if (curTab === 'settings') heroPrev(); });
$('#heroTextDefault').onclick = () => { SF('heroT1').value = HERO_DEFAULT.t1; SF('heroT2').value = HERO_DEFAULT.t2; SF('heroLead').value = HERO_DEFAULT.lead; formTouched(); };
// ---------- ข้อความส่วนอื่นของหน้าแรก ----------
const homeVal = () => cleanHome(Object.fromEntries($$('#homeRows [data-hk]').map(e => [e.dataset.hk, e.value])));
function homeRows(h) {
  const G = [...new Set(HOME_FIELDS.map(f => f[4]))];
  $('#homeRows').innerHTML = G.map(g => `<fieldset class="homeset"><legend>${g}</legend>${HOME_FIELDS.filter(f => f[4] === g).map(([k, l, n, d]) => `<label>${l}${n > 100
    ? `<textarea data-hk="${k}" rows="2" maxlength="${n}" placeholder="${esc(d)}">${esc(h[k] || d)}</textarea>` : `<input data-hk="${k}" maxlength="${n}" value="${esc(h[k] || d)}" placeholder="${esc(d)}">`}</label>`).join('')}</fieldset>`).join('');
}
$('#homeDefault').onclick = () => { homeRows({}); formTouched(); };
// ---------- คำถามที่พบบ่อย ----------
const faqVal = () => $$('#faqRows .faqrow').map(r => [cleanText($('input', r).value, 160) || '', cleanText($('textarea', r).value, 1000) || '']);
function faqRows(list) {
  $('#faqRows').innerHTML = list.map(([q, a], i) => `<div class="faqrow" data-i="${i}">
    <label>คำถามข้อ ${i + 1} <input value="${esc(q)}" maxlength="160"></label>
    <label style="margin-top:10px">คำตอบ <textarea rows="3" maxlength="1000">${esc(a)}</textarea></label>
    <div class="actions tight">
      <button type="button" class="btn small line" data-fup="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น · คำถามข้อ ${i + 1}">${ic('up', 16)} เลื่อนขึ้น</button>
      <button type="button" class="btn small danger" data-fdel="${i}" ${list.length > 1 ? '' : 'disabled'} aria-label="ลบข้อนี้ · คำถามข้อ ${i + 1}">${ic('trash', 16)} ลบข้อนี้</button></div></div>`).join('');
  $('#faqAdd').disabled = list.length >= MAX_FAQ;
  faqPrev();
}
const faqPrev = () => { $('#faqPrev').innerHTML = faqVal().filter(([q]) => q).map(([q, a], i) => `<details class="card" ${i ? '' : 'open'}><summary><b>${esc(q)}</b></summary><p>${a ? esc(faqNow([[q, a]])[0][1]) : '<span class="muted">ยังไม่ได้กรอกคำตอบ</span>'}</p></details>`).join('') || '<p class="muted">ยังไม่มีคำถาม</p>'; };
$('#faqAdd').onclick = () => { faqRows([...faqVal(), ['', '']]); $('#faqRows .faqrow:last-child input').focus(); formTouched(); };
$('#faqRows').onclick = e => {
  const up = e.target.closest('[data-fup]'), del = e.target.closest('[data-fdel]'), l = faqVal();
  let to = 0;
  if (up) { to = +up.dataset.fup - 1; [l[to], l[to + 1]] = [l[to + 1], l[to]]; }
  else if (del) { 
    const i = +del.dataset.fdel, [x] = l.splice(i, 1); to = Math.min(i, l.length - 1);
    undoToast(`ลบคำถามข้อ ${i + 1} แล้ว กด “เผยแพร่” เพื่อให้มีผลบนเว็บไซต์`, () => {
      const now = faqVal(); if (now.some(y => y[0] === x[0] && y[1] === x[1])) return;   // โหลดค่าเดิมกลับมาแล้ว
      if (now.length >= MAX_FAQ) return toast(`มีคำถามครบ ${MAX_FAQ} ข้อแล้ว จึงนำข้อที่ลบกลับมาไม่ได้`, true);
      now.splice(i, 0, x); faqRows(now); formTouched(); $(`#faqRows .faqrow[data-i="${i}"] input`)?.focus();
    });
  }
  else return;
  faqRows(l); formTouched();
  $(`#faqRows .faqrow[data-i="${to}"] input`)?.focus();   // วาดใหม่แล้วโฟกัสไม่หาย
};
function setForm() {
  cfgClean('setForm');
  SF('heroT1').value = HERO.t1; SF('heroT2').value = HERO.t2; SF('heroLead').value = HERO.lead;
  homeRows(HOME); faqRows(FAQ);
  heroDraft = (SITE.heroes || []).slice(0, 1); heroThumbs(); if (!heroUp.busy) heroUp.reset();
  SF('noticeOn').checked = NOTICE.on; SF('noticeLevel').value = NOTICE.level; SF('noticeText').value = NOTICE.text;
  SF('phone').value = SITE.phone; SF('office').value = SITE.office;
  SF('brand').value = SITE.brand; SF('demoOn').checked = SITE.demo; SF('footStyle').value = SITE.foot;
  Object.entries(NET_SW).forEach(([k, n]) => { SF(n).checked = ONLINE[k]; }); netSwitch(); unitRows();
  $('#ruleInputs').innerHTML = Object.keys(RULES).map(k => `<label>${RULE_LABELS[k] || k} <span class="hint">${RULE_MIN[k] ?? 0}–${(RULE_MAX[k] ?? 1e6).toLocaleString('th-TH')}</span><input type="number" min="${RULE_MIN[k] ?? 0}" max="${RULE_MAX[k] ?? 1e6}" step="1" name="rule_${k}" value="${RULES[k]}" required></label>`).join('');
  noticePrev(); heroPrev();
  setBase = setParts();
}
// ค่าในฟอร์มแยกเป็นส่วน · setBase = ค่าตอนเปิดฟอร์ม ใช้ดูว่าส่วนไหนถูกแก้ (เผยแพร่เฉพาะส่วนนั้น ไม่ทับส่วนที่เครื่องอื่นเพิ่งแก้)
let setBase = {};
const PART_NAMES = { units: 'ชื่อฝ่าย', notice: 'ประกาศ', rules: 'เงื่อนไขการเช่า', contact: 'ข้อมูลติดต่อ', hero: 'ข้อความบนภาพหน้าแรก', home: 'ข้อความส่วนอื่นของหน้าแรก', faq: 'คำถามที่พบบ่อย', site: 'ชื่อเว็บไซต์ แถบแจ้งต้นแบบ และส่วนท้ายเว็บไซต์', heroes: 'ภาพส่วนหัวของหน้าแรก', online: 'ขั้นตอนออนไลน์' };
// ค่าที่ใช้อยู่จริงตอนนี้ แยกส่วนและจัดรูปเดียวกับ setParts (ใช้ดูว่าเครื่องอื่นแก้ส่วนเดียวกันไปแล้วหรือไม่)
const partsNow = () => ({ notice: { on: NOTICE.on, level: NOTICE.level === 'warn' ? 'warn' : 'info', text: cleanText(NOTICE.text, 300) || '' }, rules: { ...RULES }, contact: { phone: cleanText(SITE.phone, 40), office: cleanText(SITE.office, 200) }, site: { brand: SITE.brand, demo: SITE.demo, foot: SITE.foot },
  hero: { t1: HERO.t1, t2: HERO.t2, lead: HERO.lead }, home: cleanHome(HOME), faq: FAQ.map(([q, a]) => [q, a]), heroes: (SITE.heroes || []).filter(okImg).slice(0, 1), online: { ...ONLINE }, units: { ...UNITS } });
const askOver = what => ask({ title: 'มีการแก้ไขส่วนเดียวกันจากเครื่องอื่น', ok: 'ใช้ข้อมูลของท่าน', no: 'ยังไม่เผยแพร่', body: `ส่วนที่แก้ไขซ้ำกัน: <b>${esc(what)}</b><br>หากใช้ข้อมูลของท่าน ค่าที่เครื่องอื่นเพิ่งเผยแพร่จะถูกแทนที่ · หากต้องการตรวจสอบก่อน กรุณาคัดลอกข้อความของท่านไว้ แล้วกด "ยกเลิกการแก้ไข" เพื่อโหลดค่าล่าสุด` });
const setParts = () => Object.fromEntries(Object.entries({
  notice: { on: SF('noticeOn').checked, level: SF('noticeLevel').value === 'warn' ? 'warn' : 'info', text: cleanText(SF('noticeText').value, 300) || '' },
  rules: Object.fromEntries(Object.keys(RULES).map(k => [k, Math.max(RULE_MIN[k] ?? 0, Math.round(+SF('rule_' + k).value || 0))])),
  contact: { phone: cleanText(SF('phone').value, 40), office: cleanText(SF('office').value, 200) },
  site: { brand: cleanText(SF('brand').value, 40) || '', demo: SF('demoOn').checked, foot: SF('footStyle').value === 'box' ? 'box' : 'full' },
  hero: heroVal(), home: homeVal(), faq: faqVal(), heroes: heroDraft.filter(okImg).slice(0, 1), online: netVal(), units: unitVal(),
}).map(([k, v]) => [k, JSON.stringify(v)]));
function noticePrev() {
  const t = cleanText(SF('noticeText').value, 300), w = SF('noticeLevel').value === 'warn';
  $('#noticePrev').innerHTML = SF('noticeOn').checked && t
    ? `<div class="notice ${w ? 'warn' : ''}" style="border-radius:14px">${ic(w ? 'alert' : 'megaphone')}<span>${esc(t)}</span></div>`
    : '<p class="muted">ไม่แสดงประกาศ (เปิด "แสดงประกาศ" และกรอกข้อความ)</p>';
}
$('#setForm').addEventListener('input', () => { noticePrev(); heroPrev(); faqPrev(); });
$('#setForm').addEventListener('invalid', e => { const d = e.target.closest('details'); if (d) d.open = true; }, true);   // ช่องที่ผิดอยู่ในกล่องที่พับ ให้กางก่อน
$('#resetSet').onclick = async () => { if (!(await dropEdits('setForm'))) return; const s = await syncAll(); showSync(s); setForm(); resetSaid(s); };
$('#setForm').onsubmit = async e => {
  e.preventDefault();
  const res = $('#setRes');
  const rules = Object.fromEntries(Object.keys(RULES).map(k => [k, Math.max(RULE_MIN[k] ?? 0, Math.round(+SF('rule_' + k).value || 0))]));
  const over = Object.keys(rules).find(k => rules[k] > (RULE_MAX[k] ?? 1e6));
  if (over) SF('rule_' + over).closest('details').open = true;
  if (over) return res.innerHTML = note('bad', 'alert', `"${RULE_LABELS[over]}" ต้องไม่เกิน ${(RULE_MAX[over]).toLocaleString('th-TH')}`);
  const notice = { on: SF('noticeOn').checked, level: SF('noticeLevel').value === 'warn' ? 'warn' : 'info', text: cleanText(SF('noticeText').value, 300) || '' };
  if (notice.on && !notice.text) return res.innerHTML = note('bad', 'alert', 'กรุณากรอกข้อความประกาศ หรือนำเครื่องหมาย "แสดงประกาศ" ออก');
  if (heroUp.busy) return res.innerHTML = note('bad', 'alert', 'กำลังอัปโหลดภาพ กรุณารอให้เสร็จหรือกดยกเลิกการอัปโหลดก่อนเผยแพร่');
  const contact = { phone: cleanText(SF('phone').value, 40), office: cleanText(SF('office').value, 200) };
  if (!contact.phone || !contact.office) return res.innerHTML = note('bad', 'alert', 'กรุณากรอกหมายเลขโทรศัพท์และสำนักงาน');
  if (!cleanText(SF('brand').value, 40)) { SF('brand').focus(); return res.innerHTML = note('bad', 'alert', 'กรุณากรอกชื่อเว็บไซต์'); }
  const hero = heroVal(), faq = faqVal();
  if (!hero.t1) { SF('heroT1').focus(); return res.innerHTML = note('bad', 'alert', 'กรุณากรอกหัวข้อบรรทัดที่ 1 ของข้อความบนภาพหน้าแรก'); }
  const half = faq.findIndex(([q, a]) => !q || !a);
  if (half >= 0) { const r = $$('#faqRows .faqrow')[half]; r.closest('details').open = true; $(faq[half][0] ? 'textarea' : 'input', r).focus(); return res.innerHTML = note('bad', 'alert', `คำถามที่พบบ่อยข้อ ${half + 1} ยังกรอกไม่ครบ กรุณากรอกทั้งคำถามและคำตอบ หรือลบข้อนี้`); }
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…'); let fine = false; const end = busy(e.submitter, 'กำลังเผยแพร่');
  try {
    const now = setParts(), part = Object.fromEntries(Object.keys(now).filter(k => now[k] !== setBase[k]).map(k => [k, JSON.parse(now[k])]));
    if (!Object.keys(part).length) { setForm(); return res.innerHTML = note('', 'help', 'ยังไม่มีการแก้ไขข้อมูล จึงไม่มีรายการที่ต้องเผยแพร่'); }
    // เครื่องอื่นเผยแพร่ส่วนเดียวกันระหว่างที่แก้อยู่: ถามก่อนทับ
    let force = false;
    const send = () => saveConfig(() => {
      const live = partsNow(), hit = Object.keys(part).filter(k => JSON.stringify(live[k]) !== setBase[k]);
      if (hit.length && !force) throw Object.assign(new Error('SAME_PART'), { hit });
      return part;
    }, part.online ? `ตั้งค่าขั้นตอนออนไลน์: ${netText(part.online)}${Object.keys(part).length > 1 ? ' และแก้ไขข้อความหน้าเว็บไซต์' : ''}` : 'แก้ไขข้อความหน้าแรก ประกาศ คำถามที่พบบ่อย เงื่อนไข และข้อมูลติดต่อ');
    if (part.rules && part.rules.keepDays && (part.rules.keepDays < RULES.keepDays || !RULES.keepDays) && !(await ask({ title: `เก็บข้อมูลผู้เช่าเพียง ${part.rules.keepDays} วันหรือไม่?`, ok: 'ยืนยันใช้ค่านี้',
      body: 'ชื่อ หมายเลขโทรศัพท์ บันทึกภายใน และการสนทนาที่เก่ากว่านี้จะ<b>ถูกลบถาวร</b>ในครั้งถัดไปที่มีผู้เข้าสู่ระบบหรือมีคำขอใหม่ ควรดาวน์โหลดไฟล์สำรองก่อน' }))) return res.innerHTML = note('', 'alert', 'ยังไม่ได้เผยแพร่ ค่าที่แก้ไขไว้ยังอยู่ในแบบฟอร์มนี้');
    let info; try { info = await send(); }
    catch (err) {
      if (err.message !== 'SAME_PART') throw err;
      if (!(await askOver(err.hit.map(k => PART_NAMES[k]).join(', ')))) return res.innerHTML = note('', 'alert', 'ยังไม่ได้เผยแพร่ ข้อความที่แก้ไขไว้ยังอยู่ในแบบฟอร์มนี้');
      force = true; info = await send();
    }
    showSync(info);
    res.innerHTML = note('ok', 'ok', `เผยแพร่ขึ้น${CLOUD}แล้ว`); setForm(); render(); fine = true;
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
  finally { end(fine && 'สำเร็จ'); }
};

// ---------- ประวัติการแก้ไข (commit ของโฟลเดอร์ data) ----------
$('#loadHist').onclick = async () => {
  $('#hist').innerHTML = '<div role="status"><span class="sronly">กำลังโหลด…</span><i class="skel line"></i><i class="skel line s2"></i><i class="skel line s3"></i></div>';
  try {
    const r = await fetch(`${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}/commits?path=data&per_page=20&sha=${GITHUB.branch}`, { headers: ghHeaders(ghToken()), cache: 'no-store' });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const list = await r.json();
    $('#hist').innerHTML = list.length ? `<div class="scroll"><table><thead><tr><th>เวลา</th><th>รายการ</th><th>ผู้แก้ไข</th></tr></thead><tbody>${list.map(c =>
      `<tr><td>${esc(new Date(c.commit.author.date).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td>${esc(c.commit.message.split('\n')[0])}</td><td>${esc(c.author?.login || c.commit.author.name)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">ยังไม่มีประวัติ</p>';
  } catch (err) { $('#hist').innerHTML = note('bad', 'alert', 'โหลดประวัติไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- พิมพ์รายการเดินทางของวันที่เลือก (ใบงานหน้างาน) ----------
$('#printDay').onclick = () => {
  const rows = load().filter(q => covers(q, selDay) && q.st >= 0).sort((a, b) => b.st - a.st);   // รวมรถไป-กลับที่ยังอยู่ปลายทาง
  $('#dayPrint').innerHTML = `<div class="dayprint"><h2>รายการเดินทาง ${thDate(selDay)}</h2><p class="small">พิมพ์เมื่อ ${nowText()} · ${rows.length} รายการ</p>
    <table><thead><tr><th>เลขอ้างอิง</th><th>สถานะ</th><th>รถ</th><th>เส้นทาง</th><th>รูปแบบ</th><th>ผู้ติดต่อ</th><th>โทรศัพท์</th><th>คน</th><th>เวลาออกจริง</th><th>หมายเหตุ</th></tr></thead><tbody>
    ${rows.map(q => `<tr><td>${q.ref}</td><td>${statusName(q.st)}</td><td>${esc(CARS[q.car].name)}</td><td>${esc(routeName(q))}</td><td>${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${lastDay(q) !== q.date ? `<br>${q.date === selDay ? 'กลับ ' + thDate(lastDay(q)) : 'ออก ' + thDate(q.date) + ' (ยังไม่กลับ)'}` : ''}</td><td>${esc(q.name || '-')}${q.org ? '<br>' + esc(q.org) : ''}</td><td>${esc(q.phone || '-')}</td><td>${q.people || '-'}</td><td class="blank"></td><td class="blank"></td></tr>`).join('') || '<tr><td colspan="10">ไม่มีรายการ</td></tr>'}
    </tbody></table></div>`;
  printEl($('#dayPrint .dayprint'), 'รายการเดินทาง', thDate(selDay));
};

// ---------- รายงาน: หน้า "สถิติและพยากรณ์" อยู่ที่ js/stats.js ----------
const BACKUP_KEY = 'charterBackupAt';
const backupNote = () => { let t = ''; try { t = localStorage.getItem(BACKUP_KEY) || ''; } catch {} const n = t ? Math.floor((Date.now() - new Date(t)) / 864e5) : null;
  $('#backupAt').innerHTML = n === null ? 'ยังไม่เคยสำรองข้อมูลจากเครื่องนี้' : `สำรองข้อมูลจากเครื่องนี้ล่าสุด ${dateTime(t)}${n >= 7 ? ' · <b>เกิน 7 วันแล้ว</b>' : ''}`; };
$('#backupRun').onclick = async e => {
  const b = e.currentTarget, res = $('#backupRes'); b.disabled = true; res.innerHTML = `<div class="upcard go">${CLOUD_ART('down')}<h4 class="uptitle">กำลังสำรองข้อมูล</h4>${progBar('ความคืบหน้าการสำรองข้อมูล')}<p class="upmeta">กำลังอ่านข้อมูลทุกตาราง</p></div>`;
  try {
    // เครื่องหมาย $ เขียนเป็น \u0024 (ค่าเดิมทุกประการ): ข้อความที่คนนอกพิมพ์จึงปิดเครื่องหมายคำพูดของไฟล์กู้คืนแล้วแทรกคำสั่ง SQL ไม่ได้
    const d = await sbBackup((n, all, rows) => { progSet(res, n / all * 100); $('.upmeta', res).textContent = `ตารางที่ ${n + 1} จาก ${all} · อ่านแล้ว ${rows.toLocaleString('th-TH')} แถว`; }), a = document.createElement('a'), n = Object.values(d.tables).reduce((s, t) => s + t.length, 0);
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d).replace(/\$/g, '\\u0024')], { type: 'application/json' })); a.download = `สำรองข้อมูล-${iso(today())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    try { localStorage.setItem(BACKUP_KEY, d.made); } catch {}
    res.innerHTML = note('ok', 'ok', `จัดทำไฟล์สำรองแล้ว ${n.toLocaleString('th-TH')} แถว จาก ${Object.keys(d.tables).length} ตาราง <b>ไฟล์นี้มีชื่อและหมายเลขโทรศัพท์ของผู้เช่า</b> กรุณาเก็บไว้ในที่ส่วนตัวและห้ามอัปโหลดขึ้น GitHub`);
    sbLog('สำรองข้อมูลทั้งหมดเป็นไฟล์'); backupNote();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'สำรองข้อมูลไม่สำเร็จ: ' + esc(err.message)); }
  finally { b.disabled = false; icons(res); }
};
const csvPhone = p => /^0\d{8,9}$/.test(p || '') ? p.replace(/^(02|0\d\d)(\d{3})(\d+)$/, '$1-$2-$3') : p;   // มีขีด Excel จึงไม่ตัดเลข 0 หน้า
$('#csv').onclick = () => {
  const head = ['เลขอ้างอิง', 'สถานะ', 'ชื่อ', 'หน่วยงาน', 'หมายเลขโทรศัพท์', 'รถ', 'ต้นทาง', 'ปลายทาง', 'วันเดินทาง', 'วันกลับ', 'รูปแบบ', 'ผู้เดินทาง', 'ค่าเช่า', 'ออกเมื่อ', `อยู่ใน${CLOUD}`.trim()];
  const rows = load().filter(q => q.st != null).map(q => [q.ref, isFake(q) ? 'คำขอไม่จริง' : statusName(q.st), q.name, q.org, csvPhone(q.phone),
    CARS[q.car].name, oriName(q), destName(q), q.date, q.trip ? lastDay(q) : '', q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว', q.people, q.price, q.made, q.pub ? 'ใช่' : 'ไม่']);
  csvDownload(`คำขอเช่ารถ-${iso(today())}.csv`, head, rows);
};
$('#seed').onclick = () => {
  const base = firstBookable();
  const stations = ['อยุธยา', 'หัวหิน', 'กาญจนบุรี', 'เชียงใหม่', 'ขอนแก่น', 'พัทยา', 'หนองคาย', 'ปากช่อง'];
  SAMPLE.forEach(([name, org], k) => {
    const list = load(), car = k % 3 === 2 ? 2 : k % 2, trip = k % 2;
    const stn = (stationOf(stations[k]) || shownStations()[k])?.name || '';
    const ori = ['กรุงเทพ', 'กรุงเทพ', 'ธนบุรี', 'นครสวรรค์', 'กรุงเทพ', 'กรุงเทพอภิวัฒน์', 'กรุงเทพ', 'กรุงเทพ'][k];   // ต้นทาง (ส่วนใหญ่กรุงเทพ)
    const date = iso(addDays(base, 2 + k * 4)), st = [0, 1, 2, 3, 0, 1, -1, 0][k];
    const back = trip && k % 4 === 1 ? iso(addDays(toDate(date), 2)) : undefined;   // บางรายการไป-กลับคนละวัน
    if (st >= 1 && freeSpan(car, date, back || date).left <= 0) return;
    const log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
    for (let s = 1; s <= st; s++) log.push({ t: nowText(), st: s, by: STAFF });
    if (st < 0) log.push({ t: nowText(), st, by: STAFF });
    const q = { ref: newRef(), made: nowText(), st, name, org, phone: samplePhone(k), demo: true,
      people: 20 + k * 5, car, dest: destCode(stn), stn, ori, trip, date, ...(back ? { back } : {}), rateVersion: SITE.rateVersion, log };
    save([...list, { ...q, price: priceOf(q) ?? 0 }]);
  });
  view = new Date(base); view.setDate(1);
  render(); toast(`สร้างข้อมูลตัวอย่างในเครื่องนี้แล้ว (ไม่ส่งขึ้น${CLOUD})`);
};
$('#wipe').onclick = async () => { const pend = load().filter(q => q.st != null && !q.pub && !isSample(q)).length; if (await ask({ title: 'ล้างคำขอในเครื่องนี้ทั้งหมดหรือไม่?', hold: true, ok: 'ล้างในเครื่องนี้', body: pend ? `มี ${pend} คำขอที่ยังไม่ได้ส่งขึ้น${CLOUD} ซึ่งจะสูญหายถาวรหากล้าง (ข้อมูลที่อยู่ใน${CLOUD}แล้วไม่ถูกลบ)` : `ข้อมูลใน${CLOUD}ไม่ถูกลบ` })) { save([]); refresh(); } };

// ---------- ศูนย์แจ้งเตือน (คำนวณจากคิว ปฏิทิน และผลประเมิน) ----------
const ALERT_CATS = [['', 'ทั้งหมด'], ['urgent', 'ด่วน'], ['request', 'คำขอ'], ['calendar', 'ปฏิทิน 7 วัน'], ['rating', 'ความพึงพอใจ'], ['system', 'ระบบ']];
let alertCat = '', ALERTS = [], seen = new Set();
try { seen = new Set(JSON.parse(localStorage.getItem('charterSeenAlerts')) || []); } catch {}
const saveSeen = () => { try { localStorage.setItem('charterSeenAlerts', JSON.stringify([...seen].slice(-2000))); } catch {} };
function alertItems() {
  const out = [], now = iso(today()), add = (id, cat, level, icon, title, detail, act) => out.push({ id, cat, level, icon, title, detail, act });
  const who = q => q.org || q.name || '';
  load().filter(q => q.st != null).forEach(q => {
    const ref = q.ref, C = CARS[q.car], dl = submitDeadline(q.date), last = lastDay(q), n = daysTo(q.date), go = { ref };
    const info = `${C.name} · ${rangeText(q.date, last)}${who(q) ? ' · ' + who(q) : ''}`;
    if (q.st === 0) {
      const f = freeSpan(q.car, q.date, last, ref);
      if (q.date <= now) add('gone0:' + ref, 'urgent', 'bad', 'alert', `${ref} ${q.date === now ? 'ถึงวันเดินทาง' : 'พ้นวันเดินทาง'}แล้ว แต่ยังรอยืนยัน`, `${info} — ควรปฏิเสธเพื่อปิดคำขอ`, go);
      else if (dl < now) add('late0:' + ref, 'urgent', 'bad', 'alert', `${ref} พ้นกำหนดยื่นหนังสือแล้ว แต่ยังรอยืนยัน`, `${info} · กำหนดยื่น ${thDate(dl)} — ติดต่อผู้เช่าหรือปฏิเสธ`, go);
      else if (canOffer(q)) add('open0:' + ref, 'urgent', 'bad', 'phone', `${ref} มีรถว่างแล้ว (คิวสำรอง ลำดับที่ 1)`, `${info} — ติดต่อผู้เช่า แล้วกด "เสนอคิวแล้ว" ผู้เช่าตอบกลับภายใน ${thDate(offerBy())}`, go);
      else if (q.wait) add('wait0:' + ref, 'request', 'info', 'clock', `${ref} อยู่ในคิวสำรอง ลำดับที่ ${queueSpot(q).no}`, info, go);
      else if (f.left <= 0) add('full0:' + ref, 'urgent', 'bad', f.closed ? 'wrench' : 'calendar', `${ref} ยืนยันไม่ได้ เพราะ${f.closed ? 'ปิดรถ' : 'คิวเต็ม'}วันที่ ${thDate(f.day)}`, `${info} — สอบถามผู้เช่าว่าจะรอคิวสำรองหรือเลือกวันอื่น`, go);
      else if (replyLate(q)) add('slow0:' + ref, 'urgent', 'bad', 'clock', `คำขอ ${ref} รอตอบเกินกำหนด`, `${info} · ส่งเมื่อ ${thDate(iso(new Date(q.at)))} ควรตอบภายใน ${thDate(iso(replyBy(q)))} · ยื่นหนังสือภายใน ${thDate(dl)}`, go);
      else add('new:' + ref, 'request', 'warn', 'inbox', `คำขอใหม่ ${ref} รอยืนยัน`, `${info} · ${baht(q.price)} · ยื่นหนังสือภายใน ${thDate(dl)}`, go);
      if (q.date > now && priceOf(q) !== q.price && !priceAdj(q)) add('price:' + ref, 'request', 'warn', 'tag', `${ref} ราคาไม่ตรงตารางอัตรา`, `ในคำขอ ${baht(q.price)} — กรุณาตรวจสอบก่อนยืนยัน`, go);
    }
    if (q.st === 1 && dl < now && q.date >= now) add('late1:' + ref, 'urgent', 'bad', 'file', `${ref} พ้นกำหนดยื่นหนังสือและมัดจำ`, `${info} · กำหนด ${thDate(dl)}`, go);
    if ((q.st === 1 || q.st === 2) && last >= now && n <= 3) add('pay:' + ref, 'urgent', 'bad', 'baht', `${ref} ${n < 0 ? 'กำลังเดินทาง' : n === 0 ? 'เดินทางวันนี้' : `เดินทางในอีก ${n} วัน`} แต่ยังชำระไม่ครบ`, `${info} · สถานะ: ${statusName(q.st)}`, go);
    { const t = netTodo(q); if (t && t[0] && last >= now) add(`net:${ref}:${q.ask || q.st}`, 'request', 'warn', q.ask ? 'send' : 'file', `${ref} ${t[1]}`, info, go); }
    if (payOwed(q) && last >= now) add('owed:' + ref, 'request', 'warn', 'baht', `${ref} ค้างชำระส่วนต่าง ${baht(payOwed(q))}`, `${info} · ราคาเพิ่มหลังชำระครบ`, go);
    if (payLate(q) && last >= now && n > 3) add('due2:' + ref, 'request', 'warn', 'baht', `${ref} พ้นกำหนดชำระค่าเช่าครบ`, `${info} · ควรครบภายใน ${thDate(payBy(q))}`, go);
    if ((q.st === 1 || q.st === 2) && last < now) add('gone1:' + ref, 'request', 'warn', 'alert', `${ref} พ้นวันเดินทางแล้ว แต่${q.st === 1 ? 'ยังไม่ได้รับหนังสือและมัดจำ' : 'ยังชำระไม่ครบ'}`, `${info} — ตรวจสอบกับผู้เช่าว่าได้เดินทางหรือไม่ หากไม่ได้เดินทางให้กด "ยกเลิกคิว"`, go);
    if (q.st === 3 && last < now) add('done:' + ref, 'request', 'warn', 'ok', `${ref} เดินทางแล้ว รอปิดงาน`, `${info} — เปลี่ยนเป็น "เดินทางเสร็จสิ้น" แล้วส่งแบบประเมินให้ผู้เช่า`, go);
    if (q.st >= 1 && q.st <= 3 && last >= now && tripDays(q).some(d => used(q.car, d) > capOn(q.car, d)))
      add('clash:' + ref, 'urgent', 'bad', 'wrench', `${ref} ตรงกับวันปิดรถ`, `${info} — รถไม่เพียงพอในบางวัน กรุณาติดต่อผู้เช่าหรือแก้ไขวันปิดรถ`, go);
    if (q.st >= 1 && q.st <= 3 && q.date >= now && n <= 7) add('trip:' + ref, 'calendar', 'info', 'train', `${ref} ออกเดินทาง${whenText(q.date)}`, info, { day: q.date });
  });
  // งานที่รอฝ่ายของบัญชีนี้ (ฝ่ายรับเรื่องแจ้งผ่าน netTodo ด้านบนแล้ว)
  if (ONLINE.units && sbProfile?.units?.length) load().filter(q => unitOpen(q) && q.step !== 'fix' && sbProfile.units.includes(unitOf(q))).forEach(q =>
    add(`unit:${q.ref}:${q.step}`, 'request', 'warn', 'swap', `${q.ref} รอ${unitName(unitOf(q))}${UNIT_STEP[q.step][1]}`, `${CARS[q.car].name} · ${rangeText(q.date, lastDay(q))} · ${waitText(q)}`, { unit: q.ref }));
  telGroups().filter(l => l.length > 2).forEach(l => add(`dup:${l[0]}:${l.length}`, 'request', 'warn', 'phone', `หมายเลขโทรศัพท์เดียวกันมีคำขอรอยืนยัน ${l.length} รายการ`, `${l.slice(0, 5).join(', ')}${l.length > 5 ? ' และรายการอื่น' : ''} — กรุณาโทรศัพท์ตรวจสอบก่อนพิจารณา`, { ref: l[0] }));
  if (SB_ON && isAdmin() && sbSchema !== null && sbSchema < SCHEMA_VER)
    add('schema:' + SCHEMA_VER, 'request', 'warn', 'alert', 'ฐานข้อมูลยังเป็นรุ่นเก่า บางส่วนยังใช้งานไม่ได้', (sbSchema >= 20261229 ? 'การแยกงานตามฝ่ายและใบเสนอราคา' : sbSchema >= 20261228 ? 'การยื่นหนังสือออนไลน์ การชำระเงินทดลอง และการส่งอีเมล' : sbSchema >= 20261227 ? 'การบันทึกผู้โทรศัพท์ยืนยัน คิวสำรอง และคำขอไม่จริง' : sbSchema >= 20261225 ? 'การบันทึกการจัดหน้าภาพรวมแยกตามบัญชี' : 'การแก้ไขสถานะที่กดผิด การยืนยันหมายเลขโทรศัพท์ก่อนประเมิน และการลบข้อมูลตามอายุ') + ' จะใช้งานได้หลังรัน supabase/schema.sql รุ่นใหม่ (กรุณาสำรองข้อมูลก่อน)', { tab: 'sb', sv: 'check' });
  if (SB_ON && isAdmin() && STAFF_LIST.some(x => x.is_me && x.role === 'admin' && x.mfa === false))
    add('mfa', 'calendar', 'info', 'shield', 'แนะนำให้เปิดการยืนยันตัวตนสองขั้น', 'บัญชีผู้ดูแลระบบเห็นชื่อและหมายเลขโทรศัพท์ของผู้เช่าทั้งหมด เปิดใช้งานได้ที่ บัญชีของท่าน โดยใช้เวลาไม่กี่นาที', { tab: 'sb', sv: 'me' });
  (typeof CHATS !== 'undefined' && CHATS || []).filter(c => !c.closed && chatUnread(c)).forEach(c =>
    add('chat:' + c.id, 'request', 'warn', 'send', `ข้อความใหม่จาก ${c.name || 'ผู้เช่า (ไม่ระบุชื่อ)'}`, `${c.ref ? c.ref + ' · ' : ''}${c.topic || 'การสนทนากับผู้เช่า'} · ${chatTime(c.last_customer_at)}`, { chat: c.id }));
  const in7 = iso(addDays(today(), 7));
  CLOSURES.forEach(c => { if (c.to >= now && c.from <= in7) add('closure:' + c.id, 'calendar', 'info', 'wrench', `ปิด ${CARS[c.car].name}${c.from <= now ? ' (กำลังปิดอยู่)' : ' ' + whenText(c.from)}`, `${rangeText(c.from, c.to)}${c.note ? ' · ' + c.note : ''}`, { day: c.from > now ? c.from : now }); });
  EVENTS.forEach(e => {
    if (isNoteEv(e)) return;
    if (isFollowEv(e)) {   // นัดติดตามคำขอ: ถึงกำหนดแล้ว = เรื่องที่ต้องทำ
      const r = evRef(e).ref, late = e.starts < now;
      if (e.starts <= now) add('fu:' + e.id, late ? 'urgent' : 'request', late ? 'bad' : 'warn', 'bell', `${late ? 'พ้นกำหนดติดตาม' : 'ถึงกำหนดติดตาม'} ${r}`, `${e.note || 'ไม่มีรายละเอียด'} · กำหนดนัด ${thDate(e.starts)}`, { note: r });
      else if (e.starts <= in7) add('ev:' + e.id, 'calendar', 'info', 'bell', `ติดตาม ${r} (${whenText(e.starts)})`, e.note || thDate(e.starts), { note: r });
      return;
    }
    if (e.ends >= now && e.starts <= in7) add('ev:' + e.id, 'calendar', 'info', EV_TYPES[e.kind].icon, `${e.title} (${whenText(e.starts > now ? e.starts : now)})`, `${EV_TYPES[e.kind].name} · ${rangeText(e.starts, e.ends)}`, { day: e.starts > now ? e.starts : now });
  });
  const ago30 = Date.now() - 30 * 864e5;
  (RATINGS || []).forEach(r => {
    if (new Date(r.created_at) < ago30) return;
    if (r.overall <= 2) add('rate:' + r.ref, 'rating', 'bad', 'star', `${r.ref} ให้คะแนนความพึงพอใจ ${r.overall}/5 (${RATING_WORDS[r.overall]})`, r.comment || 'ไม่มีความคิดเห็น', { ref: r.ref });
    else add('rate:' + r.ref, 'rating', 'info', 'star', `ผลประเมินใหม่ ${r.ref}: ${r.overall}/5${revWait(r) ? ' · มีความคิดเห็นรอตรวจ' : ''}`, r.comment || 'ไม่มีความคิดเห็น', { tab: 'ratings' });
  });
  // รายการวันหยุดใกล้หมด: คำขอที่เดินทางอีก 90 วันข้างหน้าตกปีที่ยังไม่มีวันหยุดรายปีเลย = วันทำการและกำหนดยื่นหนังสือจะคลาดเคลื่อน
  const hy = String(addDays(today(), 90).getFullYear());
  if (![...HOLIDAYS.yearly, ...HOLIDAYS.extra].some(d => d.startsWith(hy)))
    add('sys:holiday:' + hy, 'system', 'warn', 'calendar', `ยังไม่มีวันหยุดของปี ${+hy + 543}`, 'กรอกวันสำคัญทางพุทธศาสนา วันชดเชย และวันหยุดพิเศษ มิฉะนั้นกำหนดยื่นหนังสือจะคลาดเคลื่อน', { tab: 'rates' });
  // รถที่มีอัตราค่าเช่าแล้วแต่ยังไม่ใส่จำนวนที่นั่ง = ระบบเช็กที่นั่งต่อคนและคำนวณราคาต่อคนให้ลูกค้าไม่ได้
  const noSeat = CARS.filter(C => startPrice(C) != null && !C.seats).map(C => C.name);
  if (noSeat.length) add('sys:seats:' + noSeat.join(','), 'system', 'warn', 'train', `ยังไม่ได้ระบุจำนวนที่นั่งของ ${noSeat.length} ชนิดรถ`, `${noSeat.slice(0, 3).join(', ')}${noSeat.length > 3 ? ' ฯลฯ' : ''} — กรุณากรอกจำนวนที่นั่งในหน้า "จัดการรถ" เพื่อให้ลูกค้าเห็นราคาต่อคนและระบบแจ้งเตือนเมื่อที่นั่งไม่เพียงพอ`, { tab: 'fleet' });
  if (lastSync.source === 'sberr') add('sys:db', 'system', 'bad', 'cloud', 'เชื่อมต่อฐานข้อมูลไม่ได้', `${lastSync.err} — ข้อมูลที่แสดงอาจไม่ใช่ข้อมูลล่าสุด`, { tab: 'sb', sv: 'check' });
  if (!canWrite()) add('sys:login', 'system', 'warn', 'shield', SB_ON ? 'ยังไม่ได้เข้าสู่ระบบเจ้าหน้าที่' : 'ยังไม่ได้เชื่อมต่อ GitHub', SB_ON ? 'ไม่สามารถยืนยันคิวและแก้ไขข้อมูลได้ ชื่อและหมายเลขโทรศัพท์ของผู้เช่าถูกซ่อน' : 'การแก้ไขจะอยู่ในเครื่องนี้เท่านั้น', { tab: SB_ON ? 'sb' : 'github' });
  if (eventsErr) add('sys:events', 'system', 'warn', 'calendar', 'ปฏิทินงานยังใช้งานไม่ได้', `${eventsErr} — ให้ผู้ดูแลระบบกด "เริ่มตรวจสอบ" ในหน้า เจ้าหน้าที่และระบบ`, { tab: 'sb', sv: 'check' });
  if (ratingsErr && SB_ON && sbStaff) add('sys:ratings', 'system', 'warn', 'star', 'ยังโหลดผลประเมินไม่ได้', `${ratingsErr} — ให้ผู้ดูแลระบบกด "เริ่มตรวจสอบ" ในหน้า เจ้าหน้าที่และระบบ`, { tab: 'sb', sv: 'check' });
  const rank = { bad: 0, warn: 1, info: 2 };
  return out.sort((x, y) => rank[x.level] - rank[y.level]);
}
let bellN;
function setBell(n) {   // กระดิ่งแถบบน: สั่น 1 ครั้งเมื่อมีเรื่องใหม่
  if (bellN !== undefined && n > bellN && !calm()) $('#bellBtn .ic')?.animate([0, -14, 11, -7, 0].map(d => ({ transform: `rotate(${d}deg)` })), { duration: 480, easing: 'ease-out' });
  bellN = n; $('#bellDot').hidden = !n;
}
function alerts() {
  ALERTS = alertItems();
  todayCard(load(), iso(today()));
  const unseen = ALERTS.filter(a => a.level !== 'info' && !seen.has(a.id)).length;
  setCount($('#cAlerts'), unseen); setBell(unseen); $('#bellBtn').setAttribute('aria-label', unseen ? `การแจ้งเตือน ยังไม่ได้อ่าน ${unseen} เรื่อง` : 'การแจ้งเตือน');
  $('#cAlerts').classList.toggle('hot', ALERTS.some(a => a.level === 'bad' && !seen.has(a.id)));   // สีแดงเฉพาะเมื่อมีเรื่องด่วน
  $('#alertTabs').innerHTML = ALERT_CATS.map(([k, t]) => {
    const n = ALERTS.filter(a => !k || a.cat === k).length;
    return `<button type="button" class="tabbtn" data-cat="${k}" aria-pressed="${alertCat === k}">${t}${n ? ` <b>${n}</b>` : ''}</button>`;
  }).join('');
  const list = ALERTS.filter(a => !alertCat || a.cat === alertCat);
  $('#swipeTip').hidden = !list.some(a => a.level !== 'info' && !seen.has(a.id));
  $('#alertList').innerHTML = list.length ? list.map((a, i) => {
      const un = a.level !== 'info' && !seen.has(a.id), n = ALERTS.indexOf(a), btn = `<button type="button" class="alert ${a.level} ${un ? 'unseen' : ''}" data-alert="${n}">
      <span class="dot">${ic(a.icon, 18)}</span><span style="flex:1;min-width:0"><b>${esc(a.title)}</b><br><span class="small muted">${esc(a.detail)}</span></span>
      <span class="small go">เปิดดู ${ic('arrow', 14)}</span></button>`;
      const row = un ? `<div class="swipe">${btn}<div class="swacts"><button type="button" class="swbtn" data-alread="${n}" aria-label="ทำเครื่องหมายว่าอ่านแล้ว ${esc(a.title)}">${ic('ok', 20)} อ่านแล้ว</button></div></div>` : btn;
      return a.act.chat ? `<div class="alertrow">${row}<div class="alertacts"><button type="button" class="btn small line" data-alchatclose="${esc(a.act.chat)}">ปิดสนทนา</button><button type="button" class="btn small danger" data-alchatdel="${esc(a.act.chat)}">ลบสนทนา</button></div></div>` : row;
    }).join('')
    : `<div class="card" style="text-align:center"><p style="margin:0">${ic('ok', 32)}</p><p class="muted">ไม่มีเรื่องที่ต้องดำเนินการ${alertCat ? 'ในหมวดนี้' : ''}</p></div>`;
}
$('#alertTabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { alertCat = b.dataset.cat; alerts(); } };
function openAlert(i) {
  const a = ALERTS[+i]; if (!a) return;
  seen.add(a.id); saveSeen(); alerts();
  if (a.act.chat) { show('chat'); chatOpen(a.act.chat); return; }
  if (a.act.unit) { show('unit'); openUnit(a.act.unit); return; }
  if (a.act.note) openNotes(a.act.note); else if (a.act.ref) openRef(a.act.ref); else if (a.act.day) goDay(a.act.day); else if (a.act.tab) { show(a.act.tab); if (a.act.sv) svShow(a.act.sv); }
}
$('#alertList').onclick = e => {
  const rd = e.target.closest('[data-alread]'); if (rd) { const a = ALERTS[+rd.dataset.alread]; if (a) { seen.add(a.id); saveSeen(); alerts(); $(`#alertList [data-alert="${rd.dataset.alread}"]`)?.focus({ preventScroll: true }); copied(null, 'ทำเครื่องหมายว่าอ่านแล้ว'); } return; }
  const cl = e.target.closest('[data-alchatclose]'); if (cl) return chatSetClosed(cl.dataset.alchatclose, true);
  const de = e.target.closest('[data-alchatdel]'); if (de) return chatDelete(de.dataset.alchatdel);
  const b = e.target.closest('[data-alert]'); if (b) openAlert(b.dataset.alert);
};
$('#todayList').onclick = e => { const b = e.target.closest('[data-alert]'); if (b) openAlert(b.dataset.alert); };
$('#todayAll').onclick = () => show('alerts');
$('#alertsRead').onclick = () => { ALERTS.forEach(a => seen.add(a.id)); saveSeen(); alerts(); toast('ทำเครื่องหมายว่าอ่านแล้ว'); };

// ---------- ความพึงพอใจ ----------
let RATINGS = null, ratingsErr = '';
// ปุ่ม "โหลดใหม่": สำเร็จ = บอกที่ปุ่ม (ไม่มีข้อความลอยทับข้อมูล) · ไม่สำเร็จ = ข้อความแจ้ง 1 กล่อง
const reloaded = (b, err) => err ? toast('โหลดข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง', true, 'reload') : (toastOff('reload'), copied(b, 'ข้อมูลล่าสุดแล้ว'));
async function loadRatings() {
  if (!SB_ON || !sbStaff) { RATINGS = null; ratingsErr = ''; return; }
  try { RATINGS = await withTimeout(sbRatings(), 12000); ratingsErr = ''; }
  catch (e) { RATINGS = null; ratingsErr = e.message; }
}
const avg = a => a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0;
const sdOf = a => { const m = avg(a); return a.length > 1 ? Math.sqrt(a.reduce((s, n) => s + (n - m) ** 2, 0) / (a.length - 1)) : null; };   // ส่วนเบี่ยงเบนมาตรฐานของกลุ่มตัวอย่าง (หารด้วย n − 1)
const fix2 = n => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const outOf5 = s => `<b class="nw">${s.length ? `${fix2(avg(s))} / 5` : '–'}</b>`;
const fix1 = n => n.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// ความคิดเห็นในหน้ารีวิวของลูกค้า: pub = ผู้เช่ายินยอม · shown = ผู้ดูแลระบบให้แสดง (ว่าง = รอตรวจ)
const revWait = r => r.pub === true && !!r.comment && r.checked !== false && r.shown == null;
function revState(r) {
  if (r.pub == null || !r.comment) return '';
  if (!r.pub) return '<br><span class="small muted">ผู้เช่าไม่ได้ยินยอมหรือถอนความยินยอมให้แสดงความคิดเห็นในหน้ารีวิว</span>';
  const [cls, t] = r.shown == null ? ['warn', 'รอตรวจก่อนแสดง'] : r.shown ? ['ok', 'แสดงในหน้ารีวิว'] : ['muted', 'ไม่แสดงในหน้ารีวิว'], btn = (on, l) => `<button type="button" class="btn small line" data-rev="${esc(r.ref)}" data-on="${on}" aria-label="${l}ความคิดเห็นของ ${esc(r.ref)} ในหน้ารีวิว">${l}</button>`;
  return `<div class="revact"><span class="badge ${cls}">${t}</span>${isAdmin() ? (r.shown ? '' : btn(1, 'แสดง')) + (r.shown === false ? '' : btn(0, 'ไม่แสดง')) + `<button type="button" class="btn small line" data-revoff="${esc(r.ref)}" aria-label="ถอนความยินยอม ความคิดเห็นของ ${esc(r.ref)}">ถอนความยินยอม</button>` : ''}</div>`;
}
function ratingsView() {
  const off = !SB_ON ? 'แบบประเมินความพึงพอใจใช้งานได้เมื่อเชื่อมต่อฐานข้อมูล Supabase (ผู้เช่าประเมินในหน้าติดตามสถานะหลังเดินทางเสร็จสิ้น)'
    : !sbStaff ? 'เข้าสู่ระบบเจ้าหน้าที่ (เมนู เจ้าหน้าที่และระบบ) เพื่อดูผลประเมิน' : ratingsErr ? `โหลดผลประเมินไม่สำเร็จ: ${ratingsErr} — หากเพิ่งปรับปรุงเว็บไซต์ กรุณารัน supabase/schema.sql ใหม่ทั้งไฟล์` : '';
  const few = !off && RATINGS?.length && RATINGS.length < 10, old = off ? 0 : (RATINGS || []).filter(r => r.checked === false).length;
  $('#rtNote').innerHTML = !off && (few || old) ? note('', 'help', [few ? `มีผู้ตอบ ${RATINGS.length} ราย น้อยกว่า 10 ราย ใช้ดูแนวโน้มได้ แต่ยังไม่ควรสรุปเป็นตัวเลขของผู้เช่าทั้งหมด` : '', old ? `${old} รายการส่งก่อนมีการยืนยันหมายเลขโทรศัพท์ จึงไม่สามารถยืนยันได้ว่าเป็นผู้เช่าจริง` : ''].filter(Boolean).join('<br>')) : off ? note(ratingsErr ? 'bad' : 'info', ratingsErr ? 'alert' : 'help', esc(off)) : '';
  $('#rtBody').hidden = !!off || !RATINGS;
  if (off || !RATINGS) return;
  const R = RATINGS, byRef = new Map(load().map(q => [q.ref, q]));
  $('#rtStats').hidden = $('#rtGrid').hidden = $('#rtCsv').hidden = !R.length;
  const done = load().filter(q => q.st === 4).length;
  $('#rtStats').innerHTML = [
    ['users', 'ผู้ประเมิน', `${R.length} ราย`],
    ['star', 'คะแนนรวมเฉลี่ย', R.length ? `${fix2(avg(R.map(r => r.overall)))} / 5` : '–', sdOf(R.map(r => r.overall)) == null ? '' : `SD ${fix2(sdOf(R.map(r => r.overall)))}`],
    ['ok', 'พอใจถึงพอใจมาก (4–5)', R.length ? Math.round(R.filter(r => r.overall >= 4).length / R.length * 100) + '%' : '–', `${R.filter(r => r.overall >= 4).length} จาก ${R.length} ราย`],
    ['inbox', 'อัตราการตอบแบบประเมิน', done ? Math.min(100, Math.round(R.length / done * 100)) + '%' : '–', done ? `${R.length} จาก ${done} งานที่ปิดแล้ว` : ''],
  ].map(([i, t, n, d]) => `<div class="card"><span class="ib">${ic(i)}</span><span class="sl">${t}</span><strong>${n}</strong>${d ? `<small class="sd">${d}</small>` : ''}</div>`).join('');
  $('#rtAspects').innerHTML = RATING_ASPECTS.map((a, k) => {
    const s = R.map(r => r.scores?.[k]).filter(n => Number.isInteger(n));
    return bar(`${esc(a)} <span class="small muted nw">(${s.length} คน${sdOf(s) == null ? '' : ` · SD ${fix2(sdOf(s))}`})</span>`, s.length ? avg(s) : 0, 5, s.length && avg(s) < 3 ? 'var(--bad)' : 'var(--brand)', '', outOf5(s));
  }).join('');
  $('#rtCars').innerHTML = CARS.map((c, i) => {
    const s = R.filter(r => byRef.get(r.ref)?.car === i).map(r => r.overall);
    return s.length ? bar(`${esc(c.name)} <span class="small muted nw">(${s.length} คน)</span>`, avg(s), 5, 'var(--brand)', '', outOf5(s)) : '';
  }).join('') || '<p class="muted">ยังไม่มีข้อมูล</p>';
  const maxN = Math.max(1, ...[5, 4, 3, 2, 1].map(k => R.filter(r => r.overall === k).length));
  $('#rtDist').innerHTML = [5, 4, 3, 2, 1].map(k => bar(`${stars(k)} ${RATING_WORDS[k]}`, R.filter(r => r.overall === k).length, maxN, 'var(--brand)', ' คน')).join('');
  const wait = R.filter(revWait);
  if (wait.length) $('#rtNote').innerHTML += note('warn', 'star', `<b>มีความคิดเห็นรอตรวจก่อนแสดงในหน้ารีวิว ${wait.length} รายการ</b><br>${isAdmin() ? 'ไม่แสดงเฉพาะข้อความที่มีข้อมูลส่วนบุคคล คำไม่สุภาพ หรือไม่เกี่ยวกับการเช่า คะแนนยังนับรวมทุกราย' : 'ผู้ดูแลระบบเป็นผู้ตรวจและเลือกแสดง'}`);
  $('#rtList').innerHTML = R.length ? [...wait, ...R.filter(r => !revWait(r))].slice(0, 50).map(r => {
    const q = byRef.get(r.ref);
    return `<div class="evrow" style="--c:${r.overall >= 4 ? 'var(--ok)' : r.overall === 3 ? '#D97706' : 'var(--bad)'}">
      <span class="stars" aria-label="${r.overall} จาก 5">${stars(r.overall)}</span>
      <div style="flex:1;min-width:0"><b>${r.overall}/5 ${RATING_WORDS[r.overall]}</b> · <span class="small muted">${esc(new Date(r.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}${q ? ' · ' + esc(CARS[q.car].name) + ' · เดินทาง ' + thDate(q.date) : ''}</span>
        ${r.comment ? `<br>“${esc(r.comment)}”` : '<br><span class="small muted">ไม่มีความคิดเห็น</span>'}${revState(r)}</div>
      <button type="button" class="btn small line" data-rref="${r.ref}">${r.ref}</button></div>`;
  }).join('') : '<p class="muted">ยังไม่มีผู้ประเมิน · เมื่อปิดงานแล้ว กดปุ่ม "ลิงก์แบบประเมิน" ที่คำขอนั้นในหน้าคำขอเช่ารถ แล้วส่งให้ผู้เช่า</p>';
}
$('#rtList').onclick = async e => {
  const b = e.target.closest('[data-rref]'), v = e.target.closest('[data-rev]'), w = e.target.closest('[data-revoff]'); if (b) return openRef(b.dataset.rref);
  if (w) {
    const ref = w.dataset.revoff;
    if (!(await ask({ title: 'บันทึกว่าผู้เช่าถอนความยินยอมหรือไม่?', ok: 'บันทึกการถอนความยินยอม', body: `ความคิดเห็นของ ${esc(ref)} จะไม่แสดงในหน้ารีวิวอีก และเปิดกลับไม่ได้ ส่วนคะแนนยังนับรวม` }))) return;
    $$(`#rtList [data-rev="${ref}"], #rtList [data-revoff="${ref}"]`).forEach(x => x.disabled = true);
    try { await withTimeout(sbWithdrawReview(ref), 12000); const r = RATINGS?.find(x => x.ref === ref); if (r) r.pub = r.shown = false; toast('บันทึกการถอนความยินยอมแล้ว'); }
    catch (err) { toast('บันทึกไม่สำเร็จ: ' + err.message, true); }
    ratingsView(); alerts(); $(`#rtList [data-rref="${ref}"]`)?.focus({ preventScroll: true }); return;
  }
  if (!v) return;
  const ref = v.dataset.rev, show = v.dataset.on === '1'; $$(`#rtList [data-rev="${ref}"], #rtList [data-revoff="${ref}"]`).forEach(x => x.disabled = true);
  try { await withTimeout(sbSetReview(ref, show), 12000); const r = RATINGS?.find(x => x.ref === ref); if (r) r.shown = show; toast(show ? 'แสดงความคิดเห็นในหน้ารีวิวแล้ว' : 'ไม่แสดงความคิดเห็นนี้แล้ว'); }
  catch (err) { toast('บันทึกไม่สำเร็จ: ' + err.message, true); }
  ratingsView(); alerts();
  $(`#rtList [data-rev="${ref}"]`)?.focus({ preventScroll: true });
};
$('#rtReload').onclick = async () => { await loadRatings(); ratingsView(); alerts(); reloaded($('#rtReload'), ratingsErr); };
// ช่องข้อความที่ขึ้นต้นด้วย = + - @ โปรแกรมตารางจะรันเป็นสูตร (ชื่อผู้เช่าเป็นข้อความที่คนนอกส่งมา) → นำหน้าด้วย ' ให้เป็นข้อความ
const csvCell = c => {
  const s = typeof c === 'string' && /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/.test(c) ? "'" + c : String(c ?? '');
  return `"${s.replace(/"/g, '""')}"`;
};
const csvDownload = (name, head, rows) => {
  const csv = '﻿' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click();
};
$('#rtCsv').onclick = () => {
  if (!RATINGS?.length) return toast('ยังไม่มีผลประเมิน', true);
  const byRef = new Map(load().map(q => [q.ref, q]));
  csvDownload(`ผลประเมินความพึงพอใจ-${iso(today())}.csv`, ['เลขอ้างอิง', 'ประเมินเมื่อ', 'รถ', 'วันเดินทาง', 'คะแนนรวม', ...RATING_ASPECTS, 'ความคิดเห็น', 'ยืนยันหมายเลขโทรศัพท์แล้ว'],
    RATINGS.map(r => { const q = byRef.get(r.ref); return [r.ref, new Date(r.created_at).toLocaleString('th-TH'), q ? CARS[q.car].name : '', q?.date || '', r.overall, ...RATING_ASPECTS.map((_, k) => r.scores?.[k] ?? ''), r.comment, r.checked ? 'ใช่' : 'ไม่']; }));
};

// ---------- ค้นหาด่วน (Ctrl+K) ----------
let found = [], foundSel = 0, findKind = '';
function findRender() {
  const t = $('#findIn').value.trim().toLowerCase();
  const tabs = $$('.si[data-tab]').filter(b => !b.hidden && b.dataset.tab !== 'verify').map(b => [b.dataset.tab, $('.lbl', b).textContent, $('svg', b).outerHTML])
    .filter(([, l]) => !t || l.toLowerCase().includes(t)).map(([tab, l, icon]) => ({ tab, html: `${icon} <b>${esc(l)}</b>` }));
  const reqs = t ? load().filter(q => q.st != null && [q.ref, q.name, q.org, q.phone, q.ori, q.stn].join(' ').toLowerCase().includes(t) || phoneHit(q, t)).slice(0, 8)
    .map(q => ({ ref: q.ref, html: `${ic('file')} <b>${q.ref}</b> ${badge(q.st)} <span class="small muted">${esc(q.org || q.name || '')} · ${esc(CARS[q.car].name)}${q.stn ? ' · ' + esc(routeName(q)) : ''} · ${thDate(q.date)}</span>` })) : [];
  found = [...(findKind === 'tab' ? [] : reqs), ...(findKind === 'req' ? [] : tabs)].slice(0, findKind ? 20 : 12); foundSel = 0;
  $('#findRes').innerHTML = found.length ? found.map((f, i) => `${!i || !f.ref !== !found[i - 1].ref ? `<p class="fgrp" role="presentation">${f.ref ? 'คำขอเช่ารถ' : 'เมนู'}</p>` : ''}<button type="button" class="found" role="option" aria-selected="${i === foundSel}" data-found="${i}">${f.html}</button>`).join('')
    : `<p class="muted">${findKind === 'req' && !t ? 'กรอกเลขอ้างอิง ชื่อ หน่วยงาน หรือหมายเลขโทรศัพท์' : 'ไม่พบข้อมูล'}</p>`;
  $$('#findKind [data-fk]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fk === findKind));
}
$('#findKind').onclick = e => { const b = e.target.closest('[data-fk]'); if (b) { findKind = b.dataset.fk; findRender(); $('#findIn').focus(); } };
function findGo(f) { if (!f) return; $('#findDlg').close(); f.ref ? openRef(f.ref) : show(f.tab); }
function openFind() { if ($('.app').hidden || unitLim()) return; $('#findIn').value = ''; findKind = ''; findRender(); $('#findDlg').showModal(); $('#findIn').focus(); }
$('#findBtn').onclick = openFind;
$('#findIn').oninput = findRender;
$('#findIn').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); foundSel = (foundSel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % Math.max(1, found.length);
    $$('#findRes .found').forEach((b, i) => b.setAttribute('aria-selected', i === foundSel));
  }
  if (e.key === 'Enter') { e.preventDefault(); findGo(found[foundSel]); }
};
$('#findRes').onclick = e => { const b = e.target.closest('[data-found]'); if (b) findGo(found[+b.dataset.found]); };
$('#findDlg').onclick = e => { if (e.target === $('#findDlg')) $('#findDlg').close(); };   // คลิกพื้นหลังเพื่อปิด
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); } });

// ---------- เชื่อมต่อ GitHub ----------
$('#repoName').textContent = `${GITHUB.owner}/${GITHUB.repo}`;
$('#ghForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, t = f.token.value.trim() || ghToken();
  if (!t) return $('#ghRes').innerHTML = note('bad', 'alert', 'กรุณากรอก token');
  $('#ghRes').innerHTML = note('', 'refresh', 'กำลังทดสอบ…');
  const r = await ghCheck(t).catch(() => ({ ok: false, msg: 'เชื่อมต่อ GitHub ไม่ได้' }));
  $('#ghRes').innerHTML = note(r.ok ? 'ok' : 'bad', r.ok ? 'ok' : 'alert', r.msg);
  if (r.ok) { setGhToken(t, f.remember.checked); f.token.value = ''; refresh(); }
};
$('#ghLogout').onclick = () => { setGhToken(''); $('#ghRes').innerHTML = note('', 'help', 'ลบ token ออกจากเครื่องนี้แล้ว'); cloudCard(); };

// ---------- ฐานข้อมูลกลาง (Supabase): เข้าสู่ระบบ เจ้าหน้าที่ ย้ายข้อมูล ประวัติ ----------
// หน้าเจ้าหน้าที่และระบบ: แสดงทีละส่วน (data-sv = ปุ่ม · data-box = เนื้อหา) · ส่วนของผู้ดูแลระบบ (data-adm) ซ่อนจากเจ้าหน้าที่
let svCur = '';
function svShow(v) {
  const ok = b => b && !b.hidden, btn = $(`#svNav [data-sv="${v}"]`);
  svCur = ok(btn) ? v : ok($('#svNav [data-sv="team"]')) ? 'team' : 'me';
  $$('#svNav [data-sv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sv === svCur)));
  $$('#t-sb [data-box]').forEach(b => b.hidden = b.dataset.box !== svCur);
}
$('#svNav').onclick = e => { const b = e.target.closest('[data-sv]'); if (b) svShow(b.dataset.sv); };
const initial = n => (String(n || '').match(/[ก-ฮA-Za-z0-9]/) || ['?'])[0].toUpperCase();   // ตัวแรกที่ไม่ใช่สระนำหน้า
function sbPanel() {
  if (!SB_ON) return;
  const who = staffWho(), login = staffLogin();
  $('#sbWho').textContent = who; $('#sbLogin').textContent = login;
  $('#who').textContent = who; $('#who').title = who === login ? login : `${who} (${login})`;
  $('#who').hidden = $('#logoutBtn').hidden = $('#sideAcct').hidden = !sbUser; $('#sideWho').textContent = who === login ? login : `${who} (${login})`;
  const adm = isAdmin();   // ส่วนของผู้ดูแลระบบ (ฐานข้อมูลตรวจสิทธิ์อีกชั้น)
  $$('#svNav [data-adm]').forEach(b => b.hidden = !adm); $('#sbRoleNote').hidden = adm; $('#sbAva').textContent = initial(who);
  svShow(svCur);
  $('#sbRole').textContent = adm ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่';
}
// หลังบ้านต้องเข้าสู่ระบบก่อน (โหมด Supabase)
//   ★ ด่านนี้กันที่หน้าเว็บ ส่วนที่กันจริงคือสิทธิ์ในฐานข้อมูล (RLS): ไม่เข้าสู่ระบบอ่านชื่อ/เบอร์โทรและแก้ข้อมูลไม่ได้
function showGate(msg) {
  siteName();
  dropContacts(q => q.dbc);
  $('#gate').hidden = false; $('.app').hidden = true;
  $('#gateWait').hidden = true; $('#gateForm').hidden = sbNeedMfa; $('#mfaGate').hidden = !sbNeedMfa;
  $('#gateRes').innerHTML = msg ? note('bad', 'alert', esc(msg)) : ''; $('#mfaRes').innerHTML = ''; $('#mfaCode').value = '';
  window.appReady?.();
  $(sbNeedMfa ? '#mfaCode' : '#gateId').focus();
}
// ระหว่างรอ: ปุ่มหมุน (js/okbtn.js) และบอกโปรแกรมอ่านหน้าจอด้วยข้อความที่มองไม่เห็น · เกิน 8 วินาทีจึงแสดงข้อความ
function gateBusy(btn, res, text) {
  const b = okButton(btn); btn.disabled = true; b.load();
  // ข้อความเดิมยังกินที่อยู่แบบมองไม่เห็น: ปุ่มไม่เลื่อน คนที่กดสองครั้งติดกันจึงไม่ไปโดนลิงก์ข้างล่าง
  const say = t => { const old = $('.note', res); res.innerHTML = `<span class="sronly">${t}</span>`; if (old) { old.style.visibility = 'hidden'; res.append(old); } };
  say(text);
  const slow = setTimeout(() => { res.innerHTML = note('', 'refresh', 'ใช้เวลานานกว่าปกติ กรุณารอสักครู่ หรือตรวจสอบการเชื่อมต่ออินเทอร์เน็ต'); icons(res); }, 8000);
  return { ok() { clearTimeout(slow); say(btn.dataset.ok); return b.done(); }, end() { clearTimeout(slow); btn.disabled = false; b.reset(); } };
}
$('#gateForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, login = f.login.value.trim();
  if (!login || !f.password.value) return $('#gateRes').innerHTML = note('bad', 'alert', 'กรุณากรอกรหัสพนักงาน/ชื่อผู้ใช้ และรหัสผ่าน');
  const busy = gateBusy($('#gateForm .okbtn'), $('#gateRes'), 'กำลังเข้าสู่ระบบ…');
  try {
    const ok = await sbLogin(login, f.password.value);
    f.password.value = '';
    if (sbNeedMfa) { showGate(); return icons($('#gate')); }   // เปิดยืนยันสองขั้นไว้: ถามรหัส 6 หลักก่อน
    await sbLogLogin('login');   // บัญชีที่ไม่ใช่เจ้าหน้าที่ ฐานข้อมูลบันทึกเป็น "ถูกปฏิเสธ"
    if (!ok) { await sbLogout(); throw new Error('บัญชีนี้ยังไม่ได้รับสิทธิ์เจ้าหน้าที่ กรุณาติดต่อผู้ดูแลระบบ'); }
    await startApp(busy.ok());
    $('#gateRes').innerHTML = '';
  } catch (err) { $('#gateRes').innerHTML = note('bad', 'alert', esc(err.message)); icons($('#gate')); }
  finally { busy.end(); }
};
// รหัส 6 หลัก: รับเลขไทย เว้นวรรคหรือขีดที่ติดมาจากการวาง
const codeOf = i => asciiText(i.value).replace(/\D/g, '');
$('#mfaGate').onsubmit = async e => {
  e.preventDefault();
  const i = $('#mfaCode'), code = codeOf(i), res = $('#mfaRes');
  if (code.length !== 6) { i.focus(); return res.innerHTML = note('bad', 'alert', 'กรุณากรอกรหัส 6 หลัก'); }
  const busy = gateBusy($('#mfaGate .okbtn'), res, 'กำลังตรวจสอบรหัส…'), back = $('#mfaBack');
  back.disabled = true;   // เปลี่ยนบัญชีระหว่างตรวจรหัสจะออกจากระบบทั้งที่หลังบ้านกำลังเปิด
  try {
    const ok = await sbMfaVerify(code);
    await sbLogLogin('login');
    if (!ok) { await sbLogout(); showGate('บัญชีนี้ยังไม่ได้รับสิทธิ์เจ้าหน้าที่ กรุณาติดต่อผู้ดูแลระบบ'); return; }
    await startApp(busy.ok());
  } catch (err) { res.innerHTML = note('bad', 'alert', esc(err.message)); icons(res); i.select(); }
  finally { busy.end(); back.disabled = false; }
};
$('#mfaBack').onclick = async () => { try { await sbLogout(); } catch {} sbNeedMfa = false; showGate(); };

// ---------- บัญชีของฉัน: เปิด/ปิดการยืนยันตัวตนสองขั้น ----------
let mfaNew = null;
async function mfaView() {
  const box = $('#mfaBox'); box.hidden = !SB_ON || !sbStaff || !(sbSchema >= 20261225); if (box.hidden) return;
  let list; try { list = await withTimeout(sbMfaList(), 12000); } catch (e) { $('#mfaState').textContent = 'ยังตรวจสอบไม่ได้: ' + e.message; return; }
  const n = list.length;
  $('#mfaState').textContent = !n ? 'ยังไม่ได้เปิดใช้งาน แนะนำให้ผู้ดูแลระบบทุกคนเปิดใช้งาน แม้รหัสผ่านรั่วไหล ผู้อื่นก็ไม่สามารถเข้าสู่ระบบได้หากไม่มีโทรศัพท์ของท่าน'
    : n === 1 ? 'เปิดใช้งานแล้ว ครั้งต่อไปต้องใช้รหัส 6 หลักจากแอปพลิเคชัน · แนะนำให้เพิ่มเครื่องสำรองอีก 1 เครื่อง สำหรับกรณีโทรศัพท์สูญหาย' : 'เปิดใช้งานแล้ว และมีเครื่องสำรอง';
  $('#mfaList').innerHTML = list.map(f => `<li class="person"><div class="who2"><b>${esc(f.friendly_name || 'แอปพลิเคชันสร้างรหัส')}</b><div class="small muted">เชื่อมต่อเมื่อ ${dateTime(f.created_at)}</div></div>
    <div class="pbtns"><button type="button" class="btn small danger" data-mfaoff="${esc(f.id)}" aria-label="ลบเครื่องนี้ · ${esc(f.friendly_name || '')}">ลบเครื่องนี้</button></div></li>`).join('');
  $('#mfaAdd span').textContent = n ? 'เพิ่มเครื่องสำรอง' : 'เปิดใช้งาน';
}
$('#mfaAdd').onclick = async e => {
  const b = e.currentTarget; b.disabled = true;
  try {
    mfaNew = await withTimeout(sbMfaStart(), 15000);
    $('#mfaForm').reset(); $('#mfaMsg').innerHTML = ''; $('#mfaKey').textContent = mfaNew.secret.replace(/(.{4})/g, '$1 ').trim();
    $('#mfaQR').innerHTML = ''; drawQR($('#mfaQR'), mfaNew.uri, 200);
    $('#mfaDlg').showModal(); icons($('#mfaDlg')); $('#mfaTitle').focus(); $('#mfaDlg').scrollTop = 0;   // เริ่มที่วิธีทำและ QR ไม่ใช่ช่องรหัสด้านล่าง
  } catch (err) { toast('เปิดใช้งานไม่สำเร็จ: ' + err.message, true); }
  finally { b.disabled = false; }
};
function mfaClear() { if ($('#mfaDlg').open) return; mfaNew = null; $('#mfaKey').textContent = ''; $('#mfaQR').innerHTML = ''; $('#mfaQR').dataset.qr = ''; $('#mfaForm').reset(); }   // ไม่ทิ้งกุญแจไว้ในหน้า
$('#mfaCancel').onclick = () => { $('#mfaDlg').close(); mfaClear(); };
$('#mfaDlg').addEventListener('close', mfaClear);   // ปิดด้วยปุ่ม Esc
$('#mfaForm').onsubmit = async e => {
  e.preventDefault();
  const i = $('#mfaNew'), code = codeOf(i), btn = $('#mfaSave'), res = $('#mfaMsg');
  if (code.length !== 6 || !mfaNew) { i.focus(); return res.innerHTML = note('bad', 'alert', 'กรุณากรอกรหัส 6 หลักจากแอปพลิเคชัน'); }
  btn.disabled = true;
  try { await sbMfaConfirm(mfaNew.id, code); $('#mfaDlg').close(); mfaClear(); toast('เปิดการยืนยันตัวตนสองขั้นแล้ว'); await mfaView(); await staffView(); icons($('#t-sb')); }
  catch (err) { res.innerHTML = note('bad', 'alert', esc(err.message)); icons(res); i.select(); }
  finally { btn.disabled = false; }
};
let mfaDel = '';
$('#mfaList').onclick = async e => {
  const b = e.target.closest('[data-mfaoff]'); if (!b) return;
  const rest = $$('#mfaList [data-mfaoff]').filter(x => x !== b).map(x => x.closest('li').querySelector('b').textContent);
  if (rest.length) {   // ยังมีเครื่องอื่น: ขอรหัสจากเครื่องที่จะเก็บไว้
    mfaDel = b.dataset.mfaoff; $('#mfaOffForm').reset(); $('#mfaOffMsg').innerHTML = '';
    $('#mfaOffWho').innerHTML = `เครื่องที่จะลบ: <b>${esc(b.closest('li').querySelector('b').textContent)}</b> · กรุณากรอกรหัส 6 หลักจากเครื่องที่ต้องการเก็บไว้ (${rest.map(esc).join(' หรือ ')}) เพื่อยืนยันว่าเครื่องดังกล่าวยังใช้งานได้`;
    $('#mfaOffDlg').showModal(); icons($('#mfaOffDlg')); return $('#mfaOffCode').focus();
  }
  if (await ask({ title: 'ลบเครื่องนี้หรือไม่?', ok: 'ลบเครื่องนี้', body: 'เครื่องนี้เป็นเครื่องสุดท้าย เมื่อลบแล้ว บัญชีนี้จะเข้าสู่ระบบได้ด้วยรหัสผ่านเพียงอย่างเดียว' })) mfaGone(b.dataset.mfaoff).catch(err => toast('ลบไม่สำเร็จ: ' + err.message, true));
};
async function mfaGone(id, code) {
  if (!(await sbMfaOff(id, code))) return location.reload();   // ฐานข้อมูลยังไม่คืนสิทธิ์: เริ่มที่หน้าเข้าสู่ระบบใหม่
  toast('ลบเครื่องแล้ว'); await mfaView(); await staffView(); icons($('#t-sb'));
}
$('#mfaOffCancel').onclick = () => $('#mfaOffDlg').close();
$('#mfaOffForm').onsubmit = async e => {
  e.preventDefault();
  const i = $('#mfaOffCode'), code = codeOf(i), btn = $('#mfaOffSave'), res = $('#mfaOffMsg');
  if (code.length !== 6) { i.focus(); return res.innerHTML = note('bad', 'alert', 'กรุณากรอกรหัส 6 หลัก'); }
  btn.disabled = true;
  try { await mfaGone(mfaDel, code); $('#mfaOffDlg').close(); }
  catch (err) { res.innerHTML = note('bad', 'alert', esc(err.message)); icons(res); i.select(); }
  finally { btn.disabled = false; }
};
// จอเล็ก: แถบปุ่มติดล่างของกล่องบังข้อความผิดพลาดที่อยู่เหนือปุ่ม → เลื่อนให้เห็นทุกครั้งที่มีข้อความ
$$('dialog [role="alert"]').forEach(m => new MutationObserver(() => {
  const d = m.closest('dialog'), bar = m.closest('form')?.querySelector(':scope > .actions:last-child'); if (!d.open || !m.firstElementChild) return;
  d.style.scrollPaddingBottom = (bar?.offsetHeight || 0) + 8 + 'px'; m.scrollIntoView({ block: 'nearest' });
}).observe(m, { childList: true }));

let loggingOut = false;
async function logout(force) {
  if (force !== true && (cfgDirty.size || carEdited()) && !(await ask({ title: 'ออกจากระบบโดยไม่เผยแพร่ข้อมูลที่แก้ไขไว้หรือไม่?', ok: 'ออกจากระบบ', body: 'มีข้อมูลที่แก้ไขไว้และยังไม่ได้เผยแพร่ หากออกจากระบบ ข้อมูลส่วนนี้จะสูญหาย' }))) return;
  loggingOut = true;
  await undoFlush();   // งานที่ลบแล้วแต่ยังอยู่ในช่วงเลิกทำ: ลบจริงก่อนหมดสิทธิ์
  await sbLogLogin('logout');
  try { await sbLogout(); } catch {}
  location.reload();   // กลับไปหน้าเข้าสู่ระบบ
}
$('#logoutBtn').onclick = $('#sideOut').onclick = $('#sbLogout').onclick = () => logout();
// ไม่มีการใช้งาน 30 นาที: ออกจากระบบเอง (หน้านี้มีชื่อและเบอร์โทรผู้เช่า) · เตือนก่อน 1 นาทีพร้อมปุ่ม "ใช้งานต่อ"
let IDLE_MS = 30 * 6e4, IDLE_WARN = 6e4, lastUse = Date.now(), idleAsk = false;
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => document.addEventListener(t, () => { if (!idleAsk) markUse(); }, { passive: true, capture: true }));
// เวลาใช้งานล่าสุดนับรวมทุกแท็บของเครื่องนี้: แท็บที่เปิดทิ้งไว้ไม่ลบข้อมูลผู้ติดต่อขณะที่กำลังทำงานในอีกแท็บ
const USE_KEY = 'charterUse.v1';
function markUse() { lastUse = Date.now(); try { if (sbStaff && lastUse - (+localStorage.getItem(USE_KEY) || 0) > 5000) localStorage.setItem(USE_KEY, lastUse); } catch {} }
const otherUse = () => { try { const n = +localStorage.getItem(USE_KEY) || 0; return n <= Date.now() ? n : 0; } catch { return 0; } };
async function idleCheck() {
  if (!SB_ON || !sbStaff || loggingOut) return;
  lastUse = Math.max(lastUse, otherUse());
  const left = IDLE_MS - (Date.now() - lastUse);
  if (idleAsk && left > IDLE_WARN) return $('#askOk').click();   // ใช้งานอยู่ในอีกแท็บ: ปิดคำเตือนให้เอง
  if (left <= 0) return logout(true);
  if (left > IDLE_WARN || idleAsk || $('#askDlg').open) return;
  idleAsk = true;
  const stay = await ask({ title: 'ไม่มีการใช้งานเกือบ 30 นาที', danger: false, safe: true, ok: 'ใช้งานต่อ', no: 'ออกจากระบบ',
    body: `บัญชีนี้จะออกจากระบบโดยอัตโนมัติภายใน 1 นาที เพื่อความปลอดภัยของข้อมูลผู้เช่า${cfgDirty.size || carEdited() ? '<br><b>ข้อมูลที่แก้ไขไว้และยังไม่ได้เผยแพร่จะสูญหาย</b>' : ''}` });
  idleAsk = false;
  if (stay) markUse(); else logout(true);
}
setInterval(idleCheck, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) idleCheck(); });

// ---------- กล่องถามยืนยัน (หน้าตาเหมือนกันทุกเครื่อง ใช้แทน confirm ของเบราว์เซอร์) ----------
//   ask({ title, body(HTML), ok: ข้อความปุ่มยืนยัน, danger: ปุ่มแดง }) → Promise<true|false> · ปุ่ม "กลับไปก่อน" ได้โฟกัสก่อน กัน Enter พลาด
//   hold: true = ลบแล้วกู้คืนไม่ได้ → ต้องกดปุ่มยืนยันค้างจนเต็มวง (หรือกดสองครั้ง) ดู holdBtn ใน js/micro.js
//   safe: true = กล่องที่ปุ่มยืนยันคือทางปลอดภัย (เช่น "ใช้งานต่อ") → โฟกัสปุ่มยืนยัน และปิดด้วย Esc = ยืนยัน
function ask({ title, body = '', ok = 'ตกลง', danger = true, no = 'ย้อนกลับ', safe = false, hold = false }) {
  return new Promise(done => {
    const dlg = $('#askDlg'), okb = $('#askOk'), nob = $('#askNo');
    $('#askTitle').textContent = title; $('#askBody').innerHTML = body + (hold ? '<p class="holdtip" id="askTip" role="status">กดปุ่มค้างไว้จนเต็มวงเพื่อยืนยัน</p>' : '');
    okb.className = `btn ${danger ? 'danger solid' : 'grad'}`; okb.textContent = ok; okb.disabled = false; nob.textContent = no;
    if (hold) okb.insertAdjacentHTML('afterbegin', '<svg class="hring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle class="v" cx="12" cy="12" r="9" pathLength="100"/></svg>');
    hold ? okb.setAttribute('aria-describedby', 'askTip') : okb.removeAttribute('aria-describedby');
    let settled = false, unhold = () => {};
    const finish = v => { if (settled) return; settled = true; unhold(); dlg.removeEventListener('close', onClose); if (dlg.open) dlg.close(); done(v); };
    const onClose = () => { if (!dlg.open) finish(safe); };   // กด Esc หรือปิดด้วยวิธีอื่น = ไม่ยืนยัน (สัญญาณจากกล่องก่อนหน้าที่มาช้า ไม่นับ)
    okb.onclick = hold ? null : () => finish(true);
    if (hold) unhold = holdBtn(okb, () => finish(true), full => { $('#askTip').textContent = full ? 'ปล่อยปุ่มเพื่อยืนยัน' : 'กดอีกครั้งเพื่อยืนยัน หรือกดค้างไว้จนเต็มวง'; });
    nob.onclick = () => finish(false);
    dlg.addEventListener('close', onClose);
    dlg.showModal(); (safe ? okb : nob).focus();
  });
}

// ---------- ช่องรหัสผ่าน: แสดง/ซ่อน · สุ่มรหัสผ่าน · คัดลอก (ใช้ร่วมกันทุกกล่อง) ----------
const PW_MIN = 15;   // ตรงกับ staff_add / staff_set_password ใน schema.sql (แนวทาง NIST SP 800-63B-4: เน้นความยาว ไม่บังคับผสมอักขระ) · รหัสเดิมที่สั้นกว่ายังใช้ได้จนกว่าจะเปลี่ยน
const pwProblem = (a, b) => [...a].length < PW_MIN ? `รหัสผ่านต้องมีความยาวอย่างน้อย ${PW_MIN} ตัวอักษร สามารถใช้วลีที่จำได้ 3–4 คำ`
  : PwMeter.common(a) ? 'รหัสผ่านนี้คาดเดาได้ง่ายเกินไป กรุณาใช้คำอื่น'
  : new TextEncoder().encode(a).length > 72 ? 'รหัสผ่านยาวเกินไป (ไม่เกิน 72 ไบต์ · ตัวอักษรไทยนับตัวละ 3 ไบต์ แนะนำให้ใช้ตัวอักษรอังกฤษกับตัวเลข)'
  : a !== b ? 'รหัสผ่านทั้งสองช่องไม่ตรงกัน' : '';
function genPassword(n = 20) {   // ไม่มีตัวที่อ่านสลับกันง่าย (0 O 1 l I) · มีตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก และตัวเลขเสมอ
  const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  for (;;) {
    const p = Array.from(crypto.getRandomValues(new Uint32Array(n)), x => set[x % set.length]).join('');
    if (/[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p)) return p;
  }
}
function pwShow(input, show) {
  input.type = show ? 'text' : 'password';
  const t = input.parentElement.querySelector('.pwtoggle');
  if (t) { t.setAttribute('aria-pressed', String(show)); t.setAttribute('aria-label', show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'); PwMeter.eye(t, show); }
}
const pwChanged = i => i.dispatchEvent(new Event('input', { bubbles: true }));   // เปลี่ยนค่าด้วยโค้ด: ให้มาตรวัดความแข็งแรงตามทัน
const pwReset = root => root.querySelectorAll('.pw input').forEach(i => { pwShow(i, false); pwChanged(i); });
document.addEventListener('click', async e => {
  const tg = e.target.closest('.pwtoggle'), gen = e.target.closest('[data-gen]'), cp = e.target.closest('[data-copypw]');
  if (tg) { const i = tg.parentElement.querySelector('input'); pwShow(i, i.type === 'password'); i.focus(); }
  if (gen) {
    const p = genPassword();
    gen.dataset.gen.split(',').forEach(id => { const i = document.getElementById(id); i.value = p; pwShow(i, true); pwChanged(i); });
    toast('ระบบสุ่มรหัสผ่านแล้ว กรุณากด "คัดลอกรหัสผ่าน" เพื่อแจ้งเจ้าหน้าที่');
  }
  if (cp) {
    const v = document.getElementById(cp.dataset.copypw).value;
    if (!v) return toast('ยังไม่มีรหัสผ่านสำหรับคัดลอก', true);
    try { await navigator.clipboard.writeText(v); toast('คัดลอกรหัสผ่านแล้ว'); } catch { prompt('คัดลอกรหัสผ่าน', v); }
  }
});

// ---------- เจ้าหน้าที่: รายชื่อ เพิ่ม แก้ไข ตั้งรหัสผ่าน ลบ ----------
const dateTime = at => at ? new Date(at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
let STAFF_LIST = [], LOGINS = [];
const staffName = a => a.name || a.login;
const staffRow = a => {
  const id = esc(a.user_id), name = esc(staffName(a));
  return `<li class="person" data-id="${id}">
    <span class="ava" aria-hidden="true">${esc(initial(staffName(a)))}</span>
    <div class="who2"><b>${name}</b>${a.role ? ` <span class="badge ${a.role === 'admin' ? 'info' : 'muted'}">${a.role === 'admin' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่'}</span>` : ''}${a.is_me ? ' <span class="badge ok">ท่าน</span>' : ''}${a.mfa ? ' <span class="fact">ยืนยันตัวตนสองขั้น</span>' : ''}
      ${a.units?.length ? `<div class="small">${a.units.map(k => esc(unitName(k))).join(' · ')}</div>` : ''}      <div class="small muted">รหัสพนักงาน <span class="idtag">${esc(a.login)}</span> · ${a.last_sign_in_at ? `เข้าสู่ระบบล่าสุด ${dateTime(a.last_sign_in_at)}` : 'ยังไม่เคยเข้าสู่ระบบ'}</div></div>
    <div class="pbtns">
      <button type="button" class="btn small line" data-pw="${id}" aria-label="ตั้งรหัสผ่านใหม่ · ${name}">${ic('key', 16)} ตั้งรหัสผ่านใหม่</button>
      <button type="button" class="btn small soft" data-edit="${id}" aria-label="แก้ไข ${name}">${ic('edit', 16)} แก้ไข</button>
    </div></li>`;
};
async function staffView() {
  if (!SB_ON || !isAdmin()) return;
  try {
    STAFF_LIST = await withTimeout(sbStaffList(), 12000);
    $('#staffCount').textContent = STAFF_LIST.length; $('#staffCount').hidden = false;
    $('#staffList').innerHTML = `<ul class="people">${STAFF_LIST.map(staffRow).join('')}</ul>`;
  } catch (e) {
    STAFF_LIST = []; $('#staffCount').hidden = true;
    const old = /schema\.sql/.test(e.message);
    $('#staffList').innerHTML = note(old ? '' : 'bad', 'alert', old
      ? `ฐานข้อมูลยังเป็นรุ่นเก่า จึงไม่สามารถจัดการเจ้าหน้าที่ด้วยรหัสพนักงานได้<br><span class="small">กรุณารัน <b>supabase/schema.sql</b> ใหม่ทั้งไฟล์ใน Supabase → SQL Editor แล้วกด "โหลดใหม่" · บัญชีเดิมที่ใช้อีเมลเข้าสู่ระบบได้ตามปกติ</span>`
      : `โหลดรายชื่อเจ้าหน้าที่ไม่สำเร็จ: ${esc(e.message)}`);
  }
}
const EVENT_TH = { login: ['ok', 'เข้าสู่ระบบ'], logout: ['muted', 'ออกจากระบบ'], denied: ['bad', 'ถูกปฏิเสธ (ไม่ใช่เจ้าหน้าที่)'] };
// จำนวนรายการที่แสดงในตารางประวัติ: เลือก 10/50/100 จำไว้ในเครื่อง · กด "แสดงเพิ่ม" = เพิ่มอีกเท่าจำนวนที่เลือก
const pageSize = id => +$(id).value || 10;
$$('[data-pg]').forEach(s => { try { const v = localStorage.getItem('staffPg:' + s.id); if (['10', '50', '100'].includes(v)) s.value = v; } catch {} });
document.addEventListener('change', e => { if (e.target.matches?.('[data-pg]')) try { localStorage.setItem('staffPg:' + e.target.id, e.target.value); } catch {} });
const pageInfo = (n, show) => `<p class="small muted" role="status">${n > show ? `แสดง ${show} จาก ${n} รายการ` : `${n} รายการ`}</p>`;
const pageMore = (n, show, id) => n > show ? `<button type="button" class="btn small line" id="${id}" style="margin-top:12px">แสดงเพิ่ม</button>` : '';
const rowFocus = (box, n) => { const r = $$(box + ' tbody tr')[n]; if (r) { r.tabIndex = -1; r.focus({ preventScroll: true }); } };   // หลัง "แสดงเพิ่ม": ไปที่แถวใหม่แถวแรก
let loginShow = 10;
function loginDraw() {
  $('#loginList').innerHTML = LOGINS.length ? `${pageInfo(LOGINS.length, loginShow)}<table class="rt" role="table" aria-label="ประวัติการเข้าสู่ระบบ"><thead role="rowgroup"><tr role="row"><th role="columnheader">เวลา</th><th role="columnheader">ผู้ใช้</th><th role="columnheader">รายการ</th><th role="columnheader">อุปกรณ์</th></tr></thead><tbody role="rowgroup">${LOGINS.slice(0, loginShow).map(l => {
    const [cls, text] = EVENT_TH[l.event] || ['muted', l.event];
    return `<tr role="row"><td role="cell" class="dt" data-label="เวลา">${dateTime(l.at)}</td><td role="cell" data-label="ผู้ใช้">${esc(l.email)}</td><td role="cell" data-label="รายการ"><span class="badge ${cls}">${esc(text)}</span></td><td role="cell" data-label="อุปกรณ์" class="small">${esc(l.agent)}</td></tr>`;
  }).join('')}</tbody></table>${pageMore(LOGINS.length, loginShow, 'loginMore')}` : '<p class="muted">ยังไม่มีประวัติ</p>';
}
async function loginView() {
  if (!SB_ON || !isAdmin()) return;
  try {
    LOGINS = await withTimeout(sbLogins(200), 12000);
    loginShow = pageSize('#loginN'); loginDraw();
    $('#loginCsv').hidden = !LOGINS.length;
  } catch (e) { LOGINS = []; $('#loginCsv').hidden = true; $('#loginList').innerHTML = note('bad', 'alert', `โหลดประวัติการเข้าสู่ระบบไม่สำเร็จ: ${esc(e.message)}`); }
}
$('#loginN').onchange = () => { loginShow = pageSize('#loginN'); if (LOGINS.length) loginDraw(); };
$('#loginList').onclick = e => { if (e.target.id === 'loginMore') { const at = loginShow; loginShow += pageSize('#loginN'); loginDraw(); rowFocus('#loginList', at); } };
const accountViews = async () => { await Promise.all([staffView(), loginView()]); icons($('#t-sb')); };
$('#staffReload').onclick = $('#loginReload').onclick = accountViews;
$('#loginCsv').onclick = () => csvDownload(`ประวัติเข้าสู่ระบบ-${iso(today())}.csv`, ['เวลา', 'ผู้ใช้', 'รายการ', 'อุปกรณ์'],
  LOGINS.map(l => [dateTime(l.at), l.email, EVENT_TH[l.event]?.[1] || l.event, l.agent]));

// เพิ่ม / แก้ไข (กล่องเดียวกัน)
let staffEdit = null;   // เจ้าหน้าที่ที่กำลังแก้ · null = เพิ่มคนใหม่
const LOGIN_HINT = '3–30 ตัว ใช้ตัวอักษรไทย/อังกฤษ ตัวเลข จุด ขีดล่าง ขีดกลาง (ห้ามเว้นวรรค) เช่น <b>SRT001</b> หรือ <b>สมชาย</b>';
function openStaffDlg(a = null) {
  staffEdit = a;
  const f = $('#staffForm');
  f.reset(); pwReset($('#staffDlg')); $('#sfRes').innerHTML = '';
  $('#staffDlgTitle').textContent = a ? 'แก้ไขเจ้าหน้าที่' : 'เพิ่มเจ้าหน้าที่';
  $('#sfSaveText').textContent = a ? 'บันทึกการแก้ไข' : 'เพิ่มเจ้าหน้าที่';
  $('#sfPwBox').hidden = !!a; $('#sfRole').value = a?.role || (a ? 'admin' : 'staff');
  $('#sfRemove').hidden = !a || a.is_me; $('#sfMfaOff').hidden = !a || a.is_me || !a.mfa;
  $('#sfRole').disabled = !sbProfile?.role; $('#sfRoleOld').hidden = !!sbProfile?.role;   // ฐานข้อมูลยังไม่มีระดับ
  $('#sfUnits').hidden = !hasUnits(); unitChecks(a?.units); sfUnitSay();
  $('#sfName').value = a?.name || ''; $('#sfLogin').value = a?.login || '';
  $('#sfLoginHint').innerHTML = !a ? LOGIN_HINT
    : a.login.includes('@') ? `บัญชีนี้ใช้อีเมลเข้าสู่ระบบ · หากเปลี่ยนเป็นรหัสพนักงาน ครั้งต่อไปต้องเข้าสู่ระบบด้วยรหัสใหม่ (รหัสผ่านเดิมยังใช้ได้)<br>${LOGIN_HINT}`
    : `หากเปลี่ยนรหัสพนักงาน ${a.is_me ? 'ครั้งต่อไปท่าน' : 'เจ้าหน้าที่รายนี้'}ต้องเข้าสู่ระบบด้วยรหัสใหม่ (รหัสผ่านเดิมยังใช้ได้)<br>${LOGIN_HINT}`;
  $('#staffDlg').showModal(); icons($('#staffDlg'));
  $('#sfName').focus();
}
const sfUnitSay = () => { $('#sfUnitAdm').hidden = $('#sfUnits').hidden || $('#sfRole').value !== 'admin'; };
$('#sfRole').onchange = sfUnitSay;
$('#staffAdd').onclick = () => openStaffDlg();
$('#sfCancel').onclick = () => $('#staffDlg').close();
$('#staffForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, res = $('#sfRes'), btn = $('#sfSave');
  const name = $('#sfName').value.trim().replace(/\s+/g, ' '), login = $('#sfLogin').value.trim(), pw = $('#sfPw').value, role = $('#sfRole').value;
  const keep = staffEdit && login === staffEdit.login && login.includes('@');   // บัญชีเดิมแบบอีเมล ไม่เปลี่ยน
  const bad = !name ? 'กรุณากรอกชื่อ-นามสกุล' : name.length > 60 ? 'ชื่อ-นามสกุลยาวเกินไป (ไม่เกิน 60 ตัวอักษร)'
    : (!keep && loginProblem(login)) || (!staffEdit && pwProblem(pw, $('#sfPw2').value)) || '';
  if (bad) return res.innerHTML = note('bad', 'alert', esc(bad));
  btn.disabled = true;
  res.innerHTML = note('', 'refresh', staffEdit ? 'กำลังบันทึก…' : 'กำลังเพิ่มบัญชี…'); icons($('#staffDlg'));
  try {
    if (staffEdit) {
      const me = staffEdit.is_me, renamed = login !== staffEdit.login;
      const down = staffEdit.role && role !== staffEdit.role;
      if (down && role === 'staff' && !STAFF_LIST.some(a => a.role === 'admin' && a.user_id !== staffEdit.user_id)) throw new Error('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน กรุณากำหนดเจ้าหน้าที่รายอื่นเป็นผู้ดูแลระบบก่อน');
      if (login !== staffEdit.login || name !== staffEdit.name) await sbUpdateStaff(staffEdit.user_id, { login, name });
      if (hasUnits() && unitChecked().join() !== [...(staffEdit.units || [])].sort().join()) await sbSetUnits(staffEdit.user_id, unitChecked());
      if (down) await sbSetRole(staffEdit.user_id, role);   // ระดับเป็นขั้นสุดท้าย: ลดระดับตัวเองแล้วจะแก้ชื่อไม่ได้อีก
      $('#staffDlg').close();
      if (me) { await sbAuth(); sbPanel(); render(); }   // ชื่อที่แสดงมุมขวาบนเปลี่ยนตาม
      $('#staffRes').innerHTML = note('ok', 'ok', `บันทึกข้อมูลของ <b>${esc(name)}</b> แล้ว${renamed ? ` · ครั้งต่อไป${me ? 'ท่าน' : 'เจ้าหน้าที่รายนี้'}ต้องเข้าสู่ระบบด้วยรหัสพนักงาน <b>${esc(login)}</b>` : ''}`);
      toast('แก้ไขข้อมูลเจ้าหน้าที่แล้ว');
    } else {
      const how = await sbAddStaff({ login, name, password: pw, role, units: hasUnits() ? unitChecked() : [] });
      f.reset();
      $('#staffDlg').close();
      $('#staffRes').innerHTML = note('ok', 'ok', `เพิ่ม <b>${esc(name)}</b> เป็น${role === 'admin' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่'}แล้ว${how === 'restored' ? ' (มีบัญชีนี้ในระบบอยู่แล้ว จึงตั้งรหัสผ่านใหม่แทนรหัสเดิม)' : ''}<br><span class="small">เข้าสู่ระบบได้ทันทีด้วยรหัสพนักงาน/ชื่อผู้ใช้ <b>${esc(login)}</b> และรหัสผ่านที่ตั้งไว้</span>`);
      toast('เพิ่มเจ้าหน้าที่แล้ว');
    }
    await accountViews();
  } catch (err) {
    res.innerHTML = note('bad', 'alert', esc(err.message));
    if (staffEdit) { const id = staffEdit.user_id; await sbAuth().catch(() => {}); sbPanel(); await accountViews(); staffEdit = STAFF_LIST.find(a => a.user_id === id) || staffEdit; }   // อาจบันทึกไปแล้วบางส่วน: แสดงตามฐานข้อมูล
  }
  finally { btn.disabled = false; icons($('#staffDlg')); icons($('#t-sb')); }
};

// ตั้งรหัสผ่านใหม่ (ของตัวเอง = ต้องใส่รหัสผ่านปัจจุบันด้วย)
let pwTarget = null;
function openPwDlg(a) {
  pwTarget = a;
  $('#pwNew').dataset.avoid = a.login.split('@')[0];
  $('#pwForm').reset(); pwReset($('#pwDlg')); $('#pwRes').innerHTML = '';
  $('#pwTitle').textContent = a.is_me ? 'ตั้งรหัสผ่านของท่าน' : 'ตั้งรหัสผ่านใหม่';
  $('#pwWho').innerHTML = `สำหรับ <b>${esc(staffName(a))}</b>${a.name ? ` (${esc(a.login)})` : ''}`;
  $('#pwCurBox').hidden = !a.is_me;
  $('#pwDlg').showModal(); icons($('#pwDlg'));
  (a.is_me ? $('#pwCur') : $('#pwNew')).focus();
}
$('#staffList').onclick = async e => {
  const ed = e.target.closest('[data-edit]'), pw = e.target.closest('[data-pw]');
  const find = id => STAFF_LIST.find(a => a.user_id === id);
  if (ed && find(ed.dataset.edit)) openStaffDlg(find(ed.dataset.edit));
  if (pw && find(pw.dataset.pw)) openPwDlg(find(pw.dataset.pw));
};
$('#sfRemove').onclick = async () => {
    const a = staffEdit; if (!a) return;
    $('#staffDlg').close();
    const yes = await ask({ title: 'ลบเจ้าหน้าที่รายนี้หรือไม่?', hold: true, ok: 'ลบเจ้าหน้าที่',
      body: `<p><b>${esc(staffName(a))}</b>${a.name ? ` (${esc(a.login)})` : ''}<br>บัญชีนี้จะไม่สามารถเข้าสู่ระบบเจ้าหน้าที่ได้อีก · ประวัติการทำงานที่ผ่านมายังคงอยู่</p>` });
    if (!yes) return;
    try { await sbRemoveStaff(a.user_id); $('#staffRes').innerHTML = ''; toast(`ลบ ${staffName(a)} แล้ว`); }
    catch (err) { toast('ลบไม่สำเร็จ: ' + err.message, true); }
    await accountViews();
};
// โทรศัพท์หาย: ผู้ดูแลระบบยกเลิกการยืนยันสองขั้นให้คนอื่น
$('#sfMfaOff').onclick = async () => {
  const a = staffEdit; if (!a) return;
  $('#staffDlg').close();
  if (!(await ask({ title: 'ยกเลิกการยืนยันตัวตนสองขั้นหรือไม่?', ok: 'ยืนยันการยกเลิก', body: `<p><b>${esc(staffName(a))}</b> จะเข้าสู่ระบบได้ด้วยรหัสผ่านเพียงอย่างเดียวจนกว่าจะเปิดใช้งานอีกครั้ง และต้องเข้าสู่ระบบใหม่ทุกเครื่อง</p><p>กรุณาตรวจสอบให้แน่ใจว่าผู้ขอเป็นเจ้าของบัญชีจริง เช่น สอบถามทางโทรศัพท์หรือพบด้วยตนเอง</p>` }))) return;
  try { await sbResetMfa(a.user_id); toast(`ยกเลิกการยืนยันตัวตนสองขั้นของ ${staffName(a)} แล้ว`); } catch (err) { toast('ดำเนินการไม่สำเร็จ: ' + err.message, true); }
  await accountViews();
};
$('#sbMyPw').onclick = async () => {
  if (sbUser) openPwDlg({ user_id: sbUser.id, login: staffLogin(), name: sbProfile?.name || '', is_me: true });
};
$('#pwCancel').onclick = () => $('#pwDlg').close();
$('#pwForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, btn = $('#pwSave'), t = pwTarget, res = $('#pwRes');
  const cur = $('#pwCur').value, pw = $('#pwNew').value;
  const bad = (t.is_me && !cur ? 'กรุณากรอกรหัสผ่านปัจจุบัน' : '') || pwProblem(pw, $('#pwNew2').value);
  if (bad) return res.innerHTML = note('bad', 'alert', esc(bad));
  btn.disabled = true; res.innerHTML = note('', 'refresh', 'กำลังบันทึก…'); icons($('#pwDlg'));
  try {
    if (t.is_me) { try { await sbCheckLogin(t.login, cur); } catch { throw new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง'); } }
    await sbSetPassword(t.user_id, t.login, pw);
    f.reset(); $('#pwDlg').close();
    toast(`เปลี่ยนรหัสผ่านของ ${staffName(t)} แล้ว`);
    await accountViews();
  } catch (err) { res.innerHTML = note('bad', 'alert', esc(err.message)); icons($('#pwDlg')); }
  finally { btn.disabled = false; }
};

// ประวัติการใช้งาน: โหลด 500 รายการล่าสุด แล้วค้นหา/กรองในเครื่อง ส่งออก CSV ได้
let HIST = [], histShow = 10;
const histType = m => /^(ลบข้อมูลการจอง|ใส่รหัสผ่านผิดตอนลบ)/.test(m) ? 'ลบข้อมูลการจอง' : /บัญชีเจ้าหน้าที่|รหัสผ่าน/.test(m) ? 'บัญชีเจ้าหน้าที่' : /^DEMO-|^(แก้สถานะที่กดผิด|ปรับราคา) DEMO-|^ลบ(แชท|การสนทนา)|คำขอ/.test(m) ? 'คำขอและสถานะ' : /ปฏิทิน|ปิดรถ/.test(m) ? 'ปฏิทินและวันปิดรถ' : /ย้ายข้อมูล/.test(m) ? 'ย้ายข้อมูล' : 'ข้อมูลเว็บไซต์ (รถ อัตรา สถานี ประกาศ)';
const histTime = at => new Date(at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
function histRows() {
  const t = $('#histQ').value.trim().toLowerCase(), ty = $('#histType').value, who = $('#histWho').value;
  return HIST.filter(c => (!ty || histType(c.message) === ty) && (!who || c.by_email === who) && (!t || plain(`${c.message} ${c.by_email || ''}`).toLowerCase().includes(t)));
}
function histView() {
  const rows = histRows();
  $('#sbHist').innerHTML = rows.length ? `${pageInfo(rows.length, histShow)}
    <table class="rt" role="table" aria-label="ประวัติการทำงาน"><thead role="rowgroup"><tr role="row"><th role="columnheader">เวลา</th><th role="columnheader">รายการ</th><th role="columnheader">ผู้ทำรายการ</th></tr></thead><tbody role="rowgroup">${rows.slice(0, histShow).map(c =>
      `<tr role="row"><td role="cell" data-label="เวลา">${esc(histTime(c.at))}</td><td role="cell" class="long" data-label="รายการ">${esc(c.message)}<div class="small muted">${esc(histType(c.message))}</div></td><td role="cell" data-label="ผู้ทำรายการ">${esc(c.by_email || '-')}</td></tr>`).join('')}</tbody></table>
    ${pageMore(rows.length, histShow, 'histMore')}`
    : `<p class="muted">${HIST.length ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีประวัติ'}</p>`;
}
function histFill(list) {
  HIST = list; histShow = pageSize('#histN');
  const types = [...new Set(HIST.map(c => histType(c.message)))], whos = [...new Set(HIST.map(c => c.by_email).filter(Boolean))];
  $('#histType').innerHTML = '<option value="">ทุกประเภท</option>' + types.map(t => `<option>${esc(t)}</option>`).join('');
  $('#histWho').innerHTML = '<option value="">ทุกคน</option>' + whos.map(w => `<option>${esc(w)}</option>`).join('');
  $('#histTools').hidden = $('#histCsv').hidden = !HIST.length;
  histView();
}
$('#sbLoadHist').onclick = async () => {
  $('#sbHist').innerHTML = '<div role="status"><span class="sronly">กำลังโหลด…</span><i class="skel line"></i><i class="skel line s2"></i><i class="skel line s3"></i></div>';
  try { histFill(await sbHistory(500)); }
  catch (err) { $('#sbHist').innerHTML = note('bad', 'alert', 'โหลดประวัติไม่สำเร็จ: ' + esc(err.message)); }
};
$('#histTools').oninput = $('#histTools').onchange = () => { histShow = pageSize('#histN'); histView(); };
$('#sbHist').onclick = e => { if (e.target.id === 'histMore') { const at = histShow; histShow += pageSize('#histN'); histView(); rowFocus('#sbHist', at); } };
$('#histCsv').onclick = () => csvDownload(`ประวัติการใช้งาน-${iso(today())}.csv`, ['เวลา', 'ประเภท', 'รายการ', 'ผู้ทำรายการ'],
  histRows().map(c => [histTime(c.at), histType(c.message), c.message, c.by_email || '']));

// ตรวจการเชื่อมต่อฐานข้อมูล
let diagText = '';
$('#diagRun').onclick = async () => {
  const btn = $('#diagRun'); btn.disabled = true;
  $('#diagRes').innerHTML = note('', 'refresh', 'กำลังตรวจสอบ…');
  try {
    const list = await sbDiagnose(), bad = list.filter(x => x.ok === false).length;
    const mark = ok => ok === true ? '✔' : ok === false ? '✖' : '–';
    $('#diagRes').innerHTML = note(bad ? 'bad' : 'ok', bad ? 'alert' : 'ok', bad ? `ไม่ผ่าน ${bad} ข้อ กรุณาดูวิธีแก้ไขในแต่ละข้อ` : 'ผ่านทุกข้อ ระบบพร้อมใช้งาน') +
      `<div class="scroll"><table><tbody>${list.map(x => `<tr><td style="width:32px;font-weight: 600;color:${x.ok === true ? 'var(--ok)' : x.ok === false ? 'var(--bad)' : 'var(--muted)'}">${mark(x.ok)}</td><td><b>${esc(x.name)}</b></td><td class="small">${esc(x.detail)}</td></tr>`).join('')}</tbody></table></div>`;
    diagText = `ผลตรวจการเชื่อมต่อ ${nowText()} · ${location.host}\n` + list.map(x => `${mark(x.ok)} ${x.name}${x.detail ? ' — ' + x.detail : ''}`).join('\n');
    $('#diagCopy').hidden = false;
  } catch (err) { $('#diagRes').innerHTML = note('bad', 'alert', 'ตรวจสอบไม่สำเร็จ: ' + esc(err.message)); }
  finally { btn.disabled = false; }
};
$('#diagCopy').onclick = async () => { try { await navigator.clipboard.writeText(diagText); copied($('#diagCopy'), 'คัดลอกแล้ว'); } catch { prompt('คัดลอกผลตรวจ', diagText); } };
// ครั้งแรกหลังเชื่อม Supabase: คัดลอกค่าเว็บจาก GitHub (หรือค่าเริ่มต้น) + คิวจาก GitHub + คำขอในเครื่องนี้ ขึ้นฐานข้อมูล
$('#sbMigrate').onclick = async () => {
  const res = $('#migRes'), btn = $('#sbMigrate');
  if (!canWrite()) return res.innerHTML = note('bad', 'alert', needLogin());
  btn.disabled = true;
  res.innerHTML = note('', 'refresh', 'กำลังย้ายข้อมูล…');
  try {
    const [c, gq] = await Promise.all([readShared(GITHUB.configPath), readShared(GITHUB.queuePath)]);
    showSync(await syncAll());
    if (lastSync.source === 'sberr') throw new Error(lastSync.err);
    let cfgMsg = 'ค่าของเว็บไซต์มีอยู่ในฐานข้อมูลแล้ว จึงไม่บันทึกทับ';
    if (cfgVersion === 0) {
      applyConfig(c.json);
      await publishConfig(buildConfig(), c.json ? 'ย้ายค่าของเว็บไซต์จาก GitHub' : 'บันทึกค่าเริ่มต้นของเว็บไซต์');
      cfgMsg = c.json ? 'คัดลอกค่าของเว็บไซต์ (รถ อัตรา สถานี สถานที่ท่องเที่ยว ประกาศ เงื่อนไข) จาก GitHub แล้ว' : 'ไม่พบค่าของเว็บไซต์บน GitHub จึงบันทึกค่าเริ่มต้นของเว็บไซต์';
    }
    const all = new Map();   // คำขอในเครื่องนี้ก่อน แล้วทับด้วยคิวบน GitHub (ใหม่กว่า)
    load().filter(q => q.st != null && !isSample(q)).forEach(q => { const r = cleanRecord(q); if (r) all.set(r.ref, r); });
    (gq.json?.bookings || []).forEach(b => { const r = cleanRecord(b); if (r) all.set(r.ref, r); });
    const rows = [...all.values()].map(toRow), sb = await sbInit();
    for (let i = 0; i < rows.length; i += 500)
      sbData(await sb.from('bookings').upsert(rows.slice(i, i + 500), { onConflict: 'ref', ignoreDuplicates: true }));
    const contacts = load().filter(q => q.name && all.has(q.ref)).map(contactRow);
    if (contacts.length) sbData(await sb.from('booking_contacts').upsert(contacts, { onConflict: 'ref', ignoreDuplicates: true }));
    sbLog(`ย้ายข้อมูลเข้าฐานข้อมูล: คำขอ ${rows.length} รายการ`);
    showSync(await syncAll());
    rateForm(currentRates()); destForm(true); placeForm(true); setForm(); render();
    res.innerHTML = note('ok', 'ok', `${cfgMsg}<br>คำขอ ${rows.length} รายการ (ไม่บันทึกทับรายการที่มีในฐานข้อมูลอยู่แล้ว) · ข้อมูลผู้ติดต่อ ${contacts.length} รายการ`);
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ย้ายข้อมูลไม่สำเร็จ: ' + esc(err.message)); }
  finally { btn.disabled = false; }
};

// ---------- แชทกับผู้เช่า (น้องรางส่งต่อมาที่นี่) ----------
// ผู้เช่าเข้าผ่าน chat_send ด้วยรหัสสนทนาแบบสุ่ม · เจ้าหน้าที่อ่านตาราง chat_* ตามสิทธิ์ · ตอบผ่าน chat_staff_reply
let CHATS = null, chatSel = '', chatMsgs = [], chatErr = '', chatBusy = false, chatFilter = 'open';   // chatFilter: open = กำลังคุย · closed = ปิดแล้ว
const chatUnread = c => new Date(c.last_customer_at) > new Date(c.staff_read_at);
const chatTime = t => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function loadChats() {
  if (!SB_ON || !sbStaff) { CHATS = null; chatErr = ''; return; }
  try { CHATS = await withTimeout(sbChatThreads(), 12000); chatErr = ''; }
  catch (e) { CHATS = null; chatErr = e.message; }
}
function chatBadge() {
  const n = (CHATS || []).filter(chatUnread).length, b = $('#cChat');
  if (b) setCount(b, n);
}
function chatList() {
  const L = $('#chList'), note = $('#chNote');
  note.innerHTML = chatErr ? `<p class="note bad" role="alert">${ic('alert', 18)} โหลดการสนทนาไม่สำเร็จ: ${esc(chatErr)} · หากเพิ่งปรับปรุงเว็บไซต์ กรุณารันไฟล์ supabase/schema.sql ใน Supabase ก่อน</p>` : '';
  if (!CHATS) { L.innerHTML = ''; return; }
  const nOpen = CHATS.filter(c => !c.closed).length, nClosed = CHATS.length - nOpen, shown = CHATS.filter(c => chatFilter === 'closed' ? c.closed : !c.closed);
  const tabs = `<div class="chat-tabs" role="group" aria-label="กรองการสนทนา"><button type="button" class="tabbtn" data-chtab="open" aria-pressed="${chatFilter === 'open'}">กำลังสนทนา <b>${nOpen}</b></button><button type="button" class="tabbtn" data-chtab="closed" aria-pressed="${chatFilter === 'closed'}">ปิดแล้ว <b>${nClosed}</b></button></div>`;
  L.innerHTML = tabs + (shown.length ? shown.map(c => `<div class="swipe" role="listitem"><button type="button" class="chat-it${c.id === chatSel ? ' sel' : ''}${chatUnread(c) ? ' unread' : ''}" data-chat="${esc(c.id)}">
      <span class="chat-top"><b>${esc(c.name || 'ผู้เช่า (ไม่ระบุชื่อ)')}</b><span class="small muted">${chatTime(c.last_at)}</span></span>
      <span class="small muted chat-sub">${c.closed ? '<span class="badge">ปิดแล้ว</span> ' : ''}${c.ref ? esc(c.ref) + ' · ' : ''}${esc(c.topic || 'ไม่ระบุหัวข้อ')}</span></button><div class="swacts"><button type="button" class="swbtn" data-swclose="${esc(c.id)}" data-to="${c.closed ? 0 : 1}">${ic(c.closed ? 'refresh' : 'ok', 20)} ${c.closed ? 'เปิดใหม่' : 'ปิด'}</button><button type="button" class="swbtn bad" data-swdel="${esc(c.id)}">${ic('trash', 20)} ลบ</button></div></div>`).join('')
    : chatFilter === 'closed' ? '<p class="muted" style="padding:16px">ยังไม่มีการสนทนาที่ปิดแล้ว</p>' : '<p class="muted" style="padding:16px">ยังไม่มีการสนทนาจากผู้เช่า เมื่อผู้เช่ากด "สนทนากับเจ้าหน้าที่" ในหน้าเว็บไซต์ รายการจะแสดงที่นี่</p>');
  chatBadge();
}
const chatDrafts = {};   // เลขสนทนา → คำตอบที่ส่งไม่สำเร็จขณะเปิดสนทนาอื่นอยู่
function chatPane() {
  const P = $('#chPane'), c = (CHATS || []).find(x => x.id === chatSel);
  if (!c) { P.innerHTML = `<p class="muted" style="padding:20px">${(CHATS || []).some(x => !!x.closed === (chatFilter === 'closed')) ? 'เลือกการสนทนาจากรายการ' : 'ข้อความของผู้เช่าจะแสดงที่นี่'}</p>`; return; }
  const keep = $('#chText')?.value || '', hadFocus = document.activeElement === $('#chText'), ss = $('#chText')?.selectionStart, se = $('#chText')?.selectionEnd;
  P.innerHTML = `<div class="chat-head"><div style="min-width:0"><b>${esc(c.name || 'ผู้เช่า (ไม่ระบุชื่อ)')}</b><div class="small muted">${esc(c.topic || 'ไม่ระบุหัวข้อ')}${c.ref ? ` · <button type="button" class="linkish" data-chatref="${esc(c.ref)}"><b>${esc(c.ref)}</b></button>` : ''}</div></div>
      <div class="chat-acts"><button type="button" class="btn small line" data-chatclose="${c.closed ? 0 : 1}">${c.closed ? 'เปิดสนทนาใหม่' : 'ปิดสนทนา'}</button>
        <button type="button" class="btn small danger" data-chatdel="${esc(c.id)}">${ic('x', 16)} ลบสนทนา</button></div></div>
    <div class="chat-log" id="chLog" role="log" aria-label="บทสนทนา" aria-live="polite" tabindex="0">${chatMsgs.map(m => `<div class="chat-m ${m.who}${m.wait ? ' wait' : ''}"><span class="chat-by">${m.who === 'staff' ? esc(m.by_name || 'เจ้าหน้าที่') : esc(c.name || 'ผู้เช่า')} · ${m.wait ? 'กำลังส่ง' : chatTime(m.created_at)}</span>${esc(m.body).replace(/\n/g, '<br>')}</div>`).join('') || '<p class="muted">ยังไม่มีข้อความ</p>'}</div>
    <form class="chat-form" id="chForm"><label class="sr" for="chText">ข้อความตอบผู้เช่า</label>
      <textarea id="chText" rows="2" maxlength="1000" enterkeyhint="send" placeholder="พิมพ์ข้อความตอบ${matchMedia('(pointer: coarse)').matches ? '' : ' (Enter = ส่ง · Shift+Enter = ขึ้นบรรทัดใหม่)'}"></textarea>
      <button class="btn grad" type="submit">${ic('send', 16)} ส่ง</button></form>
    <p class="small muted" style="margin:6px 0 0">ผู้เช่าจะเห็นชื่อที่ตั้งไว้ในบัญชีของท่าน และอ่านคำตอบได้เมื่อเปิดแผงน้องรางในหน้าเว็บไซต์ (ระบบตรวจสอบข้อความใหม่ทุกไม่กี่วินาที)</p>`;
  $('#chText').value = keep;
  if (hadFocus) { $('#chText').focus(); try { $('#chText').setSelectionRange(ss, se); } catch {} }
  const lg = $('#chLog'); lg.scrollTop = lg.scrollHeight;
}
async function chatOpen(id) {
  if (!SB_ON || !sbStaff) return;
  if (!CHATS) await loadChats();
  if (id) { chatSel = id; const c0 = (CHATS || []).find(x => x.id === id); if (c0) chatFilter = c0.closed ? 'closed' : 'open'; }
  chatList(); chatPane(); icons();
  if (!chatSel) return;
  if (chatDrafts[chatSel]) { const x = $('#chText'); x.value = [chatDrafts[chatSel], x.value].filter(Boolean).join('\n'); delete chatDrafts[chatSel]; }
  try {
    const my = chatSel, got = await withTimeout(sbChatMessages(my), 12000);
    if (my !== chatSel) return;   // สลับสนทนาระหว่างโหลด: ทิ้งผลของสนทนาเก่า
    chatMsgs = got;
    const c = (CHATS || []).find(x => x.id === chatSel);
    if (c && chatUnread(c)) { await sbChatRead(chatSel).catch(() => {}); c.staff_read_at = new Date().toISOString(); }
  } catch (e) { toast('โหลดข้อความไม่สำเร็จ: ' + e.message, true); }
  chatList(); chatPane(); icons();
}
function chatLive(kind, r) {
  if (!r) return;
  if (kind === 'chatThread' && r.deleted) return chatGone(r.id);
  if (kind === 'chatThread') {
    CHATS = [r, ...(CHATS || []).filter(x => x.id !== r.id)].sort((a, b) => String(b.last_at).localeCompare(String(a.last_at)));
  } else if (kind === 'chatMsg') {
    if (r.who === 'customer') { const c = (CHATS || []).find(x => x.id === r.thread); toast(`ข้อความใหม่จาก${c?.name ? ' ' + c.name : 'ผู้เช่า'}: ${String(r.body).slice(0, 40)}`, 'info', 'live'); }
    if (r.thread === chatSel && !chatMsgs.some(m => m.id === r.id)) chatMsgs = [...chatMsgs.filter(m => !(m.wait && r.who === 'staff' && m.body === r.body)), r];
  }
  if (curTab === 'chat') {
    const c = (CHATS || []).find(x => x.id === chatSel);
    if (c && chatUnread(c)) { sbChatRead(chatSel).catch(() => {}); c.staff_read_at = new Date().toISOString(); }
    chatList(); chatPane(); icons();
  } else chatBadge();
  alerts();
}
$('#chList').addEventListener('click', e => {
  const t = e.target.closest('[data-chtab]'); if (t) { chatFilter = t.dataset.chtab; const first = (CHATS || []).find(c => chatFilter === 'closed' ? c.closed : !c.closed); chatSel = first ? first.id : ''; chatMsgs = []; return chatOpen(); }
  const sc = e.target.closest('[data-swclose]'), sd = e.target.closest('[data-swdel]');
  if (sc || sd) return (sc ? chatSetClosed(sc.dataset.swclose, sc.dataset.to === '1') : chatDelete(sd.dataset.swdel)).then(() => { if (document.activeElement === document.body) ($('#chList .chat-it') || $('#chList [data-chtab][aria-pressed=true]'))?.focus({ preventScroll: true }); });
  const b = e.target.closest('[data-chat]'); if (b) chatOpen(b.dataset.chat);
});
// ปิด/เปิด/ลบสนทนา (ใช้ทั้งในแท็บแชทและหน้าแจ้งเตือน)
async function chatSetClosed(id, closed) {
  if (chatBusy) return toast('ระบบกำลังดำเนินการรายการก่อนหน้า กรุณารอสักครู่แล้วกดอีกครั้ง', true);
  chatBusy = true;
  try { await withTimeout(sbChatClosed(id, closed), 12000); const c = (CHATS || []).find(x => x.id === id); if (c) { c.closed = closed; c.staff_read_at = new Date().toISOString(); }
    if (chatSel === id) {   // ปิดแล้ว: รายการนี้ย้ายไปแท็บ "ปิดแล้ว" → เลือกสนทนาที่กำลังคุยรายการถัดไป · เปิดใหม่: ตามไปที่แท็บ "กำลังคุย"
      if (closed && chatFilter === 'open') { const nx = (CHATS || []).find(x => !x.closed); chatSel = nx ? nx.id : ''; chatMsgs = []; if (nx) chatOpen(); }
      if (!closed) chatFilter = 'open';
    }
    chatRefresh(); toast(closed ? 'ปิดการสนทนาแล้ว · ดูได้ที่แท็บ "ปิดแล้ว"' : 'เปิดการสนทนาใหม่แล้ว'); }
  catch (err) { toast('ทำรายการไม่สำเร็จ: ' + err.message, true); } finally { chatBusy = false; }
}
async function chatDelete(id) {
  if (chatBusy) return;
  const c = (CHATS || []).find(x => x.id === id);
  if (!await ask({ title: 'ลบการสนทนานี้หรือไม่?', hold: true, ok: 'ลบการสนทนา', body: `ข้อความทั้งหมดของ <b>${esc(c?.name || 'ผู้เช่า (ไม่ระบุชื่อ)')}</b> จะถูกลบถาวร ไม่สามารถกู้คืนได้ และผู้เช่าจะไม่เห็นประวัติการสนทนาอีก` })) return;
  chatBusy = true;
  try { await sbChatDelete(id); chatGone(id); toast('ลบการสนทนาแล้ว'); }
  catch (err) { toast('ลบไม่สำเร็จ: ' + err.message, true); } finally { chatBusy = false; }
}
function chatGone(id) {
  CHATS = (CHATS || []).filter(x => x.id !== id);
  if (chatSel === id) { chatSel = ''; chatMsgs = []; }
  chatRefresh();
}
function chatRefresh() { chatList(); chatPane(); alerts(); icons(); }
$('#chPane').addEventListener('click', async e => {
  const o = e.target.closest('[data-chatref]'); if (o) return openRef(o.dataset.chatref);
  const d = e.target.closest('[data-chatdel]'); if (d) return chatDelete(d.dataset.chatdel);
  const b = e.target.closest('[data-chatclose]'); if (b) chatSetClosed(chatSel, b.dataset.chatclose === '1');
});
$('#chPane').addEventListener('keydown', e => { if (e.target.id === 'chText' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chForm').requestSubmit(); } });
$('#chPane').addEventListener('submit', async e => {
  e.preventDefault(); if (e.target.id !== 'chForm' || chatBusy) return;
  const t = $('#chText'), v = t.value.trim(); if (!v) return;
  chatBusy = true;
  const tid = chatSel, me = { id: 'wait', wait: true, thread: tid, who: 'staff', by_name: 'ท่าน', body: v, created_at: new Date().toISOString() };
  const unwait = () => { chatMsgs = chatMsgs.filter(m => m !== me); };
  chatMsgs = [...chatMsgs, me]; t.value = ''; chatPane(); icons(); $('#chText').focus();   // แสดงทันที · ส่งไม่สำเร็จ = นำออกและคืนข้อความในช่อง
  try {
    const id = await withTimeout(sbChatReply(tid, v), 12000);
    unwait(); me.id = id; me.wait = false;
    if (tid === chatSel && !chatMsgs.some(m => m.id === id)) chatMsgs = [...chatMsgs, me];
    const c = CHATS.find(x => x.id === tid); if (c) { if (c.closed && tid === chatSel) chatFilter = 'open'; c.last_at = me.created_at; c.closed = false; c.staff_read_at = me.created_at; }
    if (tid !== chatSel) { toast('ส่งคำตอบแล้ว'); chatList(); return; }
    chatList(); chatPane(); icons();
  } catch (err) {
    unwait(); if (tid === chatSel) { chatPane(); icons(); $('#chText').value = [v, $('#chText').value].filter(Boolean).join('\n'); $('#chText').focus(); }
    else chatDrafts[tid] = [chatDrafts[tid], v].filter(Boolean).join('\n');
    toast('ส่งไม่สำเร็จ: ' + err.message + (tid === chatSel ? '' : ' · ข้อความยังอยู่ในการสนทนาเดิม'), true);
  } finally { chatBusy = false; }
});

// อัปเดตสดของปฏิทินงานและผลประเมิน (เฉพาะเจ้าหน้าที่) · วาดใหม่รวบเป็นครั้งเดียว
let liveT;
function liveRender() {
  clearTimeout(liveT);
  liveT = setTimeout(() => {
    render();
    if (!$('#t-verify').hidden && lastVer.trim()) verify(lastVer);
    icons();
  }, 200);
}
function startStaffLive() {
  sbLiveStaff((kind, r) => {
    if (kind === 'ratings' && r?.ref) {
      RATINGS = [r, ...(RATINGS || []).filter(x => x.ref !== r.ref)];
      toast(`ได้รับผลประเมินใหม่ ${r.ref}: ${r.overall}/5`, 'info', 'live');
    }
    if (kind === 'chatThread' || kind === 'chatMsg') return chatLive(kind, r);
    liveRender();
  });
}
// ---------- เริ่มต้น ----------
async function startApp(hello) {   // hello = รอปุ่มแสดงผลสำเร็จ · เริ่มดึงข้อมูลไปพร้อมกันจึงไม่เข้าช้าลง
  if (SB_ON) save(load().filter(q => !isSample(q)));   // ข้อมูลตัวอย่างค้างจากรุ่นก่อน ห้ามปนคิวจริง
  const sync = syncAll(), tab = savedTab();   // อ่านก่อน render() ซึ่งอาจเปลี่ยนเมนูให้บัญชีที่เห็นบางเมนู
  if (hello) { await hello; if (SB_ON && !sbStaff) return showGate(); }   // ออกจากระบบไปแล้วระหว่างรอ
  $('#gate').hidden = true; $('.app').hidden = false;
  sbPanel();
  showSync(await sync);
  await Promise.all([loadEvents(), loadRatings(), loadChanges(), loadChats(), loadPays(), ovLoad()]);
  if (!eventsErr) await evResume();
  rateForm(currentRates()); destForm(); placeForm(true); setForm(); walkInit();
  render();
  icons();
  window.appReady?.();
  syncStations();   // รายชื่อสถานีในฐานข้อมูลเป็นรุ่นเก่า (เช่น เพิ่งเปลี่ยนเป็นสมุดรหัส) → อัปเดตให้อัตโนมัติ   // วาดหน้าเสร็จ (js/guard.js ไม่ต้องเตือน)
  if (SB_ON && sbClient) {
    // อัปเดตสด: คำขอใหม่จากผู้เช่า การยืนยันของเจ้าหน้าที่คนอื่น และการแก้ค่าเว็บ
    let seenCfg = cfgVersion;
    sbLive((kind, r, was) => {
      if (kind === 'bookings' && !was && r.st === 0) { const n = (+$('#toasts [data-n]')?.dataset.n || 0) + 1; toast(n > 1 ? `มีคำขอใหม่ ${n} รายการ` : `มีคำขอใหม่ ${r.ref}`, 'info', 'newreq').dataset.n = n; }
      if (kind === 'bookings') loadChanges().then(liveRender);
      if (kind === 'config' && !r?.mine) toast('มีการแก้ไขข้อมูลเว็บไซต์จากเครื่องอื่น', 'info', 'live');
      if (kind === 'config' && !r?.mine) { destForm(); cfgChanged(); icons(); }
      if (kind === 'resync' && seenCfg !== cfgVersion) { destForm(); cfgChanged(); }   // ระหว่างที่หลุดการเชื่อมต่อ มีคนแก้ค่าเว็บ
      seenCfg = cfgVersion;
      if (kind === 'resync') Promise.all([loadEvents(), loadRatings(), loadChanges(), loadChats(), loadPays()]).then(() => { if (curTab === 'chat') chatOpen(); else chatRefresh(); liveRender(); autoPush(); });
      liveRender();
    });
    startStaffLive();
    // session หมดอายุหรือถูกเพิกถอน: กลับไปหน้าเข้าสู่ระบบ
    sbClient.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && !loggingOut) { loggingOut = true; dropContacts(q => q.pub || q.dbc); location.reload(); } });
  }
  restoreTab(tab);
  autoPush();
}
(async () => {
  icons();
  zoomControl();
  // เมนูตามที่เก็บข้อมูลที่ใช้ (Supabase หรือ GitHub)
  $('.si[data-tab="github"]').hidden = SB_ON;
  $('.si[data-tab="sb"]').hidden = !SB_ON;
  $('.si[data-tab="chat"]').hidden = !SB_ON;
  $('#seed').hidden = $('#wipe').hidden = SB_ON;   // เครื่องมือของโหมด GitHub/ทดลองเท่านั้น
  $('#refresh').title = `ดึงข้อมูลล่าสุดจาก${CLOUD}`;
  if (SB_ON) {
    // เลิกใช้การจำเข้าสู่ระบบแบบถาวรของรุ่นก่อน
    try { localStorage.removeItem(`sb-${new URL(SUPABASE.url).host.split('.')[0]}-auth-token`); } catch {}
    let msg = '';
    try { await withTimeout(sbAuth(), 12000); } catch (e) { msg = sbErr(e); }
    if (!sbStaff) return showGate(msg);
  }
  await startApp();
})();

// เตือนก่อนออก/รีเฟรชเมื่อมีฟอร์มที่แก้ค้างยังไม่เผยแพร่ (ฟอร์มรถ อัตรา ที่เที่ยว ตั้งค่า)
{
  const FORMS = '#ghForm';   // อัตรา ที่เที่ยว ตั้งค่า ใช้ cfgDirty (ล้างเมื่อเผยแพร่สำเร็จหรือยกเลิกการแก้ไขเท่านั้น) · ฟอร์มรถใช้ carEdited()
  let dirty = false;
  document.addEventListener('input', e => { if (e.target.closest && e.target.closest(FORMS)) dirty = true; });
  document.addEventListener('submit', e => { if (e.target.closest && e.target.closest(FORMS)) dirty = false; });
  addEventListener('beforeunload', e => {
    if (loggingOut) return;   // ถามไปแล้วก่อนออกจากระบบ
    if (cfgDirty.size || carEdited() || (dirty && [...document.querySelectorAll(FORMS)].some(f => !f.hidden && f.offsetParent))) { e.preventDefault(); e.returnValue = ''; }
  });
}
