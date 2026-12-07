// หน้าติดตามสถานะ
layout('track.html');
const f = $('#f');

function show(ref) {
  const q = findRef(ref);
  $('#result').hidden = !q;
  if (!q) {
    $('#msg').innerHTML = `<div class="note bad">✖ ไม่พบเลขอ้างอิง <b>${esc(ref)}</b> ในระบบ กรุณาตรวจสอบอีกครั้ง หรือติดต่อ ${SITE.phone}</div>`;
    return;
  }
  $('#msg').innerHTML = q.st < 0
    ? `<div class="note bad">คำขอนี้ถูก<b>${statusName(q.st)}</b> กรุณาติดต่อเจ้าหน้าที่หากมีข้อสงสัย</div>`
    : `<div class="note ok">✔ พบคำขอในระบบ</div>`;
  $('#quote').innerHTML = quoteHTML(q) + '<div class="actions"><button class="btn gold" id="print">พิมพ์ / บันทึก PDF</button></div>';
  $('#print').onclick = () => print();
  drawQR(q);
  $('#steps').innerHTML = FLOW.map((s, i) =>
    `<li class="${q.st > i || q.st === FLOW.length - 1 ? 'done' : q.st === i ? 'now' : ''}">${s}</li>`).join('');
  $('#log').innerHTML = '<ul>' + (q.log || []).map(l => `<li>${l.t} · ${statusName(l.st)}<br><span class="small muted">${esc(l.by)}</span></li>`).join('') + '</ul>';
}

f.onsubmit = e => { e.preventDefault(); show(f.ref.value); };
const ref = new URLSearchParams(location.search).get('ref');
if (ref) { f.ref.value = ref; show(ref); }
