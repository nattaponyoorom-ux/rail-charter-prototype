// ทำงานใน <head> ก่อนหน้าแรกแสดง (ห้ามใส่ defer/async) · ไม่พึ่งไฟล์อื่น
(() => {
  const root = document.documentElement, get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  // ขนาดตัวอักษรและโหมดอ่านง่ายที่เลือกไว้: ตั้งก่อนวาด หน้าจึงไม่กระโดด (ค่าเดียวกับ zoomControl / easyControl ใน core.js)
  const z = Math.min(2, Math.max(0, Math.round(+get('charterZoom')) || 0));
  if (z && !document.querySelector('meta[name="robots"]')) root.style.fontSize = ['112.5%', '137.5%', '162.5%'][z];
  if (get('charterEasy') === '1') root.classList.add('easy');
  if (get('charterDemo') === '0') root.classList.add('nodemo');   // แถบแจ้งต้นแบบที่ปิดจากหลังบ้าน (siteName ใน core.js)
  // อังกฤษ/จีน: ขอไฟล์คำแปลล่วงหน้า (js/lang.js เป็นผู้ใช้)
  const q = new URLSearchParams(location.search).get('lang'), lang = ['th', 'en', 'zh'].includes(q) ? q : get('charterLang');
  if ((lang === 'en' || lang === 'zh') && !document.querySelector('meta[name="robots"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: document.currentScript.src.replace('head.js', 'lang-data.js') }));
  // เปลี่ยนหน้าแบบนุ่มนวล: กดย้อนกลับ = เลื่อนกลับทิศตรงข้าม · รีเฟรชหรือลดการเคลื่อนไหว = ไม่เล่น · เบราว์เซอร์ที่ไม่รองรับเปลี่ยนหน้าตามปกติ
  addEventListener('pagereveal', e => {
    const n = window.navigation && navigation.activation; if (!e.viewTransition || !n) return;
    const from = n.from ? n.from.index : -1, to = n.entry ? n.entry.index : -1;
    if (n.navigationType === 'traverse' && to < from) e.viewTransition.types?.add('back');
    e.viewTransition.ready.catch(() => {});   // การข้ามไม่ใช่ข้อผิดพลาด (ไม่ให้ guard.js ขึ้นกล่องเตือน)
    if (n.navigationType === 'reload' || window.NO_ANIM || root.classList.contains('easy') || matchMedia('(prefers-reduced-motion: reduce)').matches) e.viewTransition.skipTransition();
  });
})();
