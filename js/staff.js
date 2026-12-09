// =====================================================================
//  หลังบ้านเจ้าหน้าที่
// =====================================================================
const STAFF = 'เจ้าหน้าที่';
const ALL_ST = [0, 1, 2, 3, 4, -1, -2];
let pick = -1, view = new Date(), selDay = iso(today()), pendingImport = null;
view.setDate(1);
const DEFAULTS = JSON.parse(JSON.stringify({ cars: CARS.map(c => ({ cap: c.cap, rates: c.rates })), holidays: HOLIDAYS.extra, rateVersion: SITE.rateVersion }));
const ymLabel = ym => toDate(ym + '-01').toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
const bar = (label, n, max, color, extra = '') =>
  `<div><div style="display:flex;justify-content:space-between;gap:8px"><span>${label}</span><b style="white-space:nowrap">${n}${extra}</b></div>
   <div class="bar"><span style="width:${max ? Math.min(100, n / max * 100) : 0}%;--c:${color}"></span></div></div>`;
const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

// ---------- แถบด้านข้างและแท็บ ----------
function show(tab) {
  $$('.si[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab));
  $$('.tab').forEach(s => s.hidden = s.id !== 't-' + tab);
  $('#title').textContent = $(`.si[data-tab="${tab}"] .lbl`).textContent;
  $('#side').classList.remove('open');
  if (tab === 'ratings' && SB_ON && sbStaff && !RATINGS) loadRatings().then(() => { ratingsView(); alerts(); });
}
$$('.si[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
$('#burger').onclick = () => $('#side').classList.toggle('open');
try { if (localStorage.getItem('sideMini') === '1') $('#side').classList.add('mini'); } catch {}
$('#collapse').onclick = () => { const m = $('#side').classList.toggle('mini'); try { localStorage.setItem('sideMini', m ? '1' : '0'); } catch {} };

function render() { overview(); requests(); reports(); fleet(); cloudCard(); alerts(); ratingsView(); }

// ---------- บันทึกขึ้นที่เก็บข้อมูลกลาง (Supabase หรือ GitHub) ----------
async function publish(q, msg) {
  if (!canWrite()) { toast(`บันทึกในเครื่องนี้แล้ว (${SB_ON ? 'ยังไม่ได้เข้าสู่ระบบ' : 'ยังไม่ได้เชื่อม GitHub'})`); return false; }
  try { await publishRecord(q, msg); const l = load(); const i = l.findIndex(x => x.ref === q.ref); if (i >= 0) { l[i].pub = true; save(l); } toast(`อัปเดตขึ้น${CLOUD}แล้ว`); return true; }
  catch (e) { toast(`อัปเดต${CLOUD}ไม่สำเร็จ: ${e.message} (ข้อมูลยังอยู่ในเครื่องนี้)`, true); return false; }
}
async function refresh() {
  $('#sync').textContent = 'กำลังโหลด…';
  showSync(await syncAll());
  await Promise.all([loadEvents(), loadRatings()]);   // ปฏิทินงานและผลประเมิน (เฉพาะเจ้าหน้าที่)
  render();
}
$('#refresh').onclick = refresh;

function cloudCard() {
  const on = canWrite(), tab = SB_ON ? 'sb' : 'github';
  const [title, text] = SB_ON
    ? (on ? ['● เข้าสู่ระบบแล้ว', `${esc(sbUser?.email || '')}<br>ยืนยันคิวและแก้ข้อมูลแล้ว ทุกเครื่องเห็นทันที`]
      : sbUser ? ['○ บัญชีนี้ไม่ใช่เจ้าหน้าที่', 'ดูคิวได้ แต่ยืนยันและแก้ข้อมูลไม่ได้'] : ['○ ยังไม่เข้าสู่ระบบ', 'ดูคิวได้ แต่ยืนยันและแก้ข้อมูลไม่ได้'])
    : (on ? ['● เชื่อม GitHub แล้ว', 'การยืนยันและแก้อัตราจะอัปเดตขึ้น repo ทันที'] : ['○ ยังไม่เชื่อม GitHub', 'ตอนนี้แก้ได้เฉพาะในเครื่องนี้']);
  $('#ghCard').innerHTML = `<b>${title}</b> ${text}
    <button class="btn small" style="margin-top:10px;background:#fff;color:var(--ink);border-color:#fff" onclick="show('${tab}')">${on ? 'ตั้งค่า' : SB_ON ? 'เข้าสู่ระบบ' : 'เชื่อมต่อ'}</button>`;
}

// ---------- ภาพรวมและปฏิทินงาน ----------
// ประเภทงานในปฏิทิน: 3 แบบแรกระบบสร้างจากคิวเอง · ปิดรถเก็บในค่าเว็บ (ลูกค้าเห็นว่าไม่ว่าง) · ที่เหลือเป็นงานของเจ้าหน้าที่
const EV_TYPES = {
  trip:    { name: 'เดินทาง (กันคิวแล้ว)', color: '#047857', icon: 'train' },
  pending: { name: 'คำขอรอยืนยัน', color: '#D97706', icon: 'inbox' },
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

// รายการทั้งหมดในปฏิทินของวันหนึ่ง (ตามกลุ่มรถที่เลือก และประเภทที่เปิดแสดง)
function dayItems(day, all = load(), withHidden = false) {
  const out = [], on = t => withHidden || !evHide.has(t);
  all.forEach(q => {
    if (q.st == null || !carOk(q.car)) return;
    if (q.st >= 0 && q.st < 4 && covers(q, day) && on(q.st === 0 ? 'pending' : 'trip'))
      out.push({ type: q.st === 0 ? 'pending' : 'trip', ref: q.ref, color: CARS[q.car].color, cls: q.st === 0 ? 'pending' : '',
        label: `${q.st === 0 ? '…' : '✔'} ${q.date !== day ? '↺ ' : ''}${q.org || q.name || q.ref}` });
    if ((q.st === 0 || q.st === 1) && submitDeadline(q.date) === day && on('due'))
      out.push({ type: 'due', ref: q.ref, color: EV_TYPES.due.color, cls: 'due', label: `ยื่นหนังสือ ${q.ref}` });
  });
  if (on('close')) CLOSURES.forEach(c => { if (carOk(c.car) && c.from <= day && day <= c.to)
    out.push({ type: 'close', closure: c, color: EV_TYPES.close.color, cls: 'closed', label: `ปิด ${CARS[c.car].name}${c.n ? ` ${c.n} ${CARS[c.car].unit}` : ''}` }); });
  EVENTS.forEach(e => { if (carOk(e.car) && e.starts <= day && day <= e.ends && on(e.kind))
    out.push({ type: e.kind, ev: e, color: EV_TYPES[e.kind].color, cls: 'task', label: e.title }); });
  return out;
}

function overview() {
  const all = load(), a = all.filter(q => pick < 0 || q.car === pick), now = iso(today()), in7 = iso(addDays(today(), 7));
  const pend = all.filter(q => q.st === 0).length;
  $('#cPending').hidden = !pend; $('#cPending').textContent = pend;
  $('#pills').innerHTML = [['ทุกกลุ่ม', -1, '#14142B'], ...CARS.map((c, i) => [c.name, i, c.color])]
    .map(([n, i, c]) => `<button class="pill" style="--c:${c}" data-car="${i}" aria-pressed="${pick === i}">${n}<b>${all.filter(q => i < 0 || q.car === i).length}</b></button>`).join('');
  $('#stats').innerHTML = [
    ['inbox', 'คำขอใหม่ รอยืนยัน', a.filter(q => q.st === 0).length, 'var(--warn)', 'var(--warn-bg)'],
    ['ok', 'กันคิวแล้ว', a.filter(q => q.st >= 1 && q.st < 4).length, 'var(--ok)', 'var(--ok-bg)'],
    ['calendar', 'เดินทางภายใน 7 วัน', a.filter(q => holds(q) && q.st < 4 && q.date >= now && q.date <= in7).length, 'var(--bad)', 'var(--bad-bg)'],
    ['baht', 'มูลค่าที่กันคิวแล้ว', baht(a.filter(holds).reduce((s, q) => s + q.price, 0)), 'var(--brand)', 'var(--soft)'],
  ].map(([i, t, n, c, bg]) => `<div class="card"><span class="ib" style="color:${c};background:${bg}">${ic(i)}</span>${t}<strong style="color:${c}">${n}</strong></div>`).join('');

  $('#month').textContent = view.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const ym = iso(view).slice(0, 7), days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const counts = {};
  let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(view.getDay());
  for (let d = 1; d <= days; d++) {
    const day = `${ym}-${String(d).padStart(2, '0')}`;
    dayItems(day, all, true).forEach(x => counts[x.type] = (counts[x.type] || 0) + 1);
    const items = dayItems(day, all), shown = items.slice(0, 4);
    g += `<button class="day ${isWorkday(toDate(day)) ? '' : 'off'} ${day === now ? 'today' : ''} ${day === selDay ? 'sel' : ''}" data-day="${day}" aria-label="${thDate(day)} ${items.length} รายการ">
      <b>${d}</b>${shown.map(x => `<span class="ev ${x.cls}" style="--c:${x.color}">${esc(x.label)}</span>`).join('')}${items.length > shown.length ? `<span class="more">+${items.length - shown.length} รายการ</span>` : ''}</button>`;
  }
  $('#cal').innerHTML = g;
  $('#evTypes').innerHTML = Object.entries(EV_TYPES).map(([k, t]) =>
    `<button type="button" class="evtype" data-type="${k}" aria-pressed="${!evHide.has(k)}" style="--c:${t.color}">${ic(t.icon, 16)} ${t.name} <b>${counts[k] || 0}</b></button>`).join('');
  const warn = SB_ON && !sbStaff ? 'เข้าสู่ระบบเจ้าหน้าที่เพื่อดูและเพิ่มนัดหมาย/ประชุม (วันปิดรถทุกคนเห็น)'
    : eventsErr ? `นัดหมาย/ประชุมยังใช้ไม่ได้: ${eventsErr}` : !SB_ON ? 'โหมด GitHub: นัดหมาย/ประชุมเก็บในเครื่องนี้เท่านั้น · วันปิดรถเผยแพร่ขึ้น GitHub' : '';
  $('#evWarn').hidden = !warn; $('#evWarn').innerHTML = warn ? `${ic('help', 16)} ${esc(warn)}` : '';

  $('#dayTitle').textContent = 'คิวรถ ' + thDate(selDay);
  $('#occ').innerHTML = CARS.map((c, i) => {
    const u = used(i, selDay), cap = capOn(i, selDay), closed = closedUnits(i, selDay), p = all.filter(q => q.car === i && covers(q, selDay) && q.st === 0).length;
    return bar(`${esc(c.name)} ${isClosed(i, selDay) ? '<span class="badge bad">ปิดรถ</span>' : u >= cap ? '<span class="badge bad">เต็ม</span>' : `<span class="badge ok">ว่าง ${cap - u}</span>`}`, u, cap, c.color, ` / ${cap}`) +
      (closed && !isClosed(i, selDay) ? `<p class="small" style="margin:0;color:var(--bad)">ปิดซ่อม ${closed} ${esc(c.unit)} (ปกติ ${c.cap})</p>` : '') +
      (p ? `<p class="small muted" style="margin:0">รอยืนยัน ${p} คำขอ</p>` : '');
  }).join('');
  const todays = dayItems(selDay, all, true).filter(x => !['trip', 'pending'].includes(x.type));
  $('#dayEvents').innerHTML = todays.length ? `<h4 style="margin:18px 0 8px">งานวันนี้</h4>` + todays.map(x => itemRow(x, false)).join('') : '';

  // งานที่จะถึง: เดินทาง กำหนดยื่นหนังสือ ปิดรถ และงานของเจ้าหน้าที่ (เรียงตามวัน)
  const up = [];
  a.forEach(q => {
    if (q.st >= 0 && q.st < 4 && q.date >= now) up.push({ day: q.date, type: q.st === 0 ? 'pending' : 'trip', ref: q.ref, label: `${q.org || q.name || q.ref} · ${CARS[q.car].name}` });
    if ((q.st === 0 || q.st === 1) && submitDeadline(q.date) >= now) up.push({ day: submitDeadline(q.date), type: 'due', ref: q.ref, label: `ยื่นหนังสือและมัดจำ ${q.ref}` });
  });
  CLOSURES.forEach(c => { if (carOk(c.car) && c.to >= now) up.push({ day: c.from > now ? c.from : now, type: 'close', closure: c, label: `ปิด ${CARS[c.car].name} ${rangeText(c.from, c.to)}` }); });
  EVENTS.forEach(e => { if (carOk(e.car) && e.ends >= now) up.push({ day: e.starts > now ? e.starts : now, type: e.kind, ev: e, label: e.title }); });
  const list = up.filter(x => !evHide.has(x.type)).sort((x, y) => x.day.localeCompare(y.day)).slice(0, 8);
  $('#upcoming').innerHTML = list.length ? list.map(x => itemRow(x, true)).join('') : '<p class="muted">ยังไม่มี</p>';
}
// แถวงาน 1 รายการ (ใช้ในงานวันนี้และงานที่จะถึง)
function itemRow(x, withDay) {
  const t = EV_TYPES[x.type], c = x.closure, e = x.ev;
  const sub = c ? `${rangeText(c.from, c.to)}${c.note ? ' · ' + esc(c.note) : ''}` : e ? `${rangeText(e.starts, e.ends)}${e.car != null ? ' · ' + esc(CARS[e.car].name) : ''}${e.note ? ' · ' + esc(e.note) : ''}` : '';
  const btn = c ? `data-close="${c.id}"` : e ? `data-ev="${esc(e.id)}"` : x.ref ? `data-open="${x.ref}"` : '';
  return `<div class="evrow" style="--c:${t.color}">
    <span class="dot">${ic(t.icon, 16)}</span>
    <div style="flex:1;min-width:0">${withDay ? `<button type="button" class="linkish" data-goday="${x.day}"><b>${thShort(x.day)}</b> <span class="small muted" style="white-space:nowrap">(${whenText(x.day)})</span></button><br>` : ''}
      <span class="small" style="color:${t.color};font-weight:700">${t.name}</span><br>${esc(x.label)}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</div>
    ${btn ? `<button type="button" class="iconbtn evbtn" ${btn} title="${x.ref ? 'เปิดคำขอ' : 'แก้ไข'}" aria-label="${x.ref ? 'เปิดคำขอ ' + x.ref : 'แก้ไข ' + esc(x.label)}">${ic(x.ref ? 'search' : 'edit', 16)}</button>` : ''}</div>`;
}
function goDay(day) { selDay = day; view = toDate(day); view.setDate(1); show('overview'); overview(); icons(); }
function openRef(ref) { show('verify'); $('#vf').ref.value = ref; verify(ref); icons(); }
$('#pills').onclick = e => { const b = e.target.closest('[data-car]'); if (b) { pick = +b.dataset.car; overview(); icons(); } };
$('#cal').onclick = e => { const b = e.target.closest('[data-day]'); if (b) { selDay = b.dataset.day; overview(); icons(); } };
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
  else if (t.dataset.goday) goDay(t.dataset.goday);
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
  $('#evTitleHint').textContent = close ? 'เหตุผลที่ปิด ลูกค้าเห็นข้อความนี้ เช่น ซ่อมบำรุงประจำปี' : 'เช่น นัดผู้เช่าดูรถ, ประชุมวางแผนคิวเดือนหน้า';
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
  EF('car').innerHTML = '<option value=""></option>' + CARS.map((c, i) => `<option value="${i}">${esc(c.group)} ${esc(c.name)}${c.hidden ? ' (ซ่อน)' : ''}</option>`).join('');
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
  for (const d of daysOf(c.from, c.to)) {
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
  if (ends < starts) return res.innerHTML = note('bad', 'alert', 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม');
  if ((toDate(ends) - toDate(starts)) / 864e5 > 366) return res.innerHTML = note('bad', 'alert', 'ช่วงวันยาวได้ไม่เกิน 1 ปี');
  if (close && car == null) return res.innerHTML = note('bad', 'alert', 'กรุณาเลือกกลุ่มรถที่ปิด');
  if (!close && !title) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่หัวข้อ');
  if (evBusy) return;   // กำลังบันทึกอยู่ (กดซ้ำ/กด Enter ซ้ำ) ไม่ให้เกิดรายการซ้ำ
  evBusy = true;
  const btn = e.submitter; if (btn) btn.disabled = true;
  try {
    if (close) {
      if (!canWrite()) throw new Error(needLogin());
      const n = Math.min(99, Math.max(0, Math.round(+EF('n').value || 0)));
      const rec = { id: evEdit.src?.id || newRef().slice(5).toLowerCase(), car, from: starts, to: ends, n, note: title };
      const clash = closureClash(rec, evEdit.src?.id);
      if (clash.length && !confirm(`ช่วงนี้มีคิวที่ยืนยันแล้ว ${clash.length} รายการ (${clash.slice(0, 5).join(', ')}) ซึ่งรถจะไม่พอเมื่อปิด\nระบบจะไม่ยกเลิกให้ ต้องติดต่อผู้เช่าเอง — ปิดรถต่อหรือไม่?`)) return;
      res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
      showSync(await saveConfig(() => ({ closures: [...CLOSURES.filter(c => c.id !== rec.id), rec] }),
        `${evEdit.src ? 'แก้การปิดรถ' : 'ปิดรถ'}: ${CARS[car].name} ${starts}${ends !== starts ? ' ถึง ' + ends : ''}${n ? ` (${n} ${CARS[car].unit})` : ''}`));
      toast(`บันทึกวันปิดรถขึ้น${CLOUD}แล้ว หน้าตรวจคิวของลูกค้าแสดงว่าไม่ว่าง`);
    } else {
      await saveEvent({ id: evEdit.src?.id, kind, title, starts, ends, car, note: cleanText(EF('note').value, 500) || '' });
      toast(SB_ON ? 'บันทึกงานในปฏิทินแล้ว เจ้าหน้าที่ทุกเครื่องเห็นทันที' : 'บันทึกงานในเครื่องนี้แล้ว');
    }
    $('#evDlg').close();
    selDay = starts; render(); icons();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'บันทึกไม่สำเร็จ: ' + esc(err.message)); }
  finally { evBusy = false; if (btn) btn.disabled = false; }
};
$('#evDel').onclick = async () => {
  if (!evEdit || !$('#evDlg').open) return;
  const { kind, src } = evEdit, res = $('#evRes');
  if (evBusy || !src || !confirm(kind === 'close' ? `ยกเลิกการปิด ${CARS[src.car].name} ${rangeText(src.from, src.to)}?\nลูกค้าจะจองวันนั้นได้อีกครั้ง` : `ลบงาน "${src.title}"?`)) return;
  evBusy = true; $('#evDel').disabled = true;
  try {
    if (kind === 'close') {
      if (!canWrite()) throw new Error(needLogin());
      showSync(await saveConfig(() => ({ closures: CLOSURES.filter(c => c.id !== src.id) }), `ยกเลิกการปิดรถ: ${CARS[src.car].name} ${src.from}`));
    } else await deleteEvent(src);
    $('#evDlg').close(); toast('ลบแล้ว'); render(); icons();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ลบไม่สำเร็จ: ' + esc(err.message)); }
  finally { evBusy = false; $('#evDel').disabled = false; }
};

// ---------- คำขอ ----------
$('#fst').innerHTML = '<option value="">ทุกสถานะ</option>' + ALL_ST.map(s => `<option value="${s}">${statusName(s)}</option>`).join('');
function actions(q) {
  const b = [];
  if (q.st >= 0 && q.st < 4) b.push(`<button class="btn small grad" data-act="next" data-ref="${q.ref}">→ ${FLOW[q.st + 1]}</button>`);
  if (q.st === 0) b.push(`<button class="btn small danger" data-act="reject" data-ref="${q.ref}">ปฏิเสธ</button>`);
  if (q.st >= 1 && q.st < 4) b.push(`<button class="btn small danger" data-act="cancel" data-ref="${q.ref}">ยกเลิก</button>`);
  if (!q.pub && q.st != null && canWrite()) b.push(`<button class="btn small soft" data-act="push" data-ref="${q.ref}">${ic('cloud')} อัปขึ้น${CLOUD}</button>`);
  return `<div class="actions" style="margin:0;gap:6px">${b.join('')}</div>`;
}
function requests() {
  const text = $('#q').value.trim().toLowerCase(), st = $('#fst').value;
  const rows = load()
    .filter(q => q.st != null && (st === '' || q.st === +st))
    .filter(q => !text || [q.ref, q.name, q.org, q.phone, oriName(q), destName(q)].join(' ').toLowerCase().includes(text))
    .sort((x, y) => (y.st === 0) - (x.st === 0) || x.date.localeCompare(y.date));
  $('#table').innerHTML = rows.length ? `<table>
    <thead><tr><th>เลขอ้างอิง / ผู้ติดต่อ</th><th>รถ / เส้นทาง</th><th>วันเดินทาง</th><th class="num">ค่าเช่า</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
    <tbody>${rows.map(q => `<tr>
      <td><b>${q.ref}</b> ${q.pub ? `<span title="อยู่ใน${CLOUD}แล้ว" style="color:var(--ok)">${ic('cloud')}</span>` : ''}
        ${q.st === 0 && priceOf(q.car, q.dest, q.date, q.trip, q.back, q.ori) !== q.price ? '<br><span class="badge bad">ราคาไม่ตรงตาราง</span>' : ''}
        <br>${q.name ? esc(q.name) : `<span class="muted">${SB_ON && !canWrite() ? 'เข้าสู่ระบบเพื่อดูผู้ติดต่อ' : 'ไม่มีข้อมูลผู้ติดต่อในเครื่องนี้'}</span>`}${q.org ? '<br>' + esc(q.org) : ''}
        <br><span class="small muted">${esc(q.phone || '')}</span></td>
      <td><span class="chip" style="--c:${CARS[q.car].color}">${CARS[q.car].name}</span><br><span class="small">${esc(routeName(q))}</span></td>
      <td>${thDate(q.date)}${lastDay(q) !== q.date ? `<br>กลับ ${thDate(lastDay(q))}` : ''}<br><span class="small muted">${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${q.people ? ' · ' + q.people + ' คน' : ''}</span></td>
      <td class="num">${baht(q.price)}</td>
      <td>${badge(q.st)}</td>
      <td>${actions(q)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">ไม่มีคำขอ</p>';
}
$('#q').oninput = requests;
$('#fst').onchange = requests;

async function act(ref, kind) {
  if (kind !== 'push' && canWrite()) showSync(await syncAll());   // ดึงคิวล่าสุดก่อน กันยืนยันซ้อน
  const list = load(), q = list.find(x => x.ref === ref);
  if (!q) return;
  if (kind === 'push') return publish(q, `เพิ่มคำขอ ${ref}`).then(render);
  let st;
  if (kind === 'next') {
    const f = q.st === 0 && freeSpan(q.car, q.date, lastDay(q), q.ref);   // ไป-กลับ: ต้องว่างทุกวันจนถึงวันกลับ
    if (f && f.left <= 0)
      return render(), toast(`ยืนยันไม่ได้: ${CARS[q.car].name} วันที่ ${thDate(f.day)} ${f.closed ? 'ปิดรถ (ซ่อมบำรุง)' : 'เต็มแล้ว'}`, true);
    st = q.st + 1;
  } else {
    if (!confirm(`${kind === 'reject' ? 'ปฏิเสธ' : 'ยกเลิก'}คำขอ ${ref} ใช่หรือไม่`)) return render();
    st = kind === 'reject' ? -1 : -2;
  }
  // Supabase: เปลี่ยนสถานะในฐานข้อมูล (ตรวจคิวเต็มอีกชั้น กันเจ้าหน้าที่ 2 คนยืนยันพร้อมกันจนเกินจำนวนรถ)
  if (SB_ON && q.pub && canWrite()) {
    try { Object.assign(q, await sbSetStatus(q, st, `${ref}: ${statusName(st)}`), { pub: true }); save(list); toast(`${statusName(st)} · อัปเดตขึ้น${CLOUD}แล้ว`); }
    catch (e) { toast('เปลี่ยนสถานะไม่สำเร็จ: ' + e.message, true); showSync(await syncAll()); }
    render();
    if ($('#vf').ref.value.trim().toUpperCase() === ref) verify(ref);
    return;
  }
  q.st = st;
  (q.log = q.log || []).push({ t: nowText(), st: q.st, by: STAFF });
  save(list);
  render();
  await publish(q, `${ref}: ${statusName(q.st)}`);
  render();
  if ($('#vf').ref.value.trim().toUpperCase() === ref) verify(ref);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { b.disabled = true; act(b.dataset.ref, b.dataset.act); }
});

// ---------- นำเข้าคำขอจากลิงก์/QR ของลูกค้า ----------
function previewImport(link) {
  const m = String(link).match(/#import=([A-Za-z0-9_-]+)/);
  const q = m && unpackRequest(m[1]);
  $('#cImport').hidden = !q;
  if (!q) { $('#impRes').innerHTML = note('bad', 'alert', 'ลิงก์ไม่ถูกต้องหรือข้อมูลเสียหาย'); return; }
  pendingImport = q;
  const again = priceOf(q.car, q.dest, q.date, q.trip, q.back, q.ori);
  const exists = findRef(q.ref);
  const { left, day } = freeSpan(q.car, q.date, lastDay(q), q.ref);
  const when = lastDay(q) !== q.date ? `ช่วง ${thDate(q.date)} – ${thDate(lastDay(q))}` : `วันที่ ${thDate(q.date)}`;
  $('#impRes').innerHTML =
    (again === q.price ? note('ok', 'ok', `ราคาตรงกับตารางอัตรา (${baht(again)})`) : note('bad', 'alert', `ราคาในลิงก์ (${baht(q.price)}) ไม่ตรงกับตาราง (${again == null ? 'ไม่มีอัตรา' : baht(again)}) — ระบบจะใช้ราคาตามตาราง`)) +
    (left > 0 ? note('ok', 'calendar', `คิว ${CARS[q.car].name} ${when} ว่าง ${left} / ${CARS[q.car].cap}`) : note('bad', 'calendar', `คิว ${CARS[q.car].name} วันที่ ${thDate(day)} เต็มแล้ว (${when})`)) +
    (exists?.st != null && exists.pub ? note('', 'help', `เลขอ้างอิงนี้อยู่ในคิวแล้ว (${statusName(exists.st)}) การนำเข้าจะเติมข้อมูลผู้ติดต่อในเครื่องนี้เท่านั้น`) : '') +
    `<div class="split"><div>${quoteHTML({ ...q, price: again ?? q.price })}</div>
     <div class="card"><h3>นำเข้าคิว</h3><p class="muted">บันทึกคำขอนี้เป็น "รอเจ้าหน้าที่ยืนยัน" ${!canWrite() ? 'ในเครื่องนี้' : SB_ON ? 'และบันทึกขึ้นฐานข้อมูล (ชื่อและเบอร์โทรเห็นเฉพาะเจ้าหน้าที่)' : 'และอัปขึ้น GitHub (ไม่รวมชื่อและเบอร์โทร)'}</p>
     <button class="btn grad" id="doImport" ${again == null ? 'disabled' : ''}>${ic('download')} นำเข้าคิว</button></div></div>`;
  show('import');
  const btn = $('#doImport');
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    const list = load(), i = list.findIndex(x => x.ref === q.ref);
    if (i >= 0) {
      Object.assign(list[i], { name: q.name, org: q.org, phone: q.phone });
      save(list); toast('เติมข้อมูลผู้ติดต่อแล้ว');
    } else {
      const rec = { ...q, price: again, st: 0, log: [{ t: q.made, st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }, { t: nowText(), st: 0, by: STAFF + ' นำเข้าคิว' }] };
      save([...list, rec]);
      await publish(rec, `เพิ่มคำขอ ${rec.ref}`);
    }
    history.replaceState(null, '', location.pathname);
    $('#cImport').hidden = true; pendingImport = null;
    render(); show('requests');
  };
}
$('#impForm').onsubmit = e => { e.preventDefault(); previewImport($('#impForm').link.value); };

// ---------- ตรวจใบประเมิน ----------
function verify(ref) {
  const q = findRef(ref);
  if (!q || q.st == null) {
    $('#vres').innerHTML = note('bad', 'alert', '<b>ไม่พบเลขอ้างอิงนี้ในคิว</b> ใบประเมินอาจไม่ถูกต้อง หรือยังไม่ได้นำเข้า ห้ามรับเรื่องจนกว่าจะตรวจสอบ');
    return;
  }
  const again = priceOf(q.car, q.dest, q.date, q.trip, q.back, q.ori);
  $('#vres').innerHTML =
    (again === q.price ? note('ok', 'ok', `<b>พบในคิว และราคาตรงกับตารางอัตรา</b> (${baht(again)}) ไม่ต้องคำนวณใหม่`)
      : note('bad', 'alert', `<b>ราคาในคิวไม่ตรงกับตารางอัตราปัจจุบัน</b> คิว ${baht(q.price)} · ตาราง ${again == null ? 'ไม่มีอัตรา' : baht(again)} — อาจมีการปรับอัตราหลังออกใบประเมิน`)) +
    note('info', 'calendar', `คิว ${CARS[q.car].name} ${lastDay(q) !== q.date ? `ช่วง ${thDate(q.date)} – ${thDate(lastDay(q))}: ใช้แล้วสูงสุด ${CARS[q.car].cap - freeSpan(q.car, q.date, lastDay(q)).left}` : `วันที่ ${thDate(q.date)}: ใช้แล้ว ${used(q.car, q.date)}`} / ${CARS[q.car].cap} · ${q.pub ? `อยู่ใน${CLOUD}แล้ว` : 'อยู่ในเครื่องนี้เท่านั้น'}`) +
    `<div class="split"><div>${quoteHTML(q)}</div>
    <div><div class="card"><h3>ดำเนินการ</h3>${actions(q)}
      <h3 style="margin-top:20px">ประวัติ</h3><ul>${(q.log || []).map(l => `<li>${esc(l.t)} · ${statusName(l.st)} <span class="small muted">(${esc(l.by)})</span></li>`).join('')}</ul></div>
      ${q.st === 4 && SB_ON ? rateCard(q) : ''}</div></div>`;
  drawQR($('#vres .qr'), trackLink(q.ref));
  if ($('#rateQR')) drawQR($('#rateQR'), rateLink(q.ref), 110);
}
// เดินทางเสร็จแล้ว: ส่งลิงก์/QR แบบประเมินความพึงพอใจให้ผู้เช่า และดูคะแนนที่ได้
const rateLink = ref => trackLink(ref) + '#rate';
function rateCard(q) {
  const r = (RATINGS || []).find(x => x.ref === q.ref);
  return `<div class="card" style="margin-top:20px"><h3>${ic('star')} ความพึงพอใจ</h3>
    ${r ? `<p><span class="stars" aria-label="${r.overall} จาก 5">${stars(r.overall)}</span> <b>${r.overall}/5</b> ${RATING_WORDS[r.overall]}</p>${r.comment ? `<p class="small">“${esc(r.comment)}”</p>` : ''}`
      : `<p class="small muted">ยังไม่ได้ประเมิน ส่งลิงก์หรือให้ผู้เช่าสแกน QR เพื่อประเมิน (ประเมินได้ครั้งเดียว)</p>
      <div class="toolbar" style="align-items:center"><div id="rateQR"></div>
        <button type="button" class="btn small line" data-copy="${esc(rateLink(q.ref))}">${ic('copy', 16)} คัดลอกลิงก์ประเมิน</button></div>`}</div>`;
}
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); toast('คัดลอกลิงก์แล้ว'); } catch { prompt('คัดลอกลิงก์นี้', b.dataset.copy); }
});
$('#vf').onsubmit = async e => { e.preventDefault(); showSync(await syncAll()); verify($('#vf').ref.value); };

// ---------- รถ อัตรา วันหยุด ----------
function rateForm(src) {
  const f = $('#rateForm');
  f.rateVersion.value = src.rateVersion;
  f.holidays.value = src.holidays.join('\n');
  const head = '<tr><th>ระยะ</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr>';
  $('#rateCars').innerHTML = CARS.map((C, i) => `<div class="card" style="margin-top:20px">
    <div class="toolbar"><div style="flex:1 1 260px"><span class="chip" style="--c:${C.color}">${C.group}</span> <b>${C.name}</b><br><span class="small muted">${C.code}</span></div>
      <label style="flex:0 1 220px">จำนวนที่ให้เช่าได้ต่อวัน (${C.unit}) <input type="number" min="0" max="99" name="cap${i}" value="${src.cars[i].cap}"></label></div>
    <div class="scroll" style="margin-top:12px"><table><thead>${head}</thead><tbody>
    ${['near', 'far'].map(z => `<tr><td>${z === 'near' ? 'ใกล้' : 'ไกล'}</td>${src.cars[i].rates[z].map((n, k) => `<td><input type="number" min="0" step="1" name="r${i}${z}${k}" value="${n}" aria-label="${C.name} ${z === 'near' ? 'ใกล้' : 'ไกล'} ช่อง ${k + 1}"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div></div>`).join('');
}
const currentRates = () => ({ cars: CARS.map(c => ({ cap: c.cap, rates: c.rates })), holidays: HOLIDAYS.extra, rateVersion: SITE.rateVersion });
$('#rateReset').onclick = async () => { showSync(await syncAll()); rateForm(currentRates()); toast('โหลดค่าล่าสุดแล้ว'); };
$('#rateForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, num = n => f.elements.namedItem(n) ? Math.max(0, Math.round(+f.elements.namedItem(n).value || 0)) : null;
  const holidaysExtra = f.holidays.value.split(/\s+/).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const bad = f.holidays.value.split(/\s+/).filter(d => d && !/^\d{4}-\d{2}-\d{2}$/.test(d));
  if (bad.length) return toast('รูปแบบวันหยุดไม่ถูกต้อง: ' + bad.slice(0, 3).join(', ') + ' (ต้องเป็น 2027-02-21)', true);
  const rateVersion = cleanText(f.rateVersion.value, 120) || DEFAULTS.rateVersion;
  if (!canWrite()) return toast(needLogin(), true);
  if (!confirm('เผยแพร่อัตราและจำนวนรถชุดนี้ให้หน้าเว็บลูกค้าทุกเครื่องใช้ทันที?')) return;
  try {
    // ดึงข้อมูลล่าสุดก่อน แล้วแทนเฉพาะจำนวนรถและอัตรา (รถที่ไม่มีช่องในฟอร์ม เช่น เพิ่งถูกเพิ่มโดยคนอื่น ใช้ค่าเดิม)
    showSync(await saveConfig(() => ({
      rateVersion, holidaysExtra,
      cars: CARS.map((c, i) => num('cap' + i) === null ? c : { ...c, cap: Math.min(99, num('cap' + i)),
        rates: { near: [0, 1, 2, 3].map(k => num(`r${i}near${k}`)), far: [0, 1, 2, 3].map(k => num(`r${i}far${k}`)) } }),
    }), 'อัปเดตอัตราค่าเช่าและจำนวนรถ'));
    rateForm(currentRates()); render(); toast(`เผยแพร่อัตราขึ้น${CLOUD}แล้ว`);
  } catch (err) { toast('เผยแพร่ไม่สำเร็จ: ' + err.message, true); }
};

// ---------- จัดการรถ: เพิ่ม/แก้ไข ภาพ สิ่งอำนวยความสะดวก ----------
let draft = null, draftIdx = -1;
const localPrev = {};                          // ภาพที่เพิ่งอัปโหลด แสดงจากเครื่องนี้ก่อน
const prevSrc = f => localPrev[f] || imgUrl(f);
const CF = k => $('#carForm').elements.namedItem(k);

function fleet() {
  $('#fleet').innerHTML = CARS.map((C, i) => `<article class="card ${C.hidden ? 'off' : ''}">
    ${C.imgs[0] ? `<img src="${esc(prevSrc(C.imgs[0]))}" alt="" loading="lazy">` : `<div class="noimg">${ic('train', 32)}</div>`}
    <div class="pad">
      <div><span class="chip" style="--c:${C.color}">${esc(C.group || 'ไม่ระบุกลุ่ม')}</span> ${C.hidden ? '<span class="badge bad">ซ่อนอยู่</span>' : ''}</div>
      <b>${esc(C.name)}</b>
      <span class="small muted">ให้เช่าได้ ${C.cap} ${esc(C.unit)}/วัน · ภาพ ${C.imgs.length} · สิ่งอำนวยความสะดวก ${C.features.length} รายการ</span>
      ${startPrice(C) ? '' : '<span class="small" style="color:var(--bad);font-weight:700">ยังไม่มีอัตราค่าเช่า</span>'}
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
  draftIdx = i;
  draft = JSON.parse(JSON.stringify(isNew ? blankCar() : CARS[i]));
  if (isNew) draft.group = 'กลุ่ม ' + (CARS.length + 1);
  ['group', 'name', 'code', 'use', 'unit', 'cap'].forEach(k => CF(k).value = draft[k]);
  CF('seats').value = draft.seats || 0;
  CF('wait').value = draft.wait || 0;
  CF('about').value = draft.about || '';
  CF('srcName').value = draft.src?.[0] || ''; CF('srcUrl').value = draft.src?.[1] || '';
  CF('features').value = draft.features.join('\n');
  CF('off').checked = !!draft.hidden;
  $('#carTitle').textContent = isNew ? 'เพิ่มรถใหม่' : 'แก้ไข: ' + draft.name;
  $('#swatches').innerHTML = [...new Set([...CAR_COLORS, draft.color])].map(c =>
    `<label style="--c:${c}" title="${c}"><input type="radio" name="color" value="${c}" ${c === draft.color ? 'checked' : ''} aria-label="สีป้าย ${c}"></label>`).join('');
  $('#carRates').innerHTML = ['near', 'far'].map(z => `<tr><td>${z === 'near' ? 'ใกล้' : 'ไกล'}</td>${draft.rates[z].map((n, k) =>
    `<td><input type="number" min="0" step="1" name="cr${z}${k}" value="${n}" aria-label="${z === 'near' ? 'ระยะใกล้' : 'ระยะไกล'} ช่อง ${k + 1}"></td>`).join('')}</tr>`).join('');
  $('#carDests').innerHTML = DEST.map((d, k) =>
    `<label class="check small"><input type="checkbox" name="nd" value="${k}" ${draft.noDest.includes(k) ? 'checked' : ''}> ${isNear(k) ? 'ใกล้' : 'ไกล'}: ${esc(d)}${DESTS[k].hidden ? ' <span class="muted">(ซ่อนอยู่)</span>' : ''}</label>`).join('');
  $('#carRes').innerHTML = '';
  upHint(); thumbs(); preview();
  $('#fleetList').hidden = true; $('#carForm').hidden = false;
  show('fleet'); window.scrollTo(0, 0);
}
function closeCar() { draft = null; $('#carForm').hidden = true; $('#fleetList').hidden = false; fleet(); }
$('#carBack').onclick = $('#carCancel').onclick = closeCar;

// อ่านค่าจากฟอร์มเข้า draft
function readDraft() {
  const num = v => Math.max(0, Math.round(+v || 0)), t = (k, n) => cleanText(CF(k).value, n);
  Object.assign(draft, {
    group: t('group', 40), name: t('name', 80), code: t('code', 200), use: t('use', 200),
    unit: t('unit', 30) || 'คัน', cap: Math.min(99, num(CF('cap').value)),
    color: ($('#carForm input[name=color]:checked') || {}).value || draft.color,
    features: CF('features').value.split('\n').map(s => cleanText(s, 120)).filter(Boolean).slice(0, 20),
    rates: { near: [0, 1, 2, 3].map(k => num(CF('crnear' + k).value)), far: [0, 1, 2, 3].map(k => num(CF('crfar' + k).value)) },
    noDest: [...$$('#carDests input:checked')].map(x => +x.value),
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
$('#carForm').oninput = $('#carForm').onchange = e => { if (e.target.type !== 'file' && e.target.id !== 'imgUrlIn') preview(); };

// ภาพ
function thumbs() {
  $('#thumbs').innerHTML = draft.imgs.length ? draft.imgs.map((f, k) => `<div class="thumb ${k ? '' : 'main'}">
    <img src="${esc(prevSrc(f))}" alt="ภาพที่ ${k + 1}">
    <div class="row">${k ? `<button type="button" class="btn small line" data-img="main" data-k="${k}">${ic('star', 16)} ตั้งเป็นภาพหลัก</button>`
      : '<span class="small" style="padding:4px 6px;font-weight:700;flex:1">★ ภาพหลัก</span>'}
      <button type="button" class="btn small danger" data-img="del" data-k="${k}" aria-label="เอาภาพที่ ${k + 1} ออก">${ic('x', 16)} เอาออก</button></div></div>`).join('')
    : '<p class="muted" style="margin:0">ยังไม่มีภาพ</p>';
}
$('#thumbs').onclick = e => {
  const b = e.target.closest('[data-img]'); if (!b) return;
  const [f] = draft.imgs.splice(+b.dataset.k, 1);
  if (b.dataset.img === 'main') draft.imgs.unshift(f);
  thumbs(); preview();
};
function upHint() {
  const on = canWrite();
  $('#imgFile').disabled = !on;
  $('#upHint').textContent = on ? `ภาพขึ้น${SB_ON ? 'ที่เก็บไฟล์' : ' repo '}ทันที แต่ต้องกด "บันทึกและเผยแพร่" ภาพจึงจะผูกกับรถ` : '— ' + needLogin();
}
$('#imgFile').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!canWrite()) return toast(needLogin(), true);
  for (const file of files) {
    if (draft.imgs.length >= 12) { toast('ใส่ภาพได้สูงสุด 12 ภาพต่อรถ', true); break; }
    $('#upHint').textContent = `กำลังย่อและอัปโหลด ${file.name}…`;
    try { const { path, dataUrl } = await uploadCarImage(file); localPrev[path] = dataUrl; draft.imgs.push(path); thumbs(); preview(); }
    catch (err) { toast(`อัปโหลด ${file.name} ไม่สำเร็จ: ${err.message}`, true); }
  }
  upHint();
};
$('#addImgUrl').onclick = () => {
  const u = $('#imgUrlIn').value.trim();
  if (!/^https:\/\//.test(u) || !okImg(u)) return toast('ลิงก์ภาพต้องขึ้นต้นด้วย https:// และไม่มีช่องว่าง', true);
  if (draft.imgs.length >= 12) return toast('ใส่ภาพได้สูงสุด 12 ภาพต่อรถ', true);
  draft.imgs.push(u); $('#imgUrlIn').value = ''; thumbs(); preview();
};

// บันทึก
$('#carForm').onsubmit = async e => {
  e.preventDefault(); readDraft();
  const res = $('#carRes');
  if (!draft.name) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่ชื่อรถ');
  if (CF('srcName').value.trim() && !draft.src) return res.innerHTML = note('bad', 'alert', 'ลิงก์แหล่งอ้างอิงต้องขึ้นต้นด้วย https://');
  if (!canWrite()) return res.innerHTML = note('bad', 'alert', needLogin());
  const isNew = draftIdx >= CARS.length;
  if (!confirm(`${isNew ? 'เพิ่ม' : 'บันทึก'} "${draft.name}" แล้วเผยแพร่ให้หน้าเว็บลูกค้าทุกเครื่องใช้ทันที?`)) return;
  const btn = e.submitter; if (btn) btn.disabled = true;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    // ดึงข้อมูลล่าสุดก่อน (กันทับงานของเจ้าหน้าที่คนอื่น) แล้วแทนเฉพาะรถคันนี้ / ต่อท้ายถ้าเป็นรถใหม่
    showSync(await saveConfig(() => {
      if (isNew && CARS.length >= MAX_CARS) throw new Error(`มีรถครบ ${MAX_CARS} รายการแล้ว`);
      const cars = CARS.slice();
      cars[isNew ? CARS.length : draftIdx] = draft;
      return { cars };
    }, `${isNew ? 'เพิ่มรถ' : 'แก้ไขรถ'}: ${draft.name}`));
    toast(`${isNew ? 'เพิ่ม' : 'บันทึก'}รถ "${draft.name}" ขึ้น${CLOUD}แล้ว`);
    closeCar(); rateForm(currentRates()); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
  finally { if (btn) btn.disabled = false; }
};

// ---------- ปลายทางและสถานี ----------
let destDraft = [], destBase = 0;
const clone = o => JSON.parse(JSON.stringify(o));
function destUse(i) {
  const req = load().filter(q => q.dest === i && q.st != null).length;
  const cars = CARS.filter(c => !c.noDest.includes(i)).length;
  const pl = PLACES.filter(p => p.dest === i).length;
  return `ใช้ได้กับรถ ${cars} กลุ่ม · ที่เที่ยว ${pl} แห่ง · คำขอ ${req} รายการ`;
}
function destForm(reset) {
  if (reset) { destDraft = clone(DESTS); destBase = DESTS.length; }
  $('#destList').innerHTML = destDraft.map((d, i) => `<div class="card dcard ${d.hidden ? 'off' : ''}" data-d="${i}">
    <div class="toolbar">
      <b style="flex:1 1 200px">กลุ่มที่ ${i + 1} ${i >= destBase ? '<span class="badge ok">ใหม่</span>' : ''} ${d.hidden ? '<span class="badge bad">ซ่อนอยู่</span>' : ''}<br><span class="small muted" style="font-weight:400">${destUse(i)}</span></b>
      <label style="flex:0 1 200px">ระยะ (ใช้คิดราคา)<select data-zone><option value="near" ${d.zone === 'near' ? 'selected' : ''}>ใกล้</option><option value="far" ${d.zone === 'far' ? 'selected' : ''}>ไกล</option></select></label>
      <label class="check" style="flex:0 1 auto"><input type="checkbox" data-hide ${d.hidden ? 'checked' : ''}> ซ่อน</label>
    </div>
    <div class="stations">${d.stations.map((s, k) => `<span class="st">${esc(s)}<button type="button" data-rm="${k}" aria-label="ลบสถานี ${esc(s)}">${ic('x', 14)}</button></span>`).join('')}
      ${d.stations.length ? '' : '<span class="small" style="color:var(--bad);font-weight:700">ต้องมีอย่างน้อย 1 สถานี</span>'}</div>
    <div class="toolbar" style="margin-top:10px"><label>เพิ่มสถานี <input data-new maxlength="40" placeholder="ชื่อสถานี แล้วกด Enter"></label>
      <button type="button" class="btn small line" data-add>${ic('plus')} เพิ่ม</button></div>
  </div>`).join('');
}
function addStation(card) {
  const i = +card.dataset.d, inp = $('[data-new]', card), names = inp.value.split(/[,،]/).map(s => cleanText(s, 40)).filter(Boolean);
  if (!names.length) return;
  const d = destDraft[i], dup = names.filter(n => destDraft.some((x, k) => k !== i && x.stations.includes(n)));
  d.stations = [...new Set([...d.stations, ...names])].slice(0, 20);
  destForm();
  const again = $(`[data-d="${i}"] [data-new]`); again?.focus();
  if (dup.length) toast(`หมายเหตุ: ${dup.join(', ')} มีอยู่ในกลุ่มอื่นด้วย`);
}
$('#destList').addEventListener('click', e => {
  const card = e.target.closest('[data-d]'); if (!card) return;
  const i = +card.dataset.d;
  if (e.target.closest('[data-rm]')) { destDraft[i].stations.splice(+e.target.closest('[data-rm]').dataset.rm, 1); destForm(); }
  if (e.target.closest('[data-add]')) addStation(card);
});
$('#destList').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-new]')) { e.preventDefault(); addStation(e.target.closest('[data-d]')); } });
$('#destList').addEventListener('change', e => {
  const card = e.target.closest('[data-d]'); if (!card) return;
  const d = destDraft[+card.dataset.d];
  if (e.target.matches('[data-zone]')) d.zone = e.target.value;
  if (e.target.matches('[data-hide]')) { d.hidden = e.target.checked; destForm(); }
});
$('#addDest').onclick = () => {
  if (destDraft.length >= MAX_DESTS) return toast(`เพิ่มได้สูงสุด ${MAX_DESTS} กลุ่ม`, true);
  destDraft.push({ zone: 'near', stations: [], hidden: false }); destForm();
  $(`[data-d="${destDraft.length - 1}"] [data-new]`).focus();
};
$('#resetDests').onclick = async () => { showSync(await syncAll()); destForm(true); toast('โหลดค่าล่าสุดแล้ว'); };
$('#saveDests').onclick = async () => {
  const res = $('#destRes'), empty = destDraft.findIndex(d => !d.stations.length);
  if (empty >= 0) return res.innerHTML = note('bad', 'alert', `กลุ่มที่ ${empty + 1} ยังไม่มีสถานี กรุณาเพิ่มอย่างน้อย 1 สถานี`);
  if (!confirm('เผยแพร่ปลายทางและสถานีชุดนี้ให้หน้าเว็บลูกค้าใช้ทันที?')) return;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await saveConfig(() => {
      // กลุ่มเดิมแทนตามลำดับ · กลุ่มใหม่ต่อท้ายรายการล่าสุด (กันชนกับกลุ่มที่คนอื่นเพิ่งเพิ่ม)
      const out = DESTS.map((x, i) => i < destBase ? destDraft[i] : x);
      out.push(...destDraft.slice(destBase));
      if (out.length > MAX_DESTS) throw new Error(`เกิน ${MAX_DESTS} กลุ่ม`);
      return { dests: out };
    }, 'แก้ไขปลายทางและสถานี'));
    res.innerHTML = note('ok', 'ok', `เผยแพร่ปลายทางและสถานีขึ้น${CLOUD}แล้ว`);
    destForm(true); placeForm(true); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- ที่เที่ยว ----------
let placeDraft = [];
const destOptions = sel => DEST.map((d, k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${k + 1}. ${esc(d)}${DESTS[k].hidden ? ' (ซ่อน)' : ''}</option>`).join('');
function placeForm(reset) {
  if (reset) placeDraft = clone(PLACES);
  $('#placeList').innerHTML = placeDraft.length ? placeDraft.map((p, i) => `<div class="card prow" data-p="${i}">
    <label class="pi">ไอคอน <input data-k="icon" value="${esc(p.icon)}" maxlength="8"></label>
    <label>ชื่อสถานที่ <input data-k="name" value="${esc(p.name)}" maxlength="60"></label>
    <label>กลุ่มปลายทาง <select data-k="dest">${destOptions(p.dest)}</select></label>
    <label class="pd">คำอธิบายสั้น <input data-k="desc" value="${esc(p.desc)}" maxlength="200"></label>
    <div class="pa">
      <button type="button" class="btn small line" data-up="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">${ic('up', 16)}</button>
      <button type="button" class="btn small danger" data-del="${i}" aria-label="ลบ ${esc(p.name)}">${ic('trash', 16)} ลบ</button></div>
  </div>`).join('') : '<p class="muted">ยังไม่มีที่เที่ยว</p>';
}
$('#placeList').addEventListener('input', e => {
  const row = e.target.closest('[data-p]'), k = e.target.dataset.k; if (!row || !k) return;
  placeDraft[+row.dataset.p][k] = k === 'dest' ? +e.target.value : e.target.value;
});
$('#placeList').addEventListener('change', e => { const row = e.target.closest('[data-p]'); if (row && e.target.dataset.k === 'dest') placeDraft[+row.dataset.p].dest = +e.target.value; });
$('#placeList').addEventListener('click', e => {
  const del = e.target.closest('[data-del]'), up = e.target.closest('[data-up]');
  if (del) { const p = placeDraft[+del.dataset.del]; if (confirm(`ลบ "${p.name || 'ที่เที่ยวนี้'}" ออกจากรายการ?`)) { placeDraft.splice(+del.dataset.del, 1); placeForm(); } }
  if (up) { const i = +up.dataset.up; [placeDraft[i - 1], placeDraft[i]] = [placeDraft[i], placeDraft[i - 1]]; placeForm(); }
});
$('#addPlace').onclick = () => {
  if (placeDraft.length >= MAX_PLACES) return toast(`เพิ่มได้สูงสุด ${MAX_PLACES} แห่ง`, true);
  placeDraft.push({ icon: '📍', name: '', dest: shownDests()[0]?.[1] ?? 0, desc: '' }); placeForm();
  $(`[data-p="${placeDraft.length - 1}"] [data-k=name]`).focus();
};
$('#resetPlaces').onclick = async () => { showSync(await syncAll()); placeForm(true); toast('โหลดค่าล่าสุดแล้ว'); };
$('#savePlaces').onclick = async () => {
  const res = $('#placeRes'), list = placeDraft.map(cleanPlace);
  const bad = list.findIndex(p => !p);
  if (bad >= 0) return res.innerHTML = note('bad', 'alert', `แถวที่ ${bad + 1}: กรุณาใส่ชื่อสถานที่`);
  if (!confirm('เผยแพร่รายการที่เที่ยวชุดนี้ให้หน้าเว็บลูกค้าใช้ทันที?')) return;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await saveConfig(() => ({ places: list }), 'แก้ไขสถานที่ท่องเที่ยว'));
    res.innerHTML = note('ok', 'ok', `เผยแพร่ที่เที่ยวขึ้น${CLOUD}แล้ว`); placeForm(true);
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- ประกาศ เงื่อนไข และข้อมูลติดต่อ ----------
const RULE_LABELS = {
  leadWorkdays: 'ยื่นล่วงหน้าไม่น้อยกว่า (วันทำการ)', depositPct: 'เงินมัดจำ (% ของค่าเช่า)', payDays: 'ชำระค่าเช่าเต็มจำนวนภายใน (วันทำการ)',
  cancelDays: 'ยกเลิกล่วงหน้าอย่างน้อย (วัน)', cancelPct: 'ค่าธรรมเนียมยกเลิก (%)', cancelMin: 'ค่าธรรมเนียมยกเลิกขั้นต่ำ (บาท/คัน)',
  changeFee: 'ค่าเปลี่ยนแปลงการเดินทาง (บาท/คัน)', soundFee: 'ค่าเจ้าหน้าที่ควบคุมเครื่องเสียง (บาท/เที่ยว)', waitHours: 'รอรับกลับฟรีไม่เกิน (ชั่วโมง)',
};
const SF = k => $('#setForm').elements.namedItem(k);
function setForm() {
  SF('noticeOn').checked = NOTICE.on; SF('noticeLevel').value = NOTICE.level; SF('noticeText').value = NOTICE.text;
  SF('phone').value = SITE.phone; SF('office').value = SITE.office;
  $('#ruleInputs').innerHTML = Object.keys(RULES).map(k => `<label>${RULE_LABELS[k] || k} <span class="hint">0–${(RULE_MAX[k] ?? 1e6).toLocaleString('th-TH')}</span><input type="number" min="0" max="${RULE_MAX[k] ?? 1e6}" step="1" name="rule_${k}" value="${RULES[k]}" required></label>`).join('');
  noticePrev();
}
function noticePrev() {
  const t = cleanText(SF('noticeText').value, 300), w = SF('noticeLevel').value === 'warn';
  $('#noticePrev').innerHTML = SF('noticeOn').checked && t
    ? `<div class="notice ${w ? 'warn' : ''}" style="border-radius:14px">${ic(w ? 'alert' : 'megaphone')}<span>${esc(t)}</span></div>`
    : '<p class="muted">ไม่แสดงประกาศ (ติ๊ก "แสดงประกาศ" และใส่ข้อความ)</p>';
}
$('#setForm').addEventListener('input', noticePrev);
$('#resetSet').onclick = async () => { showSync(await syncAll()); setForm(); toast('โหลดค่าล่าสุดแล้ว'); };
$('#setForm').onsubmit = async e => {
  e.preventDefault();
  const res = $('#setRes');
  const rules = Object.fromEntries(Object.keys(RULES).map(k => [k, Math.max(0, Math.round(+SF('rule_' + k).value || 0))]));
  const over = Object.keys(rules).find(k => rules[k] > (RULE_MAX[k] ?? 1e6));
  if (over) return res.innerHTML = note('bad', 'alert', `"${RULE_LABELS[over]}" ต้องไม่เกิน ${(RULE_MAX[over]).toLocaleString('th-TH')}`);
  const notice = { on: SF('noticeOn').checked, level: SF('noticeLevel').value === 'warn' ? 'warn' : 'info', text: cleanText(SF('noticeText').value, 300) || '' };
  if (notice.on && !notice.text) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่ข้อความประกาศ หรือเอาติ๊ก "แสดงประกาศ" ออก');
  const contact = { phone: cleanText(SF('phone').value, 40), office: cleanText(SF('office').value, 200) };
  if (!contact.phone || !contact.office) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่เบอร์โทรและสำนักงาน');
  if (!confirm('เผยแพร่ประกาศ เงื่อนไข และข้อมูลติดต่อชุดนี้ให้หน้าเว็บลูกค้าใช้ทันที?')) return;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await saveConfig(() => ({ notice, rules, contact }), 'แก้ไขประกาศ เงื่อนไข และข้อมูลติดต่อ'));
    res.innerHTML = note('ok', 'ok', `เผยแพร่ขึ้น${CLOUD}แล้ว`); setForm(); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- ประวัติการแก้ไข (commit ของโฟลเดอร์ data) ----------
$('#loadHist').onclick = async () => {
  $('#hist').innerHTML = '<p class="muted">กำลังโหลด…</p>';
  try {
    const r = await fetch(`${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}/commits?path=data&per_page=20&sha=${GITHUB.branch}`, { headers: ghHeaders(ghToken()), cache: 'no-store' });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const list = await r.json();
    $('#hist').innerHTML = list.length ? `<div class="scroll"><table><thead><tr><th>เวลา</th><th>รายการ</th><th>ผู้แก้ไข</th></tr></thead><tbody>${list.map(c =>
      `<tr><td>${esc(new Date(c.commit.author.date).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td>${esc(c.commit.message.split('\n')[0])}</td><td>${esc(c.author?.login || c.commit.author.name)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">ยังไม่มีประวัติ</p>';
  } catch (err) { $('#hist').innerHTML = note('bad', 'alert', 'โหลดประวัติไม่ได้: ' + esc(err.message)); }
};

// ---------- พิมพ์รายการเดินทางของวันที่เลือก (ใบงานหน้างาน) ----------
$('#printDay').onclick = () => {
  const rows = load().filter(q => covers(q, selDay) && q.st >= 0).sort((a, b) => b.st - a.st);   // รวมรถไป-กลับที่ยังอยู่ปลายทาง
  $('#dayPrint').innerHTML = `<div class="dayprint"><h2>รายการเดินทาง ${thDate(selDay)}</h2><p class="small">พิมพ์เมื่อ ${nowText()} · ${rows.length} รายการ</p>
    <table><thead><tr><th>เลขอ้างอิง</th><th>สถานะ</th><th>รถ</th><th>เส้นทาง</th><th>รูปแบบ</th><th>ผู้ติดต่อ</th><th>โทร</th><th>คน</th></tr></thead><tbody>
    ${rows.map(q => `<tr><td>${q.ref}</td><td>${statusName(q.st)}</td><td>${esc(CARS[q.car].name)}</td><td>${esc(routeName(q))}</td><td>${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${lastDay(q) !== q.date ? `<br>${q.date === selDay ? 'กลับ ' + thDate(lastDay(q)) : 'ออก ' + thDate(q.date) + ' (ยังไม่กลับ)'}` : ''}</td><td>${esc(q.name || '-')}${q.org ? '<br>' + esc(q.org) : ''}</td><td>${esc(q.phone || '-')}</td><td>${q.people || '-'}</td></tr>`).join('') || '<tr><td colspan="8">ไม่มีรายการ</td></tr>'}
    </tbody></table></div>`;
  $('#dayPrint').hidden = false; printEl($('#dayPrint .dayprint')); $('#dayPrint').hidden = true;
};

// ---------- รายงาน ----------
function reports() {
  const a = load().filter(q => q.st != null), held = a.filter(holds), decided = a.filter(q => q.st !== 0);
  $('#rstats').innerHTML = [
    ['inbox', 'คำขอทั้งหมด', a.length],
    ['ok', 'อัตรายืนยัน', decided.length ? Math.round(held.length / decided.length * 100) + '%' : '–'],
    ['baht', 'มูลค่าค่าเช่า (กันคิวแล้ว)', baht(held.reduce((s, q) => s + q.price, 0))],
  ].map(([i, t, n]) => `<div class="card"><span class="ib">${ic(i)}</span>${t}<strong>${n}</strong></div>`).join('');
  const maxCar = Math.max(1, ...CARS.map((c, i) => held.filter(q => q.car === i).length));
  $('#byCar').innerHTML = CARS.map((c, i) => {
    const h = held.filter(q => q.car === i);
    return bar(`${c.name}<br><span class="small muted">${baht(h.reduce((s, q) => s + q.price, 0))}</span>`, h.length, maxCar, c.color, ' รายการ');
  }).join('');
  const maxSt = Math.max(1, ...ALL_ST.map(s => a.filter(q => q.st === s).length));
  $('#bySt').innerHTML = ALL_ST.map(s => bar(statusName(s), a.filter(q => q.st === s).length, maxSt, s < 0 ? 'var(--bad)' : s === 0 ? '#D97706' : 'var(--ok)')).join('');
  const months = [...new Set(held.map(q => q.date.slice(0, 7)))].sort();
  const maxM = Math.max(1, ...months.map(m => held.filter(q => q.date.startsWith(m)).length));
  $('#byMonth').innerHTML = months.length ? months.map(m => bar(ymLabel(m), held.filter(q => q.date.startsWith(m)).length, maxM, 'var(--brand)', ' เที่ยว')).join('') : '<p class="muted">ยังไม่มีข้อมูล</p>';
}
$('#csv').onclick = () => {
  const head = ['เลขอ้างอิง', 'สถานะ', 'ชื่อ', 'หน่วยงาน', 'โทร', 'รถ', 'ต้นทาง', 'ปลายทาง', 'วันเดินทาง', 'วันกลับ', 'รูปแบบ', 'ผู้เดินทาง', 'ค่าเช่า', 'ออกเมื่อ', `อยู่ใน${CLOUD}`.trim()];
  const rows = load().filter(q => q.st != null).map(q => [q.ref, statusName(q.st), q.name, q.org, q.phone,
    CARS[q.car].name, oriName(q), destName(q), q.date, q.trip ? lastDay(q) : '', q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว', q.people, q.price, q.made, q.pub ? 'ใช่' : 'ไม่']);
  const csv = '﻿' + [head, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `คำขอเช่ารถ-${iso(today())}.csv`;
  a.click();
};
$('#seed').onclick = () => {
  const names = [['คุณสมชาย', 'บริษัท ตัวอย่าง จำกัด'], ['คุณวิภา', 'มหาวิทยาลัยตัวอย่าง'], ['คุณอนันต์', 'ชมรมผู้สูงอายุตัวอย่าง'], ['คุณมาลี', 'กรมตัวอย่าง'],
    ['คุณประเสริฐ', 'สมาคมท่องเที่ยวตัวอย่าง'], ['คุณจิราพร', ''], ['คุณธนา', 'โรงเรียนตัวอย่าง'], ['คุณสุดา', 'บริษัท ทัวร์ตัวอย่าง จำกัด']];
  const base = firstBookable();
  names.forEach(([name, org], k) => {
    const list = load(), car = k % 3 === 2 ? 2 : k % 2, dest = [0, 3, 5, 8, 2, 6, 9, 1][k], trip = k % 2;
    const stns = DESTS[dest]?.stations || [], stn = stns[(k * 2 + 1) % stns.length] || '';   // สถานีปลายทางในกลุ่ม (คละกันไป)
    const ori = ['กรุงเทพ', 'กรุงเทพ', 'ธนบุรี', 'นครสวรรค์', 'กรุงเทพ', 'กรุงเทพอภิวัฒน์', 'กรุงเทพ', 'กรุงเทพ'][k];   // ต้นทาง (ส่วนใหญ่กรุงเทพ)
    const date = iso(addDays(base, 2 + k * 4)), st = [0, 1, 2, 3, 0, 1, -1, 0][k];
    const back = trip && k % 4 === 1 ? iso(addDays(toDate(date), 2)) : undefined;   // บางรายการไป-กลับคนละวัน
    if (st >= 1 && freeSpan(car, date, back || date).left <= 0) return;
    const log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
    for (let s = 1; s <= st; s++) log.push({ t: nowText(), st: s, by: STAFF });
    if (st < 0) log.push({ t: nowText(), st, by: STAFF });
    save([...list, { ref: newRef(), made: nowText(), st, name, org, phone: '08' + String(10000000 + k * 1234567).slice(0, 8),
      people: 20 + k * 5, car, dest, ...(stn ? { stn } : {}), ori, trip, date, ...(back ? { back } : {}), price: priceOf(car, dest, date, trip, back, ori), rateVersion: SITE.rateVersion, log }]);
  });
  view = new Date(base); view.setDate(1);
  render(); toast(`สร้างข้อมูลตัวอย่างในเครื่องนี้แล้ว (ยังไม่อัปขึ้น${CLOUD})`);
};
$('#wipe').onclick = () => { if (confirm(`ล้างคำขอทั้งหมดในเครื่องนี้? ข้อมูลใน${CLOUD}ไม่ถูกลบ`)) { save([]); refresh(); } };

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
      if (q.date <= now) add('gone0:' + ref, 'urgent', 'bad', 'alert', `${ref} วันเดินทางผ่านแล้วแต่ยังรอยืนยัน`, `${info} — ควรปฏิเสธเพื่อปิดคำขอ`, go);
      else if (dl < now) add('late0:' + ref, 'urgent', 'bad', 'alert', `${ref} เลยกำหนดยื่นหนังสือแล้ว แต่ยังรอยืนยัน`, `${info} · กำหนดยื่น ${thDate(dl)} — ติดต่อผู้เช่าหรือปฏิเสธ`, go);
      else if (f.left <= 0) add('full0:' + ref, 'urgent', 'bad', f.closed ? 'wrench' : 'calendar', `${ref} ยืนยันไม่ได้ เพราะ${f.closed ? 'ปิดรถ' : 'คิวเต็ม'}วันที่ ${thDate(f.day)}`, `${info} — แจ้งผู้เช่าให้เลือกวันอื่น`, go);
      else add('new:' + ref, 'request', 'warn', 'inbox', `คำขอใหม่ ${ref} รอยืนยัน`, `${info} · ${baht(q.price)} · ยื่นหนังสือภายใน ${thDate(dl)}`, go);
      if (q.date > now && priceOf(q.car, q.dest, q.date, q.trip, q.back, q.ori) !== q.price) add('price:' + ref, 'request', 'warn', 'tag', `${ref} ราคาไม่ตรงตารางอัตรา`, `ในคำขอ ${baht(q.price)} — ตรวจก่อนยืนยัน`, go);
    }
    if (q.st === 1 && dl < now && q.date >= now) add('late1:' + ref, 'urgent', 'bad', 'file', `${ref} เลยกำหนดยื่นหนังสือและมัดจำ`, `${info} · กำหนด ${thDate(dl)}`, go);
    if ((q.st === 1 || q.st === 2) && q.date >= now && n <= 3) add('pay:' + ref, 'urgent', 'bad', 'baht', `${ref} เดินทาง${n === 0 ? 'วันนี้' : `ในอีก ${n} วัน`} แต่ยังชำระไม่ครบ`, `${info} · สถานะ: ${statusName(q.st)}`, go);
    if (q.st >= 1 && q.st <= 3 && last < now) add('done:' + ref, 'request', 'warn', 'ok', `${ref} เดินทางแล้ว รอปิดงาน`, `${info} — เปลี่ยนเป็น "เดินทางเสร็จสิ้น" แล้วส่งแบบประเมินให้ผู้เช่า`, go);
    if (q.st >= 1 && q.st <= 3 && last >= now && tripDays(q).some(d => used(q.car, d) > capOn(q.car, d)))
      add('clash:' + ref, 'urgent', 'bad', 'wrench', `${ref} ชนกับวันปิดรถ`, `${info} — รถไม่พอในบางวัน ติดต่อผู้เช่าหรือแก้วันปิดรถ`, go);
    if (q.st >= 1 && q.st <= 3 && q.date >= now && n <= 7) add('trip:' + ref, 'calendar', 'info', 'train', `${ref} ออกเดินทาง${whenText(q.date)}`, info, { day: q.date });
  });
  const in7 = iso(addDays(today(), 7));
  CLOSURES.forEach(c => { if (c.to >= now && c.from <= in7) add('closure:' + c.id, 'calendar', 'info', 'wrench', `ปิด ${CARS[c.car].name}${c.from <= now ? ' (กำลังปิดอยู่)' : ' ' + whenText(c.from)}`, `${rangeText(c.from, c.to)}${c.note ? ' · ' + c.note : ''}`, { day: c.from > now ? c.from : now }); });
  EVENTS.forEach(e => { if (e.ends >= now && e.starts <= in7) add('ev:' + e.id, 'calendar', 'info', EV_TYPES[e.kind].icon, `${e.title} (${whenText(e.starts > now ? e.starts : now)})`, `${EV_TYPES[e.kind].name} · ${rangeText(e.starts, e.ends)}`, { day: e.starts > now ? e.starts : now }); });
  const ago30 = Date.now() - 30 * 864e5;
  (RATINGS || []).forEach(r => {
    if (new Date(r.created_at) < ago30) return;
    if (r.overall <= 2) add('rate:' + r.ref, 'rating', 'bad', 'star', `${r.ref} ให้คะแนนความพึงพอใจ ${r.overall}/5 (${RATING_WORDS[r.overall]})`, r.comment || 'ไม่มีความคิดเห็น', { ref: r.ref });
    else add('rate:' + r.ref, 'rating', 'info', 'star', `ผลประเมินใหม่ ${r.ref}: ${r.overall}/5`, r.comment || 'ไม่มีความคิดเห็น', { tab: 'ratings' });
  });
  if (lastSync.source === 'sberr') add('sys:db', 'system', 'bad', 'cloud', 'เชื่อมฐานข้อมูลไม่ได้', `${lastSync.err} — ข้อมูลที่เห็นอาจไม่ล่าสุด`, { tab: 'sb' });
  if (!canWrite()) add('sys:login', 'system', 'warn', 'shield', SB_ON ? 'ยังไม่ได้เข้าสู่ระบบเจ้าหน้าที่' : 'ยังไม่ได้เชื่อม GitHub', SB_ON ? 'ยืนยันคิวและแก้ข้อมูลไม่ได้ ชื่อและเบอร์โทรผู้เช่าถูกซ่อน' : 'การแก้ไขจะอยู่ในเครื่องนี้เท่านั้น', { tab: SB_ON ? 'sb' : 'github' });
  if (eventsErr) add('sys:events', 'system', 'warn', 'calendar', 'ปฏิทินงานยังใช้ไม่ได้', `${eventsErr} — รัน supabase/schema.sql ใหม่ทั้งไฟล์`, { tab: 'sb' });
  if (ratingsErr && SB_ON && sbStaff) add('sys:ratings', 'system', 'warn', 'star', 'ผลประเมินยังโหลดไม่ได้', `${ratingsErr} — รัน supabase/schema.sql ใหม่ทั้งไฟล์`, { tab: 'sb' });
  const rank = { bad: 0, warn: 1, info: 2 };
  return out.sort((x, y) => rank[x.level] - rank[y.level]);
}
function alerts() {
  ALERTS = alertItems();
  const unseen = ALERTS.filter(a => a.level !== 'info' && !seen.has(a.id)).length;
  $('#cAlerts').hidden = !unseen; $('#cAlerts').textContent = unseen;
  $('#alertTabs').innerHTML = ALERT_CATS.map(([k, t]) => {
    const n = ALERTS.filter(a => !k || a.cat === k).length;
    return `<button type="button" class="tabbtn" data-cat="${k}" aria-pressed="${alertCat === k}">${t} <b>${n}</b></button>`;
  }).join('');
  const list = ALERTS.filter(a => !alertCat || a.cat === alertCat);
  $('#alertList').innerHTML = list.length ? list.map((a, i) => `<button type="button" class="alert ${a.level} ${seen.has(a.id) || a.level === 'info' ? '' : 'unseen'}" data-alert="${ALERTS.indexOf(a)}">
      <span class="dot">${ic(a.icon, 18)}</span><span style="flex:1;min-width:0"><b>${esc(a.title)}</b><br><span class="small muted">${esc(a.detail)}</span></span>
      <span class="small go">เปิดดู ${ic('arrow', 14)}</span></button>`).join('')
    : `<div class="card" style="text-align:center"><p style="font-size:2rem;margin:0">✓</p><p class="muted">ไม่มีเรื่องที่ต้องดำเนินการ${alertCat ? 'ในหมวดนี้' : ''}</p></div>`;
}
$('#alertTabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { alertCat = b.dataset.cat; alerts(); } };
$('#alertList').onclick = e => {
  const b = e.target.closest('[data-alert]'); if (!b) return;
  const a = ALERTS[+b.dataset.alert]; if (!a) return;
  seen.add(a.id); saveSeen(); alerts();
  if (a.act.ref) openRef(a.act.ref); else if (a.act.day) goDay(a.act.day); else if (a.act.tab) show(a.act.tab);
};
$('#alertsRead').onclick = () => { ALERTS.forEach(a => seen.add(a.id)); saveSeen(); alerts(); toast('ทำเครื่องหมายว่าอ่านแล้ว'); };

// ---------- ความพึงพอใจ ----------
let RATINGS = null, ratingsErr = '';
async function loadRatings() {
  if (!SB_ON || !sbStaff) { RATINGS = null; ratingsErr = ''; return; }
  try { RATINGS = await withTimeout(sbRatings(), 12000); ratingsErr = ''; }
  catch (e) { RATINGS = null; ratingsErr = e.message; }
}
const avg = a => a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0;
const fix1 = n => n.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function ratingsView() {
  const off = !SB_ON ? 'แบบประเมินความพึงพอใจใช้ได้เมื่อเชื่อมฐานข้อมูล Supabase (ผู้เช่าประเมินในหน้าติดตามสถานะหลังเดินทางเสร็จสิ้น)'
    : !sbStaff ? 'เข้าสู่ระบบเจ้าหน้าที่ (เมนู ฐานข้อมูลกลาง) เพื่อดูผลประเมิน' : ratingsErr ? `โหลดผลประเมินไม่ได้: ${ratingsErr} — ถ้าเพิ่งอัปเดตเว็บ ให้รัน supabase/schema.sql ใหม่ทั้งไฟล์` : '';
  $('#rtNote').innerHTML = off ? note(ratingsErr ? 'bad' : 'info', ratingsErr ? 'alert' : 'help', esc(off)) : '';
  $('#rtBody').hidden = !!off || !RATINGS;
  if (off || !RATINGS) return;
  const R = RATINGS, byRef = new Map(load().map(q => [q.ref, q]));
  const done = load().filter(q => q.st === 4).length;
  $('#rtStats').innerHTML = [
    ['users', 'ผู้ประเมิน', `${R.length} ราย`],
    ['star', 'คะแนนรวมเฉลี่ย', R.length ? `${fix1(avg(R.map(r => r.overall)))} / 5` : '–'],
    ['ok', 'พอใจถึงพอใจมาก (4–5)', R.length ? Math.round(R.filter(r => r.overall >= 4).length / R.length * 100) + '%' : '–'],
    ['inbox', 'อัตราการตอบแบบประเมิน', done ? Math.min(100, Math.round(R.length / done * 100)) + '%' : '–'],
  ].map(([i, t, n]) => `<div class="card"><span class="ib">${ic(i)}</span>${t}<strong>${n}</strong></div>`).join('');
  $('#rtAspects').innerHTML = RATING_ASPECTS.map((a, k) => {
    const s = R.map(r => r.scores?.[k]).filter(n => Number.isInteger(n));
    return bar(`${esc(a)} <span class="small muted">(${s.length} คน)</span>`, s.length ? +avg(s).toFixed(1) : 0, 5, s.length && avg(s) < 3 ? 'var(--bad)' : 'var(--ok)', ' / 5');
  }).join('');
  $('#rtCars').innerHTML = CARS.map((c, i) => {
    const s = R.filter(r => byRef.get(r.ref)?.car === i).map(r => r.overall);
    return s.length ? bar(`${esc(c.name)} <span class="small muted">(${s.length} คน)</span>`, +avg(s).toFixed(1), 5, c.color, ' / 5') : '';
  }).join('') || '<p class="muted">ยังไม่มีข้อมูล</p>';
  const maxN = Math.max(1, ...[5, 4, 3, 2, 1].map(k => R.filter(r => r.overall === k).length));
  $('#rtDist').innerHTML = [5, 4, 3, 2, 1].map(k => bar(`${stars(k)} ${RATING_WORDS[k]}`, R.filter(r => r.overall === k).length, maxN, k >= 4 ? 'var(--ok)' : k === 3 ? '#D97706' : 'var(--bad)', ' คน')).join('');
  $('#rtList').innerHTML = R.length ? R.slice(0, 50).map(r => {
    const q = byRef.get(r.ref);
    return `<div class="evrow" style="--c:${r.overall >= 4 ? 'var(--ok)' : r.overall === 3 ? '#D97706' : 'var(--bad)'}">
      <span class="stars" aria-label="${r.overall} จาก 5">${stars(r.overall)}</span>
      <div style="flex:1;min-width:0"><b>${r.overall}/5 ${RATING_WORDS[r.overall]}</b> · <span class="small muted">${esc(new Date(r.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}${q ? ' · ' + esc(CARS[q.car].name) + ' · เดินทาง ' + thDate(q.date) : ''}</span>
        ${r.comment ? `<br>“${esc(r.comment)}”` : '<br><span class="small muted">ไม่มีความคิดเห็น</span>'}</div>
      <button type="button" class="btn small line" data-rref="${r.ref}">${r.ref}</button></div>`;
  }).join('') : '<p class="muted">ยังไม่มีผู้ประเมิน · เมื่อเปลี่ยนสถานะเป็น "เดินทางเสร็จสิ้น" ส่งลิงก์ประเมินจากหน้าตรวจใบประเมินให้ผู้เช่าได้</p>';
}
$('#rtList').onclick = e => { const b = e.target.closest('[data-rref]'); if (b) openRef(b.dataset.rref); };
$('#rtReload').onclick = async () => { await loadRatings(); ratingsView(); alerts(); toast('โหลดผลประเมินล่าสุดแล้ว'); };
const csvDownload = (name, head, rows) => {
  const csv = '﻿' + [head, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click();
};
$('#rtCsv').onclick = () => {
  if (!RATINGS?.length) return toast('ยังไม่มีผลประเมิน', true);
  const byRef = new Map(load().map(q => [q.ref, q]));
  csvDownload(`ผลประเมินความพึงพอใจ-${iso(today())}.csv`, ['เลขอ้างอิง', 'ประเมินเมื่อ', 'รถ', 'วันเดินทาง', 'คะแนนรวม', ...RATING_ASPECTS, 'ความคิดเห็น'],
    RATINGS.map(r => { const q = byRef.get(r.ref); return [r.ref, new Date(r.created_at).toLocaleString('th-TH'), q ? CARS[q.car].name : '', q?.date || '', r.overall, ...RATING_ASPECTS.map((_, k) => r.scores?.[k] ?? ''), r.comment]; }));
};

// ---------- ค้นหาด่วน (Ctrl+K) ----------
let found = [], foundSel = 0;
function findRender() {
  const t = $('#findIn').value.trim().toLowerCase();
  const tabs = $$('.si[data-tab]').filter(b => !b.hidden).map(b => [b.dataset.tab, $('.lbl', b).textContent])
    .filter(([, l]) => !t || l.toLowerCase().includes(t)).map(([tab, l]) => ({ tab, html: `${ic('grid', 16)} ไปที่เมนู <b>${esc(l)}</b>` }));
  const reqs = t ? load().filter(q => q.st != null && [q.ref, q.name, q.org, q.phone, q.ori, q.stn].join(' ').toLowerCase().includes(t)).slice(0, 8)
    .map(q => ({ ref: q.ref, html: `${ic('file', 16)} <b>${q.ref}</b> ${badge(q.st)} <span class="small muted">${esc(q.org || q.name || '')} · ${esc(CARS[q.car].name)}${q.stn ? ' · ' + esc(routeName(q)) : ''} · ${thDate(q.date)}</span>` })) : [];
  found = [...reqs, ...tabs].slice(0, 12); foundSel = 0;
  $('#findRes').innerHTML = found.length ? found.map((f, i) => `<button type="button" class="found" role="option" aria-selected="${i === foundSel}" data-found="${i}">${f.html}</button>`).join('')
    : '<p class="muted">ไม่พบ</p>';
}
function findGo(f) { if (!f) return; $('#findDlg').close(); f.ref ? openRef(f.ref) : show(f.tab); }
function openFind() { $('#findIn').value = ''; findRender(); $('#findDlg').showModal(); $('#findIn').focus(); }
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
  if (!t) return $('#ghRes').innerHTML = note('bad', 'alert', 'กรุณาวาง token');
  $('#ghRes').innerHTML = note('', 'refresh', 'กำลังทดสอบ…');
  const r = await ghCheck(t).catch(() => ({ ok: false, msg: 'ติดต่อ GitHub ไม่ได้' }));
  $('#ghRes').innerHTML = note(r.ok ? 'ok' : 'bad', r.ok ? 'ok' : 'alert', r.msg);
  if (r.ok) { setGhToken(t, f.remember.checked); f.token.value = ''; refresh(); }
};
$('#ghLogout').onclick = () => { setGhToken(''); $('#ghRes').innerHTML = note('', 'help', 'ลบ token ออกจากเครื่องนี้แล้ว'); cloudCard(); };

// ---------- ฐานข้อมูลกลาง (Supabase): เข้าสู่ระบบ ย้ายข้อมูล ประวัติ ----------
function sbPanel() {
  if (!SB_ON) return;
  $('#sbHost').textContent = new URL(SUPABASE.url).host;
  $('#sbIn').hidden = !!sbUser; $('#sbOut').hidden = !sbUser;
  $('#sbEmail').textContent = sbUser?.email || '';
  $('#sbRole').innerHTML = !sbUser ? '' : sbStaff ? '<span class="badge ok">✔ เจ้าหน้าที่</span>'
    : '<span class="badge bad">✖ ยังไม่ใช่เจ้าหน้าที่</span> <span class="small">ให้ผู้ดูแลเพิ่มอีเมลนี้ในตาราง staff (ดู README)</span>';
  $('#sbTools').hidden = !sbStaff;
}
$('#sbForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, btn = e.submitter;
  if (btn) btn.disabled = true;
  $('#sbRes').innerHTML = note('', 'refresh', 'กำลังเข้าสู่ระบบ…');
  try {
    const ok = await sbLogin(f.email.value.trim(), f.password.value);
    f.password.value = '';
    $('#sbRes').innerHTML = ok ? note('ok', 'ok', 'เข้าสู่ระบบแล้ว ยืนยันคิวและแก้ข้อมูลได้ ทุกเครื่องเห็นทันที')
      : note('bad', 'alert', 'เข้าสู่ระบบได้ แต่บัญชีนี้ยังไม่ใช่เจ้าหน้าที่ ให้ผู้ดูแลเพิ่มอีเมลนี้ในตาราง staff (ดู README)');
    sbPanel(); upHint(); await refresh(); startStaffLive();
  } catch (err) { $('#sbRes').innerHTML = note('bad', 'alert', esc(err.message)); }
  finally { if (btn) btn.disabled = false; }
};
$('#sbLogout').onclick = async () => {
  await sbLogout();
  signedOut();
  $('#sbRes').innerHTML = note('', 'help', 'ออกจากระบบแล้ว และลบชื่อ/เบอร์โทรผู้เช่าออกจากเครื่องนี้');
};
// ประวัติการใช้งาน: โหลด 500 รายการล่าสุด แล้วค้นหา/กรองในเครื่อง ส่งออก CSV ได้
let HIST = [], histShow = 100;
const histType = m => /^DEMO-|คำขอ/.test(m) ? 'คำขอและสถานะ' : /ปฏิทิน|ปิดรถ/.test(m) ? 'ปฏิทินและวันปิดรถ' : /ย้ายข้อมูล/.test(m) ? 'ย้ายข้อมูล' : 'ข้อมูลเว็บ (รถ อัตรา สถานี ประกาศ)';
const histTime = at => new Date(at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
function histRows() {
  const t = $('#histQ').value.trim().toLowerCase(), ty = $('#histType').value, who = $('#histWho').value;
  return HIST.filter(c => (!ty || histType(c.message) === ty) && (!who || c.by_email === who) && (!t || `${c.message} ${c.by_email || ''}`.toLowerCase().includes(t)));
}
function histView() {
  const rows = histRows();
  $('#sbHist').innerHTML = rows.length ? `<p class="small muted">${rows.length} รายการ${rows.length > histShow ? ` · แสดง ${histShow} รายการแรก` : ''}</p>
    <div class="scroll"><table><thead><tr><th>เวลา</th><th>ประเภท</th><th>รายการ</th><th>ผู้ทำรายการ</th></tr></thead><tbody>${rows.slice(0, histShow).map(c =>
      `<tr><td>${esc(histTime(c.at))}</td><td><span class="small">${esc(histType(c.message))}</span></td><td>${esc(c.message)}</td><td>${esc(c.by_email || '-')}</td></tr>`).join('')}</tbody></table></div>
    ${rows.length > histShow ? '<button type="button" class="btn small line" id="histMore" style="margin-top:12px">แสดงเพิ่ม</button>' : ''}`
    : `<p class="muted">${HIST.length ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีประวัติ'}</p>`;
}
$('#sbLoadHist').onclick = async () => {
  $('#sbHist').innerHTML = '<p class="muted">กำลังโหลด…</p>';
  try {
    HIST = await sbHistory(500); histShow = 100;
    const types = [...new Set(HIST.map(c => histType(c.message)))], whos = [...new Set(HIST.map(c => c.by_email).filter(Boolean))];
    $('#histType').innerHTML = '<option value="">ทุกประเภท</option>' + types.map(t => `<option>${esc(t)}</option>`).join('');
    $('#histWho').innerHTML = '<option value="">ทุกคน</option>' + whos.map(w => `<option>${esc(w)}</option>`).join('');
    $('#histTools').hidden = $('#histCsv').hidden = !HIST.length;
    histView();
  } catch (err) { $('#sbHist').innerHTML = note('bad', 'alert', 'โหลดประวัติไม่ได้: ' + esc(err.message)); }
};
$('#histTools').oninput = $('#histTools').onchange = () => { histShow = 100; histView(); };
$('#sbHist').onclick = e => { if (e.target.id === 'histMore') { histShow += 200; histView(); } };
$('#histCsv').onclick = () => csvDownload(`ประวัติการใช้งาน-${iso(today())}.csv`, ['เวลา', 'ประเภท', 'รายการ', 'ผู้ทำรายการ'],
  histRows().map(c => [histTime(c.at), histType(c.message), c.message, c.by_email || '']));

// ตรวจการเชื่อมต่อฐานข้อมูล
let diagText = '';
$('#diagRun').onclick = async () => {
  const btn = $('#diagRun'); btn.disabled = true;
  $('#diagRes').innerHTML = note('', 'refresh', 'กำลังตรวจ…');
  try {
    const list = await sbDiagnose(), bad = list.filter(x => x.ok === false).length;
    const mark = ok => ok === true ? '✔' : ok === false ? '✖' : '–';
    $('#diagRes').innerHTML = note(bad ? 'bad' : 'ok', bad ? 'alert' : 'ok', bad ? `ไม่ผ่าน ${bad} ข้อ ดูวิธีแก้ในแต่ละข้อ` : 'ผ่านทุกข้อ ระบบพร้อมใช้งาน') +
      `<div class="scroll"><table><tbody>${list.map(x => `<tr><td style="width:32px;font-weight:700;color:${x.ok === true ? 'var(--ok)' : x.ok === false ? 'var(--bad)' : 'var(--muted)'}">${mark(x.ok)}</td><td><b>${esc(x.name)}</b></td><td class="small">${esc(x.detail)}</td></tr>`).join('')}</tbody></table></div>`;
    diagText = `ผลตรวจการเชื่อมต่อ ${nowText()} · ${location.host}\n` + list.map(x => `${mark(x.ok)} ${x.name}${x.detail ? ' — ' + x.detail : ''}`).join('\n');
    $('#diagCopy').hidden = false;
  } catch (err) { $('#diagRes').innerHTML = note('bad', 'alert', 'ตรวจไม่สำเร็จ: ' + esc(err.message)); }
  finally { btn.disabled = false; }
};
$('#diagCopy').onclick = async () => { try { await navigator.clipboard.writeText(diagText); toast('คัดลอกผลตรวจแล้ว'); } catch { prompt('คัดลอกผลตรวจ', diagText); } };
// ครั้งแรกหลังเชื่อม Supabase: คัดลอกค่าเว็บจาก GitHub (หรือค่าเริ่มต้น) + คิวจาก GitHub + คำขอในเครื่องนี้ ขึ้นฐานข้อมูล
$('#sbMigrate').onclick = async () => {
  const res = $('#migRes'), btn = $('#sbMigrate');
  if (!canWrite()) return res.innerHTML = note('bad', 'alert', needLogin());
  if (!confirm('คัดลอกค่าเว็บและคิวจาก GitHub และคำขอในเครื่องนี้ขึ้นฐานข้อมูล?\nคำขอที่มีในฐานข้อมูลแล้วจะไม่ถูกทับ')) return;
  btn.disabled = true;
  res.innerHTML = note('', 'refresh', 'กำลังย้ายข้อมูล…');
  try {
    const [c, gq] = await Promise.all([readShared(GITHUB.configPath), readShared(GITHUB.queuePath)]);
    showSync(await syncAll());
    if (lastSync.source === 'sberr') throw new Error(lastSync.err);
    let cfgMsg = 'ค่าเว็บในฐานข้อมูลมีอยู่แล้ว จึงไม่ทับ';
    if (cfgVersion === 0) {
      applyConfig(c.json);
      await publishConfig(buildConfig(), c.json ? 'ย้ายค่าเว็บจาก GitHub' : 'บันทึกค่าเริ่มต้นของเว็บ');
      cfgMsg = c.json ? 'คัดลอกค่าเว็บ (รถ อัตรา สถานี ที่เที่ยว ประกาศ เงื่อนไข) จาก GitHub แล้ว' : 'ไม่พบค่าเว็บบน GitHub จึงบันทึกค่าเริ่มต้นของเว็บ';
    }
    const all = new Map();   // คำขอในเครื่องนี้ก่อน แล้วทับด้วยคิวบน GitHub (ใหม่กว่า)
    load().filter(q => q.st != null).forEach(q => { const r = cleanRecord(q); if (r) all.set(r.ref, r); });
    (gq.json?.bookings || []).forEach(b => { const r = cleanRecord(b); if (r) all.set(r.ref, r); });
    const rows = [...all.values()].map(toRow), sb = await sbInit();
    for (let i = 0; i < rows.length; i += 500)
      sbData(await sb.from('bookings').upsert(rows.slice(i, i + 500), { onConflict: 'ref', ignoreDuplicates: true }));
    const contacts = load().filter(q => q.name && all.has(q.ref)).map(contactRow);
    if (contacts.length) sbData(await sb.from('booking_contacts').upsert(contacts, { onConflict: 'ref', ignoreDuplicates: true }));
    sbLog(`ย้ายข้อมูลเข้าฐานข้อมูล: คำขอ ${rows.length} รายการ`);
    showSync(await syncAll());
    rateForm(currentRates()); destForm(true); placeForm(true); setForm(); render();
    res.innerHTML = note('ok', 'ok', `${cfgMsg}<br>คำขอ ${rows.length} รายการ (ที่มีในฐานข้อมูลอยู่แล้วไม่ทับ) · ข้อมูลผู้ติดต่อ ${contacts.length} รายการ`);
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ย้ายข้อมูลไม่สำเร็จ: ' + esc(err.message)); }
  finally { btn.disabled = false; }
};

// อัปเดตสดของปฏิทินงานและผลประเมิน (เฉพาะเจ้าหน้าที่) · วาดใหม่รวบเป็นครั้งเดียว
let liveT;
function liveRender() {
  clearTimeout(liveT);
  liveT = setTimeout(() => {
    render();
    if (!$('#t-verify').hidden && $('#vf').ref.value.trim()) verify($('#vf').ref.value);
    icons();
  }, 200);
}
function startStaffLive() {
  sbLiveStaff((kind, r) => {
    if (kind === 'ratings' && r?.ref) {
      RATINGS = [r, ...(RATINGS || []).filter(x => x.ref !== r.ref)];
      toast(`ได้รับผลประเมินใหม่ ${r.ref}: ${r.overall}/5`);
    }
    liveRender();
  });
}
// ออกจากระบบ: ล้างงานในปฏิทินและผลประเมินที่เห็นเฉพาะเจ้าหน้าที่
function signedOut() {
  EVENTS = []; RATINGS = null; eventsErr = ''; ratingsErr = '';
  sbLiveStaff(() => {});
  sbPanel(); upHint(); render(); icons();
}

// ---------- เริ่มต้น ----------
(async () => {
  icons();
  zoomControl();
  // เมนูตามที่เก็บข้อมูลที่ใช้ (Supabase หรือ GitHub)
  $('.si[data-tab="github"]').hidden = SB_ON;
  $('.si[data-tab="sb"]').hidden = !SB_ON;
  $('#refresh').title = `ดึงข้อมูลล่าสุดจาก${CLOUD}`;
  if (SB_ON) { try { await withTimeout(sbAuth(), 12000); } catch {} sbPanel(); }
  showSync(await syncAll());
  await Promise.all([loadEvents(), loadRatings()]);
  rateForm(currentRates()); destForm(true); placeForm(true); setForm();
  render();
  icons();
  window.appReady?.();   // วาดหน้าเสร็จ (js/guard.js ไม่ต้องเตือน)
  if (SB_ON && sbClient) {
    // อัปเดตสด: คำขอใหม่จากผู้เช่า การยืนยันของเจ้าหน้าที่คนอื่น และการแก้ค่าเว็บ
    sbLive((kind, r, was) => {
      if (kind === 'bookings' && !was && r.st === 0) toast(`มีคำขอใหม่ ${r.ref}`);
      if (kind === 'config' && !r?.mine) toast('มีการแก้ข้อมูลเว็บจากเครื่องอื่น ถ้ากำลังแก้ฟอร์มอยู่ กด "โหลดค่าล่าสุด" ก่อนบันทึก');
      if (kind === 'resync') Promise.all([loadEvents(), loadRatings()]).then(liveRender);
      liveRender();
    });
    startStaffLive();
    sbClient.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && sbUser) { sbUser = null; sbStaff = false; signedOut(); } });
  }
  if (location.hash.startsWith('#import=')) previewImport(location.hash);
})();
