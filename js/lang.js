// =====================================================================
//  สลับภาษา ไทย / English / 中文 (หน้าลูกค้าเท่านั้น · หลังบ้านเป็นภาษาไทยอย่างเดียว)
//  หลักการ: โค้ดและข้อมูลยังเป็นภาษาไทย ตัวนี้แปลข้อความที่ขึ้นหน้าจอตอนวาดหน้า
//   - ข้อความตรงตัวและแบบแม่แบบ ({} = ตัวเลข/ชื่อที่เปลี่ยนไปตามข้อมูล) อยู่ที่ js/lang-data.js
//   - เปลี่ยนภาษา = จำภาษาไว้ในเครื่อง แล้วโหลดหน้าใหม่ (วันที่ ตัวเลข ใช้รูปแบบของภาษานั้นตั้งแต่ต้น)
//   - ข้อความที่เจ้าหน้าที่แก้เองจากหลังบ้านและยังไม่มีคำแปล จะแสดงเป็นภาษาไทยตามเดิม
//   - หน้าภาษาไทยไม่โหลด js/lang-data.js (ราว 350 KB) · เลือกอังกฤษหรือจีนแล้วจึงโหลด (I18N.ready) โหลดไม่ได้ = แสดงภาษาไทย
//   - เพิ่มคำแปล: แก้ js/lang-data.js แถวละ ['ไทย', 'English', '中文'] (ไม่ต้องแก้ที่อื่น)
// =====================================================================
(() => {
  const HERE = document.currentScript?.src || '';
  const OK = ['th', 'en', 'zh'], LOCALES = { th: 'th-TH', en: 'en-GB', zh: 'zh-CN' };
  let cur = 'th';
  try {
    const u = new URLSearchParams(location.search).get('lang');
    if (OK.includes(u)) localStorage.setItem('charterLang', u);
    const s = localStorage.getItem('charterLang');
    if (OK.includes(s)) cur = s;
  } catch {}
  const idx = OK.indexOf(cur);
  // ธงวาดเป็น SVG (อีโมจิธงไม่แสดงบน Windows)
  const NAMES = ['ไทย', 'English', '中文'], svg = b => `<svg class="flag" viewBox="0 0 30 20" width="27" height="18" aria-hidden="true">${b}</svg>`;
  const star = (x, y, r) => `<path fill="#FFDE00" d="M${Array.from({ length: 10 }, (_, k) => { const a = Math.PI * (k / 5 - .5), q = k % 2 ? r * .382 : r; return (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); }).join('L')}z"/>`;
  const FLAGS = {
    th: svg('<path fill="#A51931" d="M0 0h30v20H0z"/><path fill="#F4F5F8" d="M0 3.33h30v13.34H0z"/><path fill="#2D2A4A" d="M0 6.67h30v6.66H0z"/>'),
    en: svg('<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="M0 0l30 20M30 0L0 20"/><path stroke="#C8102E" stroke-width="1.6" d="M0 0l30 20M30 0L0 20"/><path stroke="#fff" stroke-width="6.6" d="M15 0v20M0 10h30"/><path stroke="#C8102E" stroke-width="4" d="M15 0v20M0 10h30"/>'),
    zh: svg('<path fill="#EE1C25" d="M0 0h30v20H0z"/>' + star(5, 5, 3) + star(10, 2, 1) + star(12, 4, 1) + star(12, 7, 1) + star(10, 9, 1)),
  };
  const THAI = /[ก-๙]/;
  const norm = s => s.replace(/[ \s]+/g, ' ').trim();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const EX = new Map(), PATS = [], STN = new Map();
  let ready = false;
  function compile() {
    if (!window.LANGROWS) return;   // ไฟล์คำแปลยังมาไม่ถึง: ยังไม่แปล ไม่จำว่าพร้อมแล้ว
    ready = true;
    for (const row of window.LANGROWS) {
      const th = norm(row[0]);
      if (!th.includes('{}')) { EX.set(th, row); continue; }
      const parts = th.split('{}');
      const lit = parts.reduce((a, b) => b.length > a.length ? b : a, '');
      PATS.push({ re: new RegExp('^' + parts.map(esc).join('(.+?)') + '$', 's'), lit, len: parts.join('').length, row });
    }
    PATS.sort((a, b) => b.len - a.len);
    try { for (const s of STATIONS) if (s.en && !EX.has(s.name)) STN.set(s.name, s.en); } catch {}
  }

  const ce = v => /^\d{4}$/.test(v) && +v > 2400 ? String(+v - 543) : v;
  function tr(s) {
    if (idx === 0) return s;
    if (!ready) compile();
    const e = EX.get(s); if (e) return e[idx] ?? s;
    for (const p of PATS) {
      if (!s.includes(p.lit)) continue;
      const m = p.re.exec(s); if (!m) continue;
      const t = p.row[idx]; if (t == null) continue;
      return t.replace(/\{(\d+)(?::(\w+))?\}/g, (_, i, f) => { const v = tr(norm(m[+i] ?? '')); return f === 'ce' ? ce(v) : f === 'lc' ? v.charAt(0).toLowerCase() + v.slice(1) : v; });
    }
    const st = STN.get(s); if (st) return st;
    if (s.includes(' · ')) { const r = s.split(' · ').map(tr).join(' · '); if (r !== s) return r; }
    else if (window.LANGMISS && THAI.test(s)) window.LANGMISS.add(s);   // เครื่องมือหาคำที่ยังไม่แปล (เปิดเฉพาะตอนทดสอบ)
    return s;
  }

  // ---------- วาดทับข้อความที่ขึ้นหน้าจอ ----------
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-label'];   // data-label = ชื่อคอลัมน์ที่ CSS แสดงบนมือถือ
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE|PRE)$/;
  function doText(n) {
    const raw = n.data; if (!THAI.test(raw)) return;
    const t = norm(raw), r = tr(t), p = n.parentElement;
    if (r === t) { if (p && !p.closest('[lang]:not(html)')) { p.lang = 'th'; p.dataset.autoTh = ''; } return; }   // ยังไม่มีคำแปล: ให้โปรแกรมอ่านหน้าจอใช้เสียงไทยกับข้อความนี้
    if (p && 'autoTh' in p.dataset) { p.removeAttribute('lang'); delete p.dataset.autoTh; }
    n.data = (raw.match(/^\s*/)[0] ? ' ' : '') + r + (raw.match(/\s*$/)[0] ? ' ' : '');
  }
  function doAttrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && THAI.test(v)) { const r = tr(norm(v)); if (r !== norm(v)) el.setAttribute(a, r); } }
  }
  const filter = { acceptNode: n => n.nodeType === 3 ? 1 : (SKIP.test(n.tagName) || n.getAttribute('translate') === 'no') ? 2 : 1 };   // 1 = ใช้ 2 = ข้ามทั้งกิ่ง
  function walk(root) {
    if (root.nodeType === 3) { const p = root.parentElement; if (!p || !(SKIP.test(p.tagName) || p.closest('[translate=no]'))) doText(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.tagName) || root.closest('[translate=no]')) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, 5, filter); let n;
    while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
    root.querySelectorAll('textarea[placeholder]').forEach(doAttrs);   // ช่องพิมพ์หลายบรรทัด: แปลเฉพาะข้อความตัวอย่าง ไม่แตะสิ่งที่ผู้ใช้พิมพ์
  }
  function title() { if (THAI.test(document.title)) document.title = tr(norm(document.title)); }

  const api = {
    lang: cur, loc: LOCALES[cur], t: s => THAI.test(s) ? tr(norm(String(s))) : s,
    stn: name => idx === 0 ? name : (ready || compile(), EX.get(name)?.[idx] ?? STN.get(name) ?? name),
    set(l) {
      if (!OK.includes(l) || l === cur) return;
      try { localStorage.setItem('charterLang', l); } catch {}
      const u = new URL(location.href); u.searchParams.delete('lang');
      if (u.href === location.href) location.reload(); else location.href = u.href;   // หน้าเดิม = รีเฟรช (หน้าตรวจคิวจึงรู้ว่าต้องคงค่าที่กรอกไว้)
    },
    // ตัวเลือกภาษา: ธง + ชื่อภาษาที่เขียนด้วยภาษาของตัวเองเสมอ (จึงไม่ถูกแปล)
    //   แถบเมนู = ปุ่มธงภาษาปัจจุบัน กดแล้วเลือกได้ 3 ภาษา · ลิ้นชักมือถือ (in-drawer) = เรียง 3 ปุ่มให้กดเลย
    switcher(cls = '') {
      const opts = OK.map((l, i) => `<button type="button" class="langopt" data-lang-set="${l}" lang="${l}" aria-pressed="${l === cur}">${FLAGS[l]}<span>${NAMES[i]}</span></button>`).join('');
      if (cls === 'in-drawer') return `<div class="langrow" translate="no" role="group" aria-label="Language">${opts}</div>`;
      return `<div class="langpick" translate="no"><button type="button" class="langbtn" aria-expanded="false" aria-label="Language: ${NAMES[idx]}">${FLAGS[cur]}<span>${NAMES[idx]}</span></button><div class="langlist" role="group" aria-label="Language" hidden>${opts}</div></div>`;
    },
  };
  window.I18N = api;
  document.documentElement.lang = cur === 'zh' ? 'zh-CN' : cur;
  // เปิด/ปิดรายการภาษา: กดปุ่ม กดที่อื่น หรือ Esc
  const pop = on => { const b = document.querySelector('.langbtn'); if (!b) return; b.setAttribute('aria-expanded', String(on)); b.nextElementSibling.hidden = !on; };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-lang-set]'), b = e.target.closest('.langbtn');
    if (o) { pop(false); return api.set(o.dataset.langSet); }
    pop(!!b && b.getAttribute('aria-expanded') !== 'true');
  }, true);   // ช่วง capture: เมนูอื่นหยุดเหตุการณ์คลิกไว้ก็ยังปิดรายการนี้
  document.addEventListener('focusin', e => { if (document.querySelector('.langbtn[aria-expanded=true]') && !e.target.closest('.langpick')) pop(false); });
  document.addEventListener('keydown', e => { const b = document.querySelector('.langbtn[aria-expanded=true]'); if (e.key === 'Escape' && b) { pop(false); b.focus(); } });
  if (idx === 0) return;

  // ข้อความที่ขึ้นทาง alert/prompt/confirm
  for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f].bind(window); window[f] = (m, ...a) => o(api.t(String(m ?? '')), ...a); }
  const mo = new MutationObserver(list => {
    for (const r of list) {
      if (r.type === 'childList') r.addedNodes.forEach(walk);
      else if (r.type === 'characterData') walk(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
    }
  });
  const watch = () => mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  const all = () => { if (window.LANGROWS && document.body) { walk(document.body); title(); } };
  document.addEventListener('DOMContentLoaded', all);
  window.addEventListener('load', all);
  api.ready = new Promise(ok => {
    const go = () => { watch(); all(); ok(); };
    if (window.LANGROWS) return go();
    const s = document.createElement('script'); s.src = HERE.replace(/lang\.js/, 'lang-data.js'); s.onload = go; s.onerror = () => { api.loc = 'th-TH'; document.documentElement.lang = 'th'; ok(); };   /* โหลดคำแปลไม่ได้: หน้าเป็นภาษาไทย จึงบอกว่าเป็นไทย */ document.head.append(s);
  });
})();
