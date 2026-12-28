// งานของฝ่าย (หลังบ้าน · ทดลอง): แต่ละฝ่ายเห็นเรื่องที่ถึงคิวของตน บันทึกผล แล้วเรื่องไปที่ฝ่ายถัดไปเอง
//   ชื่อฝ่ายและขั้นอยู่ใน data.js (UNIT_NAME, UNIT_STEP) · สิทธิ์และลำดับขั้นบังคับที่ฐานข้อมูล (unit_act ใน schema.sql) หน้านี้เพียงแสดงผล
//   เอกสารใบเสนอราคาอยู่ใน online.js เพราะผู้เช่าพิมพ์ได้ด้วย

const UNIT_ORDER = ['pre', 'car', 'quote', 'sign', 'pay', 'run', 'issue'];
const UNIT_DO = {
  desk: 'รับคำขอ โทรศัพท์ยืนยัน ตรวจหนังสือและมัดจำ และแก้ไขเรื่องที่ฝ่ายอื่นส่งกลับมา', head: 'อนุมัติเบื้องต้น และเห็นชอบใบเสนอราคา', check: 'ตรวจว่ารถพร้อมใช้และพ่วงขบวนใดได้',
  sales: 'จัดทำใบเสนอราคาจากอัตราในระบบ', ticket: 'ตรวจการชำระเงิน และออกใบยืนยันการเดินทาง', ops: 'กรอกเลขขบวนและเลขที่ประกาศเดินรถ',
};
// ผลที่เลือกได้ในแต่ละขั้น [รหัส, ข้อความ, ขั้นถัดไป, ต้องระบุเหตุผล]
const UNIT_RES = {
  pre: [['ok', 'อนุมัติเบื้องต้น', 'car'], ['ask', 'ขอข้อมูลเพิ่ม', 'fix', 1], ['no', 'ไม่อนุมัติ', 'fix', 1]],
  car: [['join', 'พ่วงขบวนเดิมได้', 'quote'], ['new', 'ต้องตั้งขบวนใหม่', 'quote'], ['none', 'รถไม่พร้อม', 'fix', 1], ['ask', 'ขอข้อมูลเพิ่ม', 'fix', 1]],
  quote: [['send', 'ส่งใบเสนอราคา', 'sign'], ['ask', 'ขอข้อมูลเพิ่ม', 'fix', 1]],
  sign: [['ok', 'เห็นชอบ', 'pay'], ['back', 'ส่งกลับแก้ไข', 'quote', 1]],
  pay: [['ok', 'ชำระครบแล้ว', 'run'], ['waive', 'ยกเว้นค่าธรรมเนียมการเลื่อนวัน', 'run', 1], ['ask', 'ขอแก้ไขใบเสนอราคาหรือข้อมูล', 'fix', 1]],
  run: [['ok', 'ออกประกาศเดินรถแล้ว', 'issue'], ['ask', 'ขอข้อมูลเพิ่ม', 'fix', 1]],
  issue: [['ok', 'ออกใบยืนยันแล้ว', 'done'], ['back', 'ส่งกลับแก้ไขเลขขบวนหรือประกาศ', 'run', 1]],
  fix: [['back', 'ดำเนินการแล้ว ส่งกลับฝ่ายเดิม', '', 1], ['quote', 'ให้จัดทำใบเสนอราคาใหม่', 'quote', 1]],
};
const resName = t => t.step === 'move' ? 'เลื่อนวันเดินทาง' : UNIT_RES[t.step]?.find(r => r[0] === t.result)?.[1] || t.result;
const unitWait = q => { const d = q.stepAt ? new Date(q.stepAt) : null; return d ? Math.max(0, Math.round((today() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)) : null; };
const waitText = q => { const n = unitWait(q); return n == null ? '' : n === 0 ? 'เข้ามาวันนี้' : `รอมาแล้ว ${n} วัน`; };
const byTrip = (a, b) => a.date.localeCompare(b.date) || (a.stepAt || '').localeCompare(b.stepAt || '');

// ---------- เมนูตามฝ่าย ----------
// บัญชีที่ไม่ใช่ฝ่ายรับเรื่อง: เห็นเฉพาะงานของฝ่ายและบัญชีของตน (ห้องตั๋วหมู่คณะสนทนากับผู้เช่าได้)
const unitLim = () => SB_ON && ONLINE.units && sbStaff && !inUnit('desk');
const unitOn = () => !!(SB_ON && sbStaff && ONLINE.units);
const tabOK = t => t === 'unit' ? unitOn() : !unitLim() || t === 'sb' || (t === 'chat' && inUnit('ticket'));
function unitMenus() {
  const lim = unitLim(), base = { github: SB_ON, sb: !SB_ON, chat: !SB_ON, unit: !unitOn() };
  $$('.si[data-tab]').forEach(b => { b.hidden = !!base[b.dataset.tab] || !tabOK(b.dataset.tab); });
  $('.app').classList.toggle('lim', lim); $$('.findbar, #bellBtn').forEach(b => { b.hidden = lim; });
  if (lim) $$('.sg').forEach(g => openGroup(g, true));
  if ($(`.si[data-tab="${curTab}"]`)?.hidden) show('overview');
}

// ---------- รายการงาน ----------
// งานของฝ่ายรับเรื่องที่ยังไม่อยู่ในขั้นใด: [คำขอ, เรื่องที่ต้องทำ, คำสั่ง]
function deskJobs() {
  const now = iso(today()), out = [];
  load().filter(q => q.pub && lastDay(q) >= now).forEach(q => {
    if (q.st === 1 && q.doc && (q.dep || !ONLINE.pay)) out.push([q, 'ตรวจหนังสือและเงินมัดจำที่ผู้เช่าส่งมา', 'open']);
    else if ((q.st === 2 || q.st === 3) && !q.step) out.push([q, 'รับหนังสือแล้ว ยังไม่ได้ส่งให้ฝ่ายถัดไป', 'start']);
  });
  return out;
}
const unitJobs = k => load().filter(q => unitOpen(q) && unitOf(q) === k).sort(byTrip).map(q => [q, UNIT_STEP[q.step][1], 'act']).concat(k === 'desk' ? deskJobs() : []);
let unitSel = '', unitDone = false;
function unitView() {
  const n = $('#cUnit'), own = myUnits(), jobs = ONLINE.units && sbStaff ? Object.fromEntries(own.map(k => [k, unitJobs(k)])) : {}, total = Object.values(jobs).reduce((s, l) => s + l.length, 0);
  n.textContent = total; n.hidden = !total;
  if ($('#unitDlg').open && unitCase && !unitBusy && unitStale()) {
    $('#unitRes').innerHTML = note('', 'refresh', 'เรื่องนี้มีการเปลี่ยนแปลงจากเครื่องอื่นแล้ว กรุณาปิดและเปิดใหม่เพื่อดูข้อมูลล่าสุด'); $('#unitSave').disabled = true; $$('[data-uact="undo"]').forEach(b => { b.disabled = true; }); icons($('#unitRes'));
  }
  if (curTab !== 'unit' || !unitOn()) return;
  if (unitSel && !own.includes(unitSel)) unitSel = '';
  const pick = unitSel ? [unitSel] : own, list = pick.flatMap(k => jobs[k].map(j => [...j, k])).sort((a, b) => a[0].date.localeCompare(b[0].date)), fresh = pick.includes('desk') ? load().filter(q => q.st === 0 && lastDay(q) >= iso(today())).length : 0;
  $('#unitPick').hidden = own.length < 2;
  $('#unitPick').innerHTML = [['', isAdmin() ? 'ทุกฝ่าย' : 'ทุกฝ่ายของท่าน', total], ...own.map(k => [k, unitName(k), jobs[k].length])]
    .map(([k, t, c]) => `<button type="button" class="tabbtn" data-unitsel="${k}" aria-pressed="${k === unitSel}">${esc(t)}${c ? ` <b>${c}</b>` : ''}</button>`).join('');
  const one = pick.length === 1 ? pick[0] : '';
  $('#unitH').textContent = one ? `งานของ${unitName(one)}` : 'งานที่รอดำเนินการ';
  $('#unitSay').textContent = one ? UNIT_DO[one] : 'เรียงตามวันเดินทาง เมื่อบันทึกผลแล้ว เรื่องจะไปที่ฝ่ายถัดไปโดยอัตโนมัติ';
  $('#unitList').innerHTML = (fresh ? `<li class="urow"><div class="umain"><b>คำขอใหม่รอยืนยัน ${fresh} รายการ</b><div class="small muted">ตรวจคิวรถและโทรศัพท์ยืนยันกับผู้เช่าก่อน</div></div><button type="button" class="btn small line" data-show="requests">ไปที่หน้าคำขอเช่ารถ</button></li>` : '')
    + list.map(([q, what, act, k], i) => unitRow(q, what, act, one ? '' : unitName(k), !i)).join('') || `<li class="urow empty"><div class="umain"><b>ไม่มีงานรอดำเนินการ</b><div class="small muted">เรื่องที่ฝ่ายก่อนหน้าส่งมาจะแสดงที่นี่</div></div></li>`;
  const all = load().filter(q => unitLive(q) && (q.step === 'done') === unitDone).sort(byTrip);
  $$('[data-unitdone]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.unitdone === '1') === unitDone)));
  $('#unitAll').innerHTML = all.length ? `<table class="rt" role="table" aria-label="${unitDone ? 'เรื่องที่ครบทุกขั้นแล้ว' : 'เรื่องที่กำลังดำเนินการ'}"><thead role="rowgroup"><tr role="row"><th role="columnheader">เลขอ้างอิง</th><th role="columnheader">วันเดินทาง</th><th role="columnheader">ขั้น</th><th role="columnheader">อยู่ที่</th><th role="columnheader"><span class="sronly">ดูรายละเอียด</span></th></tr></thead><tbody role="rowgroup">${all.map(q => `<tr role="row">
      <td role="cell" data-label="เลขอ้างอิง"><b class="ref">${q.ref}</b></td><td role="cell" data-label="วันเดินทาง">${thDate(q.date)}</td><td role="cell" data-label="ขั้น">${unitDone ? 'ครบทุกขั้น' : UNIT_STEP[q.step][1]}</td>
      <td role="cell" data-label="อยู่ที่">${unitDone ? 'เสร็จสิ้น' : `<div>${esc(unitName(unitOf(q)))}<br><span class="small muted">${waitText(q)}</span></div>`}</td><td role="cell"><button type="button" class="btn small line" data-unit="${q.ref}" aria-label="ดูความคืบหน้า ${q.ref}">ดูความคืบหน้า</button></td></tr>`).join('')}</tbody></table>`
    : `<p class="muted">${unitDone ? 'ยังไม่มีเรื่องที่ครบทุกขั้น' : 'ยังไม่มีเรื่องอยู่ในกระบวนการ'}</p>`;
}
// first = เรื่องแรกของรายการ (วันเดินทางใกล้ที่สุด) ปุ่มทึบมีเพียงเรื่องเดียว จึงเห็นว่าควรทำเรื่องใดก่อน
function unitRow(q, what, act, unit, first) {
  const now = iso(today()), days = Math.round((toDate(q.date) - today()) / 864e5), near = q.date >= now && days <= 7, cls = `btn small ${first ? 'grad' : 'line'}`;
  const btn = act === 'act' ? `<button type="button" class="${cls}" data-unit="${q.ref}" aria-label="ดำเนินการ ${q.ref}">ดำเนินการ</button>`
    : act === 'start' ? `<button type="button" class="${cls}" data-ustart="${q.ref}" aria-label="ส่งเรื่องต่อ ${q.ref}">ส่งเรื่องต่อ</button>` : `<button type="button" class="${cls}" data-open="${q.ref}" aria-label="เปิดคำขอ ${q.ref}">เปิดคำขอ</button>`;
  return `<li class="urow job"><div class="utask"><b>${esc(what)}</b>${unit ? ` <span class="fact">${esc(unit)}</span>` : ''}</div>
      <div class="small ucase"><b class="ref">${q.ref}</b> <span>${esc(CARS[q.car].name)}</span> <span>${esc(routeName(q))}</span></div>
      <div class="small uwhen"><span>${rangeText(q.date, lastDay(q))}</span> <span class="muted">${[near ? `<span class="fact warn">เดินทาง${whenText(q.date)}</span>` : q.date < now ? '<span class="fact bad">ถึงวันเดินทางแล้ว</span>' : `เดินทาง${whenText(q.date)}`, act === 'act' && waitText(q)].filter(Boolean).join(' · ')}</span></div>${btn}</li>`;
}

// ---------- กล่องดำเนินการของเรื่องหนึ่งรายการ ----------
let unitCase = null, unitBusy = false, unitTok = 0;
// ข้อมูลเปลี่ยนหลังเปิดกล่อง (ขั้น เวลา วัน หรือราคา)
function unitStale() {
  const q = findRef(unitCase.ref), r = unitCase.d.row; return !q || q.step !== unitCase.step || +new Date(q.stepAt || 0) !== +new Date(r.step_at || 0) || q.price !== r.price || q.date !== r.date || (q.back || '') !== (r.back || '');
}
// ใบเสนอราคาที่ใช้อยู่: ฉบับที่รอเห็นชอบ หรือฉบับที่เห็นชอบแล้วซึ่งวันและราคายังไม่เปลี่ยน
const unitQuote = (q, d) => d.quotes.find(x => x.state === 'wait') || d.quotes.find(x => x.state === 'ok' && x.total === q.price && ['pay', 'run', 'issue', 'done'].includes(q.step));
const unitSent = d => [...d.tasks].reverse().find(t => !t.void_at && t.next === 'fix');   // ขั้นที่ส่งเรื่องกลับมา
// { ref, step, d } · d = ข้อมูลที่ฐานข้อมูลส่งให้ฝ่ายนี้ ไม่เก็บลงเครื่อง
const UF = k => $('#unitForm')?.elements.namedItem(k);
const unitErr = t => { $('#unitRes').innerHTML = note('bad', 'alert', esc(t)); icons($('#unitRes')); };
async function openUnit(ref) {
  const dlg = $('#unitDlg'), tok = ++unitTok; unitCase = null;
  $('#unitTitle').textContent = ref; $('#unitRes').innerHTML = ''; $('#unitSave').hidden = true; $('#unitBody').innerHTML = '<p class="muted" role="status">กำลังโหลดข้อมูล…</p>'; $('#unitMore').innerHTML = '';
  if (!dlg.open) dlg.showModal(); $('#unitTitle').focus();
  try {
    const d = await withTimeout(sbUnitCase(ref), 12000), row = fromRow(d.row); if (!row) throw new Error('ไม่พบคำขอนี้');
    mergeQueue([row], SB_MARK); if (tok !== unitTok || !dlg.open) return;   // ปิดหรือเปิดเรื่องอื่นไปแล้ว
    unitCase = { ref, step: row.step, d }; unitDraw(findRef(ref));
  } catch (e) { if (tok !== unitTok) return; $('#unitBody').innerHTML = ''; unitErr('โหลดข้อมูลไม่สำเร็จ: ' + e.message); }
}
function unitTrack(q, d) {   // เส้นทาง 7 ขั้น
  const good = d.tasks.filter(t => !t.void_at), at = q.step === 'done' ? 7 : UNIT_ORDER.indexOf(q.step === 'fix' ? unitSent(d)?.step || 'pre' : q.step);
  return `<ol class="ustep small" aria-label="ความคืบหน้า">${UNIT_ORDER.map((s, i) => {
    const t = [...good].reverse().find(x => x.step === s && x.next !== 'fix' && x.result !== 'back'), now = i === at, done = i < at;
    return `<li class="${done ? 'done' : now ? 'now' : ''}"${now ? ' aria-current="step"' : ''}><b>${UNIT_STEP[s][1]}</b><span>${esc(unitName(UNIT_STEP[s][0]))}</span><span class="muted uwas">${done ? (t ? `${s === 'car' ? resName(t) + '<br>' : ''}${thShort(iso(new Date(t.done_at)))}` : 'ไม่มีบันทึกในระบบ') : now ? (q.step === 'fix' ? `รอ${esc(unitName('desk'))}แก้ไข` : waitText(q)) : ''}</span></li>`;
  }).join('')}</ol>${unitNow(q, d, at)}`;
}
// จอกว้าง: แถบเส้นทางบอกเพียงชื่อขั้นและฝ่าย ส่วนลำดับ เวลาที่รอ และผลของขั้นก่อนหน้าอยู่บรรทัดนี้ (รายละเอียดทุกขั้นอยู่ใน "ประวัติ")
function unitNow(q, d, at) {
  const last = d.tasks.filter(t => !t.void_at).pop(), fix = q.step === 'fix', say = at > 6 ? ['ครบทั้ง 7 ขั้น'] : at < 0 ? [] : [`ขั้นที่ ${at + 1} จาก 7`, fix ? `รอ${esc(unitName('desk'))}แก้ไข` : waitText(q)];
  if (last && !last.note && at >= 0 && at < 7) say.push(`ผลก่อนหน้า “${esc(resName(last))}” ${thShort(iso(new Date(last.done_at)))}`);
  return say.length ? `<p class="ustat small muted">${say.filter(Boolean).join(' · ')}</p>` : '';
}
const unitNote = t => `<b>${esc(resName(t))}</b>${t.note ? `: ${esc(t.note)}` : ''}<br><span class="small">${esc(unitName(t.unit))} · ${esc(t.by_name)} · ${histTime(t.done_at)}</span>`;
function unitDraw(q) {
  const { d } = unitCase, D = d.doc, w = d.who, live = unitOpen(q), k = unitOf(q), mine = live && inUnit(k), good = d.tasks.filter(t => !t.void_at), last = good[good.length - 1], row = (a, b) => b ? `<div><dt>${a}</dt><dd>${b}</dd></div>` : '';
  const quote = unitQuote(q, d), money = ['sales', 'head', 'ticket', 'desk'].some(x => inUnit(x));
  $('#unitTitle').textContent = `${q.ref} · ${q.step === 'done' ? 'ครบทุกขั้นแล้ว' : UNIT_STEP[q.step]?.[1] || 'ยังไม่อยู่ในกระบวนการ'}`;
  $('#unitBody').innerHTML = `${unitTrack(q, d)}
    <dl class="ufacts">${row('รถ', esc([CARS[q.car].group, CARS[q.car].name].filter(Boolean).join(' ')))}${row('เส้นทาง', `${esc(routeName(q))} (${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'})`)}${row('วันเดินทาง', `${rangeText(q.date, lastDay(q))} (${whenText(q.date)})`)}${row('ผู้เดินทาง', q.people ? `${q.people} คน` : '')}
      ${row('ผู้เช่า', w ? `${esc(w.name)}${w.org ? ' · ' + esc(w.org) : ''}${w.phone ? '<br>' + telLink(w.phone) : ''}` : '')}${row('วัตถุประสงค์', esc(D?.purpose || ''))}${row('เวลาหรือขบวนที่ขอ', esc(D?.train || ''))}${row('อุปกรณ์ที่นำขึ้นรถ', esc(D?.extras || ''))}${row('ผู้ใช้เก้าอี้รถเข็น', D?.wheel ? `${D.wheel} คน` : '')}
      ${row('ขบวนรถ', esc(D?.train_no || ''))}${row('ประกาศเดินรถเลขที่', esc(D?.notice_no || ''))}${money ? row('ค่าเช่า', baht(q.price)) : ''}</dl>
    ${last?.note && live ? (back => note(back ? 'bad' : 'info', back ? 'alert' : 'swap', unitNote(last)))(last.next === 'fix' || last.result === 'back') : ''}
    ${mine ? unitForm(q, d, quote) : live ? note('info', 'clock', `เรื่องนี้อยู่ที่<b>${esc(unitName(k))}</b> ${waitText(q)}`) : q.step === 'done' ? note('ok', 'ok', 'ทุกฝ่ายดำเนินการครบแล้ว ผู้เช่าพิมพ์ใบยืนยันการเดินทางได้') : ''}`;
  const undo = last && last.next === q.step && last.result !== 'move' && inUnit(last.unit) && (q.st === 2 || q.st === 3) && (last.step === 'quote' && last.result === 'send' || Date.now() - new Date(last.done_at) < 864e5), b = (a, icon, t, cls = 'line') => `<button type="button" class="btn small ${cls}" data-uact="${a}">${ic(icon, 16)} ${t}</button>`;
  $('#unitMore').innerHTML = `<div class="actions tight">${quote && money ? b('quote', 'print', 'พิมพ์ใบเสนอราคา') : ''}${b('route', 'print', 'พิมพ์ใบเดินเรื่อง')}${unitLim() ? '' : b('open', 'file', 'เปิดคำขอ')}${undo ? b('undo', 'refresh', `เรียกคืนผล “${esc(resName(last))}”`) : ''}</div>
    ${d.tasks.length ? `<details><summary>ประวัติ ${d.tasks.length} รายการ</summary><ul class="small uhist">${[...d.tasks].reverse().map(t => `<li${t.void_at ? ' class="void"' : ''}>${UNIT_STEP[t.step]?.[1] || ''} ${unitNote(t)}${t.void_at ? `<br><span>เรียกคืนโดย ${esc(t.void_by)} · ${histTime(t.void_at)} · ${esc(t.void_note)}</span>` : ''}</li>`).join('')}</ul></details>` : ''}`;
  const s = $('#unitSave'); s.hidden = !$('#unitForm'); s.disabled = false; unitPickText();
  quoteSum(); icons($('#unitDlg')); $('#unitDlg').scrollTop = 0;
}
// แบบฟอร์มของแต่ละขั้น
function unitForm(q, d, quote) {
  const s = q.step, C = CARS[q.car], due = d.due, from = unitSent(d)?.step, okq = d.quotes.find(x => x.state === 'ok'), off = [];
  const R = UNIT_RES[s].filter(r => r[0] === 'waive' ? due.fee > 0 : !(s === 'fix' && r[0] === 'quote') || from === 'pay' || from === 'run'); let body = '';
  if (s === 'car') { const f = freeSpan(q.car, q.date, lastDay(q), q.ref); body = note(f.left > 0 ? 'ok' : 'bad', f.left > 0 ? 'ok' : 'alert', f.left > 0 ? `ในระบบมีรถว่าง ${f.left} จาก ${C.cap} ${esc(C.unit)} (นับรวมคันที่จองให้คำขอนี้)` : `${f.closed ? 'มีวันปิดรถ' : 'รถเต็ม'}ในวันที่ ${thDate(f.day)}`); }
  if (s === 'quote') body = quoteForm(d);
  if (s === 'sign') {
    if (!quote || quote.state !== 'wait') return note('bad', 'alert', 'ไม่พบใบเสนอราคาที่รอเห็นชอบ');
    body = `${quoteLines(quote)}<p class="small muted">ฉบับที่ ${quote.no} จัดทำโดย ${esc(quote.made_by)} · ${histTime(quote.made_at)}<br>ยืนราคาถึง ${thDate(quote.valid_to)}${quote.note ? `<br>หมายเหตุ: ${esc(quote.note)}` : ''}</p>`;
    if (quote.mine) { off.push('ok'); body += note('', 'users', `ท่านเป็นผู้จัดทำใบเสนอราคาฉบับนี้ จึงเห็นชอบเองไม่ได้ ต้องให้บัญชีอื่นของ${esc(unitName('head'))}หรือผู้ดูแลระบบอีกบัญชีหนึ่งดำเนินการ ท่านส่งกลับไปแก้ไขได้`); }
    if (quote.valid_to < iso(today())) off.push('ok'), body += note('bad', 'clock', 'พ้นวันยืนราคาแล้ว กรุณาส่งกลับให้จัดทำใหม่');
  }
  if (s === 'pay') {
    const left = due.balance || 0, fee = due.fee || 0, tr = (t, n) => `<tr class="total"><th scope="row">${t}</th><td>${baht(n)}</td></tr>`; if (left + fee > 0) off.push('ok'); if (left > 0) off.push('waive');
    body = `<table class="lines" aria-label="การชำระเงิน">${d.pays.map(p => `<tr><th scope="row">${ONLINE_PAY[p.kind]}${p.trial ? ' (ทดลอง)' : ''}<br><span class="small muted">${thDate(p.on)}</span></th><td>${p.kind === 'refund' ? '−' : ''}${baht(p.amount)}</td></tr>`).join('')}${tr('ค่าเช่าค้างชำระ', left)}${fee ? tr('ค่าธรรมเนียมการเลื่อนวันค้างชำระ', fee) : ''}</table>
      ${left + fee > 0 ? note('', 'baht', `ยังมียอดค้างชำระ ${baht(left + fee)} บันทึกว่าชำระครบได้เมื่อยอดเป็นศูนย์`) : note('ok', 'ok', 'ชำระครบแล้ว')}${okq && okq.valid_to < iso(today()) ? note('', 'clock', `ใบเสนอราคายืนราคาถึง ${thDate(okq.valid_to)} หากราคาเปลี่ยน ให้เลือก “ขอแก้ไขใบเสนอราคาหรือข้อมูล”`) : ''}<div class="actions tight"><button type="button" class="btn small line" data-uact="pay">${ic('baht', 16)} เปิดสมุดรับเงิน</button></div>`;
  }
  if (s === 'run') body = `<label>ขบวนรถ <span class="hint">เช่น พ่วงขบวน 75</span> <input name="train" maxlength="60" value="${esc(d.doc?.train_no || '')}" autocomplete="off"></label><label style="margin-top:12px">ประกาศเดินรถเลขที่ <input name="notice" maxlength="60" value="${esc(d.doc?.notice_no || '')}" autocomplete="off"></label>`;
  if (s === 'issue') body = `<p>ตรวจเลขขบวน เลขที่ประกาศเดินรถ และวันเดินทางให้ถูกต้อง เมื่อบันทึกแล้ว ผู้เช่าจะพิมพ์ใบยืนยันการเดินทางได้</p><div class="actions tight"><button type="button" class="btn small line" data-uact="confirm">${ic('print', 16)} ดูตัวอย่างใบยืนยัน</button></div>`;
  if (s === 'fix') body = '<p>ติดต่อผู้เช่าหรือแก้ไขคำขอ แล้วส่งกลับไปที่ฝ่ายเดิม หากดำเนินการต่อไม่ได้ ให้เปิดคำขอเพื่อเลื่อนวันหรือยกเลิก</p>' + (okq && okq.total !== q.price && (from === 'pay' || from === 'run') ? note('', 'tag', 'ราคาเปลี่ยนหลังเห็นชอบแล้ว ระบบจะส่งให้จัดทำใบเสนอราคาใหม่') : '');
  const pick = R.length > 1 ? `<fieldset class="upick"><legend>ผลการพิจารณา</legend>${R.map(r => `<label><input type="radio" name="res" value="${r[0]}"${off.includes(r[0]) ? ' disabled' : ['quote', 'run', 'fix', 'pay', 'issue'].includes(s) && r === R[0] ? ' checked' : ''}> <span>${r[1]}</span></label>`).join('')}</fieldset>` : '';
  const say = `<label>${s === 'fix' ? 'สิ่งที่ดำเนินการ' : 'หมายเหตุ'} <span class="hint" id="unitNoteHint">${s === 'fix' ? '(ต้องระบุ ฝ่ายที่รับเรื่องต่อเห็นข้อความนี้)' : ''}</span><textarea name="note" rows="2" maxlength="300"></textarea></label>`;
  return `<form id="unitForm" autocomplete="off" novalidate>${s === 'quote' || s === 'run' ? pick + `<div id="unitExtra">${body}</div>` : body + pick}${say}</form>`;
}
const unitRes = () => { const R = UNIT_RES[unitCase?.step] || []; return $('#unitForm .upick') ? R.find(r => r[0] === UF('res')?.value) : R[0]; };
function unitPickText() {   // ปุ่มบอกว่าจะส่งไปที่ใด
  if (!unitCase || !$('#unitForm')) return;
  const r = unitRes(), to = r?.[2], from = r?.[0] === 'back' && unitCase.step === 'fix' ? unitSent(unitCase.d)?.unit || 'head' : UNIT_STEP[to]?.[0];
  $('#unitSave').textContent = !r ? 'บันทึกผล' : to === 'done' ? 'บันทึกและเปิดให้ผู้เช่าพิมพ์' : `บันทึกและส่งไปที่${unitName(from)}`;
  if ($('#unitNoteHint') && unitCase.step !== 'fix') $('#unitNoteHint').textContent = !r ? '' : r[3] ? '(ต้องระบุ ฝ่ายที่รับเรื่องต่อเห็นข้อความนี้)' : unitCase.step === 'quote' ? '(ถ้ามี ผู้เช่าเห็นข้อความนี้)' : '(ถ้ามี)';
  if ($('#unitExtra')) $('#unitExtra').hidden = r?.[0] === 'ask';
}

// ---------- ใบเสนอราคา ----------
const quoteRow = (t = '', n = '') => `<div class="qrow"><label>รายการ <input name="qt" maxlength="80" value="${esc(t)}"></label><label>บาท <input name="qn" inputmode="numeric" maxlength="9" value="${esc(String(n))}"></label><button type="button" class="iconbtn" data-uact="qdel" aria-label="ลบรายการนี้">${ic('x', 18)}</button></div>`;
function quoteForm(d) {
  const old = d.quotes[0];
  return `<div class="qrent"><span>ค่าเช่ารถตามอัตราในระบบ</span><b>${baht(d.rent)}</b></div>
    <div id="qRows">${(old?.lines || []).map(l => quoteRow(l.t, l.n)).join('')}</div>
    <div class="actions tight"><button type="button" class="btn small line" data-uact="qadd">${ic('plus', 16)} เพิ่มค่าใช้จ่ายหรือส่วนลด</button></div>
    <p class="small muted">ส่วนลดให้ใส่เครื่องหมายลบหน้าจำนวนเงิน เช่น -500</p>
    <div class="qrent total"><span>รวมทั้งสิ้น</span><b id="qSum" role="status"></b></div>
    <label>ยืนราคา (วัน) <input name="days" type="number" min="1" max="60" step="1" value="15" style="max-width:8em"></label>`;
}
const quoteRead = () => $$('#qRows .qrow').map(r => ({ t: cleanText($('[name=qt]', r).value, 80) || '', n: asciiText($('[name=qn]', r).value).replace(/[,\s]/g, '').replace(/^[−–]/, '-') })).filter(l => l.t || l.n);
function quoteSum() { if ($('#qSum')) $('#qSum').textContent = baht(unitCase.d.rent + quoteRead().reduce((s, l) => s + (/^-?\d{1,8}$/.test(l.n) ? +l.n : 0), 0)); }

// ---------- บันทึก ----------
async function unitSave(e) {
  e.preventDefault(); if (unitBusy || !unitCase) return;
  const { ref, step, d } = unitCase, r = unitRes(), why = cleanText(UF('note')?.value || '', 300) || '', o = d.row, data = { t: nowText(), seen: { at: o.step_at, price: o.price, date: o.date, back: o.back } }, stop = (t, i) => { unitErr(t); i?.setAttribute('aria-invalid', 'true'); i?.focus(); };
  $$('[aria-invalid]', $('#unitForm')).forEach(x => x.removeAttribute('aria-invalid'));
  if (!r) return stop('กรุณาเลือกผลการพิจารณา', $('#unitForm [name=res]'));
  if (r[3] && why.length < 3) return stop(`กรุณาระบุ${step === 'fix' ? 'สิ่งที่ดำเนินการ' : 'เหตุผล'}อย่างน้อย 3 ตัวอักษร`, UF('note'));
  if (step === 'quote' && r[0] === 'send') {
    const L = quoteRead(), bad = $$('#qRows .qrow').find(x => { const t = $('[name=qt]', x), n = $('[name=qn]', x); return (t.value.trim() || n.value.trim()) && !L.some(l => l.t.length > 1 && l.t === cleanText(t.value, 80) && /^-?\d{1,8}$/.test(l.n) && +l.n !== 0); }), days = +UF('days').value;
    if (bad) return stop('กรุณากรอกชื่อรายการและจำนวนเงินเป็นตัวเลขเต็มบาทให้ครบทุกแถว', $('input', bad));
    if (L.length > 8) return stop('เพิ่มรายการได้ไม่เกิน 8 รายการ');
    if (d.rent + L.reduce((s, l) => s + +l.n, 0) < 1) return stop('ยอดรวมต้องมากกว่า 0 บาท');
    if (!Number.isInteger(days) || days < 1 || days > 60) return stop('จำนวนวันยืนราคาต้องอยู่ระหว่าง 1–60 วัน', UF('days'));
    Object.assign(data, { lines: L.map(l => ({ t: l.t, n: +l.n })), days });
  }
  if (step === 'run' && r[0] === 'ok') { data.train = cleanText(UF('train').value, 60) || ''; data.notice = cleanText(UF('notice').value, 60) || ''; if (!data.notice) return stop('กรุณากรอกเลขที่ประกาศเดินรถ', UF('notice')); }
  unitBusy = true; const b = $('#unitSave'), t = b.textContent; b.disabled = true; b.textContent = 'กำลังบันทึก…'; $('#unitRes').innerHTML = '';
  try {
    const x = await withTimeout(sbUnit('unit_act', { p_ref: ref, p_step: step, p_result: r[0], p_note: why, p_data: data }), 20000);
    unitBusy = false; $('#unitDlg').close(); await unitAfter(x, `${ref}: ${r[1]} · ${x.step === 'done' ? 'ครบทุกขั้นแล้ว' : `ส่งไปที่${unitName(unitOf(x))}แล้ว`}`, ref);
  } catch (err) { unitBusy = false; b.textContent = t; b.disabled = false; unitErr('บันทึกไม่สำเร็จ: ' + err.message); }
}
async function unitAfter(row, text, undo) {
  mergeQueue([row], SB_MARK); toast(text, '', 'unit', undo ? { label: 'เรียกคืน', ms: 9000, run: () => unitUndo(undo, row.stepAt) } : undefined);
  loadChanges().then(() => { if (curTab === 'verify' || curTab === 'overview') render(); }); render(); if (curTab === 'verify') verify(row.ref); icons(); if (curTab === 'unit') $('#unitH').focus({ preventScroll: true });
}
async function unitUndo(ref, at) {   // at = เวลาที่เรื่องเข้าขั้นปัจจุบันตามที่เห็นบนจอ กันเรียกคืนผลของผู้อื่นที่เพิ่งบันทึก
  if (unitBusy) return;
  if (!await ask({ title: `เรียกคืนผลล่าสุดของ ${ref} หรือไม่?`, ok: 'เรียกคืน', danger: false, body: '<p>เรื่องจะกลับมาที่ขั้นก่อนหน้า ทำได้ก่อนฝ่ายถัดไปบันทึกผล หากระบบส่งอีเมลแจ้งผู้เช่าไปแล้ว กรุณาแจ้งผู้เช่าด้วย</p><label>เหตุผล <input id="unitWhy" maxlength="160" autocomplete="off"></label>' })) return;
  const why = cleanText($('#unitWhy').value, 160) || ''; if (why.length < 3) return toast('ยังไม่ได้เรียกคืน กรุณาระบุเหตุผลอย่างน้อย 3 ตัวอักษร', true);
  unitBusy = true;
  try { const x = await withTimeout(sbUnit('unit_undo', { p_ref: ref, p_reason: why, p_t: nowText(), p_at: at || null }), 20000); unitBusy = false; if ($('#unitDlg').open) $('#unitDlg').close(); await unitAfter(x, `${ref}: เรียกคืนแล้ว เรื่องกลับมาที่${unitName(unitOf(x))}`); }
  catch (e) { unitBusy = false; toast('เรียกคืนไม่สำเร็จ: ' + e.message, true); }
}
async function unitStart(ref, b) {
  if (unitBusy) return; unitBusy = true; if (b) b.disabled = true;
  try { const x = await withTimeout(sbUnit('unit_start', { p_ref: ref }), 20000); unitBusy = false; await unitAfter(x, `${ref}: ส่งไปที่${unitName(unitOf(x))}แล้ว`); } catch (e) { toast('ส่งเรื่องไม่สำเร็จ: ' + e.message, true); if (b) b.disabled = false; }
  unitBusy = false;
}

// ---------- ใบเดินเรื่อง (พิมพ์แนบแฟ้ม) ----------
function routeDoc(q, d) {
  const good = d.tasks.filter(t => !t.void_at);
  return `<article class="quote routedoc">${paperHead(q, 'ใบเดินเรื่องขอเช่ารถโดยสาร', 'ตัวอย่างเพื่อการศึกษา · ขั้นตอนที่โครงงานเสนอ ยังไม่ใช่ระเบียบของการรถไฟฯ')}
    <dl class="meta"><dt>เลขอ้างอิง</dt><dd><b class="ref">${esc(q.ref)}</b></dd><dt>รถและเส้นทาง</dt><dd>${esc(CARS[q.car].name)} · ${esc(routeName(q))}</dd><dt>วันเดินทาง</dt><dd>${rangeText(q.date, lastDay(q))}</dd></dl>
    <table class="routes" aria-label="ผลของแต่ละฝ่าย"><thead><tr><th scope="col">ขั้น</th><th scope="col">ฝ่าย</th><th scope="col">ผล</th><th scope="col">ผู้บันทึก</th></tr></thead><tbody>${UNIT_ORDER.map(s => { const t = [...good].reverse().find(x => x.step === s); return `<tr><td>${UNIT_STEP[s][1]}</td><td>${esc(unitName(UNIT_STEP[s][0]))}</td><td>${t ? `${esc(resName(t))}${t.note ? `<br>${esc(t.note)}` : ''}` : ''}</td><td>${t ? `${esc(t.by_name)}<br>${histTime(t.done_at)}` : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="small muted">พิมพ์เมื่อ ${histTime(new Date())}</p></article>`;
}

// ---------- ปุ่ม ----------
document.addEventListener('click', e => {
  const u = e.target.closest('[data-unit]'), s = e.target.closest('[data-ustart]'), k = e.target.closest('[data-unitsel]'), dn = e.target.closest('[data-unitdone]'), a = e.target.closest('[data-uact]');
  if (u) return openUnit(u.dataset.unit);
  if (s) return unitStart(s.dataset.ustart, s);
  if (k) { unitSel = k.dataset.unitsel; unitView(); icons($('#t-unit')); $(`[data-unitsel="${unitSel}"]`)?.focus(); return; }
  if (dn) { unitDone = dn.dataset.unitdone === '1'; unitView(); return; }
  if (!a || !unitCase) return;
  const { ref, d } = unitCase, q = findRef(ref), act = a.dataset.uact, print = (html, name) => { const x = document.createElement('div'); x.innerHTML = html; const qr = $('.qr', x); if (qr) drawQR(qr, trackLink(ref)); printEl(x.firstElementChild, name, ref); };
  if (act === 'quote') { const x = unitQuote(q, d); return x && print(quoteDoc(q, x, d.who), 'ใบเสนอราคา (ตัวอย่าง)'); }
  if (act === 'route') return print(routeDoc(q, d), 'ใบเดินเรื่อง');
  if (act === 'confirm') return print(confirmHTML(q, d.doc || {}), 'ใบยืนยันการเดินทาง (ตัวอย่าง)');
  if (act === 'open') { $('#unitDlg').close(); return openRef(ref); }
  if (act === 'undo') return unitUndo(ref, d.row.step_at);
  if (act === 'pay') return openPay(ref);
  if (act === 'qadd') { if ($$('#qRows .qrow').length >= 8) return unitErr('เพิ่มรายการได้ไม่เกิน 8 รายการ'); $('#qRows').insertAdjacentHTML('beforeend', quoteRow()); icons($('#qRows')); $$('#qRows [name=qt]').pop().focus(); return; }
  if (act === 'qdel') { a.closest('.qrow').remove(); quoteSum(); $('[data-uact="qadd"]').focus(); }
});
$('#unitDlg').addEventListener('submit', unitSave);
$('#unitDlg').addEventListener('input', quoteSum);
$('#unitDlg').addEventListener('change', unitPickText);
$('#unitDlg').addEventListener('cancel', e => { if (unitBusy) e.preventDefault(); });
$('#unitClose').onclick = () => { if (!unitBusy) $('#unitDlg').close(); };
$('#unitDlg').addEventListener('close', () => { unitTok++; });
$('#payDlg').addEventListener('close', () => { if ($('#unitDlg').open && unitCase) openUnit(unitCase.ref); });   // รับเงินแล้ว: ยอดค้างในกล่องเปลี่ยนตาม

// ---------- ชื่อฝ่าย (แบบฟอร์มข้อความหน้าเว็บไซต์) และฝ่ายของบัญชี (กล่องเจ้าหน้าที่) ----------
const unitRows = () => { $('#unitNames').innerHTML = Object.keys(UNIT_NAME).map(k => `<label>${UNIT_NAME[k]} <input name="unit_${k}" maxlength="40" value="${esc(UNITS[k] || '')}" placeholder="${UNIT_NAME[k]}"></label>`).join(''); };
const unitVal = () => Object.fromEntries(Object.keys(UNIT_NAME).map(k => [k, cleanText(SF('unit_' + k).value, 40) || '']).filter(([k, v]) => v && v !== UNIT_NAME[k]));
const unitChecks = (u = []) => { $('#sfUnits').innerHTML = `<legend>ฝ่าย <span class="hint">เลือกได้มากกว่า 1 ฝ่าย หากไม่เลือก ระบบถือเป็น${esc(unitName('desk'))}</span></legend>${Object.keys(UNIT_NAME).map(k => `<label class="check"><input type="checkbox" value="${k}"${u.includes(k) ? ' checked' : ''}> <span>${esc(unitName(k))} <span class="hint">${UNIT_DO[k]}</span></span></label>`).join('')}`; };
const unitChecked = () => $$('#sfUnits input:checked').map(i => i.value).sort();
