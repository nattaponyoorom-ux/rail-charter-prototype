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

// รูปหน้าแรกเลื่อนเองทุก 5 วินาที · หยุดเมื่อชี้เมาส์/โฟกัส/แตะ (กลับมาเลื่อนหลังไม่ได้ใช้ 8 วินาที) · หยุดเมื่อแท็บถูกซ่อน · ไม่เลื่อนถ้าผู้ใช้ตั้งลดการเคลื่อนไหว
function heroAuto() {
  const tr = document.querySelector('#heroSlides .track');
  if (!tr || tr.children.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = tr.closest('.slider'); let last = 0, over = false;
  const touch = () => { last = Date.now(); };
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(t => box.addEventListener(t, touch, { passive: true }));
  box.addEventListener('mouseenter', () => over = true); box.addEventListener('mouseleave', () => { over = false; touch(); });
  setInterval(() => {
    if (over || document.hidden || box.contains(document.activeElement) || Date.now() - last < 8000) return;
    const w = tr.clientWidth, n = tr.children.length, i = Math.round(tr.scrollLeft / w);
    tr.scrollTo({ left: ((i + 1) % n) * w, behavior: i + 1 >= n ? 'auto' : 'smooth' });
  }, 5000);
}
