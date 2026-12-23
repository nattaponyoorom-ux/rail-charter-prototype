// ทำงานใน <head> ก่อนหน้าแรกแสดง (ห้ามใส่ defer/async) · ไม่พึ่งไฟล์อื่น
(() => {
  const root = document.documentElement, get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  // ขนาดตัวอักษรและโหมดอ่านง่ายที่เลือกไว้: ตั้งก่อนวาด หน้าจึงไม่กระโดด (ค่าเดียวกับ zoomControl / easyControl ใน core.js)
  const z = Math.min(2, Math.max(0, Math.round(+get('charterZoom')) || 0));
  if (z && !document.querySelector('meta[name="robots"]')) root.style.fontSize = ['112.5%', '137.5%', '162.5%'][z];
  if (get('charterEasy') === '1') root.classList.add('easy');
  // เปลี่ยนหน้าแบบนุ่มนวล: กดย้อนกลับ = เลื่อนกลับทิศตรงข้าม · รีเฟรชหรือลดการเคลื่อนไหว = ไม่เล่น · เบราว์เซอร์ที่ไม่รองรับเปลี่ยนหน้าตามปกติ
  addEventListener('pagereveal', e => {
    const n = window.navigation && navigation.activation; if (!e.viewTransition || !n) return;
    const from = n.from ? n.from.index : -1, to = n.entry ? n.entry.index : -1;
    if (n.navigationType === 'traverse' && to < from) e.viewTransition.types?.add('back');
    if (n.navigationType === 'reload' || window.NO_ANIM || root.classList.contains('easy') || matchMedia('(prefers-reduced-motion: reduce)').matches) e.viewTransition.skipTransition();
  });
})();
