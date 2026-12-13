// หน้าติดตามสถานะ
boot('track.html', () => {
  const f = $('#f');
  const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

  function show(ref) {
    const q = findRef(ref);
    $('#result').hidden = !q;
    $('#guide').hidden = !!q;   // มีผลแสดงแล้ว ไม่ต้องโชว์วิธีใช้
    rateBox(q);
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
      ${q.st >= 0 ? `<button class="btn line" id="printLetter">${ic('file')} พิมพ์ร่างหนังสือขอเช่า</button>` : ''}</div>
      <div id="letterBox" hidden>${letterHTML(q)}</div>`;
    drawQR($('#quote .qr'), trackLink(q.ref));
    $('#print').onclick = () => printEl($('#quote .quote'));
    if ($('#printLetter')) $('#printLetter').onclick = () => { $('#letterBox').hidden = false; printEl($('#letterBox .letter')); $('#letterBox').hidden = true; };
    $('#syncNote').textContent = lastSync.source === 'live' ? 'อัปเดตสด · แสดงเมื่อ ' + nowText() : 'อัปเดตเมื่อ ' + lastSync.time;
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
  async function lookup(v) { $('#scanMsg').innerHTML = ''; f.ref.value = v; showSync(await syncAll()); shown = v; show(v); }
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
  if (ref) { f.ref.value = ref; shown = ref; show(ref); }

  // ข้อมูลเปลี่ยนแบบเรียลไทม์ (Supabase): ถ้าเป็นคำขอที่เปิดอยู่ แสดงสถานะใหม่ทันที
  return (kinds, recs) => {
    if (!shown) return;
    const id = String(shown).trim().toUpperCase(), r = recs.filter(x => x.ref === id).pop();
    if (r || kinds.has('config') || kinds.has('resync')) show(shown);
    if (r) toast(r.deleted ? 'คำขอนี้ถูกลบออกจากระบบแล้ว' : `สถานะอัปเดตแล้ว: ${statusName(r.st)}`);
  };
});
