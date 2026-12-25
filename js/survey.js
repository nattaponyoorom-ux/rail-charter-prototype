// หน้าแบบประเมินโครงงาน (survey.html) · ข้อคำถามอยู่ที่ SURVEY ใน data.js แก้ได้จากหลังบ้าน · ผลดูที่หลังบ้าน สถิติ → ประเมินโครงงาน
//   ?kiosk = เครื่องร่วมที่สถานี (ส่งแล้วเริ่มชุดใหม่ให้คนถัดไป) · ?preview = ให้ครูหรือผู้เชี่ยวชาญดูแบบก่อนเปิดรับ (ไม่บันทึก)
//   ไม่ถามชื่อหรือเบอร์โทร · ร่างอยู่ในแท็บนี้เท่านั้น (sessionStorage) · ส่งไม่ได้เพราะเน็ตหลุดเก็บในเครื่องแล้วส่งซ้ำด้วยรหัสเดิม จึงไม่นับซ้ำ
const SV_SITE = (document.currentScript?.src.match(/[?&]v=(\w+)/) || [])[1] || '';
const SV_OUT = 'charterSurveyOut.v1', SV_DONE = 'charterSurveyDone';
const svParam = new URLSearchParams(location.search), svKiosk = svParam.has('kiosk'), svPreview = svParam.has('preview');
const SV_KEY = svPreview ? 'charterSurveyPreview.v1' : 'charterSurvey.v1';   // คำตอบตอนดูตัวอย่างต้องไม่ปนกับคำตอบจริง
const svStore = (s, k, v) => { try { if (v === undefined) return JSON.parse(s.getItem(k)); v === null ? s.removeItem(k) : s.setItem(k, JSON.stringify(v)); } catch {} return null; };
const svId = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const svNew = () => ({ id: svId(), ver: SURVEY.ver, t0: 0, step: 0, grp: 0, facts: [], scores: [], comment: '' });
const svCount = () => SURVEY.parts.reduce((n, [, i]) => n + i.length, 0);
const svFrom = k => SURVEY.parts.slice(0, k).reduce((n, [, i]) => n + i.length, 0);   // ข้อแรกของด้านที่ k (นับจาก 0)
const SV_SCALE = [5, 4, 3, 2, 1], SV_WRAP = { 5: 'มาก<wbr>ที่สุด', 4: 'มาก', 3: 'ปาน<wbr>กลาง', 2: 'น้อย', 1: 'น้อย<wbr>ที่สุด' };
let sv = null, svState = 'form', svErr = '', svT;
const note = (cls, icon, html) => `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>`;

const svSave = () => svKiosk || svStore(sessionStorage, SV_KEY, sv);
// คำถาม 1 ข้อ: ปุ่มตัวเลือกเป็น radio จริง ใช้ลูกศรเลือกได้ และโปรแกรมอ่านหน้าจออ่านคำถามกับตัวเลือกครบ
const svAsk = (name, no, text, opts, cur, cls = '') => `<fieldset class="lk" id="lk-${name}"><legend>${no ? `<b>${no}.</b> ` : ''}${esc(text)}</legend>
  <div class="${cls || 'lk-list'}">${opts.map(([v, html]) => `<label><input type="radio" name="${name}" value="${v}"${cur === v ? ' checked' : ''}><span>${html}</span></label>`).join('')}</div></fieldset>`;

function svIntro() {
  const done = svStore(localStorage, SV_DONE) === SURVEY.ver && !svKiosk, n = SURVEY.facts.length + svCount();
  return `<h2 id="svH" tabindex="-1">ก่อนเริ่มตอบ</h2><p>${esc(SURVEY.intro)}</p>
    <ul class="svnote"><li>มี ${n} ข้อ แบ่งเป็น ${SURVEY.parts.length + 1} ส่วน และช่องข้อเสนอแนะ</li><li>หากยังไม่ได้ทดลองใช้เว็บไซต์ กรุณาทดลอง <a href="quote.html">ตรวจคิวและราคา</a> ก่อนตอบ</li><li>โปรดอย่าระบุชื่อ หมายเลขโทรศัพท์ หรือข้อมูลส่วนบุคคลในช่องข้อเสนอแนะ</li></ul>
    ${done ? note('info', 'help', 'เครื่องนี้เคยส่งคำตอบแล้ว หากเป็นผู้ตอบคนเดิม ไม่ต้องตอบซ้ำ') : ''}
    ${SURVEY.groups.length ? svAsk('grp', 0, 'ท่านเป็นผู้ใช้บริการกลุ่มใด', SURVEY.groups.map((g, i) => [i + 1, esc(g)]), sv.grp) : ''}
    <label class="check"><input type="checkbox" id="svOk"${sv.t0 ? ' checked' : ''}> <span>${SURVEY.minAge ? `ข้าพเจ้าอายุ ${SURVEY.minAge} ปีขึ้นไป ` : ''}รับทราบข้อมูลข้างต้น และยินดีตอบแบบประเมิน</span></label>`;
}
function svStep() {
  const k = sv.step, P = SURVEY.parts, last = P.length + 2;
  if (k === 0) return svIntro();
  if (k === 1) return `<h2 id="svH" tabindex="-1">ข้อมูลพื้นฐาน</h2>${SURVEY.facts.map(([q, o], i) => svAsk('f' + i, i + 1, q, o.map((t, j) => [j + 1, esc(t)]), sv.facts[i])).join('')}`;
  if (k === last) return `<h2 id="svH" tabindex="-1">ข้อเสนอแนะ</h2><label>สิ่งที่ชอบ หรือสิ่งที่ควรปรับปรุง <span class="hint">(ไม่บังคับ · ไม่เกิน 1,000 ตัวอักษร)</span><textarea id="svText" rows="6" maxlength="1000">${esc(sv.comment)}</textarea></label>`;
  const at = svFrom(k - 2);
  return `<h2 id="svH" tabindex="-1">${esc(P[k - 2][0])}</h2><p class="small muted">เลือกระดับความพึงพอใจ 5 = มากที่สุด ถึง 1 = น้อยที่สุด</p>
    ${P[k - 2][1].map((t, i) => svAsk('s' + (at + i), at + i + 1, t, SV_SCALE.map(v => [v, `<b>${v}</b> <small>${SV_WRAP[v]}</small>`]), sv.scores[at + i], 'lk-row')).join('')}`;
}
const svWait = () => (svStore(localStorage, SV_OUT) || []);
const svPending = () => { const w = svWait(), bad = w.find(x => x.err); return w.length ? note(bad ? 'bad' : '', bad ? 'alert' : 'clock', `ยังไม่ได้ส่ง ${w.length} ชุด เก็บไว้ในเครื่องนี้${bad ? ` · ${esc(bad.err)} กรุณาแจ้งผู้จัดทำโครงงาน` : ' ระบบจะส่งอีกครั้งโดยอัตโนมัติเมื่อเปิดหน้านี้ไว้ กรุณาอย่าล้างข้อมูลเบราว์เซอร์'}`) : ''; };

function svView(focus) {
  const box = $('#sv'), off = !SURVEY.open && !svPreview, last = SURVEY.parts.length + 2, held = svState === 'done' && svWait().some(x => x.id === sv.id), pend = `<div id="svPend">${svPending()}</div>`;
  if (svState === 'done') box.innerHTML = `<div class="card svcard" role="status">${held ? '' : `<div class="okwrap">${okBurst(!calm())}</div>`}<h2 id="svH" tabindex="-1">${svPreview ? 'จบแบบประเมิน (ตัวอย่าง ไม่ได้บันทึก)' : held ? 'ยังส่งคำตอบไม่สำเร็จ' : 'ได้รับคำตอบแล้ว ขอขอบคุณที่ร่วมประเมิน'}</h2>${held ? '<p>คำตอบเก็บไว้ในเครื่องนี้แล้ว กรุณาเปิดหน้านี้ไว้จนกว่าจะส่งสำเร็จ หรือกดส่งอีกครั้ง</p>' : ''}${pend}
    <div class="actions">${held ? '<button type="button" class="btn grad" data-sv="flush">ส่งอีกครั้ง</button>' : ''}${svKiosk ? `<button type="button" class="btn grad" data-sv="new">เริ่มชุดใหม่สำหรับผู้ตอบถัดไป</button>` : `<a class="btn grad" href="index.html">กลับหน้าแรก</a><button type="button" class="btn line" data-sv="new">ให้ผู้อื่นใช้เครื่องนี้ตอบต่อ</button>`}</div></div>`;
  else if (off) box.innerHTML = `<div class="card svcard"><h2 id="svH" tabindex="-1">ยังไม่เปิดรับแบบประเมิน</h2><p>${lastSync?.source === 'sberr' ? 'ติดต่อฐานข้อมูลไม่ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วโหลดหน้านี้ใหม่' : 'ผู้จัดทำโครงงานจะเปิดรับเมื่อแบบประเมินผ่านการตรวจแล้ว'}</p>${pend}<div class="actions"><a class="btn line" href="index.html">กลับหน้าแรก</a></div></div>`;
  else box.innerHTML = `${svPreview ? note('info', 'eye', 'ตัวอย่างแบบประเมินสำหรับตรวจข้อคำถาม คำตอบไม่ถูกบันทึก') : ''}${pend}
    <form class="card svcard" id="svForm" novalidate>
      <p class="small muted" id="svAt">ส่วนที่ ${sv.step + 1} จาก ${last + 1}</p><div class="bar" aria-hidden="true"><span style="width:${(sv.step + 1) / (last + 1) * 100}%"></span></div>
      ${svStep()}
      <div id="svMsg" role="alert">${svErr}</div>
      <div class="actions"><button class="btn grad" id="svNext">${sv.step === 0 ? 'เริ่มตอบ' : sv.step === last ? (svPreview ? 'จบตัวอย่าง' : `${ic('send')} ส่งแบบประเมิน`) : `ถัดไป ${ic('arrow')}`}</button>
        ${sv.step ? '<button type="button" class="btn line" data-sv="back">ย้อนกลับ</button>' : ''}${svKiosk && sv.step ? '<button type="button" class="btn line" data-sv="new">เริ่มใหม่</button>' : ''}</div></form>`;
  if (focus) { const h = $('#svH'); h?.focus({ preventScroll: true }); $('#sv').scrollIntoView({ block: 'start', behavior: 'instant' }); }
}
// ข้อที่ยังไม่ตอบในส่วนนี้ → [id ของข้อ, ข้อความ]
function svMissing() {
  const k = sv.step, P = SURVEY.parts, m = [];
  if (k === 0) { if (SURVEY.groups.length && !sv.grp) m.push(['lk-grp', 'กลุ่มผู้ใช้บริการ']); if (!$('#svOk').checked) m.push(['svOk', 'การรับทราบและยินดีตอบ']); }
  else if (k === 1) SURVEY.facts.forEach(([q], i) => { if (!sv.facts[i]) m.push(['lk-f' + i, `ข้อ ${i + 1} ${q}`]); });
  else if (k <= P.length + 1) { const at = svFrom(k - 2); P[k - 2][1].forEach((_, i) => { if (!sv.scores[at + i]) m.push(['lk-s' + (at + i), `ข้อ ${at + i + 1}`]); }); }
  return m;
}
const svGo = id => { const e = $('#' + id), t = e.matches('input') ? e : $('input', e); t.focus({ preventScroll: true }); e.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); };

async function svSubmit() {
  if (svPreview) { svState = 'done'; svView(true); return; }
  const p = { id: sv.id, kind: 'user', src: 'web', ver: sv.ver, grp: sv.grp, facts: SURVEY.facts.map((_, i) => sv.facts[i]), scores: Array.from({ length: svCount() }, (_, i) => sv.scores[i]), comment: sv.comment.trim(), secs: Math.round((Date.now() - sv.t0) / 1000), site: SV_SITE };
  const b = $('#svNext'), was = b.innerHTML; b.disabled = true; b.textContent = 'กำลังส่ง…';
  try { await withTimeout(sbSurveySend(p), 15000); }
  catch (e) {
    if (!svNet(e)) { b.disabled = false; b.innerHTML = was; $('#svMsg').innerHTML = note('bad', 'alert', 'ส่งไม่สำเร็จ: ' + esc(e.message)); return; }
    svStore(localStorage, SV_OUT, [...svWait().filter(x => x.id !== p.id), p]);
  }
  svStore(localStorage, SV_DONE, SURVEY.ver); svStore(sessionStorage, SV_KEY, null); svState = 'done'; svView(true);
  if (svKiosk) { clearTimeout(svT); svT = setTimeout(svStart, 20000); }   // เครื่องร่วม: ไม่มีใครกดใน 20 วินาที เริ่มชุดใหม่ให้เอง
}
// เน็ตหลุดหรือฐานข้อมูลไม่ว่าง = เก็บไว้ส่งซ้ำ · ฐานข้อมูลไม่รับคำตอบ = บอกผู้ตอบทันที
const svNet = e => navigator.onLine === false || /ติดต่อฐานข้อมูลไม่ได้|ไม่ตอบสนอง|โหลดไลบรารี|เป็นจำนวนมาก/.test(e.message);
const svNever = e => /คำตอบไม่ครบ|ข้อคำถามเพิ่งถูกแก้ไข/.test(e.message);   // ส่งใหม่กี่ครั้งก็ไม่รับ · นอกนั้น (ปิดรับชั่วคราว ฐานข้อมูลขัดข้อง) เก็บไว้ลองใหม่
let svBusy = false;
async function svFlush() {
  if (svBusy || !svWait().some(x => !x.err)) return; svBusy = true;
  for (const x of svWait().filter(x => !x.err)) {
    try { const { err, ...p } = x; await withTimeout(sbSurveySend(p), 15000); svStore(localStorage, SV_OUT, svWait().filter(y => y.id !== x.id)); }
    catch (e) { if (!svNever(e)) break; svStore(localStorage, SV_OUT, svWait().map(y => y.id === x.id ? { ...y, err: e.message } : y)); }
  }
  if (!svWait().length) svStore(localStorage, SV_OUT, null);
  svBusy = false;
  if (svState === 'done') svView($('#sv').contains(document.activeElement)); else { const e = $('#svPend'); if (e) e.innerHTML = svPending(); }   // ระหว่างตอบวาดเฉพาะแถบแจ้ง เครื่องหมายและโฟกัสไม่หาย
}
// เครื่องร่วม: เดินออกไปกลางคัน 90 วินาที เตือน อีก 30 วินาทีเริ่มชุดใหม่ กันคนถัดไปตอบต่อจากคนเดิม
let svI;
function svIdle() {
  if (!svKiosk) return; clearTimeout(svI); $('#svIdle')?.remove();
  svI = setTimeout(() => {
    if (svState !== 'form' || !$('#svForm') || !(sv.step || sv.grp || $('#svOk')?.checked)) return svIdle();
    document.body.insertAdjacentHTML('beforeend', `<div id="svIdle" role="alert">${note('bad', 'clock', '<b>ยังตอบอยู่หรือไม่</b> แตะหน้าจอหรือกดปุ่มใดก็ได้เพื่อตอบต่อ ระบบจะเริ่มชุดใหม่ใน 30 วินาที')}</div>`);
    svI = setTimeout(() => { svStart(); svIdle(); }, svWaitMs / 3);
  }, svWaitMs);
}
let svWaitMs = 90000;
['pointerdown', 'keydown', 'input', 'scroll'].forEach(k => addEventListener(k, svIdle, { passive: true }));
function svStart() { clearTimeout(svT); sv = svNew(); svState = 'form'; svErr = ''; svStore(sessionStorage, SV_KEY, null); svView(true); }

$('#sv').addEventListener('change', e => {
  const t = e.target; if (t.type !== 'radio') return;
  const v = +t.value, i = +t.name.slice(1); t.closest('.lk').classList.remove('miss');
  if (t.name === 'grp') sv.grp = v; else if (t.name[0] === 'f') sv.facts[i] = v; else sv.scores[i] = v;
  svSave();
});
$('#sv').addEventListener('input', e => { if (e.target.id === 'svText') { sv.comment = e.target.value; svSave(); } });
$('#sv').addEventListener('click', e => {
  const b = e.target.closest('[data-sv]'), m = e.target.closest('[data-svgo]');
  if (m) return svGo(m.dataset.svgo);
  if (!b) return;
  if (b.dataset.sv === 'new') return svStart();
  if (b.dataset.sv === 'flush') { b.disabled = true; return svFlush(); }
  sv.step--; svErr = ''; svSave(); svView(true);
});
$('#sv').addEventListener('submit', e => {
  e.preventDefault();
  const miss = svMissing(); $$('.lk.miss').forEach(x => x.classList.remove('miss'));
  if (miss.length) {
    miss.forEach(([id]) => $('#' + id).closest('.lk')?.classList.add('miss'));
    $('#svMsg').innerHTML = note('bad', 'alert', `<b>ยังไม่ได้ตอบ ${miss.length} ข้อ</b><ul class="errsum">${miss.map(([id, t]) => `<li><button type="button" class="linkish" data-svgo="${id}">${esc(t)}</button></li>`).join('')}</ul>`);
    return svGo(miss[0][0]);
  }
  if (sv.step === SURVEY.parts.length + 2) return svSubmit();
  if (!sv.step && !sv.t0) sv.t0 = Date.now();
  sv.step++; svErr = ''; svSave(); svView(true);
});
['online', 'focus'].forEach(k => addEventListener(k, svFlush));
setInterval(svFlush, 30000);

boot('survey.html', () => {
  const d = svKiosk ? null : svStore(sessionStorage, SV_KEY);
  if (!sv || sv.ver !== SURVEY.ver) { sv = d && d.ver === SURVEY.ver && d.id ? { ...svNew(), ...d } : svNew(); svState = 'form'; }   // ข้อคำถามเปลี่ยนรุ่น = เริ่มใหม่
  else if (svState === 'done' || sv.step && $('#svForm')) return;   // ค่าเว็บมาใหม่ระหว่างที่กำลังตอบ: ไม่วาดทับ
  svView(); svFlush(); svIdle();
});
