// หน้าตรวจคิวและราคา
boot('quote.html', () => {
  const f = $('#f');
  const first = firstBookable();
  $('#first').textContent = thDate(iso(first));
  $('#lead').textContent = RULES.leadWorkdays;
  $('#phone').textContent = 'โทร ' + SITE.phone;

  f.car.innerHTML = shownCars().map(([c, i]) => `<option value="${i}">${esc(c.group)} ${esc(c.name)}</option>`).join('');
  const zoneOpts = z => shownDests().filter(([d]) => d.zone === z).map(([d, i]) => `<option value="${i}">${esc(DEST[i])}</option>`).join('');
  f.dest.innerHTML = ['near', 'far'].map(z => { const o = zoneOpts(z); return o ? `<optgroup label="${z === 'near' ? 'ระยะใกล้' : 'ระยะไกล'}">${o}</optgroup>` : ''; }).join('');
  f.date.min = iso(first);
  const params = new URLSearchParams(location.search);
  const pick = (sel, v) => { if (v != null && [...sel.options].some(o => o.value === v)) sel.value = v; };   // ค่าที่ไม่มีในรายการ (เช่น รถที่ซ่อน) ไม่เลือก
  pick(f.car, params.get('car'));
  pick(f.dest, params.get('dest'));

  // ---------- ปฏิทินรถว่างรายเดือน ----------
  let calView = new Date(first); calView.setDate(1);
  function availCal() {
    const car = +f.car.value, C = CARS[car]; if (!C) return;
    $('#calCar').textContent = `${C.group} ${C.name} · ให้เช่าได้ ${C.cap} ${C.unit} ต่อวัน`;
    $('#calMonth').textContent = calView.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
    const ym = iso(calView).slice(0, 7), days = new Date(calView.getFullYear(), calView.getMonth() + 1, 0).getDate();
    let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(calView.getDay());
    for (let d = 1; d <= days; d++) {
      const day = `${ym}-${String(d).padStart(2, '0')}`, dt = toDate(day), left = free(car, day);
      const [cls, txt] = dt < first ? ['past', 'จองไม่ทัน'] : left > 0 ? ['free', `ว่าง ${left}`] : ['full', 'เต็ม'];
      g += `<button type="button" class="aday ${cls} ${isWeekend(day) ? 'we' : ''} ${f.date.value === day ? 'sel' : ''}" data-day="${day}" ${cls === 'free' ? '' : 'disabled'}
        aria-label="${thDate(day)} ${txt}"><b>${d}</b><span>${txt}</span></button>`;
    }
    $('#acal').innerHTML = g;
    $('#calPrev').disabled = calView <= new Date(today().getFullYear(), today().getMonth(), 1);
  }
  $('#calPrev').onclick = () => { calView.setMonth(calView.getMonth() - 1); availCal(); };
  $('#calNext').onclick = () => { calView.setMonth(calView.getMonth() + 1); availCal(); };
  $('#acal').onclick = e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    f.date.value = b.dataset.day; clear(); availCal();
    f.date.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.date.focus();
    toast('เลือกวันที่ ' + thDate(b.dataset.day) + ' แล้ว');
  };
  f.car.addEventListener('change', availCal);
  f.date.addEventListener('change', () => { if (f.date.value) { calView = toDate(f.date.value); calView.setDate(1); } availCal(); });
  availCal();

  const say = (html, cls = '') => {
    const icon = cls === 'ok' ? 'ok' : cls === 'bad' ? 'alert' : 'help';
    $('#msg').innerHTML = html ? `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>` : '';
  };
  const clear = () => { say(''); $('#result').innerHTML = ''; };

  f.who.onchange = () => {
    const ex = f.who.value === 'exempt';
    $('#exempt').hidden = !ex;
    $('#calc').disabled = ex;
  };
  f.addEventListener('input', clear);

  // วันที่ว่างใกล้เคียง (สูงสุด 3 วัน)
  function nearbyFree(car, date) {
    const out = [];
    for (let k = 1; k <= 60 && out.length < 3; k++)
      for (const d of [addDays(toDate(date), k), addDays(toDate(date), -k)])
        if (d >= first && free(car, iso(d)) > 0 && out.length < 3) out.push(iso(d));
    return out.sort();
  }

  f.onsubmit = async e => {
    e.preventDefault();
    clear();
    const v = Object.fromEntries(new FormData(f));
    const car = +v.car, dest = +v.dest, trip = +v.trip;

    if (v.who === 'exempt') return;
    if (!v.name.trim()) return say('กรุณากรอกชื่อผู้ติดต่อ', 'bad'), f.name.focus();
    if (!v.phone || !f.phone.checkValidity()) return say('กรุณากรอกเบอร์โทรศัพท์ 9–10 หลัก', 'bad'), f.phone.focus();
    if (!v.date) return say('กรุณาเลือกวันเดินทาง', 'bad'), f.date.focus();
    if (toDate(v.date) < first) return say(`ต้องยื่นล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการ วันแรกที่เลือกได้คือ <b>${thDate(iso(first))}</b>`, 'bad');

    const C = CARS[car];
    if (!C || C.hidden) return say('กรุณาเลือกกลุ่มรถ', 'bad'), f.car.focus();
    if (!DESTS[dest] || DESTS[dest].hidden) return say('กรุณาเลือกปลายทาง', 'bad'), f.dest.focus();
    if (!startPrice(C)) return say(`<b>${esc(C.name)}</b> ยังไม่มีตารางอัตราในเว็บ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร ${esc(SITE.phone)}
      <br><span class="small">ดูวันที่รถว่างได้จากปฏิทินด้านล่าง</span>`, 'bad');
    const price = priceOf(car, dest, v.date, trip);
    if (price == null) return say('รถกลุ่มนี้ยังไม่มีอัตราสำหรับปลายทางที่เลือก กรุณาเลือกปลายทางอื่น หรือติดต่อเจ้าหน้าที่', 'bad');

    say('กำลังตรวจคิวล่าสุด…');
    showSync(await syncAll());               // ดึงคิวล่าสุดก่อนตอบ
    const left = free(car, v.date);
    if (left <= 0) {
      const alt = nearbyFree(car, v.date);
      return say(`<b>เต็ม</b> ${CARS[car].name} วันที่ ${thDate(v.date)} ไม่ว่างแล้ว ไม่ต้องเดินทางมาติดต่อ<br>
        ${alt.length ? 'วันที่ว่างใกล้เคียง: ' + alt.map(d => `<button type="button" class="btn small soft" data-date="${d}">${thDate(d)}</button>`).join(' ') : 'กรุณาเลือกกลุ่มรถอื่น'}`, 'bad');
    }
    say(`<b>ว่าง</b> เหลือ ${left} จาก ${C.cap} ${esc(C.unit)} ในวันที่ ${thDate(v.date)}
      <span class="small muted">(ตรวจเมื่อ ${nowText()})</span>
      ${C.seats && +v.people > C.seats ? `<br><b>หมายเหตุ:</b> ผู้เดินทาง ${+v.people} คน มากกว่าที่นั่ง ${C.seats} ที่ต่อ${esc(C.unit)} อาจต้องเช่าเพิ่ม กรุณาสอบถามเจ้าหน้าที่` : ''}`, 'ok');
    availCal();

    showQuote({
      ref: newRef(), made: nowText(), st: null,
      who: v.who, name: v.name.trim(), org: v.org.trim(), phone: v.phone.trim(), people: +v.people || 0,
      car, dest, trip, date: v.date, price, rateVersion: SITE.rateVersion,
    });
  };

  $('#msg').onclick = e => {
    const d = e.target.closest('[data-date]')?.dataset.date;
    if (d) { f.date.value = d; f.requestSubmit(); }
  };

  function showQuote(q) {
    const sent = q.st != null;
    $('#result').innerHTML = `<div class="split" style="margin-top:20px">
      <div id="quoteBox">${quoteHTML(q)}</div>
      <div>${sent ? sendBox(q) : `<div class="card"><h3>ส่งคำขอ</h3><p class="muted">ตรวจข้อมูลให้ถูกต้องก่อนส่ง ระบบจะสร้างลิงก์และ QR สำหรับส่งให้เจ้าหน้าที่</p>
        <button class="btn grad" id="send">${ic('send')} ส่งคำขอให้เจ้าหน้าที่</button></div>`}</div>
    </div>
    ${sent ? `<details class="card" style="margin-top:20px"><summary><b>${ic('file')} ร่างหนังสือขอเช่า (พิมพ์แล้วลงนาม)</b></summary>
      <div id="letterBox" style="margin-top:16px">${letterHTML(q)}</div>
      <div class="actions"><button class="btn line" id="printLetter">${ic('print')} พิมพ์หนังสือ</button></div></details>` : ''}`;
    if (!sent) {
      $('#send').onclick = () => {
        q.st = 0;
        q.log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
        save([...load().filter(x => x.ref !== q.ref), q]);
        showQuote(q);
        say(`<b>สร้างคำขอแล้ว</b> เลขอ้างอิง <b>${q.ref}</b> ขั้นต่อไป: ส่งลิงก์หรือแสดง QR ให้เจ้าหน้าที่ เพื่อบันทึกเข้าคิว`, 'ok');
      };
      return;
    }
    drawQR($('#quoteBox .qr'), trackLink(q.ref));
    drawQR($('#sendQR'), importLink(q), 200);
    $('#printQuote').onclick = () => printEl($('#quoteBox .quote'));
    $('#printLetter').onclick = () => printEl($('#letterBox .letter'));
    $('#copy').onclick = async () => {
      try { await navigator.clipboard.writeText(importLink(q)); toast('คัดลอกลิงก์แล้ว'); }
      catch { prompt('คัดลอกลิงก์นี้', importLink(q)); }
    };
  }

  function sendBox(q) {
    const text = `ขอเช่ารถโดยสารจัดเฉพาะ เลขอ้างอิง ${q.ref}\n${importLink(q)}`;
    return `<div class="card">
      <h3>ส่งให้เจ้าหน้าที่</h3>
      <div class="sendbox"><div class="qr" id="sendQR"></div>
        <div><p class="small">ให้เจ้าหน้าที่สแกน QR นี้ หรือส่งลิงก์ทาง LINE / อีเมล เจ้าหน้าที่จะบันทึกเข้าคิวและยืนยัน</p>
        <div class="actions" style="margin-top:8px">
          <button class="btn soft small" id="copy">${ic('copy')} คัดลอกลิงก์</button>
          <a class="btn soft small" href="https://line.me/R/msg/text/?${encodeURIComponent(text)}" target="_blank" rel="noopener">ส่งทาง LINE</a>
        </div></div></div>
      <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
      <div class="actions" style="margin:0">
        <button class="btn grad" id="printQuote">${ic('print')} พิมพ์ใบประเมิน</button>
        <a class="btn line" href="track.html?ref=${q.ref}">${ic('search')} ติดตามสถานะ</a>
      </div>
    </div>`;
  }
});
