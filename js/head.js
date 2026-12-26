// ทำงานใน <head> ก่อนหน้าแรกแสดง (ห้ามใส่ defer/async) · ไม่พึ่งไฟล์อื่น
(() => {
  const root = document.documentElement, get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  // ขนาดตัวอักษรที่เลือกไว้: ตั้งก่อนวาด หน้าจึงไม่กระโดด (สูตรเดียวกับ textSize ใน core.js)
  let z = +get('charterZoom') || 0; z = Math.min(140, Math.max(90, Math.round(([100, 120, 140][z] || z) / 10) * 10 || 100));
  if (z !== 100 && !document.querySelector('meta[name="robots"]')) root.style.fontSize = z * 1.125 + '%';
  if (get('charterDemo') === '0') root.classList.add('nodemo');   // แถบแจ้งต้นแบบที่ปิดจากหลังบ้าน (siteName ใน core.js)
  if (get('charterFoot') === 'box') root.classList.add('footcard');   // ท้ายเว็บแบบกล่องที่เลือกจากหลังบ้าน (siteName ใน core.js)
  // อังกฤษ/จีน: ขอไฟล์คำแปลล่วงหน้า (js/lang.js เป็นผู้ใช้)
  const q = new URLSearchParams(location.search).get('lang'), lang = ['th', 'en', 'zh'].includes(q) ? q : get('charterLang');
  if ((lang === 'en' || lang === 'zh') && !document.querySelector('meta[name="robots"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: document.currentScript.src.replace('head.js', 'lang-data.js') }));
  // เปลี่ยนหน้าแบบนุ่มนวล: กดย้อนกลับ = เลื่อนกลับทิศตรงข้าม · รีเฟรชหรือลดการเคลื่อนไหว = ไม่เล่น · เบราว์เซอร์ที่ไม่รองรับเปลี่ยนหน้าตามปกติ
  addEventListener('pagereveal', e => {
    const n = window.navigation && navigation.activation; if (!e.viewTransition || !n) return;
    const from = n.from ? n.from.index : -1, to = n.entry ? n.entry.index : -1;
    if (n.navigationType === 'traverse' && to < from) e.viewTransition.types?.add('back');
    e.viewTransition.ready.catch(() => {});   // การข้ามไม่ใช่ข้อผิดพลาด (ไม่ให้ guard.js ขึ้นกล่องเตือน)
    if (n.navigationType === 'reload' || window.NO_ANIM || matchMedia('(prefers-reduced-motion: reduce)').matches) e.viewTransition.skipTransition();
  });
})();
