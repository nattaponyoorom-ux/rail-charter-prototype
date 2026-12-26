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
    addEventListener('offline', () => show('ไม่มีสัญญาณอินเทอร์เน็ต ข้อมูลที่แสดงอาจไม่เป็นปัจจุบัน และยังไม่สามารถส่งคำขอได้', false));
    addEventListener('online', () => show('เชื่อมต่ออินเทอร์เน็ตได้แล้ว', true));
    if (navigator.onLine === false) show('ไม่มีสัญญาณอินเทอร์เน็ต ข้อมูลที่แสดงอาจไม่เป็นปัจจุบัน และยังไม่สามารถส่งคำขอได้', false);
  }
  // ---------- ปุ่มกลับขึ้นบน (หน้ายาว) ----------
  function backTop() {
    if (/staff/.test(page)) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'backtop'; b.hidden = true; b.setAttribute('aria-label', 'กลับไปด้านบนสุดของหน้า');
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

  // ---------- แถบหัวข้อของหน้ายาว (ประเภทรถ เงื่อนไข): ติดใต้หัวเว็บ บอกส่วนที่กำลังดู และเลื่อนชิปนั้นมากลางแถบ ----------
  function rail() {
    const r = document.querySelector('.jump.rail'); if (!r) return;
    const nav = document.querySelector('.nav-wrap'); let tick = false, lock = 0, RAIL0 = matchMedia('(max-width: 560px)').matches ? 74 : 152, railPad = RAIL0;
    const links = () => [...r.querySelectorAll('a[href^="#"]')].map(a => [a, document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(([, el]) => el && el.offsetParent);
    const mark = a => {
      if (a.getAttribute('aria-current') === 'true') return;
      r.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true');
      if (r.scrollWidth > r.clientWidth) r.scrollTo({ left: a.offsetLeft - (r.clientWidth - a.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
    };
    const upd = () => {
      tick = false;
      const top = nav && getComputedStyle(nav).position === 'sticky' ? nav.offsetHeight : 0; r.style.setProperty('--railtop', top + 'px');
      const pad = top + r.offsetHeight + 2; if (pad !== railPad) document.documentElement.style.setProperty('--railpad', (railPad = pad) + 'px');   // ตัวอักษรใหญ่ = แถบสูงขึ้น หัวข้อต้องไม่ถูกบัง
      r.classList.toggle('more', r.scrollLeft + r.clientWidth < r.scrollWidth - 4);
      if (Date.now() < lock) return;
      const line = getComputedStyle(r).position === 'sticky' ? railPad + 40 : 40;   // ส่วนล่าสุดที่หัวเรื่องผ่านใต้แถบแล้ว · ส่วนที่ติดจอตลอด (ข้อมูลติดต่อบนจอใหญ่) ไม่นับ
      const on = links().filter(([, el]) => getComputedStyle(el.parentElement).position !== 'sticky').map(([a, el]) => [a, el.getBoundingClientRect().top]).filter(([, y]) => y <= line).sort((x, y) => y[1] - x[1])[0];
      if (on) mark(on[0]); else r.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current'));
    };
    const later = () => { if (!tick) { tick = true; setTimeout(upd, 60); } };
    r.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) { lock = Date.now() + 900; mark(a); setTimeout(later, 950); } });
    r.addEventListener('scroll', later, { passive: true }); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);
    new MutationObserver(later).observe(r, { childList: true });
    const ro = new ResizeObserver(later); ro.observe(r); if (nav) ro.observe(nav);
    upd();
    if (railPad !== RAIL0 && location.hash.length > 1 && getComputedStyle(r).position === 'sticky') document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });   // เปิดจากลิงก์หัวข้อขณะใช้ตัวอักษรใหญ่
  }

  // ---------- หน้าแรกบนมือถือ: เลื่อนลงแล้วภาพจางเข้าพื้นน้ำเงิน ข้อความจางที่ขอบบน และพื้นน้ำเงินจางขึ้นเข้าหาสีหน้าเว็บ (.hero.fx ใน style.css) ----------
  function heroFade() {
    const h = document.querySelector('.home .hero'), t = h && h.querySelector('.hero-in'), pic = h && h.querySelector('.herobg'); if (!t || !pic) return;
    const phone = matchMedia('(max-width: 560px)'), lim = n => Math.min(1, Math.max(0, n)); let tick = false, top = 0, end = 0, inTop = 0, ph = 1;
    const draw = () => {
      tick = false; const on = phone.matches && !still(); h.classList.toggle('fx', on); if (!on) return;
      const y = scrollY, out = lim(((y + innerHeight - end) / innerHeight - .2) / .6), ease = out * out * (3 - 2 * out);
      h.style.setProperty('--pic', (1 - lim((y - top) / ph) * .9).toFixed(3));
      h.style.setProperty('--up', Math.round(y - inTop) + 'px');
      h.style.setProperty('--fade', Math.round(ease * 460) + 'px');
    };
    const size = () => { const r = h.getBoundingClientRect(), y = scrollY; top = r.top + y; end = r.bottom + y; inTop = t.getBoundingClientRect().top + y; ph = pic.offsetHeight || 1; draw(); };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener('resize', size); new ResizeObserver(size).observe(document.body); size();
  }

  window.Micro = { reveal };   // ให้ชุดทดสอบเรียกเอง
  const start = () => { setTimeout(reveal, 200); heroFade(); netBar(); backTop(); prefetch(); rail(); };
  document.readyState === 'complete' ? start() : addEventListener('load', start);
})();
