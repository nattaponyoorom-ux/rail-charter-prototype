// ปุ่มส่งแบบ "กำลังทำงาน → สำเร็จ" (หน้าเข้าสู่ระบบเจ้าหน้าที่) · ปุ่มหุบเป็นวงกลมหมุน แล้วกางเป็นปุ่มเขียวพร้อมเครื่องหมายถูก
//   แนวทางจาก designbookmark.com/motion/loading-success · ค่าสปริง (ความแข็ง แรงหน่วง) ตรงกับต้นแบบ
//   ใช้: const b = okButton(ปุ่ม) → b.load() · await b.done() · b.reset()   ปุ่มต้องมี class okbtn, ข้อความใน .okb-t และ data-ok = ข้อความเมื่อสำเร็จ
const OK_HOLD = 1100;   // เวลาแสดงผลสำเร็จก่อนไปต่อ (มิลลิวินาที)
function okButton(btn) {
  if (btn.okb) return btn.okb;
  btn.insertAdjacentHTML('beforeend', '<span class="okb-g" aria-hidden="true"></span><span class="okb-s" aria-hidden="true"></span><span class="okb-d" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><b></b></span>');
  const [txt, green, spin, done] = ['t', 'g', 's', 'd'].map(k => btn.querySelector('.okb-' + k)), tick = done.querySelector('path'), LEN = 22;
  done.lastChild.textContent = btn.dataset.ok || 'สำเร็จ'; tick.style.strokeDasharray = LEN;
  const S = (x, k, c) => ({ x, v: 0, t: x, k, c }), lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const W = S(0, 300, 22), T = S(1, 400, 30), P = S(0, 300, 28), D = S(0, 220, 20), G = S(0, 200, 30), K = S(0, 120, 20), all = [W, T, P, D, G, K];
  let raf = 0, last = 0, rot = 0, full = 0, h = 0, r0 = 0, tickT = 0;
  const still = () => window.NO_ANIM || calm() || matchMedia('(forced-colors: active)').matches;   // โหมดสีคมชัดของระบบ: ใช้ข้อความ วงกลมหมุนมองไม่เห็น
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  // ปุ่มของเรากว้างกว่าต้นแบบ (168 → 56) ระยะเด้งเกินจึงย่อให้เท่าต้นแบบ ไม่ให้วงกลมแฟบหรือปุ่มล้นขอบจอ
  const width = () => { const f = Math.min(1, 112 / Math.max(1, full - h)); return W.x < h ? h - (h - W.x) * f : W.x > full ? full + (W.x - full) * f : W.x; };
  function paint() {
    btn.style.width = width().toFixed(2) + 'px';
    btn.style.borderRadius = (r0 + (h / 2 - r0) * (1 - lim(T.x, 0, 1))).toFixed(2) + 'px';
    green.style.opacity = lim(G.x, 0, 1).toFixed(3);
    txt.style.opacity = lim(T.x, 0, 1).toFixed(3); txt.style.transform = `translateY(${((1 - T.x) * 14).toFixed(2)}px)`;
    spin.style.opacity = lim(P.x, 0, 1).toFixed(3); spin.style.transform = `rotate(${rot % 360}deg) scale(${(.6 + .4 * lim(P.x, 0, 1.2)).toFixed(3)})`;
    done.style.opacity = lim(D.x, 0, 1).toFixed(3); done.style.transform = `translateY(${((1 - D.x) * 12).toFixed(2)}px)`;
    tick.style.strokeDashoffset = (LEN * (1 - lim(K.x, 0, 1))).toFixed(2);
  }
  function rest() {   // กลับเป็นปุ่มปกติ ไม่ทิ้งขนาดที่คำนวณไว้ (จอหมุนหรือเปลี่ยนขนาดตัวอักษรได้)
    stop(); clearTimeout(tickT); btn.classList.remove('on', 'calm', 'ok');
    all.forEach(s => { s.v = 0; s.x = s.t = s === T ? 1 : 0; });
    [btn, txt, green, spin, done].forEach(e => e.removeAttribute('style'));
  }
  function loop(now) {
    const dt = Math.min((now - (last || now - 16)) / 1000, 1 / 30) / 4; last = now;
    for (let i = 0; i < 4; i++) { rot += dt * 504; all.forEach(s => { s.v += (-s.k * (s.x - s.t) - s.c * s.v) * dt; s.x += s.v * dt; }); }
    paint();
    if (P.t || all.some(s => Math.abs(s.x - s.t) > (s === W ? .3 : .003) || Math.abs(s.v) > (s === W ? 3 : .03))) raf = requestAnimationFrame(loop);
    else { raf = 0; if (T.t) rest(); }
  }
  const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
  return btn.okb = {
    load() {
      btn.setAttribute('aria-busy', 'true'); txt.dataset.wait = btn.dataset.wait || '';
      if (still()) { rest(); btn.classList.add('on', 'calm'); return; }
      if (!btn.classList.contains('on')) { full = btn.offsetWidth; h = parseFloat(getComputedStyle(btn).height); r0 = parseFloat(getComputedStyle(btn).borderTopLeftRadius) || 0; W.x = full; btn.style.height = h + 'px'; btn.classList.add('on'); }
      T.t = 0; W.t = h; P.t = 1; D.t = G.t = K.t = 0; run();
    },
    done() {   // รอด้วย setTimeout ไม่ใช่เฟรมภาพ: แท็บที่อยู่เบื้องหลังไม่วาดเฟรม แต่ต้องเข้าระบบได้
      btn.classList.add('ok');
      if (btn.classList.contains('on') && !btn.classList.contains('calm')) {
        P.t = 0; G.t = D.t = 1; W.t = Math.min(full, Math.ceil(done.scrollWidth) + 48); tickT = setTimeout(() => { K.t = 1; run(); }, 150); run();
      }
      return new Promise(r => setTimeout(r, OK_HOLD));
    },
    reset() {
      btn.removeAttribute('aria-busy');
      if (!btn.classList.contains('on')) return;
      if (!btn.offsetParent || btn.classList.contains('calm')) return rest();
      clearTimeout(tickT); full = btn.parentElement.clientWidth; T.t = 1; W.t = full; P.t = D.t = G.t = K.t = 0; btn.classList.remove('ok'); run();
    },
  };
}
