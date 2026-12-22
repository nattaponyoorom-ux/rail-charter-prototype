// หน้าแรก
boot('index.html', () => {
  $('#heroSlides').innerHTML = slider(heroList(), 'ภายในรถโดยสารจัดเฉพาะ', { zoom: false, cls: 'hero-slider', eager: true });
  heroAuto();
  $('#heroStats').innerHTML = [
    [shownCars().length, 'ประเภทรถให้เช่า'],
    [new Set(shownStations().map(s => s.name)).size, 'สถานีปลายทาง'],
    [RULES.leadWorkdays, 'วันทำการ ยื่นล่วงหน้า'],
  ].map(([n, t]) => `<div><b class="grad-text">${n}</b>${t}</div>`).join('');

  // เมนูลัดแบบเบนโต
  const tile = ([h, i, t, d], cls = '') => `<a class="tile ${cls}" href="${h}"><span class="ib">${ic(i)}</span><b>${t}</b><small>${d}</small></a>`;
  $('#bento').innerHTML =
    `<a class="tile big" href="quote.html"><span class="ib">${ic('check', 30)}</span><b>ตรวจคิวและราคา</b>
      <small>เลือกรถ สถานีต้นทาง-ปลายทาง และวันเดินทาง ทราบทันทีว่าว่างหรือเต็ม พร้อมใบประเมินราคา</small>
      <span class="btn go" style="background:#fff;color:var(--ink);border-color:#fff">เริ่มต้นใช้งาน ${ic('arrow')}</span></a>` +
    tile(MENU.service[0]) + tile(MENU.plan[0]) + tile(MENU.service[2]) + tile(MENU.plan[1]) + tile(MENU.plan[2]) + tile(MENU.info[0]) +
    tile(['about.html', 'book', 'เกี่ยวกับโครงงาน', 'ที่มา ความสอดคล้องกับยุทธศาสตร์องค์กร และหลักการออกแบบ'], 'dark');

  const allCars = shownCars();   // หน้าแรกแสดง 3 ประเภทแรก ที่เหลือดูที่หน้าประเภทรถ
  $('#cars').innerHTML = allCars.slice(0, 3).map(([c, i]) => carCard(c, i)).join('') || `<p class="muted">ขณะนี้ยังไม่มีรถเปิดให้เช่า สอบถามได้ที่ ${officeTel()}</p>`;
  $('#moreCars').hidden = allCars.length <= 3; $('#moreCars').textContent = `ดูรถทั้งหมด ${allCars.length} ประเภท`;
  const homePlaces = shownPlaces().slice(0, 4);
  $('#places').innerHTML = homePlaces.map(placeCard).join('');
  const pnote = $('.pnote'); if (pnote && typeof creditList === 'function') pnote.hidden = !creditList(homePlaces);   // หมายเหตุภาพ (ย่อ/ตัด + ลิงก์ไปเครดิตทั้งหมด) แสดงเมื่อมีรูปบนการ์ดอย่างน้อยหนึ่งใบ
});

// รูปหน้าแรก: จุดบอกหน้า (pagination dots) วางทับรูป · เลื่อนเองตามวินาทีที่ตั้งจากหลังบ้าน (SITE.heroSec · 0 = ไม่เลื่อน)
// ไม่มีปุ่มบนรูปเลย (ลูกศร/ปุ่มหยุด/ตัวนับถูกซ่อนด้วย CSS) · หยุดเองเมื่อเมาส์ชี้ โฟกัสอยู่ หรือเพิ่งแตะ/เลื่อน และไม่เลื่อนเมื่อผู้ใช้ตั้งค่าลดการเคลื่อนไหว
// สปริงตามชุด "Pagination dots" (designbookmark.com): แถบรูป 170/22 · ขอบหน้าของแคปซูล 520/34 · ขอบหลัง 140/18 (ค่าเดียวกับต้นแบบ)
function heroAuto() {
  clearInterval(window.__heroT); cancelAnimationFrame(window.__heroRaf);   // วาดหน้าใหม่ (ค่าเว็บเปลี่ยน) ต้องไม่ซ้อนตัวจับเวลา
  const box = document.querySelector('#heroSlides .slider'), tr = box && box.querySelector('.track');
  if (!tr || tr.children.length < 2) return;
  const dots = box.querySelector('.dots'), btns = [...dots.querySelectorAll('button')], n = btns.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = (x, k = 400, c = 30) => ({ x, v: 0, t: x, k, c });
  const tune = (q, k, c) => { q.k = k; q.c = reduce ? 2 * Math.sqrt(k) : c; };
  const step = (q, dt) => { q.v += (-q.k * (q.x - q.t) - q.c * q.v) * dt; q.x += q.v * dt; };
  const P = S(0, 170, 22), A = S(0), B = S(0); tune(P, 170, 22);
  dots.querySelector('.act')?.remove();
  const act = document.createElement('span'); act.className = 'act'; act.setAttribute('aria-hidden', 'true'); dots.append(act);
  let cur = 0, raf = 0, prev = 0, ready = false, moving = false, last = 0;

  const centre = i => btns[i].offsetLeft + btns[i].offsetWidth / 2;
  function render() {
    act.style.transform = `translateX(${A.x.toFixed(2)}px)`;
    act.style.width = Math.max(8, B.x - A.x).toFixed(2) + 'px';
    if (moving) tr.scrollLeft = P.x * tr.clientWidth;
  }
  function frame(now) {
    const dt = Math.max(0, Math.min((now - prev) / 1000, 1 / 30)); prev = now;
    for (let k = 0; k < 4; k++) [P, A, B].forEach(q => step(q, dt / 4));
    const done = (q, e, ev) => Math.abs(q.x - q.t) < e && Math.abs(q.v) < ev;
    if (done(P, .0005, .01) && done(A, .05, .5) && done(B, .05, .5)) {
      [P, A, B].forEach(q => { q.x = q.t; q.v = 0; }); render(); moving = false; box.classList.remove('springing'); raf = 0; return;
    }
    render(); window.__heroRaf = raf = requestAnimationFrame(frame);
  }
  const run = () => { if (!raf) { prev = performance.now(); window.__heroRaf = raf = requestAnimationFrame(frame); } };
  function go(i, strip = true) {
    const dir = i > cur ? 1 : -1; cur = i;
    if (strip) { P.t = i; moving = true; box.classList.add('springing'); }
    A.t = centre(i) - 10; B.t = centre(i) + 10;   // แคปซูลกว้าง 20 ครอบจุด 8px เหลือช่องว่างข้างละ 8px
    if (dir > 0) { tune(B, 520, 34); tune(A, 140, 18); } else { tune(A, 520, 34); tune(B, 140, 18); }
    run();
  }
  function init(tries = 0) {
    if (!btns[0].offsetWidth) { if (tries < 30) requestAnimationFrame(() => init(tries + 1)); return; }
    cur = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); P.x = P.t = cur;
    A.x = A.t = centre(cur) - 10; B.x = B.t = centre(cur) + 10; render(); ready = true;
  }
  init();

  const touch = () => { last = Date.now(); };
  // ผู้ใช้จับ/ปัดเอง: หยุดสปริงของแถบแล้วให้นิ้วคุมต่อ
  const grab = () => { touch(); if (moving) { moving = false; box.classList.remove('springing'); P.x = P.t = tr.scrollLeft / Math.max(1, tr.clientWidth); P.v = 0; } };
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(t => box.addEventListener(t, grab, { passive: true }));
  tr.addEventListener('scroll', () => {
    if (moving) return;
    P.x = P.t = tr.scrollLeft / Math.max(1, tr.clientWidth);
    const k = Math.round(P.x); if (ready && k !== cur && k >= 0 && k < n) go(k, false);
  }, { passive: true });
  dots.addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    e.stopPropagation(); touch(); if (ready) go(+b.dataset.go);
  });

  const sec = SITE.heroSec; let over = false;
  if (reduce || !(sec >= 1)) return;
  box.addEventListener('mouseenter', () => over = true); box.addEventListener('mouseleave', () => { over = false; touch(); });
  window.__heroT = setInterval(() => {
    if (!ready || over || document.hidden || box.contains(document.activeElement) || Date.now() - last < 8000) return;
    go((cur + 1) % n);
  }, sec * 1000);
}
