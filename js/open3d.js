// ปุ่ม "ดูแบบ 3 มิติ" (data-open3d): โหลดโมเดลเมื่อกดเท่านั้น ปิดกล่องแล้วคืนหน่วยความจำ
(() => {
  const d = document.getElementById('box3d');
  const box = d.querySelector('.box3d-view');
  let p = null;
  const end = () => { if (p) p.close(); p = null; };
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-open3d]')) return;
    end(); d.showModal(); d.style.setProperty('--t3-top', d.querySelector('.box3d-head').offsetHeight - 1 + 'px');
    if (window.train3d) p = train3d(box); else box.textContent = 'โหลดส่วนแสดง 3 มิติไม่สำเร็จ กรุณาโหลดหน้านี้ใหม่แล้วลองอีกครั้ง';
  });
  d.querySelector('.box3d-close').addEventListener('click', () => d.close());
  d.addEventListener('close', () => {
    if (document.activeElement === document.body || d.contains(document.activeElement)) document.querySelector('[data-open3d]')?.focus({ preventScroll: true });      // รายการรถถูกวาดใหม่ระหว่างเปิดกล่อง ปุ่มเดิมจึงหายไป
    setTimeout(() => { if (!d.open) end(); }, 200);   // รอกล่องจางหายก่อน กล่องจึงไม่ยุบให้เห็น
  });
})();
