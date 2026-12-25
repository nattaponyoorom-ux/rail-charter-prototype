// =====================================================================
//  หลังบ้าน: การ์ดของแดชบอร์ดหน้าภาพรวม (โหลดก่อน staff.js · เรียกจาก overview())
//  ใช้ข้อมูลคำขอเดิมทั้งหมด ไม่มีข้อมูลใหม่และไม่บันทึกอะไร
//  ยอดค่าเช่าที่สำรองแล้ว · ค่าเช่าตามเดือน/สัปดาห์ที่เดินทาง · สถานะคำขอ · รถที่มียอดเช่าสูงสุด · กราฟจิ๋วในการ์ดตัวเลข
//  กราฟวาดด้วย div ไม่ใช้ไลบรารี · ป้ายบอกค่าใช้ data-tip="หัวข้อ|ค่า|รายละเอียด"
// =====================================================================
const dhSum = l => l.reduce((s, q) => s + (q.price || 0), 0);
const dhNum = n => Math.round(n).toLocaleString('th-TH');
const dhTip = (...t) => `data-tip="${esc(t.filter(Boolean).join('|'))}"`;
const dhPct = (v, max) => (max ? Math.max(0, Math.min(100, v / max * 100)) : 0).toFixed(1) + '%';
let dhKind = 'm', dhSel = null;   // ช่วงของกราฟแท่ง (m = เดือน, w = สัปดาห์) และแท่งที่เลือก

// ---------- ยอดค่าเช่าที่สำรองรถแล้ว: ยอดสะสม 90 วัน ----------
function dashRent(a, now, owe) {
  const held = a.filter(q => q.st >= 1 && q.st < 4), total = dhSum(held), days = 90, step = 2;
  const pts = Array.from({ length: days / step + 1 }, (_, k) => iso(addDays(today(), k * step - days)));
  const vals = pts.map(d => dhSum(held.filter(q => { const m = madeOn(q); return !m || m <= d; })));   // คำขอเก่าที่ไม่มีวันยื่น นับตั้งแต่ต้นช่วง
  const fresh = a.filter(q => madeOn(q) >= iso(addDays(today(), -29))).length, max = Math.max(1, ...vals);
  $('#rentBody').innerHTML = `<p class="dh-big">${dhNum(total)} <small>บาท</small></p>
    <p class="small muted dh-sub">${held.length ? `จาก ${held.length} คำขอ · ยังรอรับชำระ ${baht(owe)}` : 'ยังไม่มีคำขอที่สำรองรถแล้ว'}${fresh ? ` · คำขอใหม่ใน 30 วัน ${fresh} รายการ` : ''}</p>
    ${total ? `<div class="stems" role="img" aria-label="ยอดค่าเช่าสะสม 90 วันล่าสุด จาก ${dhNum(vals[0])} บาท เป็น ${dhNum(total)} บาท">${pts.map((d, i) =>
      `<i ${dhTip(thDate(d), baht(vals[i]))} style="--h:${dhPct(vals[i], max)}"${i === pts.length - 1 ? ' class="now"' : ''}></i>`).join('')}</div>
    <div class="axis" aria-hidden="true"><span>${thShort(pts[0])}</span><span>${thShort(pts[pts.length >> 1])}</span><b>วันนี้</b></div>
    <p class="small muted dh-cap">ยอดสะสมตามวันที่ยื่นคำขอ 90 วันล่าสุด</p>` : ''}`;
}

// ---------- ค่าเช่าตามช่วงที่เดินทาง: ย้อนหลัง 6 ช่วง ปัจจุบัน และข้างหน้า 5 ช่วง ----------
function dhSpans(kind) {
  const t = today(), mon = addDays(t, -((t.getDay() + 6) % 7));
  return Array.from({ length: 12 }, (_, i) => {
    const k = i - 6, s = kind === 'm' ? new Date(t.getFullYear(), t.getMonth() + k, 1) : addDays(mon, k * 7);
    const e = kind === 'm' ? new Date(t.getFullYear(), t.getMonth() + k + 1, 0) : addDays(s, 6);
    return { from: iso(s), to: iso(e), now: k === 0,
      short: kind === 'm' ? s.toLocaleDateString('th-TH', { month: 'short' }) : s.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }),
      name: kind === 'm' ? s.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) : rangeText(iso(s), iso(e)) };
  });
}
function dashMonths(a) {
  const S = dhSpans(dhKind).map(s => { const l = a.filter(q => q.date >= s.from && q.date <= s.to), ok = l.filter(holds), wait = l.filter(q => q.st === 0); return { ...s, ok: dhSum(ok), n: ok.length, wait: dhSum(wait), w: wait.length }; });
  const unit = dhKind === 'm' ? 'เดือน' : 'สัปดาห์', used = S.filter(s => s.n), total = S.reduce((t, s) => t + s.ok, 0), best = used.reduce((x, s) => !x || s.ok > x.ok ? s : x, null);
  const raw = Math.max(1, ...S.map(s => s.ok + s.wait)), pow = 10 ** Math.floor(Math.log10(raw)), top = [1, 2, 4, 6, 8, 10].map(k => k * pow).find(k => k >= raw);
  if (dhSel == null || !S[dhSel]) dhSel = 6;
  const say = s => `${s.name} สำรองรถแล้ว ${baht(s.ok)} (${s.n} คำขอ)${s.w ? ` รอยืนยัน ${baht(s.wait)} (${s.w} คำขอ)` : ''}`;
  $$('#monKind [data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === dhKind));
  if (!S.some(s => s.n || s.w)) { $('#monBody').innerHTML = `<p class="muted" style="margin:0">ยังไม่มีการเดินทางในช่วง 12 ${unit}นี้</p>`; return; }
  $('#monBody').innerHTML = `<dl class="dh-facts">
      <div><dt>รวม 12 ${unit}</dt><dd>${baht(total)}</dd></div>
      <div><dt>เฉลี่ยต่อ${unit}ที่มีการเช่า</dt><dd>${used.length ? baht(Math.round(total / used.length)) : '–'}</dd></div>
      <div><dt>${unit}ที่สูงสุด</dt><dd>${best ? best.short : '–'}</dd></div>
      <div><dt>รอยืนยัน</dt><dd>${baht(S.reduce((t, s) => t + s.wait, 0))}</dd></div></dl>
    <div class="mbars"><div class="mgrid" aria-hidden="true"><span>${dhNum(top)}</span><span>${dhNum(top / 2)}</span><span>0</span></div>
      <div class="mcols" role="group" aria-label="ค่าเช่าราย${unit} ใช้ปุ่มลูกศรซ้ายขวาเพื่อเลื่อน">${S.map((s, i) => `<button type="button" class="mcol${s.now ? ' cur' : ''}" data-mi="${i}" aria-pressed="${i === dhSel}" tabindex="${i === dhSel ? 0 : -1}" aria-label="${esc(say(s))}" ${dhTip(s.name, baht(s.ok), `${s.n} คำขอ${s.w ? ` · รอยืนยัน ${s.w}` : ''}`)}>
        <span class="mbar"><i class="wait" style="height:${dhPct(s.wait, top)}"></i><i class="ok" style="height:${dhPct(s.ok, top)}"></i></span><small>${dhKind === 'w' ? s.short.replace(' ', '<br>') : s.short}</small></button>`).join('')}</div></div>
    <p class="small dh-pick" id="monPick" aria-live="polite">${esc(say(S[dhSel]))} <button type="button" class="linkish" data-goday="${S[dhSel].now ? iso(today()) : S[dhSel].from}">ดูในปฏิทิน</button></p>`;
  if (ovPref.off.includes('cal')) $('#monPick button').remove();
}

// ---------- สถานะคำขอ (กดเพื่อเปิดรายการของสถานะนั้น) ----------
function dashFlow(a) {
  const rows = REQ_TABS.filter(([k]) => k !== 'all').map(([k, label, f]) => ({ k, label, l: a.filter(f) })), max = Math.max(1, ...rows.map(r => r.l.length));
  const dec = a.filter(q => q.st !== 0), ok = a.filter(holds);
  $('#flowN').textContent = `${a.length} คำขอ`;
  $('#flowBody').innerHTML = rows.map((r, i) => `<button type="button" class="flowrow" data-flow="${r.k}" style="--i:${i}">
      <span class="fl">${r.label} <small>${r.l.length} คำขอ</small></span><b>${r.k === 'off' ? '' : baht(dhSum(r.l))}</b><span class="track" aria-hidden="true"><i style="width:${dhPct(r.l.length, max)}"></i></span></button>`).join('') +
    `<div class="dh-duo"><div><b>${dec.length ? `${ok.length} จาก ${dec.length}` : '–'}</b><span>คำขอที่ตอบแล้วและได้รับรถ</span></div><div><b>${ok.length ? baht(Math.round(dhSum(ok) / ok.length)) : '–'}</b><span>ค่าเช่าเฉลี่ยต่อคำขอ</span></div></div>`;
}

// ---------- รถที่มียอดเช่าสูงสุด (ทุกกลุ่ม ไม่ตามตัวกรอง) ----------
function dashTop(all) {
  const R = CARS.map((c, i) => { const l = all.filter(q => q.car === i && holds(q)); return { c, i, n: l.length, v: dhSum(l) }; }).filter(r => r.n).sort((x, y) => y.v - x.v || y.n - x.n).slice(0, 5);
  const pic = c => { const f = c.imgs?.[0]; return f ? `<img src="${esc(smallImg(f) || imgUrl(f))}" alt="" loading="lazy" decoding="async" data-ph>` : ic('train', 20); };
  $('#topBody').innerHTML = !R.length ? '<p class="muted" style="margin:0">ยังไม่มีคำขอที่สำรองรถแล้ว</p>' : `<div class="topone"><span class="tpic">${pic(R[0].c)}</span><div><span class="small muted">อันดับ 1 · ${R[0].n} คำขอ</span><b>${esc(R[0].c.name)}</b><strong>${baht(R[0].v)}</strong></div></div>
    ${R.length > 1 ? `<ol class="toplist" start="2">${R.slice(1).map((r, k) => `<li><span class="no">${k + 2}</span><span class="tpic">${pic(r.c)}</span><div><span class="tl"><span>${esc(r.c.name)}</span><b>${baht(r.v)}</b></span><span class="track" aria-hidden="true"><i style="width:${dhPct(r.v, R[0].v)}"></i></span></div></li>`).join('')}</ol>` : ''}`;
}

// ---------- กราฟจิ๋วและคำอธิบายในการ์ดตัวเลข (ลำดับตาม OV_STATS) ----------
function dashMini(j, a, now, owe) {
  const dots = (n, on) => `<span class="mini dots">${Array.from({ length: Math.min(n, 24) }, (_, i) => `<i${i < (n > 24 ? Math.floor(on / n * 24) : on) ? ' class="on"' : ''}></i>`).join('')}</span>`;
  if (j === 0) {
    const c = Array.from({ length: 14 }, (_, k) => { const d = iso(addDays(today(), k - 13)); return a.filter(q => madeOn(q) === d).length; }), m = Math.max(1, ...c);
    return [`<span class="mini cols">${c.map((n, i) => `<i style="height:${n ? dhPct(n, m) : '3px'}"${i === 13 ? ' class="on"' : ''}></i>`).join('')}</span>`, 'คำขอใหม่ 14 วันล่าสุด'];
  }
  if (j === 1) { const l = a.filter(q => q.st >= 1 && q.st < 4), p = l.filter(q => q.st === 3).length; return [l.length ? dots(l.length, p) : '', `ชำระครบแล้ว ${p} คำขอ`]; }
  if (j === 2) {
    const c = Array.from({ length: 8 }, (_, k) => { const d = iso(addDays(today(), k)); return a.filter(q => holds(q) && q.st < 4 && q.date === d).length; });
    return [`<span class="mini week">${c.map(n => `<i class="${n ? 'on' : ''}"></i>`).join('')}</span>`, 'วันนี้ถึงอีก 7 วัน'];
  }
  if (j === 3) { const got = Math.max(0, dhSum(a.filter(q => q.st >= 1 && q.st < 4)) - owe); return [got + owe ? `<span class="mini track"><i style="width:${dhPct(got, got + owe)}"></i></span>` : '', `รับแล้วตามสถานะ ${baht(got)}`]; }   // คิดฐานเดียวกับยอดรอรับ รวมกันต้องเท่าค่าเช่าที่สำรองแล้ว
  if (j === 5) { const F = freeSum(now, now); return [dots(F.cap, F.left), `จาก ${shownCars().length} ประเภท`]; }
  return ['', ''];
}

function dashboard(all, a, now, owe) {
  const only = pick >= 0 ? `เฉพาะ${/^[A-Za-z]/.test(CARS[pick].name) ? ' ' : ''}${CARS[pick].name}` : '';
  $$('.dh-only').forEach(e => { e.textContent = only; e.hidden = !only; });
  dashRent(a, now, owe); dashMonths(a); dashFlow(a); dashTop(all);
}

// ---------- ป้ายบอกค่า และชื่อเมนูตอนย่อแถบข้าง ----------
function dashStart() {
  const tip = document.createElement('div'); tip.className = 'dhtip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
  let on = null;
  const hide = () => { on = null; tip.hidden = true; };
  const showTip = el => {
    const menu = el.matches('.si'), t = menu ? [$('.lbl', el).textContent] : el.dataset.tip.split('|'); on = el;
    tip.innerHTML = t.length === 1 ? `<b>${esc(t[0])}</b>` : `<span>${esc(t[0])}</span><b>${esc(t[1])}</b>${t[2] ? `<span>${esc(t[2])}</span>` : ''}`;
    tip.hidden = false;
    const r = (el.querySelector('.mbar .ok') || el).getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const x = menu ? r.right + 12 : r.left + r.width / 2 - w / 2, y = menu ? r.top + r.height / 2 - h / 2 : r.top - h - 10;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  };
  const find = t => { const e = t.closest?.('[data-tip], .side.mini .si'); return e && (e.dataset.tip || innerWidth > 900) ? e : null; };
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const el = find(e.target); if (el) { if (el !== on) showTip(el); } else if (on) hide(); });
  document.addEventListener('focusin', e => { const el = find(e.target); if (el && el.matches(':focus-visible')) showTip(el); else hide(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  document.addEventListener('scroll', hide, { passive: true, capture: true }); document.addEventListener('click', hide);

  $('#monKind').onclick = e => { const b = e.target.closest('[data-kind]'); if (b) { dhKind = b.dataset.kind; dhSel = null; overview(); icons(); } };
  const choose = i => { dhSel = Math.max(0, Math.min(11, i)); overview(); icons(); $(`#monBody [data-mi="${dhSel}"]`)?.focus(); };
  $('#monBody').addEventListener('click', e => { const b = e.target.closest('[data-mi]'); if (b) choose(+b.dataset.mi); });
  $('#monBody').addEventListener('keydown', e => { const b = e.target.closest('[data-mi]'), d = { ArrowLeft: -1, ArrowRight: 1, Home: -12, End: 12 }[e.key]; if (b && d) { e.preventDefault(); choose(+b.dataset.mi + d); } });
  $('#flowBody').onclick = e => { const b = e.target.closest('[data-flow]'); if (b) openReqs(b.dataset.flow, ''); };
  if (/Mac|iP/.test(navigator.platform)) { $('#findBtn kbd').textContent = '⌘K'; $('#findBtn').title = 'ค้นหาคำขอและเมนู (⌘K)'; }
  $('#bellBtn').onclick = () => show('alerts');
  $('#ovWalk').onclick = () => $('#walkGo').click();
  $('#ovGo').onclick = e => { const b = e.target.closest('[data-ovgo]'); if (!b) return; const s = $(b.dataset.ovgo); s.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); s.tabIndex = -1; s.focus({ preventScroll: true }); };
  const drop = $('#carDrop');
  document.addEventListener('click', e => { if (drop.open && !e.target.closest('#carDrop')) drop.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drop.open) { drop.open = false; $('summary', drop).focus(); } });   // ฟังที่หน้า: ข้อมูลสดวาดปุ่มใหม่ทำให้โฟกัสหลุดจากเมนูได้
  drop.addEventListener('toggle', () => {   // เปิดแล้วล้นใต้แถบเมนู: ชิดซ้ายแทน
    const p = $('#pills'); p.style.left = p.style.right = '';
    if (drop.open && p.getBoundingClientRect().left < $('.content').getBoundingClientRect().left) { p.style.left = '0'; p.style.right = 'auto'; }
  });
}
