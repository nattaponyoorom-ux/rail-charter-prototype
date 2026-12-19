// ดาวให้คะแนน: ดาวสว่างไล่ทีละดวงจนถึงดวงที่ชี้ แต่ละดวงเด้งตอนสว่าง และคำใต้ดาวเลื่อนขึ้นลงตามคะแนน
// ดัดแปลงจากคอมโพเนนต์ "Star rating" (designbookmark.com) · ค่าสปริงเดิม (ความแข็ง / การหน่วง)
//   สีเติมดาว 300/24 · เด้ง 520/13 (เริ่มที่ .7 ความเร็ว 7) · แถบคำ 260/22 · ดาวสว่างไล่ห่างกัน 0.05 วินาที
// ตัวเลือกจริงยังเป็น input radio ของฟอร์ม (คีย์บอร์ด โปรแกรมอ่านหน้าจอ และการส่งค่าทำงานตามปกติ)
// วนวาดด้วย requestAnimationFrame เฉพาะตอนมีอะไรกำลังขยับ แล้วหยุดเอง
window.StarRating = (() => {
  const S = (x, k, c) => ({ x, v: 0, t: x, k, c });
  const step = (s, dt) => { s.v += (-s.k * (s.x - s.t) - s.c * s.v) * dt; s.x += s.v * dt; };
  const rest = s => Math.abs(s.x - s.t) < .0008 && Math.abs(s.v) < .01;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z"/></svg>';
  const ROW = 24;   // ความสูงของแถวคำ (px) ต้องตรงกับ CSS .rword b

  // fs = <fieldset class="rstars"> ที่มี label > input[type=radio] + span.star และ span.rword · words = คำของคะแนน 1..5 · hint = คำก่อนเลือก
  function attach(fs, words, hint) {
    const labels = [...fs.querySelectorAll('label')], inputs = labels.map(l => l.querySelector('input'));
    const word = fs.querySelector('.rword'); if (!labels.length || !word) return;
    const R = reduce(), sp = (k, c) => [k, R ? 2 * Math.sqrt(k) : c];   // ลดการเคลื่อนไหว: หน่วงเต็มที่ ไม่เด้ง
    const st = labels.map(() => ({ f: S(0, ...sp(300, 24)), p: S(1, ...sp(520, 13)), lit: false, tm: 0 }));
    const Wd = S(0, ...sp(260, 22));
    word.innerHTML = `<span class="col"><b>${hint}</b>${words.map(w => `<b>${w}</b>`).join('')}</span>`;
    const col = word.firstChild;
    labels.forEach(l => { const s = l.querySelector('.star'); if (s) s.innerHTML = STAR; });
    let rating = inputs.findIndex(i => i.checked) + 1, raf = 0, last = 0;

    function light(n) {
      Wd.t = n;
      st.forEach((s, i) => {
        const on = i < n;
        if (on === s.lit) return;
        s.lit = on; clearTimeout(s.tm);
        const go = () => { s.f.t = s.lit ? 1 : 0; if (s.lit && !R) { s.p.x = .7; s.p.v = 7; } run(); };
        if (on && !R) s.tm = setTimeout(go, i * 50); else go();
      });
      run();
    }
    function draw() {
      st.forEach((s, i) => {
        const f = clamp(s.f.x, 0, 1), sv = labels[i].querySelector('svg');
        labels[i].style.color = f > .01 ? `color-mix(in srgb, var(--star-on) ${(f * 100).toFixed(1)}%, var(--star-off))` : '';
        if (sv) sv.style.transform = `scale(${s.p.x.toFixed(4)})`;
      });
      col.style.transform = `translateY(${(-ROW * Wd.x).toFixed(2)}px)`;
    }
    function frame(now) {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      for (let i = 0; i < 4; i++) { st.forEach(s => { step(s.f, dt / 4); step(s.p, dt / 4); }); step(Wd, dt / 4); }
      if (st.every(s => rest(s.f) && rest(s.p)) && rest(Wd)) {   // นิ่งแล้ว: ตั้งค่าสุดท้ายตรง ๆ แล้วเลิกวน
        st.forEach(s => { s.f.x = s.f.t; s.p.x = 1; s.f.v = s.p.v = 0; }); Wd.x = Wd.t; Wd.v = 0; draw(); return;
      }
      draw(); raf = requestAnimationFrame(frame);
    }
    function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    labels.forEach((l, i) => l.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') light(i + 1); }));
    fs.addEventListener('pointerleave', () => light(rating));
    fs.addEventListener('change', e => { const i = inputs.indexOf(e.target); if (i < 0) return; rating = i + 1; light(rating); });
    if (rating) light(rating);
  }
  return { attach };
})();
