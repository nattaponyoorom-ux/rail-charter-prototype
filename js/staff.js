// =====================================================================
//  หลังบ้านเจ้าหน้าที่
// =====================================================================
const STAFF = 'เจ้าหน้าที่';
const ALL_ST = [0, 1, 2, 3, 4, -1, -2];
let pick = -1, view = new Date(), selDay = iso(today()), pendingImport = null;
view.setDate(1);
const DEFAULTS = JSON.parse(JSON.stringify({ cars: CARS.map(c => ({ cap: c.cap, rates: c.rates })), holidays: HOLIDAYS.extra, rateVersion: SITE.rateVersion }));
const ymLabel = ym => toDate(ym + '-01').toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
const bar = (label, n, max, color, extra = '') =>
  `<div><div style="display:flex;justify-content:space-between;gap:8px"><span>${label}</span><b>${n}${extra}</b></div>
   <div class="bar"><span style="width:${max ? Math.min(100, n / max * 100) : 0}%;--c:${color}"></span></div></div>`;
const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

// ---------- แถบด้านข้างและแท็บ ----------
function show(tab) {
  $$('.si[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab));
  $$('.tab').forEach(s => s.hidden = s.id !== 't-' + tab);
  $('#title').textContent = $(`.si[data-tab="${tab}"] .lbl`).textContent;
  $('#side').classList.remove('open');
}
$$('.si[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
$('#burger').onclick = () => $('#side').classList.toggle('open');
try { if (localStorage.getItem('sideMini') === '1') $('#side').classList.add('mini'); } catch {}
$('#collapse').onclick = () => { const m = $('#side').classList.toggle('mini'); try { localStorage.setItem('sideMini', m ? '1' : '0'); } catch {} };

function render() { overview(); requests(); reports(); fleet(); cloudCard(); }

// ---------- บันทึกขึ้นที่เก็บข้อมูลกลาง (Supabase หรือ GitHub) ----------
async function publish(q, msg) {
  if (!canWrite()) { toast(`บันทึกในเครื่องนี้แล้ว (${SB_ON ? 'ยังไม่ได้เข้าสู่ระบบ' : 'ยังไม่ได้เชื่อม GitHub'})`); return false; }
  try { await publishRecord(q, msg); const l = load(); const i = l.findIndex(x => x.ref === q.ref); if (i >= 0) { l[i].pub = true; save(l); } toast(`อัปเดตขึ้น${CLOUD}แล้ว`); return true; }
  catch (e) { toast(`อัปเดต${CLOUD}ไม่สำเร็จ: ${e.message} (ข้อมูลยังอยู่ในเครื่องนี้)`, true); return false; }
}
async function refresh() {
  $('#sync').textContent = 'กำลังโหลด…';
  showSync(await syncAll());
  render();
}
$('#refresh').onclick = refresh;

function cloudCard() {
  const on = canWrite(), tab = SB_ON ? 'sb' : 'github';
  const [title, text] = SB_ON
    ? (on ? ['● เข้าสู่ระบบแล้ว', `${esc(sbUser?.email || '')}<br>ยืนยันคิวและแก้ข้อมูลแล้ว ทุกเครื่องเห็นทันที`]
      : sbUser ? ['○ บัญชีนี้ไม่ใช่เจ้าหน้าที่', 'ดูคิวได้ แต่ยืนยันและแก้ข้อมูลไม่ได้'] : ['○ ยังไม่เข้าสู่ระบบ', 'ดูคิวได้ แต่ยืนยันและแก้ข้อมูลไม่ได้'])
    : (on ? ['● เชื่อม GitHub แล้ว', 'การยืนยันและแก้อัตราจะอัปเดตขึ้น repo ทันที'] : ['○ ยังไม่เชื่อม GitHub', 'ตอนนี้แก้ได้เฉพาะในเครื่องนี้']);
  $('#ghCard').innerHTML = `<b>${title}</b> ${text}
    <button class="btn small" style="margin-top:10px;background:#fff;color:var(--ink);border-color:#fff" onclick="show('${tab}')">${on ? 'ตั้งค่า' : SB_ON ? 'เข้าสู่ระบบ' : 'เชื่อมต่อ'}</button>`;
}

// ---------- ภาพรวม ----------
function overview() {
  const all = load(), a = all.filter(q => pick < 0 || q.car === pick), now = iso(today()), in7 = iso(addDays(today(), 7));
  const pend = all.filter(q => q.st === 0).length;
  $('#cPending').hidden = !pend; $('#cPending').textContent = pend;
  $('#pills').innerHTML = [['ทุกกลุ่ม', -1, '#14142B'], ...CARS.map((c, i) => [c.name, i, c.color])]
    .map(([n, i, c]) => `<button class="pill" style="--c:${c}" data-car="${i}" aria-pressed="${pick === i}">${n}<b>${all.filter(q => i < 0 || q.car === i).length}</b></button>`).join('');
  $('#stats').innerHTML = [
    ['inbox', 'คำขอใหม่ รอยืนยัน', a.filter(q => q.st === 0).length, 'var(--warn)', 'var(--warn-bg)'],
    ['ok', 'กันคิวแล้ว', a.filter(q => q.st >= 1 && q.st < 4).length, 'var(--ok)', 'var(--ok-bg)'],
    ['calendar', 'เดินทางภายใน 7 วัน', a.filter(q => holds(q) && q.st < 4 && q.date >= now && q.date <= in7).length, 'var(--bad)', 'var(--bad-bg)'],
    ['baht', 'มูลค่าที่กันคิวแล้ว', baht(a.filter(holds).reduce((s, q) => s + q.price, 0)), 'var(--brand)', 'var(--soft)'],
  ].map(([i, t, n, c, bg]) => `<div class="card"><span class="ib" style="color:${c};background:${bg}">${ic(i)}</span>${t}<strong style="color:${c}">${n}</strong></div>`).join('');

  $('#month').textContent = view.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const ym = iso(view).slice(0, 7), days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(view.getDay());
  for (let d = 1; d <= days; d++) {
    const day = `${ym}-${String(d).padStart(2, '0')}`;
    const evs = a.filter(q => covers(q, day) && q.st >= 0 && q.st < 4);   // ไป-กลับคนละวัน แสดงทุกวันที่รถไม่อยู่
    g += `<button class="day ${isWorkday(toDate(day)) ? '' : 'off'} ${day === now ? 'today' : ''} ${day === selDay ? 'sel' : ''}" data-day="${day}" aria-label="${thDate(day)} ${evs.length} คำขอ">
      <b>${d}</b>${evs.map(q => `<span class="ev ${q.st === 0 ? 'pending' : ''}" style="--c:${CARS[q.car].color}">${q.st === 0 ? '…' : '✔'} ${q.date !== day ? '↺ ' : ''}${esc(q.org || q.name || q.ref)}</span>`).join('')}</button>`;
  }
  $('#cal').innerHTML = g;

  $('#dayTitle').textContent = 'คิวรถ ' + thDate(selDay);
  $('#occ').innerHTML = CARS.map((c, i) => {
    const u = used(i, selDay), p = all.filter(q => q.car === i && covers(q, selDay) && q.st === 0).length;
    return bar(`${c.name} ${u >= c.cap ? '<span class="badge bad">เต็ม</span>' : `<span class="badge ok">ว่าง ${c.cap - u}</span>`}`, u, c.cap, c.color, ` / ${c.cap}`) +
      (p ? `<p class="small muted" style="margin:0">รอยืนยัน ${p} คำขอ</p>` : '');
  }).join('');

  const up = a.filter(q => holds(q) && q.st < 4 && q.date >= now).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 6);
  $('#upcoming').innerHTML = up.length ? up.map(q =>
    `<p style="margin:0 0 12px"><b>${thDate(q.date)}</b> <span class="chip" style="--c:${CARS[q.car].color}">${CARS[q.car].name}</span><br>${esc(q.org || q.name || q.ref)}<br>${badge(q.st)}</p>`).join('')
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
  if (q.st >= 0 && q.st < 4) b.push(`<button class="btn small grad" data-act="next" data-ref="${q.ref}">→ ${FLOW[q.st + 1]}</button>`);
  if (q.st === 0) b.push(`<button class="btn small danger" data-act="reject" data-ref="${q.ref}">ปฏิเสธ</button>`);
  if (q.st >= 1 && q.st < 4) b.push(`<button class="btn small danger" data-act="cancel" data-ref="${q.ref}">ยกเลิก</button>`);
  if (!q.pub && q.st != null && canWrite()) b.push(`<button class="btn small soft" data-act="push" data-ref="${q.ref}">${ic('cloud')} อัปขึ้น${CLOUD}</button>`);
  return `<div class="actions" style="margin:0;gap:6px">${b.join('')}</div>`;
}
function requests() {
  const text = $('#q').value.trim().toLowerCase(), st = $('#fst').value;
  const rows = load()
    .filter(q => q.st != null && (st === '' || q.st === +st))
    .filter(q => !text || [q.ref, q.name, q.org, q.phone].join(' ').toLowerCase().includes(text))
    .sort((x, y) => (y.st === 0) - (x.st === 0) || x.date.localeCompare(y.date));
  $('#table').innerHTML = rows.length ? `<table>
    <thead><tr><th>เลขอ้างอิง / ผู้ติดต่อ</th><th>รถ / เส้นทาง</th><th>วันเดินทาง</th><th class="num">ค่าเช่า</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
    <tbody>${rows.map(q => `<tr>
      <td><b>${q.ref}</b> ${q.pub ? `<span title="อยู่ใน${CLOUD}แล้ว" style="color:var(--ok)">${ic('cloud')}</span>` : ''}
        ${q.st === 0 && priceOf(q.car, q.dest, q.date, q.trip, q.back) !== q.price ? '<br><span class="badge bad">ราคาไม่ตรงตาราง</span>' : ''}
        <br>${q.name ? esc(q.name) : `<span class="muted">${SB_ON && !canWrite() ? 'เข้าสู่ระบบเพื่อดูผู้ติดต่อ' : 'ไม่มีข้อมูลผู้ติดต่อในเครื่องนี้'}</span>`}${q.org ? '<br>' + esc(q.org) : ''}
        <br><span class="small muted">${esc(q.phone || '')}</span></td>
      <td><span class="chip" style="--c:${CARS[q.car].color}">${CARS[q.car].name}</span><br><span class="small">${DEST[q.dest]}</span></td>
      <td>${thDate(q.date)}${lastDay(q) !== q.date ? `<br>กลับ ${thDate(lastDay(q))}` : ''}<br><span class="small muted">${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${q.people ? ' · ' + q.people + ' คน' : ''}</span></td>
      <td class="num">${baht(q.price)}</td>
      <td>${badge(q.st)}</td>
      <td>${actions(q)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">ไม่มีคำขอ</p>';
}
$('#q').oninput = requests;
$('#fst').onchange = requests;

async function act(ref, kind) {
  if (kind !== 'push' && canWrite()) showSync(await syncAll());   // ดึงคิวล่าสุดก่อน กันยืนยันซ้อน
  const list = load(), q = list.find(x => x.ref === ref);
  if (!q) return;
  if (kind === 'push') return publish(q, `เพิ่มคำขอ ${ref}`).then(render);
  let st;
  if (kind === 'next') {
    const f = q.st === 0 && freeSpan(q.car, q.date, lastDay(q), q.ref);   // ไป-กลับ: ต้องว่างทุกวันจนถึงวันกลับ
    if (f && f.left <= 0)
      return render(), toast(`ยืนยันไม่ได้: ${CARS[q.car].name} วันที่ ${thDate(f.day)} เต็มแล้ว`, true);
    st = q.st + 1;
  } else {
    if (!confirm(`${kind === 'reject' ? 'ปฏิเสธ' : 'ยกเลิก'}คำขอ ${ref} ใช่หรือไม่`)) return render();
    st = kind === 'reject' ? -1 : -2;
  }
  // Supabase: เปลี่ยนสถานะในฐานข้อมูล (ตรวจคิวเต็มอีกชั้น กันเจ้าหน้าที่ 2 คนยืนยันพร้อมกันจนเกินจำนวนรถ)
  if (SB_ON && q.pub && canWrite()) {
    try { Object.assign(q, await sbSetStatus(q, st, `${ref}: ${statusName(st)}`), { pub: true }); save(list); toast(`${statusName(st)} · อัปเดตขึ้น${CLOUD}แล้ว`); }
    catch (e) { toast('เปลี่ยนสถานะไม่สำเร็จ: ' + e.message, true); showSync(await syncAll()); }
    render();
    if ($('#vf').ref.value.trim().toUpperCase() === ref) verify(ref);
    return;
  }
  q.st = st;
  (q.log = q.log || []).push({ t: nowText(), st: q.st, by: STAFF });
  save(list);
  render();
  await publish(q, `${ref}: ${statusName(q.st)}`);
  render();
  if ($('#vf').ref.value.trim().toUpperCase() === ref) verify(ref);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { b.disabled = true; act(b.dataset.ref, b.dataset.act); }
});

// ---------- นำเข้าคำขอจากลิงก์/QR ของลูกค้า ----------
function previewImport(link) {
  const m = String(link).match(/#import=([A-Za-z0-9_-]+)/);
  const q = m && unpackRequest(m[1]);
  $('#cImport').hidden = !q;
  if (!q) { $('#impRes').innerHTML = note('bad', 'alert', 'ลิงก์ไม่ถูกต้องหรือข้อมูลเสียหาย'); return; }
  pendingImport = q;
  const again = priceOf(q.car, q.dest, q.date, q.trip, q.back);
  const exists = findRef(q.ref);
  const { left, day } = freeSpan(q.car, q.date, lastDay(q), q.ref);
  const when = lastDay(q) !== q.date ? `ช่วง ${thDate(q.date)} – ${thDate(lastDay(q))}` : `วันที่ ${thDate(q.date)}`;
  $('#impRes').innerHTML =
    (again === q.price ? note('ok', 'ok', `ราคาตรงกับตารางอัตรา (${baht(again)})`) : note('bad', 'alert', `ราคาในลิงก์ (${baht(q.price)}) ไม่ตรงกับตาราง (${again == null ? 'ไม่มีอัตรา' : baht(again)}) — ระบบจะใช้ราคาตามตาราง`)) +
    (left > 0 ? note('ok', 'calendar', `คิว ${CARS[q.car].name} ${when} ว่าง ${left} / ${CARS[q.car].cap}`) : note('bad', 'calendar', `คิว ${CARS[q.car].name} วันที่ ${thDate(day)} เต็มแล้ว (${when})`)) +
    (exists?.st != null && exists.pub ? note('', 'help', `เลขอ้างอิงนี้อยู่ในคิวแล้ว (${statusName(exists.st)}) การนำเข้าจะเติมข้อมูลผู้ติดต่อในเครื่องนี้เท่านั้น`) : '') +
    `<div class="split"><div>${quoteHTML({ ...q, price: again ?? q.price })}</div>
     <div class="card"><h3>นำเข้าคิว</h3><p class="muted">บันทึกคำขอนี้เป็น "รอเจ้าหน้าที่ยืนยัน" ${!canWrite() ? 'ในเครื่องนี้' : SB_ON ? 'และบันทึกขึ้นฐานข้อมูล (ชื่อและเบอร์โทรเห็นเฉพาะเจ้าหน้าที่)' : 'และอัปขึ้น GitHub (ไม่รวมชื่อและเบอร์โทร)'}</p>
     <button class="btn grad" id="doImport" ${again == null ? 'disabled' : ''}>${ic('download')} นำเข้าคิว</button></div></div>`;
  show('import');
  const btn = $('#doImport');
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    const list = load(), i = list.findIndex(x => x.ref === q.ref);
    if (i >= 0) {
      Object.assign(list[i], { name: q.name, org: q.org, phone: q.phone });
      save(list); toast('เติมข้อมูลผู้ติดต่อแล้ว');
    } else {
      const rec = { ...q, price: again, st: 0, log: [{ t: q.made, st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }, { t: nowText(), st: 0, by: STAFF + ' นำเข้าคิว' }] };
      save([...list, rec]);
      await publish(rec, `เพิ่มคำขอ ${rec.ref}`);
    }
    history.replaceState(null, '', location.pathname);
    $('#cImport').hidden = true; pendingImport = null;
    render(); show('requests');
  };
}
$('#impForm').onsubmit = e => { e.preventDefault(); previewImport($('#impForm').link.value); };

// ---------- ตรวจใบประเมิน ----------
function verify(ref) {
  const q = findRef(ref);
  if (!q || q.st == null) {
    $('#vres').innerHTML = note('bad', 'alert', '<b>ไม่พบเลขอ้างอิงนี้ในคิว</b> ใบประเมินอาจไม่ถูกต้อง หรือยังไม่ได้นำเข้า ห้ามรับเรื่องจนกว่าจะตรวจสอบ');
    return;
  }
  const again = priceOf(q.car, q.dest, q.date, q.trip, q.back);
  $('#vres').innerHTML =
    (again === q.price ? note('ok', 'ok', `<b>พบในคิว และราคาตรงกับตารางอัตรา</b> (${baht(again)}) ไม่ต้องคำนวณใหม่`)
      : note('bad', 'alert', `<b>ราคาในคิวไม่ตรงกับตารางอัตราปัจจุบัน</b> คิว ${baht(q.price)} · ตาราง ${again == null ? 'ไม่มีอัตรา' : baht(again)} — อาจมีการปรับอัตราหลังออกใบประเมิน`)) +
    note('info', 'calendar', `คิว ${CARS[q.car].name} ${lastDay(q) !== q.date ? `ช่วง ${thDate(q.date)} – ${thDate(lastDay(q))}: ใช้แล้วสูงสุด ${CARS[q.car].cap - freeSpan(q.car, q.date, lastDay(q)).left}` : `วันที่ ${thDate(q.date)}: ใช้แล้ว ${used(q.car, q.date)}`} / ${CARS[q.car].cap} · ${q.pub ? `อยู่ใน${CLOUD}แล้ว` : 'อยู่ในเครื่องนี้เท่านั้น'}`) +
    `<div class="split"><div>${quoteHTML(q)}</div>
    <div class="card"><h3>ดำเนินการ</h3>${actions(q)}
      <h3 style="margin-top:20px">ประวัติ</h3><ul>${(q.log || []).map(l => `<li>${esc(l.t)} · ${statusName(l.st)} <span class="small muted">(${esc(l.by)})</span></li>`).join('')}</ul></div></div>`;
  drawQR($('#vres .qr'), trackLink(q.ref));
}
$('#vf').onsubmit = async e => { e.preventDefault(); showSync(await syncAll()); verify($('#vf').ref.value); };

// ---------- รถ อัตรา วันหยุด ----------
function rateForm(src) {
  const f = $('#rateForm');
  f.rateVersion.value = src.rateVersion;
  f.holidays.value = src.holidays.join('\n');
  const head = '<tr><th>ระยะ</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr>';
  $('#rateCars').innerHTML = CARS.map((C, i) => `<div class="card" style="margin-top:20px">
    <div class="toolbar"><div style="flex:1 1 260px"><span class="chip" style="--c:${C.color}">${C.group}</span> <b>${C.name}</b><br><span class="small muted">${C.code}</span></div>
      <label style="flex:0 1 220px">จำนวนที่ให้เช่าได้ต่อวัน (${C.unit}) <input type="number" min="0" max="99" name="cap${i}" value="${src.cars[i].cap}"></label></div>
    <div class="scroll" style="margin-top:12px"><table><thead>${head}</thead><tbody>
    ${['near', 'far'].map(z => `<tr><td>${z === 'near' ? 'ใกล้' : 'ไกล'}</td>${src.cars[i].rates[z].map((n, k) => `<td><input type="number" min="0" step="1" name="r${i}${z}${k}" value="${n}" aria-label="${C.name} ${z === 'near' ? 'ใกล้' : 'ไกล'} ช่อง ${k + 1}"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div></div>`).join('');
}
const currentRates = () => ({ cars: CARS.map(c => ({ cap: c.cap, rates: c.rates })), holidays: HOLIDAYS.extra, rateVersion: SITE.rateVersion });
$('#rateReset').onclick = async () => { showSync(await syncAll()); rateForm(currentRates()); toast('โหลดค่าล่าสุดแล้ว'); };
$('#rateForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, num = n => f.elements.namedItem(n) ? Math.max(0, Math.round(+f.elements.namedItem(n).value || 0)) : null;
  const holidaysExtra = f.holidays.value.split(/\s+/).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const bad = f.holidays.value.split(/\s+/).filter(d => d && !/^\d{4}-\d{2}-\d{2}$/.test(d));
  if (bad.length) return toast('รูปแบบวันหยุดไม่ถูกต้อง: ' + bad.slice(0, 3).join(', ') + ' (ต้องเป็น 2027-02-21)', true);
  const rateVersion = cleanText(f.rateVersion.value, 120) || DEFAULTS.rateVersion;
  if (!canWrite()) return toast(needLogin(), true);
  if (!confirm('เผยแพร่อัตราและจำนวนรถชุดนี้ให้หน้าเว็บลูกค้าทุกเครื่องใช้ทันที?')) return;
  try {
    // ดึงข้อมูลล่าสุดก่อน แล้วแทนเฉพาะจำนวนรถและอัตรา (รถที่ไม่มีช่องในฟอร์ม เช่น เพิ่งถูกเพิ่มโดยคนอื่น ใช้ค่าเดิม)
    showSync(await saveConfig(() => ({
      rateVersion, holidaysExtra,
      cars: CARS.map((c, i) => num('cap' + i) === null ? c : { ...c, cap: Math.min(99, num('cap' + i)),
        rates: { near: [0, 1, 2, 3].map(k => num(`r${i}near${k}`)), far: [0, 1, 2, 3].map(k => num(`r${i}far${k}`)) } }),
    }), 'อัปเดตอัตราค่าเช่าและจำนวนรถ'));
    rateForm(currentRates()); render(); toast(`เผยแพร่อัตราขึ้น${CLOUD}แล้ว`);
  } catch (err) { toast('เผยแพร่ไม่สำเร็จ: ' + err.message, true); }
};

// ---------- จัดการรถ: เพิ่ม/แก้ไข ภาพ สิ่งอำนวยความสะดวก ----------
let draft = null, draftIdx = -1;
const localPrev = {};                          // ภาพที่เพิ่งอัปโหลด แสดงจากเครื่องนี้ก่อน
const prevSrc = f => localPrev[f] || imgUrl(f);
const CF = k => $('#carForm').elements.namedItem(k);

function fleet() {
  $('#fleet').innerHTML = CARS.map((C, i) => `<article class="card ${C.hidden ? 'off' : ''}">
    ${C.imgs[0] ? `<img src="${esc(prevSrc(C.imgs[0]))}" alt="" loading="lazy">` : `<div class="noimg">${ic('train', 32)}</div>`}
    <div class="pad">
      <div><span class="chip" style="--c:${C.color}">${esc(C.group || 'ไม่ระบุกลุ่ม')}</span> ${C.hidden ? '<span class="badge bad">ซ่อนอยู่</span>' : ''}</div>
      <b>${esc(C.name)}</b>
      <span class="small muted">ให้เช่าได้ ${C.cap} ${esc(C.unit)}/วัน · ภาพ ${C.imgs.length} · สิ่งอำนวยความสะดวก ${C.features.length} รายการ</span>
      ${startPrice(C) ? '' : '<span class="small" style="color:var(--bad);font-weight:700">ยังไม่มีอัตราค่าเช่า</span>'}
      <button class="btn small soft" type="button" data-edit="${i}">${ic('edit')} แก้ไข</button>
    </div></article>`).join('');
}
$('#fleet').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) editCar(+b.dataset.edit); };
$('#addCar').onclick = () => {
  if (CARS.length >= MAX_CARS) return toast(`เพิ่มได้สูงสุด ${MAX_CARS} รายการ`, true);
  editCar(CARS.length);
};

function editCar(i) {
  const isNew = i >= CARS.length;
  draftIdx = i;
  draft = JSON.parse(JSON.stringify(isNew ? blankCar() : CARS[i]));
  if (isNew) draft.group = 'กลุ่ม ' + (CARS.length + 1);
  ['group', 'name', 'code', 'use', 'unit', 'cap'].forEach(k => CF(k).value = draft[k]);
  CF('seats').value = draft.seats || 0;
  CF('wait').value = draft.wait || 0;
  CF('about').value = draft.about || '';
  CF('srcName').value = draft.src?.[0] || ''; CF('srcUrl').value = draft.src?.[1] || '';
  CF('features').value = draft.features.join('\n');
  CF('off').checked = !!draft.hidden;
  $('#carTitle').textContent = isNew ? 'เพิ่มรถใหม่' : 'แก้ไข: ' + draft.name;
  $('#swatches').innerHTML = [...new Set([...CAR_COLORS, draft.color])].map(c =>
    `<label style="--c:${c}" title="${c}"><input type="radio" name="color" value="${c}" ${c === draft.color ? 'checked' : ''} aria-label="สีป้าย ${c}"></label>`).join('');
  $('#carRates').innerHTML = ['near', 'far'].map(z => `<tr><td>${z === 'near' ? 'ใกล้' : 'ไกล'}</td>${draft.rates[z].map((n, k) =>
    `<td><input type="number" min="0" step="1" name="cr${z}${k}" value="${n}" aria-label="${z === 'near' ? 'ระยะใกล้' : 'ระยะไกล'} ช่อง ${k + 1}"></td>`).join('')}</tr>`).join('');
  $('#carDests').innerHTML = DEST.map((d, k) =>
    `<label class="check small"><input type="checkbox" name="nd" value="${k}" ${draft.noDest.includes(k) ? 'checked' : ''}> ${isNear(k) ? 'ใกล้' : 'ไกล'}: ${esc(d)}${DESTS[k].hidden ? ' <span class="muted">(ซ่อนอยู่)</span>' : ''}</label>`).join('');
  $('#carRes').innerHTML = '';
  upHint(); thumbs(); preview();
  $('#fleetList').hidden = true; $('#carForm').hidden = false;
  show('fleet'); window.scrollTo(0, 0);
}
function closeCar() { draft = null; $('#carForm').hidden = true; $('#fleetList').hidden = false; fleet(); }
$('#carBack').onclick = $('#carCancel').onclick = closeCar;

// อ่านค่าจากฟอร์มเข้า draft
function readDraft() {
  const num = v => Math.max(0, Math.round(+v || 0)), t = (k, n) => cleanText(CF(k).value, n);
  Object.assign(draft, {
    group: t('group', 40), name: t('name', 80), code: t('code', 200), use: t('use', 200),
    unit: t('unit', 30) || 'คัน', cap: Math.min(99, num(CF('cap').value)),
    color: ($('#carForm input[name=color]:checked') || {}).value || draft.color,
    features: CF('features').value.split('\n').map(s => cleanText(s, 120)).filter(Boolean).slice(0, 20),
    rates: { near: [0, 1, 2, 3].map(k => num(CF('crnear' + k).value)), far: [0, 1, 2, 3].map(k => num(CF('crfar' + k).value)) },
    noDest: [...$$('#carDests input:checked')].map(x => +x.value),
    hidden: CF('off').checked,
    seats: Math.min(9999, num(CF('seats').value)),
    wait: Math.min(1e6, num(CF('wait').value)),
    about: cleanText(CF('about').value, 600) || '',
  });
  const sn = cleanText(CF('srcName').value, 120), su = CF('srcUrl').value.trim();
  draft.src = sn && okSrc([sn, su]) ? [sn, su] : null;
}
function preview() {
  if (!draft) return;
  readDraft();
  $('#carPreview').innerHTML = (draft.hidden ? note('bad', 'alert', 'รถนี้ถูกซ่อน ลูกค้าจะไม่เห็น') : '') +
    carCard({ ...draft, name: draft.name || 'ชื่อรถ', imgs: draft.imgs.map(prevSrc) }, draftIdx);
}
$('#carForm').oninput = $('#carForm').onchange = e => { if (e.target.type !== 'file' && e.target.id !== 'imgUrlIn') preview(); };

// ภาพ
function thumbs() {
  $('#thumbs').innerHTML = draft.imgs.length ? draft.imgs.map((f, k) => `<div class="thumb ${k ? '' : 'main'}">
    <img src="${esc(prevSrc(f))}" alt="ภาพที่ ${k + 1}">
    <div class="row">${k ? `<button type="button" class="btn small line" data-img="main" data-k="${k}">${ic('star', 16)} ตั้งเป็นภาพหลัก</button>`
      : '<span class="small" style="padding:4px 6px;font-weight:700;flex:1">★ ภาพหลัก</span>'}
      <button type="button" class="btn small danger" data-img="del" data-k="${k}" aria-label="เอาภาพที่ ${k + 1} ออก">${ic('x', 16)} เอาออก</button></div></div>`).join('')
    : '<p class="muted" style="margin:0">ยังไม่มีภาพ</p>';
}
$('#thumbs').onclick = e => {
  const b = e.target.closest('[data-img]'); if (!b) return;
  const [f] = draft.imgs.splice(+b.dataset.k, 1);
  if (b.dataset.img === 'main') draft.imgs.unshift(f);
  thumbs(); preview();
};
function upHint() {
  const on = canWrite();
  $('#imgFile').disabled = !on;
  $('#upHint').textContent = on ? `ภาพขึ้น${SB_ON ? 'ที่เก็บไฟล์' : ' repo '}ทันที แต่ต้องกด "บันทึกและเผยแพร่" ภาพจึงจะผูกกับรถ` : '— ' + needLogin();
}
$('#imgFile').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!canWrite()) return toast(needLogin(), true);
  for (const file of files) {
    if (draft.imgs.length >= 12) { toast('ใส่ภาพได้สูงสุด 12 ภาพต่อรถ', true); break; }
    $('#upHint').textContent = `กำลังย่อและอัปโหลด ${file.name}…`;
    try { const { path, dataUrl } = await uploadCarImage(file); localPrev[path] = dataUrl; draft.imgs.push(path); thumbs(); preview(); }
    catch (err) { toast(`อัปโหลด ${file.name} ไม่สำเร็จ: ${err.message}`, true); }
  }
  upHint();
};
$('#addImgUrl').onclick = () => {
  const u = $('#imgUrlIn').value.trim();
  if (!/^https:\/\//.test(u) || !okImg(u)) return toast('ลิงก์ภาพต้องขึ้นต้นด้วย https:// และไม่มีช่องว่าง', true);
  if (draft.imgs.length >= 12) return toast('ใส่ภาพได้สูงสุด 12 ภาพต่อรถ', true);
  draft.imgs.push(u); $('#imgUrlIn').value = ''; thumbs(); preview();
};

// บันทึก
$('#carForm').onsubmit = async e => {
  e.preventDefault(); readDraft();
  const res = $('#carRes');
  if (!draft.name) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่ชื่อรถ');
  if (CF('srcName').value.trim() && !draft.src) return res.innerHTML = note('bad', 'alert', 'ลิงก์แหล่งอ้างอิงต้องขึ้นต้นด้วย https://');
  if (!canWrite()) return res.innerHTML = note('bad', 'alert', needLogin());
  const isNew = draftIdx >= CARS.length;
  if (!confirm(`${isNew ? 'เพิ่ม' : 'บันทึก'} "${draft.name}" แล้วเผยแพร่ให้หน้าเว็บลูกค้าทุกเครื่องใช้ทันที?`)) return;
  const btn = e.submitter; if (btn) btn.disabled = true;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    // ดึงข้อมูลล่าสุดก่อน (กันทับงานของเจ้าหน้าที่คนอื่น) แล้วแทนเฉพาะรถคันนี้ / ต่อท้ายถ้าเป็นรถใหม่
    showSync(await saveConfig(() => {
      if (isNew && CARS.length >= MAX_CARS) throw new Error(`มีรถครบ ${MAX_CARS} รายการแล้ว`);
      const cars = CARS.slice();
      cars[isNew ? CARS.length : draftIdx] = draft;
      return { cars };
    }, `${isNew ? 'เพิ่มรถ' : 'แก้ไขรถ'}: ${draft.name}`));
    toast(`${isNew ? 'เพิ่ม' : 'บันทึก'}รถ "${draft.name}" ขึ้น${CLOUD}แล้ว`);
    closeCar(); rateForm(currentRates()); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
  finally { if (btn) btn.disabled = false; }
};

// ---------- ปลายทางและสถานี ----------
let destDraft = [], destBase = 0;
const clone = o => JSON.parse(JSON.stringify(o));
function destUse(i) {
  const req = load().filter(q => q.dest === i && q.st != null).length;
  const cars = CARS.filter(c => !c.noDest.includes(i)).length;
  const pl = PLACES.filter(p => p.dest === i).length;
  return `ใช้ได้กับรถ ${cars} กลุ่ม · ที่เที่ยว ${pl} แห่ง · คำขอ ${req} รายการ`;
}
function destForm(reset) {
  if (reset) { destDraft = clone(DESTS); destBase = DESTS.length; }
  $('#destList').innerHTML = destDraft.map((d, i) => `<div class="card dcard ${d.hidden ? 'off' : ''}" data-d="${i}">
    <div class="toolbar">
      <b style="flex:1 1 200px">กลุ่มที่ ${i + 1} ${i >= destBase ? '<span class="badge ok">ใหม่</span>' : ''} ${d.hidden ? '<span class="badge bad">ซ่อนอยู่</span>' : ''}<br><span class="small muted" style="font-weight:400">${destUse(i)}</span></b>
      <label style="flex:0 1 200px">ระยะ (ใช้คิดราคา)<select data-zone><option value="near" ${d.zone === 'near' ? 'selected' : ''}>ใกล้</option><option value="far" ${d.zone === 'far' ? 'selected' : ''}>ไกล</option></select></label>
      <label class="check" style="flex:0 1 auto"><input type="checkbox" data-hide ${d.hidden ? 'checked' : ''}> ซ่อน</label>
    </div>
    <div class="stations">${d.stations.map((s, k) => `<span class="st">${esc(s)}<button type="button" data-rm="${k}" aria-label="ลบสถานี ${esc(s)}">${ic('x', 14)}</button></span>`).join('')}
      ${d.stations.length ? '' : '<span class="small" style="color:var(--bad);font-weight:700">ต้องมีอย่างน้อย 1 สถานี</span>'}</div>
    <div class="toolbar" style="margin-top:10px"><label>เพิ่มสถานี <input data-new maxlength="40" placeholder="ชื่อสถานี แล้วกด Enter"></label>
      <button type="button" class="btn small line" data-add>${ic('plus')} เพิ่ม</button></div>
  </div>`).join('');
}
function addStation(card) {
  const i = +card.dataset.d, inp = $('[data-new]', card), names = inp.value.split(/[,،]/).map(s => cleanText(s, 40)).filter(Boolean);
  if (!names.length) return;
  const d = destDraft[i], dup = names.filter(n => destDraft.some((x, k) => k !== i && x.stations.includes(n)));
  d.stations = [...new Set([...d.stations, ...names])].slice(0, 20);
  destForm();
  const again = $(`[data-d="${i}"] [data-new]`); again?.focus();
  if (dup.length) toast(`หมายเหตุ: ${dup.join(', ')} มีอยู่ในกลุ่มอื่นด้วย`);
}
$('#destList').addEventListener('click', e => {
  const card = e.target.closest('[data-d]'); if (!card) return;
  const i = +card.dataset.d;
  if (e.target.closest('[data-rm]')) { destDraft[i].stations.splice(+e.target.closest('[data-rm]').dataset.rm, 1); destForm(); }
  if (e.target.closest('[data-add]')) addStation(card);
});
$('#destList').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-new]')) { e.preventDefault(); addStation(e.target.closest('[data-d]')); } });
$('#destList').addEventListener('change', e => {
  const card = e.target.closest('[data-d]'); if (!card) return;
  const d = destDraft[+card.dataset.d];
  if (e.target.matches('[data-zone]')) d.zone = e.target.value;
  if (e.target.matches('[data-hide]')) { d.hidden = e.target.checked; destForm(); }
});
$('#addDest').onclick = () => {
  if (destDraft.length >= MAX_DESTS) return toast(`เพิ่มได้สูงสุด ${MAX_DESTS} กลุ่ม`, true);
  destDraft.push({ zone: 'near', stations: [], hidden: false }); destForm();
  $(`[data-d="${destDraft.length - 1}"] [data-new]`).focus();
};
$('#resetDests').onclick = async () => { showSync(await syncAll()); destForm(true); toast('โหลดค่าล่าสุดแล้ว'); };
$('#saveDests').onclick = async () => {
  const res = $('#destRes'), empty = destDraft.findIndex(d => !d.stations.length);
  if (empty >= 0) return res.innerHTML = note('bad', 'alert', `กลุ่มที่ ${empty + 1} ยังไม่มีสถานี กรุณาเพิ่มอย่างน้อย 1 สถานี`);
  if (!confirm('เผยแพร่ปลายทางและสถานีชุดนี้ให้หน้าเว็บลูกค้าใช้ทันที?')) return;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await saveConfig(() => {
      // กลุ่มเดิมแทนตามลำดับ · กลุ่มใหม่ต่อท้ายรายการล่าสุด (กันชนกับกลุ่มที่คนอื่นเพิ่งเพิ่ม)
      const out = DESTS.map((x, i) => i < destBase ? destDraft[i] : x);
      out.push(...destDraft.slice(destBase));
      if (out.length > MAX_DESTS) throw new Error(`เกิน ${MAX_DESTS} กลุ่ม`);
      return { dests: out };
    }, 'แก้ไขปลายทางและสถานี'));
    res.innerHTML = note('ok', 'ok', `เผยแพร่ปลายทางและสถานีขึ้น${CLOUD}แล้ว`);
    destForm(true); placeForm(true); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- ที่เที่ยว ----------
let placeDraft = [];
const destOptions = sel => DEST.map((d, k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${k + 1}. ${esc(d)}${DESTS[k].hidden ? ' (ซ่อน)' : ''}</option>`).join('');
function placeForm(reset) {
  if (reset) placeDraft = clone(PLACES);
  $('#placeList').innerHTML = placeDraft.length ? placeDraft.map((p, i) => `<div class="card prow" data-p="${i}">
    <label class="pi">ไอคอน <input data-k="icon" value="${esc(p.icon)}" maxlength="8"></label>
    <label>ชื่อสถานที่ <input data-k="name" value="${esc(p.name)}" maxlength="60"></label>
    <label>กลุ่มปลายทาง <select data-k="dest">${destOptions(p.dest)}</select></label>
    <label class="pd">คำอธิบายสั้น <input data-k="desc" value="${esc(p.desc)}" maxlength="200"></label>
    <div class="pa">
      <button type="button" class="btn small line" data-up="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">${ic('up', 16)}</button>
      <button type="button" class="btn small danger" data-del="${i}" aria-label="ลบ ${esc(p.name)}">${ic('trash', 16)} ลบ</button></div>
  </div>`).join('') : '<p class="muted">ยังไม่มีที่เที่ยว</p>';
}
$('#placeList').addEventListener('input', e => {
  const row = e.target.closest('[data-p]'), k = e.target.dataset.k; if (!row || !k) return;
  placeDraft[+row.dataset.p][k] = k === 'dest' ? +e.target.value : e.target.value;
});
$('#placeList').addEventListener('change', e => { const row = e.target.closest('[data-p]'); if (row && e.target.dataset.k === 'dest') placeDraft[+row.dataset.p].dest = +e.target.value; });
$('#placeList').addEventListener('click', e => {
  const del = e.target.closest('[data-del]'), up = e.target.closest('[data-up]');
  if (del) { const p = placeDraft[+del.dataset.del]; if (confirm(`ลบ "${p.name || 'ที่เที่ยวนี้'}" ออกจากรายการ?`)) { placeDraft.splice(+del.dataset.del, 1); placeForm(); } }
  if (up) { const i = +up.dataset.up; [placeDraft[i - 1], placeDraft[i]] = [placeDraft[i], placeDraft[i - 1]]; placeForm(); }
});
$('#addPlace').onclick = () => {
  if (placeDraft.length >= MAX_PLACES) return toast(`เพิ่มได้สูงสุด ${MAX_PLACES} แห่ง`, true);
  placeDraft.push({ icon: '📍', name: '', dest: shownDests()[0]?.[1] ?? 0, desc: '' }); placeForm();
  $(`[data-p="${placeDraft.length - 1}"] [data-k=name]`).focus();
};
$('#resetPlaces').onclick = async () => { showSync(await syncAll()); placeForm(true); toast('โหลดค่าล่าสุดแล้ว'); };
$('#savePlaces').onclick = async () => {
  const res = $('#placeRes'), list = placeDraft.map(cleanPlace);
  const bad = list.findIndex(p => !p);
  if (bad >= 0) return res.innerHTML = note('bad', 'alert', `แถวที่ ${bad + 1}: กรุณาใส่ชื่อสถานที่`);
  if (!confirm('เผยแพร่รายการที่เที่ยวชุดนี้ให้หน้าเว็บลูกค้าใช้ทันที?')) return;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await saveConfig(() => ({ places: list }), 'แก้ไขสถานที่ท่องเที่ยว'));
    res.innerHTML = note('ok', 'ok', `เผยแพร่ที่เที่ยวขึ้น${CLOUD}แล้ว`); placeForm(true);
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- ประกาศ เงื่อนไข และข้อมูลติดต่อ ----------
const RULE_LABELS = {
  leadWorkdays: 'ยื่นล่วงหน้าไม่น้อยกว่า (วันทำการ)', depositPct: 'เงินมัดจำ (% ของค่าเช่า)', payDays: 'ชำระค่าเช่าเต็มจำนวนภายใน (วันทำการ)',
  cancelDays: 'ยกเลิกล่วงหน้าอย่างน้อย (วัน)', cancelPct: 'ค่าธรรมเนียมยกเลิก (%)', cancelMin: 'ค่าธรรมเนียมยกเลิกขั้นต่ำ (บาท/คัน)',
  changeFee: 'ค่าเปลี่ยนแปลงการเดินทาง (บาท/คัน)', soundFee: 'ค่าเจ้าหน้าที่ควบคุมเครื่องเสียง (บาท/เที่ยว)', waitHours: 'รอรับกลับฟรีไม่เกิน (ชั่วโมง)',
};
const SF = k => $('#setForm').elements.namedItem(k);
function setForm() {
  SF('noticeOn').checked = NOTICE.on; SF('noticeLevel').value = NOTICE.level; SF('noticeText').value = NOTICE.text;
  SF('phone').value = SITE.phone; SF('office').value = SITE.office;
  $('#ruleInputs').innerHTML = Object.keys(RULES).map(k => `<label>${RULE_LABELS[k] || k} <span class="hint">0–${(RULE_MAX[k] ?? 1e6).toLocaleString('th-TH')}</span><input type="number" min="0" max="${RULE_MAX[k] ?? 1e6}" step="1" name="rule_${k}" value="${RULES[k]}" required></label>`).join('');
  noticePrev();
}
function noticePrev() {
  const t = cleanText(SF('noticeText').value, 300), w = SF('noticeLevel').value === 'warn';
  $('#noticePrev').innerHTML = SF('noticeOn').checked && t
    ? `<div class="notice ${w ? 'warn' : ''}" style="border-radius:14px">${ic(w ? 'alert' : 'megaphone')}<span>${esc(t)}</span></div>`
    : '<p class="muted">ไม่แสดงประกาศ (ติ๊ก "แสดงประกาศ" และใส่ข้อความ)</p>';
}
$('#setForm').addEventListener('input', noticePrev);
$('#resetSet').onclick = async () => { showSync(await syncAll()); setForm(); toast('โหลดค่าล่าสุดแล้ว'); };
$('#setForm').onsubmit = async e => {
  e.preventDefault();
  const res = $('#setRes');
  const rules = Object.fromEntries(Object.keys(RULES).map(k => [k, Math.max(0, Math.round(+SF('rule_' + k).value || 0))]));
  const over = Object.keys(rules).find(k => rules[k] > (RULE_MAX[k] ?? 1e6));
  if (over) return res.innerHTML = note('bad', 'alert', `"${RULE_LABELS[over]}" ต้องไม่เกิน ${(RULE_MAX[over]).toLocaleString('th-TH')}`);
  const notice = { on: SF('noticeOn').checked, level: SF('noticeLevel').value === 'warn' ? 'warn' : 'info', text: cleanText(SF('noticeText').value, 300) || '' };
  if (notice.on && !notice.text) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่ข้อความประกาศ หรือเอาติ๊ก "แสดงประกาศ" ออก');
  const contact = { phone: cleanText(SF('phone').value, 40), office: cleanText(SF('office').value, 200) };
  if (!contact.phone || !contact.office) return res.innerHTML = note('bad', 'alert', 'กรุณาใส่เบอร์โทรและสำนักงาน');
  if (!confirm('เผยแพร่ประกาศ เงื่อนไข และข้อมูลติดต่อชุดนี้ให้หน้าเว็บลูกค้าใช้ทันที?')) return;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await saveConfig(() => ({ notice, rules, contact }), 'แก้ไขประกาศ เงื่อนไข และข้อมูลติดต่อ'));
    res.innerHTML = note('ok', 'ok', `เผยแพร่ขึ้น${CLOUD}แล้ว`); setForm(); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
};

// ---------- ประวัติการแก้ไข (commit ของโฟลเดอร์ data) ----------
$('#loadHist').onclick = async () => {
  $('#hist').innerHTML = '<p class="muted">กำลังโหลด…</p>';
  try {
    const r = await fetch(`${GH_API}/repos/${GITHUB.owner}/${GITHUB.repo}/commits?path=data&per_page=20&sha=${GITHUB.branch}`, { headers: ghHeaders(ghToken()), cache: 'no-store' });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const list = await r.json();
    $('#hist').innerHTML = list.length ? `<div class="scroll"><table><thead><tr><th>เวลา</th><th>รายการ</th><th>ผู้แก้ไข</th></tr></thead><tbody>${list.map(c =>
      `<tr><td>${esc(new Date(c.commit.author.date).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td>${esc(c.commit.message.split('\n')[0])}</td><td>${esc(c.author?.login || c.commit.author.name)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">ยังไม่มีประวัติ</p>';
  } catch (err) { $('#hist').innerHTML = note('bad', 'alert', 'โหลดประวัติไม่ได้: ' + esc(err.message)); }
};

// ---------- พิมพ์รายการเดินทางของวันที่เลือก (ใบงานหน้างาน) ----------
$('#printDay').onclick = () => {
  const rows = load().filter(q => covers(q, selDay) && q.st >= 0).sort((a, b) => b.st - a.st);   // รวมรถไป-กลับที่ยังอยู่ปลายทาง
  $('#dayPrint').innerHTML = `<div class="dayprint"><h2>รายการเดินทาง ${thDate(selDay)}</h2><p class="small">พิมพ์เมื่อ ${nowText()} · ${rows.length} รายการ</p>
    <table><thead><tr><th>เลขอ้างอิง</th><th>สถานะ</th><th>รถ</th><th>ปลายทาง</th><th>รูปแบบ</th><th>ผู้ติดต่อ</th><th>โทร</th><th>คน</th></tr></thead><tbody>
    ${rows.map(q => `<tr><td>${q.ref}</td><td>${statusName(q.st)}</td><td>${esc(CARS[q.car].name)}</td><td>${esc(DEST[q.dest])}</td><td>${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${lastDay(q) !== q.date ? `<br>${q.date === selDay ? 'กลับ ' + thDate(lastDay(q)) : 'ออก ' + thDate(q.date) + ' (ยังไม่กลับ)'}` : ''}</td><td>${esc(q.name || '-')}${q.org ? '<br>' + esc(q.org) : ''}</td><td>${esc(q.phone || '-')}</td><td>${q.people || '-'}</td></tr>`).join('') || '<tr><td colspan="8">ไม่มีรายการ</td></tr>'}
    </tbody></table></div>`;
  $('#dayPrint').hidden = false; printEl($('#dayPrint .dayprint')); $('#dayPrint').hidden = true;
};

// ---------- รายงาน ----------
function reports() {
  const a = load().filter(q => q.st != null), held = a.filter(holds), decided = a.filter(q => q.st !== 0);
  $('#rstats').innerHTML = [
    ['inbox', 'คำขอทั้งหมด', a.length],
    ['ok', 'อัตรายืนยัน', decided.length ? Math.round(held.length / decided.length * 100) + '%' : '–'],
    ['baht', 'มูลค่าค่าเช่า (กันคิวแล้ว)', baht(held.reduce((s, q) => s + q.price, 0))],
  ].map(([i, t, n]) => `<div class="card"><span class="ib">${ic(i)}</span>${t}<strong>${n}</strong></div>`).join('');
  const maxCar = Math.max(1, ...CARS.map((c, i) => held.filter(q => q.car === i).length));
  $('#byCar').innerHTML = CARS.map((c, i) => {
    const h = held.filter(q => q.car === i);
    return bar(`${c.name}<br><span class="small muted">${baht(h.reduce((s, q) => s + q.price, 0))}</span>`, h.length, maxCar, c.color, ' รายการ');
  }).join('');
  const maxSt = Math.max(1, ...ALL_ST.map(s => a.filter(q => q.st === s).length));
  $('#bySt').innerHTML = ALL_ST.map(s => bar(statusName(s), a.filter(q => q.st === s).length, maxSt, s < 0 ? 'var(--bad)' : s === 0 ? '#D97706' : 'var(--ok)')).join('');
  const months = [...new Set(held.map(q => q.date.slice(0, 7)))].sort();
  const maxM = Math.max(1, ...months.map(m => held.filter(q => q.date.startsWith(m)).length));
  $('#byMonth').innerHTML = months.length ? months.map(m => bar(ymLabel(m), held.filter(q => q.date.startsWith(m)).length, maxM, 'var(--brand)', ' เที่ยว')).join('') : '<p class="muted">ยังไม่มีข้อมูล</p>';
}
$('#csv').onclick = () => {
  const head = ['เลขอ้างอิง', 'สถานะ', 'ชื่อ', 'หน่วยงาน', 'โทร', 'รถ', 'ปลายทาง', 'วันเดินทาง', 'วันกลับ', 'รูปแบบ', 'ผู้เดินทาง', 'ค่าเช่า', 'ออกเมื่อ', `อยู่ใน${CLOUD}`.trim()];
  const rows = load().filter(q => q.st != null).map(q => [q.ref, statusName(q.st), q.name, q.org, q.phone,
    CARS[q.car].name, DEST[q.dest], q.date, q.trip ? lastDay(q) : '', q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว', q.people, q.price, q.made, q.pub ? 'ใช่' : 'ไม่']);
  const csv = '﻿' + [head, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `คำขอเช่ารถ-${iso(today())}.csv`;
  a.click();
};
$('#seed').onclick = () => {
  const names = [['คุณสมชาย', 'บริษัท ตัวอย่าง จำกัด'], ['คุณวิภา', 'มหาวิทยาลัยตัวอย่าง'], ['คุณอนันต์', 'ชมรมผู้สูงอายุตัวอย่าง'], ['คุณมาลี', 'กรมตัวอย่าง'],
    ['คุณประเสริฐ', 'สมาคมท่องเที่ยวตัวอย่าง'], ['คุณจิราพร', ''], ['คุณธนา', 'โรงเรียนตัวอย่าง'], ['คุณสุดา', 'บริษัท ทัวร์ตัวอย่าง จำกัด']];
  const base = firstBookable();
  names.forEach(([name, org], k) => {
    const list = load(), car = k % 3 === 2 ? 2 : k % 2, dest = [0, 3, 5, 8, 2, 6, 9, 1][k], trip = k % 2;
    const date = iso(addDays(base, 2 + k * 4)), st = [0, 1, 2, 3, 0, 1, -1, 0][k];
    const back = trip && k % 4 === 1 ? iso(addDays(toDate(date), 2)) : undefined;   // บางรายการไป-กลับคนละวัน
    if (st >= 1 && freeSpan(car, date, back || date).left <= 0) return;
    const log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
    for (let s = 1; s <= st; s++) log.push({ t: nowText(), st: s, by: STAFF });
    if (st < 0) log.push({ t: nowText(), st, by: STAFF });
    save([...list, { ref: newRef(), made: nowText(), st, name, org, phone: '08' + String(10000000 + k * 1234567).slice(0, 8),
      people: 20 + k * 5, car, dest, trip, date, ...(back ? { back } : {}), price: priceOf(car, dest, date, trip, back), rateVersion: SITE.rateVersion, log }]);
  });
  view = new Date(base); view.setDate(1);
  render(); toast(`สร้างข้อมูลตัวอย่างในเครื่องนี้แล้ว (ยังไม่อัปขึ้น${CLOUD})`);
};
$('#wipe').onclick = () => { if (confirm(`ล้างคำขอทั้งหมดในเครื่องนี้? ข้อมูลใน${CLOUD}ไม่ถูกลบ`)) { save([]); refresh(); } };

// ---------- เชื่อมต่อ GitHub ----------
$('#repoName').textContent = `${GITHUB.owner}/${GITHUB.repo}`;
$('#ghForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, t = f.token.value.trim() || ghToken();
  if (!t) return $('#ghRes').innerHTML = note('bad', 'alert', 'กรุณาวาง token');
  $('#ghRes').innerHTML = note('', 'refresh', 'กำลังทดสอบ…');
  const r = await ghCheck(t).catch(() => ({ ok: false, msg: 'ติดต่อ GitHub ไม่ได้' }));
  $('#ghRes').innerHTML = note(r.ok ? 'ok' : 'bad', r.ok ? 'ok' : 'alert', r.msg);
  if (r.ok) { setGhToken(t, f.remember.checked); f.token.value = ''; refresh(); }
};
$('#ghLogout').onclick = () => { setGhToken(''); $('#ghRes').innerHTML = note('', 'help', 'ลบ token ออกจากเครื่องนี้แล้ว'); cloudCard(); };

// ---------- ฐานข้อมูลกลาง (Supabase): เข้าสู่ระบบ ย้ายข้อมูล ประวัติ ----------
function sbPanel() {
  if (!SB_ON) return;
  $('#sbHost').textContent = new URL(SUPABASE.url).host;
  $('#sbIn').hidden = !!sbUser; $('#sbOut').hidden = !sbUser;
  $('#sbEmail').textContent = sbUser?.email || '';
  $('#sbRole').innerHTML = !sbUser ? '' : sbStaff ? '<span class="badge ok">✔ เจ้าหน้าที่</span>'
    : '<span class="badge bad">✖ ยังไม่ใช่เจ้าหน้าที่</span> <span class="small">ให้ผู้ดูแลเพิ่มอีเมลนี้ในตาราง staff (ดู README)</span>';
  $('#sbTools').hidden = !sbStaff;
}
$('#sbForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, btn = e.submitter;
  if (btn) btn.disabled = true;
  $('#sbRes').innerHTML = note('', 'refresh', 'กำลังเข้าสู่ระบบ…');
  try {
    const ok = await sbLogin(f.email.value.trim(), f.password.value);
    f.password.value = '';
    $('#sbRes').innerHTML = ok ? note('ok', 'ok', 'เข้าสู่ระบบแล้ว ยืนยันคิวและแก้ข้อมูลได้ ทุกเครื่องเห็นทันที')
      : note('bad', 'alert', 'เข้าสู่ระบบได้ แต่บัญชีนี้ยังไม่ใช่เจ้าหน้าที่ ให้ผู้ดูแลเพิ่มอีเมลนี้ในตาราง staff (ดู README)');
    sbPanel(); upHint(); await refresh();
  } catch (err) { $('#sbRes').innerHTML = note('bad', 'alert', esc(err.message)); }
  finally { if (btn) btn.disabled = false; }
};
$('#sbLogout').onclick = async () => {
  await sbLogout();
  $('#sbRes').innerHTML = note('', 'help', 'ออกจากระบบแล้ว และลบชื่อ/เบอร์โทรผู้เช่าออกจากเครื่องนี้');
  sbPanel(); upHint(); render();
};
$('#sbLoadHist').onclick = async () => {
  $('#sbHist').innerHTML = '<p class="muted">กำลังโหลด…</p>';
  try {
    const list = await sbHistory();
    $('#sbHist').innerHTML = list.length ? `<div class="scroll"><table><thead><tr><th>เวลา</th><th>รายการ</th><th>ผู้แก้ไข</th></tr></thead><tbody>${list.map(c =>
      `<tr><td>${esc(new Date(c.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td>${esc(c.message)}</td><td>${esc(c.by_email || '-')}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">ยังไม่มีประวัติ</p>';
  } catch (err) { $('#sbHist').innerHTML = note('bad', 'alert', 'โหลดประวัติไม่ได้: ' + esc(err.message)); }
};
// ครั้งแรกหลังเชื่อม Supabase: คัดลอกค่าเว็บจาก GitHub (หรือค่าเริ่มต้น) + คิวจาก GitHub + คำขอในเครื่องนี้ ขึ้นฐานข้อมูล
$('#sbMigrate').onclick = async () => {
  const res = $('#migRes'), btn = $('#sbMigrate');
  if (!canWrite()) return res.innerHTML = note('bad', 'alert', needLogin());
  if (!confirm('คัดลอกค่าเว็บและคิวจาก GitHub และคำขอในเครื่องนี้ขึ้นฐานข้อมูล?\nคำขอที่มีในฐานข้อมูลแล้วจะไม่ถูกทับ')) return;
  btn.disabled = true;
  res.innerHTML = note('', 'refresh', 'กำลังย้ายข้อมูล…');
  try {
    const [c, gq] = await Promise.all([readShared(GITHUB.configPath), readShared(GITHUB.queuePath)]);
    showSync(await syncAll());
    if (lastSync.source === 'sberr') throw new Error(lastSync.err);
    let cfgMsg = 'ค่าเว็บในฐานข้อมูลมีอยู่แล้ว จึงไม่ทับ';
    if (cfgVersion === 0) {
      applyConfig(c.json);
      await publishConfig(buildConfig(), c.json ? 'ย้ายค่าเว็บจาก GitHub' : 'บันทึกค่าเริ่มต้นของเว็บ');
      cfgMsg = c.json ? 'คัดลอกค่าเว็บ (รถ อัตรา สถานี ที่เที่ยว ประกาศ เงื่อนไข) จาก GitHub แล้ว' : 'ไม่พบค่าเว็บบน GitHub จึงบันทึกค่าเริ่มต้นของเว็บ';
    }
    const all = new Map();   // คำขอในเครื่องนี้ก่อน แล้วทับด้วยคิวบน GitHub (ใหม่กว่า)
    load().filter(q => q.st != null).forEach(q => { const r = cleanRecord(q); if (r) all.set(r.ref, r); });
    (gq.json?.bookings || []).forEach(b => { const r = cleanRecord(b); if (r) all.set(r.ref, r); });
    const rows = [...all.values()].map(toRow), sb = await sbInit();
    for (let i = 0; i < rows.length; i += 500)
      sbData(await sb.from('bookings').upsert(rows.slice(i, i + 500), { onConflict: 'ref', ignoreDuplicates: true }));
    const contacts = load().filter(q => q.name && all.has(q.ref)).map(contactRow);
    if (contacts.length) sbData(await sb.from('booking_contacts').upsert(contacts, { onConflict: 'ref', ignoreDuplicates: true }));
    sbLog(`ย้ายข้อมูลเข้าฐานข้อมูล: คำขอ ${rows.length} รายการ`);
    showSync(await syncAll());
    rateForm(currentRates()); destForm(true); placeForm(true); setForm(); render();
    res.innerHTML = note('ok', 'ok', `${cfgMsg}<br>คำขอ ${rows.length} รายการ (ที่มีในฐานข้อมูลอยู่แล้วไม่ทับ) · ข้อมูลผู้ติดต่อ ${contacts.length} รายการ`);
  } catch (err) { res.innerHTML = note('bad', 'alert', 'ย้ายข้อมูลไม่สำเร็จ: ' + esc(err.message)); }
  finally { btn.disabled = false; }
};

// ---------- เริ่มต้น ----------
(async () => {
  icons();
  zoomControl();
  // เมนูตามที่เก็บข้อมูลที่ใช้ (Supabase หรือ GitHub)
  $('.si[data-tab="github"]').hidden = SB_ON;
  $('.si[data-tab="sb"]').hidden = !SB_ON;
  $('#refresh').title = `ดึงข้อมูลล่าสุดจาก${CLOUD}`;
  if (SB_ON) { try { await withTimeout(sbAuth(), 12000); } catch {} sbPanel(); }
  showSync(await syncAll());
  rateForm(currentRates()); destForm(true); placeForm(true); setForm();
  render();
  icons();
  if (SB_ON && sbClient) {
    // อัปเดตสด: คำขอใหม่จากผู้เช่า การยืนยันของเจ้าหน้าที่คนอื่น และการแก้ค่าเว็บ
    let t;
    sbLive((kind, r, was) => {
      if (kind === 'bookings' && !was && r.st === 0) toast(`มีคำขอใหม่ ${r.ref}`);
      if (kind === 'config' && !r?.mine) toast('มีการแก้ข้อมูลเว็บจากเครื่องอื่น ถ้ากำลังแก้ฟอร์มอยู่ กด "โหลดค่าล่าสุด" ก่อนบันทึก');
      clearTimeout(t);
      t = setTimeout(() => {
        render();
        if (!$('#t-verify').hidden && $('#vf').ref.value.trim()) verify($('#vf').ref.value);
        icons();
      }, 200);
    });
    sbClient.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && sbUser) { sbUser = null; sbStaff = false; sbPanel(); upHint(); render(); } });
  }
  if (location.hash.startsWith('#import=')) previewImport(location.hash);
})();
