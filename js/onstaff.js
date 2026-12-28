// งานออนไลน์ของหลังบ้าน (ทดลอง): รับหนังสือที่ยื่นออนไลน์ บันทึกการอนุมัติ ตอบเรื่องที่ผู้เช่าขอ สวิตช์เปิดปิด และการตั้งค่าอีเมล
//   เอกสารสำหรับพิมพ์อยู่ใน online.js · การรับเงินและเลื่อนวันอยู่ใน desk.js · เจ้าหน้าที่ตัดสินทุกเรื่อง ระบบไม่อนุมัติหรือยกเลิกเอง

// ---------- เรื่องที่รอเจ้าหน้าที่ ----------
// [ระดับ, ข้อความ] · '' = งานตามขั้นตอนปกติ ไม่นับเป็นการแจ้งเตือน
function netTodo(q) {
  if (q.st < 0 || q.st > 3) return null;
  if (q.ask) return ['warn', q.ask === 'move' ? 'ผู้เช่าขอเลื่อนวันเดินทาง' : q.st === 0 ? 'ผู้เช่าขอถอนคำขอ' : 'ผู้เช่าขอยกเลิก'];
  if (ONLINE.units && q.st >= 2) return q.step === 'fix' ? ['warn', 'ฝ่ายอื่นส่งเรื่องกลับมา รอดำเนินการ'] : q.step ? null : ['warn', 'ยังไม่ได้ส่งเรื่องให้ฝ่ายถัดไป'];
  if (q.st === 1 && q.doc && (q.dep || !ONLINE.pay)) return ['warn', ONLINE.pay ? 'ส่งหนังสือและมัดจำครบ รอตรวจรับ' : 'ยื่นหนังสือแล้ว รอตรวจรับ'];
  if (q.st === 2 && q.bal) return ['warn', 'ชำระส่วนที่เหลือแล้ว รอตรวจสอบ'];
  if (q.st === 2 && !q.appr && ONLINE.on) return ['', 'รอบันทึกการอนุมัติ'];
  return null;
}
// ข้อความบนการ์ดคำขอ
function netFact(q) {
  const t = netTodo(q); if (t) return t;
  if (unitLive(q)) return ['', q.step === 'done' ? 'ทุกฝ่ายดำเนินการครบแล้ว' : `เรื่องอยู่ที่${esc(unitName(unitOf(q)))} (${UNIT_STEP[q.step][1]}) ${waitText(q)}`];
  if (q.st === 0 && q.dep) return ['', `ชำระมัดจำ (ทดลอง) เมื่อ ${histTime(q.dep)}`];
  if (q.st === 1 && (q.dep || q.doc)) return ['', q.dep ? 'ชำระมัดจำ (ทดลอง) แล้ว รอหนังสือ' : 'ยื่นหนังสือแล้ว รอมัดจำ'];
  return q.st === 2 && q.appr ? ['', 'อนุมัติแล้ว รอชำระส่วนที่เหลือ'] : null;
}
// ข้อมูลประกอบในกล่องยืนยันการเปลี่ยนสถานะ
function netExtra(q, st) {
  if (!ONLINE.on && !ONLINE.pay && !ONLINE.units) return '';
  if (st === -1 && q.dep) return note('', 'baht', 'ผู้เช่าชำระมัดจำ (ทดลอง) ไว้ ระบบจะบันทึกคืนเงินทดลองเต็มจำนวนโดยอัตโนมัติ');
  if (st === 2 && ONLINE.on) return q.doc ? note('ok', 'file', `ผู้เช่ายื่นหนังสือออนไลน์เมื่อ ${histTime(q.doc)}`) : note('', 'file', 'ผู้เช่ายังไม่ได้ยื่นหนังสือออนไลน์ หากได้รับหนังสือทางอื่นแล้ว ดำเนินการต่อได้');
  if (st === 2 && ONLINE.units) return note('', 'send', `เมื่อบันทึกแล้ว ระบบจะส่งเรื่องไปที่${esc(unitName('head'))}โดยอัตโนมัติ`);
  return st === 3 && ONLINE.on && !q.appr ? note('', 'alert', 'ยังไม่ได้บันทึกการอนุมัติของคำขอนี้') : '';
}

// ---------- หน้ารายละเอียดคำขอ ----------
let netSeen = { ref: '', doc: null, asks: [] };
const netOK = q => SB_ON && q.pub && canWrite() && hasOnline();
const netShow = q => netOK(q) && (ONLINE.on || ONLINE.pay || ONLINE.units || q.dep || q.doc || q.appr || q.ask || q.email);
const netHold = q => netShow(q) ? `<div class="card vact" id="netBox" data-ref="${q.ref}" style="margin-top:20px"><h3>ขั้นตอนออนไลน์</h3><p class="muted" role="status">กำลังโหลดข้อมูล…</p></div>` : '';
async function netFill(ref) {
  const box = () => { const b = $('#netBox'); return b?.dataset.ref === ref ? b : null; }; if (!box()) return;
  let d; try { d = await withTimeout(sbPapers(ref), 12000); } catch (e) { if (box()) { $('p', box()).textContent = 'โหลดข้อมูลไม่สำเร็จ: ' + e.message; } return; }
  const q = findRef(ref), el = box(); if (!q || !el) return;
  netSeen = { ref, ...d };
  const D = d.doc, a = d.asks.find(x => !x.done_at), old = d.asks.filter(x => x.done_at), btn = (k, icon, t, cls = 'line') => `<button type="button" class="btn small ${cls}" data-net="${k}">${ic(icon, 16)} ${t}</button>`;
  const line = (ok, t, sub = '') => `<li class="${ok ? 'done' : 'wait'}"><b>${t}</b>${ok ? '<span class="sr"> (เสร็จแล้ว)</span>' : ''}${sub ? `<div class="small">${sub}</div>` : ''}</li>`;
  el.innerHTML = `<h3>ขั้นตอนออนไลน์</h3>
    ${a ? `<div class="note bad">${ic('alert')}<div><b>${a.kind === 'move' ? `ขอเลื่อนวันเดินทางเป็น ${thDate(a.date)}${a.back ? ` – ${thDate(a.back)}` : ''}` : q.st === 0 ? 'ขอถอนคำขอ' : 'ขอยกเลิกการเช่า'}</b><br>เหตุผล: ${esc(a.why)}<br><span class="small">ส่งเมื่อ ${histTime(a.at)}</span>
      <div class="actions" style="margin:8px 0 0">${a.kind === 'move' ? (canMove(q) ? btn('move', 'calendar', 'เลื่อนวันเดินทาง', 'grad') : '') : btn('cancel', 'x', q.st === 0 ? 'ปิดคำขอตามที่ขอ' : 'ยกเลิกคิวตามที่ขอ', 'danger')}${btn('deny', 'send', 'ไม่อนุญาต')}</div></div></div>` : ''}
    <ol class="onsteps small">${line(!!q.dep || q.st >= 2, 'เงินมัดจำ', q.dep ? `ชำระ (ทดลอง) เมื่อ ${histTime(q.dep)}` : q.st >= 2 ? 'บันทึกโดยเจ้าหน้าที่' : 'ยังไม่ได้ชำระ')}
      ${line(!!D?.signed_at, 'หนังสือขอเช่า', D?.signed_at ? `ยื่นเมื่อ ${histTime(D.signed_at)}<br>ผู้ลงนาม ${esc(D.signer)}${D.title ? ' · ' + esc(D.title) : ''}<br>วัตถุประสงค์ ${esc(D.purpose)}${D.train ? `<br>เวลาหรือขบวนที่ต้องการ ${esc(D.train)}` : ''}${D.extras ? `<br>อุปกรณ์ ${esc(D.extras)}` : ''}${D.wheel ? `<br>ผู้ใช้เก้าอี้รถเข็นหรือต้องการความช่วยเหลือ ${D.wheel} คน` : ''}` : 'ยังไม่ได้ยื่นออนไลน์')}
      ${line(!!q.appr, 'การอนุมัติ', q.appr ? `บันทึกเมื่อ ${histTime(q.appr)} โดย ${esc(D?.appr_by || '-')}${D?.train_no ? `<br>ขบวนรถ ${esc(D.train_no)}` : ''}${D?.notice_no ? `<br>ประกาศเดินรถเลขที่ ${esc(D.notice_no)}` : ''}` : unitLive(q) ? `เรื่องอยู่ที่${esc(unitName(unitOf(q)))} (${UNIT_STEP[q.step]?.[1] || 'ครบทุกขั้น'})` : q.st === 2 ? 'รอบันทึกผล' : 'บันทึกได้หลังรับหนังสือและมัดจำ')}
      ${line(!!q.bal || q.st >= 3, 'ค่าเช่าส่วนที่เหลือ', q.bal ? `ชำระ (ทดลอง) เมื่อ ${histTime(q.bal)}` : q.st >= 3 ? 'บันทึกโดยเจ้าหน้าที่' : 'ยังไม่ได้ชำระ')}
      ${q.fee ? line(true, 'ค่าธรรมเนียมเลื่อนวัน', `ชำระ (ทดลอง) เมื่อ ${histTime(q.fee)}`) : ''}</ol>
    ${q.email ? `<p class="small">อีเมลผู้เช่า: ${esc(q.email)}</p>` : ''}
    <div class="actions" style="margin:0">${ONLINE.units && (q.st === 2 || q.st === 3) ? unitBtn(q) : q.st === 2 || q.st === 3 ? btn('appr', 'check', q.appr ? 'แก้ไขเลขขบวน' : 'บันทึกการอนุมัติ', q.appr || a ? 'line' : 'grad') : ''}${q.appr && q.st === 2 && !q.bal && !ONLINE.units ? btn('unappr', 'refresh', 'ยกเลิกการอนุมัติ') : ''}${D?.signed_at ? btn('letter', 'print', 'พิมพ์หนังสือ') : ''}${q.st >= 3 && !unitOpen(q) ? btn('confirm', 'print', 'พิมพ์ใบยืนยัน') : ''}</div>
    ${old.length ? `<details style="margin-top:12px"><summary>เรื่องที่ผู้เช่าเคยขอ ${old.length} รายการ</summary><ul class="small">${old.map(x => `<li>${x.kind === 'move' ? `ขอเลื่อนเป็น ${thDate(x.date)}` : 'ขอยกเลิก'} · ${x.ok === null ? 'ผู้เช่าถอนเรื่อง' : x.ok ? 'ดำเนินการแล้ว' : `ไม่อนุญาต: ${esc(x.reply)}`} · ${histTime(x.done_at)}</li>`).join('')}</ul></details>` : ''}`;
}
// คำขอที่รับหนังสือแล้ว: ปุ่มไปที่งานของฝ่าย
const unitBtn = q => q.step ? `<button type="button" class="btn small grad" data-unit="${q.ref}" aria-label="ความคืบหน้าของฝ่าย ${q.ref}">${ic('swap', 16)} ความคืบหน้าของฝ่าย</button>` : `<button type="button" class="btn small grad" data-ustart="${q.ref}" aria-label="ส่งเรื่องให้ฝ่ายถัดไป ${q.ref}">${ic('send', 16)} ส่งเรื่องให้ฝ่ายถัดไป</button>`;
const netDone = async (rows, text) => { mergeQueue(rows, SB_MARK); toast(text); await loadChanges(); render(); if (curTab === 'verify') verify(rows[0].ref); icons(); };
let netBusy = false;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-net]'); if (!b) return;
  const ref = netSeen.ref, q = findRef(ref), k = b.dataset.net, D = netSeen.doc, a = netSeen.asks.find(x => !x.done_at); if (!q) return;
  const print = (html, name) => { const x = document.createElement('div'); x.innerHTML = html; const qr = $('.qr', x); if (qr) drawQR(qr, trackLink(ref)); printEl(x.firstElementChild, name, ref); };
  if (k === 'letter') return print(letterHTML(q, D), 'หนังสือขอเช่า');
  if (k === 'confirm') return print(confirmHTML(q, D || {}), 'ใบยืนยันการเดินทาง (ตัวอย่าง)');
  if (k === 'cancel') return act(ref, q.st === 0 ? 'reject' : 'cancel');
  if (k === 'move') { openMove(ref); if (a) { MF('date').value = a.date; if (a.back) MF('back').value = a.back; MF('why').value = cleanText(`ผู้เช่าขอทางออนไลน์: ${a.why}`, 150); movePrev(); } return; }
  if (k === 'appr') return apprOpen(q, D);
  if (netBusy) return;
  if (k === 'deny') {
    if (!await ask({ title: 'ไม่อนุญาตตามที่ผู้เช่าขอหรือไม่?', ok: 'แจ้งผู้เช่า', danger: false, body: '<label>เหตุผล <span class="hint">ผู้เช่าเห็นข้อความนี้</span> <input id="netWhy" maxlength="200" autocomplete="off"></label>' })) return;
    const why = cleanText($('#netWhy').value, 200) || ''; if (why.length < 3) return toast('ยังไม่ได้บันทึก กรุณาระบุเหตุผลอย่างน้อย 3 ตัวอักษร', true);
    netBusy = true; try { await netDone([await sbDecline(ref, why)], 'แจ้งผู้เช่าแล้ว'); } catch (x) { toast('บันทึกไม่สำเร็จ: ' + x.message, true); } netBusy = false;
  }
  if (k === 'unappr') {
    if (!await ask({ title: `ยกเลิกการบันทึกอนุมัติของ ${ref} หรือไม่?`, ok: 'ยกเลิกการอนุมัติ', body: '<p>ผู้เช่าจะยังชำระส่วนที่เหลือไม่ได้จนกว่าจะบันทึกการอนุมัติอีกครั้ง</p>' })) return;
    netBusy = true; try { await netDone([await sbApprove(ref, D?.train_no || '', D?.notice_no || '', false)], 'ยกเลิกการอนุมัติแล้ว'); } catch (x) { toast('บันทึกไม่สำเร็จ: ' + x.message, true); } netBusy = false;
  }
});

// ---------- บันทึกการอนุมัติ ----------
let apprRef = '';
const AF = k => $('#apprForm').elements.namedItem(k);
function apprOpen(q, D) {
  apprRef = q.ref; $('#apprInfo').innerHTML = `<b>${esc(q.ref)}</b> · ${esc(CARS[q.car].name)}<br>${esc(routeName(q))} · ${rangeText(q.date, lastDay(q))}`;
  AF('train').value = D?.train_no || ''; AF('notice').value = D?.notice_no || ''; $('#apprRes').innerHTML = q.st === 2 && !D?.signed_at && ONLINE.on ? note('', 'file', 'ผู้เช่ายังไม่ได้ยื่นหนังสือออนไลน์ กรุณาตรวจสอบหนังสือฉบับที่ได้รับก่อน') : '';
  $('#apprDlg').showModal(); AF('train').focus();
}
$('#apprForm').addEventListener('submit', async e => {
  e.preventDefault(); if (netBusy) return; netBusy = true; const b = $('#apprSave'); b.disabled = true;
  try { const r = await sbApprove(apprRef, cleanText(AF('train').value, 60) || '', cleanText(AF('notice').value, 60) || ''); $('#apprDlg').close(); await netDone([r], 'บันทึกการอนุมัติแล้ว'); }
  catch (x) { $('#apprRes').innerHTML = note('bad', 'alert', 'บันทึกไม่สำเร็จ: ' + esc(x.message)); }
  netBusy = false; b.disabled = false;
});
$('#apprClose').onclick = () => $('#apprDlg').close();

// ---------- สวิตช์เปิดปิด (อยู่ในแบบฟอร์มข้อความหน้าเว็บไซต์ เผยแพร่พร้อมกัน) ----------
const NET_SW = { on: 'netOn', pay: 'netPay', mail: 'netMail', units: 'netUnits' };
const NET_NAME = { on: 'ยื่นหนังสือและติดตามออนไลน์', pay: 'ชำระเงินทดลอง', mail: 'ส่งอีเมล', units: 'แยกงานตามฝ่าย' };
const netVal = () => Object.fromEntries(Object.entries(NET_SW).map(([k, n]) => [k, SF(n).checked]));
const netText = o => Object.keys(NET_NAME).map(k => `${NET_NAME[k]} ${o[k] ? 'เปิด' : 'ปิด'}`).join(' · ');
function netSwitch() {   // ฐานข้อมูลรุ่นเก่ายังไม่มีฟังก์ชัน: เปิดไม่ได้
  const ready = SB_ON && hasOnline(); Object.values(NET_SW).forEach(n => { SF(n).disabled = !ready; }); SF('netUnits').disabled = !ready || !hasUnits() || !isAdmin();
  $('#netOld').hidden = ready && hasUnits(); $('#mailOpen').hidden = !ready || !isAdmin();
}

// ---------- การตั้งค่าอีเมล (เฉพาะผู้ดูแลระบบ) ----------
const MAIL_KIND = { new: 'ใบประเมินเบื้องต้น', queue: 'ยืนยันคิว', got: 'รับหนังสือและมัดจำ', appr: 'อนุมัติ', paid: 'ชำระครบ', done: 'เดินทางเสร็จสิ้น', reject: 'ปฏิเสธ', cancel: 'ยกเลิก', issue: 'ใบยืนยันพร้อมแล้ว', move: 'เลื่อนวัน', deny: 'ตอบเรื่องที่ขอ', test: 'ทดสอบ' };
const MSF = k => $('#mailForm').elements.namedItem(k);
const mailSay = (cls, icon, t) => { $('#mailRes').innerHTML = note(cls, icon, t); };
const mailWhy = l => l.ok ? 'ส่งแล้ว' : l.state === 'cap' ? 'ไม่ได้ส่ง เพราะครบจำนวนต่อวัน' : l.state === 'error' ? 'ส่งไม่สำเร็จ' : l.late ? 'สคริปต์ไม่ตอบภายในเวลา' : l.code == null ? 'รอผล' : `สคริปต์ตอบว่าไม่สำเร็จ (${l.code})`;
async function mailLoad() {
  const s = await withTimeout(sbMail('mail_state'), 12000);
  MSF('url').value = s.url || ''; MSF('site').value = s.site || new URL('.', location.href).href;
  $('#mailState').innerHTML = `${s.net ? '' : note('bad', 'alert', 'ฐานข้อมูลยังไม่ได้เปิดส่วนเสริม pg_net จึงส่งอีเมลไม่ได้ กรุณาทำตามวิธีติดตั้ง')}<p class="small">รหัสของสคริปต์: ${s.set ? 'สร้างแล้ว' : 'ยังไม่ได้สร้าง'} · ส่งใน 24 ชั่วโมงที่ผ่านมา ${s.day} ฉบับ · การส่งอัตโนมัติ: ${ONLINE.mail ? 'เปิดอยู่' : 'ปิดอยู่'}</p>`;
  $('#mailLogs').innerHTML = s.logs?.length ? `<h3>ผลการส่งล่าสุด</h3><ul class="small">${s.logs.map(l => `<li>${histTime(l.at)} · ${MAIL_KIND[l.kind] || esc(l.kind)}${l.ref ? ' · ' + esc(l.ref) : ''} · ${mailWhy(l)}${l.note ? ` (${esc(l.note)})` : ''}</li>`).join('')}</ul>` : '';
  icons($('#mailDlg')); return s;
}
$('#mailOpen').onclick = async () => {
  $('#mailRes').innerHTML = $('#mailKey').innerHTML = $('#mailState').innerHTML = $('#mailLogs').innerHTML = ''; $('#mailDlg').showModal();
  try { await mailLoad(); } catch (x) { mailSay('bad', 'alert', 'โหลดการตั้งค่าไม่สำเร็จ: ' + esc(x.message)); }
};
async function mailSave(fresh) {
  try {
    const r = await sbMail('mail_set', { p_url: MSF('url').value.trim(), p_site: MSF('site').value.trim(), p_new_key: fresh });
    $('#mailKey').innerHTML = r?.key ? note('info', 'shield', `<b>รหัสของสคริปต์ (แสดงครั้งเดียว)</b><br><code style="overflow-wrap:anywhere">${esc(r.key)}</code><br><button type="button" class="btn small line" data-copy="${esc(r.key)}" style="margin:8px 0">${ic('copy', 16)} คัดลอก</button><br><span class="small">นำไปวางในค่าของสคริปต์ชื่อ KEY ตามวิธีติดตั้ง และอย่าส่งต่อให้ผู้อื่น</span>`) : '';
    await mailLoad(); mailSay('ok', 'ok', 'บันทึกแล้ว');
  } catch (x) { mailSay('bad', 'alert', 'บันทึกไม่สำเร็จ: ' + esc(x.message)); }
  icons($('#mailDlg'));
}
$('#mailForm').addEventListener('submit', e => { e.preventDefault(); mailSave(false); });
$('#mailNew').onclick = async () => { if (await ask({ title: 'สร้างรหัสใหม่หรือไม่?', ok: 'สร้างรหัสใหม่', body: '<p>รหัสเดิมจะใช้ไม่ได้ทันที ต้องนำรหัสใหม่ไปวางในสคริปต์อีกครั้ง มิฉะนั้นจะส่งอีเมลไม่ได้</p>' })) mailSave(true); };
$('#mailTest').onclick = async () => {
  const to = MSF('to').value.trim(), b = $('#mailTest'); if (!okEmail(to)) { MSF('to').focus(); return mailSay('bad', 'alert', 'กรุณากรอกอีเมลที่จะรับข้อความทดสอบให้ถูกต้อง'); }
  b.disabled = true;
  try {
    const r = await sbMail('mail_test', { p_to: to });
    if (r !== 'OK') return mailSay('bad', 'alert', r === 'NOT_SET' ? 'ยังไม่ได้กรอกที่อยู่สคริปต์หรือยังไม่ได้สร้างรหัส' : r === 'CAP' ? 'ส่งครบจำนวนต่อวันแล้ว กรุณาลองใหม่วันถัดไป' : 'ส่งไม่สำเร็จ กรุณาตรวจสอบว่าเปิดส่วนเสริม pg_net แล้ว');
    mailSay('', 'refresh', 'ส่งคำสั่งแล้ว กำลังรอผลจากสคริปต์…');
    for (let i = 0; i < 6; i++) { await new Promise(x => setTimeout(x, 2500)); if (!$('#mailDlg').open) return; const l = (await mailLoad()).logs?.find(x => x.kind === 'test'); if (l && (l.ok || l.late || l.code != null)) return l.ok ? mailSay('ok', 'ok', 'สคริปต์ส่งอีเมลแล้ว กรุณาตรวจสอบกล่องจดหมาย') : mailSay('bad', 'alert', `ส่งไม่สำเร็จ: ${mailWhy(l)}${l.said ? `<br><span class="small">${esc(String(l.said).slice(0, 200))}</span>` : ''}`); }
    mailSay('', 'clock', 'ยังไม่ได้รับผลจากสคริปต์ กรุณาเปิดหน้านี้อีกครั้งในภายหลัง');
  } catch (x) { mailSay('bad', 'alert', 'ส่งไม่สำเร็จ: ' + esc(x.message)); }
  finally { b.disabled = false; }
};
$('#mailClose').onclick = () => $('#mailDlg').close();
