// =====================================================================
//  กันหน้าว่างแบบเงียบ ๆ: ถ้าหน้าเริ่มทำงานไม่สำเร็จ (ไฟล์โหลดไม่ครบ หรือเบราว์เซอร์ใช้ไฟล์รุ่นเก่าปนกับรุ่นใหม่
//  หลังเว็บเพิ่งอัปเดต) ปฏิทินและรายการสถานีจะไม่ขึ้น → แสดงข้อความและปุ่ม "โหลดใหม่" ที่ดึงไฟล์ใหม่โดยไม่ใช้ที่จำไว้
//  ต้องโหลดก่อนไฟล์อื่น และไม่พึ่งโค้ดหรือ CSS จากไฟล์อื่น · core.js และ staff.js เรียก appReady() เมื่อวาดหน้าเสร็จ
// =====================================================================
(() => {
  let ready = false, box = null, why = '';
  window.appReady = () => { ready = true; if (box) box.remove(); };

  async function hardReload(btn) {
    btn.disabled = true; btn.textContent = 'กำลังโหลด…';
    const files = [location.href, ...[...document.querySelectorAll('script[src], link[rel="stylesheet"]')].map(x => x.src || x.href)]
      .filter(u => u.startsWith(location.origin + '/'));
    await Promise.all(files.map(u => fetch(u, { cache: 'reload' }).catch(() => {})));
    location.reload();
  }
  function show() {
    if (ready || box || !document.body) return;
    box = document.createElement('div');
    box.className = 'loadfail';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;top:12px;left:12px;right:12px;z-index:10000;max-width:640px;margin:0 auto;padding:14px 16px;'
      + 'background:#FDECEC;color:#7F1D1D;border:2px solid #B91C1C;border-radius:14px;box-shadow:0 12px 30px #0003;font-size:1rem';
    box.innerHTML = '<b>หน้านี้โหลดไม่สมบูรณ์</b> ปฏิทินหรือรายการสถานีอาจไม่แสดง มักเกิดขึ้นเมื่อเว็บไซต์เพิ่งได้รับการปรับปรุง '
      + '<button type="button" style="margin:8px 0 0;display:block;padding:10px 18px;border:0;border-radius:10px;background:#B91C1C;color:#fff;font-weight: 600;font-size:1rem;cursor:pointer">โหลดใหม่</button>'
      + '<small style="display:block;margin-top:6px;opacity:.75"></small>';
    box.querySelector('small').textContent = why ? 'หากโหลดใหม่แล้วยังพบปัญหา โปรดส่งภาพข้อความนี้ให้ผู้ดูแลเว็บไซต์: ' + why : '';
    box.querySelector('button').onclick = e => hardReload(e.currentTarget);
    document.body.append(box);
  }
  const later = (ms, msg) => { why = why || String(msg || '').slice(0, 160); setTimeout(show, ms); };

  // ไฟล์ของเว็บ (js/) โหลดไม่ได้ หรือโค้ดของเว็บผิดพลาดระหว่างเริ่มหน้า
  addEventListener('error', e => {
    const src = e.filename || (e.target && e.target.src) || '';
    if (/\/js\//.test(src)) later(500, e.message || 'โหลดไฟล์ไม่ได้ ' + src.split('/').pop());
  }, true);
  addEventListener('unhandledrejection', e => later(1500, e.reason && e.reason.message || e.reason));
  // เริ่มไม่เสร็จภายใน 40 วินาที (การรอฐานข้อมูลของแต่ละขั้นจำกัดเวลาไว้ 12 วินาที)
  addEventListener('load', () => later(40000, ''));
})();
