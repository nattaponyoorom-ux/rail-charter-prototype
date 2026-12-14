// หน้าตรวจคิวและราคา
boot('quote.html', () => {
  const f = $('#f');
  const first = firstBookable();
  $('#first').textContent = thDate(iso(first));
  $('#lead').textContent = RULES.leadWorkdays;

  f.car.innerHTML = shownCars().map(([c, i]) => `<option value="${i}">${esc(c.name)}</option>`).join('');
  f.date.min = iso(first);
  const params = new URLSearchParams(location.search);
  const pick = (sel, v) => { if (v != null && [...sel.options].some(o => o.value === v)) sel.value = v; };   // ค่าที่ไม่มีในรายการ (เช่น รถที่ซ่อน) ไม่เลือก
  pick(f.car, params.get('car'));

  // สถานีต้นทางและปลายทาง: ช่องพิมพ์ค้นหา (ตรงตัว/ใกล้เคียง) หรือเลื่อนเลือก แสดง เลขรหัส · ชื่อสถานี · ระยะทาง (js/picker.js) · ค่า = ชื่อสถานี
  const oriPick = stationPicker($('#oriPick'), { name: 'ori', id: 'oriIn', placeholder: 'ค้นหารหัสหรือชื่อสถานี' });
  const destPick = stationPicker($('#destPick'), { name: 'dest', id: 'destIn', placeholder: 'ค้นหารหัสหรือชื่อสถานี' });
  // บอกระยะและช่วงอัตราของสถานีที่เลือก
  const kmHint = () => { $('#kmHint').textContent = f.dest.value ? fareText({ stn: f.dest.value, ori: f.ori.value }) : ''; };
  oriPick.set(ORIGIN_BKK[0]);                                   // ค่าเริ่มต้น กรุงเทพ
  if (params.get('ori')) oriPick.set(params.get('ori'));
  // ลิงก์จากหน้าที่เที่ยว: ?stn=สถานี · ลิงก์เก่า ?dest=กลุ่ม (&stn=สถานี) = เลือกสถานีแรกของกลุ่มเดิม
  const wantStn = params.get('stn') || OLD_GROUPS[params.get('dest')]?.[0];
  if (wantStn) destPick.set(wantStn);
  kmHint();
  f.dest.addEventListener('change', kmHint);
  f.ori.addEventListener('change', kmHint);

  // ---------- ปฏิทินรถว่างรายเดือน ----------
  let calView = new Date(first); calView.setDate(1);
  function availCal() {
    const car = +f.car.value, C = CARS[car]; if (!C) return;
    $('#calCar').textContent = `${C.name} · ให้เช่าได้ ${C.cap} ${C.unit} ต่อวัน`;
    $('#calMonth').textContent = calView.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
    const ym = iso(calView).slice(0, 7), days = new Date(calView.getFullYear(), calView.getMonth() + 1, 0).getDate();
    let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(calView.getDay());
    for (let d = 1; d <= days; d++) {
      const day = `${ym}-${String(d).padStart(2, '0')}`, dt = toDate(day), left = free(car, day);
      const [cls, txt] = dt < first ? ['past', 'จองไม่ทัน'] : left > 0 ? ['free', `ว่าง ${left}`] : isClosed(car, day) ? ['full closed', 'ปิด'] : ['full', 'เต็ม'];
      g += `<button type="button" class="aday ${cls} ${isWeekend(day) ? 'we' : ''} ${day === iso(today()) ? 'today' : ''} ${f.date.value === day ? 'sel' : ''}" data-day="${day}" aria-pressed="${f.date.value === day}" ${cls === 'free' ? '' : 'disabled'}
        aria-label="${thDate(day)} ${txt}"><b>${d}</b>${cls === 'past' ? '' : `<span>${txt}</span>`}</button>`;
    }
    $('#acal').innerHTML = g;
    $('#calPrev').disabled = calView <= new Date(today().getFullYear(), today().getMonth(), 1);
    compare();
  }

  // ---------- เทียบรถทุกแบบ: เส้นทาง วัน และจำนวนคนเดียวกัน ----------
  let cmpDrawn = '';   // วาดตารางใหม่เฉพาะเมื่อเนื้อหาเปลี่ยน (ไม่ให้ปุ่มหายระหว่างกด)
  function compare() {
    const box = $('#compare'); if (!box) return;
    const stn = f.dest.value, ori = f.ori.value, trip = +f.trip.value;
    if (!shownStations().some(s => s.name === stn) || !ori || ori === stn) { box.hidden = true; return; }
    const people = Math.max(0, parseInt(f.people.value, 10) || 0);
    const date = f.date.value && toDate(f.date.value) >= first ? f.date.value : '';
    let back = trip && date && f.back.value >= date ? f.back.value : date;
    if (date && (toDate(back) - toDate(date)) / 864e5 > MAX_TRIP_DAYS) back = date;
    let noGo = 0;
    const rows = shownCars().map(([C, i]) => {
      // ยังไม่เลือกวัน: ใช้อัตราจันทร์–ศุกร์ (1 ม.ค. 2001 เป็นวันจันทร์)
      const price = startPrice(C) ? priceOf({ car: i, stn, dest: destCode(stn), ori, trip, date: date || '2001-01-01', back: trip && date ? back : undefined }) : null;
      if (price == null && startPrice(C)) { noGo++; return null; }   // มีอัตราแต่ไม่ไปสถานีนี้
      const units = people && C.seats ? Math.ceil(people / C.seats) : 1;
      const { left, closed } = date ? freeSpan(i, date, back) : { left: null };
      const seatsOk = !people || C.seats > 0;
      // รถที่ยังไม่มีตารางอัตรา: แสดงด้วย (ให้สอบถามราคา) แต่ไม่จัดอันดับราคา
      return { C, i, price, units, total: price == null ? Infinity : price * units, left, closed, seatsOk,
        ok: price != null && seatsOk && units <= C.cap && (left == null || left >= units) };
    }).filter(Boolean).sort((a, b) => (b.price != null) - (a.price != null) || b.ok - a.ok || b.seatsOk - a.seatsOk || a.total - b.total || a.i - b.i);
    if (!rows.length) { box.hidden = true; return; }
    box.hidden = false;
    const status = r => r.units > r.C.cap ? ['bad', `มีให้เช่าสูงสุด ${r.C.cap} ${r.C.unit}`]
      : !date ? ['muted', 'เลือกวันเพื่อดูคิว']
      : r.left <= 0 ? ['bad', r.closed ? 'ปิดให้เช่า' : 'เต็ม'] : r.left < r.units ? ['warn', `ว่าง ${r.left} ไม่พอ`] : ['ok', `ว่าง ${r.left}`];
    const best = rows.find(r => r.ok);
    $('#cmpSub').textContent = `สถานี${ori} – ${stn} · ${trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${date ? ` · ${thDate(date)}` : ''}${trip && date && back !== date ? ` ถึง ${thDate(back)}` : ''}${people ? ` · ${people} คน` : ''}`;
    const html = `<thead><tr><th>รถ</th><th class="num">ที่นั่ง</th><th class="num">ต้องใช้</th><th class="num">ราคาต่อหน่วย</th><th class="num">รวมประมาณ</th><th>คิว</th><th></th></tr></thead><tbody>${rows.map(r => {
      const [cls, txt] = status(r), cur = +f.car.value === r.i, priced = r.price != null;
      return `<tr>
        <td><b>${esc(r.C.name)}</b>${r === best && rows.length > 1 ? ' <span class="badge ok">ถูกที่สุดที่ใช้ได้</span>' : ''}</td>
        <td class="num" data-label="ที่นั่ง">${r.C.seats ? `${r.C.seats}/${esc(r.C.unit)}` : 'ไม่ระบุ'}</td>
        <td class="num" data-label="ต้องใช้">${r.seatsOk ? `${r.units} ${esc(r.C.unit)}` : 'สอบถาม'}</td>
        <td class="num" data-label="ราคาต่อหน่วย">${priced ? baht(r.price) : 'สอบถาม'}</td>
        <td class="num" data-label="รวมประมาณ"><span><b>${priced ? baht(r.total) : 'สอบถามราคา'}</b>${priced && !r.seatsOk ? `<br><span class="small muted">ต่อ 1 ${esc(r.C.unit)}</span>` : ''}</span></td>
        <td data-label="คิว"><span class="badge ${cls}">${esc(txt)}</span></td>
        <td class="act">${priced
          ? `<button type="button" class="btn small ${cur ? 'line' : 'soft'}" data-car="${r.i}" aria-pressed="${cur}" aria-label="เลือก ${esc(r.C.name)}">${cur ? 'เลือกอยู่' : 'เลือกรถนี้'}</button>`
          : `<a class="btn small line" href="cars.html#car${r.i}" aria-label="รายละเอียด ${esc(r.C.name)}">รายละเอียด</a>`}</td></tr>`;
    }).join('')}</tbody>`;
    if (html !== cmpDrawn) $('#cmpTable').innerHTML = cmpDrawn = html;
    $('#cmpNote').textContent = [date ? '' : 'ยังไม่ได้เลือกวัน จึงแสดงอัตราวันจันทร์–ศุกร์',
      people ? '' : 'ใส่จำนวนผู้เดินทางเพื่อช่วยคำนวณจำนวนคัน',
      people && rows.some(r => !r.seatsOk) ? 'รถที่ยังไม่ระบุจำนวนที่นั่งคำนวณจำนวนคันไม่ได้ กรุณาสอบถามความจุจากเจ้าหน้าที่' : '',
      noGo ? `รถ ${noGo} กลุ่มไม่ให้บริการเส้นทางนี้` : '',
      rows.some(r => r.price == null) ? 'รถที่ยังไม่มีอัตราในเว็บ กรุณาสอบถามราคาจากเจ้าหน้าที่' : '',
      rows.some(r => r.price != null && r.units > 1) ? 'คำขอหนึ่งรายการเช่าได้ 1 หน่วย ถ้าต้องใช้หลายหน่วยให้ส่งคำขอทีละรายการหรือติดต่อเจ้าหน้าที่' : ''].filter(Boolean).join(' · ');
  }
  $('#cmpTable').onclick = e => {
    const b = e.target.closest('[data-car]'); if (!b) return;
    f.car.value = b.dataset.car; clear(); availCal();
    toast('เลือก ' + CARS[+b.dataset.car].name + ' แล้ว');
    $('#calc').scrollIntoView({ block: 'center' }); $('#calc').focus({ preventScroll: true });
  };
  $('#shareTrip').onclick = async () => {
    const p = new URLSearchParams({ car: f.car.value, ori: f.ori.value, stn: f.dest.value });
    if (f.date.value) p.set('date', f.date.value);
    if (f.trip.value === '1') { p.set('trip', '1'); if (f.back.value) p.set('back', f.back.value); }
    if (+f.people.value > 0) p.set('people', f.people.value);
    const link = new URL('quote.html?' + p, location.href).href;   // ไม่มีชื่อหรือเบอร์โทรในลิงก์
    try { await navigator.clipboard.writeText(link); toast('คัดลอกลิงก์แล้ว'); }
    catch { prompt('คัดลอกลิงก์นี้', link); }
  };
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
  // ลิงก์ที่แชร์ (?date=&trip=&back=&people=) · ค่าที่ไม่ถูกต้องหรือจองไม่ทันจะไม่เติม
  const dayParam = k => { const v = params.get(k) || ''; return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(toDate(v)) && v >= iso(first) ? v : ''; };
  if (params.get('trip') === '1') f.trip.value = '1';
  if (dayParam('date')) { f.date.value = dayParam('date'); calView = toDate(f.date.value); calView.setDate(1); }
  if (dayParam('back') && dayParam('back') >= f.date.value) f.back.value = dayParam('back');
  const wantPeople = parseInt(params.get('people'), 10);
  if (wantPeople >= 1 && wantPeople <= 999) { f.people.value = wantPeople; f.people.dispatchEvent(new Event('input', { bubbles: true })); }
  syncBack();
  availCal();
  ['input', 'change'].forEach(ev => [f, f.dest, f.ori].forEach(el => el.addEventListener(ev, compare)));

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
    const car = +v.car, trip = +v.trip, to = shownStations().find(s => s.name === v.dest);

    if (!v.name.trim()) return say('กรุณากรอกชื่อผู้ติดต่อ', 'bad'), f.name.focus();
    if (!v.phone || !f.phone.checkValidity()) return say('กรุณากรอกเบอร์โทรศัพท์ 9–10 หลัก', 'bad'), f.phone.focus();
    if (!v.date) return say('กรุณาเลือกวันเดินทาง', 'bad'), f.date.focus();
    if (toDate(v.date) < first) return say(`ต้องยื่นล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการ วันแรกที่เลือกได้คือ <b>${thDate(iso(first))}</b>`, 'bad');

    const C = CARS[car];
    if (!C || C.hidden) return say('กรุณาเลือกประเภทรถ', 'bad'), f.car.focus();
    if (!v.ori || (!isBkk(v.ori) && !stationOf(v.ori))) return say('กรุณาเลือกสถานีต้นทาง (พิมพ์รหัสหรือชื่อ แล้วกดเลือกจากรายการ)', 'bad'), oriPick.focus();
    if (!to) return say('กรุณาเลือกสถานีปลายทาง (พิมพ์รหัสหรือชื่อ แล้วกดเลือกจากรายการ)', 'bad'), destPick.focus();
    const stn = to.name, dest = destCode(stn), ori = v.ori;
    if (ori === stn) return say('สถานีต้นทางและปลายทางต้องไม่ใช่สถานีเดียวกัน', 'bad'), oriPick.focus();
    // ฐานข้อมูลตรวจสถานีด้วยรายชื่อที่เจ้าหน้าที่อัปเดตไว้ ถ้ายังเป็นรุ่นเก่าจะปฏิเสธสถานีใหม่ จึงแจ้งก่อนส่ง
    const unknown = [[stn, destPick], [ori, oriPick]].find(([n]) => SB_ON && !isBkk(n) && !dbKnows(n));
    if (unknown) return say(`สถานี${esc(unknown[0])} ยังไม่เปิดรับคำขอทางเว็บในขณะนี้ (รายชื่อสถานีกำลังอัปเดต) กรุณาเลือกสถานีอื่น ลองใหม่ภายหลัง หรือติดต่อเจ้าหน้าที่ โทร ${esc(SITE.phone)}`, 'bad'), unknown[1].focus();
    if (!startPrice(C)) return say(`<b>${esc(C.name)}</b> ยังไม่มีตารางอัตราในเว็บ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร ${esc(SITE.phone)}
      <br><span class="small">ดูวันที่รถว่างได้จากปฏิทินด้านล่าง</span>`, 'bad');
    // วันกลับ (ไป-กลับ): ว่าง = กลับวันเดียวกัน
    const back = trip ? (v.back || v.date) : v.date;
    if (back < v.date) return say('วันเดินทางกลับต้องไม่ก่อนวันเดินทางไป', 'bad'), f.back.focus();
    const len = Math.round((toDate(back) - toDate(v.date)) / 864e5);
    if (len > MAX_TRIP_DAYS) return say(`วันเดินทางกลับห่างจากวันไปได้ไม่เกิน ${MAX_TRIP_DAYS} วัน กรณีนานกว่านี้กรุณาติดต่อเจ้าหน้าที่`, 'bad'), f.back.focus();
    const want = { car, stn, dest, ori, date: v.date, trip, back };
    const price = priceOf(want);
    if (price == null) {
      const noOri = priceOf({ ...want, ori: '' }) != null;   // ปลายทางไปได้ แต่ต้นทางไม่ให้บริการ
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
      <br>${fareText(want)}
      ${isBkk(ori) ? '' : `<br>ขึ้นรถที่สถานี${esc(ori)}: คิดระยะจากสถานีกรุงเทพตามระเบียบ ใช้หลักกิโลของสถานีที่ไกลกว่า เจ้าหน้าที่จะยืนยันขบวนที่พ่วงและเวลาขึ้นรถ`}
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
    $('#printQuote').onclick = () => printEl($('#quoteBox .quote'), 'ใบประเมินราคาเบื้องต้น', q.ref);
    $('#printLetter').onclick = () => printEl($('#letterBox .letter'), 'ร่างหนังสือขอเช่า', q.ref);
    $('#result .addcal').onclick = () => saveIcs(q);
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
        <button class="btn line addcal" type="button">${ic('calendar')} เพิ่มลงปฏิทิน</button>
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
        <button class="btn line addcal" type="button">${ic('calendar')} เพิ่มลงปฏิทิน</button>
      </div>
    </div>`;
  }

  // ข้อมูลเปลี่ยนแบบเรียลไทม์ (Supabase): วาดปฏิทินวันว่างใหม่ ไม่ล้างสิ่งที่กรอกไว้
  return kinds => {
    if (kinds.has('config')) { destPick.refresh(); oriPick.refresh(); kmHint(); }   // หลังบ้านเพิ่ม/แก้สถานี: อัปเดตรายการ คงสถานีที่เลือกไว้ถ้ายังมี
    availCal();
    if (kinds.has('config')) toast('ข้อมูลรถหรืออัตรามีการอัปเดต ราคาจะคำนวณใหม่เมื่อกดตรวจคิว');
  };
});
