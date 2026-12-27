// การตอบสนองเล็ก ๆ ที่ใช้ร่วมกัน (โหลดก่อน staff.js และ track.js): ปุ่มกำลังทำงาน · ตัวเลขเด้ง · เลิกทำ · กดค้างเพื่อยืนยัน · ดึงลงเพื่อโหลดใหม่
//   ทุกอย่างมีทางเลือกที่ไม่ต้องใช้ท่าทาง และงดภาพเคลื่อนไหวเมื่อเครื่องตั้งลดการเคลื่อนไหว

// ปุ่มกำลังทำงาน: const end = busy(ปุ่ม, 'กำลังบันทึก') → end() คืนข้อความเดิม · end('สำเร็จ') แสดงเครื่องหมายถูก 2 วินาทีก่อนคืน
//   ปุ่มกว้างเท่าเดิมตลอด (วงหมุนแทนไอคอน) ปุ่มข้าง ๆ จึงไม่ขยับ · text = ข้อความสำหรับโปรแกรมอ่านหน้าจอ
function busy(b, text = 'กำลังบันทึก') {
  if (!b) return () => {};
  copiedEnd.get(b)?.();
  const was = b.innerHTML, at = document.activeElement === b; b.style.width = b.offsetWidth + 'px'; b.disabled = true; b.setAttribute('aria-busy', 'true');
  b.innerHTML = `<i class="spin"></i><span aria-hidden="true">${esc(b.textContent.trim())}</span><span class="sronly">${text}</span>`;
  return ok => {
    b.innerHTML = was; b.disabled = false; b.removeAttribute('aria-busy'); b.style.width = '';
    if (at && document.activeElement === document.body && b.offsetParent) b.focus({ preventScroll: true });
    if (ok && b.offsetParent) copied(b, ok);
  };
}
// ตัวเลขแจ้งเตือน: เด้ง 1 ครั้งเมื่อจำนวนเพิ่มขึ้น (ไม่เด้งตอนเปิดหน้า)
function setCount(el, n) {
  const was = el.dataset.n; el.hidden = !n; el.textContent = n; el.dataset.n = n;
  if (was !== undefined && n > +was && !calm()) el.animate([{ transform: 'none' }, { transform: 'scale(1.45)' }, { transform: 'scale(.92)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
}

// ลบแล้วกดเลิกทำได้: ทำจริงเมื่อข้อความหายไป (ชี้หรือโฟกัสที่ข้อความ = ยังไม่หาย) หรือเมื่อปิดหน้า
const undoPend = new Map();   // งานที่รอทำจริง
let byKey = false;   // การกดครั้งล่าสุดมาจากแป้นพิมพ์หรือโปรแกรมช่วยการเข้าถึง
addEventListener('click', e => { byKey = e.detail === 0; }, true);
async function undoFlush() { const l = [...undoPend.values()]; undoPend.clear(); await Promise.all(l.map(f => f())); }
addEventListener('pagehide', undoFlush);
function undoToast(msg, undo, commit) {
  const id = {}; let t;
  if (commit) undoPend.set(id, commit);
  t = toast(msg, 'info', 'undo', { label: 'เลิกทำ', ms: 8000, run() { undoPend.delete(id); undo(); } });
  if (byKey) t.querySelector('.toast-act').focus({ preventScroll: true });   // สั่งด้วยแป้นพิมพ์หรือโปรแกรมอ่านหน้าจอ: พาไปที่ปุ่มเลย และข้อความไม่หายขณะโฟกัสอยู่
  if (commit) { const iv = setInterval(() => { if (t.isConnected) return; clearInterval(iv); if (undoPend.delete(id)) commit(); }, 250); }
}

// กดค้างจนเต็มวงเพื่อยืนยัน (เรื่องที่ลบแล้วกู้คืนไม่ได้) · ค้างไม่ได้: กดหนึ่งครั้งแล้วกดอีกครั้ง · โปรแกรมช่วยการเข้าถึงสั่งกด = ยืนยันทันที
//   คืนฟังก์ชันถอดออก
const HOLD_MS = 900;
function holdBtn(b, done, hint) {
  const ctl = new AbortController(), on = (t, f) => b.addEventListener(t, f, { signal: ctl.signal }); let t = 0, hand = -1e9, first = 0, full = false;
  const stop = () => { clearTimeout(t); ctl.abort(); b.classList.remove('hold', 'holding'); };
  const yes = () => { stop(); done(); }, up = () => { clearTimeout(t); t = 0; full = false; b.classList.remove('holding'); };
  const down = then => { hand = performance.now(); if (t) return; b.classList.add('holding'); t = setTimeout(then, HOLD_MS); };
  const press = () => { const n = performance.now(); if (first && n - first > 700) return yes(); if (!first) { first = n; hint?.(); } };   // กดซ้ำเร็ว ๆ ไม่นับ
  b.classList.add('hold');
  on('pointerdown', e => { if (e.button === 0) down(yes); });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(x => on(x, up));
  on('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) down(() => { full = true; hint?.(true); }); } });   // ครบวงแล้วรอปล่อยปุ่ม ไม่ให้การกดค้างไปโดนปุ่มอื่นหลังกล่องปิด
  on('keyup', e => { if ((e.key === 'Enter' || e.key === ' ') && t) { e.preventDefault(); if (full) return yes(); up(); press(); } });
  on('click', e => { if (e.detail === 0 && performance.now() - hand > 1500) yes(); else press(); });
  on('contextmenu', e => e.preventDefault());
  return stop;
}

// ดึงลงเพื่อโหลดใหม่ (จอสัมผัส) · run = ฟังก์ชันโหลด · ok = ใช้ได้ตอนนี้หรือไม่ · มีปุ่มโหลดใหม่เป็นทางเลือกเสมอ
function pullRefresh(run, ok = () => true) {
  if (!matchMedia('(pointer: coarse)').matches || document.querySelector('.ptr')) return;
  const el = document.createElement('div'), GO = 64; let x0 = 0, y0 = null, pull = 0, busyNow = false;
  el.className = 'ptr'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = ic('refresh', 22); document.body.append(el);
  document.documentElement.classList.add('ptr-on');
  const put = n => { pull = n; el.style.transform = `translate(-50%, ${n - 56}px)`; el.style.opacity = Math.min(1, n / 40); el.firstElementChild.style.transform = `rotate(${n * 3}deg)`; el.classList.toggle('go', n >= GO); };
  const back = () => { y0 = null; el.classList.add('back'); put(0); };
  const inner = t => { for (let e = t; e && e !== document.body; e = e.parentElement) if (e.scrollTop > 0 || e.matches('.side, .bot, input, textarea, select, canvas, video')) return true; return false; };
  addEventListener('touchstart', e => {
    y0 = null; if (busyNow || e.touches.length !== 1 || scrollY > 0 || !ok() || document.querySelector('dialog[open]') || inner(e.target)) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; el.classList.remove('back');
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 === null) return;
    const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    if (e.touches.length > 1 || scrollY > 0 || (pull < 8 && Math.abs(dx) > Math.max(8, dy))) return back();
    put(Math.max(0, Math.min(88, (dy - 10) * .5)));
  }, { passive: true });
  const end = async () => {
    if (y0 === null) return; if (pull < GO) return back();
    y0 = null; busyNow = true; el.classList.add('back', 'run'); put(GO);
    try { await run(); copied(null, 'โหลดข้อมูลล่าสุดแล้ว'); } finally { el.classList.remove('run'); busyNow = false; back(); }
  };
  addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', () => { if (y0 !== null) back(); }, { passive: true });
}
