// =====================================================================
//  สลับภาษา ไทย / English / 中文 (หน้าลูกค้าเท่านั้น · หลังบ้านเป็นภาษาไทยอย่างเดียว)
//  หลักการ: โค้ดและข้อมูลยังเป็นภาษาไทย ตัวนี้แปลข้อความที่ขึ้นหน้าจอตอนวาดหน้า
//   - ข้อความตรงตัวและแบบแม่แบบ ({} = ตัวเลข/ชื่อที่เปลี่ยนไปตามข้อมูล) อยู่ที่ js/lang-data.js
//   - เปลี่ยนภาษา = จำภาษาไว้ในเครื่อง แล้วโหลดหน้าใหม่ (วันที่ ตัวเลข ใช้รูปแบบของภาษานั้นตั้งแต่ต้น)
//   - ข้อความที่เจ้าหน้าที่แก้เองจากหลังบ้านและยังไม่มีคำแปล จะแสดงเป็นภาษาไทยตามเดิม
//   - เพิ่มคำแปล: แก้ js/lang-data.js แถวละ ['ไทย', 'English', '中文'] (ไม่ต้องแก้ที่อื่น)
// =====================================================================
(() => {
  const OK = ['th', 'en', 'zh'], LOCALES = { th: 'th-TH', en: 'en-GB', zh: 'zh-CN' };
  let cur = 'th';
  try {
    const u = new URLSearchParams(location.search).get('lang');
    if (OK.includes(u)) localStorage.setItem('charterLang', u);
    const s = localStorage.getItem('charterLang');
    if (OK.includes(s)) cur = s;
  } catch {}
  const idx = OK.indexOf(cur);
  const THAI = /[ก-๙]/;
  const norm = s => s.replace(/[ \s]+/g, ' ').trim();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const EX = new Map(), PATS = [], STN = new Map();
  let ready = false;
  function compile() {
    ready = true;
    for (const row of (window.LANGROWS || [])) {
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
    return s;
  }

  // ---------- วาดทับข้อความที่ขึ้นหน้าจอ ----------
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/;
  function doText(n) {
    const raw = n.data; if (!THAI.test(raw)) return;
    const t = norm(raw), r = tr(t); if (r === t) return;
    n.data = (raw.match(/^\s*/)[0] ? ' ' : '') + r + (raw.match(/\s*$/)[0] ? ' ' : '');
  }
  function doAttrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && THAI.test(v)) { const r = tr(norm(v)); if (r !== norm(v)) el.setAttribute(a, r); } }
  }
  const filter = { acceptNode: n => n.nodeType === 3 ? 1 : (SKIP.test(n.tagName) || n.getAttribute('translate') === 'no') ? 2 : 1 };   // 1 = ใช้ 2 = ข้ามทั้งกิ่ง
  function walk(root) {
    if (root.nodeType === 3) { if (!(root.parentElement && root.parentElement.closest('[translate=no]'))) doText(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.tagName) || root.closest('[translate=no]')) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, 5, filter); let n;
    while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  function title() { if (THAI.test(document.title)) document.title = tr(norm(document.title)); }

  const api = {
    lang: cur, loc: LOCALES[cur], t: s => THAI.test(s) ? tr(norm(String(s))) : s,
    stn: name => idx === 0 ? name : (ready || compile(), EX.get(name)?.[idx] ?? STN.get(name) ?? name),
    set(l) {
      if (!OK.includes(l) || l === cur) return;
      try { localStorage.setItem('charterLang', l); } catch {}
      const u = new URL(location.href); u.searchParams.delete('lang'); location.href = u.toString();
    },
    // ตัวเลือกภาษา วางในแถบเมนู (ชื่อภาษาเขียนด้วยภาษาของตัวเองเสมอ จึงไม่ถูกแปล)
    switcher(cls = '') {
      return `<select class="langsel ${cls}" translate="no" aria-label="Language" data-lang-switch>${OK.map((l, i) =>
        `<option value="${l}"${l === cur ? ' selected' : ''}>${['ไทย', 'English', '中文'][i]}</option>`).join('')}</select>`;
    },
  };
  window.I18N = api;
  document.documentElement.lang = cur === 'zh' ? 'zh-CN' : cur;
  document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-lang-switch]'); if (s) api.set(s.value); });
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
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  const all = () => { walk(document.body); title(); };
  document.addEventListener('DOMContentLoaded', all);
  window.addEventListener('load', all);
})();
