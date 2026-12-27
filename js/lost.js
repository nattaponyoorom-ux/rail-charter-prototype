// หน้า 404: ใช้ชื่อเว็บไซต์ที่ตั้งจากหลังบ้าน (จำไว้ในเครื่องโดย siteName ใน core.js) · ไม่พึ่งไฟล์อื่น
(() => {
  let name = ''; try { name = (localStorage.getItem('charterBrand') || '').slice(0, 40); } catch {}
  if (name) document.querySelector('[data-brand]').textContent = name;
})();
