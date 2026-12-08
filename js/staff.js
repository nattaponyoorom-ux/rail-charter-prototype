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

function render() { overview(); requests(); reports(); fleet(); ghCard(); }

// ---------- บันทึกขึ้น GitHub ----------
async function publish(q, msg) {
  if (!ghToken()) { toast('บันทึกในเครื่องนี้แล้ว (ยังไม่ได้เชื่อม GitHub)'); return false; }
  try { await publishRecord(q, msg); const l = load(); const i = l.findIndex(x => x.ref === q.ref); if (i >= 0) { l[i].pub = true; save(l); } toast('อัปเดตขึ้น GitHub แล้ว'); return true; }
  catch (e) { toast('อัปเดต GitHub ไม่สำเร็จ: ' + e.message + ' (ข้อมูลยังอยู่ในเครื่องนี้)', true); return false; }
}
async function refresh() {
  $('#sync').textContent = 'กำลังโหลด…';
  showSync(await syncAll());
  render();
}
$('#refresh').onclick = refresh;

function ghCard() {
  const on = !!ghToken();
  $('#ghCard').innerHTML = `<b>${on ? '● เชื่อม GitHub แล้ว' : '○ ยังไม่เชื่อม GitHub'}</b>
    ${on ? 'การยืนยันและแก้อัตราจะอัปเดตขึ้น repo ทันที' : 'ตอนนี้แก้ได้เฉพาะในเครื่องนี้'}
    <button class="btn small" style="margin-top:10px;background:#fff;color:var(--ink);border-color:#fff" onclick="show('github')">${on ? 'ตั้งค่า' : 'เชื่อมต่อ'}</button>`;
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
    const evs = a.filter(q => q.date === day && q.st >= 0 && q.st < 4);
    g += `<button class="day ${isWorkday(toDate(day)) ? '' : 'off'} ${day === now ? 'today' : ''} ${day === selDay ? 'sel' : ''}" data-day="${day}" aria-label="${thDate(day)} ${evs.length} คำขอ">
      <b>${d}</b>${evs.map(q => `<span class="ev ${q.st === 0 ? 'pending' : ''}" style="--c:${CARS[q.car].color}">${q.st === 0 ? '…' : '✔'} ${esc(q.org || q.name || q.ref)}</span>`).join('')}</button>`;
  }
  $('#cal').innerHTML = g;

  $('#dayTitle').textContent = 'คิวรถ ' + thDate(selDay);
  $('#occ').innerHTML = CARS.map((c, i) => {
    const u = used(i, selDay), p = all.filter(q => q.car === i && q.date === selDay && q.st === 0).length;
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
  if (!q.pub && q.st != null && ghToken()) b.push(`<button class="btn small soft" data-act="push" data-ref="${q.ref}">${ic('cloud')} อัปขึ้น GitHub</button>`);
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
      <td><b>${q.ref}</b> ${q.pub ? `<span title="อยู่บน GitHub แล้ว" style="color:var(--ok)">${ic('cloud')}</span>` : ''}<br>${q.name ? esc(q.name) : '<span class="muted">ไม่มีข้อมูลผู้ติดต่อในเครื่องนี้</span>'}${q.org ? '<br>' + esc(q.org) : ''}
        <br><span class="small muted">${esc(q.phone || '')}${q.who === 'gov' ? ' · ราชการ/รัฐวิสาหกิจ' : ''}</span></td>
      <td><span class="chip" style="--c:${CARS[q.car].color}">${CARS[q.car].name}</span><br><span class="small">${DEST[q.dest]}</span></td>
      <td>${thDate(q.date)}<br><span class="small muted">${q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${q.people ? ' · ' + q.people + ' คน' : ''}</span></td>
      <td class="num">${baht(q.price)}</td>
      <td>${badge(q.st)}</td>
      <td>${actions(q)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">ไม่มีคำขอ</p>';
}
$('#q').oninput = requests;
$('#fst').onchange = requests;

async function act(ref, kind) {
  if (kind !== 'push' && ghToken()) showSync(await syncAll());   // ดึงคิวล่าสุดก่อน กันยืนยันซ้อน
  const list = load(), q = list.find(x => x.ref === ref);
  if (!q) return;
  if (kind === 'push') return publish(q, `เพิ่มคำขอ ${ref}`).then(render);
  if (kind === 'next') {
    if (q.st === 0 && used(q.car, q.date, q.ref) >= CARS[q.car].cap)
      return render(), toast(`ยืนยันไม่ได้: ${CARS[q.car].name} วันที่ ${thDate(q.date)} เต็มแล้ว`, true);
    q.st++;
  } else {
    if (!confirm(`${kind === 'reject' ? 'ปฏิเสธ' : 'ยกเลิก'}คำขอ ${ref} ใช่หรือไม่`)) return render();
    q.st = kind === 'reject' ? -1 : -2;
  }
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
  const again = priceOf(q.car, q.dest, q.date, q.trip);
  const exists = findRef(q.ref);
  const left = CARS[q.car].cap - used(q.car, q.date);
  $('#impRes').innerHTML =
    (again === q.price ? note('ok', 'ok', `ราคาตรงกับตารางอัตรา (${baht(again)})`) : note('bad', 'alert', `ราคาในลิงก์ (${baht(q.price)}) ไม่ตรงกับตาราง (${again == null ? 'ไม่มีอัตรา' : baht(again)}) — ระบบจะใช้ราคาตามตาราง`)) +
    (left > 0 ? note('ok', 'calendar', `คิว ${CARS[q.car].name} วันที่ ${thDate(q.date)} ว่าง ${left} / ${CARS[q.car].cap}`) : note('bad', 'calendar', `คิว ${CARS[q.car].name} วันที่ ${thDate(q.date)} เต็มแล้ว`)) +
    (exists?.st != null && exists.pub ? note('', 'help', `เลขอ้างอิงนี้อยู่ในคิวแล้ว (${statusName(exists.st)}) การนำเข้าจะเติมข้อมูลผู้ติดต่อในเครื่องนี้เท่านั้น`) : '') +
    `<div class="split"><div>${quoteHTML({ ...q, price: again ?? q.price })}</div>
     <div class="card"><h3>นำเข้าคิว</h3><p class="muted">บันทึกคำขอนี้เป็น "รอเจ้าหน้าที่ยืนยัน" ${ghToken() ? 'และอัปขึ้น GitHub (ไม่รวมชื่อและเบอร์โทร)' : 'ในเครื่องนี้'}</p>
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
  const again = priceOf(q.car, q.dest, q.date, q.trip);
  $('#vres').innerHTML =
    (again === q.price ? note('ok', 'ok', `<b>พบในคิว และราคาตรงกับตารางอัตรา</b> (${baht(again)}) ไม่ต้องคำนวณใหม่`)
      : note('bad', 'alert', `<b>ราคาในคิวไม่ตรงกับตารางอัตราปัจจุบัน</b> คิว ${baht(q.price)} · ตาราง ${again == null ? 'ไม่มีอัตรา' : baht(again)} — อาจมีการปรับอัตราหลังออกใบประเมิน`)) +
    note('info', 'calendar', `คิว ${CARS[q.car].name} วันที่ ${thDate(q.date)}: ใช้แล้ว ${used(q.car, q.date)} / ${CARS[q.car].cap} · ${q.pub ? 'อยู่บน GitHub แล้ว' : 'อยู่ในเครื่องนี้เท่านั้น'}`) +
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
  const f = e.target, num = n => Math.max(0, Math.round(+f[n].value || 0));
  const holidaysExtra = f.holidays.value.split(/\s+/).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const cfg = {
    updated: new Date().toISOString(),
    rateVersion: f.rateVersion.value.trim() || DEFAULTS.rateVersion,
    cars: CARS.map((c, i) => ({ cap: num('cap' + i), rates: { near: [0, 1, 2, 3].map(k => num(`r${i}near${k}`)), far: [0, 1, 2, 3].map(k => num(`r${i}far${k}`)) } })),
    holidaysExtra,
  };
  if (!ghToken()) return toast('ต้องเชื่อม GitHub ก่อน จึงจะเผยแพร่อัตราได้', true);
  if (!confirm('เผยแพร่อัตราและจำนวนรถชุดนี้ให้หน้าเว็บลูกค้าทุกเครื่องใช้ทันที?')) return;
  try {
    showSync(await syncAll());   // ดึงข้อมูลรถล่าสุดก่อน (ชื่อ ภาพ สิ่งอำนวยความสะดวก) แล้วแทนเฉพาะจำนวนรถและอัตรา
    const full = buildConfig(CARS.map((c, i) => ({ ...c, ...(cfg.cars[i] || {}) })), { rateVersion: cfg.rateVersion, holidaysExtra });
    await publishConfig(full, 'อัปเดตอัตราค่าเช่าและจำนวนรถ'); applyConfig(full); render(); toast('เผยแพร่อัตราขึ้น GitHub แล้ว');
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
  CF('features').value = draft.features.join('\n');
  CF('off').checked = !!draft.hidden;
  $('#carTitle').textContent = isNew ? 'เพิ่มรถใหม่' : 'แก้ไข: ' + draft.name;
  $('#swatches').innerHTML = [...new Set([...CAR_COLORS, draft.color])].map(c =>
    `<label style="--c:${c}" title="${c}"><input type="radio" name="color" value="${c}" ${c === draft.color ? 'checked' : ''} aria-label="สีป้าย ${c}"></label>`).join('');
  $('#carRates').innerHTML = ['near', 'far'].map(z => `<tr><td>${z === 'near' ? 'ใกล้' : 'ไกล'}</td>${draft.rates[z].map((n, k) =>
    `<td><input type="number" min="0" step="1" name="cr${z}${k}" value="${n}" aria-label="${z === 'near' ? 'ระยะใกล้' : 'ระยะไกล'} ช่อง ${k + 1}"></td>`).join('')}</tr>`).join('');
  $('#carDests').innerHTML = DEST.map((d, k) =>
    `<label class="check small"><input type="checkbox" name="nd" value="${k}" ${draft.noDest.includes(k) ? 'checked' : ''}> ${isNear(k) ? 'ใกล้' : 'ไกล'}: ${d}</label>`).join('');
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
  });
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
  const on = !!ghToken();
  $('#imgFile').disabled = !on;
  $('#upHint').textContent = on ? 'ภาพขึ้น repo ทันที แต่ต้องกด "บันทึกและเผยแพร่" ภาพจึงจะผูกกับรถ' : '— ต้องเชื่อม GitHub ก่อน';
}
$('#imgFile').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!ghToken()) return toast('ต้องเชื่อม GitHub ก่อนจึงจะอัปโหลดภาพได้', true);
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
  if (!ghToken()) return res.innerHTML = note('bad', 'alert', 'ต้องเชื่อม GitHub ก่อน จึงจะเผยแพร่ได้ (เมนู เชื่อมต่อ GitHub)');
  const isNew = draftIdx >= CARS.length;
  if (!confirm(`${isNew ? 'เพิ่ม' : 'บันทึก'} "${draft.name}" แล้วเผยแพร่ให้หน้าเว็บลูกค้าทุกเครื่องใช้ทันที?`)) return;
  const btn = e.submitter; if (btn) btn.disabled = true;
  res.innerHTML = note('', 'refresh', 'กำลังเผยแพร่…');
  try {
    showSync(await syncAll());   // ดึงข้อมูลรถล่าสุดก่อน กันทับงานของเจ้าหน้าที่คนอื่น
    if (isNew && CARS.length >= MAX_CARS) throw new Error(`มีรถครบ ${MAX_CARS} รายการแล้ว`);
    const cars = CARS.slice();
    cars[isNew ? CARS.length : draftIdx] = draft;
    const cfg = buildConfig(cars);
    await publishConfig(cfg, `${isNew ? 'เพิ่มรถ' : 'แก้ไขรถ'}: ${draft.name}`);
    applyConfig(cfg);
    toast(`${isNew ? 'เพิ่ม' : 'บันทึก'}รถ "${draft.name}" ขึ้น GitHub แล้ว`);
    closeCar(); rateForm(currentRates()); render();
  } catch (err) { res.innerHTML = note('bad', 'alert', 'เผยแพร่ไม่สำเร็จ: ' + esc(err.message)); }
  finally { if (btn) btn.disabled = false; }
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
  const head = ['เลขอ้างอิง', 'สถานะ', 'ชื่อ', 'หน่วยงาน', 'โทร', 'ประเภทผู้เช่า', 'รถ', 'ปลายทาง', 'วันเดินทาง', 'รูปแบบ', 'ผู้เดินทาง', 'ค่าเช่า', 'ออกเมื่อ', 'อยู่บน GitHub'];
  const rows = load().filter(q => q.st != null).map(q => [q.ref, statusName(q.st), q.name, q.org, q.phone, q.who === 'gov' ? 'ราชการ/รัฐวิสาหกิจ' : 'ทั่วไป',
    CARS[q.car].name, DEST[q.dest], q.date, q.trip ? 'ไป-กลับ' : 'เที่ยวเดียว', q.people, q.price, q.made, q.pub ? 'ใช่' : 'ไม่']);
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
    if (st >= 1 && used(car, date) >= CARS[car].cap) return;
    const log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
    for (let s = 1; s <= st; s++) log.push({ t: nowText(), st: s, by: STAFF });
    if (st < 0) log.push({ t: nowText(), st, by: STAFF });
    save([...list, { ref: newRef(), made: nowText(), st, who: k === 3 ? 'gov' : 'general', name, org, phone: '08' + String(10000000 + k * 1234567).slice(0, 8),
      people: 20 + k * 5, car, dest, trip, date, price: priceOf(car, dest, date, trip), rateVersion: SITE.rateVersion, log }]);
  });
  view = new Date(base); view.setDate(1);
  render(); toast('สร้างข้อมูลตัวอย่างในเครื่องนี้แล้ว (ยังไม่อัปขึ้น GitHub)');
};
$('#wipe').onclick = () => { if (confirm('ล้างคำขอทั้งหมดในเครื่องนี้? ข้อมูลบน GitHub ไม่ถูกลบ')) { save([]); refresh(); } };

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
$('#ghLogout').onclick = () => { setGhToken(''); $('#ghRes').innerHTML = note('', 'help', 'ลบ token ออกจากเครื่องนี้แล้ว'); ghCard(); };

// ---------- เริ่มต้น ----------
(async () => {
  icons();
  zoomControl();
  showSync(await syncAll());
  rateForm(currentRates());
  render();
  icons();
  if (location.hash.startsWith('#import=')) previewImport(location.hash);
})();
