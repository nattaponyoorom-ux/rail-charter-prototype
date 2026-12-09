// หน้าติดตามสถานะ
boot('track.html', () => {
  const f = $('#f');
  const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

  function show(ref) {
    const q = findRef(ref);
    $('#result').hidden = !q;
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
  f.onsubmit = async e => { e.preventDefault(); showSync(await syncAll()); shown = f.ref.value; show(shown); };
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
