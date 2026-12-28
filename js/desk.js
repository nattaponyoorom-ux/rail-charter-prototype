// =====================================================================
//  หลังบ้าน: งานประจำของคำขอ (โหลดก่อน staff.js ใช้ตัวช่วยร่วมกันตอนวาดหน้า)
//  ค้นรถว่างตามวัน · สมุดรับเงิน (booking_payments) · เลื่อนวันเดินทาง (move_booking) · คำขอที่ใช้รถซ้อนกัน · ประมาณเงินคืน
//  ประวัติของผู้เช่า · รายงานประจำเดือน A4 · ลบประเภทรถ
//  รายการเงินและชื่อเจ้าหน้าที่เห็นเฉพาะหลังบ้าน ห้ามเขียนลง log ของคำขอ (ผู้เช่าอ่าน log ได้)
// =====================================================================

// ---------- ค้นรถว่างตามวัน (หน้าภาพรวม) ----------
const freeSum = (from, to) => shownCars().reduce((s, [C, i]) => { const f = freeSpan(i, from, to); return { left: s.left + Math.max(0, f.left), cap: s.cap + C.cap }; }, { left: 0, cap: 0 });
function freeView() {
  const a = $('#frFrom'), b = $('#frTo'), now = iso(today()); if (!a) return;
  if (!a.value) a.value = b.value = selDay >= now ? selDay : now;
  if (b.value < a.value) b.value = a.value;
  const from = a.value, to = b.value, len = Math.round((toDate(to) - toDate(from)) / 864e5); b.min = from;
  if (len > MAX_TRIP_DAYS) { $('#frOut').innerHTML = note('', 'help', `เลือกช่วงได้ไม่เกิน ${MAX_TRIP_DAYS + 1} วัน`); return; }
  const S = freeSum(from, to);
  $('#frOut').innerHTML = `<p class="frsum"><b>ว่างรวม ${S.left} จาก ${S.cap}</b> <span class="small muted">${rangeText(from, to)}${len ? ' · นับเฉพาะที่ว่างทุกวันในช่วงนี้' : ''}</span></p>` + shownCars().map(([C, i]) => {
    const f = freeSpan(i, from, to), wait = load().filter(q => q.st === 0 && q.car === i && q.date <= to && lastDay(q) >= from).length;
    return `<div class="evrow frrow"><span style="flex:1;min-width:0">${esc(C.name)}${wait ? ` <span class="small muted">· รอยืนยัน ${wait} คำขอ</span>` : ''}</span><b class="${f.left > 0 ? '' : 'full'}">${f.left > 0 ? `ว่าง ${f.left} จาก ${C.cap} ${esc(C.unit)}` : `${f.closed ? 'ปิดรถ' : 'เต็ม'}${len ? ' ' + thShort(f.day) : ''}`}</b>${f.left > 0 && to >= now ? `<button type="button" class="btn small line" data-frcar="${i}" aria-label="รับคำขอ ${esc(C.name)}">รับคำขอ</button>` : ''}</div>`; }).join('');
}
// เปิดฟอร์มรับคำขอแทนผู้เช่า พร้อมรถและวันที่ค้นไว้
function freeTake(car) {
  const from = $('#frFrom').value, to = $('#frTo').value;
  $('#walkGo').click(); WK('car').value = car; WK('date').value = from;
  WK('trip').value = to > from ? '1' : '0'; if (to > from) WK('back').value = to;
  $('#walkForm').dispatchEvent(new Event('change', { bubbles: true }));
}

// ---------- สมุดรับเงิน ----------
let PAYS = null;   // null = ยังอ่านไม่ได้ (ฐานข้อมูลรุ่นเก่า หรือยังไม่เข้าสู่ระบบ) ใช้ค่าที่คำนวณจากสถานะแทน
const PAY_KIND = { deposit: 'รับมัดจำ', balance: 'รับส่วนที่เหลือ', refund: 'คืนเงินผู้เช่า', fee: 'รับค่าธรรมเนียมเลื่อนวัน' };
async function loadPays() { if (!SB_ON || !sbStaff || (sbSchema !== null && sbSchema < 20261225)) { PAYS = null; return; } try { PAYS = await withTimeout(sbPayments(), 12000); } catch { PAYS = null; } }
const paysOf = ref => (PAYS || []).filter(p => p.ref === ref);
const rentOf = ref => paysOf(ref).filter(p => !p.void_at && p.kind !== 'fee');   // ค่าธรรมเนียมเลื่อนวันไม่นับเป็นค่าเช่า
const payNet = ref => rentOf(ref).reduce((s, p) => s + (p.kind === 'refund' ? -p.amount : p.amount), 0);
const payOn = q => SB_ON && q.pub && canWrite() && !!PAYS;
// เงินที่สถานะบอกว่ารับแล้ว: ชำระครบ = ราคาตอนกดชำระครบ (เลื่อนวันหรือปรับราคาภายหลังไม่เปลี่ยนเงินที่จ่ายไปแล้ว) · มัดจำ = paidDeposit
function stPaid(q) {
  if (!(q.st >= 3)) return paidDeposit(q) ?? 0;
  const L = q.log || []; let at = -1; L.forEach((l, i) => { if (l.st === 3 && !l.adj && !l.move && !l.undo) at = i; });
  return at < 0 ? q.price : L.slice(at + 1).find(l => l.adj)?.adj[0] ?? q.price;
}
// เงินที่ได้รับแล้ว: สมุดรับเงินรวมกับที่สถานะบอก เพราะคำขอเดิมอาจรับมัดจำไว้ก่อนมีสมุด · มีรายการคืนเงินแล้ว = ใช้สมุดอย่างเดียว
function received(q) {
  const P = rentOf(q.ref), s = stPaid(q); if (!P.length) return s;
  const net = payNet(q.ref); if (P.some(p => p.kind === 'refund')) return net;
  const has = P.some(p => p.kind === 'deposit'); if (!(q.st >= 3)) return Math.max(s, net, Math.min(q.price, net + (has ? 0 : s)));
  // ชำระครบแล้ว: เงินก่อนราคาเปลี่ยนนับอย่างน้อยเท่าราคาตอนนั้น แล้วบวกส่วนต่างที่รับหลังราคาเปลี่ยน (วิธีเดียวกับ tenant_due ใน schema.sql)
  const L = q.log || [], i = L.reduce((k, l, n) => l.st === 3 && !l.adj && !l.move && !l.undo ? n : k, -1), at = new Date((i >= 0 && L.slice(i + 1).find(l => l.adj)?.at) || L[i]?.at || (q.undo?.st === 2 && q.undo.at) || q.at || 0);
  const late = p => p.kind === 'balance' && new Date(p.created_at) > at && p.paid_on >= iso(at), sum = f => P.filter(f).reduce((n, p) => n + p.amount, 0), old = sum(p => !late(p));
  return sum(late) + Math.max(s, old + (has || old >= s ? 0 : paidDeposit(q) ?? 0));
}
const payOwed = q => q.st === 3 && PAYS ? Math.max(0, q.price - received(q)) : 0;   // ส่วนต่างหลังชำระครบ (ราคาเพิ่มภายหลัง)
// กำหนดชำระครบ = วันทำการที่ payDays หลังบันทึกการอนุมัติ (ไม่ได้ใช้ขั้นตอนออนไลน์ = หลังรับหนังสือและมัดจำ) ไม่ช้ากว่าวันเดินทาง · ไม่รู้วัน = null
function payBy(q) {
  if (q.st !== 2 || !RULES.payDays) return null;
  if (q.appr) return apprDue(q);
  if (ONLINE.on || ONLINE.units) return null;
  const at = CHANGES.find(c => c.message.startsWith(`${q.ref}: ${statusName(2)}`))?.at || (q.undo?.st === 1 ? q.undo.at : '');
  if (!at) return null;
  const by = iso(addWorkdays(new Date(at), RULES.payDays)); return by > q.date ? q.date : by;
}
const payLate = q => { const by = payBy(q); return !!by && by < iso(today()) && received(q) < q.price; };
let payRef = '', payBusy = false, payIds = '';
const payKeys = ref => paysOf(ref).map(p => `${p.id}${p.void_at ? 'x' : ''}`).sort().join();
const PF = k => $('#payForm').elements.namedItem(k);
function payView() {
  const q = findRef(payRef); if (!q) return;
  const L = paysOf(payRef).slice().sort((a, b) => a.paid_on.localeCompare(b.paid_on) || a.id - b.id), net = payNet(payRef), left = q.price - net, more = q.st > 0 ? received(q) - net : 0, r = q.st === -2 && net > 0 ? refundOf(q, net) : null; payIds = payKeys(payRef);
  $('#payInfo').innerHTML = `<b>${esc(q.ref)}</b> · ${esc(q.name || 'ไม่มีชื่อผู้ติดต่อ')} · ${esc(CARS[q.car].name)}<br>ค่าเช่า <b>${baht(q.price)}</b> · รับสุทธิ <b>${baht(net)}</b> · ${q.st < 0 ? 'คำขอนี้ยกเลิกแล้ว' : left > 0 ? `ค้างชำระ <b>${baht(left)}</b>` : left < 0 ? `รับไว้เกิน <b>${baht(-left)}</b>` : 'ชำระครบแล้ว'}${more > 0 ? `<br><span class="small">ตามสถานะรับไว้แล้ว ${baht(more)} แต่ยังไม่มีในสมุดนี้ กรุณาบันทึกย้อนหลัง</span>` : ''}${r ? `<br><span class="small">เงินคืนโดยประมาณ ${baht(r.back)} · ${refundWhy(r)}</span>` : q.st < 0 && !L.length ? '<br><span class="small">หากเคยรับเงินไว้ กรุณาบันทึกการรับเงินก่อน จึงจะบันทึกการคืนเงินได้</span>' : ''}`;
  $('#payList').innerHTML = L.length ? L.map(p => `<div class="evrow${p.void_at ? ' payvoid' : ''}"><div style="flex:1;min-width:0"><b>${PAY_KIND[p.kind]} ${baht(p.amount)}</b>${p.trial ? ' <span class="badge muted">ทดลอง</span>' : ''} <span class="small muted">${thDate(p.paid_on)}</span><br><span class="small muted">${[p.doc_no && 'เลขที่ ' + esc(p.doc_no), p.note && esc(p.note), 'โดย ' + esc(p.by_name)].filter(Boolean).join(' · ')}</span>${p.void_at ? `<br><span class="badge muted">ยกเลิกรายการ: ${esc(p.void_note)}</span>` : ''}</div>
    ${p.void_at ? '' : `<button type="button" class="btn small line" data-payvoid="${p.id}" aria-label="ยกเลิกรายการ ${PAY_KIND[p.kind]} ${baht(p.amount)}">ยกเลิกรายการ</button>`}</div>`).join('') : '<p class="muted">ยังไม่มีรายการรับเงิน</p>';
}
// จำนวนเงินที่เสนอให้ตามประเภท (แก้ได้)
function payGuess() { const q = findRef(payRef), k = PF('kind').value, net = payNet(payRef), n = !q ? 0 : k === 'fee' ? (paysOf(payRef).some(p => p.kind === 'fee' && !p.void_at) ? 0 : RULES.changeFee) : k === 'deposit' ? termsOf(q).deposit - net : k === 'balance' ? (q.price - received(q) || q.price - net) : q.st < 0 ? refundOf(q, net).back : net - q.price; PF('amount').value = n > 0 ? n : ''; }
async function openPay(ref) {
  const was = PAYS; await loadPays();   // เครื่องอื่นอาจเพิ่งบันทึก: อ่านใหม่ทุกครั้งก่อนเปิด กันลงซ้ำ
  if (!PAYS) { PAYS = was; return toast('ไม่สามารถโหลดสมุดรับเงินได้ กรุณาลองอีกครั้ง', true); }
  const q = findRef(ref); if (!q) return; payRef = ref; const net = payNet(ref);
  PF('kind').value = q.st < 0 && net > 0 || net > q.price ? 'refund' : hasOnline() && (q.log || []).some(l => l.move) && net >= q.price && !paysOf(ref).some(p => p.kind === 'fee' && !p.void_at) ? 'fee' : net > 0 ? 'balance' : 'deposit'; PF('on').value = PF('on').max = iso(today()); PF('doc').value = PF('note').value = ''; $('#payRes').innerHTML = '';
  { const o = $('option[value="fee"]', PF('kind')); o.hidden = o.disabled = !hasOnline(); }
  payView(); payGuess(); if (!$('#payDlg').open) $('#payDlg').showModal(); PF('amount').focus();
}
const payDone = async () => { await Promise.all([loadPays(), loadChanges()]); render(); if (curTab === 'verify') verify(payRef); payView(); icons(); };
async function paySave(e) {
  e.preventDefault(); if (payBusy) return;
  const res = $('#payRes'), n = Number(PF('amount').value), on = PF('on').value, bad = t => { res.innerHTML = note('bad', 'alert', t); };
  if (!Number.isInteger(n) || n < 1 || n > 99999999) { PF('amount').focus(); return bad('จำนวนเงินต้องเป็นจำนวนเต็มบาท ตั้งแต่ 1 บาทขึ้นไป'); }
  if (!on || on > iso(today())) { PF('on').focus(); return bad('กรุณาระบุวันที่รับหรือคืนเงิน และต้องไม่เกินวันนี้'); }
  payBusy = true; const b = $('#paySave'); b.disabled = true;
  try {
    const kind = PF('kind').value, was = PAYS, seen = payIds; await loadPays();
    if (!PAYS) { PAYS = was; throw new Error('ไม่สามารถโหลดสมุดรับเงินล่าสุดได้ กรุณาลองอีกครั้ง'); }
    if (payKeys(payRef) !== seen) { payView(); throw new Error('มีการแก้ไขสมุดนี้จากเครื่องอื่น กรุณาตรวจสอบรายการด้านบนก่อนบันทึกอีกครั้ง'); }
    await sbPayAdd(payRef, kind, n, on, cleanText(PF('doc').value, 40) || '', cleanText(PF('note').value, 120) || '');
    await payDone(); PF('doc').value = PF('note').value = ''; const q = findRef(payRef);
    const next = q.st === 1 && kind === 'deposit' ? ` ขั้นต่อไปกด “${NEXT_ACT[1]}” ที่คำขอ` : q.st === 2 && received(q) >= q.price ? ` ${ONLINE.units ? 'ขั้นต่อไปบันทึกผลที่เมนู “งานของฝ่าย”' : `ขั้นต่อไปกด “${NEXT_ACT[2]}” ที่คำขอ`}` : '';
    res.innerHTML = note('ok', 'ok', `บันทึก${PAY_KIND[kind]} ${baht(n)} แล้ว${next}`); PF('kind').value = kind === 'deposit' ? 'balance' : kind; payGuess();
  } catch (err) { bad('บันทึกไม่สำเร็จ: ' + esc(err.message)); }
  payBusy = false; b.disabled = false; icons($('#payDlg'));
}
async function payVoid(id) {
  const p = (PAYS || []).find(x => x.id === id); if (!p) return;
  if (!await ask({ title: 'ยกเลิกรายการเงินนี้หรือไม่?', ok: 'ยกเลิกรายการ', body: `<p>${PAY_KIND[p.kind]} ${baht(p.amount)} · ${thDate(p.paid_on)}</p><label>เหตุผล <select id="payWhy"><option>ระบุจำนวนเงินผิด</option><option>บันทึกผิดคำขอ</option><option>บันทึกซ้ำ</option><option>ไม่พบเงินเข้าบัญชี</option></select></label><p class="small muted">รายการยังแสดงอยู่พร้อมเหตุผล แต่ไม่นับในยอดรับ</p>` })) return;
  try { await sbPayVoid(id, $('#payWhy').value); await payDone(); payGuess(); $('#payRes').innerHTML = ''; toast('ยกเลิกรายการแล้ว'); } catch (e) { toast('ยกเลิกไม่สำเร็จ: ' + e.message, true); }
}

// ---------- ข้อมูลประกอบก่อนยืนยันหรือยกเลิกคิว ----------
// เงินคืนโดยประมาณตามระเบียบข้อ 44 ก. · พ้นกำหนดยกเลิก = ไม่คืนค่าเช่า
// ยกเลิกไปแล้ว = เทียบกับวันที่ยกเลิก ไม่ใช่วันนี้ (การเงินมักคืนเงินทีหลัง) · ไม่รู้วันยกเลิก = day ว่าง
function refundOf(q, got = received(q)) {
  const at = q.st === -2 ? q.undo?.at || CHANGES.find(c => c.message.startsWith(`${q.ref}: ${statusName(-2)}`))?.at : new Date(), day = at ? iso(new Date(at)) : '';
  const T = termsOf(q), late = !!day && T.cancelBy < day, fee = late ? got : Math.min(got, T.fee); return { got, late, day, by: T.cancelBy, fee, back: Math.max(0, got - fee) };
}
const refundWhy = r => r.late ? `พ้นกำหนดยกเลิก (${thDate(r.by)}) ตามระเบียบไม่คืนค่าเช่า` : `หักค่าธรรมเนียม ${baht(r.fee)} ${r.day ? `(ยกเลิกภายใน ${thDate(r.by)})` : `<b>ไม่มีวันที่ยกเลิกในระบบ</b> กรุณาตรวจสอบว่ายกเลิกภายใน ${thDate(r.by)} หรือไม่`}`;
function actExtra(q, st) { return netExtra(q, st) + deskExtra(q, st); }
function deskExtra(q, st) {
  if (st === 1) {
    const R = load().filter(x => x.st === 0 && x.car === q.car && x.ref !== q.ref && x.date <= lastDay(q) && lastDay(x) >= q.date).sort((a, b) => sentFirst(a, b) ? -1 : 1);
    if (!R.length) return '';
    const f = freeSpan(q.car, q.date, lastDay(q), q.ref).left, s = queueSpot(q), tight = s ? s.total > 1 : R.length + 1 > f;
    return note(s?.by || f < 1 ? 'bad' : '', s?.by || f < 1 ? 'alert' : 'help', `<b>มีคำขออื่นรอยืนยันรถเดียวกันในช่วงนี้ ${R.length} รายการ</b>${tight && s ? ` · คำขอนี้เป็นลำดับที่ ${s.no} จาก ${s.total}` : ''} · ว่าง ${Math.max(0, f)} ${esc(CARS[q.car].unit)}<ul class="plain">${R.slice(0, 5).map(x => `<li>${x.ref} · ${esc(x.org || x.name || 'ไม่มีชื่อ')} · ${rangeText(x.date, lastDay(x))}${sentFirst(x, q) ? ` · <b>${ONLINE.pay && x.dep ? 'ชำระมัดจำก่อนคำขอนี้' : 'อยู่ลำดับก่อนคำขอนี้'}</b>` : ''}</li>`).join('')}</ul>`);
  }
  if (st === -2 && q.st >= 1) {
    const r = refundOf(q); if (!r.got) return note('', 'baht', 'ยังไม่มีเงินที่รับไว้ จึงไม่ต้องคืนเงิน');
    return note('', 'baht', `<b>เงินคืนโดยประมาณ ${baht(r.back)}</b><br>${paysOf(q.ref).some(p => !p.void_at) ? 'รับไว้ตามสมุดรับเงินและสถานะ' : 'รับไว้ตามสถานะคำขอ'} ${baht(r.got)} · ${refundWhy(r)}<br><span class="small">หากการรถไฟฯ เป็นฝ่ายยกเลิก ให้พิจารณาตามหนังสือสั่งการ</span>`);
  }
  if ((st === 2 || st === 3) && PAYS) {
    const need = st === 2 ? termsOf(q).deposit : q.price, net = payNet(q.ref);
    if (net < need) return note('', 'baht', `สมุดรับเงินบันทึกไว้ ${baht(net)} จาก ${baht(need)} หากรับเงินแล้ว กรุณาบันทึกที่ปุ่ม “รับเงิน” ของคำขอด้วย`);
  }
  return '';
}

// กล่องยืนยันเปิดแล้ว: อ่านสมุดรับเงินล่าสุดมาแทนตัวเลขเดิม
function actFresh(q, st) {
  if (!payOn(q) || ![-2, 2, 3].includes(st)) return;
  const was = PAYS, box = $('#actMore'); loadPays().then(() => { if (!PAYS) PAYS = was; else if (box?.isConnected) { box.innerHTML = actExtra(q, st); icons(box); } });
}

// ---------- เลื่อนวันเดินทาง (ได้ 1 ครั้ง ตามข้อ 44 ข.) ----------
let moveRef = '', moveBusy = false;
const MF = k => $('#moveForm').elements.namedItem(k);
const canMove = q => SB_ON && q.pub && canWrite() && q.st >= 1 && q.st <= 3 && !(q.log || []).some(l => l.move) && !(sbSchema !== null && sbSchema < 20261225);
function moveRead() {
  const q = findRef(moveRef), date = MF('date').value, back = q.trip && q.back ? MF('back').value : '', now = iso(today());
  if (!date) return { q, err: 'กรุณาเลือกวันเดินทางใหม่' };
  if (date <= now) return { q, err: 'วันเดินทางใหม่ต้องเป็นวันหลังจากวันนี้' };
  if (q.trip && q.back && (!back || back <= date)) return { q, err: 'วันเดินทางกลับต้องเป็นวันหลังจากวันเดินทางไป' };
  if (back && Math.round((toDate(back) - toDate(date)) / 864e5) > MAX_TRIP_DAYS) return { q, err: `วันเดินทางกลับห่างจากวันเดินทางไปได้ไม่เกิน ${MAX_TRIP_DAYS} วัน` };
  if (date === q.date && (back || '') === (q.back || '')) return { q, err: 'ยังไม่ได้เปลี่ยนวันเดินทาง' };
  const f = freeSpan(q.car, date, back || date, q.ref), tbl = priceOf({ ...q, date, back: back || undefined }), adj = priceAdj(q), price = adj && !adj.quote || tbl == null ? q.price : tbl;   // ราคาตามใบเสนอราคาใช้เฉพาะวันเดิม ต้องทำฉบับใหม่ · ราคาที่เจ้าหน้าที่ปรับไว้: คงเดิม
  return { q, date, back, f, price, err: f.left > 0 ? '' : `${CARS[q.car].name} ${f.closed ? 'ปิดรถ' : 'เต็ม'}วันที่ ${thDate(f.day)}` };
}
function movePrev() {
  const r = moveRead(), out = $('#movePrev'), q = r.q; $('#moveSave').disabled = !!r.err;
  if (r.err && !r.f) { out.innerHTML = `<p class="small muted">${esc(r.err)}</p>`; return; }
  const alt = r.err ? nearbyFree(q.car, r.date, r.back ? Math.round((toDate(r.back) - toDate(r.date)) / 864e5) : 0, q.ref) : [], d = r.price - q.price;
  out.innerHTML = r.err ? note('bad', 'alert', `${esc(r.err)}${alt.length ? `<br>วันที่ว่างใกล้เคียง: ${alt.map(thDate).join(', ')}` : ''}`)
    : note('ok', 'ok', `<b>ว่าง</b> ${rangeText(r.date, r.back || r.date)}<br>ค่าเช่า ${d ? `${baht(q.price)} → <b>${baht(r.price)}</b> (${d > 0 ? 'เรียกเก็บเพิ่ม' : 'ลดลง'} ${baht(Math.abs(d))})` : `<b>${baht(q.price)}</b> เท่าเดิม`}${priceAdj(q)?.quote ? ' · คิดตามอัตราใหม่ และต้องจัดทำใบเสนอราคาใหม่' : priceAdj(q) ? ' · คงราคาที่เจ้าหน้าที่ปรับไว้' : ''} · ค่าธรรมเนียมเปลี่ยนแปลง ${baht(RULES.changeFee)} ต่อคัน`);
}
function openMove(ref) {
  const q = findRef(ref); if (!q || !canMove(q)) return; moveRef = ref; const T = termsOf(q), late = T.changeBy < iso(today());
  $('#moveInfo').innerHTML = `<b>${esc(q.ref)}</b> · ${esc(CARS[q.car].name)}<br>วันเดินทางเดิม ${rangeText(q.date, lastDay(q))}`;
  $('#moveWarn').innerHTML = late ? note('bad', 'alert', `พ้นกำหนดขอเปลี่ยน (${thDate(T.changeBy)}) ตามระเบียบ กรุณาตรวจสอบหนังสืออนุญาตก่อน`) : '';
  MF('date').min = iso(addDays(today(), 1)); MF('date').value = q.date; MF('back').value = q.back || ''; $('#moveBack').hidden = !(q.trip && q.back); MF('why').value = ''; $('#moveRes').innerHTML = '';
  movePrev(); $('#moveDlg').showModal(); MF('date').focus(); icons($('#moveDlg'));
}
async function moveSave(e) {
  e.preventDefault(); if (moveBusy) return;
  const res = $('#moveRes'), why = cleanText(MF('why').value, 150) || '', bad = t => { res.innerHTML = note('bad', 'alert', esc(t)); };
  if (why.length < 3) { MF('why').focus(); return bad('กรุณาระบุเหตุผลหรือเลขที่หนังสือขอเปลี่ยน'); }
  moveBusy = true; const b = $('#moveSave'); b.disabled = true;
  try {
    showSync(await syncAll()); const r = moveRead(); if (r.err) throw new Error(r.err);
    const x = await sbMove(r.q, r.date, r.back, r.price, why); mergeQueue([x], SB_MARK);
    try { const d = iso(today()); await saveEvent({ kind: 'other', title: `${NOTE_MARK} ${r.q.ref}`, starts: d, ends: d, car: r.q.car, note: cleanText(plain(`เลื่อนวันเดินทาง ${thDate(r.q.date)} → ${thDate(r.date)}: ${why}`), 400) }); } catch {}
    $('#moveDlg').close(); toast(`เลื่อนวันเดินทางเป็น ${thDate(r.date)} แล้ว`); await loadChanges(); render(); if (curTab === 'verify') verify(moveRef); icons();
  } catch (err) { bad('เลื่อนไม่สำเร็จ: ' + err.message); b.disabled = false; }
  moveBusy = false;
}

// ---------- ลำดับการพิจารณา คิวสำรอง และการตรวจสอบก่อนยืนยันคิว ----------
//   ลำดับตาม queueSpot ใน core.js (เปิดการชำระเงินทดลอง = ผู้ที่ชำระมัดจำก่อนอยู่ก่อน) · ระบบไม่ยืนยันหรือยกเลิกคิวเอง เจ้าหน้าที่ตัดสินทุกครั้ง
const OFFER_NOTE = 'เสนอคิวให้ผู้เช่าแล้ว';
const offerBy = () => iso(addWorkdays(today(), RULES.offerDays));
const offersOf = ref => followsOf(ref).filter(e => (e.note || '').startsWith(OFFER_NOTE));
// ผู้เช่าขอรอคิวสำรองไว้ มีรถว่างแล้ว เป็นลำดับแรก และยังไม่ได้เสนอคิว
const canOffer = (q, s = q.st === 0 && q.date > iso(today()) ? queueSpot(q) : null) => !!(q.wait && s && !s.full && s.no === 1 && !offersOf(q.ref).length);
const walkIn = q => /^เจ้าหน้าที่ \(รับทาง/.test(q.log?.[0]?.by || '');
// หมายเลขโทรศัพท์ที่มีคำขอรอยืนยันมากกว่า 1 รายการ (รายการเลขอ้างอิง เรียงตามเวลาที่ส่ง)
const telMap = () => { const X = queueIndex(); return X.tel ||= X.wait.reduce((m, x) => x.phone ? m.set(x.phone, [...(m.get(x.phone) || []), x.ref]) : m, new Map()); };
const telGroups = () => [...telMap().values()].filter(l => l.length > 1);
const samePhone = q => q.st === 0 && q.phone && telMap().get(q.phone) || [];
function queueFact(q) {   // ข้อความบนการ์ด [ระดับ, ข้อความ]
  const s = q.st === 0 && q.date > iso(today()) ? queueSpot(q) : null; if (!s) return null;
  if (s.full) return ['', `คิวสำรอง ลำดับที่ ${s.no}${s.total > 1 ? ` จาก ${s.total}` : ''}${q.wait ? ' · ผู้เช่าขอรอคิว' : ''}`];
  return s.total > 1 ? [s.by ? 'warn' : '', `ซ้อนกับอีก ${s.total - 1} คำขอ · ลำดับที่ ${s.no} จาก ${s.total}`] : null;
}
function queueNote(q) {   // หน้ารายละเอียด
  const s = q.date > iso(today()) ? queueSpot(q) : null; if (!s) return '';
  if (s.full) return note('', 'clock', `<b>คิวสำรอง ลำดับที่ ${s.no}${s.total > 1 ? ` จาก ${s.total}` : ''}</b> · ${q.wait ? `ผู้เช่าขอรอคิวเมื่อ ${histTime(q.wait)}` : 'ยังไม่ได้บันทึกว่าผู้เช่าขอรอคิว'}`);
  if (canOffer(q, s)) return note('bad', 'phone', `<b>มีรถว่างแล้ว ผู้เช่ารายนี้เป็นลำดับแรกของคิวสำรอง</b> กรุณาติดต่อผู้เช่า แล้วกด “เสนอคิวแล้ว” ผู้เช่าตอบกลับภายใน ${thDate(offerBy())}`);
  return s.total > 1 ? note('', 'help', `<b>ลำดับที่ ${s.no} จาก ${s.total} คำขอที่ต้องการรถเดียวกัน</b> · ${s.by ? `คำขอ ${s.by} อยู่ลำดับก่อน หากยืนยันคำขอนี้ก่อนต้องระบุเหตุผล` : 'ยืนยันได้ตามลำดับ'}`) : '';
}
const queueOK = q => q.st === 0 && SB_ON && q.pub && canWrite() && hasChecks();
const queueBtn = (k, icon, t, ref, cls = '') => `<button type="button" class="btn ${cls || 'small line'}" data-queue="${k}" data-ref="${ref}" aria-label="${t} ${ref}">${ic(icon, cls ? 18 : 16)} ${t}</button>`;
const queueBtns = q => !queueOK(q) || q.date <= iso(today()) ? '' : canOffer(q) ? queueBtn('offer', 'phone', 'เสนอคิวแล้ว', q.ref, 'line') : !q.wait && queueSpot(q).full ? queueBtn('wait', 'clock', 'ผู้เช่าขอรอคิวสำรอง', q.ref, 'line') : '';
const offerDone = async ref => { for (const e of offersOf(ref)) try { await deleteEvent(e); } catch {} };   // ได้คำตอบแล้ว: เอานัดติดตามคำตอบออก
let queueBusy = false;
async function queueAct(ref, k) {
  const q = findRef(ref); if (!q || queueBusy) return; queueBusy = true;
  try {
    if (k === 'offer') {
      const d = offerBy(); await saveEvent({ kind: 'other', title: `${FOLLOW_MARK} ${ref}`, starts: d, ends: d, car: q.car, note: cleanText(plain(`${OFFER_NOTE} รอคำตอบภายใน ${thDate(d)}`), 400) });
      toast(`ตั้งนัดติดตามคำตอบวันที่ ${thShort(d)} แล้ว`);
    } else {
      mergeQueue([await sbQueueWait(ref, k === 'wait')], SB_MARK); if (k !== 'wait') await offerDone(ref);
      toast(k === 'wait' ? `บันทึก ${ref} ในคิวสำรองแล้ว` : `นำ ${ref} ออกจากคิวสำรองแล้ว`);
    }
    await loadChanges(); render(); if (curTab === 'verify') verify(ref); icons();
  } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, true); }
  queueBusy = false;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-queue]'); if (b) queueAct(b.dataset.ref, b.dataset.queue); });
function checkInfo(q) {   // ผู้ที่โทรศัพท์ยืนยัน เหตุผลที่ข้ามลำดับ และคำขอไม่จริง
  const c = CHECKS.get(q.ref); if (!c || q.st === 0) return '';
  const L = [c.called_at && `ยืนยันกับผู้เช่าแล้วเมื่อ ${histTime(c.called_at)} โดย ${esc(c.called_by || '-')}`, c.skip_note && `ยืนยันก่อนคำขอที่อยู่ลำดับก่อน เหตุผล: ${esc(c.skip_note)}`, isFake(q) && `ปิดเป็นคำขอไม่จริงเมื่อ ${histTime(c.fake_at)} โดย ${esc(c.fake_by || '-')} · ไม่นับในสถิติ`].filter(Boolean);
  return L.length ? `<h3 style="margin-top:20px">การตรวจสอบคำขอ</h3><ul class="small">${L.map(t => `<li>${t}</li>`).join('')}</ul>` : '';
}

// ---------- หน้ารายละเอียดคำขอ: เงิน ผู้เช่ารายเดิม และบันทึกของระบบ ----------
const deskBtns = q => `${payOn(q) && q.st !== 0 && q.st !== -1 ? `<button type="button" class="btn small line" data-pay="${q.ref}" aria-label="รับเงิน ${q.ref}">${ic('baht', 16)} รับเงิน</button>` : ''}${canMove(q) ? `<button type="button" class="btn small line" data-move="${q.ref}" aria-label="เลื่อนวันเดินทาง ${q.ref}">${ic('calendar', 16)} เลื่อนวันเดินทาง</button>` : ''}${queueOK(q) ? `${q.wait ? queueBtn('unwait', 'x', 'นำออกจากคิวสำรอง', q.ref) : ''}<button type="button" class="btn small line danger" data-act="fake" data-ref="${q.ref}" aria-label="คำขอไม่จริง ${q.ref}">${ic('alert', 16)} คำขอไม่จริง</button>` : ''}`;
function deskInfo(q) {
  const same = q.phone ? load().filter(x => x.ref !== q.ref && x.phone === q.phone).sort((a, b) => b.date.localeCompare(a.date)) : [], C = CHANGES.filter(c => c.message.includes(q.ref)), by = payBy(q), n = s => same.filter(s).length;
  return `${checkInfo(q)}${payOn(q) && q.st >= 1 ? `<h3 style="margin-top:20px">การเงิน</h3><p class="small">รับแล้ว ${baht(received(q))} จาก ${baht(q.price)}${payOwed(q) ? ` · <b style="color:var(--bad)">ค้างชำระส่วนต่าง ${baht(payOwed(q))}</b>` : ''}${by && received(q) < q.price ? ` · ${payLate(q) ? `<b style="color:var(--bad)">พ้นกำหนดชำระครบ ${thDate(by)}</b>` : `ชำระครบภายใน ${thDate(by)}`}` : ''}</p>` : ''}
    ${same.length ? `<h3 style="margin-top:20px">คำขออื่นของผู้เช่ารายนี้</h3><p class="small muted">หมายเลขโทรศัพท์เดียวกัน ${same.length} รายการ · เดินทางแล้ว ${n(x => x.st === 4)} · ยกเลิกหรือปฏิเสธ ${n(x => x.st < 0 && !isFake(x))}${n(isFake) ? ` · คำขอไม่จริง ${n(isFake)}` : ''}</p><ul>${same.slice(0, 5).map(x => `<li><button type="button" class="linkish" data-openref="${x.ref}"><b>${x.ref}</b></button> · ${thDate(x.date)} · ${statusName(x.st)}</li>`).join('')}</ul>` : ''}
    ${C.length ? `<details style="margin-top:16px"><summary>บันทึกของระบบ ${C.length} รายการ (เห็นเฉพาะเจ้าหน้าที่)</summary><ul class="small">${C.map(c => `<li>${histTime(c.at)} · ${esc(c.message.replace(q.ref, '').replace(/^[:\s]+/, ''))} <span class="muted">(${esc(c.by_email || '-')})</span></li>`).join('')}</ul></details>` : ''}`;
}

// ---------- รายงานประจำเดือน A4 ----------
function monthReport(ym) {
  const end = iso(new Date(+ym.slice(0, 4), +ym.slice(5), 0)), from = ym + '-01', days = +end.slice(8), Q0 = load().filter(q => q.st != null && !isSample(q)), Q = Q0.filter(q => !isFake(q)), at = d => { const t = d && new Date(d); return t && !isNaN(t) ? iso(t).slice(0, 7) : ''; };
  const N = Q.filter(q => at(q.at) === ym), T = Q.filter(q => q.st >= 1 && q.date <= end && lastDay(q) >= from), go = T.filter(q => q.date >= from), off = N.filter(q => q.st < 0), why = new Map();
  off.forEach(q => { const w = reasonOf(q) || 'ไม่ระบุเหตุผล'; why.set(w, (why.get(w) || 0) + 1); });
  const PA = (PAYS || []).filter(p => !p.void_at && p.paid_on.slice(0, 7) === ym), P = PA.filter(p => !p.trial), test = PA.filter(p => p.trial), sum = k => P.filter(p => p.kind === k).reduce((s, p) => s + p.amount, 0), R = (RATINGS || []).filter(r => at(r.created_at) === ym);
  const name = toDate(from).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }), tr = (...c) => `<tr>${c.map((x, i) => i ? `<td class="num">${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`;
  const cars = CARS.map((C, i) => { const t = T.filter(q => q.car === i), d = t.reduce((s, q) => s + tripDays(q).filter(x => x >= from && x <= end).length, 0); return C.hidden && !d ? '' : tr(esc(C.name), go.filter(q => q.car === i).length, d, C.cap ? Math.round(d / (C.cap * days) * 100) + '%' : '–', go.filter(q => q.car === i).reduce((s, q) => s + q.price, 0).toLocaleString('th-TH')); }).join('');
  return `<article class="quote monthdoc"><h2>รายงานการให้เช่ารถโดยสารจัดเฉพาะ ประจำเดือน${name}</h2><p class="small">เอกสารตัวอย่างเพื่อการศึกษา · พิมพ์เมื่อ ${nowText()}${end >= iso(today()) ? ' · ข้อมูลยังไม่ครบเดือน' : ''}</p>
    <h3>1. คำขอที่ได้รับในเดือนนี้</h3><table><thead><tr><th scope="col">รายการ</th><th scope="col" class="num">จำนวน</th></tr></thead><tbody>${tr('คำขอทั้งหมด', N.length)}${tr('ยืนยันคิวแล้ว', N.filter(q => q.st >= 1).length)}${tr('รอยืนยัน', N.filter(q => q.st === 0).length)}${tr('ปฏิเสธ', N.filter(q => q.st === -1).length)}${tr('ยกเลิก', N.filter(q => q.st === -2).length)}</tbody></table>
    ${why.size ? `<p>เหตุผลที่ปฏิเสธหรือยกเลิก: ${[...why].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${esc(w)} (${n})`).join(', ')}</p>` : ''}
    ${Q0.some(q => isFake(q) && at(q.at) === ym) ? `<p class="small">ไม่นับคำขอที่ตรวจสอบแล้วว่าไม่จริง ${Q0.filter(q => isFake(q) && at(q.at) === ym).length} รายการ</p>` : ''}
    <h3>2. การใช้รถในเดือนนี้</h3><table><thead><tr><th scope="col">ประเภทรถ</th><th scope="col" class="num">เที่ยวที่ออกเดินทาง</th><th scope="col" class="num">จำนวนวันใช้รถ</th><th scope="col" class="num">อัตราการใช้</th><th scope="col" class="num">ค่าเช่า (บาท)</th></tr></thead><tbody>${cars}</tbody><tfoot>${tr('รวม', go.length, T.reduce((s, q) => s + tripDays(q).filter(x => x >= from && x <= end).length, 0), '', go.reduce((s, q) => s + q.price, 0).toLocaleString('th-TH'))}</tfoot></table>
    ${PAYS ? `<h3>3. เงินตามสมุดรับเงิน</h3><table><tbody>${tr('รับมัดจำ', baht(sum('deposit')))}${tr('รับส่วนที่เหลือ', baht(sum('balance')))}${sum('fee') ? tr('รับค่าธรรมเนียมเลื่อนวัน', baht(sum('fee'))) : ''}${tr('คืนเงินผู้เช่า', baht(sum('refund')))}${tr('<b>รับสุทธิ</b>', `<b>${baht(sum('deposit') + sum('balance') + sum('fee') - sum('refund'))}</b>`)}</tbody></table>${test.length ? `<p class="small">ไม่รวมรายการชำระเงินทดลอง ${test.length} รายการ รวม ${baht(test.reduce((s, p) => s + (p.kind === 'refund' ? -p.amount : p.amount), 0))} ซึ่งไม่มีการรับเงินจริง</p>` : ''}` : ''}
    <p>${R.length ? `ความพึงพอใจของผู้เช่าเฉลี่ย ${fix2(avg(R.map(r => r.overall)))} จาก 5 (ผู้ประเมิน ${R.length} ราย)` : 'ยังไม่มีผลประเมินความพึงพอใจในเดือนนี้'}</p>
    <p class="small">อัตราการใช้ = จำนวนวันใช้รถ ÷ (จำนวนรถที่ให้เช่า × ${days} วัน) · นับคำขอที่ยืนยันคิวแล้ว</p>
    <div class="sign"><div>ผู้จัดทำ<br><span class="small">วันที่ ........./........./.........</span></div><div>ผู้ตรวจสอบ<br><span class="small">วันที่ ........./........./.........</span></div></div></article>`;
}
function monthFill() {   // เดือนที่เลือกได้: เดือนนี้ย้อนหลัง 12 เดือน
  const s = $('#mrMonth'), d = today(), was = s.value; s.innerHTML = Array.from({ length: 13 }, (_, i) => { const x = new Date(d.getFullYear(), d.getMonth() - i, 1), v = iso(x).slice(0, 7); return `<option value="${v}">${x.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}</option>`; }).join('');
  if ([...s.options].some(o => o.value === was)) s.value = was;
}

// ---------- ลบประเภทรถ ----------
// คำขอ วันปิดรถ และงานในปฏิทินอ้างรถด้วยลำดับ จึงลบได้เฉพาะรถที่เพิ่มจากหลังบ้าน อยู่ท้ายรายการ และยังไม่มีข้อมูลใดอ้างถึง
function carKeep(i) {
  if (i < CAR_BASE.length) return 'ไม่สามารถลบรถเริ่มต้นของเว็บไซต์ได้ เนื่องจากอัตราและภาพกำหนดไว้ในระบบ';
  if (i !== CARS.length - 1) return 'ลบได้เฉพาะรถที่เพิ่มล่าสุด';
  return load().some(q => q.car === i) || CLOSURES.some(c => c.car === i) || EVENTS.some(e => e.car === i) ? 'มีคำขอ วันปิดรถ หรืองานในปฏิทินใช้รถนี้อยู่' : '';
}
async function carDel(i) {
  const why = carKeep(i), C = CARS[i];
  if (why) return void await ask({ title: 'ไม่สามารถลบรถนี้ได้', body: `<p>${why}</p><p class="small muted">หากยกเลิกการให้เช่า ให้เลือก “ซ่อนจากหน้าเว็บไซต์ลูกค้า” ในแบบฟอร์มนี้แล้วบันทึก ข้อมูลเดิมจะยังคงอยู่ครบถ้วน</p>`, ok: 'รับทราบ', danger: false, no: 'ปิด' });
  if (!canWrite()) return toast(needLogin(), true);
  if (!await ask({ title: `ลบ “${C.name}” หรือไม่?`, hold: true, ok: 'ลบประเภทรถ', body: '<p>รถนี้จะถูกนำออกจากหน้าเว็บไซต์ลูกค้าและระบบเจ้าหน้าที่ทันที</p><p class="small muted">เมื่อลบแล้วไม่สามารถกู้คืนได้ ต้องเพิ่มใหม่เท่านั้น</p>' })) return;
  try {
    showSync(await saveConfig(() => { const w = carKeep(i); if (w || CARS[i]?.name !== C.name) throw new Error(w || 'รายการรถมีการเปลี่ยนแปลง กรุณาเปิดใหม่อีกครั้ง'); return { cars: CARS.slice(0, -1) }; }, `ลบประเภทรถ: ${C.name}`));
    if (pick >= CARS.length) pick = -1; closeCar(); if (!cfgDirty.has('rateForm')) rateForm(currentRates()); render(); icons(); toast(`ลบ “${C.name}” แล้ว`);
  } catch (e) { toast('ลบไม่สำเร็จ: ' + e.message, true); }
}

// ---------- ปุ่มและช่องกรอก ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pay],[data-move],[data-payvoid],[data-openref],[data-frcar]'); if (!b) return;
  const d = b.dataset;
  if (d.pay) openPay(d.pay); else if (d.move) openMove(d.move); else if (d.payvoid) payVoid(+d.payvoid); else if (d.openref) openRef(d.openref); else freeTake(d.frcar);
});
['#frFrom', '#frTo'].forEach(s => $(s).addEventListener('change', freeView));
$('#payForm').addEventListener('submit', paySave);
$('#payForm').addEventListener('change', e => { if (e.target.name === 'kind') payGuess(); });
$('#payClose').onclick = () => $('#payDlg').close();
$('#moveForm').addEventListener('submit', moveSave);
$('#moveForm').addEventListener('input', e => { if (e.target.name !== 'why') movePrev(); });
$('#moveClose').onclick = () => $('#moveDlg').close();
$('#mrPrint').onclick = () => { const d = document.createElement('div'); d.innerHTML = monthReport($('#mrMonth').value); printEl(d.firstElementChild, 'รายงานประจำเดือน', $('#mrMonth').value); };
$('#carDel').onclick = () => carDel(draftIdx);
