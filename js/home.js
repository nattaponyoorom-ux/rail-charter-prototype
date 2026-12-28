// หน้าแรก
// หัวเว็บ: ข้อความและรูปตั้งได้จากหลังบ้าน (ข้อความหน้าเว็บไซต์ → ข้อความบนภาพหน้าแรก) · ไม่ได้ตั้งรูป = Royal Blossom
//   จำค่าล่าสุดไว้ในเครื่อง เพื่อไม่ให้ข้อความเดิมแวบขึ้นก่อนระหว่างรอฐานข้อมูล
const HERO_KEY = 'charterHero';
// คำอธิบายเริ่มต้นเมื่อเปิดขั้นตอนออนไลน์ (ข้อความที่เจ้าหน้าที่แก้เองใช้ตามที่แก้)
const heroNow = () => ONLINE.on && HERO.lead === HERO_DEFAULT.lead ? { ...HERO, lead: HERO.lead.replace('ก่อนเดินทางมาติดต่อ', 'และดำเนินการต่อในเว็บไซต์ได้') } : HERO;
function heroDraw(h = heroNow(), own = SITE.heroes?.[0]) {
  const title = heroTitle(h), h1 = $('.hero h1'), lead = $('.hero .lead'), bg = $('#heroBg'), src = own ? imgUrl(own) : HERO_DEFAULT.img;
  if (h1.dataset.t !== title) { h1.dataset.t = title; h1.innerHTML = title; }
  if (lead.dataset.t !== h.lead) { lead.dataset.t = h.lead; lead.textContent = h.lead; }
  lead.hidden = !h.lead;
  if (bg.getAttribute('src') !== src) bg.src = src;
  $('.hero-cap').hidden = !!own;
}
let heroCached = false;
try { const c = JSON.parse(localStorage.getItem(HERO_KEY)), h = cleanHero(c); if (h) heroCached = true, heroDraw(h, okImg(c.img) ? c.img : ''); } catch {}
boot('index.html', () => {
  if (lastSync.source !== 'sberr' || !heroCached) heroDraw();   // ติดต่อฐานข้อมูลไม่ได้: คงหัวเว็บที่จำไว้ ไม่เปลี่ยนกลับเป็นค่าเริ่มต้น
  if (lastSync.source !== 'sberr') try { localStorage.setItem(HERO_KEY, JSON.stringify({ ...heroNow(), img: SITE.heroes?.[0] || '' })); } catch {}
  $('#heroStats').innerHTML = heroStats();
  $$('[data-ht]').forEach(e => { const t = homeText(e.dataset.ht); if ((e.dataset.t ?? HOME_FIELDS.find(f => f[0] === e.dataset.ht)[3]) !== t) { e.dataset.t = t; e.textContent = t; } });   // ข้อความที่แก้จากหลังบ้าน

  // เมนูลัดแบบเบนโต
  const tile = ([h, i, t, d], cls = '') => `<a class="tile ${cls}" href="${h}"><span class="ib">${ic(i)}</span><b>${t}</b><small>${d}</small></a>`;
  $('#bento').innerHTML =
    `<a class="tile big" href="quote.html"><span class="ib">${ic('check', 30)}</span><b>ตรวจคิวและราคา</b>
      <small>${esc(homeText('big'))}</small>
      <span class="btn go" style="background:#fff;color:var(--ink);border-color:#fff">เลือกวันและปลายทาง ${ic('arrow')}</span></a>` +
    tile(MENU.service[0]) + tile(MENU.plan[0]) + tile(MENU.service[2]) + tile(MENU.plan[1]) + tile(MENU.plan[2]) + tile(MENU.info[0]) +
    tile(['about.html', 'book', 'เกี่ยวกับโครงงาน', 'ที่มา ความสอดคล้องกับยุทธศาสตร์องค์กร และหลักการออกแบบ'], 'dark');

  const allCars = shownCars();   // หน้าแรกแสดง 3 ประเภทแรก ที่เหลือดูที่หน้าประเภทรถ
  $('.look3d').hidden = !allCars.some(([, i]) => i === 4);   // หลังบ้านปิดรถ Royal Blossom = ไม่แสดงปุ่ม 3 มิติ เหมือนหน้าประเภทรถ
  $('#cars').innerHTML = allCars.slice(0, 3).map(([c, i]) => carCard(c, i)).join('') || `<p class="muted">ขณะนี้ยังไม่มีรถเปิดให้เช่า สอบถามได้ที่ ${officeTel()}</p>`;
  revHome();
  $('#moreCars span').textContent = allCars.length > 3 ? `ดูรถทั้งหมด ${allCars.length} ประเภท` : 'ดูรถทั้งหมด';
  const homePlaces = shownPlaces().slice(0, 4);
  $('#places').innerHTML = homePlaces.map(p => placeCard(p)).join('');
  const pnote = $('.pnote'); if (pnote && typeof creditList === 'function') pnote.hidden = !creditList(homePlaces);   // หมายเหตุภาพ (ย่อ/ตัด + ลิงก์ไปเครดิตทั้งหมด) แสดงเมื่อมีรูปบนการ์ดอย่างน้อยหนึ่งใบ
});
