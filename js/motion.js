// ไมโครอินเทอร์แอคชันหน้าลูกค้า: ข้อความลอยขึ้นตามการเลื่อน (scroll reveal) 
// ปิดเองเมื่อผู้ใช้ตั้ง "ลดการเคลื่อนไหว" · เนื้อหาไม่ถูกซ่อนถ้าสคริปต์ไม่ทำงาน (ซ่อนเฉพาะส่วนที่อยู่ใต้จอ และแสดงเมื่อเลื่อนมาถึง)
(() => {
  const still = () => window.NO_ANIM || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = (location.pathname.split('/').pop() || 'index.html');
  const TARGETS = 'main .section-head, main .bento > *, main .steps > *, main .grid > *, main .band, main .note, main .place, main .fleet > *';

  // ---------- เลื่อนแล้วค่อย ๆ ลอยขึ้นมา (เฉพาะหน้าข้อมูล ไม่ใช้กับหน้ากรอกฟอร์ม/ติดตาม/หลังบ้าน) ----------
  function reveal() {
    if (still() || !('IntersectionObserver' in window) || /quote|track|staff/.test(page)) return;
    const vh = innerHeight, list = [...document.querySelectorAll(TARGETS)]
      .filter(e => !e.closest('.rv, [hidden]') && e.getBoundingClientRect().top > vh * .95 && e.offsetParent);
    if (!list.length) return;
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target; io.unobserve(el); el.classList.add('in');
      setTimeout(() => { el.classList.remove('rv', 'in'); el.style.removeProperty('--rd'); }, 1100);   // เล่นจบแล้วคืนสไตล์เดิม (hover ของการ์ดทำงานต่อ)
    }), { threshold: .1, rootMargin: '0px 0px -6% 0px' });
    list.forEach(e => {
      const sib = [...e.parentElement.children].filter(c => list.includes(c)), i = Math.max(0, sib.indexOf(e));
      e.style.setProperty('--rd', Math.min(i, 5) * 70 + 'ms'); e.classList.add('rv'); io.observe(e);
    });
    addEventListener('beforeprint', () => list.forEach(e => e.classList.add('in')));
  }

  window.Micro = { reveal };   // ให้ชุดทดสอบเรียกเอง
  const start = () => setTimeout(reveal, 200);
  document.readyState === 'complete' ? start() : addEventListener('load', start);
})();
