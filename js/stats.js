// =====================================================================
//  หลังบ้าน: สถิติและพยากรณ์ (โหลดก่อน staff.js · ใช้ตัวช่วยจาก core.js, cloud.js และ staff.js ตอนวาดหน้า)
//  แหล่งข้อมูล: คำขอจริงทุกรายการในคิว (นับตามวันที่ส่งคำขอ = q.at) + ตัวนับรวมรายวัน site_stats
//  พยากรณ์: ลองหลายวิธีกับข้อมูลที่ผ่านมา แล้วใช้วิธีที่คลาดเคลื่อนน้อยที่สุด (ดู fitSeries)
// =====================================================================

// ---------- คณิตศาสตร์ของการพยากรณ์ (ไม่ยุ่งกับหน้าเว็บ ทดสอบแยกได้) ----------
const avgOf = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const medianOf = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// แต่ละวิธีรับจำนวนที่ผ่านมา (เก่า→ใหม่) และช่วงที่ h ข้างหน้า คืนจำนวนที่คาด
const FC_METHODS = {
  same:   ['เท่ากับช่วงล่าสุด', y => y[y.length - 1]],   // วิธีพื้นฐาน: วิธีอื่นต้องแม่นกว่านี้จึงมีประโยชน์
  mean:   ['ค่าเฉลี่ยทั้งหมดที่ผ่านมา', y => avgOf(y)],
  avg:    ['ค่าเฉลี่ย 4 ช่วงล่าสุด', y => avgOf(y.slice(-4))],
  smooth: ['ถ่วงน้ำหนักให้ช่วงล่าสุดมากกว่า', y => y.reduce((l, x) => l + 0.4 * (x - l), y[0])],
  trend:  ['แนวโน้มเส้นตรง 8 ช่วงล่าสุด', (y, h) => {
    const a = y.slice(-8), n = a.length, mx = (n - 1) / 2, my = avgOf(a);
    const sxy = a.reduce((s, v, i) => s + (i - mx) * (v - my), 0), sxx = a.reduce((s, v, i) => s + (i - mx) ** 2, 0);
    return my + (sxx ? sxy / sxx : 0) * (n - 1 + h - mx);
  }],
  season: ['เดือนเดียวกันของปีก่อน ปรับตามระดับล่าสุด', (y, h) => {
    const n = y.length, last = avgOf(y.slice(-3)), then = avgOf(y.slice(n - 15 < 0 ? 0 : n - 15, n - 12));
    return y[n - 12 + (h - 1)] * (then ? last / then : 1);
  }],
};
// คืน { key, name, mae, base, tests, next:[{ v, lo, hi }], sum } · ช่วง lo–hi ครอบคลุมราว 80%
//   base = ความคลาดเคลื่อนของวิธีพื้นฐาน (ทายว่าเท่าช่วงก่อน) · sum = ช่วงของผลรวมทุกช่วงข้างหน้า จากการทดสอบย้อนหลังที่ผลรวมโดยตรง (ข้อมูลไม่พอ = null)
function fitSeries(y, horizon, monthly = false) {
  const n = y.length, seasonal = monthly && n >= 18, from = seasonal ? 15 : 3;
  const run = k => {   // ย้อนทดสอบ: ทายทีละช่วงโดยใช้เฉพาะข้อมูลก่อนหน้าช่วงนั้น
    const e = []; for (let t = from; t < n; t++) e.push(y[t] - Math.max(0, FC_METHODS[k][1](y.slice(0, t), 1)));
    return { k, e, mae: avgOf(e.map(Math.abs)) };
  };
  const all = Object.keys(FC_METHODS).filter(k => k !== 'season' || seasonal).map(run);
  const best = n - from < 3 ? all.find(x => x.k === 'avg') : all.reduce((a, b) => b.mae < a.mae - 1e-9 ? b : a);   // ทดสอบได้น้อยกว่า 3 ครั้ง ใช้ค่าเฉลี่ยธรรมดา
  const f = FC_METHODS[best.k][1];
  const next = Array.from({ length: horizon }, (_, i) => {
    const v = Math.max(0, f(y, i + 1)), sd = Math.max(Math.sqrt(avgOf(best.e.map(x => x * x))), Math.sqrt(Math.max(v, 1)));
    const w = 1.28 * sd * Math.sqrt(1 + 0.16 * i);
    return { v, lo: Math.max(0, Math.floor(v - w)), hi: Math.ceil(v + w) };
  });
  // ผลรวมหลายช่วง: บวกปลายล่างกับปลายบนของทุกช่วงจะกว้างเกินจริง จึงทายผลรวมย้อนหลังแล้ววัดความคลาดเคลื่อนของผลรวมเลย (ต้องมีอย่างน้อย 5 ครั้ง)
  const se = [];
  for (let k = from; k + horizon <= n; k++) { let g = 0, r = 0; for (let i = 0; i < horizon; i++) { g += Math.max(0, f(y.slice(0, k), i + 1)); r += y[k + i]; } se.push(r - g); }
  const total = next.reduce((a, x) => a + x.v, 0), sd = Math.max(Math.sqrt(avgOf(se.map(x => x * x))), Math.sqrt(Math.max(total, 1)));
  const sum = se.length >= 5 ? { lo: Math.max(0, Math.floor(total - 1.28 * sd)), hi: Math.ceil(total + 1.28 * sd) } : null;
  return { key: best.k, name: FC_METHODS[best.k][0], mae: best.mae, base: all.find(x => x.k === 'same').mae, tests: best.e.length, next, sum };
}

// ---------- แบ่งช่วงเวลา (สัปดาห์เริ่มวันจันทร์ หรือเดือน) ----------
const PERIOD = {
  w: { name: 'สัปดาห์', need: 4, horizon: 4, start: d => iso(addDays(toDate(d), -((toDate(d).getDay() + 6) % 7))), next: s => iso(addDays(toDate(s), 7)), label: s => thShort(s) },
  m: { name: 'เดือน', need: 6, horizon: 3, start: d => d.slice(0, 7) + '-01', next: s => { const d = toDate(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 1)); }, label: s => ymLabel(s.slice(0, 7)) },
};
const madeOn = q => q.at ? BKK_DAY.format(new Date(q.at)) : '';   // วันตามเวลาไทย เหมือน today()
// ช่วงที่จบแล้วทั้งหมดตั้งแต่ first (ช่วงแรกที่เปิดไม่เต็มไม่นับ) · now = ช่วงปัจจุบันที่ยังไม่จบ
function periodsOf(kind, first, nowS) {
  const P = PERIOD[kind], cur = P.start(nowS), out = [];
  if (!first) return { done: out, cur };
  for (let s = P.start(first) === first ? first : P.next(P.start(first)); s < cur; s = P.next(s)) out.push(s);
  return { done: out, cur };
}

// ---------- ข้อมูลจำลอง (ดูวิธีทำงานของกราฟเมื่อข้อมูลจริงยังน้อย · อยู่ในหน้านี้เท่านั้น ไม่บันทึก) ----------
let statDemo = false, demoRows = null, SITE_STATS = null;
function demoData() {
  if (demoRows) return demoRows;
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const rows = [], t = today(), stn = ['หัวหิน', 'อยุธยา', 'กาญจนบุรี', 'เชียงใหม่', 'นครราชสีมา', 'หาดใหญ่'];
  const cars = CARS.map((c, i) => i).filter(i => CARS[i].cap > 0 && !CARS[i].hidden);
  for (let m = 24; m >= 0; m--) {
    const d0 = new Date(t.getFullYear(), t.getMonth() - m, 1), days = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
    const n = Math.round((9 + (24 - m) * 0.35) * [1.1, .95, 1.2, 1.35, .8, .75, .85, .8, .75, 1.15, 1.3, 1.45][d0.getMonth()] * (.9 + rnd() * .2));
    for (let i = 0; i < n; i++) {
      const at = addDays(d0, Math.floor(rnd() * days)); if (at >= t) continue;
      const date = iso(addDays(at, 14 + Math.floor(rnd() * 40))), r = rnd(), st = r < .1 ? -1 : r < .17 ? -2 : date < iso(t) ? 4 : r < .3 ? 0 : 2;
      rows.push({ ref: 'x', st, car: cars[Math.floor(rnd() ** 1.8 * cars.length)], date, at: at.toISOString(), price: 18000 + Math.floor(rnd() * 30) * 1000, people: 20 + Math.floor(rnd() * 60), stn: stn[Math.floor(rnd() ** 1.5 * stn.length)], trip: 0 });
    }
  }
  return demoRows = rows;
}

// ---------- หน้า "สถิติและพยากรณ์" ----------
// การใช้รถล่วงหน้า: สัดส่วนรถ-วันที่สำรองรถแล้ว (ไม่นับวันปิดซ่อม) ใน win วัน และช่วงว่างติดกันนานสุดใน horizon วัน
function utilRows(win = 30, horizon = 60) {
  const day = n => iso(addDays(today(), n));
  return CARS.map((c, i) => {
    let usedU = 0, capU = 0, closedDays = 0, run = 0, best = { n: 0, from: '', to: '' };
    for (let n = 0; n < horizon; n++) {
      const d = day(n), cap = capOn(i, d), u = used(i, d);
      if (n < win) { capU += cap; usedU += Math.min(u, cap); if (closedUnits(i, d) > 0) closedDays++; }
      if (u === 0 && cap > 0) { run++; if (run > best.n) best = { n: run, from: day(n - run + 1), to: d }; } else run = 0;
    }
    return { c, i, pct: capU ? Math.round(usedU / capU * 100) : null, closedDays, best };
  }).filter(r => r.c.cap > 0);
}
const pctOf = (n, d) => d ? Math.round(n / d * 100) + '%' : '–';
const num = n => Math.round(n).toLocaleString('th-TH');
const empty = t => `<p class="muted" style="margin:0">${t}</p>`;

// คำนวณพยากรณ์ของคำขอชุดหนึ่ง · all = ทุกกลุ่มรถ (ใช้หาวันเริ่มเก็บข้อมูล) · rows = ที่กรองแล้ว
function forecastOf(all, rows) {
  const nowS = iso(today()), first = all.map(madeOn).filter(Boolean).sort()[0] || '';
  const mo = periodsOf('m', first, nowS), wk = periodsOf('w', first, nowS);
  const kind = mo.done.length >= PERIOD.m.need ? 'm' : 'w', P = PERIOD[kind], { done, cur } = kind === 'm' ? mo : wk;
  const count = s => { const e = P.next(s); return rows.filter(q => { const d = madeOn(q); return d >= s && d < e; }).length; };
  const y = done.map(count), base = { kind, P, done, cur, y, soFar: count(cur), first };
  if (done.length < P.need) {
    let s = first > wk.cur ? P.next(wk.cur) : wk.cur; for (let i = wk.done.length; i < P.need; i++) s = P.next(s);
    return { ...base, ready: false, readyOn: first ? s : '' };
  }
  const fit = fitSeries(y, P.horizon, kind === 'm');
  // ช่วงปัจจุบันยังไม่จบ: คาดไม่ต่ำกว่าที่ได้รับแล้ว
  const up = Math.max(0, base.soFar - fit.next[0].v); if (fit.sum && up) fit.sum = { lo: Math.floor(fit.sum.lo + up), hi: Math.ceil(fit.sum.hi + up) };   // ช่วงนี้รับมาเกินที่คาดแล้ว: เลื่อนช่วงของผลรวมตาม
  Object.assign(fit.next[0], { v: Math.max(fit.next[0].v, base.soFar), lo: Math.max(fit.next[0].lo, base.soFar), hi: Math.max(fit.next[0].hi, base.soFar) });
  let s = cur; const next = fit.next.map(x => { const r = { ...x, s }; s = P.next(s); return r; });
  return { ...base, ready: true, fit, next, total: next.reduce((t, x) => t + x.v, 0) };
}

function forecastCard(F, rate, avgRent) {
  const { P } = F;
  if (!F.ready) return `<div class="note">${ic('clock')}<div><b>ข้อมูลยังไม่เพียงพอสำหรับการพยากรณ์</b><br>ต้องมีข้อมูลเต็มอย่างน้อย ${P.need} ${P.name} ปัจจุบันมี ${F.done.length} ${P.name}${F.readyOn ? ` · ระบบจะเริ่มพยากรณ์โดยอัตโนมัติในวันที่ ${thDate(F.readyOn)}` : ''}</div></div>
    <div class="actions" style="margin-top:12px;align-items:center"><button type="button" class="btn small line" data-demo>ดูตัวอย่างด้วยข้อมูลจำลอง</button><span class="small muted">ไม่มีผลต่อข้อมูลจริง</span></div>`;
  const past = F.done.map((s, i) => ({ s, v: F.y[i] })).slice(-12), max = Math.max(4, ...past.map(x => x.v), ...F.next.map(x => x.hi));
  const step = Math.ceil(max / 4), top = step * 4, h = v => (v / top * 100).toFixed(1) + '%';
  const peak = past.reduce((a, b) => b.v > a.v ? b : a, past[0]);
  const col = (x, i, fc) => {
    const tip = fc ? `${P.label(x.s)}|คาด ${num(x.v)} คำขอ|ช่วงที่เป็นไปได้ ${x.lo}–${x.hi}` : `${P.label(x.s)}|${x.v} คำขอ`;
    const [d1, d2] = P.label(x.s).split(/\s/);   // ป้ายใต้แท่ง 2 บรรทัด: เดือน/ปี หรือ วัน/เดือน
    return `<div class="fc-col${fc ? ' next' : i < past.length - 6 ? ' old' : ''}" data-tip="${tip}"><div class="fc-plot"><span class="fc-bar" style="height:${h(x.v)}"></span>${fc ? `<span class="fc-range" style="bottom:${h(x.lo)};height:${h(x.hi - x.lo)}"></span>` : ''}
      ${fc || x === peak || i === past.length - 1 ? `<b style="bottom:${h(fc ? x.hi : x.v)}">${num(x.v)}</b>` : ''}</div><small>${d1}<br>${d2}</small></div>`;
  };
  const better = F.fit.base - F.fit.mae > .05;   // แม่นกว่าการทายว่าเท่าช่วงก่อนหรือไม่
  const conf = F.done.length < 8 ? ['warn', 'ข้อมูลยังมีจำนวนน้อย ใช้พิจารณาแนวโน้มเท่านั้น'] : better && F.fit.mae <= F.fit.base * .8 ? ['ok', 'แม่นยำกว่าการคาดว่าเท่าเดิม'] : ['muted', better ? 'แม่นยำกว่าการคาดว่าเท่าเดิมเล็กน้อย' : 'ยังไม่แม่นยำกว่าการคาดว่าเท่าเดิม'];
  const S = F.fit.sum, lo = Math.max(F.soFar, S ? S.lo : F.next.reduce((t, x) => t + x.lo, 0)), hi = Math.max(lo, S ? S.hi : F.next.reduce((t, x) => t + x.hi, 0)), unit = `${P.horizon} ${P.name}ข้างหน้า`;
  return `<p class="fc-lead"><span>คาดว่า ${unit}จะมีคำขอประมาณ <b>${num(F.total)} รายการ</b></span> <span class="badge ${conf[0]}">${conf[1]}</span></p>
    <p class="small muted" style="margin:0 0 14px">ช่วงที่เป็นไปได้ ${num(lo)}–${num(hi)} รายการ (${S ? 'ประมาณ 80%' : 'ช่วงกว้างเพื่อความระมัดระวัง'}) · พยากรณ์จาก ${F.done.length} ${P.name}${rate != null && avgRent ? ` · หากยืนยันในอัตราเดิม (${Math.round(rate * 100)}%) ค่าเช่าจะอยู่ที่ประมาณ ${baht(Math.round(F.total * rate * avgRent / 1000) * 1000)}` : ''}</p>
    <div class="fc-key small"><span><i></i>คำขอจริง</span><span><i class="next"></i>พยากรณ์</span><span><i class="range"></i>ช่วงที่เป็นไปได้</span></div>
    <div class="fc" role="img" aria-label="กราฟจำนวนคำขอราย${P.name} และพยากรณ์ ${unit} ดูตัวเลขทั้งหมดได้ในตารางด้านล่าง">
      <div class="fc-axis" aria-hidden="true">${[4, 3, 2, 1, 0].map(i => `<span>${step * i}</span>`).join('')}</div>
      <div class="fc-cols">${past.map((x, i) => col(x, i, false)).join('')}${F.next.map((x, i) => col(x, i, true)).join('')}</div></div>
    <p class="small muted" style="margin:10px 0 0">${P.name}แรกของพยากรณ์คือ${P.name}นี้ซึ่งยังไม่สิ้นสุด ได้รับแล้ว ${F.soFar} คำขอ</p>
    <details class="fc-more"><summary>ดูตัวเลขและวิธีคำนวณ</summary>
      <p class="small">วิธีที่ใช้: <b>${F.fit.name}</b> · ระบบทดสอบพยากรณ์ย้อนหลัง ${F.fit.tests} ${P.name}แล้วเลือกวิธีที่คลาดเคลื่อนน้อยที่สุด คลาดเคลื่อนเฉลี่ย ${F.fit.mae.toFixed(1)} คำขอต่อ${P.name} เทียบกับการคาดว่าเท่า${P.name}ก่อน ซึ่งคลาดเคลื่อนเฉลี่ย ${F.fit.base.toFixed(1)}${better || F.fit.key === 'same' ? '' : ' (ยังไม่ดีกว่าอย่างชัดเจน)'} · เป็นการประมาณจากข้อมูลในอดีต ไม่ครอบคลุมเหตุพิเศษที่ไม่อาจทราบล่วงหน้า เช่น เทศกาลใหม่หรือการปิดเส้นทาง</p>
      <div class="scroll"><table aria-label="ตัวเลขพยากรณ์"><thead><tr><th>${P.name}</th><th class="num">คำขอ</th><th class="num">ต่ำสุด–สูงสุดที่คาด</th></tr></thead><tbody>
      ${past.map(x => `<tr><td>${P.label(x.s)}</td><td class="num">${x.v}</td><td class="num">–</td></tr>`).join('')}${F.next.map(x => `<tr><td>${P.label(x.s)} (พยากรณ์)</td><td class="num">${num(x.v)}</td><td class="num">${x.lo}–${x.hi}</td></tr>`).join('')}</tbody></table></div></details>`;
}

function reports() {
  const F = $('#statForm').elements, days = +F.days.value, nowS = iso(today());
  if ([...F.car.options].slice(1).map(o => o.textContent).join('|') !== CARS.map(c => c.name).join('|')) { const v = F.car.value; F.car.innerHTML = '<option value="">ทุกกลุ่ม</option>' + CARS.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join(''); F.car.value = v; }
  const car = F.car.value === '' ? -1 : +F.car.value;
  const real = load().filter(q => q.st != null && !isSample(q)), fakes = statDemo ? 0 : real.filter(isFake).length, all = statDemo ? demoData() : real.filter(q => !isFake(q));
  const rows = all.filter(q => car < 0 || q.car === car), first = all.map(madeOn).filter(Boolean).sort()[0] || '';
  const from = days ? iso(addDays(today(), 1 - days)) : '', prev = days ? iso(addDays(today(), 1 - 2 * days)) : '';
  const cur = rows.filter(q => !from || madeOn(q) >= from), old = days && first && first <= prev ? rows.filter(q => madeOn(q) >= prev && madeOn(q) < from) : null;
  const held = l => l.filter(holds), rent = l => held(l).reduce((s, q) => s + q.price, 0), decided = l => l.filter(q => q.st !== 0);
  const lead = l => medianOf(l.filter(q => q.at).map(q => Math.round((toDate(q.date) - toDate(madeOn(q))) / 864e5)));

  $('#statNote').innerHTML = statDemo ? note('warn', 'alert', '<b>กำลังแสดงข้อมูลจำลอง</b> ตัวเลขในหน้านี้ไม่ใช่ข้อมูลจริง ใช้เพื่อแสดงการทำงานของกราฟเท่านั้น <button type="button" class="btn small line" data-demo>กลับไปดูข้อมูลจริง</button>') : fakes ? `<p class="small muted">ไม่นับคำขอที่ตรวจสอบแล้วว่าไม่จริง ${fakes} รายการ</p>` : '';
  const delta = (f, show) => { if (!old) return ''; const a = f(cur), b = f(old); if (old.length < 10) return `<small class="sd">${days} วันก่อนหน้า ${show(b)}</small>`;   // ฐานน้อยกว่า 10 คำขอ: บอกจำนวน ไม่บอกเปอร์เซ็นต์
    if (!b) return ''; const p = Math.round((a - b) / b * 100); return `<small class="sd">${p > 0 ? '▲' : p < 0 ? '▼' : '='} ${Math.abs(p)}% จาก ${days} วันก่อนหน้า</small>`; };
  $('#rstats').innerHTML = [
    ['inbox', 'คำขอที่ได้รับ', num(cur.length), delta(l => l.length, n => num(n) + ' คำขอ')],
    ['ok', 'ยืนยันแล้ว', pctOf(held(cur).length, decided(cur).length), `<small class="sd">${held(cur).length} จาก ${decided(cur).length} คำขอที่ตอบแล้ว</small>`],
    ['baht', 'ค่าเช่าที่ยืนยันแล้ว', baht(rent(cur)), delta(rent, n => baht(n))],
    ['calendar', 'ส่งคำขอล่วงหน้า', lead(cur) == null ? '–' : num(lead(cur)) + ' วัน', '<small class="sd">ค่ากลาง ก่อนวันเดินทาง</small>'],
  ].map(([i, t, n, d]) => `<div class="card"><span class="ib">${ic(i)}</span><span class="sl">${t}</span><strong>${String(n).replace(/\sบาท$/, '<small>บาท</small>')}</strong>${d}</div>`).join('');

  // พยากรณ์ใช้ข้อมูลทั้งหมดตั้งแต่เริ่มเก็บ ไม่ขึ้นกับตัวกรองช่วงเวลา
  const dec = decided(rows), rate = dec.length ? held(rows).length / dec.length : null, avgRent = avgOf(held(rows).map(q => q.price));
  const fc = forecastOf(all, rows);
  const box = $('#fcBody'), html = forecastCard(fc, rate, avgRent);
  if (box._html !== html) {   // ไม่มีอะไรเปลี่ยนก็ไม่วาดซ้ำ · วาดใหม่แล้วกล่องที่เปิดอ่านอยู่ยังเปิด
    const open = box.querySelector('.fc-more')?.open;
    box.innerHTML = box._html = html;
    if (open && box.querySelector('.fc-more')) box.querySelector('.fc-more').open = true;
  }

  // เที่ยวเดินทางที่มีในคิวแล้ว 3 เดือน (รวมเดือนนี้)
  const months = [0, 1, 2].map(k => { const d = new Date(today().getFullYear(), today().getMonth() + k, 1), ym = iso(d).slice(0, 7);
    const l = rows.filter(q => q.date.startsWith(ym) && q.date >= nowS); return { ym, ok: l.filter(q => holds(q)).length, wait: l.filter(q => q.st === 0).length }; });
  const mm = Math.max(1, ...months.map(m => m.ok + m.wait));
  $('#byAhead').innerHTML = months.map(m => `<div><div class="rowhd"><span>${ymLabel(m.ym)}</span><b>${m.ok} เที่ยว${m.wait ? ` <span class="muted" style="font-weight:400">+ รอยืนยัน ${m.wait}</span>` : ''}</b></div>
    <div class="bar two"><span style="width:${m.ok / mm * 100}%"></span><span class="wait" style="width:${m.wait / mm * 100}%"></span></div></div>`).join('')
    + `<p class="small muted" style="margin:0">นับตั้งแต่วันนี้${rate != null && months.some(m => m.wait) ? ` · จากอัตราที่ผ่านมา คาดว่าคำขอที่รอยืนยันจะได้รับการยืนยันประมาณ ${Math.round(rate * 100)}%` : ''}</p>`;

  // การใช้รถ 30 วัน (จากคิวจริงเสมอ)
  const U = utilRows().filter(r => car < 0 || r.i === car).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1)), busy = U.filter(r => r.pct || r.closedDays), idle = U.length - busy.length;
  $('#byUtil').innerHTML = statDemo ? empty('ส่วนนี้ใช้คิวจริงเท่านั้น จึงไม่แสดงในโหมดข้อมูลจำลอง') : (busy.map(r => bar(`${esc(r.c.name)}<br><span class="small muted">${r.best.n
      ? `ช่วงว่างยาวสุดใน 60 วัน: ${r.best.n} วัน (${thShort(r.best.from)}${r.best.n > 1 ? ' – ' + thShort(r.best.to) : ''})` : 'ไม่มีวันที่ว่างทั้งกลุ่มใน 60 วันนี้'}${r.closedDays ? ` · ปิดซ่อม ${r.closedDays} วัน` : ''}</span>`,
      r.pct ?? 0, 100, 'var(--brand)', '%')).join('') || '') + `<p class="small muted" style="margin:0">${!busy.length ? 'ยังไม่มีคิวใน 30 วันข้างหน้า · ' : idle ? `อีก ${idle} กลุ่มยังไม่มีคิวใน 30 วันนี้ · ` : ''}คำนวณจากคิวที่ยืนยันแล้ว ไม่นับวันปิดซ่อม</p>`;

  const topList = (el, map, unit, none) => { const l = Object.entries(map).sort((a, b) => b[1] - a[1]), m = Math.max(1, ...l.map(x => x[1]));
    $(el).innerHTML = l.length ? l.slice(0, 5).map(([k, n], i) => bar(esc(k), n, m, i ? 'var(--field)' : 'var(--brand)', unit)).join('') + (l.length > 5 ? `<p class="small muted" style="margin:0">อีก ${l.length - 5} รายการ รวม ${l.slice(5).reduce((s, x) => s + x[1], 0)} คำขอ</p>` : '') : empty(none); };
  const tally = (l, f) => l.reduce((o, q) => { const k = f(q); if (k) o[k] = (o[k] || 0) + 1; return o; }, {});
  topList('#byDest', tally(cur, q => destName(q)), ' คำขอ', 'ยังไม่มีคำขอในช่วงนี้');
  topList('#byCar', tally(cur, q => CARS[q.car]?.name), ' คำขอ', 'ยังไม่มีคำขอในช่วงนี้');
  const wd = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'], wn = wd.map((_, i) => cur.filter(q => q.st >= 0 && (toDate(q.date).getDay() + 6) % 7 === i).length);
  $('#byDow').innerHTML = cur.length ? `<ul class="dowcols">${wd.map((d, i) => `<li${wn[i] === Math.max(1, ...wn) ? ' class="top"' : ''}><b>${wn[i]}</b><i style="height:${wn[i] / Math.max(1, ...wn) * 96}px"></i><span aria-hidden="true">${['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'][i]}</span><span class="sronly">วัน${d}</span></li>`).join('')}</ul>` : empty('ยังไม่มีคำขอในช่วงนี้');

  $('#demoBtn').hidden = !statDemo && !fc.ready;   // ยังพยากรณ์ไม่ได้: ปุ่มเดียวกันอยู่ในข้อความด้านบนแล้ว
  funnel(cur, car, from);
  insights(fc, U, car);
}

// จากเข้าเว็บจนถึงยืนยัน (ตัวนับรวมรายวัน site_stats ไม่มีข้อมูลบุคคล)
function funnel(cur, car, from) {
  const S = statDemo ? null : SITE_STATS, since = S && S.length ? S[0].day : '';
  const l = since ? cur.filter(q => madeOn(q) >= since) : cur;   // เทียบเฉพาะช่วงที่เริ่มนับผู้เข้าเว็บแล้ว
  const sum = k => (S || []).filter(r => r.k === k && (!from || r.day >= from)).reduce((s, r) => s + r.n, 0);
  const web = since && car < 0 ? [['เข้าชมเว็บไซต์', sum('visit')], ['ตรวจคิวและราคา', sum('check')]] : [];
  const steps = [...web, ['ส่งคำขอ', l.length], ['ยืนยันแล้ว', l.filter(holds).length]];
  $('#byFunnel').innerHTML = `<ol class="fsteps">${steps.map(([t, n], i) => `<li><b>${n.toLocaleString('th-TH')}</b><span>${t}</span>${i && steps[i - 1][1] ? `<span class="small muted">${steps[i - 1][1] < 10 ? `จาก ${steps[i - 1][1]}` : pctOf(n, steps[i - 1][1]) + ' ของขั้นก่อน'}</span>` : ''}</li>`).join('')}</ol>`
    + `<p class="small muted" style="margin:0">${statDemo ? 'ข้อมูลจำลองไม่มีจำนวนการเข้าชมเว็บไซต์' : since ? `เริ่มนับผู้เข้าชมเว็บไซต์ตั้งแต่วันที่ ${thDate(since)} · นับเป็นจำนวนรวม ไม่เก็บข้อมูลว่าผู้ใดเข้าชม${car >= 0 ? ' · จำนวนการเข้าชมแสดงเมื่อเลือกทุกกลุ่ม' : ''}` : S ? 'ยังไม่มีจำนวนการเข้าชมเว็บไซต์ ระบบจะเริ่มนับเมื่อมีผู้เข้าชมครั้งถัดไป' : !SB_ON ? 'จำนวนการเข้าชมเว็บไซต์ใช้ได้เมื่อเชื่อมต่อฐานข้อมูล' : 'ยังไม่มีจำนวนการเข้าชมเว็บไซต์ หากยังไม่เคยเปิดใช้ กรุณาให้ผู้ดูแลระบบปรับปรุงฐานข้อมูลก่อน 1 ครั้ง'}</p>`;
}

// สรุปเป็นประโยค ไม่เกิน 3 ข้อ เฉพาะเรื่องที่ช่วยตัดสินใจ
function insights(fc, U, car) {
  const out = [];
  if (fc.ready) {
    const now = avgOf(fc.y.slice(-4)), next = fc.total / fc.next.length, p = now ? Math.round((next - now) / now * 100) : 0;
    out.push(Math.abs(p) < 10 ? `จำนวนคำขอมีแนวโน้มใกล้เคียงเดิม ประมาณ ${num(next)} รายการต่อ${fc.P.name}` : `จำนวนคำขอมีแนวโน้ม${p > 0 ? 'เพิ่มขึ้น' : 'ลดลง'}ประมาณ ${Math.abs(p)}% เทียบกับ 4 ${fc.P.name}ล่าสุด`);
  }
  if (!statDemo) {
    const hot = U.filter(r => r.pct >= 60)[0];
    if (hot) out.push(`${esc(hot.c.name)} ถูกจองแล้ว ${hot.pct}% ของ 30 วันข้างหน้า ควรวางแผนซ่อมบำรุงนอกช่วงนี้ และเตรียมเสนอกลุ่มรถอื่น`);
    const lost = {}; (SITE_STATS || []).forEach(r => { const m = /^full:(\d+)$/.exec(r.k); if (m && CARS[+m[1]] && (car < 0 || car === +m[1]) && r.day >= iso(addDays(today(), -30))) lost[m[1]] = (lost[m[1]] || 0) + r.n; });
    const top = Object.entries(lost).sort((a, b) => b[1] - a[1])[0];
    if (top) out.push(`ใน 30 วันที่ผ่านมา มีผู้ตรวจคิว ${esc(CARS[+top[0]].name)} แล้วพบว่าไม่ว่าง ${top[1]} ครั้ง`);
  }
  $('#statSum').hidden = !out.length;
  $('#statSum').innerHTML = out.length ? `<h2>สรุปโดยย่อ</h2><ul>${out.slice(0, 3).map(x => `<li>${x}</li>`).join('')}</ul>` : '';
}

// เปิดหน้าสถิติ: วาดจากข้อมูลที่มีก่อน แล้วเติมยอดเข้าเว็บเมื่อโหลดเสร็จ (โหลดไม่ได้ = ใช้ค่าเดิม)
function openStats() {
  statDraw();
  if (!SB_ON || !sbStaff) return;
  withTimeout(sbSiteStats(), 12000).then(r => { SITE_STATS = r; }, () => {}).then(statDraw);
}
const statDraw = () => { reports(); icons(); };
$('#statForm').onchange = statDraw;
$('#statForm').onsubmit = e => e.preventDefault();
$('#t-reports').addEventListener('click', e => { if (e.target.closest('[data-demo]')) { statDemo = !statDemo; statDraw(); $('#demoBtn').textContent = statDemo ? 'กลับไปดูข้อมูลจริง' : 'ดูตัวอย่างด้วยข้อมูลจำลอง'; scrollTo(0, 0); $$('#t-reports [data-demo]').find(b => b.offsetParent)?.focus({ preventScroll: true }); } });
