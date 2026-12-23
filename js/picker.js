// =====================================================================
//  ช่องเลือกสถานี — พิมพ์ค้นหา (ตรงตัวและตัวอักษรใกล้เคียง) หรือเลื่อนดูทั้งรายการแล้วกดเลือก
//  แต่ละแถวแสดงเป็น  เลขรหัส · ชื่อสถานี · ระยะทาง  (ตามสมุดเลขรหัสแทนชื่อสถานี)
//  ค่าที่ส่งฟอร์ม = ชื่อสถานี (ช่อง hidden ที่ตั้งชื่อ name ให้) · เปลี่ยนค่าแล้วส่งเหตุการณ์ change ที่ช่อง hidden
//  ใช้ใน quote.html (ต้นทาง/ปลายทาง) และ staff.html (ที่เที่ยว)
// =====================================================================

// ---------- ค้นหา ----------
// ตัวอักษรที่ออกเสียงเหมือนหรือใกล้กัน นับเป็น "ใกล้เคียง" (ซ ศ ษ ส · ณ น · ฐ ถ ธ ฑ ฒ ท · ผ ภ พ · ฎ ด · ฏ ต · ฉ ฌ ช · ข ฃ ฆ ค · ฝ ฟ · ฬ ล · ญ ย)
const SOUND = { 'ซ': 'ส', 'ศ': 'ส', 'ษ': 'ส', 'ณ': 'น', 'ฐ': 'ท', 'ถ': 'ท', 'ธ': 'ท', 'ฑ': 'ท', 'ฒ': 'ท', 'ผ': 'พ', 'ภ': 'พ', 'ฎ': 'ด', 'ฏ': 'ต',
  'ฉ': 'ช', 'ฌ': 'ช', 'ข': 'ค', 'ฃ': 'ค', 'ฆ': 'ค', 'ฝ': 'ฟ', 'ฬ': 'ล', 'ญ': 'ย' };
// ตัดช่องว่าง จุด วงเล็บ วรรณยุกต์ ออก และใช้ตัวพิมพ์เล็ก เพื่อเทียบ
const fold = t => String(t ?? '').normalize('NFC').toLowerCase().replace(/[\s.,\-–—_·()\/'"]+/g, '').replace(/[่-์]/g, '');
const soundFold = t => fold(t).replace(/[ซศษณฐถธฑฒผภฎฏฉฌขฃฆฝฬญ]/g, c => SOUND[c]);
const skeleton = t => soundFold(t).replace(/[ะ-ฺเ-ๅ็ํ๎]/g, '');   // ตัดสระ เหลือพยัญชนะ
const keyCache = new WeakMap();   // ค่าเตรียมไว้เทียบของแต่ละสถานี (สถานีถูกสร้างใหม่เมื่อค่าเว็บเปลี่ยน แคชจึงทิ้งเอง)
const nameKey = n => ({ name: fold(n), snd: soundFold(n), skel: skeleton(n) });
function keyOf(s) {
  let k = keyCache.get(s);
  if (!k) keyCache.set(s, k = { code: String(s.code ?? ''), km: String(s.km ?? ''), ...nameKey(s.name), en: fold(s.en), ab: fold(s.ab), aka: (s.aka || []).map(nameKey) });
  return k;
}
// ระยะแก้ไขน้อยที่สุดระหว่าง q กับส่วนใดส่วนหนึ่งของ t (แทรก/ลบ/แทนที่ตัวอักษร)
function approx(q, t) {
  let prev = Array.from({ length: q.length + 1 }, (_, i) => i), best = q.length;
  for (let j = 0; j < t.length; j++) {
    const cur = [0];
    for (let i = 1; i <= q.length; i++) cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (q[i - 1] === t[j] ? 0 : 1));
    best = Math.min(best, cur[q.length]); prev = cur;
  }
  return best;
}
// คะแนนของชื่อหนึ่งชื่อ (ชื่อสถานีหรือชื่อเดิม) → [คะแนน, ใกล้เคียง?]  ตรงตัว 800–1000 · ใกล้เคียง < 600
function scoreName(k, q) {
  if (k.name === q.f) return [1000, false];
  if (k.name.startsWith(q.f)) return [900 - Math.min(80, k.name.length - q.f.length), false];
  const i = k.name.indexOf(q.f);
  if (i > 0) return [800 - Math.min(90, i), false];
  if (q.snd.length >= 2 && k.snd.includes(q.snd)) return [600 - Math.min(90, k.snd.indexOf(q.snd)), true];   // ออกเสียงพยัญชนะเหมือนกัน (ศ/ส ญ/ย ฐ/ถ…)
  const gap = Math.min(20, Math.abs(k.name.length - q.f.length));   // ชื่อยาวต่างจากที่พิมพ์มาก = ใกล้เคียงน้อยลง
  let best = 0;
  if (q.snd.length >= 4) { const d = approx(q.snd, k.snd); if (d <= (q.snd.length >= 8 ? 2 : 1)) best = 450 - Math.round(100 * d / q.snd.length) - gap; }   // พิมพ์ผิดตัวเดียว (สั้น) หรือสองตัว (ยาว)
  if (q.skel.length >= 3) { if (k.skel === q.skel) best = Math.max(best, 470 - gap); else if (k.skel.includes(q.skel)) best = Math.max(best, 400 - gap); }   // พยัญชนะตรงกัน สระต่าง/ตกหล่น
  return best ? [best, true] : [0, false];
}
// → [คะแนน, ใกล้เคียง?]  คะแนน 0 = ไม่ตรง · ตรงตัว (คะแนนสูง) แสดงก่อน แล้วตามด้วยที่ใกล้เคียง
function scoreOf(s, q) {
  const k = keyOf(s);
  if (q.digits) {   // พิมพ์ตัวเลขล้วน = ค้นเลขรหัส (หรือระยะทาง)
    if (k.code === q.raw) return [1000, false];
    if (k.code.startsWith(q.raw)) return [900 - k.code.length, false];
    if (q.raw.length >= 2 && k.code.includes(q.raw)) return [700, false];
    if (k.km === q.raw) return [650, false];
    return [0, false];
  }
  if (/^[a-z0-9]+$/.test(q.f)) {   // พิมพ์อังกฤษ: ชื่อหรืออักษรย่ออังกฤษ
    if (k.ab && k.ab === q.f) return [950, false];
    if (q.f.length >= 2) { if (k.en.startsWith(q.f) || k.ab.startsWith(q.f)) return [780, false]; if (k.en.includes(q.f)) return [700, false]; }
  }
  let best = scoreName(k, q);
  for (const a of k.aka) { const r = scoreName(a, q); if (r[0] - 15 > best[0]) best = [r[0] - 15, r[1]]; }   // ชื่อเดิม (เช่น หัวลำโพง) ค้นเจอเหมือนกัน
  return best;
}
const MAX_EXACT = 100, MAX_NEAR = 30;
// ค้นในรายการ list → { exact, near, total } (exact/near เรียงตามคะแนน แล้วตามลำดับเดิม)
function searchStations(list, text) {
  const raw = String(text ?? '').trim().replace(/\s+/g, ' '), f = fold(raw);
  if (!f) return { exact: list, near: [], total: list.length, all: true };
  const q = { raw: raw.replace(/\s/g, ''), f, snd: soundFold(raw), skel: skeleton(raw), digits: /^\d+$/.test(raw.replace(/\s/g, '')) };
  const hits = [];
  list.forEach((s, n) => { const [sc, near] = scoreOf(s, q); if (sc > 0) hits.push({ s, sc, near, n }); });
  hits.sort((a, b) => b.sc - a.sc || a.n - b.n);
  const exact = hits.filter(h => !h.near).map(h => h.s), near = hits.filter(h => h.near).map(h => h.s);
  return { exact: exact.slice(0, MAX_EXACT), near: near.slice(0, MAX_NEAR), total: exact.length + near.length, all: false };
}

// ---------- ช่องเลือก ----------
const stationLabel = s => `${s.code ?? '–'} · ${window.I18N ? I18N.stn(s.name) : s.name}${s.km == null ? '' : ' · ' + (window.I18N ? I18N.t(kmText(s.km)) : kmText(s.km))}`;
let pickerSeq = 0;
const NEED = 'ยังไม่ได้เลือกสถานี · แตะช่องนี้แล้วเลือกจากรายการ';
// host = กล่องที่จะใส่ช่อง · opts: { name, id, placeholder, list: () => [สถานี], hiddenMark: ติดป้าย (ซ่อน) ให้สถานีที่ซ่อนอยู่, data: { k: 'stn' } }
function stationPicker(host, opts = {}) {
  const uid = 'pk' + (++pickerSeq), listOf = opts.list || shownStations;
  host.classList.add('stnpick');
  host.innerHTML = `<input type="hidden" ${opts.name ? `name="${esc(opts.name)}"` : ''} ${opts.data ? Object.entries(opts.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ') : ''}>
    <input class="pk-in" id="${opts.id || uid + '-in'}" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-haspopup="listbox"
      aria-controls="${uid}-list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"
      placeholder="${esc(opts.placeholder || 'พิมพ์รหัสหรือชื่อสถานี หรือเลื่อนเลือกจากรายการ')}">
    <button type="button" class="pk-x" tabindex="-1" aria-label="ล้างสถานีที่เลือก" title="ล้าง" hidden>${ic('x', 18)}</button>
    <ul class="pk-list" id="${uid}-list" role="listbox" aria-label="รายชื่อสถานี" hidden></ul>
    <span class="pk-need" role="status" hidden></span>
    <span class="sr" role="status" aria-live="polite"></span>`;
  const [hid, inp] = host.querySelectorAll('input'), list = host.querySelector('.pk-list'), clearBtn = host.querySelector('.pk-x'), live = host.querySelector('.sr'), needMsg = host.querySelector('.pk-need');
  const touch = () => matchMedia('(pointer: coarse)').matches;  // มือถือ/แท็บเล็ต: ปิดแป้นพิมพ์ = ช่องเสียโฟกัส แต่ผู้ใช้ยังเลือกจากรายการอยู่
  let shown = [], act = -1, open = false, cur = null;   // shown = สถานีที่แสดงอยู่ตามลำดับ · act = แถวที่ไฮไลต์ · cur = สถานีที่เลือกอยู่

  // หาสถานีจากชื่อ (รวมชื่อเดิม) หรือเลขรหัส เช่น ?stn=4186
  const find = v => { const s = v ? stationOf(v) || (/^\d{1,5}$/.test(String(v)) ? STATIONS.find(x => x.code === +v) : null) : null; return s && (!s.hidden || opts.hiddenMark) ? s : null; };
  const optEls = () => [...list.querySelectorAll('[role=option]')];
  function sync() {   // แสดงค่าที่เลือกอยู่ในช่อง
    inp.value = cur ? stationLabel(cur) : '';
    clearBtn.hidden = !cur; needMsg.hidden = true;
  }
  function choose(s, silent) {
    const was = hid.value;
    cur = s || null; hid.value = cur ? cur.name : '';
    sync(); close();
    if (!silent && was !== hid.value) hid.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function draw() {
    const items = listOf(), typed = inp.value !== (cur ? stationLabel(cur) : '') ? inp.value : '';
    const r = searchStations(items, typed);
    shown = []; act = -1;
    const row = s => { const n = shown.push(s) - 1; return `<li role="option" id="${uid}-o${n}" data-n="${n}" class="pk-o${s === cur ? ' cur' : ''}${s.hidden ? ' off' : ''}" aria-selected="${s === cur}">
      <span class="pk-c">${s.code ?? '–'}</span><span class="pk-n">${esc(s.name)}${s.hidden && opts.hiddenMark ? ' <small>(ซ่อน)</small>' : ''}</span><span class="pk-k">${s.km == null ? '' : kmText(s.km)}</span></li>`; };
    let html = '';
    if (r.all) {   // ยังไม่พิมพ์: ทั้งรายการ แยกตามสาย (เรียงตามสมุดรหัส) เลื่อนดูได้
      LINES.forEach((line, i) => {
        const st = r.exact.filter(s => s.line === i);
        if (st.length) html += `<li role="presentation" class="pk-g">${esc(line)} <small>${st.length} สถานี</small></li>` + st.map(row).join('');
      });
      live.textContent = `ทั้งหมด ${r.total} สถานี`;
    } else {
      html = r.exact.map(row).join('');
      if (r.near.length) html += `<li role="presentation" class="pk-g">${r.exact.length ? 'ใกล้เคียง' : 'ไม่พบตรงตัว · สถานีที่ตัวอักษรใกล้เคียง'}</li>` + r.near.map(row).join('');
      if (!r.total) html = '<li role="presentation" class="pk-empty">ไม่พบสถานีที่ตรงหรือใกล้เคียง กรุณาพิมพ์ส่วนของชื่อ หรือเลขรหัส</li>';
      else if (r.total > shown.length) html += `<li role="presentation" class="pk-empty">แสดง ${shown.length} จาก ${r.total} สถานี — พิมพ์เพิ่มเพื่อแคบลง</li>`;
      live.textContent = r.total ? `พบ ${r.total} สถานี` : 'ไม่พบสถานี';
    }
    list.innerHTML = html;
  }
  // ให้รายการอยู่ในจอ: มือถือ = ดันช่องขึ้นบนสุด (เผื่อแป้นพิมพ์) · คอม = เลื่อนหน้าเท่าที่จำเป็น และชิดขวาถ้าล้นขอบจอ
  function reveal() {
    if (innerWidth < 700) return host.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    list.style.left = list.style.right = '';
    if (list.getBoundingClientRect().right > innerWidth - 8) { list.style.left = 'auto'; list.style.right = '0'; }
    const r = list.getBoundingClientRect(), over = r.bottom - ((window.visualViewport?.height || innerHeight) - 12), room = host.getBoundingClientRect().top - 96;
    if (over > 0 && room > 0) scrollBy({ top: Math.min(over, room), behavior: calm() ? 'auto' : 'smooth' });
  }
  function show() {
    const first = !open;
    needMsg.hidden = true;
    if (first) { open = true; list.hidden = false; inp.setAttribute('aria-expanded', 'true'); }
    draw();
    if (first) reveal();
    const c = cur ? optEls().findIndex(o => shown[+o.dataset.n] === cur) : -1;   // เปิดรายการแล้วเลื่อนไปที่สถานีที่เลือกอยู่
    if (c >= 0 && inp.value === stationLabel(cur)) move(c, true);
  }
  function close() {
    open = false; list.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); act = -1;
  }
  function move(i, center) {
    const els = optEls(); if (!els.length) return;
    act = (i + els.length) % els.length;
    els.forEach((o, n) => o.classList.toggle('act', n === act));
    const o = els[act]; inp.setAttribute('aria-activedescendant', o.id);
    // เลื่อนเฉพาะกล่องรายการ ไม่เลื่อนทั้งหน้า
    const top = o.offsetTop, bot = top + o.offsetHeight;
    if (center) list.scrollTop = top - list.clientHeight / 2;
    else if (top < list.scrollTop + 30) list.scrollTop = Math.max(0, top - 36);
    else if (bot > list.scrollTop + list.clientHeight) list.scrollTop = bot - list.clientHeight + 6;
  }
  // ออกจากช่อง: พิมพ์ตรงกับสถานีเดียว (รหัส/ชื่อ หรือส่วนของชื่อที่มีสถานีเดียวตรง) = เลือกให้ · ว่าง = ล้าง
  //   ตรงหลายสถานี: เคยเลือกไว้ = กลับไปค่าเดิม · ยังไม่เคยเลือก = เก็บข้อความที่พิมพ์ไว้และบอกให้เลือก (ห้ามล้างทิ้ง ผู้ใช้มือถือจะต้องพิมพ์ใหม่)
  function commit() {
    const t = inp.value.trim();
    if (!t) return choose(null);
    if (cur && t === stationLabel(cur)) return close();
    const r = searchStations(listOf(), t), exact = r.exact.filter(s => keyOf(s).name === fold(t) || keyOf(s).code === t.replace(/\s/g, ''));
    if (exact.length && exact.every(s => s.name === exact[0].name)) return choose(exact[0]);
    if (r.exact.length === 1) return choose(r.exact[0]);
    if (cur) sync();
    close();
    needMsg.textContent = cur ? `ไม่พบสถานีที่ตรงกับ "${t.slice(0, 40)}" เพียงแห่งเดียว · ยังใช้สถานีเดิม แตะเพื่อเลือกใหม่` : NEED;
    needMsg.hidden = false;
  }

  // โฟกัสแล้วเลือกข้อความทั้งช่อง (พิมพ์ทับสถานีเดิมได้เลย) · คลิกเมาส์ครั้งแรกเบราว์เซอร์มักยกเลิกการเลือก จึงกันไว้และเลือกซ้ำตอน click
  let fresh = false;
  const selectAll = () => { inp.select(); inp.setSelectionRange(0, inp.value.length); };
  inp.addEventListener('focus', () => { fresh = true; setTimeout(selectAll, 0); show(); });
  inp.addEventListener('mouseup', e => { if (fresh) e.preventDefault(); });
  inp.addEventListener('click', () => { if (fresh) { fresh = false; selectAll(); } if (!open) show(); });
  inp.addEventListener('input', () => { clearBtn.hidden = !inp.value && !cur; show(); });
  inp.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (!open) show(); move(act < 0 ? (k === 'ArrowDown' ? 0 : -1) : act + (k === 'ArrowDown' ? 1 : -1)); }
    else if (k === 'PageDown' || k === 'PageUp') { if (open) { e.preventDefault(); move(Math.max(0, Math.min(optEls().length - 1, (act < 0 ? 0 : act) + (k === 'PageDown' ? 8 : -8)))); } }
    else if (k === 'Enter') {
      if (!open) return;   // รายการปิดอยู่: ปล่อยให้ฟอร์มส่งตามปกติ
      e.preventDefault();
      const typed = inp.value.trim() && inp.value !== (cur ? stationLabel(cur) : '');
      const o = act >= 0 ? optEls()[act] : typed ? optEls()[0] : null;   // ไม่ได้เลื่อนเลือก แต่พิมพ์ไว้ = เลือกแถวแรกของผลค้น
      if (o) choose(shown[+o.dataset.n]); else close();
    }
    else if (k === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); sync(); close(); } }
    else if (k === 'Tab') { if (open && act >= 0) choose(shown[+optEls()[act].dataset.n]); }
  });
  inp.addEventListener('blur', () => { fresh = false; setTimeout(() => {
    if (host.contains(document.activeElement) || (touch() && open && document.activeElement === document.body)) return;   // แค่ปิดแป้นพิมพ์: รายการยังเปิดให้เลือก
    commit();
  }, 120); });
  list.addEventListener('mousedown', e => e.preventDefault());   // กดรายการแล้วไม่ทำให้ช่องพิมพ์เสียโฟกัส
  list.addEventListener('click', e => { const o = e.target.closest('[role=option]'); if (o) { choose(shown[+o.dataset.n]); if (touch()) inp.blur(); else { inp.focus({ preventScroll: true }); close(); } } });
  clearBtn.addEventListener('click', () => { choose(null); inp.focus(); });
  const outside = e => {   // กดนอกช่อง: ปิดรายการ (ช่องที่ถูกวาดใหม่จนหลุดจากหน้าแล้วเลิกฟัง)
    if (!host.isConnected) return document.removeEventListener('pointerdown', outside);
    if (!open || host.contains(e.target)) return;
    if (e.pointerType !== 'touch') return commit();
    // นิ้ว: อาจแค่ปัดเลื่อนหน้าดูรายการ (เบราว์เซอร์ส่ง pointercancel) → ปิดเมื่อเป็นการแตะจริงเท่านั้น
    const stop = () => { document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', stop); };
    const up = () => { stop(); if (open) commit(); };
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', stop);
  };
  document.addEventListener('pointerdown', outside);

  const api = {
    el: host, input: inp, hidden: hid,
    get value() { return hid.value; },
    // ใส่ค่าด้วยชื่อสถานี (รวมชื่อเดิม) · คืน true ถ้าพบสถานีที่เลือกได้
    set(name, silent = true) { const s = find(name); if (s || !name) { choose(s, silent); return !!s; } return false; },
    focus() { inp.focus(); },
    // ค่าเว็บเปลี่ยน: เลือกใหม่ด้วยชื่อเดิม (ถ้าสถานีถูกซ่อนหรือหายไป ล้างค่า) และวาดรายการใหม่ถ้าเปิดอยู่
    refresh() {
      const typing = inp.value !== (cur ? stationLabel(cur) : ''), s = find(hid.value);   // กำลังพิมพ์ค้างอยู่: ไม่ทับข้อความ
      cur = s; hid.value = s ? s.name : ''; if (!typing) sync();
      if (open) draw();
    },
  };
  return api;
}
