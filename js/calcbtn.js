// ปุ่ม "ตรวจคิวและราคา": หดเป็นวงกลมหมุนตอนตรวจ แล้วขยายเป็นแถบสีเขียวพร้อมเครื่องหมายถูกที่ลากเส้นเอง
// ดัดแปลงจากคอมโพเนนต์ "Loading to success" (designbookmark.com) · ค่าสปริงใช้ชุดเดิม (ความแข็ง / การหน่วง)
//   ความกว้าง 300/22 · ข้อความ 400/30 · วงหมุน 300/28 · แถบสำเร็จ 220/20 · สีเขียว 200/30 · เครื่องหมายถูก 120/20
// ลำดับเวลาใช้ setTimeout (ไม่พึ่ง rAF) จึงไม่ค้างแม้แท็บอยู่เบื้องหลัง · สปริงวาดด้วย rAF เฉพาะตอนเล่น
window.CalcBtn = (() => {
  const S = (x, k, c) => ({ x, v: 0, t: x, k, c });
  const step = (s, dt) => { const a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt; s.x += s.v * dt; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let busy = false;

  // เล่นภาพเคลื่อนไหวบนปุ่ม แล้วคืนค่าเมื่อจบ (resolve เสมอ ไม่ reject)
  async function play(btn, { load = 900, hold = 850 } = {}) {
    if (busy || !btn || !btn.offsetParent || window.NO_CALC_ANIM || reduce()) return;
    busy = true;
    const txt = btn.querySelector('.cb-txt'), spin = btn.querySelector('.cb-spin'), done = btn.querySelector('.cb-done'), tick = btn.querySelector('.cb-tick');
    const full = btn.offsetWidth, h = btn.offsetHeight, okW = Math.min(full, 240), r0 = parseFloat(getComputedStyle(btn).borderRadius) || 16;
    const W = S(full, 300, 22), T = S(1, 400, 30), P = S(0, 300, 28), D = S(0, 220, 20), G = S(0, 200, 30), K = S(0, 120, 20);
    const len = 22; tick.style.strokeDasharray = len;
    btn.style.height = h + 'px'; btn.style.flex = '0 0 auto'; btn.style.pointerEvents = 'none';
    btn.setAttribute('aria-busy', 'true'); btn.setAttribute('aria-label', 'กำลังตรวจคิวและราคา');
    const springs = [W, T, P, D, G, K];
    let rot = 0, last = performance.now(), alive = true;
    const base = getComputedStyle(btn).backgroundColor;
    function draw() {
      btn.style.width = W.x.toFixed(2) + 'px';
      const g = clamp(G.x, 0, 1), sh = clamp((full - W.x) / (full * .5), 0, 1);
      btn.style.borderRadius = (r0 + (h / 2 - r0) * sh).toFixed(2) + 'px';
      btn.style.backgroundColor = g > .01 ? `color-mix(in srgb, var(--ok) ${(g * 100).toFixed(1)}%, ${base})` : '';
      txt.style.opacity = clamp(T.x, 0, 1).toFixed(3);
      txt.style.transform = `translateY(${((1 - T.x) * 14).toFixed(2)}px)`;
      spin.style.opacity = clamp(P.x, 0, 1).toFixed(3);
      spin.style.transform = `rotate(${rot % 360}deg) scale(${(.6 + .4 * clamp(P.x, 0, 1.2)).toFixed(3)})`;
      done.style.opacity = clamp(D.x, 0, 1).toFixed(3);
      done.style.transform = `translateY(${((1 - D.x) * 12).toFixed(2)}px)`;
      tick.style.strokeDashoffset = (len * (1 - clamp(K.x, 0, 1))).toFixed(2);
    }
    function frame(now) {
      if (!alive) return;
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now; rot += dt * 360 * 1.4;
      for (let i = 0; i < 4; i++) springs.forEach(s => step(s, dt / 4));
      draw(); requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    try {
      // 1) หดเป็นวงกลม + หมุน
      T.t = 0; W.t = h; P.t = 1;
      await wait(load);
      // 2) ขยายเป็นแถบเขียว + ลากเครื่องหมายถูก
      P.t = 0; W.t = okW; G.t = 1; D.t = 1; setTimeout(() => { K.t = 1; }, 150);
      btn.setAttribute('aria-label', 'พบผลแล้ว');
      await wait(hold);
    } finally {
      alive = false;
      ['width', 'height', 'flex', 'borderRadius', 'backgroundColor', 'pointerEvents'].forEach(p => btn.style[p] = '');
      [txt, spin, done, tick].forEach(e => { e.style.opacity = ''; e.style.transform = ''; e.style.strokeDashoffset = ''; });
      btn.removeAttribute('aria-busy'); btn.removeAttribute('aria-label');
      busy = false;
    }
  }
  return { play };
})();
