// =====================================================================
//  หลังบ้านเจ้าหน้าที่
// =====================================================================
layout('staff.html', true);
const STAFF = 'เจ้าหน้าที่ (สาธิต)';
let pick = -1;                       // กลุ่มรถที่กรอง (-1 = ทุกกลุ่ม)
let view = new Date(); view.setDate(1);
let selDay = iso(today());
const ALL_ST = [0, 1, 2, 3, 4, -1, -2];
const ymLabel = ym => toDate(ym + '-01').toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
const bar = (label, n, max, color, extra = '') =>
  `<div><div style="display:flex;justify-content:space-between;gap:8px"><span>${label}</span><b>${n}${extra}</b></div>
   <div class="bar"><span style="width:${max ? n / max * 100 : 0}%;--c:${color}"></span></div></div>`;

// ---------- แท็บ ----------
$$('[data-tab]').forEach(b => b.onclick = () => {
  $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
  $$('.tab').forEach(s => s.hidden = s.id !== 't-' + b.dataset.tab);
});
function render() { overview(); requests(); reports(); }

// ---------- ภาพรวม ----------
function overview() {
  const all = load(), a = all.filter(q => pick < 0 || q.car === pick), now = iso(today());
  const in7 = iso(addDays(today(), 7));
  $('#pendingCount').innerHTML = all.some(q => q.st === 0) ? `<span class="badge warn">${all.filter(q => q.st === 0).length}</span>` : '';
  $('#pills').innerHTML = [['ทุกกลุ่ม', -1, '#14142B'], ...CARS.map((c, i) => [c.name, i, c.color])]
    .map(([n, i, c]) => `<button class="pill" style="--c:${c}" data-car="${i}" aria-pressed="${pick === i}">${n}<b>${all.filter(q => i < 0 || q.car === i).length}</b></button>`).join('');
  $('#stats').innerHTML = [
    ['คำขอใหม่ รอยืนยัน', a.filter(q => q.st === 0).length, 'var(--warn)'],
    ['กันคิวแล้ว', a.filter(q => q.st >= 1 && q.st < 4).length, 'var(--ok)'],
    ['เดินทางภายใน 7 วัน', a.filter(q => holds(q) && q.date >= now && q.date <= in7).length, 'var(--bad)'],
    ['มูลค่าค่าเช่าที่กันคิวแล้ว', baht(a.filter(holds).reduce((s, q) => s + q.price, 0)), 'var(--ink)'],
  ].map(([t, n, c]) => `<div class="card">${t}<strong style="color:${c}">${n}</strong></div>`).join('');

  // ปฏิทิน
  $('#month').textContent = view.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const ym = iso(view).slice(0, 7), days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(view.getDay());
  for (let d = 1; d <= days; d++) {
    const day = `${ym}-${String(d).padStart(2, '0')}`;
    const evs = a.filter(q => q.date === day && q.st >= 0 && q.st < 4);
    g += `<button class="day ${isWorkday(toDate(day)) ? '' : 'off'} ${day === now ? 'today' : ''} ${day === selDay ? 'sel' : ''}" data-day="${day}" aria-label="${thDate(day)} ${evs.length} คำขอ">
      <b>${d}</b>${evs.map(q => `<span class="ev ${q.st === 0 ? 'pending' : ''}" style="--c:${CARS[q.car].color}">${q.st === 0 ? '…' : '✔'} ${esc(q.org || q.name)}</span>`).join('')}</button>`;
  }
  $('#cal').innerHTML = g;

  // รถว่าง/เต็มในวันที่เลือก
  $('#dayTitle').textContent = 'คิวรถ ' + thDate(selDay);
  $('#occ').innerHTML = CARS.map((c, i) => {
    const u = used(i, selDay), p = all.filter(q => q.car === i && q.date === selDay && q.st === 0).length;
    return bar(`${c.name} ${u >= c.cap ? '<span class="badge bad">เต็ม</span>' : '<span class="badge ok">ว่าง ' + (c.cap - u) + '</span>'}`, u, c.cap, c.color, ` / ${c.cap}`) +
      (p ? `<p class="small muted" style="margin:0">รอยืนยัน ${p} คำขอ</p>` : '');
  }).join('');

  const up = a.filter(q => holds(q) && q.st < 4 && q.date >= now).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 6);
  $('#upcoming').innerHTML = up.length ? up.map(q =>
    `<p style="margin:0 0 10px"><b>${thDate(q.date)}</b> · <span class="chip" style="--c:${CARS[q.car].color}">${CARS[q.car].name}</span><br>${esc(q.org || q.name)}<br>${badge(q.st)}</p>`).join('')
    : '<p class="muted">ยังไม่มี</p>';
}
$('#pills').onclick = e => { const b = e.target.closest('[data-car]'); if (b) { pick = +b.dataset.car; overview(); } };
$('#cal').onclick = e => { const b = e.target.closest('[data-day]'); if (b) { selDay = b.dataset.day; overview(); } };
$('#prev').onclick = () => { view.setMonth(view.getMonth() - 1); overview(); };
$('#next').onclick = () => { view.setMonth(view.getMonth() + 1); overview(); };

// ---------- คำขอ ----------
$('#fst').innerHTML = '<option value="">ทุกสถานะ</option>' + ALL_ST.map(s => `<option value="${s}">${statusName(s)}</option>`).join('');
function actions(q) {
  const b = [];
  if (q.st >= 0 && q.st < 4) b.push(`<button class="btn small" data-act="next" data-ref="${q.ref}">→ ${FLOW[q.st + 1]}</button>`);
  if (q.st === 0) b.push(`<button class="btn small danger" data-act="reject" data-ref="${q.ref}">ปฏิเสธ</button>`);
  if (q.st >= 1 && q.st < 4) b.push(`<button class="btn small danger" data-act="cancel" data-ref="${q.ref}">ยกเลิก</button>`);
  return b.join(' ');
}
function requests() {
  const text = $('#q').value.trim().toLowerCase(), st = $('#fst').value;
  const rows = load()
    .filter(q => st === '' || q.st === +st)
    .filter(q => !text || [q.ref, q.name, q.org, q.phone].join(' ').toLowerCase().includes(text))
    .sort((x, y) => (x.st === 0 ? -1 : 0) - (y.st === 0 ? -1 : 0) || x.date.localeCompare(y.date));
  $('#table').innerHTML = rows.length ? `<table>
    <thead><tr><th>เลขอ้างอิง / ผู้ติดต่อ</th><th>รถ / เส้นทาง</th><th>วันเดินทาง</th><th class="num">ค่าเช่า</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
    <tbody>${rows.map(q => `<tr>
      <td><b>${q.ref}</b><br>${esc(q.name)}${q.org ? '<br>' + esc(q.org) : ''}<br><span class="small muted">${esc(q.phone)}${q.who === 'gov' ? ' · ราชการ/รัฐวิสาหกิจ' : ''}</span></td>
      <td><span class="chip" style="--c:${CARS[q.car].color}">${CARS[q.car].name}</span><br><span class="small">${DEST[q.dest]}</span></td>
      <td>${thDate(q.date)}<br><span class="small muted">${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${q.people ? ' · ' + q.people + ' คน' : ''}</span></td>
      <td class="num">${baht(q.price)}</td>
      <td>${badge(q.st)}</td>
      <td>${actions(q)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">ไม่มีคำขอ</p>';
}
$('#q').oninput = requests;
$('#fst').onchange = requests;

function act(ref, kind) {
  const list = load(), q = list.find(x => x.ref === ref);
  if (!q) return;
  if (kind === 'next') {
    if (q.st === 0 && used(q.car, q.date) >= CARS[q.car].cap)
      return alert(`ยืนยันไม่ได้: ${CARS[q.car].name} วันที่ ${thDate(q.date)} เต็มแล้ว`);
    q.st++;
  } else {
    if (!confirm(`${kind === 'reject' ? 'ปฏิเสธ' : 'ยกเลิก'}คำขอ ${ref} ใช่หรือไม่`)) return;
    q.st = kind === 'reject' ? -1 : -2;
  }
  (q.log = q.log || []).push({ t: nowText(), st: q.st, by: STAFF });
  save(list);
  render();
  if ($('#vf').ref.value.trim().toUpperCase() === ref) verify(ref);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) act(b.dataset.ref, b.dataset.act);
});

// ---------- ตรวจใบประเมิน ----------
function verify(ref) {
  const q = findRef(ref);
  if (!q) {
    $('#vres').innerHTML = `<div class="note bad"><b>✖ ไม่พบเลขอ้างอิงนี้ในระบบ</b> ใบประเมินอาจไม่ถูกต้อง ห้ามรับเรื่องจนกว่าจะตรวจสอบ</div>`;
    return;
  }
  const again = priceOf(q.car, q.dest, q.date, q.trip);
  const match = again === q.price;
  $('#vres').innerHTML = `
    <div class="note ${match ? 'ok' : 'bad'}">${match
      ? `<b>✔ พบในระบบ และราคาตรงกับตารางอัตรา</b> (${baht(again)}) ไม่ต้องคำนวณใหม่`
      : `<b>⚠ ราคาในคำขอไม่ตรงกับตารางอัตราปัจจุบัน</b> คำขอ ${baht(q.price)} · ตาราง ${again == null ? 'ไม่มีอัตรา' : baht(again)} — ตารางอาจถูกปรับหลังออกใบประเมิน`}
      <br>คิว ${CARS[q.car].name} วันที่ ${thDate(q.date)}: ใช้แล้ว ${used(q.car, q.date)} / ${CARS[q.car].cap}</div>
    <div class="split"><div>${quoteHTML(q)}</div>
    <div class="card"><h3>ดำเนินการ</h3><p>${actions(q) || '<span class="muted">ไม่มีขั้นตอนถัดไป</span>'}</p>
      <h3>ประวัติ</h3><ul>${(q.log || []).map(l => `<li>${l.t} · ${statusName(l.st)} <span class="small muted">(${esc(l.by)})</span></li>`).join('')}</ul></div></div>`;
  drawQR(q);
}
$('#vf').onsubmit = e => { e.preventDefault(); verify($('#vf').ref.value); };

// ---------- รถและอัตรา ----------
$('#ver').textContent = SITE.rateVersion;
$('#rateList').innerHTML = CARS.map(C => `<div class="card" style="margin-bottom:20px">
  <span class="chip" style="--c:${C.color}">${C.group}</span> <b>${C.name}</b> · ${C.code} · ให้เช่าได้ ${C.cap} ${C.unit}/วัน
  <div class="scroll"><table><thead><tr><th>ระยะ</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr></thead>
  <tbody>${['near', 'far'].map(z => `<tr><td>${z === 'near' ? `ใกล้ (${ZONES.near.length} กลุ่มปลายทาง)` : `ไกล (${ZONES.far.length - (C.noDest.length)} กลุ่มปลายทาง)`}</td>${C.rates[z].map(n => `<td class="num">${n.toLocaleString('th-TH')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
</div>`).join('');

// ---------- รายงาน ----------
function reports() {
  const a = load(), held = a.filter(holds);
  const done = a.filter(q => q.st !== 0);
  $('#rstats').innerHTML = [
    ['คำขอทั้งหมด', a.length],
    ['อัตรายืนยัน', done.length ? Math.round(held.length / done.length * 100) + '%' : '–'],
    ['มูลค่าค่าเช่า (กันคิวแล้ว)', baht(held.reduce((s, q) => s + q.price, 0))],
  ].map(([t, n]) => `<div class="card">${t}<strong>${n}</strong></div>`).join('');
  const maxCar = Math.max(1, ...CARS.map((c, i) => held.filter(q => q.car === i).length));
  $('#byCar').innerHTML = CARS.map((c, i) => {
    const h = held.filter(q => q.car === i);
    return bar(`${c.name}<br><span class="small muted">${baht(h.reduce((s, q) => s + q.price, 0))}</span>`, h.length, maxCar, c.color, ' รายการ');
  }).join('');
  const maxSt = Math.max(1, ...ALL_ST.map(s => a.filter(q => q.st === s).length));
  $('#bySt').innerHTML = ALL_ST.map(s => bar(statusName(s), a.filter(q => q.st === s).length, maxSt, s < 0 ? 'var(--bad)' : s === 0 ? 'var(--gold)' : 'var(--ok)')).join('');
  const months = [...new Set(held.map(q => q.date.slice(0, 7)))].sort();
  const maxM = Math.max(1, ...months.map(m => held.filter(q => q.date.startsWith(m)).length));
  $('#byMonth').innerHTML = months.length ? months.map(m => bar(ymLabel(m), held.filter(q => q.date.startsWith(m)).length, maxM, 'var(--navy)', ' เที่ยว')).join('') : '<p class="muted">ยังไม่มีข้อมูล</p>';
}

$('#csv').onclick = () => {
  const head = ['เลขอ้างอิง', 'สถานะ', 'ชื่อ', 'หน่วยงาน', 'โทร', 'ประเภทผู้เช่า', 'รถ', 'ปลายทาง', 'วันเดินทาง', 'รูปแบบ', 'ผู้เดินทาง', 'ค่าเช่า', 'ออกเมื่อ'];
  const rows = load().map(q => [q.ref, statusName(q.st), q.name, q.org, q.phone, q.who === 'gov' ? 'ราชการ/รัฐวิสาหกิจ' : 'ทั่วไป',
    CARS[q.car].name, DEST[q.dest], q.date, q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว', q.people, q.price, q.made]);
  const csv = '﻿' + [head, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `คำขอเช่ารถ-${iso(today())}.csv`;
  a.click();
};

// ข้อมูลตัวอย่างสำหรับนำเสนอ
$('#seed').onclick = () => {
  const names = [['คุณสมชาย', 'บริษัท ตัวอย่าง จำกัด'], ['คุณวิภา', 'มหาวิทยาลัยตัวอย่าง'], ['คุณอนันต์', 'ชมรมผู้สูงอายุตัวอย่าง'], ['คุณมาลี', 'กรมตัวอย่าง'],
    ['คุณประเสริฐ', 'สมาคมท่องเที่ยวตัวอย่าง'], ['คุณจิราพร', ''], ['คุณธนา', 'โรงเรียนตัวอย่าง'], ['คุณสุดา', 'บริษัท ทัวร์ตัวอย่าง จำกัด']];
  const list = load(), base = firstBookable();
  names.forEach(([name, org], k) => {
    const car = k % 3 === 2 ? 2 : k % 2, dest = [0, 3, 5, 8, 2, 6, 9, 1][k], trip = k % 2;
    const date = iso(addDays(base, 2 + k * 4)), st = [0, 1, 2, 3, 0, 1, -1, 0][k];
    if (st >= 1 && used(car, date) >= CARS[car].cap) return;
    const log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
    for (let s = 1; s <= st; s++) log.push({ t: nowText(), st: s, by: STAFF });
    if (st < 0) log.push({ t: nowText(), st, by: STAFF });
    list.push({ ref: newRef(), made: nowText(), st, who: k === 3 ? 'gov' : 'general', name, org, phone: '08' + String(10000000 + k * 1234567).slice(0, 8),
      people: 20 + k * 5, car, dest, trip, date, price: priceOf(car, dest, date, trip), rateVersion: SITE.rateVersion, log });
    save(list);
  });
  view = new Date(base); view.setDate(1);
  render();
};
$('#wipe').onclick = () => { if (confirm('ล้างคำขอทั้งหมดในเครื่องนี้? ย้อนกลับไม่ได้')) { save([]); render(); } };

render();
