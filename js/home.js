// หน้าแรก
boot('index.html', () => {
  $('#heroImg').src = imgUrl(SITE.hero);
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
