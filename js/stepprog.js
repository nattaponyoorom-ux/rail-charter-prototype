// แถบบอกขั้นตอนการจอง (Step progress) — ใช้ในหน้า quote.html
// การเคลื่อนไหวและค่าสปริงเหมือนต้นแบบ designbookmark.com/motion/step-progress:
//   เส้นเขียวยาวตามขั้นปัจจุบันด้วยสปริง 160/22 · ขั้นที่เสร็จแล้วเต็มสีเขียว 260/24 แล้วเครื่องหมายถูกวาดตัวเอง 140/20
//   ขั้นปัจจุบันเด้งขึ้นเล็กน้อย 500/14 และเปลี่ยนเป็นสีเข้ม 300/26
// <ol id="progress"> ยังเป็นตัวบอกขั้นตอนจริง (อ่านออกเสียงได้ แปลภาษาได้) quote.js สั่งผ่าน window.stepGo(n)
// ถ้าเปิด "ลดการเคลื่อนไหว" ในเครื่อง สปริงจะหน่วงเต็มที่ (ไม่เด้ง ไม่เกิน)
(() => {
  const ol = document.getElementById('progress');
  if (!ol) return;
  const lis = [...ol.children], N = lis.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = (x, k, c) => ({ x, v: 0, t: x, k, c: reduce ? 2 * Math.sqrt(k) : c });
  const step = (s, dt) => { s.v += (-s.k * (s.x - s.t) - s.c * s.v) * dt; s.x += s.v * dt; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const wrap = document.createElement('div'); wrap.className = 'sp';
  wrap.innerHTML = '<div class="sp-track" aria-hidden="true"><span class="sp-bar"></span><div class="sp-dots"></div></div>';
  ol.before(wrap); wrap.append(ol);
  const bar = wrap.querySelector('.sp-bar'), dotsEl = wrap.querySelector('.sp-dots');
  const steps = lis.map((li, i) => {
    const pct = (i / (N - 1) * 100) + '%';
    const d = document.createElement('span'); d.className = 'sp-dot'; d.style.left = pct;
    const num = document.createElement('b'); num.textContent = i + 1; d.append(num);
    d.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');
    const path = d.querySelector('path'); path.style.strokeDasharray = 22;
    dotsEl.append(d); li.style.left = pct;
    return { d, num, path, f: S(0, 260, 24), c: S(0, 140, 20), p: S(1, 500, 14), on: S(0, 300, 26) };
  });
  const L = S(0, 160, 22);
  let cur = -1, raf = 0, prev = 0;

  function render() {
    bar.style.width = (clamp(L.x, 0, 1) * 100).toFixed(3) + '%';
    steps.forEach(s => {
      const f = clamp(s.f.x, 0, 1), o = clamp(s.on.x, 0, 1);
      s.d.style.background = f > .01 ? `color-mix(in srgb, var(--ok) ${(f * 100).toFixed(1)}%, #fff)` : o > .01 ? `color-mix(in srgb, var(--dark) ${(o * 100).toFixed(1)}%, #fff)` : '';
      s.d.style.boxShadow = f > .01 || o > .01 ? 'none' : '';
      s.d.style.color = o > .5 ? '#fff' : '';
      s.num.style.opacity = (1 - f).toFixed(3);
      s.path.style.strokeDashoffset = (22 * (1 - clamp(s.c.x, 0, 1))).toFixed(2);
      s.d.style.transform = `scale(${s.p.x.toFixed(4)})`;
    });
  }
  const all = () => [L, ...steps.flatMap(s => [s.f, s.c, s.p, s.on])];
  function frame(now) {
    const dt = Math.max(0, Math.min((now - prev) / 1000, 1 / 30)); prev = now;
    for (let k = 0; k < 4; k++) all().forEach(s => step(s, dt / 4));
    if (all().every(s => Math.abs(s.x - s.t) < .0005 && Math.abs(s.v) < .01)) { all().forEach(s => { s.x = s.t; s.v = 0; }); render(); raf = 0; return; }
    render(); raf = requestAnimationFrame(frame);
  }
  const run = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(frame); } };

  window.stepGo = i => {
    i = clamp(i, 0, N - 1); if (i === cur) return;
    const first = cur < 0; cur = i;
    L.t = i / (N - 1);
    steps.forEach((s, k) => {
      const done = k < i || (i === N - 1 && k === N - 1);
      s.f.t = done ? 1 : 0;
      s.on.t = k === i && !done ? 1 : 0;
      if (done) setTimeout(() => { if (cur === i) { s.c.t = 1; run(); } }, 120); else s.c.t = 0;
    });
    if (first) { all().forEach(s => { s.x = s.t; s.v = 0; }); steps[0].p.x = steps[0].p.t = 1; render(); return; }
    if (!reduce) { steps[i].p.x = .7; steps[i].p.v = 6; }
    run();
  };
  window.stepGo(Math.max(0, lis.findIndex(li => li.getAttribute('aria-current') === 'step')));
})();
