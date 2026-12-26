// =====================================================================
//  หลังบ้าน: ผลแบบประเมินโครงงาน (แท็บ survey · โหลดก่อน staff.js ใช้ตัวช่วยร่วมกันตอนวาดหน้า)
//  คำตอบอยู่ในตาราง survey_responses · ข้อคำถามอยู่ที่ SURVEY (ค่าเว็บ survey) · หน้าตอบ = survey.html
//  สถิติตามแบบเสนอโครงงาน: จำนวน ร้อยละ ค่าเฉลี่ย ส่วนเบี่ยงเบนมาตรฐาน (n − 1) และระดับจาก surveyLevel()
//  รายด้านและภาพรวม = เฉลี่ยของแต่ละคนก่อน แล้วจึงหาค่าเฉลี่ยและ S.D. ของทุกคน · 0 = ไม่ตอบ ไม่นับในข้อนั้น
// =====================================================================
let PJ = null, pjErr = '', pjView = 'user', pjGrp = '', pjSrc = '', pjMore = 20;
const PJ_KEYS = [5, 4, 3, 2, 1], PJ_ROUNDS = [1, 2], PJ_GAP = 14, PJ_EXPERTS = 3;

// ---------- สถิติ (ไม่ยุ่งกับหน้าเว็บ ทดสอบแยกได้) ----------
const pjStat = list => { const s = list.filter(x => x > 0); return { n: s.length, c: PJ_KEYS.map(k => s.filter(x => x === k).length), m: s.length ? avg(s) : null, sd: sdOf(s) }; };
const pjMean = (scores, a = 0, z = scores.length) => { const s = scores.slice(a, z).filter(x => x > 0); return s.length ? avg(s) : null; };
const pjAt = (parts, k) => parts.slice(0, k).reduce((n, [, i]) => n + i.length, 0);   // ข้อแรกของด้านที่ k
const pjPart = (rows, parts, k) => pjStat(rows.map(r => pjMean(r.scores, pjAt(parts, k), pjAt(parts, k + 1))).filter(x => x != null));
const pjAll = rows => pjStat(rows.map(r => pjMean(r.scores)).filter(x => x != null));
const pjCell = s => s.m == null ? ['–', '–', '–'] : [fix2(s.m), s.sd == null ? '–' : fix2(s.sd), surveyLevel(s.m)];
// ข้อสังเกตที่ควรเปิดดู (ระบบไม่ตัดคำตอบทิ้งเอง)
function pjFlags(r) {
  const s = r.scores.filter(x => x > 0), miss = r.scores.length - s.length + (r.kind === 'user' ? r.facts.filter(x => !x).length : 0), f = [];
  if (r.kind === 'user' && s.length > 5 && s.every(x => x === s[0])) f.push('ให้คะแนนเท่ากันทุกข้อ');
  if (r.src === 'web' && r.secs > 0 && r.secs < 60) f.push(`ใช้เวลาตอบ ${r.secs} วินาที`);
  if (miss) f.push(`ไม่ตอบ ${miss} ข้อ`);
  return f;
}
const pjUse = r => !r.skip_reason && r.ver === (r.kind === 'expert' ? SURVEY.verx : SURVEY.ver);
const pjUsers = () => (PJ || []).filter(r => r.kind === 'user' && pjUse(r) && (!pjGrp || r.grp === +pjGrp) && (!pjSrc || r.src === pjSrc));
const pjExperts = round => (PJ || []).filter(r => r.kind === 'expert' && pjUse(r) && (!round || r.round === round));

// ---------- ตาราง: สร้างครั้งเดียว ใช้ทั้งบนจอและคัดลอกไปวางใน Word ----------
// แถว = [ชนิด, ช่อง…] · ชนิด: '' ปกติ, 'head' หัวข้อย่อย, 'sum' แถวสรุป
function pjUserTables() {
  const R = pjUsers(), P = SURVEY.parts, pct = (n, all) => all ? fix2(n / all * 100) : '–';
  const facts = [...(SURVEY.groups.length ? [['กลุ่มผู้ใช้บริการ', SURVEY.groups, r => r.grp]] : []), ...SURVEY.facts.map(([q, o], i) => [q, o, r => r.facts[i]])];
  const one = { title: 'จำนวนและร้อยละของผู้ตอบแบบประเมิน จำแนกตามข้อมูลพื้นฐาน', head: ['ข้อมูลพื้นฐาน', 'จำนวน (คน)', 'ร้อยละ'], rows: facts.flatMap(([q, o, get]) => {
    const n = v => R.filter(r => (get(r) || 0) === v).length;
    return [['head', q], ...o.map((t, i) => ['', t, n(i + 1), pct(n(i + 1), R.length)]), ...(n(0) ? [['', 'ไม่ตอบ', n(0), pct(n(0), R.length)]] : []), ['sum', 'รวม', R.length, R.length ? fix2(100) : '–']];
  }) };
  const items = P.map(([name, list], k) => ({ title: `ค่าเฉลี่ย ส่วนเบี่ยงเบนมาตรฐาน และระดับความพึงพอใจ ${name}`, head: ['รายการประเมิน', '5', '4', '3', '2', '1', 'x̄', 'S.D.', 'ระดับ'], rows: [
    ...list.map((t, i) => { const at = pjAt(P, k) + i, s = pjStat(R.map(r => r.scores[at])); return ['', `${at + 1}. ${t}`, ...s.c, ...pjCell(s)]; }),
    ['sum', 'รวมทั้งด้าน', '', '', '', '', '', ...pjCell(pjPart(R, P, k))]] }));
  const all = { title: 'ค่าเฉลี่ย ส่วนเบี่ยงเบนมาตรฐาน และระดับความพึงพอใจ รายด้านและภาพรวม', head: ['ด้านที่ประเมิน', 'x̄', 'S.D.', 'ระดับ'], rows: [
    ...P.map(([name], k) => ['', `${k + 1}. ${name}`, ...pjCell(pjPart(R, P, k))]), ['sum', 'ภาพรวม', ...pjCell(pjAll(R))]] };
  return [all, one, ...items];
}
function pjExpertTables() {
  const P = SURVEY.expert, [A, B] = PJ_ROUNDS.map(pjExperts), both = (a, b) => [...pjCell(a), ...pjCell(b), A.length !== B.length || a.m == null || b.m == null ? '–' : (b.m - a.m >= 0.005 ? '+' : '') + fix2(Math.abs(b.m - a.m) < 0.005 ? 0 : b.m - a.m)];
  const head = ['รายการประเมิน', 'รอบ 1 x̄', 'S.D.', 'ระดับ', 'รอบ 2 x̄', 'S.D.', 'ระดับ', 'ผลต่าง'];
  return [{ title: `ผลประเมินประสิทธิภาพระบบโดยผู้เชี่ยวชาญ รอบที่ 1 (${A.length} คน) และรอบที่ 2 (${B.length} คน)`, head, rows: [
    ...P.flatMap(([name, list], k) => [['head', name], ...list.map((t, i) => { const at = pjAt(P, k) + i; return ['', `${at + 1}. ${t}`, ...both(pjStat(A.map(r => r.scores[at])), pjStat(B.map(r => r.scores[at])))]; }),
      ['sum', 'รวมทั้งด้าน', ...both(pjPart(A, P, k), pjPart(B, P, k))]]), ['sum', 'ภาพรวม', ...both(pjAll(A), pjAll(B))]] }];
}
const pjTable = (t, open = true) => `<details class="card pjt"${open ? ' open' : ''}><summary><b>${esc(t.title)}</b></summary><div class="scroll" tabindex="0" role="group" aria-label="${esc(t.title)}"><table><thead><tr>${t.head.map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
  t.rows.map(([k, ...c]) => k === 'head' ? `<tr class="pjh"><th scope="colgroup" colspan="${t.head.length}">${esc(c[0])}</th></tr>` : `<tr${k ? ' class="pjs"' : ''}>${c.map((x, i) => i ? `<td class="num">${esc(String(x))}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
// ตารางสำหรับ Word: เส้นขอบและแบบอักษรฝังในช่อง เพราะ Word ไม่อ่านไฟล์สไตล์ของเว็บ
const pjWord = t => { const td = 'border:1px solid #000;padding:2pt 5pt;vertical-align:top;', cell = (tag, x, css = '', more = '') => `<${tag} style="${td}${css}"${more}>${esc(String(x))}</${tag}>`;
  return `<p style="margin:12pt 0 4pt">${esc(t.title)}</p><table style="border-collapse:collapse;width:100%"><tr>${t.head.map(h => cell('th', h, 'text-align:center;')).join('')}</tr>${t.rows.map(([k, ...c]) =>
    `<tr>${k === 'head' ? cell('td', c[0], 'font-weight:bold;', ` colspan="${t.head.length}"`) : c.map((x, i) => cell('td', x, `${i ? 'text-align:center;' : ''}${k ? 'font-weight:bold;' : ''}`)).join('')}</tr>`).join('')}</table>`; };
async function pjCopy() {
  const T = pjView === 'expert' ? pjExpertTables() : pjUserTables();
  const text = T.map(t => [t.title, t.head.join('\t'), ...t.rows.map(([, ...c]) => c.join('\t'))].join('\n')).join('\n\n');
  const html = `<div style="font-family:'TH Sarabun New','TH SarabunPSK',Sarabun;font-size:16pt">${T.map(pjWord).join('')}</div>`;
  try {
    if (window.ClipboardItem && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
    else await navigator.clipboard.writeText(text);
    toast(`คัดลอก ${T.length} ตารางแล้ว นำไปวางใน Word ได้`);
  } catch { toast('ไม่สามารถคัดลอกได้ กรุณาใช้ไฟล์ CSV แทน', true); }
}

// ---------- หน้าผล ----------
async function pjLoad() {
  if (!SB_ON || !sbStaff) { PJ = null; pjErr = ''; return; }
  try { PJ = await withTimeout(sbSurveyList(), 12000); pjErr = ''; } catch (e) { PJ = null; pjErr = e.message; }
}
const pjOpen = () => { surveyView(); if (SB_ON && sbStaff) pjLoad().then(surveyView); };
function surveyView() {
  if (!$('#pjNote')) return;
  const off = !SB_ON ? 'แบบประเมินโครงงานใช้ได้เมื่อเชื่อมต่อฐานข้อมูล Supabase' : !sbStaff ? 'กรุณาเข้าสู่ระบบเจ้าหน้าที่ (เมนู เจ้าหน้าที่และระบบ) เพื่อดูผลประเมิน'
    : pjErr ? `ไม่สามารถโหลดผลประเมินได้: ${pjErr} · หากเพิ่งปรับปรุงเว็บไซต์ กรุณารัน supabase/schema.sql ใหม่ทั้งไฟล์` : '';
  $('#pjNote').innerHTML = off ? note('', 'help', esc(off)) : PJ ? '' : '<p class="muted" role="status">กำลังโหลดผลประเมิน…</p>';
  $('#pjBody').hidden = !!off || !PJ;
  if (off || !PJ) return;
  const all = PJ.filter(r => r.kind === 'user' && pjUse(r)), R = pjUsers(), old = PJ.filter(r => !r.skip_reason && !pjUse(r)).length, few = R.length > 0 && R.length < 30;
  const count = f => all.filter(f).length, full = all.length >= SURVEY.target;
  $('#pjState').innerHTML = `<span class="badge ${SURVEY.open ? 'ok' : 'muted'}">${SURVEY.open ? 'เปิดรับคำตอบอยู่' : 'ปิดรับคำตอบ'}</span>`;
  $('#pjToggle').textContent = SURVEY.open ? 'ปิดรับคำตอบ' : 'เปิดรับคำตอบ'; $('#pjToggle').className = `btn small ${SURVEY.open ? 'line' : 'grad'}`;
  $('#pjProg').innerHTML = bar('ผู้ใช้งานที่ตอบแล้ว', all.length, SURVEY.target, full ? 'var(--ok)' : 'var(--brand)', ` จาก ${SURVEY.target} คน`)
    + `<p class="small muted" style="margin:0">${[...SURVEY.groups.map((g, i) => `${esc(g)} ${count(r => r.grp === i + 1)} คน`), `ตอบบนเว็บไซต์ ${count(r => r.src === 'web')} ชุด`, `จากกระดาษ ${count(r => r.src === 'paper')} ชุด`].join(' · ')}</p>`;
  $('#pjExp').innerHTML = pjExpertState();
  $$('#pjTabs [data-pjv]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pjv === pjView));
  $('#pjFilter').hidden = pjView !== 'user'; $('#pjOut').hidden = pjView === 'check' || pjView === 'text';
  $('#pjGrp').innerHTML = `<option value="">ทุกกลุ่ม</option>${SURVEY.groups.map((g, i) => `<option value="${i + 1}"${pjGrp === String(i + 1) ? ' selected' : ''}>${esc(g)}</option>`).join('')}`;
  $('#pjGrp').closest('label').hidden = !SURVEY.groups.length; $('#pjSrc').value = pjSrc;
  const warn = [pjView === 'user' && few ? `มีผู้ตอบ ${R.length} คน ซึ่งยังมีจำนวนน้อย ใช้พิจารณาแนวโน้มได้ แต่ยังไม่ควรสรุปผล` : '', old ? `มีคำตอบของข้อคำถามรุ่นก่อน ${old} ชุด ไม่รวมในตาราง แต่อยู่ในไฟล์ CSV` : ''].filter(Boolean);
  $('#pjWarn').innerHTML = warn.length ? note('', 'help', warn.map(esc).join('<br>')) : '';
  $('#pjRes').innerHTML = pjView === 'user' ? (R.length ? pjStats(R) + pjUserTables().map((t, i) => pjTable(t, i < 2)).join('') + '<p class="small muted">ช่อง 5 ถึง 1 คือจำนวนคน · รายด้านคำนวณค่าเฉลี่ยของผู้ตอบแต่ละคนก่อน · S.D. หารด้วย n − 1 · ระดับ: 4.50–5.00 มากที่สุด, 3.50–4.49 มาก, 2.50–3.49 ปานกลาง, 1.50–2.49 น้อย, 1.00–1.49 น้อยที่สุด</p>'
      : `<p class="muted">${all.length ? 'ไม่มีคำตอบตามตัวกรองนี้' : 'ยังไม่มีผู้ตอบ · กด “เปิดรับคำตอบ” แล้วส่งลิงก์ หรือบันทึกจากแบบกระดาษ'}</p>`)
    : pjView === 'expert' ? (pjExperts().length ? pjExpertTables().map(t => pjTable(t)).join('') + '<p class="small muted">ผลต่าง = รอบที่ 2 ลบรอบที่ 1 แสดงเมื่อผู้เชี่ยวชาญตอบครบเท่ากันทั้งสองรอบ</p>' : '<p class="muted">ยังไม่มีผลของผู้เชี่ยวชาญ · พิมพ์แบบเปล่าให้ผู้เชี่ยวชาญ แล้วกด “บันทึกผลผู้เชี่ยวชาญ”</p>')
    : pjView === 'text' ? pjTexts() : pjCheck();
  icons($('#t-survey'));
}
const pjStats = R => { const s = pjAll(R), up = R.map(r => pjMean(r.scores)).filter(m => m >= 3.5).length;
  return `<div class="stats">${[['users', 'ผู้ตอบในตาราง', `${R.length} คน`, ''], ['star', 'ค่าเฉลี่ยภาพรวม', fix2(s.m), s.sd == null ? '' : `S.D. ${fix2(s.sd)}`], ['chart', 'ระดับความพึงพอใจ', surveyLevel(s.m), ''], ['ok', 'พึงพอใจมากขึ้นไป', `${Math.round(up / R.length * 100)}%`, `${up} จาก ${R.length} คน`]]
    .map(([i, t, n, d]) => `<div class="card"><span class="ib">${ic(i)}</span><span class="sl">${t}</span><strong>${n}</strong>${d ? `<small class="sd">${d}</small>` : ''}</div>`).join('')}</div>`; };
// ผู้เชี่ยวชาญ 3 คน × 2 รอบ: บอกว่าขาดของใคร และรอบที่ 2 ทำได้ตั้งแต่วันไหน
function pjExpertState() {
  const E = pjExperts(), ids = [...new Set([...Array.from({ length: PJ_EXPERTS }, (_, i) => i + 1), ...E.map(r => r.expert)])].sort((a, b) => a - b);
  return `<ul class="plain">${ids.map(n => { const [a, b] = PJ_ROUNDS.map(k => E.find(r => r.expert === n && r.round === k)), from = a && iso(new Date(toDate(a.answered_on).getTime() + PJ_GAP * 864e5 + 36e5));
    return `<li><b>ผู้เชี่ยวชาญคนที่ ${n}</b> <span class="small ${a && b ? '' : 'muted'}">${a ? `รอบที่ 1 ${thDate(a.answered_on)}` : 'ยังไม่มีผลรอบที่ 1'}${b ? ` · รอบที่ 2 ${thDate(b.answered_on)}` : a ? ` · รอบที่ 2 ทำได้ตั้งแต่ ${thDate(from)}` : ''}</span></li>`; }).join('')}</ul>`;
}
const pjWho = r => r.kind === 'expert' ? `ผู้เชี่ยวชาญคนที่ ${r.expert} รอบที่ ${r.round}` : `${r.src === 'paper' ? `กระดาษ ${esc(r.paper_no)}` : 'ตอบบนเว็บไซต์'}${SURVEY.groups[r.grp - 1] ? ' · ' + esc(SURVEY.groups[r.grp - 1]) : ''}`;
function pjTexts() {
  const T = PJ.filter(r => pjUse(r) && r.comment).reverse();
  return T.length ? `<div class="card">${T.map(r => `<div class="evrow"><div style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(r.comment)}<br><span class="small muted">${pjWho(r)} · ${thDate(r.answered_on)} · เฉลี่ย ${fix2(pjMean(r.scores) || 0)}</span></div></div>`).join('')}</div>` : '<p class="muted">ยังไม่มีข้อเสนอแนะ</p>';
}
function pjCheck() {
  const L = PJ.slice().reverse().map(r => [r, pjFlags(r)]), rank = ([r, f]) => r.skip_reason ? 2 : f.length ? 0 : 1; L.sort((a, b) => rank(a) - rank(b));
  const row = ([r, f]) => { const P = r.kind === 'expert' ? SURVEY.expert : SURVEY.parts, same = r.ver === (r.kind === 'expert' ? SURVEY.verx : SURVEY.ver);
    return `<div class="evrow"><div style="flex:1;min-width:0"><b>${pjWho(r)}</b> · <span class="small muted">${thDate(r.answered_on)} · เฉลี่ย ${fix2(pjMean(r.scores) || 0)}${same ? '' : ` · ข้อคำถามรุ่น ${r.ver}`}</span>
      ${r.skip_reason ? `<br><span class="badge muted">ไม่นำมาคำนวณ: ${esc(r.skip_reason)}</span>` : f.length ? `<br>${f.map(t => `<span class="badge warn">${t}</span>`).join(' ')}` : ''}
      <details class="small"><summary>ดูคะแนน</summary>${same ? P.map(([n], k) => `<div>${esc(n)}: ${r.scores.slice(pjAt(P, k), pjAt(P, k + 1)).map(x => x || '–').join(' ')}</div>`).join('') : r.scores.map(x => x || '–').join(' ')}</details></div>
      <button type="button" class="btn small line" data-pjskip="${r.id}">${r.skip_reason ? 'นำกลับมาคำนวณ' : 'ไม่นำมาคำนวณ'}</button></div>`; };
  return `<p class="small muted">รายการที่ควรตรวจสอบแสดงอยู่ด้านบน ระบบไม่ตัดคำตอบออกโดยอัตโนมัติ · การไม่นำมาคำนวณต้องระบุเหตุผลและบันทึกในประวัติ และควรรายงานจำนวนที่ตัดออกในเล่มรายงานด้วย</p>
    <div class="card">${L.length ? L.slice(0, pjMore).map(row).join('') : '<p class="muted">ยังไม่มีคำตอบ</p>'}</div>${pageMore(L.length, pjMore, 'pjMoreBtn')}`;
}

const PJ_SKIP = ['บันทึกข้อมูลผิด', 'ตอบซ้ำคนเดิม', 'ผู้ตอบขอถอนคำตอบ', 'ให้คะแนนเท่ากันทุกข้อโดยไม่อ่าน', 'คำตอบทดลองระบบ'];
async function pjSkip(id) {
  const r = PJ.find(x => x.id === id); if (!r) return;
  const back = !!r.skip_reason;
  const ok = await ask({ title: back ? 'นำคำตอบนี้กลับมาคำนวณหรือไม่?' : 'ไม่นำคำตอบนี้มาคำนวณหรือไม่?', ok: back ? 'นำกลับมาคำนวณ' : 'ไม่นำมาคำนวณ', danger: !back,
    body: `<p>${pjWho(r)} · ${thDate(r.answered_on)}</p>${back ? '' : `<label>เหตุผล <select id="pjWhy">${PJ_SKIP.map(t => `<option>${t}</option>`).join('')}</select></label><p class="small muted">คำตอบยังคงอยู่ในระบบและในไฟล์ CSV และสามารถนำกลับมาคำนวณได้</p>`}` });
  if (!ok) return;
  try { await sbSurveySkip(id, back ? '' : $('#pjWhy').value); await pjLoad(); surveyView(); toast('บันทึกแล้ว'); } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, true); }
}

// ---------- เปิด/ปิดรับ และแก้ข้อคำถาม ----------
async function pjToggle() {
  const open = !SURVEY.open;
  if (!await ask({ title: open ? 'เปิดรับคำตอบหรือไม่?' : 'ปิดรับคำตอบหรือไม่?', ok: open ? 'เปิดรับคำตอบ' : 'ปิดรับคำตอบ', danger: false,
    body: open ? '<p>ก่อนเปิดรับคำตอบ กรุณาตรวจสอบให้ครบถ้วน</p><ul><li>ครูที่ปรึกษาหรือผู้เชี่ยวชาญอนุมัติข้อคำถามแล้ว</li><li>ใช้เว็บไซต์รุ่นเดียวกันตลอดการเก็บข้อมูล</li><li>แบบกระดาษและแบบบนเว็บไซต์ใช้ข้อคำถามเดียวกัน</li></ul><p class="small muted">เมื่อเปิดรับแล้ว หน้าแรก หน้าตรวจคิว และส่วนท้ายของเว็บไซต์จะแสดงลิงก์แบบประเมิน</p>' : '<p>ลิงก์แบบประเมินบนเว็บไซต์จะไม่แสดงอีก คำตอบที่ได้รับแล้วยังคงอยู่ครบถ้วน</p>' })) return;
  const b = $('#pjToggle'); b.disabled = true;
  try { showSync(await saveConfig(() => ({ survey: { ...SURVEY, open } }), open ? 'เปิดรับแบบประเมินโครงงาน' : 'ปิดรับแบบประเมินโครงงาน')); toast(open ? 'เปิดรับคำตอบแล้ว' : 'ปิดรับคำตอบแล้ว'); }
  catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, true); }
  b.disabled = false; surveyView();
}
const PE = k => $('#pjEdit').elements.namedItem(k);
const pjLines = parts => parts.map(([t, l]) => [`# ${t}`, ...l].join('\n')).join('\n\n');
const pjParse = text => { const out = []; text.split('\n').map(t => t.trim()).filter(Boolean).forEach(t => { if (t[0] === '#') out.push([t.replace(/^#+\s*/, ''), []]); else if (out.length) out[out.length - 1][1].push(t); else out.push(['', [t]]); }); return out; };
const pjFacts = text => text.split('\n').map(t => t.trim()).filter(Boolean).map(t => { const i = t.indexOf(':'); return i < 0 ? [t, []] : [t.slice(0, i).trim(), t.slice(i + 1).split(',').map(x => x.trim()).filter(Boolean)]; });
let pjBase = '';
const pjQ = s => JSON.stringify([s.groups, s.facts, s.parts, s.expert, s.intro, s.target, s.minAge]);
const pjShape = p => JSON.stringify(p.map(([, l]) => l.length));   // จำนวนด้านและจำนวนข้อ
function pjEditOpen() {
  PE('target').value = SURVEY.target; PE('minAge').value = SURVEY.minAge; PE('intro').value = SURVEY.intro; PE('groups').value = SURVEY.groups.join('\n');
  PE('facts').value = SURVEY.facts.map(([q, o]) => `${q}: ${o.join(', ')}`).join('\n'); PE('parts').value = pjLines(SURVEY.parts); PE('expert').value = pjLines(SURVEY.expert);
  PE('typo').checked = false; pjBase = pjQ(SURVEY); $('#pjEditRes').innerHTML = ''; $('#pjEditDlg').showModal();
}
async function pjEditSave(e) {
  e.preventDefault();
  const res = $('#pjEditRes'), bad = t => { res.innerHTML = note('bad', 'alert', t); };
  const raw = { target: +PE('target').value, minAge: +PE('minAge').value, intro: PE('intro').value, groups: PE('groups').value.split('\n').map(t => t.trim()).filter(Boolean), facts: pjFacts(PE('facts').value), parts: pjParse(PE('parts').value), expert: pjParse(PE('expert').value) };
  for (const [k, name] of [['parts', 'ข้อคำถามผู้ใช้งาน'], ['expert', 'ข้อคำถามผู้เชี่ยวชาญ']]) {
    if (!raw[k].length || raw[k].some(([t, l]) => !t || !l.length)) return bad(`${name}: ทุกด้านต้องขึ้นต้นด้วย # ตามด้วยชื่อด้าน และมีอย่างน้อย 1 ข้อ`);
  }
  if (raw.facts.some(([, o]) => o.length < 2)) return bad('ข้อมูลพื้นฐาน: แต่ละบรรทัดต้องเป็น “คำถาม: ตัวเลือก, ตัวเลือก”');
  if (!(raw.target >= 1 && raw.target <= 5000)) return bad('จำนวนผู้ตอบเป้าหมายต้องอยู่ระหว่าง 1 ถึง 5,000 คน');
  const next = cleanSurvey({ ...SURVEY, ...raw });
  if (pjQ(next) !== pjQ({ ...next, ...raw, intro: next.intro })) return bad('ข้อความหรือจำนวนข้อเกินที่กำหนด (ไม่เกิน 12 ด้าน ด้านละ 12 ข้อ ข้อละ 240 ตัวอักษร)');
  const J = JSON.stringify, chU = J([next.groups, next.facts, next.parts]) !== J([SURVEY.groups, SURVEY.facts, SURVEY.parts]), chE = J(next.expert) !== J(SURVEY.expert);
  res.innerHTML = note('', 'refresh', 'กำลังตรวจสอบคำตอบล่าสุด…'); await pjLoad(); if (!PJ) return bad('ไม่สามารถโหลดคำตอบล่าสุดได้ จึงยังไม่บันทึก กรุณาลองอีกครั้ง'); res.innerHTML = '';   // มีคนตอบเพิ่มระหว่างเปิดหน้านี้ค้างไว้
  const nU = PJ.filter(r => r.kind === 'user' && r.ver === SURVEY.ver).length, nE = PJ.filter(r => r.kind === 'expert' && r.ver === SURVEY.verx).length, typo = PE('typo').checked;
  if (typo && (pjShape(next.parts) !== pjShape(SURVEY.parts) || pjShape(next.facts) !== pjShape(SURVEY.facts) || pjShape(next.expert) !== pjShape(SURVEY.expert) || next.groups.length !== SURVEY.groups.length)) return bad('จำนวนข้อหรือตัวเลือกเปลี่ยน จึงไม่ใช่การแก้ไขคำผิด กรุณานำเครื่องหมายออก');
  const lose = !typo && (chU && nU || chE && nE) ? (chU ? nU : 0) + (chE ? nE : 0) : 0;
  if (lose && !await ask({ title: 'เริ่มข้อคำถามรุ่นใหม่หรือไม่?', ok: 'ใช้ข้อคำถามใหม่', body: `<p>มีคำตอบของข้อคำถามเดิม ${lose} ชุด คำตอบเดิมจะไม่รวมในตารางของรุ่นใหม่</p><p class="small muted">ระบบจะดาวน์โหลดคำตอบเดิมเป็นไฟล์ CSV ให้ก่อน และคำตอบเดิมยังอยู่ในฐานข้อมูล</p>` })) return;
  if (lose) { if (chU && nU) pjCsv('user'); if (chE && nE) pjCsv('expert'); }
  res.innerHTML = note('', 'refresh', 'กำลังบันทึก…');
  try {
    showSync(await saveConfig(() => { if (pjQ(SURVEY) !== pjBase) throw new Error('SAME_PART'); return { survey: { ...SURVEY, ...next, open: SURVEY.open, ver: SURVEY.ver + (chU && !typo ? 1 : 0), verx: SURVEY.verx + (chE && !typo ? 1 : 0) } }; }, 'แก้ไขข้อคำถามแบบประเมินโครงงาน'));
    $('#pjEditDlg').close(); surveyView(); toast('บันทึกข้อคำถามแล้ว');
  } catch (err) { bad(err.message === 'SAME_PART' ? 'มีการแก้ไขข้อคำถามจากเครื่องอื่น กรุณาปิดหน้าต่างนี้แล้วเปิดใหม่ เพื่อดูฉบับล่าสุดก่อนแก้ไข' : 'บันทึกไม่สำเร็จ: ' + esc(err.message)); }
}

// ---------- คีย์จากกระดาษ: พิมพ์เลข 0–5 แล้วเลื่อนไปข้อถัดไปเอง ----------
let pjKind = 'user', pjId = '', pjBusy = false;
const PK = k => $('#pjForm').elements.namedItem(k);
const pjNewId = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const pjNextNo = () => 'P' + String(Math.max(0, ...PJ.filter(r => r.src === 'paper' && r.kind === 'user').map(r => +(/^P(\d+)$/.exec(r.paper_no) || [])[1] || 0)) + 1).padStart(3, '0');
function pjKey(kind, keep) {
  pjKind = kind; pjId = pjNewId();
  const P = kind === 'expert' ? SURVEY.expert : SURVEY.parts, day = keep?.on || iso(today()), opt = (list, none) => `<option value="">เลือก</option>${list.map((t, i) => `<option value="${i + 1}">${i + 1} ${esc(t)}</option>`).join('')}${none ? '<option value="0">0 ไม่ตอบ</option>' : ''}`;
  $('#pjKeyTitle').textContent = kind === 'expert' ? 'บันทึกผลผู้เชี่ยวชาญ' : 'บันทึกแบบประเมินจากกระดาษ';
  $('#pjKeyBody').innerHTML = `<div class="pjgrid">${kind === 'expert' ? `<label>ผู้เชี่ยวชาญ <select name="expert">${Array.from({ length: PJ_EXPERTS }, (_, i) => `<option value="${i + 1}">คนที่ ${i + 1}</option>`).join('')}</select></label>
      <label>รอบ <select name="round"><option value="1">รอบที่ 1</option><option value="2">รอบที่ 2</option></select></label>` : `<label>เลขชุดบนกระดาษ <input name="paper" maxlength="12" value="${pjNextNo()}" autocomplete="off"></label>`}
      <label>วันที่ตอบ <input type="date" name="on" value="${day}" max="${iso(today())}"></label>
      ${kind === 'expert' ? '' : `${SURVEY.groups.length ? `<label>กลุ่มผู้ใช้บริการ <select name="grp">${opt(SURVEY.groups, true)}</select></label>` : ''}${SURVEY.facts.map(([q, o], i) => `<label>${esc(q)} <select name="f${i}">${opt(o, true)}</select></label>`).join('')}`}</div>
    <p class="small muted">กรอกเลข 5 ถึง 1 ตามที่ผู้ตอบเลือก ข้อที่ไม่ตอบให้กรอก 0 · ระบบจะเลื่อนไปข้อถัดไปโดยอัตโนมัติ</p>
    ${P.map(([name, list], k) => `<fieldset class="pjf"><legend>${esc(name)}</legend>${list.map((t, i) => `<label><span>${pjAt(P, k) + i + 1}. ${esc(t)}</span><input class="pjn" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="ข้อ ${pjAt(P, k) + i + 1} ${esc(t)} กรอก 0 ถึง 5"></label>`).join('')}</fieldset>`).join('')}
    <label>ข้อเสนอแนะ <span class="hint">(ถ้ามี)</span> <textarea name="comment" rows="2" maxlength="1000"></textarea></label>`;
  $('#pjKeyRes').innerHTML = keep ? note('ok', 'ok', `บันทึกชุดที่ ${esc(keep.no)} แล้ว · กรอกชุดถัดไปได้`) : '';
  if (!$('#pjKeyDlg').open) $('#pjKeyDlg').showModal();
  $('#pjKeyDlg').scrollTop = 0; (kind === 'expert' ? PK('expert') : PK('grp') || PK('paper')).focus();
}
const pjTyped = () => $$('#pjForm .pjn').some(i => i.value) || !!PK('comment')?.value;
async function pjKeyClose() { if (pjTyped() && !await ask({ title: 'ปิดโดยไม่บันทึกหรือไม่?', ok: 'ปิดโดยไม่บันทึก', no: 'กลับไปกรอกต่อ', body: '<p>คะแนนที่กรอกไว้ในชุดนี้จะไม่ถูกบันทึก</p>' })) return; $('#pjKeyDlg').close(); }
async function pjKeySave(e) {
  e.preventDefault(); if (pjBusy) return;
  const res = $('#pjKeyRes'), expert = pjKind === 'expert', S = $$('#pjForm .pjn'), sel = expert ? [] : [PK('grp'), ...SURVEY.facts.map((_, i) => PK('f' + i))].filter(Boolean);
  const miss = [...sel, ...S].filter(i => i.value === '');
  if (miss.length) { res.innerHTML = note('bad', 'alert', `ยังไม่ได้กรอก ${miss.length} ช่อง ข้อที่ผู้ตอบไม่ได้ตอบให้กรอก 0`); return miss[0].focus(); }
  if (!PK('on').value) { res.innerHTML = note('bad', 'alert', 'กรุณาระบุวันที่ตอบ'); return PK('on').focus(); }
  if (!expert && !PK('paper').value.trim()) { res.innerHTML = note('bad', 'alert', 'กรุณากรอกเลขชุดบนกระดาษ'); return PK('paper').focus(); }
  const p = { id: pjId, kind: pjKind, src: 'paper', ver: expert ? SURVEY.verx : SURVEY.ver, scores: S.map(i => +i.value), comment: PK('comment').value.trim(), on: PK('on').value, site: '',
    ...(expert ? { expert: +PK('expert').value, round: +PK('round').value } : { paper: PK('paper').value.trim(), grp: +(PK('grp')?.value || 0), facts: SURVEY.facts.map((_, i) => +PK('f' + i).value) }) };
  pjBusy = true; const b = $('#pjKeySave'); b.disabled = true;
  try {
    try { await withTimeout(sbSurveySend(p), 15000); }
    catch (err) {   // ค่าเว็บในฐานข้อมูลยังไม่มีข้อคำถาม (ยังไม่เคยเผยแพร่) → เผยแพร่ชุดปัจจุบันก่อน แล้วส่งอีกครั้ง
      if (!/ยังไม่เปิดรับ/.test(err.message)) throw err;
      await saveConfig(() => ({ survey: SURVEY }), 'บันทึกข้อคำถามแบบประเมินโครงงาน'); await withTimeout(sbSurveySend(p), 15000);
    }
    await pjLoad(); surveyView();
    if (expert) { $('#pjKeyDlg').close(); toast('บันทึกผลผู้เชี่ยวชาญแล้ว'); } else pjKey('user', { no: p.paper, on: p.on });
  } catch (err) { res.innerHTML = note('bad', 'alert', 'บันทึกไม่สำเร็จ: ' + esc(err.message)); }
  pjBusy = false; b.disabled = false;
}

// ---------- แบบเปล่า A4 · ลิงก์และ QR · ไฟล์ CSV ----------
function pjBlank(kind) {
  const X = kind === 'expert', P = X ? SURVEY.expert : SURVEY.parts, box = '☐', opts = l => l.map(t => `<span class="pjo">${box} ${esc(t)}</span>`).join(' ');
  return `<article class="quote pjdoc"><h2>${X ? 'แบบประเมินประสิทธิภาพระบบ (สำหรับผู้เชี่ยวชาญ)' : 'แบบประเมินความพึงพอใจต่อเว็บไซต์ (สำหรับผู้ใช้งาน)'}</h2>
    <p class="pjno">${X ? 'ผู้เชี่ยวชาญคนที่ ........ รอบที่ ........' : 'ชุดที่ ................'} วันที่ ........./........./.........</p>
    <p>${X ? 'กรุณาทดลองใช้ระบบ แล้วทำเครื่องหมาย ✓ ในช่องที่ตรงกับความเห็นของท่าน' : esc(SURVEY.intro)}</p>
    ${X ? '' : `<h3>ส่วนที่ 1 ข้อมูลพื้นฐาน</h3><dl>${[...(SURVEY.groups.length ? [['กลุ่มผู้ใช้บริการ', SURVEY.groups]] : []), ...SURVEY.facts].map(([q, o]) => `<dt>${esc(q)}</dt><dd>${opts(o)}</dd>`).join('')}</dl><h3>ส่วนที่ 2 ความพึงพอใจ</h3>`}
    <p>ระดับคะแนน 5 = มากที่สุด · 4 = มาก · 3 = ปานกลาง · 2 = น้อย · 1 = น้อยที่สุด</p>
    <table><thead><tr><th scope="col">รายการประเมิน</th>${PJ_KEYS.map(k => `<th scope="col">${k}</th>`).join('')}</tr></thead>${P.map(([name, l], k) => `<tbody><tr><td colspan="6"><b>${esc(name)}</b></td></tr>${l.map((t, i) => `<tr><td>${pjAt(P, k) + i + 1}. ${esc(t)}</td>${PJ_KEYS.map(() => `<td>${box}</td>`).join('')}</tr>`).join('')}</tbody>`).join('')}</table>
    <h3>${X ? '' : 'ส่วนที่ 3 '}ข้อเสนอแนะ</h3><p class="pjline"></p><p class="pjline"></p>${X ? '<p class="pjsign">ลงชื่อ ........................................ ผู้เชี่ยวชาญ</p>' : ''}</article>`;
}
const pjPrint = kind => { const d = document.createElement('div'); d.innerHTML = pjBlank(kind); printEl(d.firstElementChild, kind === 'expert' ? 'แบบประเมินสำหรับผู้เชี่ยวชาญ' : 'แบบประเมินสำหรับผู้ใช้งาน'); };
const pjUrl = (q = '') => new URL('survey.html' + q, location.href).href;
function pjLinkOpen() {
  $('#pjLinkUrl').value = pjUrl(); $('#pjLinkNote').innerHTML = SURVEY.open ? '' : note('', 'help', 'ยังไม่เปิดรับคำตอบ ผู้ที่เปิดลิงก์นี้จะเห็นว่ายังไม่เปิดรับ');
  const q = $('#pjQr'); q.dataset.qr = pjUrl(); drawQR(q, pjUrl(), 200); $('#pjKiosk').href = pjUrl('?kiosk'); icons($('#pjLinkDlg')); $('#pjLinkDlg').showModal();
}
function pjPoster() {
  const d = document.createElement('div');
  d.innerHTML = `<article class="quote pjposter"><h2>เชิญประเมินเว็บไซต์เช่ารถโดยสารจัดเฉพาะ</h2><p>โครงงานนักเรียน ไม่ใช่แบบสำรวจของการรถไฟแห่งประเทศไทย</p><div class="qr" data-qr="${esc(pjUrl())}"></div><p>สแกนเพื่อตอบแบบประเมิน โดยไม่สอบถามชื่อหรือหมายเลขโทรศัพท์</p><p class="small">${esc(pjUrl())}</p></article>`;
  printEl(d.firstElementChild, 'ป้ายเชิญตอบแบบประเมิน');
}
function pjCsv(kind = pjView === 'expert' ? 'expert' : 'user') {
  const L = (PJ || []).filter(r => r.kind === kind); if (!L.length) return toast('ยังไม่มีคำตอบให้ดาวน์โหลด', true);
  const X = kind === 'expert', P = X ? SURVEY.expert : SURVEY.parts, n = Math.max(pjAt(P, P.length), ...L.map(r => r.scores.length)), names = P.flatMap(([, l]) => l), cur = X ? SURVEY.verx : SURVEY.ver;
  const pick = (r, list, v) => r.ver === cur ? (v ? list[v - 1] || v : 'ไม่ตอบ') : v;   // รุ่นก่อน: ตัวเลือกอาจเปลี่ยนแล้ว จึงให้เป็นเลขลำดับ
  csvDownload(`${X ? 'ผลผู้เชี่ยวชาญ' : 'คำตอบแบบประเมินโครงงาน'}-${iso(today())}.csv`, ['รหัสคำตอบ', 'รุ่นข้อคำถาม', 'ช่องทาง', ...(X ? ['ผู้เชี่ยวชาญคนที่', 'รอบ'] : ['เลขชุด', 'กลุ่มผู้ใช้บริการ', ...SURVEY.facts.map(([q]) => q)]), 'วันที่ตอบ', ...Array.from({ length: n }, (_, i) => `${i + 1}. ${names[i] || ''}`), 'ข้อเสนอแนะ', 'เวลาที่ใช้ (วินาที)', 'รุ่นเว็บไซต์', 'เหตุผลที่ไม่นำมาคำนวณ'],
    L.map(r => [r.id.slice(0, 8), r.ver, r.src === 'paper' ? 'กระดาษ' : 'เว็บไซต์', ...(X ? [r.expert, r.round] : [r.paper_no, pick(r, SURVEY.groups, r.grp), ...SURVEY.facts.map(([, o], i) => pick(r, o, r.facts[i]))]), r.answered_on, ...Array.from({ length: n }, (_, i) => r.scores[i] || ''), r.comment, r.secs || '', r.site_ver, r.skip_reason]));
}

// ---------- ปุ่มและช่องกรอก ----------
$('#t-survey').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pjv) { pjView = b.dataset.pjv; pjMore = 20; surveyView(); }
  else if (b.dataset.pjskip) pjSkip(b.dataset.pjskip);
  else if (b.dataset.pjkey) pjKey(b.dataset.pjkey);
  else if (b.dataset.pjprint) pjPrint(b.dataset.pjprint);
  else if (b.id === 'pjMoreBtn') { pjMore += 20; surveyView(); }
});
Object.entries({ pjToggle, pjCopy, pjLink: pjLinkOpen, pjEditBtn: pjEditOpen, pjCsvBtn: () => pjCsv(), pjPoster, pjKeyClose, pjReload: async () => { await pjLoad(); surveyView(); reloaded($('#pjReload'), pjErr); },
  pjEditClose: () => $('#pjEditDlg').close(), pjLinkClose: () => $('#pjLinkDlg').close(), pjLinkCopy: async () => { try { await navigator.clipboard.writeText(pjUrl()); toast('คัดลอกลิงก์แล้ว'); } catch { $('#pjLinkUrl').select(); } } })
  .forEach(([id, f]) => $('#' + id).addEventListener('click', f));
$('#pjGrp').onchange = e => { pjGrp = e.target.value; surveyView(); };
$('#pjSrc').onchange = e => { pjSrc = e.target.value; surveyView(); };
$('#pjEdit').addEventListener('submit', pjEditSave);
$('#pjForm').addEventListener('submit', pjKeySave);
$('#pjKeyDlg').addEventListener('cancel', e => { if (pjTyped()) { e.preventDefault(); pjKeyClose(); } });
$('#pjForm').addEventListener('input', e => {
  if (!e.target.matches('.pjn')) return;
  const v = asciiText(e.target.value).replace(/[^0-5]/g, '').slice(-1); e.target.value = v;
  if (v !== '') { const S = $$('#pjForm .pjn'); (S[S.indexOf(e.target) + 1] || PK('comment')).focus(); }
});
$('#pjForm').addEventListener('keydown', e => {
  if (!e.target.matches('.pjn')) return;
  const S = $$('#pjForm .pjn'), i = S.indexOf(e.target), go = k => { e.preventDefault(); S[k]?.focus(); S[k]?.select(); };
  if (e.key === 'Enter' || e.key === 'ArrowDown') go(i + 1);
  else if (e.key === 'ArrowUp' || (e.key === 'Backspace' && !e.target.value)) go(i - 1);
});
$('#pjForm').addEventListener('focusin', e => { if (e.target.matches('.pjn')) e.target.select(); });
