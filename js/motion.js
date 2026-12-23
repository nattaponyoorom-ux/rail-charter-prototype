// ไมโครอินเทอร์แอคชันหน้าลูกค้า: ข้อความลอยขึ้นตามการเลื่อน (scroll reveal) 
// ปิดเองเมื่อผู้ใช้ตั้ง "ลดการเคลื่อนไหว" · เนื้อหาไม่ถูกซ่อนถ้าสคริปต์ไม่ทำงาน (ซ่อนเฉพาะส่วนที่อยู่ใต้จอ และแสดงเมื่อเลื่อนมาถึง)
(() => {
  const still = () => window.NO_ANIM || calm();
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
      setTimeout(() => { el.classList.remove('rv', 'in'); el.style.removeProperty('--rd'); }, 700);   // เล่นจบแล้วคืนสไตล์เดิม (hover ของการ์ดทำงานต่อ)
    }), { threshold: .1, rootMargin: '0px 0px -6% 0px' });
    list.forEach(e => {
      const sib = [...e.parentElement.children].filter(c => list.includes(c)), i = Math.max(0, sib.indexOf(e));
      e.style.setProperty('--rd', Math.min(i, 4) * 40 + 'ms'); e.classList.add('rv'); io.observe(e);
    });
    addEventListener('beforeprint', () => list.forEach(e => e.classList.add('in')));
  }

  // ---------- แถบแจ้งเมื่อไม่มีอินเทอร์เน็ต / กลับมาออนไลน์ (แจ้งอย่างเดียว ไม่บล็อกการใช้งาน) ----------
  function netBar() {
    let bar, t;
    const show = (txt, ok) => {
      clearTimeout(t);
      if (!bar) { bar = document.createElement('div'); bar.className = 'netbar'; bar.setAttribute('role', 'status'); document.body.append(bar); }
      bar.textContent = txt; bar.classList.toggle('ok', !!ok); bar.hidden = false;
      if (ok) t = setTimeout(() => { bar.hidden = true; }, 3000);
    };
    addEventListener('offline', () => show('ไม่มีสัญญาณอินเทอร์เน็ต ข้อมูลที่เห็นอาจไม่ล่าสุด และยังส่งคำขอไม่ได้', false));
    addEventListener('online', () => show('กลับมาออนไลน์แล้ว', true));
    if (navigator.onLine === false) show('ไม่มีสัญญาณอินเทอร์เน็ต ข้อมูลที่เห็นอาจไม่ล่าสุด และยังส่งคำขอไม่ได้', false);
  }
  // ---------- ปุ่มกลับขึ้นบน (หน้ายาว) ----------
  function backTop() {
    if (/staff/.test(page)) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'backtop'; b.hidden = true; b.setAttribute('aria-label', 'กลับขึ้นบนสุดของหน้า');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    b.onclick = () => window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
    document.body.append(b);
    let tick = false;
    const upd = () => { tick = false; b.hidden = !(scrollY > Math.max(700, innerHeight * 1.2)); };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  }

  // ---------- โหลดหน้าถัดไปล่วงหน้าเมื่อชี้หรือแตะลิงก์ (เฉพาะไฟล์หน้า ไม่รันสคริปต์ จึงไม่นับผู้เข้าชมเพิ่ม) ----------
  function prefetch() {
    if (/staff/.test(page) || navigator.connection?.saveData) return;
    const done = new Set([page]);
    const go = e => {
      const a = e.target.closest?.('a[href]'); if (!a || a.origin !== location.origin) return;
      const f = a.pathname.split('/').pop(); if (!/^(index|cars|places|info|about|quote|track)\.html$/.test(f) || done.has(f)) return;
      done.add(f); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.pathname; document.head.append(l);
    };
    document.addEventListener('pointerover', go, { passive: true }); document.addEventListener('touchstart', go, { passive: true });
  }

  window.Micro = { reveal };   // ให้ชุดทดสอบเรียกเอง
  const start = () => { setTimeout(reveal, 200); netBar(); backTop(); prefetch(); };
  document.readyState === 'complete' ? start() : addEventListener('load', start);
})();
