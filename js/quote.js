// หน้าตรวจคิวและราคา
boot('quote.html', () => {
  const f = $('#f');
  const first = firstBookable();
  $('#first').textContent = thDate(iso(first));
  $('#lead').textContent = RULES.leadWorkdays;

  f.car.innerHTML = shownCars().map(([c, i]) => `<option value="${i}">${esc(c.group)} ${esc(c.name)}</option>`).join('');
  f.date.min = iso(first);
  const params = new URLSearchParams(location.search);
  const pick = (sel, v) => { if (v != null && [...sel.options].some(o => o.value === v)) sel.value = v; };   // ค่าที่ไม่มีในรายการ (เช่น รถที่ซ่อน) ไม่เลือก
  pick(f.car, params.get('car'));

  // สถานีปลายทาง: เลือกทีละสถานี แบ่งตามระยะ เรียงตามชื่อ · ค่า = "ลำดับกลุ่ม|ชื่อสถานี" (กลุ่มใช้คิดราคา)
  const stnVal = (dest, name) => `${dest}|${name}`;
  function fillDest(keep = f.dest.value) {
    const zoneOpts = z => shownStations().filter(s => s.zone === z).sort((a, b) => a.name.localeCompare(b.name, 'th'))
      .map(s => `<option value="${esc(stnVal(s.dest, s.name))}">${esc(s.name)}</option>`).join('');
    f.dest.innerHTML = '<option value="">— เลือกสถานีปลายทาง —</option>' + ['near', 'far'].map(z => { const o = zoneOpts(z);
      return o ? `<optgroup label="${z === 'near' ? 'ระยะใกล้' : 'ระยะไกล'}">${o}</optgroup>` : ''; }).join('');
    pick(f.dest, keep);
  }
  fillDest('');
  // สถานีต้นทาง: สถานีในกรุงเทพ (ค่าเริ่มต้น กรุงเทพ) + สถานีอื่นจากรายการปลายทาง เรียงตามชื่อ · ค่า = ชื่อสถานี
  function fillOri(keep = f.ori.value || ORIGIN_BKK[0]) {
    const others = [...new Set(shownStations().map(s => s.name))].filter(n => !isBkk(n)).sort((a, b) => a.localeCompare(b, 'th'));
    const opt = n => `<option value="${esc(n)}">${esc(n)}</option>`;
    f.ori.innerHTML = `<optgroup label="สถานีในกรุงเทพ">${ORIGIN_BKK.map(opt).join('')}</optgroup>` +
      (others.length ? `<optgroup label="สถานีอื่น (คิดระยะจากกรุงเทพ)">${others.map(opt).join('')}</optgroup>` : '');
    pick(f.ori, keep);
  }
  fillOri();
  pick(f.ori, params.get('ori'));
  // ลิงก์จากหน้าที่เที่ยว: ?dest=กลุ่ม&stn=สถานี · ลิงก์เก่ามีแค่กลุ่ม = เลือกสถานีแรกของกลุ่ม
  const pDest = params.get('dest'), pStn = params.get('stn');
  if (pDest != null && /^\d+$/.test(pDest)) pick(f.dest, stnVal(+pDest, pStn || DESTS[+pDest]?.stations[0] || ''));
  // แยกค่าที่เลือก → { dest, stn } (ไม่ได้เลือก หรือสถานีไม่อยู่ในกลุ่มแล้ว = null)
  const readDest = v => {
    const k = String(v || '').indexOf('|'); if (k < 1) return null;
    const dest = +v.slice(0, k), stn = v.slice(k + 1), D = DESTS[dest];
    return D && !D.hidden && D.stations.includes(stn) ? { dest, stn } : null;
  };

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
      const [cls, txt] = dt < first ? ['past', 'จองไม่ทัน'] : left > 0 ? ['free', `ว่าง ${left}`] : isClosed(car, day) ? ['full closed', 'ปิด'] : ['full', 'เต็ม'];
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
    f.date.value = b.dataset.day; syncBack(); clear(); availCal();
    f.date.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.date.focus();
    toast('เลือกวันที่ ' + thDate(b.dataset.day) + ' แล้ว');
  };
  f.car.addEventListener('change', availCal);
  f.date.addEventListener('change', () => { syncBack(); if (f.date.value) { calView = toDate(f.date.value); calView.setDate(1); } availCal(); });

  // วันกลับ: แสดงเฉพาะไป-กลับ ต้องไม่ก่อนวันไป (ขากลับคิดอัตราของวันกลับ)
  function syncBack() {
    const rt = f.trip.value === '1';
    $('#backWrap').hidden = !rt;
    f.back.min = f.date.value || iso(first);
    f.back.max = f.date.value ? iso(addDays(toDate(f.date.value), MAX_TRIP_DAYS)) : '';
    if (rt && f.date.value && (!f.back.value || f.back.value < f.date.value)) f.back.value = f.date.value;
  }
  f.trip.addEventListener('change', syncBack);
  syncBack();
  availCal();

  const say = (html, cls = '') => {
    const icon = cls === 'ok' ? 'ok' : cls === 'bad' ? 'alert' : 'help';
    $('#msg').innerHTML = html ? `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>` : '';
  };
  const clear = () => { say(''); $('#result').innerHTML = ''; };

  f.addEventListener('input', clear);

  // วันที่ว่างใกล้เคียง (สูงสุด 3 วัน) — ไป-กลับ ต้องว่างทุกวันตลอดช่วงเท่าเดิม (len = จำนวนคืน)
  function nearbyFree(car, date, len = 0) {
    const out = [];
    for (let k = 1; k <= 60 && out.length < 3; k++)
      for (const d of [addDays(toDate(date), k), addDays(toDate(date), -k)])
        if (d >= first && freeSpan(car, iso(d), iso(addDays(d, len))).left > 0 && out.length < 3) out.push(iso(d));
    return out.sort();
  }

  f.onsubmit = async e => {
    e.preventDefault();
    clear();
    const v = Object.fromEntries(new FormData(f));
    const car = +v.car, trip = +v.trip, to = readDest(v.dest);

    if (!v.name.trim()) return say('กรุณากรอกชื่อผู้ติดต่อ', 'bad'), f.name.focus();
    if (!v.phone || !f.phone.checkValidity()) return say('กรุณากรอกเบอร์โทรศัพท์ 9–10 หลัก', 'bad'), f.phone.focus();
    if (!v.date) return say('กรุณาเลือกวันเดินทาง', 'bad'), f.date.focus();
    if (toDate(v.date) < first) return say(`ต้องยื่นล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการ วันแรกที่เลือกได้คือ <b>${thDate(iso(first))}</b>`, 'bad');

    const C = CARS[car];
    if (!C || C.hidden) return say('กรุณาเลือกกลุ่มรถ', 'bad'), f.car.focus();
    if (!to) return say('กรุณาเลือกสถานีปลายทาง', 'bad'), f.dest.focus();
    const { dest, stn } = to, ori = v.ori || ORIGIN_BKK[0];
    if (!isBkk(ori) && oriGroup(ori) < 0) return say('กรุณาเลือกสถานีต้นทาง', 'bad'), f.ori.focus();
    if (ori === stn) return say('สถานีต้นทางและปลายทางต้องไม่ใช่สถานีเดียวกัน', 'bad'), f.ori.focus();
    if (!startPrice(C)) return say(`<b>${esc(C.name)}</b> ยังไม่มีตารางอัตราในเว็บ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร ${esc(SITE.phone)}
      <br><span class="small">ดูวันที่รถว่างได้จากปฏิทินด้านล่าง</span>`, 'bad');
    // วันกลับ (ไป-กลับ): ว่าง = กลับวันเดียวกัน
    const back = trip ? (v.back || v.date) : v.date;
    if (back < v.date) return say('วันเดินทางกลับต้องไม่ก่อนวันเดินทางไป', 'bad'), f.back.focus();
    const len = Math.round((toDate(back) - toDate(v.date)) / 864e5);
    if (len > MAX_TRIP_DAYS) return say(`วันเดินทางกลับห่างจากวันไปได้ไม่เกิน ${MAX_TRIP_DAYS} วัน กรณีนานกว่านี้กรุณาติดต่อเจ้าหน้าที่`, 'bad'), f.back.focus();
    const price = priceOf(car, dest, v.date, trip, back, ori);
    if (price == null) {
      const noOri = priceOf(car, dest, v.date, trip, back) != null;   // ปลายทางไปได้ แต่ต้นทางไม่ให้บริการ
      return say(`${esc(C.name)} ไม่ให้บริการ${noOri ? `ที่สถานีต้นทาง${esc(ori)}` : `ไปสถานี${esc(stn)}`} กรุณาเลือกสถานีหรือกลุ่มรถอื่น หรือติดต่อเจ้าหน้าที่`, 'bad');
    }

    say('กำลังตรวจคิวล่าสุด…');
    showSync(await syncAll());               // ดึงคิวล่าสุดก่อนตอบ
    availCal();                              // ปฏิทินวันว่างใช้คิวล่าสุดด้วย
    const span = len ? `ช่วง ${thDate(v.date)} – ${thDate(back)}` : `วันที่ ${thDate(v.date)}`;
    const { left, day, closed } = freeSpan(car, v.date, back);   // ไป-กลับคนละวัน: รถต้องว่างทุกวันจนถึงวันกลับ
    if (left <= 0) {
      const alt = nearbyFree(car, v.date, len), why = closuresOn(car, day).map(c => c.note).filter(Boolean)[0];
      return say(`<b>${closed ? 'ปิดให้เช่า' : 'เต็ม'}</b> ${CARS[car].name} ${len ? `วันที่ ${thDate(day)} (อยู่ใน${span})` : span} ${closed ? `ไม่เปิดให้เช่า${why ? ` (${esc(why)})` : ''}` : 'ไม่ว่างแล้ว'} ไม่ต้องเดินทางมาติดต่อ<br>
        ${alt.length ? `วัน${len ? 'ออกเดินทาง' : 'ที่'}ว่างใกล้เคียง: ` + alt.map(d => `<button type="button" class="btn small soft" data-date="${d}">${thDate(d)}</button>`).join(' ') : 'กรุณาเลือกกลุ่มรถอื่น'}`, 'bad');
    }
    say(`<b>ว่าง</b> เหลือ ${left} จาก ${capOn(car, day)} ${esc(C.unit)} ${span}${closedUnits(car, day) ? ' <span class="small muted">(บางคันปิดซ่อมบำรุง)</span>' : ''}
      <span class="small muted">(ตรวจเมื่อ ${nowText()})</span>
      ${len ? `<br>รถจะรอที่ปลายทาง ${len} คืน ฟรี ${RULES.waitHours} ชั่วโมงแรก เกินจากนั้นมีค่าเสียประโยชน์รอคอย` : ''}
      ${isBkk(ori) ? '' : `<br>ขึ้นรถที่สถานี${esc(ori)}: คิดระยะจากสถานีกรุงเทพตามระเบียบ ใช้อัตรา${zoneOf(dest, ori) === 'far' ? 'ระยะไกล' : 'ระยะใกล้'} เจ้าหน้าที่จะยืนยันขบวนที่พ่วงและเวลาขึ้นรถ`}
      ${C.seats && +v.people > C.seats ? `<br><b>หมายเหตุ:</b> ผู้เดินทาง ${+v.people} คน มากกว่าที่นั่ง ${C.seats} ที่ต่อ${esc(C.unit)} อาจต้องเช่าเพิ่ม กรุณาสอบถามเจ้าหน้าที่` : ''}`, 'ok');

    showQuote({
      ref: newRef(), made: nowText(), st: null,
      name: v.name.trim(), org: v.org.trim(), phone: v.phone.trim(), people: +v.people || 0,
      car, dest, stn, ori, trip, date: v.date, ...(len ? { back } : {}), price, rateVersion: SITE.rateVersion,
    });
  };

  // กดวันว่างใกล้เคียง: เลื่อนวันไป (ไป-กลับ เลื่อนวันกลับตามให้จำนวนคืนเท่าเดิม)
  $('#msg').onclick = e => {
    const d = e.target.closest('[data-date]')?.dataset.date;
    if (!d) return;
    const len = f.trip.value === '1' && f.back.value && f.date.value ? Math.round((toDate(f.back.value) - toDate(f.date.value)) / 864e5) : 0;
    f.date.value = d; f.back.value = iso(addDays(toDate(d), Math.max(0, len))); syncBack(); f.requestSubmit();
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
      $('#send').onclick = async () => {
        const btn = $('#send'); btn.disabled = true;
        q.st = 0;
        q.log = [{ t: q.made, st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
        // Supabase: ส่งเข้าคิวกลางทันที · ไม่สำเร็จ (หรือใช้ GitHub) = ส่งลิงก์/QR ให้เจ้าหน้าที่แทน
        let err = '';
        if (SB_ON) {
          btn.textContent = 'กำลังส่ง…';
          try { await sbSubmit(q); q.pub = true; } catch (e) { err = sbErr(e); }
        }
        save([...load().filter(x => x.ref !== q.ref), q]);
        showQuote(q);
        if (q.pub) say(`<b>ส่งคำขอเข้าคิวแล้ว</b> เลขอ้างอิง <b>${q.ref}</b> เจ้าหน้าที่เห็นคำขอทันที
          ติดตามสถานะได้ที่หน้าติดตามสถานะ (อัปเดตเองเมื่อเจ้าหน้าที่ยืนยัน) · คิวจะถูกกันเมื่อเจ้าหน้าที่ยืนยันแล้วเท่านั้น`, 'ok');
        else if (err) say(`<b>ส่งเข้าระบบอัตโนมัติไม่สำเร็จ</b> (${esc(err)}) เลขอ้างอิง <b>${q.ref}</b> กรุณาส่งลิงก์หรือแสดง QR ให้เจ้าหน้าที่แทน`, 'bad');
        else say(`<b>สร้างคำขอแล้ว</b> เลขอ้างอิง <b>${q.ref}</b> ขั้นต่อไป: ส่งลิงก์หรือแสดง QR ให้เจ้าหน้าที่ เพื่อบันทึกเข้าคิว`, 'ok');
      };
      return;
    }
    drawQR($('#quoteBox .qr'), trackLink(q.ref));
    drawQR($('#sendQR'), q.pub ? trackLink(q.ref) : importLink(q), 200);
    $('#printQuote').onclick = () => printEl($('#quoteBox .quote'));
    $('#printLetter').onclick = () => printEl($('#letterBox .letter'));
    const link = q.pub ? trackLink(q.ref) : importLink(q);
    $('#copy').onclick = async () => {
      try { await navigator.clipboard.writeText(link); toast('คัดลอกลิงก์แล้ว'); }
      catch { prompt('คัดลอกลิงก์นี้', link); }
    };
  }

  function sendBox(q) {
    // ส่งเข้าคิวกลางแล้ว (Supabase): ไม่ต้องส่งลิงก์ให้เจ้าหน้าที่ QR ใช้เปิดหน้าติดตามสถานะ
    if (q.pub) return `<div class="card">
      <h3>${ic('ok')} ส่งเข้าคิวแล้ว</h3>
      <div class="sendbox"><div class="qr" id="sendQR"></div>
        <div><p class="small">เจ้าหน้าที่เห็นคำขอนี้แล้ว ไม่ต้องส่งลิงก์ซ้ำ สแกน QR หรือเก็บลิงก์ไว้เพื่อติดตามสถานะ หน้าติดตามสถานะอัปเดตเองเมื่อเจ้าหน้าที่ยืนยัน</p>
        <div class="actions" style="margin-top:8px"><button class="btn soft small" id="copy">${ic('copy')} คัดลอกลิงก์ติดตาม</button></div></div></div>
      <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
      <div class="actions" style="margin:0">
        <button class="btn grad" id="printQuote">${ic('print')} พิมพ์ใบประเมิน</button>
        <a class="btn line" href="track.html?ref=${q.ref}">${ic('search')} ติดตามสถานะ</a>
      </div>
    </div>`;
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

  // ข้อมูลเปลี่ยนแบบเรียลไทม์ (Supabase): วาดปฏิทินวันว่างใหม่ ไม่ล้างสิ่งที่กรอกไว้
  return kinds => {
    if (kinds.has('config')) { fillDest(); fillOri(); }   // หลังบ้านเพิ่ม/ลบสถานี: อัปเดตรายการ คงสถานีที่เลือกไว้ถ้ายังมี
    availCal();
    if (kinds.has('config')) toast('ข้อมูลรถหรืออัตรามีการอัปเดต ราคาจะคำนวณใหม่เมื่อกดตรวจคิว');
  };
});
