// ตัวนับจำนวนผู้เดินทาง (Number stepper) — ใช้ในหน้า quote.html
// การเคลื่อนไหวและค่าสปริงเหมือนต้นแบบ designbookmark.com/motion/number-stepper:
//   ตัวเลขใหม่ไหลเข้าจากด้านล่าง (ลดลง = จากด้านบน) ตัวเก่าไหลออกอีกทาง  สปริง roll = ความแข็ง 260 หน่วง 24
//   ชนขอบ (ต่ำสุด/สูงสุด) ปุ่มสะบัดไปด้านข้าง ตัวเลขขยับตาม  สปริงปุ่ม = 600/14  สปริงตัวเลข = 500/16
// ช่อง <input name="people"> ยังเป็นตัวเก็บค่าจริง (พิมพ์ตัวเลขเองได้ ฟอร์มและตัวตรวจเดิมทำงานเหมือนเดิม)
// ปุ่ม + − กดค้างเพื่อเปลี่ยนเร็ว · ถ้าเปิด "ลดการเคลื่อนไหว" ในเครื่อง จะเปลี่ยนตัวเลขทันทีโดยไม่มีแอนิเมชัน
(() => {
  const box = document.getElementById('stp');
  if (!box) return;
  const form = box.closest('form'), input = form.elements.namedItem('people');
  const minus = document.getElementById('stpMinus'), plus = document.getElementById('stpPlus');
  const num = document.getElementById('stpNum'), na = document.getElementById('stpA'), nb = document.getElementById('stpB');
  const live = document.getElementById('stpLive');
  const MIN = 1, MAX = 999;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- สปริง ----------
  const S = (k, c) => ({ x: 0, v: 0, k, c });
  const R = S(260, 24), KM = S(600, 14), KP = S(600, 14), NN = S(500, 16);
  const step = (s, dt) => { s.v += (-s.k * s.x - s.c * s.v) * dt; s.x += s.v * dt; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let dir = 1, raf = 0, last = 0;

  function render() {
    const r = R.x;
    na.style.transform = `translateY(${(dir * r * 100).toFixed(2)}%)`;
    na.style.opacity = clamp(1 - Math.abs(r), 0, 1).toFixed(3);
    nb.style.transform = `translateY(${((r - 1) * dir * 100).toFixed(2)}%)`;
    nb.style.opacity = clamp(r, 0, 1).toFixed(3);
    minus.style.transform = `translateX(${(KM.x * .06).toFixed(2)}px)`;
    plus.style.transform = `translateX(${(KP.x * .06).toFixed(2)}px)`;
    num.style.transform = `translateX(${(NN.x * .04).toFixed(2)}px)`;
  }
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    for (let i = 0; i < 4; i++) [R, KM, KP, NN].forEach(s => step(s, dt / 4));
    render();
    if ([R, KM, KP, NN].some(s => Math.abs(s.x) > .001 || Math.abs(s.v) > .01)) { raf = requestAnimationFrame(tick); return; }
    raf = 0;
    [R, KM, KP, NN].forEach(s => { s.x = 0; s.v = 0; });
    render();
    num.classList.remove('rolling');
  }
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  // ---------- ค่า ----------
  const cur = () => { const n = parseInt(input.value, 10); return n >= MIN ? n : null; };
  function sync() {
    const c = cur();
    minus.setAttribute('aria-disabled', c == null || c <= MIN ? 'true' : 'false');
    plus.setAttribute('aria-disabled', c != null && c >= MAX ? 'true' : 'false');
  }
  const announce = c => { live.textContent = c == null ? 'ยังไม่ระบุจำนวนผู้เดินทาง' : `ผู้เดินทางประมาณ ${c} คน`; };

  // d = ทิศทาง (+1/−1), amt = ครั้งละกี่คน · คืน true ถ้าเปลี่ยนค่าได้
  function change(d, amt = 1) {
    const c = cur();
    let nv = c == null ? (d > 0 ? MIN : null) : c + d * amt;
    if (nv != null) nv = clamp(nv, MIN, MAX);
    if (nv == null || nv === c) {                       // ชนขอบ: ปุ่มสะบัด ตัวเลขขยับเล็กน้อย
      if (!reduce) { (d < 0 ? KM : KP).v = 300 * d; NN.v = 160 * d; run(); }
      return false;
    }
    nb.textContent = c == null ? '' : c; na.textContent = nv; dir = d;
    input.value = nv;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (!reduce) { R.x = 1; R.v = 0; num.classList.add('rolling'); run(); }
    sync(); announce(nv);
    return true;
  }

  // ---------- ปุ่ม: แตะครั้งเดียว หรือกดค้างให้เปลี่ยนเร็วขึ้นเรื่อย ๆ ----------
  function bind(btn, d) {
    let t1 = 0, t2 = 0, n = 0;
    const stop = () => { clearTimeout(t1); clearInterval(t2); t1 = t2 = 0; };
    btn.addEventListener('pointerdown', e => {
      if (e.button) return;
      stop(); n = 0;
      if (!change(d)) return;
      t1 = setTimeout(() => {
        t2 = setInterval(() => {
          n++;
          if (!change(d, n > 16 ? 10 : n > 8 ? 5 : 1)) stop();
        }, 110);
      }, 420);
    });
    ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(ev => btn.addEventListener(ev, stop));
    btn.addEventListener('click', e => { if (e.detail === 0) change(d); });   // คีย์บอร์ด (Enter / เว้นวรรค)
    btn.addEventListener('contextmenu', e => e.preventDefault());              // กดค้างบนมือถือไม่ให้ขึ้นเมนู
  }
  bind(minus, -1); bind(plus, 1);

  input.addEventListener('input', sync);
  form.addEventListener('reset', () => setTimeout(() => { sync(); announce(null); }, 0));
  sync();
})();
