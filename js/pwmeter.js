// มาตรวัดความแข็งแรงของรหัสผ่าน (Password strength) — ใช้ในหลังบ้านตอนเพิ่มเจ้าหน้าที่และตั้งรหัสผ่าน
// การเคลื่อนไหวและค่าสปริงเหมือนต้นแบบ designbookmark.com/motion/password-strength:
//   แถบ 4 ช่องเต็มทีละช่องด้วยสปริง 260/24 เริ่มห่างกันช่องละ 0.06 วินาที สีไล่ แดง ส้ม ทอง เขียว
//   คำบอกระดับเลื่อนขึ้นเล็กน้อย 300/24 · รูปตา: เส้นขีดวาดเข้า-ออกและตาดำหด/ขยาย 300/24
// ใส่ data-meter ที่ <input> แล้วมาตรวัดขึ้นใต้ช่องเอง · ค่าที่เปลี่ยนด้วยโค้ดให้ส่งเหตุการณ์ input
// ให้คะแนนจากความยาวเป็นหลัก (แนวทาง NIST SP 800-63B-4) ไม่บังคับตัวใหญ่ ตัวเลข หรือสัญลักษณ์ · ขั้นต่ำที่บันทึกได้ 15 ตัวอักษร (pwProblem ใน staff.js และฐานข้อมูล)
// ถ้าเปิด "ลดการเคลื่อนไหว" ในเครื่อง สปริงจะหน่วงเต็มที่ (ไม่เด้ง)
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = (x, k, c) => ({ x, v: 0, t: x, k, c: reduce ? 2 * Math.sqrt(k) : c });
  const step = (s, dt) => { s.v += (-s.k * (s.x - s.t) - s.c * s.v) * dt; s.x += s.v * dt; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const still = s => Math.abs(s.x - s.t) < .002 && Math.abs(s.v) < .02;

  // วงวาดเดียวใช้ร่วมกันทุกชิ้น หยุดเองเมื่อทุกสปริงนิ่ง
  const parts = new Set(); let raf = 0, prev = 0;
  function loop(now) {
    const dt = Math.min((now - prev) / 1000, 1 / 30); prev = now;
    for (const p of parts) {
      p.wait = p.wait.filter(w => (w.t -= dt) > 0 || (w.f(), false));
      for (let i = 0; i < 4; i++) p.springs.forEach(s => step(s, dt / 4));
      if (!p.wait.length && p.springs.every(still)) { p.springs.forEach(s => { s.x = s.t; s.v = 0; }); parts.delete(p); }
      p.draw();
    }
    raf = parts.size ? requestAnimationFrame(loop) : 0;
  }
  const wake = p => { parts.add(p); if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };

  // ---------- ให้คะแนน 0–4 และบอกสิ่งที่ควรเพิ่ม ----------
  const WORDS = ['สั้นเกินไป', 'คาดเดาง่าย', 'พอใช้', 'ดี', 'แข็งแรง'];
  const MIN = 15, EASY = /password|passw0rd|qwerty|asdf|zxcv|iloveyou|letmein|welcome|admin|12345|11111|00000|รหัสผ่าน|charter|railway|รถไฟ/gi;
  // เดาง่าย: ตัดคำที่คนใช้บ่อย ลำดับ และตัวซ้ำออกแล้วเหลือตัวอักษรไม่ซ้ำกันน้อยกว่า 5 ตัว
  const common = p => /^[\d\s]+$/.test(p) || new Set([...p.replace(EASY, '').toLowerCase()].filter(c => /[\p{L}\p{N}]/u.test(c))).size < 5;
  function rate(p, code = '') {
    const n = [...p].length, id = code.trim().toLowerCase();
    if (n < MIN) return [0, n ? `เพิ่มอีก ${MIN - n} ตัวอักษร` : `อย่างน้อย ${MIN} ตัวอักษร ใช้วลีที่จำได้ 3–4 คำ`];
    if (new TextEncoder().encode(p).length > 72) return [1, 'ยาวเกินไป กรุณาลดความยาว'];   // ฐานข้อมูลรับไม่เกิน 72 ไบต์ (อักษรไทยตัวละ 3)
    if (common(p)) return [1, 'คาดเดาง่าย กรุณาใช้คำอื่นที่ไม่ใช่ลำดับหรือคำทั่วไป'];
    if (id.length >= 3 && p.toLowerCase().includes(id)) return [1, 'ห้ามใช้รหัสพนักงานเป็นรหัสผ่าน'];
    return n >= 20 ? [4, 'ใช้รหัสผ่านนี้ได้'] : n >= 17 ? [3, 'ใช้ได้ · ยาว 20 ตัวอักษรขึ้นไปจะแข็งแรงขึ้น'] : [2, 'ใช้ได้ · เพิ่มอีกหนึ่งคำจะแข็งแรงขึ้น'];
  }

  let seq = 0;
  function attach(inp) {
    const box = document.createElement('div'), id = 'pwm' + (++seq);
    box.className = 'pwm';
    box.innerHTML = `<div class="pwm-bars" aria-hidden="true">${'<i><b></b></i>'.repeat(4)}</div><p class="pwm-foot" id="${id}" role="status"><b class="pwm-word"></b><span class="pwm-tip"></span></p>`;
    inp.closest('.pw').after(box);
    inp.setAttribute('aria-describedby', [inp.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
    const bars = [...box.querySelectorAll('.pwm-bars b')], word = box.querySelector('.pwm-word'), tip = box.querySelector('.pwm-tip');
    const B = bars.map(() => S(0, 260, 24)), W = S(1, 300, 24);
    const code = () => (inp.dataset.code && document.querySelector(inp.dataset.code)?.value) || inp.dataset.avoid || '';
    let score = -1;
    const p = { springs: [...B, W], wait: [], draw() {
      bars.forEach((b, i) => { b.style.width = (clamp(B[i].x, 0, 1) * 100).toFixed(2) + '%'; });
      const w = clamp(W.x, 0, 1); word.style.opacity = w.toFixed(3); word.style.transform = `translateY(${((1 - w) * 6).toFixed(2)}px)`;
    } };
    function update() {
      const [s, t] = rate(inp.value, code());
      if (tip.textContent !== t) tip.textContent = t;
      const text = inp.value ? WORDS[s] : '';
      if (s === score && word.textContent === text) return;
      score = s; box.dataset.score = s;
      p.wait = B.map((b, i) => ({ t: i * .06, f: () => { b.t = i < s ? 1 : 0; } }));
      if (word.textContent !== text) { word.textContent = text; W.x = 0; W.v = 0; W.t = 1; }
      wake(p);
    }
    inp.addEventListener('input', update);
    if (inp.dataset.code) document.querySelector(inp.dataset.code)?.addEventListener('input', update);
    update();
  }

  // ---------- รูปตาแสดง/ซ่อนรหัสผ่าน ----------
  const LEN = 22, eyes = new WeakMap();
  function eye(btn, shown) {
    let e = eyes.get(btn);
    if (!e) {
      btn.innerHTML = '<svg class="pwm-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/><path class="slash" d="M4.5 4.5l15 15"/></svg>';
      const slash = btn.querySelector('.slash'), pupil = btn.querySelector('circle'), E = S(shown ? 1 : 0, 300, 24);
      slash.style.strokeDasharray = LEN; pupil.style.transformOrigin = '12px 12px';
      e = { springs: [E], wait: [], E, draw() { const x = clamp(E.x, 0, 1); slash.style.strokeDashoffset = (LEN * x).toFixed(2); pupil.style.transform = `scale(${(.5 + .5 * x).toFixed(3)})`; } };
      eyes.set(btn, e); e.draw();
    }
    e.E.t = shown ? 1 : 0; wake(e);
  }

  document.querySelectorAll('.pwtoggle').forEach(b => eye(b, false));
  document.querySelectorAll('input[data-meter]').forEach(attach);
  window.PwMeter = { rate, eye, common };
})();
