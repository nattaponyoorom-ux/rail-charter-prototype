// หน้าติดตามสถานะ
{ const r = new URLSearchParams(location.search).get('ref'); if (r) sbWant.add(normRef(r)); }   // เลขจากลิงก์หรือ QR: อ่านพร้อมการโหลดครั้งแรก
boot('track.html', () => {
  const f = $('#f');
  const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

  // กำหนดที่เจ้าหน้าที่จะตอบ: ยังไม่ถึง = บอกวัน · พ้นกำหนด = ชวนโทร · ไม่ทราบเวลาส่ง = บอกจำนวนวันทำการ · ปิดเป้าหมาย = ไม่แสดง
  const replyLine = q => {
    if (!RULES.replyDays) return '';
    const by = replyBy(q);
    if (!by) return ` · ปกติเจ้าหน้าที่ตอบภายใน ${RULES.replyDays} วันทำการ`;
    return replyLate(q) ? ` <span class="badge bad">พ้นกำหนดตอบ (${thDate(iso(by))})</span> หากยังไม่มีการติดต่อ กรุณาโทรศัพท์สอบถาม ${officeTel()}`
      : ` · เจ้าหน้าที่จะตอบภายใน <b>${thDate(iso(by))}</b>`;
  };

  // ---------- ขั้นต่อไปของผู้เช่า (ตามสถานะ กำหนดเวลาจาก RULES) ----------
  function nextSteps(q) {
    const box = $('#next');
    box.hidden = !q || !(q.st >= 0 && q.st < 4);
    if (box.hidden) { box.dataset.sig = ''; return; }
    // ไม่วาดซ้ำถ้าไม่มีอะไรเปลี่ยน (อัปเดตสดแล้วไม่ล้างวันใหม่ที่ผู้เช่ากำลังเลือก) · ผลตรวจคิวของวันใหม่ยังคำนวณใหม่เสมอ
    const now = iso(today()), spot = q.st === 0 && q.pub && q.date > now ? queueSpot(q) : null, alts = spot?.full ? nearbyFree(q.car, q.date, nights(q), q.ref) : [];
    const sig = [JSON.stringify(ONLINE), q.dep, q.doc, q.appr, q.bal, JSON.stringify(spot), q.wait, alts, q.ref, q.st, q.pub, q.at, q.date, q.back, q.price, q.car, q.trip, q.stn, q.ori, iso(today()), JSON.stringify(RULES)].join('|');
    if (box.dataset.sig === sig) { drawChg(q); return; }
    box.dataset.sig = sig;
    const T = termsOf(q), due = T.due, deposit = T.deposit, cancelBy = T.cancelBy, fee = T.fee;
    const left = d => { const n = Math.round((toDate(d) - today()) / 864e5); return n === 0 ? 'ภายในวันนี้' : n === 1 ? 'เหลือ 1 วัน' : `เหลือ ${n} วัน`; };
    const call = `โทร. ${officeTel()}`;
    const items = [];
    if (lastDay(q) < now && q.st === 3) items.push('การเดินทางสิ้นสุดแล้ว อยู่ระหว่างรอเจ้าหน้าที่ปิดงาน จากนั้นท่านสามารถประเมินความพึงพอใจได้ในหน้านี้');
    else if (lastDay(q) < now) items.push(`พ้นวันเดินทางตามคำขอแล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
    else if (q.date < now && q.st >= 3) items.push('อยู่ระหว่างการเดินทางตามคำขอ หากมีเหตุขัดข้อง กรุณาโทรศัพท์แจ้งเจ้าหน้าที่ ' + officeTel());
    else if (q.date < now) items.push(`พ้นวันเดินทางตามคำขอแล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
    else if (q.st < 2) {
      if (!q.pub && q.st === 0) items.push(`${canResend(q) ? 'กดปุ่ม “ส่งคำขออีกครั้ง” ด้านบน หรือ' : ''}โทรศัพท์แจ้งเลขอ้างอิงแก่เจ้าหน้าที่ ${officeTel()}`);
      else if (spot?.full) {   // รถเต็มแล้ว: คิวสำรองเรียงตามเวลาที่ส่ง ผู้เช่าแจ้งเจ้าหน้าที่ว่าจะรอหรือเปลี่ยนวัน
        items.push(`<b>ขณะนี้รถ${freeSpan(q.car, q.date, lastDay(q), q.ref).closed ? 'ปิดให้บริการ' : 'เต็ม'}ในวันที่ท่านขอ คำขอนี้อยู่ในคิวสำรอง ลำดับที่ ${spot.no}</b> เมื่อมีรถว่าง เจ้าหน้าที่จะติดต่อ${ONLINE.pay ? 'ตามลำดับการพิจารณา' : 'ตามลำดับเวลาที่ส่งคำขอ'}`);
        items.push(q.wait ? `เจ้าหน้าที่บันทึกแล้วว่าท่านขอรอคิวสำรอง เมื่อได้รับการติดต่อ กรุณาตอบกลับภายใน <b>${RULES.offerDays} วันทำการ</b>` : `หากประสงค์จะรอคิวสำรองหรือเปลี่ยนวันเดินทาง กรุณาโทรศัพท์แจ้งเจ้าหน้าที่ ${officeTel()}`);
        if (alts.length) items.push(`วันที่ใกล้เคียงที่ยังว่าง: <b>${alts.map(d => thDate(d)).join(', ')}</b>`);
      } else if (q.st === 0) {
        items.push(q.wait ? 'ขณะนี้มีรถว่างในวันที่ท่านขอแล้ว เจ้าหน้าที่จะติดต่อท่านตามลำดับคิวสำรอง' : `รอเจ้าหน้าที่ยืนยันคิว ระบบจะสำรองรถให้เมื่อยืนยันแล้ว${replyLine(q)}`);
        if (spot?.total > 1) items.push(`มีผู้ขอรถประเภทเดียวกันในวันเดินทางของท่าน คำขอของท่านเป็น<b>ลำดับที่ ${spot.no} จาก ${spot.total}</b> เจ้าหน้าที่พิจารณา${orderText()}`);
        if (ONLINE.pay && !q.dep && q.pub) items.push('ชำระเงินมัดจำแบบทดลองได้ในหัวข้อ “ดำเนินการออนไลน์” ด้านล่าง');
      }
      if (q.st === 0) {   // ยังไม่ยืนยัน: บอกกำหนดไว้ล่วงหน้า แต่ไม่สั่งให้ยื่นตอนนี้
        if (q.pub && due < now) items.push(`พ้นกำหนดยื่นหนังสือ (${thDate(due)}) แล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
        else if (q.pub) { items.push(ONLINE.on ? `หลังเจ้าหน้าที่ยืนยันคิวแล้ว ท่านยื่นหนังสือขอเช่าในหน้านี้ได้ทันที ภายใน <b>${thDate(due)}</b>` : `หลังเจ้าหน้าที่ยืนยันคิวแล้ว จึงยื่นหนังสือขอเช่าพร้อมเงินมัดจำ <b>${baht(deposit)}</b> ภายใน <b>${thDate(due)}</b> ที่ ${esc(SITE.office)}`); if (tightDate(q)) items.push(tightText(q)); }
      } else if (ONLINE.on && q.doc && (q.dep || !ONLINE.pay)) items.push('ท่านส่งหนังสือและชำระเงินมัดจำครบแล้ว รอเจ้าหน้าที่ตรวจสอบ');
      else if (ONLINE.on) items.push(due >= now ? `ยื่นหนังสือขอเช่าและชำระเงินมัดจำ <b>${baht(deposit)}</b> ในหัวข้อ “ดำเนินการออนไลน์” ด้านล่าง ภายใน <b>${thDate(due)}</b> <span class="badge warn">${left(due)}</span>` : `พ้นกำหนดยื่นหนังสือ (${thDate(due)}) แล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
      else items.push(due >= now
        ? `ยื่นหนังสือขอเช่าพร้อมเงินมัดจำ <b>${baht(deposit)}</b> ภายใน <b>${thDate(due)}</b> <span class="badge warn">${left(due)}</span>`
        : `พ้นกำหนดยื่นหนังสือ (${thDate(due)}) แล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
      if (q.st === 1 && due >= now && !ONLINE.on) items.push(`ยื่นที่ ${esc(SITE.office)} · พิมพ์ร่างหนังสือได้จากปุ่มใต้ใบประเมิน`);
    } else if (q.st === 2) {
      items.push(q.appr ? 'การเช่าได้รับอนุมัติแล้ว' : 'รอผลการอนุมัติจากการรถไฟฯ');
      items.push(T.balance <= 0 ? (T.balance < 0 ? `ชำระไว้เกิน <b>${baht(-T.balance)}</b> เจ้าหน้าที่จะติดต่อเพื่อคืนเงิน` : 'ไม่มียอดค้างชำระ') : q.bal ? 'ท่านชำระส่วนที่เหลือแล้ว รอเจ้าหน้าที่ตรวจสอบ' : q.appr ? `ชำระค่าเช่าส่วนที่เหลือ <b>${baht(T.balance)}</b> ภายใน <b>${thDate(apprDue(q))}</b> <span class="badge warn">${left(apprDue(q))}</span>` : `เมื่อได้รับอนุมัติ ชำระค่าเช่าส่วนที่เหลือ <b>${baht(T.balance)}</b> ภายในเวลา <b>${RULES.payDays} วันทำการ</b> มิฉะนั้นจะยกเลิกการเช่าและริบเงินมัดจำ`);
    } else {
      items.push(q.date === now ? 'วันนี้เป็นวันเดินทาง ขอให้เดินทางปลอดภัย' : `ชำระครบแล้ว เตรียมเดินทางวันที่ <b>${thDate(q.date)}</b> <span class="badge ok">${left(q.date)}</span>`);
      if (lastDay(q) !== q.date && !CARS[q.car].daily) items.push(`รถรอรับกลับที่ปลายทางไม่คิดค่าบริการสำหรับช่วงไม่เกิน ${RULES.waitHours} ชั่วโมง เกินจากนั้นมีค่าเสียประโยชน์รอคอย`);
    }
    if (q.st >= 1 && q.date >= now) items.push(cancelBy >= now
      ? `หากต้องการยกเลิก แจ้งภายใน ${thDate(cancelBy)} ค่าธรรมเนียมประมาณ <b>${baht(fee)}</b> (${RULES.cancelPct}% ของค่าเช่า ไม่ต่ำกว่า ${baht(RULES.cancelMin)}) พ้นกำหนดจะไม่คืนค่าเช่า`
      : 'พ้นกำหนดยกเลิกแบบคืนเงินแล้ว');
    // ยื่นหนังสือแล้ว (สถานะ 2–3) และยังไม่ถึงวันเดินทาง: มีร่างหนังสือขอเลื่อน/ยกเลิกให้พิมพ์ (ข้อ 44)
    const open = box.querySelector('.amend')?.open, ckOpen = box.querySelector('.ckbox')?.open;   // อัปเดตสดแล้วไม่หุบกล่องที่เปิดอ่านอยู่
    const changeBy = toDate(T.changeBy), canChange = T.changeBy >= now;
    const amend = q.st >= 2 && q.date >= now && !ONLINE.on ? `<details class="about amend"${open ? ' open' : ''}><summary><b>การเลื่อนหรือยกเลิกการเดินทาง</b></summary>
      <p>${canChange
        ? `เลื่อนหรือเปลี่ยนได้ 1 ครั้ง แจ้งเป็นหนังสือภายใน <b>${thDate(iso(changeBy))}</b> ค่าธรรมเนียม <b>${baht(RULES.changeFee)}</b> ต่อคัน`
        : `พ้นกำหนดขอเลื่อนแล้ว กรุณาปรึกษาเจ้าหน้าที่ ${call}`}</p>
      ${canChange ? chgForm(q) : ''}
      <div class="actions">${canChange ? `<button type="button" class="btn line small" data-amend="change">${ic('print')} พิมพ์หนังสือขอเลื่อน</button>` : ''}
        <button type="button" class="btn line small" data-amend="cancel">${ic('print')} พิมพ์หนังสือขอยกเลิก</button></div></details>` : '';
    box.onclick = e => {
      const n = e.target.closest('[data-newdate]');
      if (n) { setChg(q, n.dataset.newdate); return $('#chgDate')?.focus(); }
      if (e.target.closest('[data-ck]')) return printEl($('.checkdoc', box), 'รายการตรวจของหัวหน้าคณะ', q.ref);
      const b = e.target.closest('[data-amend]'); if (!b) return;
      const c = b.dataset.amend === 'change' ? chgPick(q) : null;   // เลือกวันใหม่ไว้แล้ว = เติมวันในหนังสือให้
      const d = document.createElement('div'); d.innerHTML = amendHTML(q, b.dataset.amend, c && c.ok ? { date: c.nd, back: c.back } : {});
      printEl(d.firstElementChild, b.dataset.amend === 'change' ? 'หนังสือขอเปลี่ยนแปลงการเดินทาง' : 'หนังสือขอยกเลิกการเช่า', q.ref);
    };
    box.oninput = e => {
      if (e.target.id === 'chgDate') setChg(q, e.target.value, true);
      else if (e.target.id === 'chgBack') drawChg(q);
    };
    box.innerHTML = `<h2 id="nextH" style="margin-top:0;font-size:1.15rem">ขั้นตอนต่อไปของท่าน</h2>
      <ul style="margin:0;padding-left:1.2em">${items.map(t => `<li style="margin-bottom:6px">${t}</li>`).join('')}</ul>${amend}${q.st >= 1 && q.date >= now ? `<details class="about ckbox"${ckOpen ? ' open' : ''}><summary><b>รายการตรวจของหัวหน้าคณะ</b></summary>${checklistHTML(q)}<div class="actions"><button type="button" class="btn line small" data-ck>${ic('print')} พิมพ์รายการตรวจ</button></div></details>` : ''}
      <p class="small muted" style="margin-bottom:0"><a href="info.html#rules">อ่านเงื่อนไขทั้งหมด</a></p>`;
    drawChg(q);
  }

  // ---------- ตรวจสอบวันใหม่ก่อนพิมพ์หนังสือขอเลื่อน: ว่างไหม ราคาต่างเท่าไร (เจ้าหน้าที่เป็นผู้ยืนยัน) ----------
  const chgForm = q => `<div class="chg" id="chg" role="group" aria-labelledby="chgH">
      <h3 id="chgH">${ONLINE.on ? 'เลือกวันใหม่' : 'ตรวจสอบวันใหม่ก่อนพิมพ์หนังสือ'}</h3>
      <p class="small muted">ตรวจสอบว่าวันใหม่ว่างหรือไม่และราคาต่างจากเดิมเท่าใด · เครื่องมือนี้เปลี่ยนได้เฉพาะวัน (หากต้องการเปลี่ยนสถานีด้วย ${ONLINE.on ? 'กรุณาโทรศัพท์ปรึกษาเจ้าหน้าที่' : 'ให้ระบุเพิ่มเติมในหนังสือหรือโทรศัพท์ปรึกษาเจ้าหน้าที่'})</p>
      <div class="form">
        <label>${q.trip ? 'วันเดินทางไปใหม่' : 'วันเดินทางใหม่'} <input type="date" id="chgDate" min="${iso(today())}"></label>
        ${q.trip ? `<label>วันเดินทางกลับใหม่ <input type="date" id="chgBack" min="${iso(today())}"></label>` : ''}
      </div>
      <div id="chgOut" class="chgout" role="status" aria-live="polite"></div></div>`;
  // ตั้งวันใหม่ (ไป-กลับ: วันกลับเลื่อนตามให้จำนวนคืนเท่าเดิม) แล้ววาดผล
  function setChg(q, nd, typed) {
    const dEl = $('#chgDate'), bEl = $('#chgBack'); if (!dEl) return;
    if (!typed) dEl.value = nd;
    if (bEl && nd) bEl.value = iso(addDays(toDate(nd), nights(q)));
    drawChg(q);
  }
  // วันใหม่ที่เลือกไว้ + ตรวจเบื้องต้น (ok = ใช้เติมในหนังสือได้)
  function chgPick(q) {
    const dEl = $('#chgDate'); if (!dEl || !dEl.value) return null;
    const nd = dEl.value, bEl = $('#chgBack'), back = q.trip ? (bEl?.value || nd) : '';
    const len = q.trip ? Math.round((toDate(back) - toDate(nd)) / 864e5) : 0;
    const err = isNaN(toDate(nd)) ? 'วันที่ไม่ถูกต้อง' : nd < iso(today()) ? 'กรุณาเลือกวันที่ตั้งแต่วันนี้เป็นต้นไป'
      : q.trip && back < nd ? 'วันเดินทางกลับต้องไม่ก่อนวันเดินทางไป' : len > MAX_TRIP_DAYS ? `วันกลับห่างจากวันไปได้ไม่เกิน ${MAX_TRIP_DAYS} วัน`
      : nd === q.date && (!q.trip || back === (q.back || q.date)) ? 'เป็นวันเดิมของคำขอนี้' : '';
    return { nd, back, len, err, ok: !err };
  }
  function drawChg(q) {
    const out = $('#chgOut'); if (!out) return;
    const c = chgPick(q);
    if (!c) { out.innerHTML = '<p class="small muted">กรุณาเลือกวันใหม่ เพื่อตรวจสอบว่าว่างหรือไม่และราคาต่างจากเดิมเท่าใด</p>'; return; }
    if (c.err) { out.innerHTML = note(c.err === 'เป็นวันเดิมของคำขอนี้' ? '' : 'bad', c.err === 'เป็นวันเดิมของคำขอนี้' ? 'help' : 'alert', esc(c.err)); return; }
    const want = { ...q, date: c.nd, back: q.trip ? c.back : undefined };
    const price = priceOf(want), span = freeSpan(q.car, c.nd, lastDay(want), q.ref);   // ไม่นับคิวของคำขอนี้เอง
    const when = q.trip ? `${thDate(c.nd)} – ${thDate(c.back)}` : thDate(c.nd);
    const offline = lastSync.source === 'sberr', soon = toDate(c.nd) < firstBookable();
    const rows = [];
    rows.push(['วันใหม่', when]);
    rows.push(['คิว', span.left > 0
      ? `<b>ว่าง</b> เหลือ ${span.left} ${esc(CARS[q.car].unit)}${offline ? ' <span class="small muted">(ยังตรวจสอบข้อมูลล่าสุดไม่ได้)</span>' : ` <span class="small muted">(ตรวจเมื่อ ${nowText()})</span>`}`
      : `<b>${span.closed ? 'ปิดให้เช่า' : 'เต็ม'}</b> วันที่ ${thDate(span.day)}`]);
    rows.push(['ค่าเช่าตามอัตราของวันใหม่', price == null ? 'ยังไม่มีอัตราในเว็บไซต์ กรุณาสอบถามเจ้าหน้าที่'
      : `ประมาณ <b>${baht(price)}</b> (เดิม ${baht(q.price)}${price === q.price ? ' · เท่าเดิม' : ` · ${price > q.price ? 'เพิ่มขึ้น' : 'ลดลง'} ${baht(Math.abs(price - q.price))}`})`]);
    rows.push(['ค่าธรรมเนียมเปลี่ยนแปลง', `<b>${baht(RULES.changeFee)}</b> ต่อคัน`]);
    let alt = '';
    if (span.left <= 0) {
      const near = nearbyFree(q.car, c.nd, c.len, q.ref);
      alt = near.length ? `<p style="margin:10px 0 0">วันที่ว่างใกล้เคียง: ${near.map(d => `<button type="button" class="btn small soft" data-newdate="${d}">${thDate(d)}</button>`).join(' ')}</p>` : '<p style="margin:10px 0 0">ช่วงนี้ไม่มีวันว่างใกล้เคียง กรุณาโทรศัพท์ปรึกษาเจ้าหน้าที่</p>';
    }
    out.innerHTML = `<div class="note ${span.left > 0 && !offline ? 'ok' : 'bad'}">${ic(span.left > 0 && !offline ? 'ok' : 'alert')}<div>
      <dl class="chgdl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${alt}
      ${soon ? `<p class="small" style="margin:8px 0 0"><b>หมายเหตุ:</b> วันใหม่ใกล้กว่า ${RULES.leadWorkdays} วันทำการนับจากวันนี้ เจ้าหน้าที่อาจดำเนินการไม่ทัน กรุณาโทรศัพท์ปรึกษาเจ้าหน้าที่</p>` : ''}
      <p class="small muted" style="margin:8px 0 0">เป็นข้อมูลเบื้องต้น เจ้าหน้าที่เป็นผู้พิจารณาและยืนยันวันใหม่ คิวเดิมยังใช้ได้จนกว่าจะได้รับการยืนยัน${ONLINE.on ? '' : ' · ปุ่ม "พิมพ์หนังสือขอเลื่อน" จะระบุวันใหม่ลงในหนังสือ'}</p></div></div>`;
  }

  // ---------- คำขอที่ส่งจากเครื่องนี้ ----------
  function drawMine() {
    const refs = mineRefs();
    $('#mine').hidden = !refs.length;
    $('#mineList').innerHTML = refs.map(ref => {
      const q = findRef(ref);
      return `<li><button type="button" data-ref="${ref}"${ref === shown ? ' aria-current="true"' : ''}>
        <span><b>${ref}</b>${q ? `<br><span class="small muted">${esc(routeName(q))} · ${thDate(q.date)}</span>` : ''}</span>
        ${q ? badge(q.st) : `<span class="badge muted">${lastSync.source === 'sberr' ? 'ยังตรวจสอบไม่ได้' : 'ไม่พบในคิว'}</span>`}</button></li>`;
    }).join('');
  }
  $('#mineList').onclick = async e => {
    const b = e.target.closest('[data-ref]'); if (!b) return;
    await lookup(b.dataset.ref);
    $('#msg').scrollIntoView({ block: 'start' });
  };
  $('#msg').addEventListener('click', e => { if (e.target.closest('[data-again]')) lookup(shown); });
  $('#mineClear').onclick = () => {
    if (!confirm('ต้องการล้างรายการคำขอ ชื่อ หมายเลขโทรศัพท์ และการสนทนากับเจ้าหน้าที่ออกจากเครื่องนี้หรือไม่ คำขอที่ส่งแล้วยังคงอยู่ตามเดิม แต่จะไม่สามารถอ่านคำตอบในการสนทนาเดิมจากเครื่องนี้ได้อีก' + unsentWarn())) return;
    forgetMine(); Online.forget(); shown = null; $('#result').hidden = true; $('#guide').hidden = false; $('#msg').innerHTML = ''; rateBox(null); nextSteps(null); drawMine(); toast('ล้างรายการจากเครื่องนี้แล้ว');
  };

  let sent = { ref: '', until: 0 };   // คำขอที่กำลังส่งซ้ำ: เหตุการณ์สดของรายการนี้ไม่ต้องแจ้งซ้ำ จนถึง 10 วินาทีหลังส่งสำเร็จ
  // คำขอที่ส่งไม่สำเร็จ: ส่งซ้ำจากหน้านี้ได้ด้วยเลขอ้างอิงเดิม (ฐานข้อมูลรับซ้ำไม่ได้ จึงไม่เกิด 2 รายการ)
  const canResend = q => SB_ON && !q.pub && q.st === 0 && !!q.name && !!q.phone && q.date > iso(today());
  $('#msg').addEventListener('click', async e => {
    const b = e.target.closest('[data-resend]'), q = b && findRef(shown); if (!q) return;
    b.disabled = true; b.textContent = 'กำลังส่ง…';
    try {
      sent = { ref: q.ref, until: Infinity };
      await sbSubmit(q); sent.until = Date.now() + 10000;
      const l = load(), x = l.find(r => r.ref === q.ref); if (x) { x.pub = true; save(l); }
      if (shown === q.ref) show(q.ref); else drawMine();
      toast('ส่งคำขอให้เจ้าหน้าที่แล้ว');
    } catch (err) {
      sent = { ref: '', until: 0 };
      if (shown !== q.ref || !$('#resendRes')) return toast(`ส่งคำขอ ${q.ref} ไม่สำเร็จ กรุณาลองอีกครั้ง`, true);
      b.disabled = false; b.innerHTML = `${ic('send')} ส่งคำขออีกครั้ง`;
      $('#resendRes').innerHTML = `<br>${esc(sbErr(err))} หากส่งไม่ได้ กรุณาโทรศัพท์ติดต่อ ${officeTel()} หรือ<a href="${esc(repeatLink(q))}">สร้างคำขอใหม่</a>`;
    }
  });

  function show(ref) {
    const q = findRef(ref);
    seenRef = q ? q.ref : null; seenSt = q ? q.st : undefined;
    $('#result').hidden = !q;
    $('#guide').hidden = !!q;   // มีผลแสดงแล้ว ไม่ต้องโชว์วิธีใช้
    rateBox(q);
    nextSteps(q);
    Online.draw(q || null);
    drawMine();
    if (!q && lastSync.source === 'sberr') {
      $('#msg').innerHTML = note('bad', 'alert', `ติดต่อฐานข้อมูลไม่ได้ จึงยังตรวจสอบไม่ได้ว่ามีคำขอ <b>${esc(ref)}</b> หรือไม่ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง
        <br><button type="button" class="btn small soft" data-again>${ic('refresh')} ลองอีกครั้ง</button>`);
      return;
    }
    if (!q) {
      $('#msg').innerHTML = note('bad', 'alert', `ไม่พบเลขอ้างอิง <b>${esc(ref)}</b> ในระบบ กรุณาตรวจสอบเลขอีกครั้ง หากเพิ่งส่งคำขอ ให้ตรวจสอบจากเครื่องที่ใช้ส่งว่าส่งสำเร็จหรือไม่ หรือโทรศัพท์ติดต่อ ${officeTel()}`);
      return;
    }
    $('#msg').innerHTML = q.st < 0
      ? note('bad', 'alert', `คำขอนี้ถูก <b>${statusName(q.st)}</b> กรุณาติดต่อเจ้าหน้าที่หากมีข้อสงสัย`)
      : q.pub && lastSync.source === 'sberr' ? note('', 'alert', `ติดต่อฐานข้อมูลไม่ได้ ข้อมูลด้านล่างเป็นสถานะที่บันทึกไว้ในเครื่องนี้ ซึ่งอาจไม่เป็นปัจจุบัน<br><button type="button" class="btn small soft" data-again>${ic('refresh')} ลองอีกครั้ง</button>`)
      : q.pub ? note('ok', 'ok', `พบคำขอ <b>${q.ref}</b> · สถานะ: <b>${statusName(q.st)}</b>`)
      : note('', 'help', `คำขอนี้ยังอยู่ในเครื่องนี้เท่านั้น เจ้าหน้าที่ยังไม่ได้รับคำขอ ${canResend(q) ? `<br><button type="button" class="btn grad" data-resend style="margin-top:10px">${ic('send')} ส่งคำขออีกครั้ง</button><span id="resendRes" role="alert"></span>` : `กรุณาโทรศัพท์แจ้งเลขอ้างอิงแก่เจ้าหน้าที่ ${officeTel()}`}`);
    const letterFirst = q.st >= 0 && q.st < 2 && !ONLINE.on;
    $('#quote').innerHTML = quoteHTML(q) + `<div class="actions">
      ${q.st >= 0 && !ONLINE.on ? `<button class="btn ${letterFirst ? 'grad' : 'line'}" id="printLetter">${ic('file')} พิมพ์ร่างหนังสือขอเช่า</button>` : ''}
      <button class="btn ${letterFirst ? 'line' : 'grad'}" id="print">${ic('print')} พิมพ์ใบประเมิน</button>
      ${q.st >= 0 && q.st < 4 ? `<a class="btn line" id="shareLine" href="https://line.me/R/msg/text/" target="_blank" rel="noopener">${ic('send')} ส่งสรุปทาง LINE</a>` : ''}</div>
      <details class="req-more"><summary>เพิ่มเติม</summary><div class="actions" style="margin-top:8px">
      ${q.st >= 0 && q.st < 4 && lastDay(q) >= iso(today()) ? `<button class="btn line" id="addCal">${ic('calendar')} เพิ่มลงปฏิทิน</button>` : ''}
      ${q.st >= 0 && q.st < 4 ? `<button class="btn line" id="shareCopy">${ic('copy')} คัดลอกสรุปการเดินทาง</button>` : ''}
      <a class="btn line" id="again" href="${esc(repeatLink(q))}">${ic('refresh')} เช่าเส้นทางนี้อีกครั้ง</a></div></details>
      <div id="letterBox" hidden>${letterHTML(q)}</div>`;
    drawQR($('#quote .qr'), trackLink(q.ref));
    $('#print').onclick = () => printEl($('#quote .quote'), 'ใบประเมินราคาเบื้องต้น', q.ref);
    if ($('#addCal')) $('#addCal').onclick = () => saveIcs(q);
    if ($('#shareCopy')) {
      $('#shareCopy').onclick = async () => {
        const text = tripSummary(q);
        try { await navigator.clipboard.writeText(text); copied($('#shareCopy'), 'คัดลอกแล้ว'); }
        catch { prompt('โปรดคัดลอกข้อความนี้', text); }
      };
      $('#shareLine').onclick = e => { e.currentTarget.href = 'https://line.me/R/msg/text/?' + encodeURIComponent(tripSummary(q)); };
    }
    if ($('#printLetter')) $('#printLetter').onclick = () => printEl($('#letterBox .letter'), 'ร่างหนังสือขอเช่า', q.ref);
    $('#syncNote').textContent = lastSync.source === 'live' ? 'ข้อมูลล่าสุด · แสดงเมื่อ ' + nowText()
      : lastSync.source === 'sberr' ? 'ติดต่อฐานข้อมูลไม่ได้ สถานะอาจไม่เป็นปัจจุบัน' : 'ปรับปรุงเมื่อ ' + lastSync.time;
    $('#steps').innerHTML = FLOW.map((s, i) =>
      q.st > i || q.st === FLOW.length - 1 ? `<li class="done">${s}<span class="sr"> (เสร็จสิ้นแล้ว)</span></li>` : q.st === i ? `<li class="now" aria-current="step">${s}</li>` : `<li>${s}</li>`).join('');   // สีบอกอย่างเดียวไม่พอ โปรแกรมอ่านหน้าจอต้องรู้ด้วย
    $('#log').innerHTML = '<ul style="margin:0;padding-left:1.2em">' + (q.log || []).map(l => `<li style="margin-bottom:12px">${esc(l.t)} · ${logText(l)}<br><span class="small muted">${esc(l.by)}</span></li>`).join('') + '</ul>';
  }

  // ---------- ประเมินความพึงพอใจ (เดินทางเสร็จสิ้นแล้ว · Supabase · ครั้งเดียวต่อคำขอ) ----------
  let rateFor = null;   // เลขอ้างอิงที่แสดงแบบประเมินอยู่ (อัปเดตสดไม่ล้างคำตอบที่กำลังกรอก)
  const rateHead = `<h3 style="margin-top:0">${ic('star')} ประเมินความพึงพอใจ</h3>`;
  const thanks = (play = false) => `${rateHead}<div class="okwrap">${okBurst(play)}</div><p class="note ok">${ic('ok')}<span>ขอขอบคุณที่ร่วมประเมิน ความคิดเห็นของท่านเป็นประโยชน์ต่อการปรับปรุงบริการ</span></p>`;
  const starRow = (name, label) => `<fieldset class="rstars"><legend>${esc(label)}</legend><div>${[1, 2, 3, 4, 5].map(n =>
    `<label title="${n} ${RATING_WORDS[n]}"><input type="radio" name="${name}" value="${n}" required aria-label="${esc(label)} ${n} ${RATING_WORDS[n]}"><span class="star" aria-hidden="true">★</span></label>`).join('')}
    <span class="rword" aria-hidden="true"></span></div></fieldset>`;
  // ข้อความผิดพลาดที่ผู้เช่าเห็น: ใช้เฉพาะข้อความไทยที่เขียนให้คนอ่าน ศัพท์ฐานข้อมูล/ข้อความเจ้าหน้าที่ใช้ข้อความกลางแทน
  const friendly = m => { m = String(m || ''); return /[ก-๙]/.test(m) && !/schema\.sql|SUPABASE|ไม่มีสิทธิ์เจ้าหน้าที่/i.test(m) ? m : 'ระบบขัดข้องชั่วคราว กรุณาลองอีกครั้งภายหลัง หรือโทร. ' + telText(); };
  // เครื่องที่ส่งคำขอนี้จำเบอร์ไว้อยู่แล้ว ไม่ต้องถามซ้ำ
  const knownPhone = q => { const p = String(q.phone || '').replace(/\D/g, ''); return p.length >= 9 ? p.slice(-4) : ''; };
  async function rateBox(q) {
    const box = $('#rate');
    if (!q || !SB_ON || q.st !== 4 || !q.pub) { box.hidden = true; rateFor = null; return; }
    if (rateFor === q.ref) return;
    rateFor = q.ref; box.hidden = false;
    if (ratedRefs().includes(q.ref)) { box.innerHTML = thanks(); return; }
    box.innerHTML = `${rateHead}<p class="small muted" style="margin-top:0">การเดินทางเสร็จสิ้นแล้ว โปรดให้คะแนน 1–5 ดาว (ประเมินได้ครั้งเดียว ใช้เวลาไม่ถึง 1 นาที)</p>
      <p class="small muted">คะแนนจะนำไปรวมเป็นคะแนนเฉลี่ยของรถประเภทนี้ในหน้าเว็บไซต์เมื่อมีผู้ประเมินครบ 3 ราย โดยไม่ระบุว่าเป็นคะแนนของท่าน</p>
      <form id="rateForm">${RATING_ASPECTS.map((a, k) => starRow('s' + k, a)).join('')}${starRow('overall', 'ความพึงพอใจโดยรวม')}
        <label>ความคิดเห็นเพิ่มเติม <span class="hint">ไม่บังคับ ไม่เกิน 500 ตัวอักษร · ไม่จำเป็นต้องระบุชื่อหรือหมายเลขโทรศัพท์</span><textarea name="comment" rows="3" maxlength="500"></textarea></label>
        <label class="check"><input type="checkbox" name="pub"> <span>ยินยอมให้แสดงความคิดเห็นนี้พร้อมคะแนนความพึงพอใจโดยรวมของท่านเป็นรีวิวในหน้าเว็บไซต์ <span class="hint">ไม่แสดงชื่อ หมายเลขโทรศัพท์ และเลขอ้างอิง · เจ้าหน้าที่ตรวจข้อความก่อนแสดง · แจ้งยกเลิกได้ทุกเมื่อ</span></span></label>
        ${knownPhone(q) ? '' : `<label>หมายเลขโทรศัพท์ 4 หลักท้ายที่ใช้ส่งคำขอ <span class="hint">ใช้ยืนยันว่าเป็นผู้เช่า</span><input name="last4" inputmode="numeric" autocomplete="off" maxlength="4" required style="max-width:9em"></label>`}
        <div id="rateMsg"></div>
        <div class="actions"><button class="btn grad">${ic('send')} ส่งผลประเมิน</button></div></form>`;
    const form = $('#rateForm');
    $$('.rstars', form).forEach((fs, i) => window.StarRating?.attach(fs, RATING_WORDS.slice(1), i ? '' : 'แตะดาวเพื่อให้คะแนน'));   // ดาวเคลื่อนไหว (stars.js)
    form.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(form), scores = RATING_ASPECTS.map((_, k) => +fd.get('s' + k)), overall = +fd.get('overall');
      if (scores.some(n => !n) || !overall) return $('#rateMsg').innerHTML = `<p class="note bad">${ic('alert')}<span>กรุณาให้คะแนนให้ครบทุกข้อ</span></p>`;
      const last4 = knownPhone(q) || asciiText(fd.get('last4')).replace(/\D/g, '');
      if (last4.length !== 4) { form.last4.focus(); return $('#rateMsg').innerHTML = `<p class="note bad">${ic('alert')}<span>กรุณากรอกหมายเลขโทรศัพท์ 4 หลักท้ายที่ใช้ส่งคำขอ</span></p>`; }
      const btn = e.submitter; if (btn) btn.disabled = true;
      try { await withTimeout(sbRate(q.ref, scores, overall, cleanText(String(fd.get('comment') || ''), 500) || '', last4, !!fd.get('pub')), 15000); markRated(q.ref); if (rateFor !== q.ref) return; box.innerHTML = thanks(true); toast('ส่งผลประเมินแล้ว ขอขอบคุณสำหรับความคิดเห็น'); }
      catch (err) {
        if (rateFor !== q.ref) return;
        if (/ประเมินความพึงพอใจแล้ว/.test(err.message)) { markRated(q.ref); box.innerHTML = `${rateHead}<p class="note">${ic('help')}<span>คำขอนี้ได้รับการประเมินไว้แล้ว ระบบคงผลประเมินครั้งแรกและไม่ได้บันทึกคำตอบครั้งนี้ หากต้องการนำความคิดเห็นออกจากหน้ารีวิว กรุณาแจ้งเจ้าหน้าที่</span></p>`; }
        else { $('#rateMsg').innerHTML = `<p class="note bad">${ic('alert')}<span>ส่งไม่สำเร็จ: ${esc(friendly(err.message))}</span></p>`; if (btn) btn.disabled = false; }
      }
    };
    if (location.hash === '#rate') requestAnimationFrame(() => box.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }));   // รอให้ส่วนด้านบนวาดเสร็จก่อน
  }

  let shown = null;   // เลขอ้างอิงที่แสดงอยู่
  Online.use({ changed: ref => { if (shown && normRef(shown) === ref) show(ref); }, chg: { form: chgForm, pick: chgPick, set: setChg, draw: drawChg } });
  let seenSt, seenRef;   // สถานะล่าสุดที่ผู้เช่าเห็น (ใช้แจ้งเฉพาะเมื่อสถานะเปลี่ยนจริง)
  async function lookup(v) { v = normRef(v); sbWant.add(v); $('#scanMsg').innerHTML = ''; f.ref.value = v; showSync(await slowNote(syncAll())); shown = v; show(v); pullRefresh(() => lookup(shown), () => !!shown); }
  f.onsubmit = e => { e.preventDefault(); lookup(f.ref.value); };

  // ---------- สแกน QR (กล้อง หรือรูปภาพ) ----------
  // อ่านในเครื่องนี้ทั้งหมด ไม่ส่งภาพออกไปไหน · เบราว์เซอร์ที่มี BarcodeDetector ใช้ตัวนั้น ที่เหลือโหลดตัวอ่าน jsQR (ตรวจ SRI) ตอนกดสแกนครั้งแรก
  const JSQR_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/jsqr/1.4.0/jsQR.js', JSQR_SRI = 'sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx';
  const scanBox = $('#scan'), video = $('#scanVideo'), scanMsg = $('#scanMsg'), hint = t => { $('#scanHint').textContent = t; };
  const LOADFAIL = 'โหลดเครื่องมืออ่าน QR ไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง หรือกรอกเลขอ้างอิงแทน';
  let stream = null, timer = 0, session = 0, native;   // native: undefined = ยังไม่ตรวจ · null = ใช้ไม่ได้ (ใช้ jsQR แทน)
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const warn = text => { scanMsg.innerHTML = note('bad', 'alert', text); };
  // ในลิงก์ QR มี ?ref=… ส่วน QR ที่เป็นเลขอ้างอิงล้วน ๆ ก็ใช้ได้ · อย่างอื่น (เช่น QR ของเว็บอื่น) ไม่รับ
  const refOf = text => {
    let t = String(text || '').trim();
    const m = t.match(/[?&#]ref=([A-Za-z0-9-]+)/i); if (m) t = m[1];
    t = t.toUpperCase();
    return /^[A-Z0-9][A-Z0-9-]{3,23}$/.test(t) ? t : '';
  };
  const loadJsQR = () => window.jsQR ? Promise.resolve() : new Promise((ok, no) => {
    const el = document.createElement('script');
    el.src = JSQR_SRC; el.integrity = JSQR_SRI; el.crossOrigin = 'anonymous';
    el.onload = ok; el.onerror = () => { el.remove(); no(new Error('JSQR_LOAD')); };
    document.head.append(el);
  });
  async function prepare() {
    if (native === undefined) {
      try { native = 'BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code') ? new BarcodeDetector({ formats: ['qr_code'] }) : null; }
      catch { native = null; }
    }
    if (!native) await loadJsQR();
  }
  async function decode(src, w, h, max = 1000, deep = false) {
    // ตัวอ่านของเบราว์เซอร์ค้าง/ใช้ไม่ได้ (เช่นเครื่องที่ไม่มีบริการอ่านบาร์โค้ด) → เปลี่ยนไปใช้ jsQR
    if (native) {
      try { return (await Promise.race([native.detect(src), new Promise((_, no) => setTimeout(() => no(new Error('TIMEOUT')), 3000))]))[0]?.rawValue || ''; }
      catch { native = null; await loadJsQR(); }
    }
    const k = Math.min(1, max / Math.max(w, h));
    cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    cx.drawImage(src, 0, 0, cv.width, cv.height);
    const im = cx.getImageData(0, 0, cv.width, cv.height);
    return (window.jsQR(im.data, im.width, im.height, { inversionAttempts: deep ? 'attemptBoth' : 'dontInvert' }) || {}).data || '';
  }
  function stopCam() {
    clearTimeout(timer);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; video.srcObject = null; scanBox.hidden = true;
    return ++session;
  }
  function camFail(e) {
    const n = e && e.name;
    warn(n === 'NotAllowedError' || n === 'SecurityError' ? 'เบราว์เซอร์ไม่อนุญาตให้ใช้กล้อง กรุณาอนุญาตการใช้กล้องสำหรับเว็บไซต์นี้แล้วลองอีกครั้ง หรือเลือกภาพ QR แทน'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'ไม่พบกล้องในเครื่องนี้ กรุณาเลือกภาพ QR แทน'
      : n === 'NotReadableError' ? 'เปิดกล้องไม่ได้ อาจมีแอปพลิเคชันอื่นใช้กล้องอยู่ กรุณาปิดแอปพลิเคชันดังกล่าวแล้วลองอีกครั้ง'
      : n === 'NoCameraApi' ? 'เบราว์เซอร์นี้เปิดกล้องจากหน้าเว็บไซต์ไม่ได้ กรุณาใช้แอปพลิเคชันกล้องของโทรศัพท์มือถือสแกน QR หรือเลือกภาพ QR แทน'
      : e && e.message === 'JSQR_LOAD' ? LOADFAIL
      : 'เปิดกล้องไม่สำเร็จ กรุณาเลือกภาพ QR แทน');
  }
  async function gotCode(text) {
    const r = refOf(text);
    if (!r) return warn('อ่าน QR ได้ แต่ไม่ใช่ QR ติดตามสถานะ กรุณาสแกน QR ที่มุมขวาบนของใบประเมิน');
    toast('สแกน QR สำเร็จ');
    await lookup(r);
    $('#msg').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  }
  async function startCam() {
    const my = stopCam(); scanMsg.innerHTML = '';
    scanBox.hidden = false; hint('กำลังเปิดกล้อง…');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'NoCameraApi' });
      await prepare();
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (my !== session) { s.getTracks().forEach(t => t.stop()); return; }   // ปิดไปแล้วระหว่างรอกดอนุญาตกล้อง
      stream = s; video.srcObject = s; await video.play();
      hint('หันกล้องไปที่ QR บนใบประเมิน ให้อยู่ในกรอบ');
      const tick = async () => {
        if (my !== session) return;
        if (video.readyState >= 2 && video.videoWidth) {
          let v = '';
          try { v = await decode(video, video.videoWidth, video.videoHeight); }
          catch (e) { if (my === session) { stopCam(); camFail(e); } return; }
          if (my !== session) return;
          if (v) { stopCam(); gotCode(v); return; }
        }
        timer = setTimeout(tick, 150);
      };
      tick();
    } catch (e) { if (my === session) { stopCam(); camFail(e); } }
  }
  async function scanFile(file) {
    if (!file) return;
    stopCam(); scanMsg.innerHTML = note('', 'help', 'กำลังอ่าน QR จากภาพ…');
    const url = URL.createObjectURL(file);
    try {
      await prepare();
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      let v = '';
      for (const m of [1600, 1000, 600]) { v = await decode(img, img.naturalWidth, img.naturalHeight, m, true); if (v) break; }
      scanMsg.innerHTML = '';
      if (v) gotCode(v); else warn('ไม่พบ QR ในภาพนี้ กรุณาเลือกภาพใหม่ที่เห็น QR ชัดเจนและครบถ้วน');
    } catch (e) { warn(e && e.message === 'JSQR_LOAD' ? LOADFAIL : 'เปิดภาพนี้ไม่ได้ กรุณาใช้ไฟล์ JPG หรือ PNG'); }
    finally { URL.revokeObjectURL(url); $('#scanFile').value = ''; }
  }
  $('#scanCam').onclick = startCam;
  $('#scanStop').onclick = () => { stopCam(); scanMsg.innerHTML = ''; };
  $('#scanPick').onclick = () => $('#scanFile').click();
  $('#scanFile').onchange = e => scanFile(e.target.files[0]);
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopCam(); });
  addEventListener('pagehide', stopCam);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !scanBox.hidden) stopCam(); });
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref) { shown = f.ref.value = normRef(ref); show(shown); if (!$('#mine').hidden) $('#msg').scrollIntoView({ block: 'start' }); }
  else drawMine();

  // ข้อมูลเปลี่ยนแบบเรียลไทม์ (Supabase): ถ้าเป็นคำขอที่เปิดอยู่ แสดงสถานะใหม่ทันที
  return (kinds, recs) => {
    if (!shown) return drawMine();
    const id = String(shown).trim().toUpperCase(), r = recs.filter(x => x.ref === id).pop();
    const prev = seenRef === id ? seenSt : undefined;
    if (r || kinds.has('config') || kinds.has('resync')) show(shown);
    const cur = findRef(id)?.st; seenRef = id; seenSt = cur;
    if (!r) return;
    const same = !r.deleted && prev !== undefined && cur === prev;
    if (same && (Online.quiet() || sent.ref === id && Date.now() < sent.until)) return;
    toast(r.deleted ? 'คำขอนี้ถูกลบออกจากระบบแล้ว' : same ? 'ข้อมูลคำขอมีการปรับปรุง' : `ปรับปรุงสถานะแล้ว: ${statusName(r.st)}`, r.deleted || r.st < 0 || 'info', 'live');
  };
});
