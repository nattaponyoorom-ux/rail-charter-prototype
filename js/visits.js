// =====================================================================
//  หลังบ้าน: สถิติการเข้าชมเว็บไซต์ (แท็บ visits · โหลดหลัง stats.js ก่อน staff.js)
//  อ่านตัวนับรวมรายวัน site_stats อย่างเดียว: ไม่มีข้อมูลบุคคล และไม่มีบัญชีใดแก้ไขหรือลบจากหน้าเว็บไซต์ได้
//    visit = เปิดเว็บไซต์ 1 ครั้ง (นับครั้งเดียวต่อการเปิดเบราว์เซอร์) · page:<หน้า> = เปิดหน้านั้น · dev:<อุปกรณ์> = อุปกรณ์ที่ใช้
// =====================================================================
const VS_PAGES = { index: 'หน้าแรก', cars: 'ประเภทรถ', quote: 'ตรวจคิวและราคา', places: 'สถานที่ท่องเที่ยว', info: 'เงื่อนไขและข้อมูลการเช่า', track: 'ติดตามสถานะ', about: 'เกี่ยวกับโครงงาน', survey: 'แบบประเมินโครงงาน' };
const VS_DEV = { phone: 'โทรศัพท์มือถือ', desktop: 'คอมพิวเตอร์', tablet: 'แท็บเล็ต' };
let visitsErr = '';

// สรุปตัวนับช่วง days วันล่าสุด (รวมวันนี้) · S = แถวเรียงเก่า→ใหม่ · คืน null เมื่อยังไม่มีการเข้าชม
function visitSum(S, days, now = iso(today())) {
  const V = S.filter(r => r.k === 'visit'); if (!V.length) return null;
  const day = n => iso(addDays(toDate(now), n)), first = V[0].day, from = day(1 - days), start = first > from ? first : from;
  const by = new Map(V.map(r => [r.day, r.n])), list = [];
  for (let d = start; d <= now; d = iso(addDays(toDate(d), 1))) list.push({ s: d, v: by.get(d) || 0 });
  const sum = (a, b) => V.filter(r => r.day >= a && r.day <= b).reduce((t, r) => t + r.n, 0), total = list.reduce((t, x) => t + x.v, 0), done = list.filter(x => x.s < now);
  const group = pre => { const m = {}; S.forEach(r => { if (r.day >= from && r.day <= now && r.k.startsWith(pre)) { const k = r.k.slice(pre.length); m[k] = (m[k] || 0) + r.n; } }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  // กราฟ: ถึง 31 วันแสดงรายวัน · ถึง 100 วันรายสัปดาห์ · มากกว่านั้นรายเดือน
  const kind = days <= 31 ? 'd' : days <= 100 ? 'w' : 'm', bars = [], P = PERIOD[kind];
  // รายสัปดาห์และรายเดือน: ย้อนไปถึงต้นช่วงแรกให้ได้ช่วงเต็ม · part = ช่วงที่ยังนับไม่ครบ (เริ่มนับกลางช่วง หรือยังไม่จบ)
  const s0 = P ? P.start(start) : start, from0 = first > s0 ? first : s0;
  for (let d = from0; d <= now; d = iso(addDays(toDate(d), 1))) { const s = P ? P.start(d) : d, b = bars[bars.length - 1]; b && b.s === s ? b.v += by.get(d) || 0 : bars.push({ s, v: by.get(d) || 0, part: !!P && (s < from0 || P.next(s) > now) }); }
  return { first, today: by.get(now) || 0, total, bars, kind, avg: done.length ? done.reduce((t, x) => t + x.v, 0) / done.length : null,
    peak: list.length ? list.reduce((a, b) => b.v > a.v ? b : a) : null,
    // เทียบเฉพาะวันที่จบแล้ว: วันนี้ยังไม่ครบวัน ถ้านับด้วยจะดูเหมือนลดลงทุกเช้า
    cur: sum(day(-days), day(-1)), old: first <= day(-2 * days) ? sum(day(-2 * days), day(-days - 1)) : null, pages: group('page:'), dev: group('dev:') };
}
// เส้นแกนเป็นเลขลงตัว 1 2 5 10 …
function axisStep(max) { const raw = Math.max(1, max / 4), p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map(k => k * p).find(s => s >= raw - 1e-9 && s >= 1); }
function visitChart(D) {
  // จำนวนป้ายวันที่ตามความกว้างจริงและขนาดตัวอักษร (จอแคบและตัวอักษรใหญ่ ป้ายจะไม่ซ้อนกัน)
  const wide = ($('#vsChart')?.clientWidth || 0) / parseFloat(getComputedStyle(document.documentElement).fontSize), labels = wide ? Math.max(2, Math.min(5, Math.floor(wide / 4.2))) : 5;
  const max = Math.max(...D.bars.map(b => b.v)), step = axisStep(max), top = step * 4, n = D.bars.length, gap = Math.ceil(n / labels), h = v => (v / top * 100).toFixed(1) + '%';
  const unit = { d: 'วัน', w: 'สัปดาห์', m: 'เดือน' }[D.kind], label = s => D.kind === 'm' ? ymLabel(s.slice(0, 7)) : thShort(s), name = s => (D.kind === 'w' ? 'สัปดาห์เริ่ม ' : '') + label(s), part = b => b.part ? ` (ยังไม่ครบ${unit})` : '';
  const peak = D.bars.reduce((a, b) => b.v > a.v ? b : a);
  return `<div class="fc vs${gap > 1 ? ' many' : ''}" role="img" aria-label="กราฟจำนวนครั้งที่เข้าชมราย${unit} มากที่สุด ${num(peak.v)} ครั้ง (${name(peak.s)}${part(peak)}) ดูตัวเลขทั้งหมดได้ในตารางด้านล่าง">
      <div class="fc-axis" aria-hidden="true">${[4, 3, 2, 1, 0].map(i => `<span>${(step * i).toLocaleString('th-TH')}</span>`).join('')}</div>
      <div class="fc-cols">${D.bars.map((b, i) => `<div class="fc-col" data-tip="${name(b.s)}|${num(b.v)} ครั้ง${b.part ? `|ยังไม่ครบ${unit}` : ''}"><div class="fc-plot"><span class="fc-bar" style="height:${h(b.v)}"></span>${b === peak && b.v ? `<b style="bottom:${h(b.v)}">${num(b.v)}</b>` : ''}</div>${(n - 1 - i) % gap ? '' : `<small>${D.kind === 'm' ? label(b.s) : toDate(b.s).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</small>`}</div>`).join('')}</div></div>
    <details class="fc-more"><summary>ดูตัวเลขราย${unit}</summary><div class="scroll"><table aria-label="จำนวนครั้งที่เข้าชมราย${unit}"><thead><tr><th>${unit}</th><th class="num">เข้าชม (ครั้ง)</th></tr></thead><tbody>
      ${[...D.bars].reverse().map(b => `<tr><td>${name(b.s)}${b.part ? ` <span class="small muted">${part(b)}</span>` : ''}</td><td class="num">${num(b.v)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function visitsView() {
  const off = !SB_ON ? 'สถิติการเข้าชมใช้งานได้เมื่อเชื่อมต่อฐานข้อมูล Supabase' : !sbStaff ? 'เข้าสู่ระบบเจ้าหน้าที่เพื่อดูสถิติการเข้าชม' : '', days = +$('#vsForm').elements.days.value;
  const D = !off && SITE_STATS ? visitSum(SITE_STATS, days) : null, say = (cls, icon, t) => { $('#vsNote').innerHTML = note(cls, icon, t); };
  $('#vsBody').hidden = !D;
  if (off) return say('info', 'help', off);
  if (visitsErr) say('bad', 'alert', `โหลดสถิติการเข้าชมไม่สำเร็จ: ${esc(visitsErr)}`);
  else if (!SITE_STATS) return say('', 'refresh', 'กำลังโหลดสถิติ…');
  else if (!D) return say('', 'help', 'ยังไม่มีการเข้าชมที่บันทึกไว้ ระบบจะเริ่มนับเมื่อมีผู้เปิดหน้าเว็บไซต์');
  else if (sbSchema !== null && sbSchema < SCHEMA_VER) say('warn', 'alert', 'ฐานข้อมูลยังเป็นรุ่นเก่า จึงยังไม่นับแยกตามหน้าและอุปกรณ์ ให้ผู้ดูแลระบบรัน supabase/schema.sql');
  else $('#vsNote').innerHTML = '';
  if (!D) return;
  // ฐานน้อยกว่า 10 ครั้ง: บอกจำนวน ไม่บอกเปอร์เซ็นต์
  const p = D.old ? Math.round((D.cur - D.old) / D.old * 100) : 0;
  const diff = D.old == null ? '' : D.old < 10 ? `ไม่นับวันนี้ ${num(D.cur)} ครั้ง · ${days} วันก่อนหน้านั้น ${num(D.old)} ครั้ง` : `${p > 0 ? '▲' : p < 0 ? '▼' : '='} ${Math.abs(p)}% จาก ${days} วันก่อนหน้า (ไม่นับวันนี้)`;
  $('#vsStats').innerHTML = [['eye', 'วันนี้', `${num(D.today)} ครั้ง`, 'นับถึงขณะนี้'], ['users', `${days} วันล่าสุด`, `${num(D.total)} ครั้ง`, diff],
    ['calendar', 'เฉลี่ยต่อวัน', D.avg == null ? '–' : `${D.avg.toLocaleString('th-TH', { maximumFractionDigits: D.avg < 10 ? 1 : 0 })} ครั้ง`, 'ไม่รวมวันนี้'],
    ['star', 'วันที่เข้าชมมากที่สุด', D.peak && D.peak.v ? thShort(D.peak.s) : '–', D.peak && D.peak.v ? `${num(D.peak.v)} ครั้ง` : '']]
    .map(([i, t, n, d]) => `<div class="card"><span class="ib">${ic(i)}</span><span class="sl">${t}</span><strong>${n}</strong>${d ? `<small class="sd">${d}</small>` : ''}</div>`).join('');
  const box = $('#vsChart'), open = $('.fc-more', box)?.open; box.innerHTML = visitChart(D); if (open) $('.fc-more', box).open = true;
  const rows = (l, names) => { const L = l.filter(([k]) => names[k]), sum = L.reduce((t, x) => t + x[1], 0), m = Math.max(1, ...L.map(x => x[1]));
    return L.length ? L.map(([k, n], i) => bar(names[k], n, m, i ? 'var(--field)' : 'var(--brand)', '', `<b style="white-space:nowrap">${num(n)} <span class="muted" style="font-weight:400">${pctOf(n, sum)}</span></b>`)).join('') : empty('ยังไม่มีข้อมูลในช่วงนี้'); };
  $('#vsPages').innerHTML = rows(D.pages, VS_PAGES);
  $('#vsDev').innerHTML = rows(D.dev, VS_DEV);
  $('#vsSince').textContent = `${D.first <= iso(addDays(today(), 5 - STATS_DAYS)) ? 'แสดงข้อมูลย้อนหลังไม่เกิน 1 ปี' : `เริ่มนับตั้งแต่วันที่ ${thDate(D.first)}`} · นับเป็นจำนวนครั้ง ไม่ใช่จำนวนคน ผู้ที่เปิดหลายครั้งจะถูกนับทุกครั้ง · ไม่นับเจ้าหน้าที่ที่เข้าสู่ระบบอยู่ · ไม่เก็บข้อมูลที่ระบุตัวผู้เข้าชม`;
}
async function openVisits() {
  visitsView();
  if (!SB_ON || !sbStaff) return;
  try { SITE_STATS = await withTimeout(sbSiteStats(), 12000); visitsErr = ''; } catch (e) { visitsErr = e.message; }
  visitsView(); icons();
}
$('#vsForm').onchange = visitsView;
$('#vsForm').onsubmit = e => e.preventDefault();
$('#vsReload').onclick = async () => { await openVisits(); reloaded($('#vsReload'), visitsErr); };
