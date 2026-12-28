// ขั้นตอนออนไลน์ (ทดลอง): เอกสารที่ใช้ทั้งหน้าผู้เช่าและหลังบ้าน + ส่วน "ดำเนินการออนไลน์" ในหน้าติดตามสถานะ
//   เปิดหรือปิดจากหลังบ้าน (ONLINE ใน data.js) · การชำระเงินเป็นการจำลอง ไม่มีการรับเงินจริง · เอกสารทุกฉบับระบุว่าเป็นตัวอย่าง
const ONLINE_PAY = { deposit: 'เงินมัดจำ', balance: 'ค่าเช่าส่วนที่เหลือ', fee: 'ค่าธรรมเนียมเลื่อนวันเดินทาง', refund: 'คืนเงินผู้เช่า' };
// เรื่องอยู่ในกระบวนการแยกตามฝ่ายหรือไม่ (รวมที่ครบทุกขั้นแล้ว) · unitOpen = ยังไม่ครบ · unitOf = ฝ่ายที่ถือเรื่องอยู่
const unitLive = q => ONLINE.units && (q.st === 2 || q.st === 3) && !!q.step;
const unitOpen = q => unitLive(q) && q.step !== 'done';
const unitOf = q => UNIT_STEP[q.step]?.[0] || '';
const timeAt = v => nbsp(new Date(v).toLocaleString(LOC(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }));

// ---------- เอกสาร ----------
const paperHead = (q, title, sub) => `<div class="quote-head"><div>
    <div class="logo" style="font-size:1rem">${MARK(28, 'ตรา' + SITE.school)}${esc(SITE.brand)}</div>
    <h2 style="margin-top:8px">${title}</h2><p class="muted small">${sub}</p></div><div class="qr"></div></div>`;
// หลักฐานการชำระเงินทดลอง (p = 1 รายการ { kind, amount, on, doc })
function receiptHTML(q, p) {
  return `<article class="quote">${paperHead(q, 'หลักฐานการชำระเงินทดลอง', 'ตัวอย่างเพื่อการศึกษา · ไม่มีการรับเงินจริง และไม่ใช่ใบเสร็จรับเงิน')}
    <dl class="meta"><dt>เลขอ้างอิงคำขอ</dt><dd><b class="ref">${esc(q.ref)}</b></dd><dt>เลขที่รายการ</dt><dd>${esc(p.doc || '-')}</dd><dt>วันที่ทำรายการ</dt><dd>${thDate(p.on)}</dd></dl>
    <table class="lines" aria-label="รายการชำระเงินทดลอง"><tr><th scope="row">รายการ</th><td>${ONLINE_PAY[p.kind]}</td></tr>
      <tr><th scope="row">รถ</th><td>${esc([CARS[q.car].group, CARS[q.car].name].filter(Boolean).join(' '))}</td></tr>
      <tr><th scope="row">วันเดินทาง</th><td>${thDate(q.date)}${lastDay(q) !== q.date ? ` – ${thDate(lastDay(q))}` : ''}</td></tr>
      <tr class="total"><th scope="row">จำนวนเงิน (ทดลอง)</th><td>${baht(p.amount)}</td></tr></table>
    <p class="small muted" style="margin-top:12px">เอกสารนี้ใช้แสดงการทำงานของระบบต้นแบบเท่านั้น ไม่สามารถใช้เป็นหลักฐานทางการเงินหรือภาษี</p></article>`;
}
// ใบยืนยันการเดินทาง (d = หนังสือและเลขขบวนที่เจ้าหน้าที่บันทึก)
function confirmHTML(q, d = {}) {
  const C = CARS[q.car], row = (h, t) => t ? `<tr><th scope="row">${h}</th><td>${t}</td></tr>` : '';
  return `<article class="quote">${paperHead(q, 'ใบยืนยันการเดินทาง (ตัวอย่าง)', 'ตัวอย่างเพื่อการศึกษา · ไม่ใช่ตั๋วโดยสาร และใช้เดินทางจริงไม่ได้')}
    <dl class="meta"><dt>เลขอ้างอิง</dt><dd><b class="ref">${esc(q.ref)}</b></dd><dt>สถานะ</dt><dd>${badge(q.st)}</dd>${q.appr ? `<dt>ได้รับอนุมัติเมื่อ</dt><dd>${timeAt(q.appr)}</dd>` : ''}${d?.signer ? `<dt>ผู้เช่า</dt><dd>${esc(d.signer)}${d.title ? ' · ' + esc(d.title) : ''}</dd>` : ''}</dl>
    <table class="lines" aria-label="รายละเอียดการเดินทาง">${row('รถ', esc([C.group, C.name].filter(Boolean).join(' ')))}${row('เส้นทาง', `${esc(sName(routeName(q)))} (${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'})`)}
      ${row('วันเดินทาง', `${thDate(q.date)}${lastDay(q) !== q.date ? `<br>กลับ ${thDate(lastDay(q))}` : ''}`)}${row('ขบวนรถ', d?.train_no ? esc(d.train_no) : 'เจ้าหน้าที่จะแจ้งก่อนวันเดินทาง')}${row('ประกาศเดินรถเลขที่', esc(d?.notice_no || ''))}
      ${row('ผู้เดินทาง', q.people ? `${q.people} คน` : '')}${row('ผู้ใช้เก้าอี้รถเข็นหรือต้องการความช่วยเหลือ', d?.wheel ? `${d.wheel} คน` : '')}${row('ค่าเช่า', baht(q.price))}</table>
    <p class="small muted" style="margin-top:12px">กรุณาไปถึงสถานีต้นทางก่อนเวลาออกเดินทาง และแสดงเอกสารนี้หรือ QR ต่อเจ้าหน้าที่ · สอบถาม โทร. ${esc(telText())}</p></article>`;
}

// ใบเสนอราคา (k = แถวจาก booking_quotes หรือส่วน quote ที่ผู้เช่าได้รับ · who = ผู้เช่า ถ้ามีสิทธิ์เห็น)
const quoteLines = k => `<table class="lines" aria-label="รายการในใบเสนอราคา"><tr><th scope="row">ค่าเช่ารถ</th><td>${baht(k.rent)}</td></tr>${(k.lines || []).map(l => `<tr><th scope="row">${esc(l.t)}</th><td>${l.n < 0 ? '−' : ''}${baht(Math.abs(l.n))}</td></tr>`).join('')}<tr class="total"><th scope="row">รวมทั้งสิ้น</th><td>${baht(k.total)}</td></tr></table>`;
function quoteDoc(q, k, who) {
  const row = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '', C = CARS[q.car], end = k.valid || k.valid_to, at = k.at || k.signed_at, ok = k.state ? k.state === 'ok' : true;
  return `<article class="quote">${paperHead(q, 'ใบเสนอราคา', 'ตัวอย่างเพื่อการศึกษา · ไม่ใช่เอกสารของการรถไฟฯ')}
    <dl class="meta">${row('เลขอ้างอิง', `<b class="ref">${esc(q.ref)}</b> ฉบับที่ ${k.no}`)}${row('เสนอ', who?.name ? `${esc(who.name)}${who.org ? ' · ' + esc(who.org) : ''}` : '')}${row('รถ', esc([C.group, C.name].filter(Boolean).join(' ')))}${row('เส้นทาง', `${esc(sName(routeName(q)))} (${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'})`)}${row('วันเดินทาง', `${thDate(q.date)}${lastDay(q) !== q.date ? ` – ${thDate(lastDay(q))}` : ''}`)}${row('ยืนราคาถึง', thDate(end))}${row('การเห็นชอบ', ok && at ? `เห็นชอบเมื่อ ${timeAt(at)}` : 'รอการเห็นชอบ')}</dl>
    ${quoteLines(k)}${k.note ? `<p class="small">หมายเหตุ: ${esc(k.note)}</p>` : ''}
    <p class="small muted" style="margin-top:12px">ราคานี้ใช้ในระบบต้นแบบของโครงงานเท่านั้น · สอบถาม โทร. ${esc(telText())}</p></article>`;
}

// ---------- ส่วน "ดำเนินการออนไลน์" ของผู้เช่า ----------
const Online = (() => {
  const mem = new Map();   // เลขอ้างอิง → { phone, d, sig } อยู่ในหน่วยความจำของแท็บนี้เท่านั้น
  let cur = null, hooks = {}, quietTill = 0, token = 0, said = null;   // said = ผลของการทำรายการล่าสุด คงไว้เมื่อหน้าวาดใหม่
  const box = () => $('#online');
  const say = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;
  const STATUS = {
    BAD_PHONE: 'หมายเลขโทรศัพท์ไม่ตรงกับที่ใช้ส่งคำขอนี้ กรุณาตรวจสอบอีกครั้ง',
    LOCKED: 'กรอกหมายเลขไม่ตรงหลายครั้ง กรุณารอประมาณ 1 ชั่วโมงแล้วลองอีกครั้ง',
    NO_CONTACT: 'ระบบไม่มีข้อมูลติดต่อของคำขอนี้แล้ว กรุณาโทรศัพท์สอบถามเจ้าหน้าที่',
  };
  const shows = q => !!q && SB_ON && !!q.pub && (ONLINE.on || ONLINE.pay || unitLive(q)) && (q.st >= 0 || !!q.dep) && !!box();
  const sigOf = q => [q.st, q.price, q.date, q.back, q.dep, q.doc, q.appr, q.bal, q.fee, q.ask, q.step].join('|');
  const friendly = m => /[ก-๙]/.test(m || '') && !/schema\.sql|SUPABASE|สิทธิ์เจ้าหน้าที่/.test(m) ? m : 'ระบบขัดข้องชั่วคราว กรุณาลองอีกครั้ง';

  async function call(fn, more = {}, phone = mem.get(cur.ref)?.phone) {
    const ref = cur.ref; quietTill = Date.now() + 6000;
    const d = await withTimeout(sbTenant(fn, ref, phone, more), 20000);
    if (d.status !== 'OK') { const e = new Error(STATUS[d.status] || STATUS.BAD_PHONE); e.who = true; throw e; }
    const q = findRef(ref); mem.set(ref, { phone, d, sig: q ? sigOf(q) : '' }); quietTill = Date.now() + 3000;
    return d;
  }

  // วาดเมื่อเปิดคำขอหรือข้อมูลเปลี่ยน · เครื่องที่ส่งคำขอมีหมายเลขโทรศัพท์อยู่แล้ว ไม่ต้องกรอกซ้ำ
  async function draw(q) {
    const el = box(); if (!el) return;
    const same = cur && q && cur.ref === q.ref; cur = q; if (!same) said = null;
    if (!shows(q)) { el.hidden = true; el.innerHTML = ''; return; }
    const s = mem.get(q.ref), me = ++token;
    if (s && s.sig === sigOf(q)) { el.hidden = false; return steps(q, s.d); }
    const phone = s?.phone || normPhone(q.phone || '');
    if (!phone || telError(phone)) { if (!same || !$('#onLock')) lock(''); el.hidden = false; return; }
    if (!same || !el.innerHTML) { el.hidden = false; el.innerHTML = `${head}<p class="muted" role="status">กำลังโหลดข้อมูล…</p>`; }
    try { const d = await call('tenant_open', {}, phone); if (me === token) steps(findRef(q.ref) || q, d); }
    catch (e) { if (me !== token) return; if (e.who) return lock(e.message); el.innerHTML = `${head}${say('bad', 'alert', esc(friendly(e.message)))}<div class="actions"><button type="button" class="btn line" data-on="reload">${ic('refresh')} ลองอีกครั้ง</button></div>`; }
  }
  const head = `<h2 id="onH" tabindex="-1" class="cfh">ดำเนินการออนไลน์</h2>
    <p class="small muted">ระบบทดลองของโครงงาน เป็นขั้นตอนที่โครงงานเสนอ ยังไม่ใช่ระเบียบของการรถไฟฯ และไม่มีการรับเงินจริง</p>`;
  function lock(msg) {
    box().innerHTML = `${head}<form id="onLock" novalidate>
      <label>หมายเลขโทรศัพท์ที่ใช้ส่งคำขอ <span class="hint">ใช้ยืนยันว่าเป็นผู้เช่า</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" aria-describedby="onLockMsg" style="max-width:18em"></label>
      <div id="onLockMsg" role="alert">${msg ? say('bad', 'alert', esc(msg)) : ''}</div>
      <div class="actions"><button class="btn grad">${ic('check')} ยืนยันและดำเนินการต่อ</button></div></form>`;
    $('#onLock').onsubmit = async e => {
      e.preventDefault();
      const i = e.target.phone, b = e.submitter || $('button', e.target), out = $('#onLockMsg'), q = cur, bad = telError(i.value);
      if (bad) { out.innerHTML = say('bad', 'alert', esc(bad)); i.setAttribute('aria-invalid', 'true'); return i.focus(); }
      i.removeAttribute('aria-invalid'); b.disabled = true;
      try { const d = await call('tenant_open', {}, normPhone(i.value)); if (cur?.ref === q.ref) { steps(findRef(q.ref) || q, d); $('#onH').focus(); } }
      catch (x) { out.innerHTML = say('bad', 'alert', esc(friendly(x.message))); b.disabled = false; i.focus(); }
    };
  }

  // ---------- รายการขั้นตอน ----------
  function steps(q, d) {
    const L = [], pay = k => (d.pays || []).filter(p => p.kind === k).pop(), dep = pay('deposit'), bal = pay('balance'), doc = d.doc?.signed_at ? d.doc : null, now = iso(today());
    const add = (st, title, text, acts = '') => L.push(`<li class="${st}"><b>${title}</b>${st === 'done' ? '<span class="sr"> (เสร็จแล้ว)</span>' : ''}<div>${text}</div>${acts ? `<div class="actions tight">${acts}</div>` : ''}</li>`);
    const btn = (k, icon, t, cls = 'grad') => `<button type="button" class="btn small ${cls}" data-on="${k}">${ic(icon, 16)} ${t}</button>`, full = q.st === 0 && freeSpan(q.car, q.date, lastDay(q), q.ref).left <= 0;
    if (q.st >= 0) {
      if (q.st >= 2 || dep) add('done', 'ชำระเงินมัดจำ', dep ? `${baht(dep.amount)} · ${q.dep ? timeAt(q.dep) : thDate(dep.on)}${dep.trial ? ' (ทดลอง)' : ''}` : 'เจ้าหน้าที่บันทึกว่ารับแล้ว');
      else if (!ONLINE.pay) add('wait', 'ชำระเงินมัดจำ', `${baht(termsOf(q).deposit)} เจ้าหน้าที่จะแจ้งช่องทางหลังยืนยันคิว`);
      else if (full) add('wait', 'ชำระเงินมัดจำ (ทดลอง)', 'ขณะนี้รถเต็มในวันที่ท่านขอ จึงยังไม่เปิดให้ชำระ');
      else if (!d.due.deposit) add('done', 'ชำระเงินมัดจำ', 'ไม่มียอดที่ต้องชำระ');
      else add('now', 'ชำระเงินมัดจำ (ทดลอง)', `<b>${baht(d.due.deposit)}</b>${q.st === 0 ? ' · เมื่อมีหลายคำขอในช่วงวันเดียวกัน เจ้าหน้าที่พิจารณาผู้ที่ชำระก่อน หากคำขอไม่ได้รับการยืนยัน ระบบบันทึกคืนเงินทดลองเต็มจำนวน' : ''}`, btn('deposit', 'baht', 'ชำระเงินมัดจำ (ทดลอง)'));
      if (ONLINE.on) {
        if (doc) add('done', 'ยื่นหนังสือขอเช่า', `ยื่นเมื่อ ${timeAt(doc.signed_at)}`, btn('letter', 'print', 'พิมพ์สำเนา', 'line') + (q.st === 1 ? btn('sign', 'edit', 'แก้ไข', 'line') : ''));
        else if (q.st >= 2) add('done', 'ยื่นหนังสือขอเช่า', 'เจ้าหน้าที่บันทึกว่ารับแล้ว');
        else if (q.st === 1) add('now', 'ยื่นหนังสือขอเช่า', `ยื่นภายใน <b>${thDate(submitDeadline(q.date))}</b> ไม่ต้องพิมพ์หรือเดินทางไปยื่น`, btn('sign', 'file', 'กรอกและยื่นหนังสือ'));
        else add('wait', 'ยื่นหนังสือขอเช่า', `ยื่นได้หลังเจ้าหน้าที่ยืนยันคิว และต้องยื่นภายใน ${thDate(submitDeadline(q.date))}`);
        const nos = [d.doc?.train_no && `ขบวนรถ ${esc(d.doc.train_no)}`, d.doc?.notice_no && `ประกาศเดินรถเลขที่ ${esc(d.doc.notice_no)}`].filter(Boolean).join(' · ');
        if (q.appr || q.st >= 3) add('done', 'การอนุมัติ', [q.appr ? `ได้รับอนุมัติเมื่อ ${timeAt(q.appr)}` : 'ได้รับอนุมัติแล้ว', nos].filter(Boolean).join('<br>'));
        else add(q.st === 2 || doc && dep ? 'now' : 'wait', 'การอนุมัติ', q.st === 2 ? unitOpen(q) ? `เรื่องอยู่ที่<b>${esc(unitName(unitOf(q)))}</b> (${UNIT_STEP[q.step][1]})` : 'เจ้าหน้าที่รับเรื่องแล้ว อยู่ระหว่างเสนอขออนุมัติ' : doc && (dep || !ONLINE.pay) ? 'ส่งครบแล้ว เจ้าหน้าที่กำลังตรวจสอบ' : 'เริ่มเมื่อท่านยื่นหนังสือและชำระเงินมัดจำครบ');
      }
      if (d.quote) add('done', 'ใบเสนอราคา', `${baht(d.quote.total)} · ฉบับที่ ${d.quote.no}`, btn('quote', 'print', 'พิมพ์ใบเสนอราคา', 'line'));
      const by = apprDue(q);
      if (d.due.balance > 0 && q.st >= 2 && ONLINE.pay && (q.appr || !(ONLINE.on || unitLive(q)) || q.st === 3)) add('now', q.st === 3 ? 'ชำระส่วนต่าง (ทดลอง)' : 'ชำระส่วนที่เหลือ (ทดลอง)', `<b>${baht(d.due.balance)}</b>${by ? ` ภายใน <b>${thDate(by)}</b>${by < now ? ' <span class="badge bad">พ้นกำหนดแล้ว</span>' : ''}` : ''}`, btn('balance', 'baht', 'ชำระเงิน (ทดลอง)'));
      else if (q.st >= 3 || q.st === 2 && bal && !d.due.balance) add('done', 'ชำระส่วนที่เหลือ', bal ? `${baht(bal.amount)} · ${q.bal ? timeAt(q.bal) : thDate(bal.on)}${bal.trial ? ' (ทดลอง)' : ''}${q.st === 2 ? '<br>เจ้าหน้าที่กำลังตรวจสอบ' : ''}` : 'เจ้าหน้าที่บันทึกว่ารับครบแล้ว');
      else add('wait', 'ชำระส่วนที่เหลือ', `${baht(d.due.balance || termsOf(q).balance)} ภายใน ${RULES.payDays} วันทำการหลังได้รับอนุมัติ`);
      if (d.due.fee > 0 && ONLINE.pay) add('now', 'ชำระค่าธรรมเนียมเลื่อนวันเดินทาง (ทดลอง)', `<b>${baht(d.due.fee)}</b>`, btn('fee', 'baht', 'ชำระเงิน (ทดลอง)'));
      const ready = q.st >= 3 && !unitOpen(q);
      if (ONLINE.on || unitLive(q)) add(ready ? 'done' : 'wait', 'รับใบยืนยันการเดินทาง', ready ? 'พิมพ์หรือบันทึกเป็น PDF ได้' : q.st >= 3 ? `เรื่องอยู่ที่<b>${esc(unitName(unitOf(q)))}</b> (${UNIT_STEP[q.step][1]})` : 'ออกให้เมื่อเจ้าหน้าที่ตรวจสอบว่าชำระครบแล้ว', ready ? btn('confirm', 'print', 'ใบยืนยันการเดินทาง (ตัวอย่าง)') : '');
    }
    const trial = (d.pays || []).map((p, i) => [p, i]).filter(([p]) => p.trial);
    box().hidden = false;
    box().innerHTML = `${head}${L.length ? `<ol class="onsteps">${L.join('')}</ol>` : ''}${asks(q, d, now)}
      ${trial.length ? `<details class="about"><summary><b>รายการชำระเงินทดลอง ${trial.length} รายการ</b></summary><ul class="onpays">${trial.map(([p, i]) => `<li><span>${ONLINE_PAY[p.kind]} <b>${baht(p.amount)}</b><br><span class="small muted">${thDate(p.on)}${p.doc ? ' · ' + esc(p.doc) : ''}</span></span>${p.kind === 'refund' ? '' : `<button type="button" class="btn small line" data-on="receipt:${i}">${ic('print', 16)} พิมพ์หลักฐาน</button>`}</li>`).join('')}</ul></details>` : ''}
      <div id="onSay" role="status">${said?.ref === q.ref ? said.html : ''}</div>`;
  }
  // เรื่องที่ขอ: เลื่อนหรือยกเลิก (เจ้าหน้าที่เป็นผู้ดำเนินการ คิวเดิมยังอยู่จนกว่าจะได้รับคำตอบ)
  const askName = a => a.kind === 'move' ? `ขอเลื่อนเป็น ${thDate(a.date)}${a.back ? ` – ${thDate(a.back)}` : ''}` : 'ขอยกเลิก';
  const canAskMove = q => q.st >= 1 && q.st <= 3 && q.date > iso(today()) && !(q.log || []).some(l => l.move) && termsOf(q).changeBy >= iso(today());
  function asks(q, d, now) {
    if (!ONLINE.on || q.st < 0 || q.st > 3 || q.date <= now) return '';
    const a = (d.asks || [])[0];
    if (q.ask && a && !a.done_at) return say('info', 'clock', `<b>${askName(a)}</b> · ส่งเมื่อ ${timeAt(a.at)} รอเจ้าหน้าที่ตอบ การเช่าเดิมยังคงอยู่จนกว่าจะได้รับคำตอบ<br><button type="button" class="btn small line" data-on="none" style="margin-top:8px">ถอนเรื่องนี้</button>`);
    return `${a && a.ok === false ? say('bad', 'alert', `<b>${askName(a)}: ไม่สามารถดำเนินการได้</b><br>เหตุผลจากเจ้าหน้าที่: ${esc(a.reply)}`) : ''}<div class="actions">${canAskMove(q) ? `<button type="button" class="btn small line" data-on="move">${ic('calendar', 16)} ขอเลื่อนวันเดินทาง</button>` : ''}<button type="button" class="btn small line" data-on="cancel">${ic('x', 16)} ${q.st === 0 ? 'ขอถอนคำขอ' : 'ขอยกเลิกการเช่า'}</button></div>`;
  }

  // ---------- กล่องกรอกข้อมูล ----------
  function dlg(title, body, ok, run) {
    $('#onDlg')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<dialog id="onDlg" aria-labelledby="onDlgH"><h2 id="onDlgH" style="margin-top:0">${title}</h2><form novalidate autocomplete="on">${body}<div id="onRes" role="alert"></div>
      <div class="actions"><button class="btn grad" type="submit">${ok}</button><button type="button" class="btn line" data-shut>ย้อนกลับ</button></div></form></dialog>`);
    const D = $('#onDlg'), f = $('form', D); let busy = false;
    $('[data-shut]', D).onclick = () => D.close();
    D.addEventListener('cancel', e => { if (busy) e.preventDefault(); });   // กำลังส่ง: ไม่ให้ปิดก่อนทราบผล
    D.addEventListener('close', () => D.remove());
    f.onsubmit = async e => {
      e.preventDefault(); if (busy) return;
      const res = $('#onRes', D), b = $('[type=submit]', D), t = b.innerHTML, fail = (m, i) => { res.innerHTML = say('bad', 'alert', esc(m)); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } };
      $$('[aria-invalid]', f).forEach(x => x.removeAttribute('aria-invalid'));
      const job = run(f, fail); if (!job) return;
      busy = true; b.disabled = true; b.innerHTML = '<i class="spin"></i> กำลังบันทึก…';
      const ref = cur.ref;
      try { await call(...job.call); D.close(); said = null; hooks.changed?.(ref); said = { ref, html: say('ok', 'ok', job.done) }; if ($('#onSay')) $('#onSay').innerHTML = said.html; $('#onH')?.focus(); }
      catch (x) { busy = false; b.disabled = false; b.innerHTML = t; fail(friendly(x.message)); if (/ยอดที่ต้องชำระ/.test(x.message)) call('tenant_open').then(() => hooks.changed?.(ref), () => {}); }
    };
    D.showModal(); icons(D); return D;
  }
  function openPay(q, d, kind) {
    const n = d.due[kind], D = dlg(`ชำระ${ONLINE_PAY[kind]} (ทดลอง)`, `${say('', 'alert', '<b>เป็นการจำลองเพื่อการศึกษา ไม่มีการรับเงินจริง</b><br>กรุณาอย่าโอนเงิน และอย่ากรอกเลขบัญชีหรือเลขบัตร')}
      <dl class="chgdl"><dt>เลขอ้างอิง</dt><dd>${esc(q.ref)}</dd><dt>รายการ</dt><dd>${ONLINE_PAY[kind]}</dd><dt>จำนวนเงิน</dt><dd><b>${baht(n)}</b></dd></dl>
      <figure class="onqr"><div class="qr" role="img" aria-label="QR ตัวอย่าง ใช้ชำระเงินไม่ได้"></div><figcaption>QR ตัวอย่าง ใช้ชำระเงินไม่ได้</figcaption></figure>`,
      `${ic('ok')} จำลองการชำระเงิน ${baht(n)}`, () => ({ call: ['tenant_pay', { p_kind: kind, p_amount: n }], done: `บันทึกการชำระ${ONLINE_PAY[kind]} (ทดลอง) ${baht(n)} แล้ว` }));
    drawQR($('.qr', D), `SAMPLE ONLY - NOT A PAYMENT - ${q.ref}`, 132);
  }
  function openSign(q, d) {
    const o = d.doc || {}, v = k => esc(o[k] || ''), C = CARS[q.car];
    dlg('ยื่นหนังสือขอเช่า', `<p class="small">ระบบใช้ข้อมูลจากคำขอ ${esc(q.ref)}: ${esc(C.name)} · ${esc(sName(routeName(q)))} · ${thDate(q.date)} กรุณากรอกส่วนที่เหลือ</p><div class="form one">
      <label>ชื่อผู้ลงนาม <input name="signer" autocomplete="name" maxlength="80" value="${v('signer') || esc(q.name || '')}"></label>
      <label>ตำแหน่ง <span class="hint">(ถ้ามี)</span><input name="title" autocomplete="organization-title" maxlength="80" value="${v('title')}"></label>
      <label>วัตถุประสงค์ <input name="purpose" maxlength="200" value="${v('purpose')}" placeholder="เช่น ทัศนศึกษา สัมมนา จัดเลี้ยง" autocomplete="off"></label>
      <label>เวลาหรือขบวนที่ต้องการ <span class="hint">(ถ้ามี)</span><input name="train" maxlength="120" value="${v('train')}" autocomplete="off"></label>
      <label>เครื่องเสียง อาหาร และอุปกรณ์ที่นำขึ้นรถ <span class="hint">(ถ้ามี)</span><input name="extras" maxlength="200" value="${v('extras')}" autocomplete="off"></label>
      <label>ผู้ใช้เก้าอี้รถเข็นหรือต้องการความช่วยเหลือ (คน) <input name="wheel" type="number" min="0" max="999" inputmode="numeric" value="${+o.wheel || 0}" autocomplete="off"></label></div>
      <p class="small muted">โปรดอย่าระบุเลขบัตรประชาชน ข้อมูลการเงิน หรือข้อมูลสุขภาพ</p>
      <label class="check"><input type="checkbox" name="agree"> <span>ข้าพเจ้ายืนยันว่าข้อมูลถูกต้อง และรับทราบ<a href="info.html#rules" target="_blank" rel="noopener">เงื่อนไขการเช่า</a> <span class="hint">ใช้แทนการลงนามในระบบทดลองนี้เท่านั้น</span></span></label>`,
      `${ic('send')} ยื่นหนังสือ`, (f, fail) => {
        const e = f.elements, t = k => (cleanText(e.namedItem(k).value, 200) || '');
        if (t('signer').length < 2) return fail('กรุณากรอกชื่อผู้ลงนาม', e.namedItem('signer'));
        if (t('purpose').length < 3) return fail('กรุณากรอกวัตถุประสงค์', e.namedItem('purpose'));
        if (!e.namedItem('agree').checked) return fail('กรุณาทำเครื่องหมายยืนยันก่อนยื่นหนังสือ', e.namedItem('agree'));
        return { call: ['tenant_sign', { p: { signer: t('signer'), title: t('title'), purpose: t('purpose'), train: t('train'), extras: t('extras'), wheel: String(Math.max(0, Math.min(999, parseInt(e.namedItem('wheel').value, 10) || 0))), agree: true } }], done: 'ยื่นหนังสือขอเช่าแล้ว เจ้าหน้าที่จะตรวจสอบและแจ้งผลในหน้านี้' };
      });
  }
  const WHY = `<label>เหตุผล <input name="why" maxlength="200" autocomplete="off"></label>`;
  function openCancel(q, d) {
    const T = termsOf(q), got = (d.pays || []).reduce((s, p) => s + (p.kind === 'refund' ? -p.amount : p.kind === 'fee' ? 0 : p.amount), 0), late = T.cancelBy < iso(today()), fee = q.st === 0 ? 0 : late ? got : Math.min(got, T.fee);
    dlg(q.st === 0 ? 'ขอถอนคำขอ' : 'ขอยกเลิกการเช่า', `${q.st === 0 ? `<p>เจ้าหน้าที่ยังไม่ได้ยืนยันคิว จึงไม่มีค่าธรรมเนียม${got ? ` ระบบจะบันทึกคืนเงินทดลอง <b>${baht(got)}</b> เต็มจำนวน` : ''}</p>`
      : `<dl class="chgdl"><dt>ชำระไว้แล้ว</dt><dd>${baht(got)}</dd><dt>ค่าธรรมเนียมโดยประมาณ</dt><dd>${baht(fee)}</dd><dt>เงินคืนโดยประมาณ</dt><dd><b>${baht(got - fee)}</b></dd></dl><p class="small muted">${late ? `พ้นกำหนดยกเลิกแบบคืนเงิน (${thDate(T.cancelBy)}) แล้ว` : `คิดตามเงื่อนไขเมื่อแจ้งภายใน ${thDate(T.cancelBy)}`} · เจ้าหน้าที่เป็นผู้ยืนยันยอดสุดท้าย</p>`}${WHY}`,
      `${ic('send')} ส่งเรื่องให้เจ้าหน้าที่`, (f, fail) => { const w = cleanText(f.elements.why.value, 200) || ''; return w.length < 3 ? fail('กรุณาระบุเหตุผลอย่างน้อย 3 ตัวอักษร', f.elements.why) : { call: ['tenant_ask', { p_kind: 'cancel', p_why: w }], done: 'ส่งเรื่องให้เจ้าหน้าที่แล้ว การเช่าเดิมยังคงอยู่จนกว่าจะได้รับคำตอบ' }; });
  }
  function openMove(q) {   // ใช้เครื่องมือตรวจวันใหม่ของหน้าติดตามสถานะ (track.js)
    const D = dlg('ขอเลื่อนวันเดินทาง', `${hooks.chg.form(q)}${WHY}`, `${ic('send')} ส่งเรื่องให้เจ้าหน้าที่`, (f, fail) => {
      const c = hooks.chg.pick(q), w = cleanText(f.elements.why.value, 200) || '', dEl = $('#chgDate');
      if (!c || !c.ok || c.nd <= iso(today())) return fail(c?.err || 'กรุณาเลือกวันใหม่ ตั้งแต่วันพรุ่งนี้เป็นต้นไป', dEl);
      if (freeSpan(q.car, c.nd, c.back || c.nd, q.ref).left <= 0) return fail('วันที่เลือกไม่มีรถว่าง กรุณาเลือกวันอื่น', dEl);
      if (w.length < 3) return fail('กรุณาระบุเหตุผลอย่างน้อย 3 ตัวอักษร', f.elements.why);
      return { call: ['tenant_ask', { p_kind: 'move', p_why: w, p_date: c.nd, p_back: c.back && c.back !== c.nd ? c.back : null }], done: 'ส่งเรื่องให้เจ้าหน้าที่แล้ว การเช่าเดิมยังคงอยู่จนกว่าจะได้รับคำตอบ' };
    });
    D.addEventListener('input', e => { if (e.target.id === 'chgDate') hooks.chg.set(q, e.target.value, true); else if (e.target.id === 'chgBack') hooks.chg.draw(q); });
    D.addEventListener('click', e => { const n = e.target.closest('[data-newdate]'); if (n) { hooks.chg.set(q, n.dataset.newdate); $('#chgDate').focus(); } });
    hooks.chg.draw(q);
  }
  function print(q, html, name) { const x = document.createElement('div'); x.innerHTML = html; const qr = $('.qr', x); if (qr) drawQR(qr, trackLink(q.ref)); printEl(x.firstElementChild, name, q.ref); }
  document.addEventListener('click', async e => {
    const b = e.target.closest('#online [data-on]'); if (!b || !cur) return;
    const [k, i] = b.dataset.on.split(':'), q = findRef(cur.ref) || cur, d = mem.get(q.ref)?.d;
    if (k === 'reload') return draw(q);
    if (!d) return;
    if (['deposit', 'balance', 'fee'].includes(k)) return openPay(q, d, k);
    if (k === 'sign') return openSign(q, d);
    if (k === 'cancel') return openCancel(q, d);
    if (k === 'move') return openMove(q);
    if (k === 'letter') return print(q, letterHTML(q, d.doc), 'หนังสือขอเช่า');
    if (k === 'confirm') return print(q, confirmHTML(q, d.doc), 'ใบยืนยันการเดินทาง (ตัวอย่าง)');
    if (k === 'quote') return print(q, quoteDoc(q, d.quote), 'ใบเสนอราคา (ตัวอย่าง)');
    if (k === 'receipt') return print(q, receiptHTML(q, d.pays[+i]), 'หลักฐานการชำระเงินทดลอง');
    if (k === 'none') { b.disabled = true; try { await call('tenant_ask', { p_kind: 'none' }); hooks.changed?.(q.ref); toast('ถอนเรื่องแล้ว'); } catch (x) { b.disabled = false; toast(friendly(x.message), true); } }
  });
  return { draw, use: h => { hooks = h; }, quiet: () => Date.now() < quietTill, forget: () => { mem.clear(); said = null; draw(null); } };
})();
