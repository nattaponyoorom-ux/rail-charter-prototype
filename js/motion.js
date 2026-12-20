// ไมโครอินเทอร์แอคชันหน้าลูกค้า: ข้อความลอยขึ้นตามการเลื่อน (scroll reveal) และปุ่มหลักดูดเข้าหาเมาส์เบา ๆ (magnetic)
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

  // ---------- ปุ่มหลักดูดเข้าหาเมาส์ (เฉพาะเมาส์ ไม่ใช้บนจอสัมผัส) ----------
  function magnetic() {
    if (still() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let busy = false, last = null;
    addEventListener('pointermove', e => {
      last = e; if (busy) return; busy = true;
      requestAnimationFrame(() => {
        busy = false;
        document.querySelectorAll('a.btn.cta, .hero .btn.grad').forEach(b => {
          if (!b.offsetParent) return;
          const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = last.clientX - cx, dy = last.clientY - cy;
          const near = Math.abs(dx) < r.width / 2 + 56 && Math.abs(dy) < r.height / 2 + 56 && !last.buttons;
          b.style.transform = near ? `translate(${(dx * .22).toFixed(1)}px, ${(dy * .3).toFixed(1)}px)` : '';
        });
      });
    }, { passive: true });
  }

  window.Micro = { reveal, magnetic };   // ให้ชุดทดสอบเรียกเอง
  const start = () => { magnetic(); setTimeout(reveal, 200); };
  document.readyState === 'complete' ? start() : addEventListener('load', start);
})();
