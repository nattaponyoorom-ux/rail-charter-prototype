// หน้าติดตามสถานะ
boot('track.html', () => {
  const f = $('#f');
  const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

  // ---------- ขั้นต่อไปของผู้เช่า (ตามสถานะ กำหนดเวลาจาก RULES) ----------
  function nextSteps(q) {
    const box = $('#next');
    box.hidden = !q || !(q.st >= 0 && q.st < 4);
    if (box.hidden) return;
    const now = iso(today()), due = submitDeadline(q.date);
    const left = d => { const n = Math.round((toDate(d) - today()) / 864e5); return n === 0 ? 'ภายในวันนี้' : n === 1 ? 'เหลือ 1 วัน' : `เหลือ ${n} วัน`; };
    const deposit = Math.round(q.price * RULES.depositPct / 100), call = `โทร ${officeTel()}`;
    const items = [];
    if (q.date < now) items.push(`เลยวันเดินทางตามคำขอแล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
    else if (q.st < 2) {
      if (!q.pub && q.st === 0) items.push('ส่งลิงก์หรือ QR ของคำขอให้เจ้าหน้าที่ เพื่อบันทึกเข้าคิว');
      else if (q.st === 0) items.push('รอเจ้าหน้าที่ยืนยันคิว คิวจะถูกกันให้เมื่อยืนยันแล้ว');
      items.push(due >= now
        ? `ยื่นหนังสือขอเช่าพร้อมเงินมัดจำ <b>${baht(deposit)}</b> ภายใน <b>${thDate(due)}</b> <span class="badge warn">${left(due)}</span>`
        : `เลยกำหนดยื่นหนังสือ (${thDate(due)}) แล้ว กรุณาติดต่อเจ้าหน้าที่ ${call}`);
      if (due >= now) items.push(`ยื่นที่ ${esc(SITE.office)} · พิมพ์ร่างหนังสือได้จากปุ่มใต้ใบประเมิน`);
    } else if (q.st === 2) {
      items.push('รอผลการอนุมัติจากการรถไฟฯ');
      items.push(`เมื่อได้รับอนุมัติ ชำระค่าเช่าส่วนที่เหลือ <b>${baht(q.price - deposit)}</b> ภายใน <b>${RULES.payDays} วันทำการ</b> มิฉะนั้นจะยกเลิกการเช่าและริบเงินมัดจำ`);
    } else {
      items.push(q.date === now ? 'วันนี้เป็นวันเดินทาง ขอให้เดินทางปลอดภัย' : `ชำระครบแล้ว เตรียมเดินทางวันที่ <b>${thDate(q.date)}</b> <span class="badge ok">${left(q.date)}</span>`);
      if (lastDay(q) !== q.date) items.push(`รถรอรับกลับที่ปลายทางฟรีไม่เกิน ${RULES.waitHours} ชั่วโมง เกินจากนั้นมีค่าเสียประโยชน์รอคอย`);
    }
    const cancelBy = iso(addDays(toDate(q.date), -RULES.cancelDays));
    const fee = Math.min(q.price, Math.max(Math.round(q.price * RULES.cancelPct / 100), RULES.cancelMin));
    if (q.st >= 1 && q.date >= now) items.push(cancelBy >= now
      ? `หากต้องการยกเลิก แจ้งภายใน ${thDate(cancelBy)} ค่าธรรมเนียมประมาณ <b>${baht(fee)}</b> (${RULES.cancelPct}% ของค่าเช่า ไม่ต่ำกว่า ${baht(RULES.cancelMin)}) พ้นกำหนดจะไม่คืนค่าเช่า`
      : 'พ้นกำหนดยกเลิกแบบคืนเงินแล้ว');
    // ยื่นหนังสือแล้ว (สถานะ 2–3) และยังไม่ถึงวันเดินทาง: มีร่างหนังสือขอเลื่อน/ยกเลิกให้พิมพ์ (ข้อ 44)
    const open = box.querySelector('details')?.open;   // อัปเดตสดแล้วไม่หุบกล่องที่เปิดอ่านอยู่
    // เปลี่ยนแปลงต้องแจ้งเป็นหนังสือในวันทำการ: กำหนดตรงวันหยุด ให้นับวันทำการก่อนหน้า
    let changeBy = toDate(cancelBy); while (!isWorkday(changeBy)) changeBy = addDays(changeBy, -1);
    const canChange = iso(changeBy) >= now;
    const amend = q.st >= 2 && q.date >= now ? `<details class="about amend"${open ? ' open' : ''}><summary><b>ต้องการเลื่อนหรือยกเลิกการเดินทาง?</b></summary>
      <p>${canChange
        ? `เลื่อนหรือเปลี่ยนได้ 1 ครั้ง แจ้งเป็นหนังสือภายใน <b>${thDate(iso(changeBy))}</b> ค่าธรรมเนียม <b>${baht(RULES.changeFee)}</b>`
        : `พ้นกำหนดขอเลื่อนแล้ว กรุณาโทรปรึกษาเจ้าหน้าที่ ${call}`}</p>
      <div class="actions">${canChange ? `<button type="button" class="btn line small" data-amend="change">${ic('print')} พิมพ์หนังสือขอเลื่อน</button>` : ''}
        <button type="button" class="btn line small" data-amend="cancel">${ic('print')} พิมพ์หนังสือขอยกเลิก</button></div></details>` : '';
    box.onclick = e => {
      const b = e.target.closest('[data-amend]'); if (!b) return;
      const d = document.createElement('div'); d.innerHTML = amendHTML(q, b.dataset.amend);
      printEl(d.firstElementChild, b.dataset.amend === 'change' ? 'หนังสือขอเปลี่ยนแปลงการเดินทาง' : 'หนังสือขอยกเลิกการเช่า', q.ref);
    };
    box.innerHTML = `<h2 id="nextH" style="margin-top:0;font-size:1.15rem">ขั้นต่อไปของคุณ</h2>
      <ul style="margin:0;padding-left:1.2em">${items.map(t => `<li style="margin-bottom:6px">${t}</li>`).join('')}</ul>${amend}
      <p class="small muted" style="margin-bottom:0"><a href="info.html#rules">อ่านเงื่อนไขทั้งหมด</a></p>`;
  }

  // ---------- คำขอที่ส่งจากเครื่องนี้ ----------
  function drawMine() {
    const refs = mineRefs();
    $('#mine').hidden = !refs.length;
    $('#mineList').innerHTML = refs.map(ref => {
      const q = findRef(ref);
      return `<li><button type="button" data-ref="${ref}"${ref === shown ? ' aria-current="true"' : ''}>
        <span><b>${ref}</b>${q ? `<br><span class="small muted">${esc(routeName(q))} · ${thDate(q.date)}</span>` : ''}</span>
        ${q ? badge(q.st) : `<span class="badge muted">${lastSync.source === 'sberr' ? 'ยังตรวจไม่ได้' : 'ไม่พบในคิว'}</span>`}</button></li>`;
    }).join('');
  }
  $('#mineList').onclick = async e => {
    const b = e.target.closest('[data-ref]'); if (!b) return;
    await lookup(b.dataset.ref);
    $('#msg').scrollIntoView({ block: 'start' });
  };
  $('#msg').addEventListener('click', e => { if (e.target.closest('[data-again]')) lookup(shown); });
  $('#mineClear').onclick = () => {
    if (!confirm('ล้างรายการคำขอ และลบชื่อกับเบอร์โทรออกจากเครื่องนี้? คำขอที่ส่งให้เจ้าหน้าที่แล้วยังอยู่ตามเดิม')) return;
    forgetMine(); drawMine(); toast('ล้างรายการจากเครื่องนี้แล้ว');
  };

  function show(ref) {
    const q = findRef(ref);
    $('#result').hidden = !q;
    $('#guide').hidden = !!q;   // มีผลแสดงแล้ว ไม่ต้องโชว์วิธีใช้
    rateBox(q);
    nextSteps(q);
    drawMine();
    if (!q && lastSync.source === 'sberr') {
      $('#msg').innerHTML = note('bad', 'alert', `ติดต่อฐานข้อมูลไม่ได้ จึงยังตรวจไม่ได้ว่ามีคำขอ <b>${esc(ref)}</b> หรือไม่ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง
        <br><button type="button" class="btn small soft" data-again>${ic('refresh')} ลองอีกครั้ง</button>`);
      return;
    }
    if (!q) {
      $('#msg').innerHTML = note('bad', 'alert', `ไม่พบเลขอ้างอิง <b>${esc(ref)}</b> ในระบบ ถ้าเพิ่งส่งคำขอ เจ้าหน้าที่อาจยังไม่ได้บันทึกเข้าคิว หรือติดต่อ ${SITE.phone}`);
      return;
    }
    $('#msg').innerHTML = q.st < 0
      ? note('bad', 'alert', `คำขอนี้ถูก<b>${statusName(q.st)}</b> กรุณาติดต่อเจ้าหน้าที่หากมีข้อสงสัย`)
      : q.pub ? note('ok', 'ok', 'พบคำขอในคิวกลาง')
      : note('', 'help', 'คำขอนี้ยังอยู่ในเครื่องนี้เท่านั้น เจ้าหน้าที่ยังไม่ได้บันทึกเข้าคิว กรุณาส่งลิงก์หรือ QR จากหน้าตรวจคิวให้เจ้าหน้าที่');
    $('#quote').innerHTML = quoteHTML(q) + `<div class="actions">
      <button class="btn grad" id="print">${ic('print')} พิมพ์ใบประเมิน</button>
      ${q.st >= 0 ? `<button class="btn line" id="printLetter">${ic('file')} พิมพ์ร่างหนังสือขอเช่า</button>` : ''}
      ${q.st >= 0 && q.st < 4 && lastDay(q) >= iso(today()) ? `<button class="btn line" id="addCal">${ic('calendar')} เพิ่มลงปฏิทิน</button>` : ''}</div>
      <div id="letterBox" hidden>${letterHTML(q)}</div>`;
    drawQR($('#quote .qr'), trackLink(q.ref));
    $('#print').onclick = () => printEl($('#quote .quote'), 'ใบประเมินราคาเบื้องต้น', q.ref);
    if ($('#addCal')) $('#addCal').onclick = () => saveIcs(q);
    if ($('#printLetter')) $('#printLetter').onclick = () => printEl($('#letterBox .letter'), 'ร่างหนังสือขอเช่า', q.ref);
    $('#syncNote').textContent = lastSync.source === 'live' ? 'อัปเดตสด · แสดงเมื่อ ' + nowText()
      : lastSync.source === 'sberr' ? 'ติดต่อฐานข้อมูลไม่ได้ สถานะอาจไม่ล่าสุด' : 'อัปเดตเมื่อ ' + lastSync.time;
    $('#steps').innerHTML = FLOW.map((s, i) =>
      `<li class="${q.st > i || q.st === FLOW.length - 1 ? 'done' : q.st === i ? 'now' : ''}">${s}</li>`).join('');
    $('#log').innerHTML = '<ul>' + (q.log || []).map(l => `<li>${esc(l.t)} · ${statusName(l.st)}<br><span class="small muted">${esc(l.by)}</span></li>`).join('') + '</ul>';
  }

  // ---------- ประเมินความพึงพอใจ (เดินทางเสร็จสิ้นแล้ว · Supabase · ครั้งเดียวต่อคำขอ) ----------
  let rateFor = null;   // เลขอ้างอิงที่แสดงแบบประเมินอยู่ (อัปเดตสดไม่ล้างคำตอบที่กำลังกรอก)
  const rateHead = `<h3 style="margin-top:0">${ic('star')} ประเมินความพึงพอใจ</h3>`;
  const thanks = () => `${rateHead}<p class="note ok">${ic('ok')}<span>ขอบคุณที่ประเมิน ความคิดเห็นของท่านช่วยให้บริการดีขึ้น</span></p>`;
  const starRow = (name, label) => `<fieldset class="rstars"><legend>${esc(label)}</legend><div>${[1, 2, 3, 4, 5].map(n =>
    `<label title="${n} ${RATING_WORDS[n]}"><input type="radio" name="${name}" value="${n}" required aria-label="${esc(label)} ${n} ${RATING_WORDS[n]}"><span aria-hidden="true">★</span></label>`).join('')}
    <span class="small muted rword"></span></div></fieldset>`;
  async function rateBox(q) {
    const box = $('#rate');
    if (!q || !SB_ON || q.st !== 4 || !q.pub) { box.hidden = true; rateFor = null; return; }
    if (rateFor === q.ref) return;
    rateFor = q.ref; box.hidden = false;
    box.innerHTML = `${rateHead}<p class="small muted">กำลังตรวจ…</p>`;
    let done;
    try { done = await sbHasRating(q.ref); }
    catch (e) { if (rateFor === q.ref) box.innerHTML = `${rateHead}<p class="small muted">ยังเปิดแบบประเมินไม่ได้ (${esc(e.message)})</p>`; return; }
    if (rateFor !== q.ref) return;
    if (done) { box.innerHTML = thanks(); return; }
    box.innerHTML = `${rateHead}<p class="small muted" style="margin-top:0">การเดินทางเสร็จสิ้นแล้ว ช่วยให้คะแนน 1–5 ดาว (ประเมินได้ครั้งเดียว ใช้เวลาไม่ถึง 1 นาที)</p>
      <form id="rateForm">${RATING_ASPECTS.map((a, k) => starRow('s' + k, a)).join('')}${starRow('overall', 'ความพึงพอใจโดยรวม')}
        <label>ความคิดเห็นเพิ่มเติม <span class="hint">ไม่บังคับ ไม่เกิน 500 ตัวอักษร · ไม่ต้องใส่ชื่อหรือเบอร์โทร</span><textarea name="comment" rows="3" maxlength="500"></textarea></label>
        <div id="rateMsg"></div>
        <div class="actions"><button class="btn grad">${ic('send')} ส่งผลประเมิน</button></div></form>`;
    const form = $('#rateForm');
    form.onchange = e => {
      const fs = e.target.closest('.rstars'); if (!fs) return;
      const v = +e.target.value;
      $$('label', fs).forEach((l, i) => l.classList.toggle('on', i < v));
      $('.rword', fs).textContent = `${v} ${RATING_WORDS[v]}`;
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(form), scores = RATING_ASPECTS.map((_, k) => +fd.get('s' + k)), overall = +fd.get('overall');
      if (scores.some(n => !n) || !overall) return $('#rateMsg').innerHTML = `<p class="note bad">${ic('alert')}<span>กรุณาให้คะแนนให้ครบทุกข้อ</span></p>`;
      const btn = e.submitter; if (btn) btn.disabled = true;
      try { await sbRate(q.ref, scores, overall, cleanText(String(fd.get('comment') || ''), 500) || ''); box.innerHTML = thanks(); toast('ส่งผลประเมินแล้ว ขอบคุณครับ'); }
      catch (err) {
        if (/ประเมินความพึงพอใจแล้ว/.test(err.message)) box.innerHTML = thanks();
        else { $('#rateMsg').innerHTML = `<p class="note bad">${ic('alert')}<span>ส่งไม่สำเร็จ: ${esc(err.message)}</span></p>`; if (btn) btn.disabled = false; }
      }
    };
    if (location.hash === '#rate') box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let shown = null;   // เลขอ้างอิงที่แสดงอยู่
  async function lookup(v) { v = normRef(v); $('#scanMsg').innerHTML = ''; f.ref.value = v; showSync(await slowNote(syncAll())); shown = v; show(v); }
  f.onsubmit = e => { e.preventDefault(); lookup(f.ref.value); };

  // ---------- สแกน QR (กล้อง หรือรูปภาพ) ----------
  // อ่านในเครื่องนี้ทั้งหมด ไม่ส่งภาพออกไปไหน · เบราว์เซอร์ที่มี BarcodeDetector ใช้ตัวนั้น ที่เหลือโหลดตัวอ่าน jsQR (ตรวจ SRI) ตอนกดสแกนครั้งแรก
  const JSQR_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/jsqr/1.4.0/jsQR.js', JSQR_SRI = 'sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx';
  const scanBox = $('#scan'), video = $('#scanVideo'), scanMsg = $('#scanMsg'), hint = t => { $('#scanHint').textContent = t; };
  const LOADFAIL = 'โหลดตัวอ่าน QR ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรือพิมพ์เลขอ้างอิงแทน';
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
    warn(n === 'NotAllowedError' || n === 'SecurityError' ? 'เบราว์เซอร์ไม่ให้ใช้กล้อง กรุณาอนุญาตกล้องสำหรับเว็บนี้แล้วลองใหม่ หรือเลือกรูป QR แทน'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'ไม่พบกล้องในเครื่องนี้ ลองเลือกรูป QR แทน'
      : n === 'NotReadableError' ? 'เปิดกล้องไม่ได้ อาจมีแอปอื่นใช้กล้องอยู่ ปิดแอปนั้นแล้วลองใหม่'
      : n === 'NoCameraApi' ? 'เบราว์เซอร์นี้เปิดกล้องจากหน้าเว็บไม่ได้ ใช้แอปกล้องของมือถือสแกน QR หรือเลือกรูป QR แทน'
      : e && e.message === 'JSQR_LOAD' ? LOADFAIL
      : 'เปิดกล้องไม่สำเร็จ ลองเลือกรูป QR แทน');
  }
  async function gotCode(text) {
    const r = refOf(text);
    if (!r) return warn('อ่าน QR ได้ แต่ไม่ใช่ QR ติดตามสถานะ ลองสแกน QR ที่มุมขวาบนของใบประเมิน');
    toast('สแกน QR สำเร็จ');
    await lookup(r);
    $('#msg').scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    stopCam(); scanMsg.innerHTML = note('', 'help', 'กำลังอ่าน QR จากรูป…');
    const url = URL.createObjectURL(file);
    try {
      await prepare();
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      let v = '';
      for (const m of [1600, 1000, 600]) { v = await decode(img, img.naturalWidth, img.naturalHeight, m, true); if (v) break; }
      scanMsg.innerHTML = '';
      if (v) gotCode(v); else warn('ไม่พบ QR ในรูปนี้ ลองถ่ายหรือแคปให้เห็น QR ชัดและเต็มรูป แล้วเลือกใหม่');
    } catch (e) { warn(e && e.message === 'JSQR_LOAD' ? LOADFAIL : 'เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG'); }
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
  if (ref) { shown = f.ref.value = normRef(ref); show(shown); }
  else drawMine();

  // ข้อมูลเปลี่ยนแบบเรียลไทม์ (Supabase): ถ้าเป็นคำขอที่เปิดอยู่ แสดงสถานะใหม่ทันที
  return (kinds, recs) => {
    if (!shown) return drawMine();
    const id = String(shown).trim().toUpperCase(), r = recs.filter(x => x.ref === id).pop();
    if (r || kinds.has('config') || kinds.has('resync')) show(shown);
    if (r) toast(r.deleted ? 'คำขอนี้ถูกลบออกจากระบบแล้ว' : `สถานะอัปเดตแล้ว: ${statusName(r.st)}`);
  };
});
