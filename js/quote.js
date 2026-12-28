// หน้าตรวจคิวและราคา
const MAX_AHEAD_DAYS = BOOK_AHEAD_DAYS;   // ฐานข้อมูลรับคำขอล่วงหน้าไม่เกิน 400 วัน (submit_request)
boot('quote.html', () => {
  const f = $('#f');
  const first = firstBookable();
  $('#first').textContent = thDate(iso(first));
  $('#lead').textContent = RULES.leadWorkdays;

  f.car.innerHTML = shownCars().map(([c, i]) => `<option value="${i}">${esc(c.name)}</option>`).join('');
  f.date.min = iso(first); f.date.max = iso(addDays(today(), MAX_AHEAD_DAYS));
  // จำสิ่งที่กรอกไว้ในแท็บนี้ (sessionStorage ไม่มีชื่อ/เบอร์): เปิดหน้าอื่นแล้วย้อนกลับ รีเฟรช หรือมือถือโหลดหน้าใหม่เอง ค่ายังอยู่
  //   ลิงก์ที่มีค่ามาด้วย (?car=… ?stn=…) ทับเฉพาะค่าที่ลิงก์มี ที่เหลือคงไว้ · ย้อนกลับ/รีเฟรช = ค่าล่าสุดที่กรอก ไม่สนลิงก์
  const TRIP = 'charterTrip', navType = performance.getEntriesByType?.('navigation')[0]?.type;
  let trip0 = null; try { trip0 = JSON.parse(sessionStorage.getItem(TRIP)); } catch {}
  const params = new URLSearchParams(trip0 && typeof trip0 === 'object' ? Object.entries(trip0).filter(([, v]) => v != null && v !== '') : '');
  const link = new URLSearchParams(location.search), fromLink = [...link.keys()].length > 0;
  if (navType !== 'back_forward' && navType !== 'reload' || !trip0) {
    if (link.has('stn') || link.has('dest')) ['stn', 'dest'].forEach(k => params.delete(k));   // ลิงก์ระบุปลายทาง (แบบใหม่หรือแบบเก่า)
    if (link.has('date') || link.has('trip')) ['date', 'back', 'trip'].forEach(k => params.delete(k));   // วันไป-กลับเป็นชุดเดียวกัน
    link.forEach((v, k) => params.set(k, v));
  }
  let tripReady = false;
  const saveTrip = () => {
    if (!tripReady) return;
    const rt = f.trip.value === '1';
    if (!fromLink && !(f.dest.value || f.date.value || f.people.value)) { try { sessionStorage.removeItem(TRIP); } catch {} return; }   // ล้างหมดแล้ว = ไม่จำ
    try { sessionStorage.setItem(TRIP, JSON.stringify({ car: f.car.value, ori: f.ori.value, stn: f.dest.value, trip: rt ? 1 : '', date: f.date.value, back: rt ? f.back.value : '', people: f.people.value })); } catch {}
  };
  const pick = (sel, v) => { if (v != null && [...sel.options].some(o => o.value === v)) sel.value = v; };   // ค่าที่ไม่มีในรายการ (เช่น รถที่ซ่อน) ไม่เลือก
  pick(f.car, params.get('car'));

  // สถานีต้นทางและปลายทาง: ช่องพิมพ์ค้นหา (ตรงตัว/ใกล้เคียง) หรือเลื่อนเลือก แสดง เลขรหัส · ชื่อสถานี · ระยะทาง (js/picker.js) · ค่า = ชื่อสถานี
  const oriPick = stationPicker($('#oriPick'), { name: 'ori', id: 'oriIn', placeholder: 'ค้นหารหัสหรือชื่อสถานี' });
  const destPick = stationPicker($('#destPick'), { name: 'dest', id: 'destIn', placeholder: 'ค้นหารหัสหรือชื่อสถานี' });
  [oriPick, destPick].forEach(p => p.input.setAttribute('aria-required', 'true'));
  // บอกระยะและช่วงอัตราของสถานีที่เลือก
  const kmHint = () => { $('#kmHint').textContent = f.dest.value ? fareText({ car: +f.car.value, stn: f.dest.value, ori: f.ori.value }) : ''; };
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
  const dayLong = d => toDate(d).toLocaleDateString(LOC(), { weekday: 'long' });   // ชื่อวันเต็มสำหรับโปรแกรมอ่านหน้าจอ (หัวตารางเป็นตัวย่อและถูกซ่อนจากการอ่าน)
  let pickBack = false;   // ไป-กลับ: หลังเลือกวันไปแล้ว การกดครั้งถัดไปคือวันกลับ
  function availCal() {
    const car = +f.car.value, C = CARS[car]; if (!C) return;
    const rt = f.trip.value === '1', dep = f.date.value, ret = rt && dep && f.back.value >= dep ? f.back.value : '';
    $('#weLegend').hidden = !!C.daily;   // รถเหมารายวันราคาเท่ากันทุกวัน
    $('#calCar').textContent = `${C.name} · ให้เช่าได้ ${C.cap} ${C.unit} ต่อวัน${lastSync.source === 'sberr' ? ' · เชื่อมต่อฐานข้อมูลไม่ได้ สถานะว่าง/เต็มอาจไม่เป็นปัจจุบัน' : ''}`;
    const limit = addDays(today(), MAX_AHEAD_DAYS), monthEnd = new Date(calView.getFullYear(), calView.getMonth() + 1, 0);   // limit = วันสุดท้ายที่รับคำขอล่วงหน้า
    $('#calNext').disabled = monthEnd >= limit;
    $('#leadNote').innerHTML = monthEnd >= limit ? `รับคำขอล่วงหน้าไม่เกิน ${MAX_AHEAD_DAYS} วัน เลือกได้ถึง <b>${thDate(iso(limit))}</b>` : `วันสีเทา (พ้นกำหนดจอง) · เริ่มจองได้ตั้งแต่ <b>${thDate(iso(first))}</b> · คิวนับเฉพาะคำขอที่เจ้าหน้าที่ยืนยันแล้ว`
      + (calView < new Date(first.getFullYear(), first.getMonth(), 1) ? ` <button type="button" class="btn small soft" id="goFirst">ไปยังเดือนที่เริ่มจองได้</button>` : '');
    $('#calMonth').innerHTML = `<span class="mo">${calView.toLocaleDateString(LOC(), { month: 'long' })}</span> <span class="yr">${calView.toLocaleDateString(LOC(), { year: 'numeric' })}</span>`;
    const ym = iso(calView).slice(0, 7), days = new Date(calView.getFullYear(), calView.getMonth() + 1, 0).getDate();
    let g = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => `<div class="dow" aria-hidden="true">${d}</div>`).join('') + '<div></div>'.repeat(calView.getDay());
    let waits = 0;   // วันที่มีคำขอรอยืนยันในเดือนนี้
    for (let d = 1; d <= days; d++) {
      const day = `${ym}-${String(d).padStart(2, '0')}`, dt = toDate(day), left = free(car, day), wait = left > 0 && dt >= first ? waitingIn(car, day).length : 0;
      const [cls, txt] = dt < first ? ['past', 'พ้นกำหนดจอง'] : dt > addDays(today(), MAX_AHEAD_DAYS) ? ['past', 'เกินกำหนด'] : left > 0 ? (left < capOn(car, day) ? ['free few', `เหลือ ${left}`] : ['free', 'ว่าง']) : isClosed(car, day) ? ['full closed', 'ปิด'] : ['full', 'เต็ม'];
      const isFree = cls.startsWith('free'), few = cls.includes('few');
      // วันเต็ม/ปิด: aria-disabled (โฟกัสและอ่านออกเสียงได้ แต่เลือกไม่ได้) · วันที่ผ่านแล้ว: disabled
      const dis = cls === 'past' ? 'disabled' : isFree ? '' : 'aria-disabled="true"';
      const wt = wait ? `<i class="wt">· รอ ${wait}</i>` : ''; if (wait) waits++;
      const chip = cls === 'past' ? '' : few ? `<span${wait ? ' class="haswt"' : ''}><i class="w">เหลือ </i>${left}${wt}</span>` : `<span${wait ? ' class="haswt"' : ''}>${txt}${wt}</span>`;
      g += `<button type="button" class="aday ${cls} ${isWeekend(day) ? 'we' : ''} ${day === iso(today()) ? 'today' : ''} ${dep === day ? 'sel' : ''} ${ret && ret !== dep && ret === day ? 'sel back' : ''} ${ret && day > dep && day < ret ? 'inrange' : ''}" data-day="${day}" aria-pressed="${dep === day || (!!ret && ret === day)}" ${dis} ${wait ? `title="มีคำขอรอยืนยัน ${wait} รายการ"` : ''}
        aria-label="${dep === day && rt ? 'วันไป ' : ret === day && ret !== dep ? 'วันกลับ ' : ''}${dayLong(day)} ${thDate(day)} ${isFree ? `ว่าง ${left} ${esc(C.unit)}${few ? ' เหลือน้อย' : ''}${wait ? ` มีคำขอรอยืนยัน ${wait} รายการ` : ''}` : txt}"><b>${d}</b>${chip}</button>`;
    }
    if (waits) $('#leadNote').insertAdjacentHTML('beforeend', ' <span class="wtkey">· “รอ” คือจำนวนคำขอที่รอยืนยัน ท่านยังส่งคำขอได้</span>');
    $('#acal').innerHTML = g;
    // โฟกัสแบบ roving: แท็บเข้าปฏิทินครั้งเดียว (วันที่เลือก/วันว่างแรก) แล้วใช้ลูกศรเลื่อน
    const tabs = $$('#acal [data-day]:not([disabled])'), home = $('#acal .aday.sel:not([disabled])') || tabs.find(b => b.classList.contains('free')) || tabs[0];
    tabs.forEach(b => b.tabIndex = b === home ? 0 : -1);
    // สรุปวันที่เลือกใต้ปฏิทิน (คนที่พิมพ์วันเองก็เห็นว่าวันนั้นว่างไหม)
    const sel = f.date.value, pk = $('#calPick');
    if (!sel) { pk.className = 'calpick empty'; pk.textContent = 'ยังไม่ได้เลือกวัน · โปรดเลือกวันที่ว่างในปฏิทิน'; }
    else if (toDate(sel) < first) { pk.className = 'calpick warn'; pk.innerHTML = `${ic('help', 18)}<span>${thDate(sel)} พ้นกำหนดจอง กรุณาเลือกวันที่ ${thDate(iso(first))} เป็นต้นไป</span>`; }
    else { const l = free(car, sel), ok = l > 0, w = ok ? waitingIn(car, sel, rt && ret > sel ? ret : sel).length : 0; pk.className = 'calpick' + (ok ? '' : ' bad');
      pk.innerHTML = `${ic(ok ? 'ok' : 'help', 18)}<span>${rt ? 'วันไป' : 'วันเดินทาง'} ${thDate(sel)} · ${ok ? `ว่าง ${l} ${esc(C.unit)}${w ? ` · มีคำขอรอยืนยัน ${w} รายการ` : ''}` : isClosed(car, sel) ? 'ปิดให้เช่า' : 'เต็ม กรุณาเลือกวันอื่น'}${rt && ok ? (pickBack ? ' · กรุณาเลือกวันกลับในปฏิทิน (กดวันเดิมซ้ำ = กลับวันเดียวกัน)' : ret && ret !== sel ? ` → วันกลับ ${thDate(ret)} (${Math.round((toDate(ret) - toDate(sel)) / 864e5) + 1} วัน)` : ' → กลับวันเดียวกัน') : ''}</span>`; }
    $('#calPrev').disabled = calView <= new Date(today().getFullYear(), today().getMonth(), 1);
    compare(); flexDays(); saveTrip(); tripBar();
  }

  // ---------- แถบสรุปการเดินทาง: ปุ่มหลักอยู่ที่เดิมทุกขั้น ข้อความบนปุ่มบอกสิ่งที่ต้องทำต่อ · กดส่วนสรุปเพื่อดูและแก้รายละเอียด ----------
  const tb = $('#tripBar'), tbGo = $('#tbGo'), tbSum = $('#tbSum'), tbSheet = $('#tbSheet');
  const TB_DO = { date: 'เลือกวันเดินทาง', back: 'เลือกวันกลับ', people: 'ระบุผู้เดินทาง', calc: 'ตรวจคิวและราคา', send: 'กรอกชื่อและส่งคำขอ' };
  let tbReady = false, tbNext = '', tbAmt = null, tbTimer = 0, tbDrawn = '', fromBar = false;
  const dShort = d => toDate(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
  const dSpan = (a, b) => a === b ? dShort(a) : a.slice(0, 7) === b.slice(0, 7) && !window.I18N?.lang?.match(/en|zh/) ? `${+a.slice(8)}–${dShort(b)}` : `${dShort(a)} – ${dShort(b)}`;   // เดือนเดียวกัน: 16–22 ม.ค.
  function tripBar() {
    const car = +f.car.value, C = CARS[car], stn = f.dest.value, ori = f.ori.value, trip = +f.trip.value;
    tbReady = !!C && shownStations().some(s => s.name === stn) && !!ori && ori !== stn;
    if (!tbReady) return tbShow();
    const date = f.date.value && toDate(f.date.value) >= first ? f.date.value : '', back = trip && date && f.back.value > date ? f.back.value : date;
    const people = Math.max(0, parseInt(f.people.value, 10) || 0);
    const price = startPrice(C) ? priceOf({ car, stn, dest: destCode(stn), ori, trip, date: date || '2001-01-01', back: trip ? back || '2001-01-01' : undefined }) : null;
    tbNext = $('#main').dataset.qv === '2' ? 'send' : !date ? 'date' : trip && pickBack ? 'back' : !people ? 'people' : 'calc';
    if (!tbGo.hasAttribute('aria-busy')) tbGo.textContent = TB_DO[tbNext];
    const rows = [['car', 'รถ', esc(C.name)], ['dest', 'เส้นทาง', `<span>${esc(sName(ori))}</span> – <span>${esc(stn)}</span>`],
      ['date', 'วันเดินทาง', date ? thDate(date) + (back !== date ? ` – ${thDate(back)}` : '') : 'ยังไม่ได้เลือกวัน'], ['people', 'ผู้เดินทาง', people ? `${people} คน` : 'ยังไม่ระบุ']];
    const sum = `<span class="tb-trip"><span>${esc(stn)}</span>${date ? ` · <span>${dSpan(date, back)}</span>` : ''}</span>
      <span class="tb-price">${price == null ? 'สอบถามราคา' : `<span class="small">ประมาณ</span> <b translate="no"></b> <span class="small">บาท</span>`}</span>${ic('down', 18)}`;
    const html = rows.map(([k, l, v]) => `<button type="button" data-tb="${k}"><span class="tb-l">${l}</span><span class="tb-v">${v}</span><span class="tb-e">แก้ไข</span></button>`).join('');
    const drawn = [sum, html, price, trip].join('|');
    if (drawn !== tbDrawn) {   // วาดเฉพาะเมื่อเปลี่ยน: โฟกัสในแถบไม่หลุด
      const k = document.activeElement?.closest?.('#tbSheet [data-tb]')?.dataset.tb;
      tbSum.innerHTML = sum; tbSheet.innerHTML = html; tbDrawn = drawn;
      if (k) $(`#tbSheet [data-tb="${k}"]`).focus({ preventScroll: true });
      tbCount(price);
    }
    tbShow();
  }
  // ราคาเปลี่ยน: ตัวเลขวิ่งจากค่าเดิมไปค่าใหม่สั้น ๆ ให้เห็นว่าเปลี่ยน (ลดการเคลื่อนไหว = เปลี่ยนทันที)
  function tbCount(to) {
    const el = $('.tb-price b', tb), from = tbAmt, show = n => { el.textContent = Math.round(n).toLocaleString('th-TH'); };
    clearInterval(tbTimer); tbAmt = to; if (!el) return;
    if (from == null || from === to || calm() || !tb.classList.contains('on')) return show(to);
    const t0 = performance.now(); show(from);
    tbTimer = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / 320); show(from + (to - from) * (1 - (1 - p) ** 3)); if (p === 1) clearInterval(tbTimer); }, 16);
  }
  function tbOpen(on) {
    if (on === !tbSheet.hidden) return;
    tbSheet.hidden = !on; tbSum.setAttribute('aria-expanded', String(on)); document.body.classList.toggle('tb-open', on);
    if (on && !calm()) tbSheet.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  const inView = el => { if (!el || !el.offsetParent) return false; const r = el.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 8; };
  function tbShow() {
    const m = $('#main').dataset, a = document.activeElement;
    const typing = matchMedia('(pointer: coarse)').matches && !!a?.matches?.('input:not([type=radio]):not([type=checkbox]), textarea');   // แป้นพิมพ์มือถือเปิดอยู่ ไม่บังช่องกรอก
    const near = m.qv === '2' ? inView($('#cf')) || inView($('#msg [data-tosend]')) : scrollY < 120 || inView($('#calc'));
    const on = tbReady && !m.sent && !typing && innerHeight > 480 && (!!$(':focus-visible', tb) || !near && !inView($('footer')));
    if (on === tb.classList.contains('on')) return;
    tb.classList.toggle('on', on); tb.inert = !on; document.body.classList.toggle('tb-on', on);
    if (!on) tbOpen(false);
  }
  { let tick = false; const later = () => { if (!tick) { tick = true; setTimeout(() => { tick = false; tbShow(); }, 60); } };
    addEventListener('scroll', later, { passive: true }); addEventListener('resize', later); document.addEventListener('focusin', later); document.addEventListener('focusout', later);
    new MutationObserver(() => { tripBar(); later(); }).observe($('#main'), { attributes: true, attributeFilter: ['data-qv', 'data-sent'] }); }
  new ResizeObserver(() => document.documentElement.style.setProperty('--tb-h', $('.tb-row', tb).offsetHeight + 'px')).observe($('.tb-row', tb));   // ปุ่มน้องราง ข้อความลอย และระยะเลื่อนใช้ความสูงจริง (ตัวอักษรใหญ่แถบสูงขึ้น)
  const goTo = k => {
    if (k === 'date' || k === 'back') { $('#acal').scrollIntoView({ block: 'center' }); return ($('#acal .aday.sel') || $('#acal [data-day][tabindex="0"]'))?.focus({ preventScroll: true }); }
    const el = { car: f.car, dest: destPick.input, people: f.people }[k]; el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true });
  };
  tbSum.onclick = () => tbOpen(tbSheet.hidden);
  tbSheet.onclick = e => { const b = e.target.closest('[data-tb]'); if (!b) return; tbOpen(false); if ($('#main').dataset.qv === '2') toForm(); goTo(b.dataset.tb); };
  tbGo.onclick = () => {
    tbOpen(false);
    if (tbNext === 'send') $('#msg [data-tosend]')?.click(); else if (tbNext === 'calc') { fromBar = true; f.requestSubmit(); } else goTo(tbNext);
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !tbSheet.hidden) { tbOpen(false); tbSum.focus(); } });
  document.addEventListener('click', e => { if (!tbSheet.hidden && !e.target.closest('#tripBar')) tbOpen(false); });

  // ---------- เทียบรถทุกแบบ: เส้นทาง วัน และจำนวนคนเดียวกัน ----------
  document.addEventListener('reviews', () => {
    const on = document.activeElement?.closest?.('#compare [data-car], #compare [data-cmp]'), k = on && (on.dataset.car != null ? `[data-car="${on.dataset.car}"]` : `[data-cmp="${on.dataset.cmp}"]`); compare();
    if (k && !document.activeElement?.closest?.('#compare')) $('#compare ' + k)?.focus({ preventScroll: true });   // วาดตารางใหม่แล้วโฟกัสอยู่ที่เดิม
  });   // โหลดคะแนนรีวิวเสร็จ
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
      if (price == null && !serves({ car: i, stn, dest: destCode(stn), ori })) { noGo++; return null; }   // รถไม่ไปสถานีนี้ (ไปได้แต่ยังไม่มีอัตรา = แสดงให้สอบถามราคา)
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
    $('#cmpSub').textContent = `${sName(ori)} – ${stn} · ${trip ? 'ไป-กลับ' : 'เที่ยวเดียว'}${date ? ` · ${thDate(date)}` : ''}${trip && date && back !== date ? ` ถึง ${thDate(back)}` : ''}${people ? ` · ${people} คน` : ''}`;
    const pic = C => C.imgs.length ? `<img class="cimg" src="${esc(thumbImg(C.imgs[0]))}" alt="" loading="lazy">` : `<span class="cimg">${ic('train', 28)}</span>`;
    const html = `<thead><tr><th scope="col">รถ</th><th scope="col">ต้องใช้</th><th scope="col">คิว</th><th scope="col" class="num">รวมประมาณ</th><th scope="col"><span class="sronly">เลือก</span></th></tr></thead><tbody>${rows.map(r => {
      const [cls, txt] = status(r), cur = +f.car.value === r.i, priced = r.price != null;
      const per = priced && (r.units > 1 || !r.seatsOk) ? `<span class="small muted">ต่อ 1 ${esc(r.C.unit)}${r.seatsOk ? ` ${baht(r.price)}` : ''}</span>` : '';
      return `<tr${cur ? ' class="cur"' : ''} style="--c:${esc(r.C.color)}">
        <th scope="row"><div class="ccar">${pic(r.C)}<div><b>${esc(r.C.name)}</b><span class="small muted">${r.C.seats ? `${r.C.seats} ที่นั่ง/${esc(r.C.unit)}` : 'ไม่ระบุจำนวนที่นั่ง'}</span>${revShort(r.i, false)}${r === best && rows.length > 1 && rows.every(x => x.price == null || x.seatsOk) ? '<span class="badge ok">ราคาต่ำสุดที่ใช้ได้</span>' : ''}</div></div></th>
        <td data-label="ต้องใช้">${r.seatsOk ? `${r.units} ${esc(r.C.unit)}` : 'สอบถาม'}</td>
        <td data-label="คิว"><span class="avail ${cls}">${esc(txt)}</span></td>
        <td class="num sum" data-label="รวมประมาณ"><b class="total">${priced ? baht(r.total) : 'สอบถามราคา'}</b>${per}${priced && r.seatsOk && people > 1 ? `<span class="small muted">คนละประมาณ ${baht(Math.ceil(r.total / people))}</span>` : ''}</td>
        <td class="act">${priced
          ? `<button type="button" class="btn small ${cur ? 'line' : 'soft'}" data-car="${r.i}" aria-pressed="${cur}" aria-label="${cur ? 'เลือกแล้ว' : 'เลือกรถนี้'} · ${esc(r.C.name)}">${cur ? ic('ok', 16) + ' เลือกแล้ว' : 'เลือกรถนี้'}</button>`
          : `<a class="btn small line" href="cars.html#car${r.i}" data-cmp="${r.i}" aria-label="รายละเอียด ${esc(r.C.name)}">รายละเอียด</a>`}</td></tr>`;
    }).join('')}</tbody>`;
    if (html !== cmpDrawn) $('#cmpTable').innerHTML = cmpDrawn = html;
    $('#cmpNote').textContent = [date ? '' : 'ยังไม่ได้เลือกวัน จึงแสดงอัตราวันจันทร์–ศุกร์',
      people ? '' : 'ระบุจำนวนผู้เดินทางเพื่อคำนวณจำนวนคัน',
      people && rows.some(r => !r.seatsOk) ? 'รถที่ยังไม่ระบุจำนวนที่นั่งคำนวณจำนวนคันไม่ได้ กรุณาสอบถามความจุจากเจ้าหน้าที่' : '',
      noGo ? `รถ ${noGo} ประเภทไม่ให้บริการเส้นทางนี้` : '',
      rows.some(r => r.price == null) ? 'รถที่ยังไม่มีอัตราในเว็บไซต์ กรุณาสอบถามราคาจากเจ้าหน้าที่' : '',
      rows.some(r => r.price != null && r.units > 1) ? 'คำขอหนึ่งรายการเช่าได้ 1 หน่วย หากต้องใช้หลายหน่วยกรุณาส่งคำขอทีละรายการหรือติดต่อเจ้าหน้าที่' : ''].filter(Boolean).join(' · ');
  }
  // ---------- เทียบราคาและคิววันใกล้เคียง: ไม่ต้องกดลองทีละวัน (ไป-กลับ คงจำนวนคืนเท่าเดิม) ----------
  const FLEX_DAYS = 7;
  let flexDrawn = '';
  const wdName = d => toDate(d).toLocaleDateString(LOC(), { weekday: 'short' });
  function flexDays() {
    const box = $('#flexBox'); if (!box) return;
    const car = +f.car.value, C = CARS[car], stn = f.dest.value, ori = f.ori.value, trip = +f.trip.value;
    if (!C || !startPrice(C) || !shownStations().some(s => s.name === stn) || !ori || ori === stn || !serves({ car, stn, dest: destCode(stn), ori })) { box.hidden = true; return; }
    const base = { car, stn, dest: destCode(stn), ori, trip };
    const sel = f.date.value && toDate(f.date.value) >= first ? f.date.value : '';
    let len = trip && sel && f.back.value >= sel ? Math.round((toDate(f.back.value) - toDate(sel)) / 864e5) : 0;
    if (len > MAX_TRIP_DAYS) len = 0;
    const priceFor = d => priceOf({ ...base, date: d, back: trip ? iso(addDays(toDate(d), len)) : undefined });
    const row = $('#flexRow'), note = $('#flexNote');
    const what = `${trip ? 'ไป-กลับ' : 'เที่ยวเดียว'} · ${C.name}`;
    if (!sel) {   // ยังไม่เลือกวัน: บอกราคาวันธรรมดา กับ เสาร์–อาทิตย์ (1 ม.ค. 2001 เป็นวันจันทร์)
      const wk = priceOf({ ...base, date: '2001-01-01', back: trip ? '2001-01-01' : undefined }), we = priceOf({ ...base, date: '2001-01-06', back: trip ? '2001-01-06' : undefined });
      if (wk == null || we == null) { box.hidden = true; return; }
      box.hidden = false; flexDrawn = '';
      $('#flexSub').textContent = '';
      row.innerHTML = ''; row.hidden = true;
      note.innerHTML = `ราคาประมาณ${trip ? ' (ไปและกลับวันเดียวกัน)' : ''}: วันจันทร์–ศุกร์ <b>${baht(wk)}</b> · วันเสาร์–อาทิตย์ <b>${baht(we)}</b>${wk === we ? '' : ` · ต่างกัน ${baht(Math.abs(we - wk))}`}<br><span class="small muted">เลือกวันเดินทางในปฏิทินเพื่อเปรียบเทียบราคาและคิวรายวัน</span>`;
      return;
    }
    const start = addDays(toDate(sel), -3) < first ? new Date(first) : addDays(toDate(sel), -3);
    const items = Array.from({ length: FLEX_DAYS }, (_, k) => {
      const d = iso(addDays(start, k)), s = freeSpan(car, d, iso(addDays(toDate(d), len)));
      return { d, price: priceFor(d), left: s.left, closed: s.closed };
    }).filter(i => toDate(i.d) <= addDays(today(), MAX_AHEAD_DAYS));   // ไม่แสดงวันที่เกินกำหนดรับล่วงหน้า
    const ref = priceFor(sel), avail = items.filter(i => i.left > 0 && i.price != null);
    const html = items.map(i => {
      const isSel = i.d === sel, ok = i.left > 0;
      const diff = ref != null && i.price != null ? i.price - ref : null;
      const cls = ['fday', ok ? (i.left < capOn(car, i.d) ? 'st-few' : 'st-free') : i.closed ? 'st-closed' : 'st-full', isSel ? 'sel' : ''].filter(Boolean).join(' ');
      const stat = ok ? (i.left < capOn(car, i.d) ? `เหลือ ${i.left}` : 'ว่าง') : i.closed ? 'ปิด' : 'เต็ม';
      const amt = diff == null ? '' : Math.abs(diff).toLocaleString('th-TH');
      const cmp = isSel ? 'วันที่เลือก' : !ok || diff == null ? '' : diff === 0 ? 'เท่ากัน' : diff < 0 ? `ต่ำกว่า ${amt}` : `สูงกว่า ${amt}`;
      const spoken = isSel ? 'วันที่เลือกอยู่' : !ok || diff == null ? '' : diff === 0 ? 'ราคาเท่ากับวันที่เลือก' : `${diff < 0 ? 'ต่ำกว่า' : 'สูงกว่า'}วันที่เลือก ${amt} บาท`;
      const label = `${dayLong(i.d)} ${thDate(i.d)} ราคาประมาณ ${i.price == null ? 'สอบถามเจ้าหน้าที่' : baht(i.price)} ${stat} ${spoken}`.trim();
      return `<li><button type="button" class="${cls}" data-day="${i.d}" aria-pressed="${isSel}"${ok ? '' : ' aria-disabled="true"'} aria-label="${esc(label)}">
        <span class="fd">${wdName(i.d)} ${toDate(i.d).getDate()} ${toDate(i.d).toLocaleDateString(LOC(), { month: 'short' })}</span>
        <b class="fp">${i.price == null ? 'สอบถาม' : i.price.toLocaleString('th-TH')}${i.price == null ? '' : '<small> บาท</small>'}</b>
        <span class="fs">${stat}</span>
        <span class="fx${!isSel && diff < 0 ? ' dn' : !isSel && diff > 0 ? ' up' : ''}">${esc(cmp)}</span></button></li>`;
    }).join('');
    $('#flexSub').textContent = `ราคาประมาณ ${what}${trip && len ? ` · ${len} คืน` : ''} · เลือกวันเพื่อเปลี่ยนวันเดินทาง`;
    box.hidden = false; row.hidden = false;
    // วันที่ว่าง ต่ำกว่าวันที่เลือก และใกล้วันที่เลือกที่สุด
    const lo = avail.length ? Math.min(...avail.map(i => i.price)) : null;
    const near = (a, b) => Math.abs(toDate(a.d) - toDate(sel)) - Math.abs(toDate(b.d) - toDate(sel));
    const best = lo != null && ref != null && lo < ref ? avail.filter(i => i.price === lo).sort(near)[0] : null;
    note.innerHTML = ref == null ? 'วันที่เลือกยังไม่มีอัตราในเว็บไซต์ กรุณาสอบถามราคาจากเจ้าหน้าที่'
      : best ? `ประหยัดได้ <b>${baht(ref - lo)}</b> หากเลือกวันที่มีป้าย "ต่ำกว่า" เช่น วัน${wdName(best.d)}ที่ ${thDate(best.d)} <span class="small muted">(อัตราจันทร์–ศุกร์ต่ำกว่าเสาร์–อาทิตย์ · ว่างตามคิวล่าสุด)</span>`
      : !avail.length ? 'ช่วงนี้ไม่มีวันว่าง โปรดเลื่อนปฏิทินไปเดือนอื่น'
      : avail.some(i => i.price > ref) ? 'วันที่เลือกเป็นวันที่ราคาต่ำสุดที่ว่างในช่วงนี้' : 'ราคาเท่ากันทุกวันที่ว่างในช่วงนี้';
    if (html !== flexDrawn) row.innerHTML = flexDrawn = html;
  }
  $('#flexRow').onclick = e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    const d = b.dataset.day;
    if (b.getAttribute('aria-disabled') === 'true') return toast(`${thDate(d)} ${b.classList.contains('st-closed') ? 'ปิดให้เช่า' : 'เต็มแล้ว'} กรุณาเลือกวันอื่น`, true, 'day');
    toastOff('day');
    const len = f.trip.value === '1' && f.date.value && f.back.value >= f.date.value ? Math.round((toDate(f.back.value) - toDate(f.date.value)) / 864e5) : 0;
    f.date.value = d;
    if (f.trip.value === '1') f.back.value = iso(addDays(toDate(d), Math.min(len, MAX_TRIP_DAYS)));
    calView = toDate(d); calView.setDate(1);
    syncBack(); unmark(holderOf(f.date)); clear(); availCal();
    $(`#flexRow [data-day="${d}"]`)?.focus({ preventScroll: true });   // วาดใหม่แล้ว โฟกัสกลับมาที่วันที่เลือก
  };
  $('#cmpTable').onclick = e => {
    const b = e.target.closest('[data-car]'); if (!b) return;
    f.car.value = b.dataset.car; if (main.dataset.qv === '2') toForm(); clear(); availCal(); kmHint();
    toast('เลือก ' + CARS[+b.dataset.car].name + ' แล้ว');
    $('#calc').scrollIntoView({ block: 'center' }); $('#calc').focus({ preventScroll: true });
  };
  $('#shareTrip').onclick = async () => {
    const p = new URLSearchParams({ car: f.car.value, ori: f.ori.value, stn: f.dest.value });
    if (f.date.value) p.set('date', f.date.value);
    if (f.trip.value === '1') { p.set('trip', '1'); if (f.back.value) p.set('back', f.back.value); }
    if (+f.people.value > 0) p.set('people', f.people.value);
    const link = new URL('quote.html?' + p, location.href).href;   // ไม่มีชื่อหรือเบอร์โทรในลิงก์
    if (canShare()) {
      try { await navigator.share({ title: 'ราคาและคิวเช่ารถจัดเฉพาะ', url: link }); return; }
      catch (e) { if (e.name === 'AbortError') return; }   // ผู้ใช้กดปิดเอง · ผิดพลาดอย่างอื่น = คัดลอกแทน
    }
    try { await navigator.clipboard.writeText(link); copied($('#shareTrip')); }
    catch { prompt('คัดลอกลิงก์นี้', link); }
  };
  const canShare = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
  if (canShare()) $('#shareTrip').textContent = 'แชร์ลิงก์การเดินทางนี้';
  const turn = n => {   // เปลี่ยนเดือน: ปฏิทินเลื่อนเข้าตามทิศที่กด
    calView.setMonth(calView.getMonth() + n); availCal();
    if (!calm()) $('#acal').animate([{ opacity: .2, transform: `translateX(${n * 20}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' });
  };
  $('#calPrev').onclick = () => turn(-1);
  $('#calNext').onclick = () => turn(1);
  // มือถือ: ปัดปฏิทินซ้าย/ขวาเพื่อเปลี่ยนเดือน (ปุ่มลูกศรยังใช้ได้) · ปัดขึ้นลงคือเลื่อนหน้าตามปกติ
  { let p = null; const cal = $('#acal');
    cal.addEventListener('touchstart', e => { p = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    cal.addEventListener('touchcancel', () => { p = null; });
    cal.addEventListener('touchend', e => {
      if (!p) return; const t = e.changedTouches[0], dx = t.clientX - p[0], dy = t.clientY - p[1]; p = null;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const b = $(dx < 0 ? '#calNext' : '#calPrev'); if (!b.disabled) b.click();
    }, { passive: true });
    // กำลังเลือกวันกลับ: แสดงช่วงวันล่วงหน้าเมื่อชี้หรือโฟกัสที่วัน
    const pre = e => { const d = pickBack && f.date.value ? e.target.closest?.('[data-day]:not([disabled]):not([aria-disabled=true])')?.dataset.day : '';
      $$('[data-day]', cal).forEach(x => x.classList.toggle('pre', !!d && x.dataset.day > f.date.value && x.dataset.day <= d)); };
    cal.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') pre(e); }); cal.addEventListener('focusin', pre);
    cal.addEventListener('pointerleave', () => pre({ target: cal })); }
  $('#leadNote').onclick = e => { if (e.target.closest('#goFirst')) { calView = new Date(first.getFullYear(), first.getMonth(), 1); availCal(); $('#calMonth').scrollIntoView({ block: 'nearest' }); } };
  // แป้นพิมพ์: ลูกศร = วัน/สัปดาห์ (ข้ามเดือนได้) · Home/End = ต้นเดือน/สิ้นเดือน · Page Up/Page Down = เดือนก่อน/ถัดไป
  const calDay = (d, dir) => {   // วันที่เลือกได้ที่ใกล้ d ที่สุดไปทาง dir ภายในช่วงที่รับจอง
    const last = addDays(today(), MAX_AHEAD_DAYS);
    if (d < first) d = new Date(first); if (d > last) d = last;
    if (iso(d).slice(0, 7) !== iso(calView).slice(0, 7)) { calView = new Date(d.getFullYear(), d.getMonth(), 1); availCal(); }
    const all = $$('#acal [data-day]:not([disabled])'), want = iso(d);
    const to = all.find(x => x.dataset.day === want) || (dir > 0 ? all.find(x => x.dataset.day > want) : [...all].reverse().find(x => x.dataset.day < want));
    if (to) { all.forEach(x => x.tabIndex = -1); to.tabIndex = 0; to.focus(); }
  };
  $('#acal').onkeydown = e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    const d = toDate(b.dataset.day), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const month = n => { const m = new Date(d.getFullYear(), d.getMonth() + n, 1); return new Date(m.getFullYear(), m.getMonth(), Math.min(d.getDate(), new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate())); };
    if (step) calDay(addDays(d, step), step);
    else if (e.key === 'Home') calDay(new Date(d.getFullYear(), d.getMonth(), 1), 1);
    else if (e.key === 'End') calDay(new Date(d.getFullYear(), d.getMonth() + 1, 0), -1);
    else if (e.key === 'PageUp') calDay(month(-1), 1);
    else if (e.key === 'PageDown') calDay(month(1), 1);
    else return;
    e.preventDefault();
  };
  $('#acal').onclick = e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    if (b.getAttribute('aria-disabled') === 'true') return toast(`${thDate(b.dataset.day)} ${b.classList.contains('closed') ? 'ปิดให้เช่า' : 'เต็มแล้ว'} กรุณาเลือกวันอื่น`, true, 'day');
    const day = b.dataset.day, rt = f.trip.value === '1';
    if (rt && pickBack && f.date.value && day >= f.date.value) {
      if (Math.round((toDate(day) - toDate(f.date.value)) / 864e5) > MAX_TRIP_DAYS) return toast(`วันกลับต้องไม่เกิน ${MAX_TRIP_DAYS} วันหลังวันไป`, true, 'day');
      toastOff('day'); f.back.value = day; pickBack = false; unmark(holderOf(f.date)); clear(); availCal();
      $(`#acal [data-day="${day}"]`)?.focus({ preventScroll: true });
      return;
    }
    toastOff('day'); f.date.value = day; f.back.value = day; pickBack = rt; syncBack(); unmark(holderOf(f.date)); clear(); availCal();
    $(`#acal [data-day="${b.dataset.day}"]`)?.focus({ preventScroll: true });   // วาดปฏิทินใหม่แล้ว โฟกัสกลับมาที่วันที่เลือก
  };
  f.car.addEventListener('change', () => { availCal(); kmHint(); });
  f.back.addEventListener('change', () => { pickBack = false; availCal(); });
  f.date.addEventListener('change', () => { pickBack = f.trip.value === '1'; syncBack(); if (f.date.value) { calView = toDate(f.date.value); calView.setDate(1); } availCal(); });

  // วันกลับ: แสดงเฉพาะไป-กลับ ต้องไม่ก่อนวันไป (ขากลับคิดอัตราของวันกลับ)
  function syncBack() {
    const rt = f.trip.value === '1';
    $('#backWrap').hidden = !rt;
    f.back.min = f.date.value || iso(first);
    f.back.max = f.date.value ? iso(addDays(toDate(f.date.value), MAX_TRIP_DAYS)) : '';
    if (rt && f.date.value && (!f.back.value || f.back.value < f.date.value)) f.back.value = f.date.value;
  }
  f.addEventListener('change', e => { if (e.target.name === 'trip') { syncBack(); pickBack = f.trip.value === '1' && !!f.date.value; availCal(); } });
  // เติมวัน รูปแบบ และจำนวนคน จากลิงก์ที่แชร์หรือการค้นหาครั้งก่อน · ค่าที่ไม่ถูกต้องหรือจองไม่ทันจะไม่เติม
  function fillTrip(p) {
    const day = k => { const v = String(p.get(k) || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return ''; const d = toDate(v); return !isNaN(d) && iso(d) === v && v >= iso(first) && d <= addDays(today(), MAX_AHEAD_DAYS) ? v : ''; };   // ไม่รับวันที่ไม่มีจริง (02-30) หรือไกลเกินที่ฐานข้อมูลรับ
    if (p.get('trip') === '1') f.trip.value = '1';
    if (day('date')) { f.date.value = day('date'); calView = toDate(f.date.value); calView.setDate(1); }
    if (day('back') && day('back') >= f.date.value) f.back.value = day('back');
    const n = parseInt(p.get('people'), 10);
    if (n >= 1 && n <= 999) { f.people.value = n; f.people.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  fillTrip(params);
  syncBack();
  tripReady = true;
  availCal();
  ['input', 'change'].forEach(ev => [f, f.dest, f.ori].forEach(el => el.addEventListener(ev, () => { compare(); flexDays(); saveTrip(); tripBar(); })));

  const say = (html, cls = '') => {
    const icon = cls === 'ok' ? 'ok' : cls === 'bad' ? 'alert' : 'help';
    $('#msg').innerHTML = html ? `<div class="note ${cls}">${ic(icon)}<div>${html}</div></div>` : '';
  };
  // ---------- ข้อความผิดพลาดติดกับช่องที่ผิด ----------
  const holderOf = el => el.closest('.checkbox') || el.closest('.lab, label') || el.closest('.stpbox') || el.closest('#availCard') || (el.name === 'date' || el.name === 'back' ? $('#availCard') : null);
  function unmark(holder) {
    if (!holder) return;
    errTitle(false);
    holder.querySelector('.ferr')?.remove();
    holder.querySelectorAll('[aria-invalid]').forEach(x => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
    if (holder.id === 'availCard') [f.date, f.back].forEach(h => { h.removeAttribute('aria-invalid'); h.removeAttribute('aria-describedby'); });   // วันเดินทางเป็นช่องซ่อน ข้อความผิดพลาดอยู่ที่ปฏิทิน
  }
  const calFocus = () => ($('#acal [data-day][tabindex="0"]') || $('#acal [data-day]:not([disabled])'))?.focus();
  const goErr = el => el === f.date || el === f.back ? calFocus() : el === oriPick.input ? oriPick.focus() : el === destPick.input ? destPick.focus() : el.focus();
  const pageTitle = document.title, errTitle = on => { document.title = on ? `${window.I18N ? I18N.t('ข้อผิดพลาด') : 'ข้อผิดพลาด'}: ${pageTitle}` : pageTitle; };
  // ช่องเดียว = โฟกัสที่ช่องนั้น · หลายช่อง = ข้อความใต้ทุกช่อง + สรุปที่กดไปแต่ละช่องได้ (ผู้ใช้แก้ครบในรอบเดียว)
  function failAll(list) {
    if (list.length === 1) return fail(list[0][0], list[0][1]);
    list.forEach(([el, text]) => mark(el, text));
    const inCf = cf.contains(list[0][0]), html = `<b>กรุณาแก้ไข ${list.length} จุด</b><ul class="errsum">${list.map(([, t], i) => `<li><button type="button" class="linkish" data-err="${i}">${t}</button></li>`).join('')}</ul>`;
    if (inCf) $('#cfMsg').innerHTML = `<div class="note bad">${ic('alert')}<div>${html}</div></div>`; else say(html, 'bad');
    const box = $(inCf ? '#cfMsg .note' : '#msg .note'), sum = `กรุณาแก้ไข ${list.length} จุด`; box.tabIndex = -1; box.setAttribute('role', 'group'); box.setAttribute('aria-label', window.I18N ? I18N.t(sum) : sum); box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    box.onclick = e => { const b = e.target.closest('[data-err]'); if (b) goErr(list[+b.dataset.err][0]); };
    errTitle(true);
  }
  function fail(el, text, focus = () => goErr(el)) {
    mark(el, text);
    if (!cf.contains(el)) say(text, 'bad');   // ช่องในแบบส่งคำขอ: ไม่ทับผลว่าง/ราคาด้านบน (โฟกัสที่ช่องแล้วอ่านข้อความให้)
    errTitle(true); focus();
  }
  function mark(el, text) {
    const holder = holderOf(el);
    unmark(holder);
    const m = document.createElement('span');
    m.className = 'ferr'; m.id = 'err-' + (el.name || el.id); m.innerHTML = text;
    const picker = el.closest('#oriPick, #destPick');   // วางข้อความใต้ช่องที่ผิดพอดี
    if (el === f.date || el === f.back) $('#calPick').after(m); else if (picker) picker.after(m); else if (el.type === 'checkbox') holder.append(m); else el.after(m);
    el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', m.id);
  }

  // แถบบอกขั้นตอน: 0 = กรอกการเดินทาง · 1 = เห็นราคาแล้ว · 2 = ส่งคำขอแล้ว
  const step = n => { window.stepGo?.(n); $$('#progress li').forEach((li, i) => {
    li.toggleAttribute('data-done', i < n);
    if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  }); };

  // ---------- แยกเป็น 2 หน้า: 1 = กรอกการเดินทาง · 2 = ผลตรวจคิว/ราคา และส่งคำขอ (ไม่ต้องเลื่อนลงยาว) ----------
  const main = $('#main'), topBar = () => $('.sp') || $('#progress');
  const toTop = () => topBar().scrollIntoView({ block: 'start', behavior: 'auto' });
  main.dataset.qv = '1';
  let was = null;   // ผลที่เพิ่งออกมา (ปุ่มไปข้างหน้าของเบราว์เซอร์เปิดกลับได้ ถ้ายังไม่ได้แก้ฟอร์ม)
  function toForm() {   // กลับไปแก้การเดินทาง: ค่าที่กรอกไว้ยังอยู่ครบ
    if (history.state?.qv === 2) history.replaceState(null, '');   // แก้จากแถบสรุปหรือตารางเทียบรถ: ปุ่มย้อนกลับต้องไม่คืนข้อความของผลเก่า
    if (main.dataset.qv !== '2') return;
    was = { msg: $('#msg').innerHTML, sent: main.dataset.sent };
    main.dataset.qv = '1'; main.dataset.back = '1'; delete main.dataset.sent; errTitle(false); say(''); step(0); toTop();
  }
  let hold = null, playing = false;   // ระหว่างตรวจคิว: เลื่อนการเปลี่ยนเป็นหน้า 2 ไว้ให้ปุ่มเล่นภาพเคลื่อนไหวจนจบก่อน
  function toResult() {
    if (hold) { hold.want = true; return; }
    if (main.dataset.qv === '2') return;
    main.dataset.qv = '2';
    try { history.pushState({ qv: 2 }, ''); } catch {}   // ปุ่มย้อนกลับของเบราว์เซอร์/มือถือ กลับมาหน้ากรอกได้
  }
  $('#qBack').onclick = () => { if (history.state && history.state.qv === 2) history.back(); else toForm(); };
  addEventListener('popstate', e => {
    if (!(e.state && e.state.qv === 2 && was && $('#result').children.length)) return toForm();
    main.dataset.qv = '2'; if (was.sent) main.dataset.sent = was.sent;
    $('#msg').innerHTML = was.msg; step(was.sent ? 2 : 1); toTop();
  });

  const cf = $('#cf');
  let pending = null;   // ใบประเมินที่รอกรอกชื่อแล้วส่ง
  // ร่างข้อมูลผู้ติดต่อ: กันหายเมื่อรีเฟรช/เบราว์เซอร์ในแอปโหลดหน้าใหม่ (sessionStorage เท่านั้น ปิดแท็บแล้วหาย · ไม่เก็บการยินยอม)
  const DRAFT = ['name', 'org', 'phone', 'email', 'msg'], msgLeft = $('#msgLeft');
  const msgCount = () => { if (msgLeft && cf.msg) { const n = 500 - cf.msg.value.length; msgLeft.textContent = n <= 100 ? `เหลือ ${n} ตัวอักษร` : ''; } };
  try { const d = JSON.parse(sessionStorage.getItem('charterDraft') || 'null'); if (d && typeof d === 'object') DRAFT.forEach(k => { if (typeof d[k] === 'string' && cf.elements[k] && !cf.elements[k].value) cf.elements[k].value = d[k].slice(0, 500); }); } catch {}
  msgCount();
  // ล้างข้อมูลจากเครื่องแล้วกดย้อนกลับ: เบราว์เซอร์คืนชื่อและเบอร์ที่เคยพิมพ์ให้เอง จึงล้างซ้ำเมื่อไม่มีฉบับร่างเก็บไว้
  const dropTyped = () => { try { if (sessionStorage.getItem('charterDraft')) return; } catch { return; } DRAFT.forEach(k => { if (cf.elements[k]) cf.elements[k].value = ''; }); msgCount(); };
  dropTyped(); addEventListener('pageshow', dropTyped);
  cf.addEventListener('input', () => { msgCount(); try { sessionStorage.setItem('charterDraft', JSON.stringify(Object.fromEntries(DRAFT.map(k => [k, cf.elements[k] ? cf.elements[k].value : ''])))); } catch {} });
  const parkContact = () => { cf.hidden = true; $('#cfHome').append(cf); };   // ย้ายแบบฟอร์มออกก่อนวาดผลใหม่ (ค่าที่กรอกไว้ไม่หาย)
  let rev = 0;   // นับครั้งที่ผู้ใช้แก้ฟอร์ม: ถ้าแก้ระหว่างตรวจคิว/เล่นภาพเคลื่อนไหว ไม่วาดผลเก่าทับ
  const clear = own => { if (own !== true) rev++; say(''); pending = null; parkContact(); $('#result').innerHTML = ''; delete main.dataset.sent; step(0); };

  f.addEventListener('input', e => { unmark(holderOf(e.target)); clear(); });
  f.addEventListener('change', e => unmark(holderOf(e.target)));
  [f.dest, f.ori].forEach(h => h.addEventListener('change', () => { unmark(holderOf(h)); clear(); }));
  // ตรวจหมายเลขโทรศัพท์ทันทีที่ออกจากช่อง (รอให้การกดปุ่มจบก่อน หน้าจะได้ไม่เลื่อนหนีนิ้ว) · ถูกต้อง = เครื่องหมายถูกในช่อง
  const tel = cf.elements.phone, telOk = () => tel.classList.toggle('okf', !telError(tel.value));
  tel.addEventListener('input', telOk); tel.addEventListener('focus', telOk);
  tel.addEventListener('blur', () => { telOk(); setTimeout(() => { if (tel.value.trim() && telError(tel.value) && document.activeElement !== tel && tel.offsetParent && !$('.ferr', holderOf(tel))) { mark(tel, telError(tel.value)); copied(null, telError(tel.value)); } }, 300); });
  ['input', 'change'].forEach(ev => cf.addEventListener(ev, e => { unmark(holderOf(e.target)); if (!$('.ferr', cf)) $('#cfMsg').innerHTML = ''; }));

  // ---------- ค้นหาครั้งล่าสุดบนเครื่องนี้ (ไม่มีชื่อหรือเบอร์โทร) ----------
  const LAST = 'charterLast';
  (() => {
    if ([...params.keys()].length) return;   // มาจากลิงก์ ไม่ต้องเสนอ
    let last; try { last = JSON.parse(localStorage.getItem(LAST)); } catch {}
    if (!last || typeof last !== 'object') return;
    const p = new URLSearchParams(Object.entries(last).filter(([, v]) => v != null && v !== ''));
    const stn = stationOf(p.get('stn'))?.name;
    if (!stn || String(p.get('date')) < iso(first)) return;
    $('#recent').hidden = false;
    $('#recent').innerHTML = `<span class="small muted">ค้นหาครั้งก่อน:</span> <button type="button" class="qchip">${esc(stn)} · ${thDate(p.get('date'))}</button>`;
    $('#recent button').onclick = () => {
      pick(f.car, p.get('car'));
      if (p.get('ori')) oriPick.set(p.get('ori'), false);
      destPick.set(stn, false);
      f.trip.value = '0'; f.back.value = ''; pickBack = false;   // ครั้งก่อนเป็นเที่ยวเดียว: ไม่ค้างไป-กลับที่เลือกอยู่
      fillTrip(p); syncBack(); availCal(); kmHint();
      $('#recent').hidden = true; $('#calc').focus();
    };
  })();

  f.onsubmit = async e => {
    e.preventDefault();
    const bar = fromBar; fromBar = false;
    if (hold || playing) return;   // กำลังตรวจ/เล่นภาพเคลื่อนไหวอยู่
    const h = hold = { want: false }, r0 = rev;
    if (bar) { tbGo.setAttribute('aria-busy', 'true'); tbGo.textContent = 'กำลังตรวจคิวและราคา'; }
    try { await calc(e); } finally { hold = null; if (bar) { tbGo.removeAttribute('aria-busy'); tripBar(); } }
    if (bar && !h.want) { const n = $('#msg > *'); if (n && !inView(n)) n.scrollIntoView({ block: 'center' }); }   // ไม่ได้ราคา (เต็ม ปิด ไม่มีอัตรา): พาไปที่เหตุผล เพราะข้อความอยู่ใต้ปุ่มใหญ่ซึ่งอยู่นอกจอ
    if (!h.want || rev !== r0) return;   // ตรวจไม่ผ่านหรือไม่มีผลให้แสดง: ไม่เล่นภาพเคลื่อนไหว
    playing = true;
    try { if (!bar) await window.CalcBtn?.play($('#calc')); } finally { playing = false; }   // กดจากแถบล่าง: ปุ่มใหญ่อยู่นอกจอ ไม่ต้องรอภาพเคลื่อนไหว
    if (rev !== r0) return;   // ผู้ใช้แก้ข้อมูลระหว่างรอ: อยู่หน้ากรอกต่อ
    toResult(); toTop();
  };
  async function calc(e, again) {
    clear(true); const r0 = rev, c0 = cfgVersion;
    const v = Object.fromEntries(new FormData(f));
    const car = +v.car, trip = +v.trip, to = shownStations().find(s => s.name === v.dest);
    $$('.ferr', f).forEach(m => unmark(holderOf(m)));

    // ตรวจทุกช่องก่อน แล้วแจ้งพร้อมกัน เรียงตามลำดับในฟอร์ม
    const C = CARS[car], ppl = String(v.people || '').trim(), errs = [], bad = (el, t) => errs.push([el, t]);
    const oriOk = v.ori && (isBkk(v.ori) || stationOf(v.ori));
    if (!C || C.hidden) bad(f.car, 'กรุณาเลือกประเภทรถ');
    if (!oriOk) bad(oriPick.input, 'กรุณาเลือกสถานีต้นทาง (พิมพ์รหัสหรือชื่อ แล้วกดเลือกจากรายการ)');
    if (!to) bad(destPick.input, 'กรุณาเลือกสถานีปลายทาง (พิมพ์รหัสหรือชื่อ แล้วกดเลือกจากรายการ)');
    else if (oriOk && v.ori === to.name) bad(oriPick.input, 'สถานีต้นทางและปลายทางต้องไม่ใช่สถานีเดียวกัน');
    if (!v.date) bad(f.date, 'กรุณาเลือกวันเดินทาง');
    else if (toDate(v.date) > addDays(today(), MAX_AHEAD_DAYS)) bad(f.date, `รับคำขอล่วงหน้าไม่เกิน ${MAX_AHEAD_DAYS} วัน กรุณาเลือกวันเดินทางที่ใกล้กว่านี้`);
    else if (toDate(v.date) < first) bad(f.date, `ต้องยื่นล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการ วันแรกที่เลือกได้คือ <b>${thDate(iso(first))}</b>`);
    if (!ppl) bad(f.people, 'กรุณากรอกจำนวนผู้เดินทาง');
    else if (!/^[0-9]+$/.test(ppl) || +ppl < 1 || +ppl > 999) bad(f.people, 'จำนวนผู้เดินทางต้องเป็นจำนวนเต็ม 1–999 คน');
    if (errs.length) return failAll(errs);
    const stn = to.name, dest = destCode(stn), ori = v.ori;
    // ฐานข้อมูลตรวจสถานีด้วยรายชื่อที่เจ้าหน้าที่อัปเดตไว้ ถ้ายังเป็นรุ่นเก่าจะปฏิเสธสถานีใหม่ จึงแจ้งก่อนส่ง
    const unknown = [[stn, destPick], [ori, oriPick]].find(([n]) => SB_ON && !isBkk(n) && !dbKnows(n));
    if (unknown) return say(`${esc(sName(unknown[0]))} ยังไม่เปิดรับคำขอทางเว็บไซต์ในขณะนี้ (อยู่ระหว่างปรับปรุงรายชื่อสถานี) กรุณาเลือกสถานีอื่น ลองอีกครั้งภายหลัง หรือติดต่อเจ้าหน้าที่ โทร. ${esc(telText())}`, 'bad'), unknown[1].focus();
    if (!startPrice(C)) return say(`<b>${esc(C.name)}</b> ยังไม่มีตารางอัตราในเว็บไซต์ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร. ${esc(telText())}
      <br><span class="small">ดูวันที่รถว่างได้จากปฏิทินด้านบน</span>`, 'bad');
    // วันกลับ (ไป-กลับ): ว่าง = กลับวันเดียวกัน
    const back = trip ? (v.back || v.date) : v.date;
    if (back < v.date) return fail(f.back, 'วันเดินทางกลับต้องไม่ก่อนวันเดินทางไป');
    const len = Math.round((toDate(back) - toDate(v.date)) / 864e5);
    if (len > MAX_TRIP_DAYS) return say(`วันเดินทางกลับห่างจากวันไปได้ไม่เกิน ${MAX_TRIP_DAYS} วัน กรณีนานกว่านี้กรุณาติดต่อเจ้าหน้าที่`, 'bad'), f.back.focus();
    const want = { car, stn, dest, ori, date: v.date, trip, back };
    const price = priceOf(want);
    if (price == null && serves(want)) return say(`<b>${esc(C.name)}</b> ยังไม่มีอัตราของเส้นทางหรือวันที่เลือกในเว็บไซต์ กรุณาสอบถามราคาจากเจ้าหน้าที่ โทร. ${esc(telText())}`, 'bad');
    if (price == null) {
      const noOri = priceOf({ ...want, ori: '' }) != null;   // ปลายทางไปได้ แต่ต้นทางไม่ให้บริการ
      return say(`${esc(C.name)} ไม่ให้บริการ${noOri ? `ที่สถานีต้นทาง${esc(String(ori).replace(/^สถานี/, ''))}` : `ไป${esc(sName(stn))}`} กรุณาเลือกสถานีหรือกลุ่มรถอื่น หรือติดต่อเจ้าหน้าที่`, 'bad');
    }

    try { localStorage.setItem('charterLast', JSON.stringify({ car, ori, stn, date: v.date, trip: trip || '', back: trip ? back : '', people: v.people })); } catch {}
    say('กำลังตรวจสอบข้อมูลล่าสุด…');
    showSync(await syncAll());               // ดึงคิวล่าสุดก่อนตอบ
    destPick.refresh(); oriPick.refresh();   // รายชื่อสถานีถูกสร้างใหม่ตอนซิงก์ ให้ช่องเลือกชี้ไปที่ชุดใหม่
    if (rev !== r0) return;                  // ผู้ใช้แก้ฟอร์มระหว่างรอ: ไม่วาดผลของข้อมูลเดิม
    if (cfgVersion !== c0 && !again) return calc(e, true);   // อัตราหรือเงื่อนไขเพิ่งเปลี่ยน: ตรวจและคำนวณใหม่ทั้งหมดด้วยค่าล่าสุด
    availCal();                              // ปฏิทินวันว่างใช้คิวล่าสุดด้วย
    const span = len ? `ช่วง ${thDate(v.date)} – ${thDate(back)}` : `วันที่ ${thDate(v.date)}`;
    bumpOnce('check');
    const { left, day, closed } = freeSpan(car, v.date, back);   // ไป-กลับคนละวัน: รถต้องว่างทุกวันจนถึงวันกลับ
    if (left <= 0) {
      sbBump('full:' + car);
      const alt = nearbyFree(car, v.date, len), why = closuresOn(car, day).map(c => c.note).filter(Boolean)[0];
      return say(`<b>${closed ? 'ปิดให้เช่า' : 'เต็ม'}</b> ${CARS[car].name} ${len ? `วันที่ ${thDate(day)} (อยู่ใน${span})` : span} ${closed ? `ไม่เปิดให้เช่า${why ? ` (${esc(why)})` : ''}` : 'ไม่ว่างแล้ว'} ไม่จำเป็นต้องเดินทางมาติดต่อ<br>
        ${alt.length ? `วัน${len ? 'ออกเดินทาง' : 'ที่'}ว่างใกล้เคียง: ` + alt.map(d => `<button type="button" class="btn small soft" data-date="${d}">${thDate(d)}</button>`).join(' ') : 'กรุณาเลือกกลุ่มรถอื่น'}`, 'bad');
    }
    const offline = lastSync.source === 'sberr';   // ดึงคิวไม่สำเร็จ = ยังไม่ได้ตรวจจริง ห้ามบอกว่าว่าง
    const head = offline
      ? `<b>ยังตรวจสอบข้อมูลล่าสุดไม่ได้</b> ${esc(lastSync.err)}<br>จึงยังยืนยันไม่ได้ว่า${span} มีรถว่าง · ดูราคาได้ตามปกติ และกรุณาตรวจสอบอีกครั้งเมื่อเชื่อมต่ออินเทอร์เน็ตได้แล้ว`
      : `<b>ว่าง</b> เหลือ ${left} จาก ${capOn(car, day)} ${esc(C.unit)} ${span}${closedUnits(car, day) ? ' <span class="small muted">(บางคันปิดซ่อมบำรุง)</span>' : ''}
      <span class="small muted">(ตรวจเมื่อ ${nowText()})</span>`;
    const dep = Math.round(price * RULES.depositPct / 100), wn = waitingIn(car, v.date, back || v.date).length;
    const waitMsg = offline || !wn ? '' : `<span class="tightmsg"><b>มีคำขอรอยืนยันในวันที่ท่านเลือก ${wn} รายการ</b> ท่านยังส่งคำขอได้ เจ้าหน้าที่พิจารณา${orderText()}${wn >= left ? ' หากรถเต็มก่อนถึงลำดับของท่าน คำขอจะอยู่ในคิวสำรอง' : ''}</span>`;
    say(`${head}
      <span class="bigprice">ค่าเช่า <b>${baht(price)}</b> <span class="small">ต่อ${esc(C.unit)} · มัดจำ <span>${baht(dep)}</span></span></span>
      ${waitMsg}${tightDate(want) ? `<span class="tightmsg">${tightText(want)}</span>` : ''}
      ${len && !C.daily ? `<br>รถจะรอที่ปลายทาง ${len} คืน ไม่คิดค่าบริการ ${RULES.waitHours} ชั่วโมงแรก เกินจากนั้นมีค่าเสียประโยชน์รอคอย` : ''}
      ${isBkk(ori) ? '' : `<br>ขึ้นรถที่${esc(sName(ori))}: คิดระยะจากสถานีกรุงเทพตามระเบียบ ใช้หลักกิโลเมตรของสถานีที่ไกลกว่า เจ้าหน้าที่จะยืนยันขบวนที่พ่วงและเวลาขึ้นรถ`}
      ${C.seats && +v.people > C.seats ? `<br><b>หมายเหตุ:</b> ผู้เดินทาง ${+v.people} คน มากกว่าที่นั่ง ${C.seats} ที่ต่อ${esc(C.unit)} ต้องใช้ประมาณ ${Math.ceil(+v.people / C.seats)} ${esc(C.unit)} รวมประมาณ ${baht(Math.ceil(+v.people / C.seats) * price)} คำขอนี้จอง 1 ${esc(C.unit)} กรุณาแจ้งจำนวนที่ต้องการแก่เจ้าหน้าที่` : ''}`, offline ? 'bad' : 'ok');
    const notes = tripNotes(want); let noteHTML = '';
    if (notes.length) noteHTML = `<section class="card tripnotes" aria-labelledby="noteH"><h2 id="noteH">ข้อควรรู้ของการเดินทางนี้</h2><ul>${notes.map(t => `<li>${t}</li>`).join('')}</ul></section>`;

    showQuote({
      ref: newRef(), made: nowText(), at: new Date().toISOString(), st: null,
      name: '', org: '', phone: '', people: +v.people || 0,
      car, dest, stn, ori, trip, date: v.date, ...(len ? { back } : {}), price, rateVersion: SITE.rateVersion,
    });
    $('#result').insertAdjacentHTML('beforeend', noteHTML);   // อยู่นอก #msg ซึ่งอ่านออกเสียงทั้งก้อน และไม่ดันแบบส่งคำขอลงบนมือถือ
    $('#msg .note > div')?.insertAdjacentHTML('beforeend', `<button type="button" class="btn grad tosend" data-tosend>${ic('send')} กรอกชื่อและส่งคำขอ</button>`);
    toTop();
  }

  // กดวันว่างใกล้เคียง: เลื่อนวันไป (ไป-กลับ เลื่อนวันกลับตามให้จำนวนคืนเท่าเดิม)
  $('#msg').onclick = e => {
    if (e.target.closest('[data-tosend]')) { cf.scrollIntoView({ block: 'start' }); return cf.elements.name.focus({ preventScroll: true }); }
    const d = e.target.closest('[data-date]')?.dataset.date;
    if (!d) return;
    const len = f.trip.value === '1' && f.back.value && f.date.value ? Math.round((toDate(f.back.value) - toDate(f.date.value)) / 864e5) : 0;
    f.date.value = d; f.back.value = iso(addDays(toDate(d), Math.max(0, len))); syncBack(); f.requestSubmit();
  };

  function showQuote(q) {
    const sent = q.st != null;
    pending = sent ? null : q;
    parkContact();
    toResult();
    step(sent ? 2 : 1);
    if (sent) main.dataset.sent = '1'; else delete main.dataset.sent;
    $('#qBack').innerHTML = `${ic('left')} ${sent ? 'สร้างคำขอใหม่' : 'แก้ไขการเดินทาง'}`;
    $('#result').innerHTML = `<div class="split" style="margin-top:20px">
      <div id="quoteBox">${quoteHTML(q)}</div>
      <div id="sendCol">${sent ? sendBox(q) : ''}</div>
    </div>
    ${sent && !ONLINE.on ? `<details class="card" style="margin-top:20px"><summary><b>${ic('file')} ร่างหนังสือขอเช่า (พิมพ์แล้วลงนาม)</b></summary>
      <div id="letterBox" style="margin-top:16px">${letterHTML(q)}</div>
      <div class="actions"><button class="btn line" id="printLetter">${ic('print')} พิมพ์หนังสือ</button></div></details>` : ''}`;
    if (!sent) { $('#sendCol').append(cf); cf.hidden = false; return; }
    drawQR($('#quoteBox .qr'), trackLink(q.ref));
    $('#printQuote').onclick = () => printEl($('#quoteBox .quote'), 'ใบประเมินราคาเบื้องต้น', q.ref);
    if ($('#printLetter')) $('#printLetter').onclick = () => printEl($('#letterBox .letter'), 'ร่างหนังสือขอเช่า', q.ref);
    $('#result .addcal').onclick = () => saveIcs(q);
    const again = $('#retry');
    if (again) again.onclick = () => retry(q, again);
    const link = trackLink(q.ref);
    if ($('#lineSum')) $('#lineSum').onclick = e => { e.currentTarget.href = 'https://line.me/R/msg/text/?' + encodeURIComponent(tripSummary(q)); };
    if ($('#copy')) $('#copy').onclick = async () => {
      try { await navigator.clipboard.writeText(link); copied($('#copy')); }
      catch { prompt('คัดลอกลิงก์นี้', link); }
    };
  }

  cf.onsubmit = async e => {
    e.preventDefault();
    const q = pending, c = cf.elements, btn = $('#send');
    if (!q || btn.disabled) return;
    $$('.ferr', cf).forEach(m => unmark(holderOf(m)));
    const phone = normPhone(c.phone.value), errs = []; $('#cfMsg').innerHTML = '';
    if (!c.name.value.trim()) errs.push([c.name, 'กรุณากรอกชื่อผู้ติดต่อ']);
    if (telError(c.phone.value)) errs.push([c.phone, telError(c.phone.value)]);
    const email = ONLINE.mail ? c.email.value.trim() : '';
    if (email && !okEmail(email)) errs.push([c.email, 'กรุณากรอกอีเมลให้ถูกต้อง 1 ที่อยู่ เช่น name@example.com หรือเว้นว่างไว้']);
    if (!c.consent.checked) errs.push([c.consent, 'กรุณาทำเครื่องหมายยินยอมให้ใช้ข้อมูลติดต่อ ก่อนส่งคำขอ']);
    if (errs.length) return failAll(errs);
    Object.assign(q, { name: c.name.value.trim(), org: c.org.value.trim(), phone, msg: c.msg.value.trim().slice(0, 500), ...(email ? { email } : {}) });
    btn.disabled = true;
    q.st = 0;
    q.log = [{ t: q.made, st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
    // Supabase: ส่งเข้าคิวกลางทันที · ไม่สำเร็จ = แจ้งให้ส่งอีกครั้งหรือโทรแจ้งเลขอ้างอิง
    let err = '';
    const label = btn.innerHTML;
    if (SB_ON) {
      btn.innerHTML = '<i class="spin"></i> กำลังส่ง…';
      try { await sbSubmit(q); q.pub = true; } catch (x) { err = sbErr(x); }
    }
    btn.innerHTML = label; btn.disabled = false;
    save([...load().filter(x => x.ref !== q.ref), q]);
    rememberMine(q.ref);
    try { sessionStorage.removeItem('charterDraft'); } catch {}
    showQuote(q);
    if (q.pub) say(`<b>ส่งคำขอเข้าคิวแล้ว</b> เลขอ้างอิง <b class="nw">${q.ref}</b> ระบบจะสำรองรถให้เมื่อเจ้าหน้าที่ยืนยัน${tightDate(q) ? `<span class="tightmsg">${tightText(q)}</span>` : replyNote()}`, 'ok');
    else if (err) sayNotSent(q, err);
    else say(`<b>สร้างคำขอแล้ว</b> เลขอ้างอิง <b class="nw">${q.ref}</b> ขั้นตอนต่อไป: กรุณาส่งอีกครั้ง หรือโทรศัพท์แจ้งเลขอ้างอิงแก่เจ้าหน้าที่`, 'ok');
    toTop();
  };

  // กำหนดที่เจ้าหน้าที่จะตอบ (RULES.replyDays วันทำการนับจากวันนี้) · ปิดเป้าหมาย (0) = ไม่แสดง
  const replyNote = () => RULES.replyDays ? `<br>เจ้าหน้าที่จะตอบกลับ (ยืนยันหรือแจ้งว่ายืนยันไม่ได้) ภายใน <b>${RULES.replyDays} วันทำการ</b> คือภายใน <b>${thDate(iso(addWorkdays(today(), RULES.replyDays)))}</b>` : '';
  const sayNotSent = (q, err) => say(`<b>ส่งเข้าระบบอัตโนมัติไม่สำเร็จ</b> ${esc(err)}<br>เลขอ้างอิง <b class="nw">${q.ref}</b> กรุณาส่งอีกครั้ง หรือโทรศัพท์แจ้งเลขอ้างอิงแก่เจ้าหน้าที่`, 'bad');

  // ส่งไม่สำเร็จ: ส่งคำขอเดิม (เลขอ้างอิงเดิม) อีกครั้งได้โดยไม่ต้องกรอกใหม่
  async function retry(q, btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="spin"></i> กำลังส่ง…';
    let err = '';
    try { await sbSubmit(q); q.pub = true; } catch (x) { err = sbErr(x); }
    save([...load().filter(x => x.ref !== q.ref), q]);
    showQuote(q);
    if (err) sayNotSent(q, err);
    else say(`<b>ส่งคำขอเข้าคิวแล้ว</b> เลขอ้างอิง <b class="nw">${q.ref}</b>`, 'ok');
    toTop();
  }

  const burst = new Set();   // เล่นแอนิเมชันสำเร็จครั้งเดียวต่อคำขอ (วาดหน้าใหม่แล้วไม่เล่นซ้ำ)
  function sendBox(q) {
    // ส่งเข้าคิวกลางแล้ว (Supabase): ไม่ต้องส่งลิงก์ให้เจ้าหน้าที่ QR ใช้เปิดหน้าติดตามสถานะ
    if (q.pub) return `<div class="card sentcard">
      <div class="okwrap">${okBurst(!burst.has(q.ref) && !!burst.add(q.ref))}</div>
      <h3>ส่งเข้าคิวแล้ว</h3>
      <div class="sendtext">
        <p class="bigref">เลขอ้างอิง <b class="nw">${q.ref}</b></p>
        <p><b>คำขออยู่ในคิวของเจ้าหน้าที่แล้ว</b> ไม่จำเป็นต้องส่งลิงก์ซ้ำ</p>
        <p>เก็บลิงก์ไว้เพื่อติดตามสถานะ หรือสแกน QR บนใบประเมิน</p>
        ${q.email ? `<p>ระบบจะส่งใบประเมินเบื้องต้นไปที่ <b>${esc(q.email)}</b> หากไม่พบ กรุณาตรวจสอบโฟลเดอร์อีเมลขยะ</p>` : ''}${ONLINE.pay ? '<p>เมื่อมีหลายคำขอในช่วงวันเดียวกัน เจ้าหน้าที่พิจารณาผู้ที่ชำระเงินมัดจำ (ทดลอง) ก่อน</p>' : ''}
        <p class="muted">หน้าติดตามสถานะจะปรับปรุงโดยอัตโนมัติเมื่อเจ้าหน้าที่ยืนยัน</p>
        <div class="actions"><button class="btn soft small" id="copy">${ic('copy')} คัดลอกลิงก์ติดตาม</button> <a class="btn soft small" id="lineSum" href="https://line.me/R/msg/text/" target="_blank" rel="noopener">${ic('send')} ส่งสรุปทาง LINE</a></div>
      </div>
      <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
      <div class="actions" style="margin:0">
        ${ONLINE.on || ONLINE.pay ? `<a class="btn grad" href="track.html?ref=${q.ref}">${ic('arrow')} ${ONLINE.pay ? 'ชำระเงินมัดจำ (ทดลอง) และติดตามสถานะ' : 'ดำเนินการออนไลน์ต่อ'}</a>
        <button class="btn line" id="printQuote">${ic('print')} พิมพ์ใบประเมิน</button>` : `<button class="btn grad" id="printQuote">${ic('print')} พิมพ์ใบประเมิน</button>
        <a class="btn line" href="track.html?ref=${q.ref}">${ic('search')} ติดตามสถานะ</a>`}
        <button class="btn line addcal" type="button">${ic('calendar')} เพิ่มลงปฏิทิน</button>
      </div>
    </div>`;
    const tel = String(SITE.phone || '').replace(/[^0-9+]/g, '');
    return `<div class="card">
      <h3>ยังไม่ได้ส่งให้เจ้าหน้าที่</h3>
      <p class="small">คำขอนี้ยังอยู่ในเครื่องนี้เท่านั้น เจ้าหน้าที่ยังไม่ได้รับ กรุณาส่งอีกครั้ง หรือโทรศัพท์แจ้งเลขอ้างอิง <b class="nw">${q.ref}</b> แก่เจ้าหน้าที่${tel ? ` ที่ <a href="tel:${tel}">${esc(telText())}</a>` : ''}</p>
      <div class="actions" style="margin:12px 0 0">${SB_ON ? `<button class="btn grad" type="button" id="retry">${ic('refresh')} ส่งเข้าระบบอีกครั้ง</button>` : ''}${tel ? `<a class="btn line" href="tel:${tel}">${ic('phone')} โทรศัพท์แจ้งเจ้าหน้าที่</a>` : ''}</div>
      <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
      <div class="actions" style="margin:0">
        <button class="btn grad" id="printQuote">${ic('print')} พิมพ์ใบประเมิน</button>
        <a class="btn line" href="track.html?ref=${q.ref}">${ic('search')} ติดตามสถานะ</a>
        <button class="btn line addcal" type="button">${ic('calendar')} เพิ่มลงปฏิทิน</button>
      </div>
    </div>`;
  }

  // ส่วนที่ขึ้นกับสวิตช์ขั้นตอนออนไลน์: ช่องอีเมลและคำอธิบายลำดับการพิจารณา
  const netView = () => { $('#mailRow').hidden = $('#mailOk').hidden = !ONLINE.mail; $('#orderNote').textContent = orderText(); };
  netView();

  // ข้อมูลเปลี่ยนแบบเรียลไทม์ (Supabase): วาดปฏิทินวันว่างใหม่ ไม่ล้างสิ่งที่กรอกไว้
  return kinds => {
    if (kinds.has('config')) { netView(); destPick.refresh(); oriPick.refresh(); kmHint(); }   // หลังบ้านเพิ่ม/แก้สถานี: อัปเดตรายการ คงสถานีที่เลือกไว้ถ้ายังมี
    const fd = document.activeElement?.closest?.('#acal') ? document.activeElement.dataset.day : null;
    availCal();
    if (fd) $(`#acal [data-day="${fd}"]`)?.focus({ preventScroll: true });
    if (kinds.has('config')) toast('ข้อมูลรถหรืออัตรามีการปรับปรุง ระบบจะคำนวณราคาใหม่เมื่อกดตรวจคิว', 'info', 'live');
  };
});
