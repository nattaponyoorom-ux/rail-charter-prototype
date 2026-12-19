// หน้าแรก
boot('index.html', () => {
  $('#heroSlides').innerHTML = slider(heroList(), 'ภายในรถโดยสารจัดเฉพาะ', { zoom: false, cls: 'hero-slider' });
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

  $('#cars').innerHTML = shownCars().map(([c, i]) => carCard(c, i)).join('');
  const homePlaces = shownPlaces().slice(0, 4);
  $('#places').innerHTML = homePlaces.map(placeCard).join('');
  const pnote = $('.pnote'); if (pnote && typeof creditList === 'function') pnote.hidden = !creditList(homePlaces);   // หมายเหตุภาพ (ย่อ/ตัด + ลิงก์ไปเครดิตทั้งหมด) แสดงเมื่อมีรูปบนการ์ดอย่างน้อยหนึ่งใบ
});

// รูปหน้าแรกเลื่อนเองตามวินาทีที่ตั้งจากหลังบ้าน (SITE.heroSec · 0 = ไม่เลื่อน) · หยุดเมื่อชี้เมาส์/โฟกัส/แตะ (กลับมาเลื่อนหลังไม่ได้ใช้ 8 วินาที) · หยุดเมื่อแท็บถูกซ่อน · ไม่เลื่อนถ้าผู้ใช้ตั้งลดการเคลื่อนไหว
function heroAuto() {
  clearInterval(window.__heroT);   // วาดหน้าใหม่ (ค่าเว็บเปลี่ยน) ต้องไม่ซ้อนตัวจับเวลา
  const tr = document.querySelector('#heroSlides .track'), sec = SITE.heroSec;
  if (!tr || tr.children.length < 2 || !(sec >= 1) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = tr.closest('.slider'); let last = 0, over = false, paused = false;
  const pb = document.createElement('button');   // ปุ่มหยุดเลื่อน (WCAG 2.2.2) สำหรับผู้ใช้มือถือหรือผู้ที่อ่านช้า
  pb.type = 'button'; pb.className = 'hero-pause'; pb.textContent = 'หยุดเลื่อน'; pb.setAttribute('aria-pressed', 'false');
  pb.onclick = () => { paused = !paused; pb.textContent = paused ? 'เลื่อนต่อ' : 'หยุดเลื่อน'; pb.setAttribute('aria-pressed', String(paused)); };
  box.querySelector('.hero-pause')?.remove(); box.append(pb);
  const touch = () => { last = Date.now(); };
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(t => box.addEventListener(t, touch, { passive: true }));
  box.addEventListener('mouseenter', () => over = true); box.addEventListener('mouseleave', () => { over = false; touch(); });
  window.__heroT = setInterval(() => {
    if (paused || over || document.hidden || box.contains(document.activeElement) || Date.now() - last < 8000) return;
    const w = tr.clientWidth, n = tr.children.length, i = Math.round(tr.scrollLeft / w);
    tr.scrollTo({ left: ((i + 1) % n) * w, behavior: i + 1 >= n ? 'auto' : 'smooth' });
  }, sec * 1000);
}
