/* แผงดูรถ 3 มิติ: สร้างภาพ ปุ่ม และคำอธิบายครบในกล่องเดียว ใช้ชุดเดียวกันทั้งหน้าตัวอย่างและเว็บ
     const p = train3d(กล่อง);     เริ่มโหลดและแสดง (viewer3d.js โมเดล และภาพนิ่งในโฟลเดอร์เดียวกัน โหลดตอนนี้เท่านั้น)
     p.close();                  ปิดและคืนหน่วยความจำ
   เปิดจากเครื่องโดยไม่มีเซิร์ฟเวอร์ ต้องส่งข้อมูลโมเดลมาเอง: train3d(กล่อง, { model: ArrayBuffer }) */
(function () {
  'use strict';
  const here = document.currentScript.src, at = name => new URL(name, here).href + new URL(here).search;      // ไฟล์ข้างเคียง ใช้เลขรุ่น ?v= เดียวกับไฟล์นี้
  /* ภาพนิ่งระหว่างโหลด: ถ่ายจากโมเดลด้วยมุมเริ่มต้นเดียวกัน แยกตามสัดส่วนกรอบ (still-<สัดส่วน x 100>.webp · ทำใหม่ด้วย source/make_still.py) */
  const STEPS = { tall: [.89, 1], wide: [1.15, 1.32, 1.5, 1.7, 1.88, 2.1, 2.35, 2.55, 2.76] };
  const steps = (w, h, a) => STEPS[w < h * 1.15 ? 'tall' : 'wide'].filter(s => s <= a).pop();
  const MARKS = true;                                       // false = ซ่อนตราและตัวอักษรของการรถไฟฯ ทั้งขบวน (ระหว่างรออนุญาต)
  const NAME = { car1: 'ตู้ 1 Leisure', car2: 'ตู้ 2 เบาะแดง', car3: 'ตู้ 3 เบาะเขียว', car4: 'ตู้ 4 เบาะน้ำเงิน', car5: 'ตู้ 5 Group', power: 'Power ตู้ปั่นไฟ', loco: 'QSY หัวรถจักร' };
  const ABOUT = {
    all: 'ขบวน 5\u00a0คัน ยาวรวมประมาณ 107\u00a0เมตร เลือกวิธีดูและตู้ที่ต้องการดูได้',
    idle: 'ขบวนจอดอยู่ ยังไม่มีหัวรถจักร กด “ให้รถวิ่ง” เพื่อต่อหัวรถจักรฝั่งตู้ 5 แล้วออกรถ',
    run: 'หัวรถจักร QSY ลากขบวนผ่านทุ่งนา เลือกมุมกล้องได้ใต้ภาพ หรือกด “เดินในรถ” แล้วนั่งชมวิวข้างทาง',
    loco: 'หัวรถจักรดีเซลไฟฟ้า QSY (CRRC CDA5B1) ยาว 20.8\u00a0เมตร กำลัง 3,218\u00a0แรงม้า ความเร็วสูงสุด 120\u00a0กม./ชม.',
    power: 'ตู้ปั่นไฟ (Power Car บฟก.ป.) ผลิตไฟฟ้าจ่ายให้ตู้โดยสาร กด “รถวิ่ง” เพื่อดูตอนต่อกับขบวน สัดส่วนวัดจากภาพถ่ายรถจริง',
    seat: 'นั่งอยู่ ลากภาพเพื่อชมวิว กด “ลุก” หรือเดินต่อเพื่อลุกจากเก้าอี้',
    leisure: 'Leisure Car: โต๊ะอาหาร เคาน์เตอร์บาร์ และมุมชมวิวปลายตู้',
    passenger: 'Passenger Car: 52\u00a0ที่นั่ง พร้อมเคาน์เตอร์ริมหน้าต่างและโซนเก้าอี้เดี่ยว VVIP',
    group: 'Group Car: ห้องส่วนตัว 4\u00a0ห้อง ห้องน้ำสำหรับผู้พิการ และมุมชมวิวปลายตู้'
  };
  const MODE = { out: 'ดูรอบคัน', run: 'รถวิ่ง', roof: 'เปิดหลังคา', walk: 'เดินในรถ' };
  const SIGN = {                                                           // รูปบนปุ่มวิธีดู: ลูกศรวน รถไฟ กล่องเปิดฝา คนเดิน
    out: 'M20.5 12a8.5 8.5 0 1 1-2.6-6.1M20.5 3v5h-5', run: 'M8 3.5h8a3 3 0 0 1 3 3V14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6.5a3 3 0 0 1 3-3zM5 10.5h14M9 13.8h.01M15 13.8h.01M8.5 17L6 20.5M15.5 17l2.5 3.5',
    roof: 'M4 11.5V20h16v-8.5zM3.5 8L19 3.5', walk: 'M13 3.3a1.3 1.3 0 1 0 .01 0M8.5 20.5l2.5-5.5 1.5-6-3.5 2v3M12.5 9l2 2.8 3 .7M11 15l3.5 2 .5 3.5' };
  const SHOT = ['ด้านข้าง', 'เฉียงหน้า', 'ทั้งขบวน', 'ท้ายขบวน'], COUPLE = { a: 'ต่อฝั่งตู้ 1', b: 'ต่อฝั่งตู้ 5' };
  const STICK = { out: ['ขยับมุมมองขึ้น', 'หมุนไปทางขวา', 'ขยับมุมมองลง', 'หมุนไปทางซ้าย'], walk: ['เดินหน้า', 'หันขวา', 'ถอยหลัง', 'หันซ้าย'] };
  const HINT = { out: 'ลากภาพเพื่อหมุนดู', walk: 'ดันวงกลมเพื่อเดิน แตะเก้าอี้เพื่อนั่ง', keys: 'กดลูกศรหรือ W\u00a0A\u00a0S\u00a0D เพื่อเดิน คลิกเก้าอี้เพื่อนั่ง' };
  /* แถบปุ่มใต้ภาพบนคอมพิวเตอร์: [ปุ่ม (ชื่อบนปุ่ม รหัสแป้น), คำอธิบาย] ปุ่มสว่างเมื่อกดแป้น และคลิกที่ปุ่มแทนได้ */
  const WASD = [['W', 'KeyW'], ['A', 'KeyA'], ['S', 'KeyS'], ['D', 'KeyD']];
  const CAPS = {
    out: [[WASD, 'หมุนดู', 'หรือลากภาพด้วยเมาส์'], [[['+', 'Equal'], ['−', 'Minus']], 'ซูม', 'หรือเลื่อนล้อเมาส์'], [[['0', 'Digit0']], 'กลับมุมเริ่มต้น']],
    walk: [[WASD, 'เดิน', 'หน้า หลัง และก้าวข้าง'], [[['←', 'ArrowLeft'], ['→', 'ArrowRight']], 'หันซ้ายขวา', 'หรือลากภาพ'], [[['Shift', 'ShiftLeft']], 'วิ่ง'], [[['C', 'KeyC']], 'ย่อตัว'], [[['E', 'KeyE']], 'นั่งหรือลุก'], [[['Esc', 'Escape']], 'ออกจากรถ']]
  };
  const SAME = { ShiftRight: 'ShiftLeft', NumpadAdd: 'Equal', NumpadSubtract: 'Minus', Numpad0: 'Digit0', ArrowUp: 'KeyW', ArrowDown: 'KeyS' };      // แป้นที่ทำงานเหมือนกัน ให้ปุ่มเดียวกันสว่าง
  /* ฝึกใช้นิ้วบนมือถือ ทีละท่า: [ท่า, ชื่อท่า, ผลที่ได้] ทำท่านั้นได้แล้วจึงขึ้นท่าถัดไป */
  const LEARN = {
    out: [['drag', 'ลากด้วย 1 นิ้ว', 'ไปทางซ้ายหรือขวาเพื่อหมุนดูรถ'], ['pinch', 'ใช้ 2 นิ้วถ่างออก', 'เพื่อซูมเข้า และหุบเพื่อซูมออก'], ['pan', 'เลื่อนพร้อมกัน 2 นิ้ว', 'ไปทางซ้ายหรือขวาเพื่อดูตามขบวน']],
    walk: [['walk', 'ดันวงกลมมุมซ้ายล่าง', 'เพื่อเดินและหัน'], ['drag', 'ลากภาพด้วย 1 นิ้ว', 'เพื่อหันมองรอบตัว'], ['sit', 'แตะที่เก้าอี้', 'เพื่อนั่งชมวิว']]
  };
  const HOW = [                                                             // เครื่องที่ไม่มีเมาส์หรือจอสัมผัส ซ่อนบรรทัดที่ไม่เกี่ยว (train3d.css)
    ['', 'ปุ่มมุมซ้ายล่าง: กดลูกศรค้างไว้หรือแตะทีละครั้ง นอกรถใช้หมุนดูรอบคัน ในรถเป็นวงกลมสำหรับเดินและหันซ้ายขวา'],
    ['', 'ภายในรถเดินถึงกันได้ทั้ง 5\u00a0ตู้ ประตูเชื่อมตู้เปิดเองเมื่อเดินเข้าใกล้ กด “วิ่ง” เพื่อเคลื่อนที่เร็วขึ้น “ย่อตัว” เพื่อมองจากระดับต่ำ และแตะเก้าอี้หรือกด “นั่ง” เพื่อนั่ง'],
    ['', 'ปุ่ม “ให้รถวิ่ง” มุมขวาบนของภาพ: กดเพื่อให้ขบวนวิ่งหรือหยุด ใช้ได้ทั้งนอกรถและขณะนั่งอยู่ในรถ'],
    ['', 'หัวรถจักร QSY: กดปุ่ม “ต่อฝั่งตู้ 1” หรือ “ต่อฝั่งตู้ 5” เพื่อเพิ่ม กดซ้ำเพื่อนำออก ขบวนวิ่งไปทางฝั่งที่ต่อหัวรถจักรไว้'],
    ['', 'ตู้ปั่นไฟ (Power Car): ขึ้นเองเมื่อกด “รถวิ่ง” อยู่ระหว่างหัวรถจักรกับตู้โดยสาร เลือกย้ายฝั่งหรือนำออกได้ด้วยปุ่มแถว “เพิ่มตู้ปั่นไฟ”'],
    ['t3-mouse', 'เมาส์: ลากภาพเพื่อหมุนหรือหันมอง คลิกที่ภาพแล้วเลื่อนล้อเพื่อซูม'],
    ['t3-touch', 'จอสัมผัส: ลากภาพเพื่อหมุนหรือหันมอง ถ่างหรือหุบสองนิ้วเพื่อซูม เลื่อนสองนิ้วพร้อมกันเพื่อดูตามขบวน'],
    ['t3-keys', 'แป้นพิมพ์ในรถ: ลูกศรขึ้นลงหรือ W\u00a0S เพื่อเดิน ลูกศรซ้ายขวาเพื่อหัน A\u00a0D เพื่อก้าวข้าง Shift เพื่อวิ่ง C เพื่อย่อตัว E เพื่อนั่งหรือลุก Page\u00a0Up และ Page\u00a0Down เพื่อเงยและก้ม Esc เพื่อออกจากรถ'],
    ['t3-keys', 'แป้นพิมพ์นอกรถ: W\u00a0A\u00a0S\u00a0D เพื่อหมุน บวกหรือลบเพื่อซูม เลข 0 เพื่อกลับมุมเริ่มต้น เมื่อกด Tab ไปที่ภาพแล้วใช้ลูกศรเพื่อหมุน และ Shift กับลูกศรเพื่อเลื่อนไปตามขบวนได้ด้วย']];
  const NOTE = 'แบบจำลองนี้นักเรียนจัดทำขึ้นเพื่อโครงงาน ไม่ใช่ภาพทางการของการรถไฟฯ ' + (MARKS ? 'ตราและชื่อบนตัวรถเป็นเครื่องหมายของการรถไฟแห่งประเทศไทย' : 'ส่วนที่รถจริงมีตราหรือตัวอักษร ในแบบจำลองเว้นว่างไว้');
  const NO3D = 'เครื่องนี้แสดงภาพ 3 มิติไม่ได้ จึงแสดงเป็นภาพนิ่งแทน', NET = 'โหลดแบบจำลองไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง';

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(text, fn, label) { const b = el('button', 't3-btn', text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }
  function icon(d, turn, fn, label) {                                     // ปุ่มรูปเส้น วาดเองเพื่อให้หน้าตาเท่ากันทุกแบบอักษร
    const b = button('', fn, label), ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); if (turn) p.setAttribute('transform', 'rotate(' + turn + ' 12 12)');
    s.append(p); b.append(s); return b;
  }
  function group(cls, label, items) { const g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); g.append(...items); return g; }
  function script(src) { return new Promise((ok, no) => { const s = el('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }

  window.train3d = function (box, opt) {
    const model = opt && opt.model, stop = new AbortController(), on = (el, type, fn, o) => el.addEventListener(type, fn, Object.assign({ signal: stop.signal }, o));
    const ids = [null].concat(Object.keys(NAME)), modes = Object.keys(MODE), used = {};
    let v = null, big = false, shut = [], walked = false, sat = false;
    const about = el('p', 't3-about'), canvas = el('canvas'), still = el('img', 't3-still'), how = el('details', 't3-how');
    const mode = group('t3-row t3-modes', 'วิธีดู', modes.map(m => { const b = icon(SIGN[m], 0, () => { v.view(m); seek(); }); b.append(el('span', '', MODE[m])); return b; }));
    const cars = group('t3-row t3-cars', 'เลือกตู้ที่จะดู', ids.map(id => {
      const b = button('', () => { v.select(id); seek(); }), [, n, sub] = id ? NAME[id].match(/^(\S+ \d|\S+) (.+)$/) : [0, 'ทั้งขบวน', '5\u00a0คัน'];
      b.append(el('span', '', n), ' ', el('small', '', sub)); b.setAttribute('aria-label', n + ' ' + sub); return b;
    }));
    const nod = group('t3-row t3-nod', 'มองและซูม', [['มองขึ้น', () => v.turn(0, -12)], ['มองลง', () => v.turn(0, 12)], ['ซูมเข้า', () => v.zoom(1.25)], ['ซูมออก', () => v.zoom(1 / 1.25)]].map(([s, f]) => button(s, f)));
    const shots = group('t3-row t3-shots', 'มุมกล้อง', [el('span', '', 'มุมกล้อง'), ...SHOT.map((s, i) => button(s, () => { v.shot(i); seek(); }))]);
    const joint = (kind, label, name) => group('t3-row t3-' + kind + 's', label + ' ต่อได้ทั้งสองฝั่ง', [el('span', '', name), ...Object.keys(COUPLE).map(e => { const id = kind + '_' + e, b = button(COUPLE[e], () => { v.couple(id, !v.hitched[id]); seek(true); }, COUPLE[e] + ' ' + (kind === 'loco' ? 'หัวรถจักร' : 'ตู้ปั่นไฟ')); b.dataset.id = id; return b; })]);
    const locos = joint('loco', 'เพิ่มหัวรถจักร QSY', 'เพิ่มหัวรถจักร'), powers = joint('power', 'เพิ่มตู้ปั่นไฟ (Power Car)', 'เพิ่มตู้ปั่นไฟ');
    const spots = group('t3-row t3-spots', 'ไปที่จุดอื่นในตู้นี้', []), again = button('ลองอีกครั้ง', start), stage = el('div', 't3-stage'), root = el('div', 't3');

    /* จอยสติ๊ก: ดันค้างไว้ = เคลื่อนต่อเนื่อง · แตะลูกศรหรือกด Enter = ทีละจังหวะ */
    const UP = 'M12 19V5M6 11l6-6 6 6', MINUS = 'M5 12h14', knob = el('span', 't3-knob'), GROW = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', SHRINK = 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5';
    const arrows = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([f, t], i) => icon(UP, i * 90, () => { if (Date.now() - last > 600) { v.pace(f, t); done(); } }, STICK.out[i]));
    const pad = group('t3-pad', 'หมุนดู', arrows.concat(knob));
    let hold = null, last = 0, since = 0, wait = 0;
    const lean = e => {
      const r = pad.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / (R * .62), y = (e.clientY - r.top - r.height / 2) / (R * .62), n = Math.max(1, Math.hypot(x, y));
      if (r.width > r.height * 1.5) { v.push(0, e.clientX < r.left + R ? -.8 : .8); return; }      // กรอบแคบ: เหลือปุ่มหมุนซ้ายขวา 2 ปุ่ม กดตรงไหนของปุ่มก็หมุนเท่ากัน
      const dead = a => Math.abs(a) < .28 ? 0 : (a - Math.sign(a) * .28) / .72;
      knob.style.transform = 'translate(' + x / n * R * .5 + 'px,' + y / n * R * .5 + 'px)';
      v.push(-dead(y / n), dead(x / n));
    };
    const rest = () => { hold = null; last = Date.now(); knob.style.transform = ''; clearTimeout(wait); wait = setTimeout(() => { if (hold === null && v) v.push(0, 0); }, Math.max(0, 180 - (last - since))); };     // แตะสั้น ๆ ก็ยังขยับ 1 จังหวะ
    on(pad, 'pointerdown', e => {
      if (hold !== null || !v || e.button > 0) return;
      e.preventDefault(); hold = e.pointerId; since = Date.now(); clearTimeout(wait);
      try { pad.setPointerCapture(hold); } catch (x) { }
      lean(e); done(); if (v.inside) learnt('walk');
    });
    on(pad, 'pointermove', e => { if (e.pointerId === hold) lean(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(pad, t, e => { if (e.pointerId === hold) rest(); });
    on(pad, 'contextmenu', e => e.preventDefault());

    const side = group('t3-side', 'ซูมและมุมเริ่มต้น', [
      icon(MINUS + 'M12 5v14', 0, () => v.zoom(1.25), 'ซูมเข้า'), icon(MINUS, 0, () => v.zoom(1 / 1.25), 'ซูมออก'), icon('M4 4v6h6M4.6 10A8 8 0 1 1 4 13.5', 0, () => v.reset(), 'กลับมุมเริ่มต้น')]);
    const wide = icon(GROW, 0, () => fill(!big), 'ขยายเต็มจอ');
    /* ในรถ: วิ่ง ย่อ นั่ง · ให้ขบวนวิ่งหรือหยุด */
    const run = button('วิ่ง', () => { v.quick = !v.quick; v.tell(); }), duck = button('ย่อตัว', () => v.crouch(!v.low)), seat = button('นั่ง', () => { if (v.seat === null) v.sit(); else v.rise(); });
    const acts = group('t3-acts', 'ท่าทาง', [run, duck, seat]), PLAY = 'M8 5l11 7-11 7z', PAUSE = 'M8.5 5v14M15.5 5v14', go = icon(PLAY, 0, () => { v.travel(!v.going); done(); }, 'ให้รถวิ่ง'), top = el('div', 't3-top');
    seat.classList.add('t3-main'); go.classList.add('t3-go'); go.append(el('span', '', 'ให้รถวิ่ง')); top.append(go, wide);
    wide.classList.add('t3-wide'); wide.append(el('span', '', 'เต็มจอ')); side.querySelectorAll('button').forEach(b => { b.title = b.getAttribute('aria-label'); });

    /* ป้ายมุมซ้ายบน: ชื่อตู้ แผนที่ และคำแนะนำสั้น ๆ ที่หายไปเมื่อเริ่มใช้ */
    const hud = el('div', 't3-hud'), where = el('strong'), map = el('div', 't3-map'), plan = el('canvas'), me = el('span', 't3-me'), hint = el('span', 't3-hint');
    hud.setAttribute('aria-hidden', 'true'); map.append(plan, me); hud.append(where, map, hint);
    const done = () => { used[v && v.inside ? 'walk' : 'out'] = true; hint.hidden = true; hud.hidden = !(v && v.inside); };
    on(canvas, 'pointerdown', () => { if (v) done(); });

    /* แถบปุ่มแป้นพิมพ์ใต้ภาพ (คอมพิวเตอร์) · โปรแกรมอ่านหน้าจอใช้คำอธิบายในหัวข้อวิธีควบคุมแทน */
    const caps = el('div', 't3-caps'), sets = {};
    for (const kind in CAPS) {
      sets[kind] = el('div', 't3-set'); sets[kind].setAttribute('aria-hidden', 'true'); caps.append(sets[kind]);
      for (const [keys, does, or] of CAPS[kind]) {
        const g = el('div', 't3-key'), k = el('span', keys === WASD ? 't3-wasd' : 't3-ks'), t = el('span', 't3-does', does);
        keys.forEach(([name, code]) => { const b = el('kbd', '', name); b.dataset.k = code; k.append(b); });
        if (or) t.append(el('small', '', or)); g.append(k, t); sets[kind].append(g);
      }
    }
    sets.walk.hidden = true;
    /* เต็มจอ: ย่อแถบเหลือปุ่มเดียวได้ เพื่อเห็นภาพเต็มที่ (จำในเครื่อง) */
    const fold = button('', () => tidy(!caps.classList.contains('t3-shut'), true)); fold.className = 't3-fold'; caps.append(fold);
    function tidy(yes, keep) {
      caps.classList.toggle('t3-shut', yes); fold.textContent = yes ? 'แสดงปุ่มแป้นพิมพ์' : 'ซ่อน'; fold.setAttribute('aria-label', yes ? 'แสดงปุ่มแป้นพิมพ์' : 'ซ่อนปุ่มแป้นพิมพ์'); fold.setAttribute('aria-expanded', String(!yes));
      if (keep) try { localStorage.setItem('t3caps', yes ? '0' : '1'); } catch (x) { }
    }
    let folded = false; try { folded = localStorage.getItem('t3caps') === '0'; } catch (x) { }
    tidy(folded);
    const esc = caps.querySelector('[data-k=Escape]').parentNode.nextSibling;
    const lit = (code, yes) => caps.querySelectorAll('kbd').forEach(b => { if (!code || b.dataset.k === code || b.dataset.k === SAME[code]) b.classList.toggle('on', yes); });

    /* ฝึกใช้นิ้ว: ขึ้นครั้งแรกบนเครื่องจอสัมผัส ทำครบหรือกดข้ามแล้วไม่ขึ้นอีก (จำในเครื่อง) เปิดซ้ำได้ในหัวข้อวิธีควบคุม */
    const finger = matchMedia('(hover: none) and (pointer: coarse)'), coach = el('div', 't3-coach'), art = el('span', 't3-art'), told = el('span', 't3-told'), did = { out: new Set(), walk: new Set() }, over = {}, F = new Map();
    let from = null, praise = 0, lesson = null;
    try { for (const k in LEARN) over[k] = localStorage.getItem('t3learn.' + k) === '1'; } catch (x) { }
    const finish = k => { over[k] = true; try { localStorage.setItem('t3learn.' + k, '1'); } catch (x) { } };
    coach.setAttribute('role', 'group'); coach.setAttribute('aria-label', 'ฝึกใช้นิ้ว'); told.setAttribute('role', 'status'); art.setAttribute('aria-hidden', 'true'); art.append(el('i'), el('i'));
    coach.append(art, told, button('ข้าม', () => { if (lesson) finish(lesson); teach(); canvas.focus({ preventScroll: true }); }, 'ข้ามการฝึกใช้นิ้ว')); coach.hidden = true;
    function teach() {
      const set = !!v && !!v.items, k = !finger.matches ? null : !set ? 'out' : v.inside ? 'walk' : v.run >= 0 ? null : 'out', step = k && !over[k] ? LEARN[k].findIndex(s => !did[k].has(s[0])) : -1;
      lesson = step < 0 ? null : k; coach.hidden = !lesson && !praise; coach.inert = !set;      // ระหว่างโหลด: การ์ดอยู่ในที่ของตนแล้ว (สีจาง กดไม่ได้) ปุ่มข้างล่างจึงไม่เลื่อนลงเมื่อโหลดเสร็จ
      if (lesson && !praise) {
        const [move, name, why] = LEARN[k][step], line = 'ลอง' + name;
        if (coach.dataset.move !== k + move) { coach.dataset.move = k + move; art.className = 't3-art t3-do-' + move; told.replaceChildren(el('small', '', 'ท่าที่ ' + (step + 1) + ' จาก ' + LEARN[k].length), el('strong', '', line), why); }
      }
      if (lesson) hint.hidden = true;
      if (lesson && coach.dataset.kind !== lesson && pinned() && coach.getBoundingClientRect().top < stage.getBoundingClientRect().bottom) coach.closest('dialog')?.scrollTo(0, 0);      // เลื่อนลงไปแล้วขึ้นบทใหม่: การ์ดต้องไม่อยู่ใต้ภาพที่ตรึงไว้
      if (lesson) coach.dataset.kind = lesson;
      hud.hidden = !(v && v.inside) && hint.hidden;
    }
    function learnt(move) {                                               // ทำท่าได้แล้ว: บอกว่าทำได้ แล้วจึงขึ้นท่าถัดไป
      const k = lesson;
      if (!k || did[k].has(move) || !LEARN[k].some(s => s[0] === move)) return;
      did[k].add(move); const all = LEARN[k].every(s => did[k].has(s[0]));
      if (all) finish(k);
      clearTimeout(praise); coach.dataset.move = ''; art.className = 't3-art t3-done'; told.replaceChildren(el('strong', '', all ? 'ทำได้ครบทุกท่าแล้ว' : 'ทำได้แล้ว'));
      praise = setTimeout(() => { praise = 0; if (v) teach(); }, all ? 1800 : 1000);
    }
    const spread = () => { const [a, b] = [...F.values()]; return b ? [Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), (a[0] + b[0]) / 2] : [0, a ? a[0] : 0]; };
    on(canvas, 'pointerdown', e => { if (e.pointerType === 'touch') { F.set(e.pointerId, [e.clientX, e.clientY]); from = spread(); } });
    on(canvas, 'pointermove', e => {
      if (!F.has(e.pointerId) || !lesson) return;
      F.set(e.pointerId, [e.clientX, e.clientY]);
      const [d, m] = spread(), far = Math.abs(m - from[1]);
      if (F.size === 1) { if (far > 40) learnt('drag'); } else if (F.size === 2) { if (Math.abs(Math.log(d / from[0])) > .22) learnt('pinch'); else if (far > 36) learnt('pan'); }
    });
    for (const t of ['pointerup', 'pointercancel']) on(canvas, t, e => { if (F.delete(e.pointerId)) from = spread(); });
    on(finger, 'change', () => teach());
    const redo = button('ฝึกใช้นิ้วอีกครั้ง', () => { for (const k in LEARN) { over[k] = false; did[k].clear(); } coach.dataset.move = coach.dataset.kind = ''; if (v.run >= 0) v.view('out'); teach(); seek(); }); redo.classList.add('t3-redo');

    how.append(el('summary', '', 'วิธีควบคุม'), ...HOW.map(h => el('p', h[0], h[1]))); how.lastChild.id = 't3-keys'; how.append(redo); spots.hidden = nod.hidden = shots.hidden = acts.hidden = go.hidden = again.hidden = true;
    about.setAttribute('role', 'status'); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-describedby', 't3-keys'); canvas.setAttribute('aria-label', 'แบบจำลอง 3 มิติ');
    still.alt = 'ภาพนิ่งแบบจำลองขบวน SRT Royal Blossom 5 คัน สีแดงคาดทอง มองเฉียงจากปลายขบวน'; still.decoding = 'async';
    stage.append(still, canvas, hud, pad, acts, side, top); root.append(stage, coach, caps, about, mode, cars, el('div', 't3-cut'), shots, locos, powers, spots, nod, again, how, el('p', 't3-note', NOTE));

    /* แป้นพิมพ์: W A S D หมุนดูนอกรถและเดินในรถ · ใช้ตำแหน่งปุ่ม จึงกดได้แม้ตั้งแป้นเป็นภาษาไทย · ฟังทั้งหน้า เพราะ Safari ไม่ย้ายโฟกัสมาที่ปุ่มที่คลิก */
    const down = new Set(), WALK = { ArrowUp: [1, 0, 0], KeyW: [1, 0, 0], ArrowDown: [-1, 0, 0], KeyS: [-1, 0, 0], ArrowLeft: [0, -1, 0], ArrowRight: [0, 1, 0], KeyA: [0, 0, -1], KeyD: [0, 0, 1] };
    const steer = fast => { const s = [0, 0, 0]; down.forEach(k => WALK[k].forEach((n, i) => { s[i] += n; })); if (!v.inside) s.splice(1, 2, s[1] + s[2], 0); v.push(...s.map(n => Math.max(-1, Math.min(1, n))), fast); };
    const ACT = { Equal: () => v.zoom(1.2), Minus: () => v.zoom(1 / 1.2), Digit0: () => v.reset(), KeyC: () => duck.click(), KeyE: () => seat.click(), ShiftLeft: () => run.click(), Escape: () => { if (big) fill(false); else { halt(); v.leave(); } } }, OUT = ['Equal', 'Minus', 'Digit0'];
    const halt = () => { lit('', false); if (down.size) { down.clear(); if (v) v.push(0, 0); } };
    on(document, 'keydown', e => {
      if (!v || !v.items || e.defaultPrevented) return;
      if (e.code && !e.ctrlKey && !e.metaKey && !e.altKey && (v.inside || !/^Arrow/.test(e.code) || document.activeElement === canvas)) lit(e.code, true);
      if (e.key === 'Escape') {                                           // ออกทีละชั้น: เต็มจอ ในรถ แล้วจึงปิดกล่องที่ครอบอยู่
        if (big) { e.preventDefault(); fill(false); } else if (v.inside) { const lost = spots.contains(document.activeElement); e.preventDefault(); halt(); v.leave(); if (lost) mode.children[0].focus(); }
        return;
      }
      if (e.metaKey) halt();                                              // Mac ไม่แจ้งการปล่อยปุ่มระหว่างกด Cmd ค้าง
      if (e.target.isContentEditable || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (!v.inside) {                                                    // นอกรถ: ลูกศรยังใช้เลื่อนกล่องได้ จนกว่าจะเลือกที่ภาพ
        const k = SAME[e.code] || e.code;
        if (OUT.includes(k)) { e.preventDefault(); ACT[k](); done(); } else if (/^Key[WASD]$/.test(e.code)) { e.preventDefault(); down.add(e.code); done(); steer(); }
        return;
      }
      if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); v.turn(0, e.key === 'PageUp' ? -10 : 10); return; }
      if (e.code === 'KeyC' || e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) ACT[e.code](); return; }
      if (WALK[e.code]) { e.preventDefault(); down.add(e.code); done(); }
      if (down.size) steer(e.shiftKey);
    }, { capture: true });
    on(caps, 'pointerdown', e => {                                        // คลิกปุ่มบนแถบ = กดแป้นนั้น
      const b = e.target.closest('kbd'), k = b && b.dataset.k;
      if (!k || !v || !v.items || e.button > 0) return;
      e.preventDefault(); done(); b.classList.add('on');
      const t = Date.now(), end = new AbortController(), off = () => { end.abort(); setTimeout(() => { b.classList.remove('on'); if (v && down.delete(k)) steer(); }, Math.max(0, 180 - (Date.now() - t))); };
      if (WALK[k]) { down.add(k); steer(); } else ACT[k]();
      for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, off, { signal: end.signal });
    });
    on(document, 'keyup', e => { lit(e.code, false); if (v && (down.delete(e.code) || down.size)) steer(e.shiftKey); });
    on(window, 'blur', halt); on(document, 'visibilitychange', halt);
    box.replaceChildren(root);

    const pinned = () => getComputedStyle(stage).position === 'sticky';
    function seek(soft) {                                                  // กดปุ่มแล้วเห็นภาพเสมอ แม้จอเตี้ย · เว้นที่ให้หัวกล่อง (--t3-top) · มือถือตรึงภาพไว้แล้ว ไม่ต้องเลื่อน
      if (big || pinned()) return;
      if (soft) { const r = stage.getBoundingClientRect(); if (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > r.height * .55) return; }      // ปุ่มต่อรถ: เห็นภาพเกินครึ่งแล้วไม่เลื่อน ปุ่มที่กดจึงไม่หายไปจากจอ
      const top = parseFloat(getComputedStyle(root).getPropertyValue('--t3-top')) || 0;
      stage.style.scrollMargin = top + 8 + 'px 0 8px';
      stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    function fill(yes) {                                                  // เต็มจอ: ขยายกรอบภาพทับทั้งหน้า ส่วนอื่นพักการใช้งานไว้
      if (yes === big) return;
      const now = document.activeElement;
      big = yes; stage.classList.toggle('t3-big', big); if (big) stage.append(coach, caps); else stage.after(coach, caps); esc.textContent = big ? 'ออกจากเต็มจอ' : 'ออกจากรถ'; if (v) v.full(big);
      if (big && stage.showPopover) { stage.popover = 'manual'; stage.showPopover(); } else if (!big) stage.removeAttribute('popover');      // ชั้นบนสุดของหน้า จึงเต็มจอจริงแม้อยู่ในกล่อง dialog ที่เลื่อนได้
      wide.querySelector('path').setAttribute('d', big ? SHRINK : GROW); wide.lastChild.textContent = big ? 'ย่อภาพ' : 'เต็มจอ'; wide.setAttribute('aria-label', big ? 'ย่อภาพกลับเป็นขนาดเดิม' : 'ขยายเต็มจอ');
      if (big) for (let n = stage; n.parentElement && n !== document.body && n.tagName !== 'DIALOG'; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n && !s.inert && s.tagName !== 'SCRIPT') { s.inert = true; shut.push(s); }
      if (!big) { shut.forEach(s => { s.inert = false; }); shut = []; if (!pinned()) stage.scrollIntoView({ block: 'nearest' }); }
      if (stage.contains(now)) now.focus({ preventScroll: true }); else if (now === fold) wide.focus({ preventScroll: true });
    }
    function pose() {                                                       // เลือกภาพนิ่งที่ตรงกับมุมกล้องของกรอบขนาดนี้
      const w = stage.clientWidth, h = stage.clientHeight; if (still.hidden || !w || !h) return;
      const a = w / h * (h < 360 && w > 520 ? 1 - 152 / Math.max(400, w) : .93) / .93, s = steps(w, h, a), src = at('still-' + Math.round((s || STEPS[w < h * 1.15 ? 'tall' : 'wide'][0]) * 100) + '.webp');
      still.classList.toggle('t3-fit', !s); if (still.src !== src) still.src = src;
    }
    function ready(ok) { canvas.hidden = !ok; root.querySelectorAll('.t3-row button, .t3-stage button').forEach(b => { b.disabled = !ok; }); hud.hidden = !ok; coach.hidden = true; }
    function tuck(yes) { caps.hidden = mode.hidden = cars.hidden = pad.hidden = side.hidden = top.hidden = locos.hidden = powers.hidden = how.hidden = yes; }
    function fail(text, retry) { fill(false); ready(false); still.hidden = false; pose(); tuck(true); spots.hidden = nod.hidden = shots.hidden = acts.hidden = true; again.hidden = !retry; about.textContent = text; }

    async function start() {
      if (document.activeElement === again) { about.tabIndex = -1; about.focus(); }      // ปุ่มลองใหม่กำลังจะหายไป ย้ายโฟกัสไปที่ข้อความสถานะ
      ready(false); tuck(false); again.hidden = true;
      about.textContent = 'กำลังโหลดแบบจำลอง 3 มิติ…'; canvas.classList.remove('t3-live'); still.hidden = !!model; pose(); if (finger.matches) { teach(); hud.hidden = true; }
      try { if (!window.TrainViewer) await script(at('viewer3d.js')); } catch (e) { fail(NET, true); return; }
      if (stop.signal.aborted) return;
      try {                                                               // สร้างก่อนโหลดโมเดล เครื่องที่แสดงไม่ได้จะไม่ต้องดาวน์โหลด
        if (!v) { v = new TrainViewer(canvas, { page: matchMedia('(pointer: coarse), (max-width: 760px)').matches, steps }); v.onchange = show; v.onframe = track; }
      } catch (e) { fail(NO3D); return; }
      try {
        let buf = model;
        if (!buf) { const r = await fetch(at('royal-blossom.glb'), { signal: stop.signal }); if (!r.ok) throw new Error(r.status); buf = await r.arrayBuffer(); }
        if (stop.signal.aborted) return;
        ready(true); v.load(buf); if (!MARKS) v.names.forEach(n => { if (/_marks/.test(n)) v.show(n, false); });
        requestAnimationFrame(() => { canvas.classList.add('t3-live'); setTimeout(() => { if (canvas.classList.contains('t3-live')) still.hidden = true; }, 300); });      // โมเดลค่อย ๆ ปรากฏทับภาพนิ่งที่ตรงกัน ไม่มีจังหวะว่าง
        const r = stage.getBoundingClientRect(), seen = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!seen || !stage.contains(seen)) seek();      // จอเตี้ยหรืออักษรใหญ่: เลื่อนให้เห็นภาพเมื่อโหลดเสร็จ
      } catch (e) { if (!stop.signal.aborted) fail(NET, true); }
    }

    function spare() { const twice = getComputedStyle(side).display !== 'none'; nod.children[2].hidden = nod.children[3].hidden = twice;      // ปุ่มซูมอยู่ในภาพแล้ว ไม่ต้องซ้ำใต้ภาพ
      const d = root.closest('dialog'); if (d) d.style.scrollPaddingTop = pinned() ? stage.offsetHeight + (parseFloat(getComputedStyle(root).getPropertyValue('--t3-top')) || 0) + 8 + 'px' : '';      // ภาพตรึงอยู่: ปุ่มที่โฟกัสด้วย Tab ต้องไม่อยู่ใต้ภาพ
    }
    const sized = new ResizeObserver(() => { spare(); pose(); }); sized.observe(stage);
    function show(s) {
      const c = v.car, move = s.run >= 0, now = s.inside ? 'walk' : move ? 'run' : s.roof ? 'roof' : 'out', kind = s.inside ? 'walk' : 'out';
      modes.forEach((m, i) => mode.children[i].setAttribute('aria-pressed', String(m === now)));
      [...cars.children].forEach((b, i) => b.setAttribute('aria-pressed', String(ids[i] === s.car)));
      spots.hidden = nod.hidden = acts.hidden = !s.inside; shots.hidden = !move; locos.hidden = powers.hidden = s.inside || !!c; go.hidden = !s.inside && !move; stage.classList.toggle('t3-in', s.inside); spare();
      SHOT.forEach((t, i) => shots.children[i + 1].setAttribute('aria-pressed', String(i === s.run && !v.turned)));
      for (const b of root.querySelectorAll('[data-id]')) b.setAttribute('aria-pressed', String(!!v.hitched[b.dataset.id]));
      run.setAttribute('aria-pressed', String(s.quick)); duck.setAttribute('aria-pressed', String(s.low)); seat.textContent = s.seated ? 'ลุก' : 'นั่ง'; seat.setAttribute('aria-label', s.seated ? 'ลุกจากเก้าอี้' : 'นั่งเก้าอี้ที่ใกล้ที่สุด');
      go.querySelector('path').setAttribute('d', s.going ? PAUSE : PLAY); go.lastChild.textContent = s.going ? 'หยุดรถ' : 'ให้รถวิ่ง'; go.setAttribute('aria-label', go.lastChild.textContent);
      if (s.inside) {
        if (spots.dataset.car !== c.id) { const lost = spots.contains(document.activeElement); spots.dataset.car = c.id; spots.replaceChildren(el('span', '', 'ไปที่'), ...c.views.map((w, i) => button(w.name, () => { v.stand(i); seek(); }))); if (lost) canvas.focus(); draw(c); }
        spots.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === s.spot)));
        where.textContent = NAME[c.id];
      } else if (walked) halt();
      walked = s.inside; sets.walk.hidden = !s.inside; sets.out.hidden = s.inside;
      arrows.forEach((b, i) => b.setAttribute('aria-label', STICK[kind][i])); pad.setAttribute('aria-label', s.inside ? 'เดินและหัน' : 'หมุนดู');
      where.hidden = map.hidden = !s.inside; hint.hidden = !!used[kind]; if (s.seated && !sat) learnt('sit'); sat = s.seated; teach();
      hint.textContent = s.inside ? matchMedia('(hover: hover)').matches ? HINT.keys : HINT.walk : HINT.out;
      const name = c ? NAME[s.car] : '', t = (c && NAME[c.id] ? name + ' · ' : '') + ABOUT[s.seated ? 'seat' : c ? c.kind : move ? (v.hitched.loco_a || v.hitched.loco_b ? 'run' : 'idle') : 'all']; if (about.textContent !== t) about.textContent = t;
      canvas.setAttribute('aria-label', 'แบบจำลอง 3 มิติ ' + (name || 'ทั้งขบวน') + (move ? (s.going ? ' กำลังวิ่งผ่านทุ่งนา' : ' จอดอยู่กลางทุ่งนา') : '') + (s.seated ? ' นั่งบนเก้าอี้ มองจากในตู้' : s.inside ? ' มองจากในตู้' + (s.spot < 0 ? '' : ' บริเวณ' + c.views[s.spot].name) : s.roof ? ' เปิดหลังคาให้เห็นภายใน' : ''));
    }
    function draw(c) {                                                    // แผนที่พื้นที่เดินได้ของตู้ มองจากด้านบน
      const W = v.walk, g = plan.getContext('2d'); if (!W) return;
      plan.width = W.nx; plan.height = W.nz; g.fillStyle = getComputedStyle(map).color;
      for (let i = 0; i < W.nx; i++) for (let j = 0; j < W.nz; j++) if (v.free(c.x + (i + .5 - W.nx / 2) * W.size, (j + .5 - W.nz / 2) * W.size)) g.fillRect(i - 3, j - 3, 7, 7);
    }
    function track() {
      if (!v.inside || !v.v.eye || !v.walk) return;
      const e = v.v.eye, W = v.walk, c = v.car;
      me.style.left = Math.max(0, Math.min(100, ((e[0] - c.x) / (W.nx * W.size) + .5) * 100)) + '%'; me.style.top = (e[2] / (W.nz * W.size) + .5) * 100 + '%'; me.style.transform = 'rotate(' + -v.v.yaw + 'deg)';
    }

    start();
    return { get viewer() { return v; }, close() { fill(false); clearTimeout(wait); clearTimeout(praise); sized.disconnect(); stop.abort(); if (v) v.destroy(); box.replaceChildren(); } };
  };
})();
