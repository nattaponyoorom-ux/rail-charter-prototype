// หน้าติดตามสถานะ
boot('track.html', () => {
  const f = $('#f');
  const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

  function show(ref) {
    const q = findRef(ref);
    $('#result').hidden = !q;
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
