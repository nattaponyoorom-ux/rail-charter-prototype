// หน้าประเภทรถ (แสดงเฉพาะรถที่เปิดให้เช่า — แก้ข้อมูลรถที่หลังบ้าน เมนู "จัดการรถ")
boot('cars.html', () => {
$('#rateVer').textContent = SITE.rateVersion;
const cars = shownCars();
const credits = carCredits(cars); $('#creditList').innerHTML = credits; $('#photo-credits').hidden = !credits;
const RATE_COLS = ['จ–ศ เที่ยวเดียว', 'จ–ศ ไป-กลับ', 'ส–อา เที่ยวเดียว', 'ส–อา ไป-กลับ'];
const RATE_HEAD = `<tr><th>ระยะทาง</th>${RATE_COLS.map(t => `<th class="num">${t}</th>`).join('')}</tr>`;

// ตารางอัตรา: ค่าเช่าคิดตามระยะทาง 2 ช่วง จึงแสดงช่วงละ 1 แถว · มือถือแสดงเป็นช่อง 2×2 มีชื่อกำกับ (data-label) ไม่ต้องเลื่อนข้าง
const canGo = C => { const off = new Set(C.noStn || []); return shownStations().filter(s => !off.has(s.name)); };
function rateRows(C) {
  if (C.daily) return ['near', 'far'].map(z => `<tr><td><b>ระยะไป-กลับรวม ${BAND_NAME[z]}</b></td><td class="num" data-label="บาทต่อวัน">${C.rates[z][0] > 0 ? C.rates[z][0].toLocaleString('th-TH') : 'สอบถาม'}</td></tr>`).join('');
  return ['near', 'far'].map(z => { const n = canGo(C).filter(s => fareBand(C, s) === z).length;
    return n ? `<tr><td style="white-space:nowrap"><b>${BAND_NAME[z]}</b> <span class="small muted">(${n} สถานี)</span></td>${C.rates[z].map((n, k) => `<td class="num" data-label="${RATE_COLS[k]}">${n > 0 ? n.toLocaleString('th-TH') : 'สอบถาม'}</td>`).join('')}</tr>` : '';
  }).join('');
}
// สถานีที่รถนี้ไปได้: ส่วนใหญ่ไปได้ทุกสถานี (หลายร้อยสถานี) จึงแสดงเฉพาะสถานีที่ "ไม่ไป" (กดเปิดจึงวาด)
const stnOff = C => { const off = new Set(C.noStn || []); return shownStations().filter(s => off.has(s.name)); };
function stnLists(C, i) {
  const off = stnOff(C).length, n = canGo(C).length.toLocaleString('th-TH');
  return off ? `<details class="stnbox" data-car="${i}"><summary><b>ให้บริการ ${n} สถานี</b> · ไม่ให้บริการ ${off.toLocaleString('th-TH')} สถานี <span class="small muted">(เลือกดูสถานีที่ไม่ให้บริการ)</span></summary><div class="stnbody" role="region" tabindex="0" aria-label="รายชื่อสถานี"></div></details>`
    : `<p class="small stnall">${ic('ok', 16)} <span>ให้บริการทุกสถานี (${n} สถานี) · ดูรหัส ชื่อ และระยะทางของแต่ละสถานีได้ที่ช่องเลือกสถานีในหน้า <a href="quote.html?car=${i}">ตรวจคิวและราคา</a></span></p>`;
}
function stnBody(C) {
  const list = stnOff(C);
  return LINES.map((line, i) => { const st = list.filter(s => s.line === i);
    return st.length ? `<p class="small"><b>${esc(line)} (${st.length}):</b></p><ul class="stncols">${st.map(s => `<li><span class="muted">${s.code ?? '–'}</span> ${esc(s.name)}${s.km == null ? '' : ` <span class="muted">${kmText(s.km)}</span>`}</li>`).join('')}</ul>` : '';
  }).join('');
}

// ทางลัดไปแต่ละรถ + ตารางเปรียบเทียบ
$('#jump').innerHTML = cars.map(([C, i]) => `<a class="chip" href="#car${i}">${esc(C.name)}</a>`).join('');
const seats = cars.some(([C]) => C.seats);   // ยังไม่มีรถคันไหนใส่จำนวนที่นั่ง = ไม่แสดงคอลัมน์
// สิ่งอำนวยความสะดวกเด่น: คำสั้นจากกลุ่มของแต่ละรายการ ไม่ซ้ำกัน (รายการเต็มอยู่ในหัวข้อของรถ)
const AMEN_WORD = { mic: 'ไมโครโฟน', music: 'คาราโอเกะ', tv: 'จอโทรทัศน์', bed: 'เตียงนอน', bath: 'ห้องน้ำ', cup: 'ครัวหรือบาร์', plug: 'ปลั๊กไฟ', wifi: 'Wi-Fi', eye: 'หน้าต่างชมวิว', grid: 'ชั้นวางสินค้า', users: 'โต๊ะ', snow: 'ปรับอากาศ' };   // เก้าอี้มีทุกคัน จึงไม่นับเป็นจุดเด่น
const amenWords = C => [...new Set(C.features.flatMap(f => AMEN_ICONS.filter(([re]) => re.test(f)).map(([, k]) => AMEN_WORD[k])).filter(Boolean))].join(' · ');
$('#compare').innerHTML = `<table aria-label="เปรียบเทียบรถทุกประเภท"><thead><tr><th>รถ</th><th class="num">ราคาเริ่มต้น</th><th class="use">เหมาะกับ</th><th class="num capcol">ให้เช่าได้/วัน</th>${seats ? '<th class="num">ที่นั่ง</th>' : ''}<th class="amencol">สิ่งอำนวยความสะดวกเด่น</th></tr></thead><tbody>
  ${cars.map(([C, i]) => { const p = startPrice(C); return `<tr>
    <td><a href="#car${i}"><b>${esc(C.name)}</b></a></td>
    <td class="num">${p ? baht(p) : 'สอบถาม'}${p && C.daily ? '<br><span class="small muted">ต่อวัน</span>' : ''}</td>
    <td class="small use">${esc(C.use)}</td>
    <td class="num capcol">${C.cap} ${esc(C.unit)}</td>
    ${seats ? `<td class="num">${C.seats ? C.seats : 'สอบถาม'}</td>` : ''}
    <td class="small amencol">${esc(amenWords(C))}</td></tr>`; }).join('')}
  </tbody></table>`;

$('#compare').closest('.card').hidden = !cars.length;
if (!cars.length) { $('#list').innerHTML = `<p class="card">ขณะนี้ยังไม่มีรถเปิดให้เช่า สอบถามได้ที่ ${officeTel()}</p>`; return; }
$('#list').innerHTML = cars.map(([C, i]) => `
  <section class="card section carsec" id="car${i}">
    <div class="split">
      <div>
        <h2>${esc(C.name)}</h2>
        <p class="muted" style="margin-top:0">${esc(C.code)}</p>
        <p>${esc(C.use)}</p>
        <div class="facts">
          <span>${ic('train', 18)} ให้เช่าได้ ${C.cap} ${esc(C.unit)}/วัน</span>
          ${C.seats ? `<span>${ic('seat', 18)} ${C.seats} ที่นั่ง/${esc(C.unit)}</span>` : ''}
          <span data-revshort="${i}"${revShort(i) ? '' : ' hidden'}>${revShort(i)}</span>
          <span>${ic('baht', 18)} ${startPrice(C) ? `เริ่มต้น ${baht(startPrice(C))}${C.daily ? '<span> ต่อวัน</span>' : ''}` : 'สอบถามราคา'}</span>
        </div>
        <h3>สิ่งอำนวยความสะดวก</h3>
        ${amenList(C.features, 'amen big') || '<p class="muted">สอบถามรายละเอียดจากเจ้าหน้าที่</p>'}
        ${CAR_TIPS[i] ? `<ul class="tips">${CAR_TIPS[i].map(t => `<li>${ic('alert', 18)}<span>${t}</span></li>`).join('')}</ul>` : ''}
        ${C.about ? `<details class="about"><summary><b>ข้อมูลและแหล่งอ้างอิง</b></summary><p>${esc(C.about)}</p>
          ${C.src ? `<p class="small muted">ที่มา: <a href="${esc(C.src[1])}" target="_blank" rel="noopener">${esc(C.src[0])}</a></p>` : ''}</details>` : ''}
        <div class="actions"><a class="btn grad" href="quote.html?car=${i}" aria-label="ดูวันว่างของรถนี้ · ${esc(C.name)}">ดูวันว่างของรถนี้ ${ic('arrow')}</a>${i === 4 ? '<button type="button" class="btn line" data-open3d>ดูแบบ 3 มิติ</button>' : ''}</div>
      </div>
      <div>${slider(C.imgs, C.name, { cls: 'tall' })}
        ${C.imgs.length > 1 ? `<div class="gthumbs" data-for="car${i}">${C.imgs.map((f, n) =>
          `<button type="button" data-go="${n}" aria-label="ดูภาพที่ ${n + 1}" aria-current="${!n}"><img src="${esc(thumbImg(f))}" alt="" loading="lazy" fetchpriority="low"></button>`).join('')}</div>` : ''}
      </div>
    </div>
    <h3 class="rateh">อัตราค่าเช่า ต้นทางกรุงเทพ <span class="small muted nw">บาทต่อ${esc(C.unit)}</span></h3>
    ${startPrice(C) ? `<div class="scroll"><table class="ratetable" aria-label="อัตราค่าเช่า ${esc(C.name)}"><thead>${C.daily ? '<tr><th>ระยะทาง</th><th class="num">บาทต่อวัน</th></tr>' : RATE_HEAD}</thead><tbody>${rateRows(C)}</tbody></table></div>
      ${stnLists(C, i)}
      ${C.daily ? '<p class="small muted">เหมาทั้งขบวนเป็นรายวัน ราคาเท่ากันทุกวันในสัปดาห์ · นับระยะไปและกลับรวมกันจากสถานีกรุงเทพ · ตามประกาศของการรถไฟฯ</p>' : `<p class="small muted">${C.wait ? `<span>รอที่ปลายทางเกิน ${RULES.waitHours} ชม. ${C.unit.replace(/\s*\(.*\)$/, '')}ละ ${baht(C.wait)} ต่อ 24 ชม.</span> · ` : ''}<a href="#rateNote">วิธีคิดระยะทางและวัน</a></p>`}`
      : `<div class="note info">${ic('phone')}<div>ยังไม่มีตารางอัตราของรถประเภทนี้ในเว็บไซต์ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร. ${esc(telText())}</div></div>`}
    <div class="revbox" id="rev${i}" data-revbox="${i}">${revBox(i)}</div>
  </section>`).join('') + `<p class="small muted" style="margin-top:24px">${esc(SITE.photoCredit || '')}</p>`;

// รายชื่อสถานีที่ไปได้: วาดครั้งแรกที่กดเปิด
$('#list').addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches?.('.stnbox') && d.open && !d.dataset.done) { d.dataset.done = '1'; d.querySelector('.stnbody').innerHTML = stnBody(CARS[+d.dataset.car]); }
}, true);
// ภาพเล็กใต้สไลด์: กดแล้วเลื่อนสไลด์ไปภาพนั้น
$('#list').onclick = e => {
  const b = e.target.closest('.gthumbs [data-go]'); if (!b) return;
  const box = b.closest('.gthumbs'), s = box.previousElementSibling;
  slideTo(s, +b.dataset.go);
};
// ลิงก์ "รายละเอียด" จากหน้าแรก (ครั้งแรกเท่านั้น ไม่กระโดดซ้ำเมื่อข้อมูลอัปเดตสด)
if (location.hash && !jumped) { jumped = true; setTimeout(() => { let id = location.hash.slice(1); try { id = decodeURIComponent(id); } catch {} document.getElementById(id)?.scrollIntoView(); }, 50);
  // รีวิวโหลดเสร็จระหว่างเลื่อน กล่องด้านบนยาวขึ้น: ไปที่เดิมอีกครั้ง เว้นแต่ผู้ใช้เลื่อนหรือกดเองแล้ว
  let own = false; ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { own = true; }, { once: true, passive: true, capture: true }));
  // เลื่อนโดยไม่มีเหตุการณ์กด เช่น แตะแถบสถานะของ iPhone หรือโปรแกรมอ่านหน้าจอ: ถึงเป้าหมายแล้วแต่หน้าไปที่อื่น = ผู้ใช้เลื่อนเอง
  let at = -1, last = -1, fixing = false; const goal = () => { let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch {} return document.getElementById(h); };
  const settle = setInterval(() => { const e = goal(), top = e ? e.getBoundingClientRect().top : 1e9; if (own || fixing) return clearInterval(settle); if (scrollY === last && Math.abs(top) < 220) { at = scrollY; clearInterval(settle); } last = scrollY; }, 120);
  addEventListener('scroll', () => { if (at >= 0 && !fixing && Math.abs(scrollY - at) > 2) own = true; }, { passive: true });
  document.addEventListener('reviews', () => {   // รอให้หน้าหยุดก่อน: สั่งทันทีระหว่างที่ยังเลื่อนอยู่ เบราว์เซอร์จะบวกระยะที่เหลือจนเลยเป้าหมาย
    if (own) return; fixing = true; let y = -1, ok = 0, n = 0;
    const id = setInterval(() => {   // หยุดแล้วจึงจัดตำแหน่ง และตรวจซ้ำจนนิ่ง (เครื่องช้าอาจเริ่มเลื่อนทีหลัง) ไม่เกิน 5 วินาที
      if (own || ok > 4 || ++n > 40) return clearInterval(id);
      if (scrollY !== y) { y = scrollY; ok = 0; return; }
      goal()?.scrollIntoView({ behavior: 'instant' }); ok++;
    }, 120);
  }, { once: true });
}
});
var jumped;   // ไม่ใส่ค่าเริ่มต้น: หน้าวาดครั้งแรกก่อนถึงบรรทัดนี้แล้ว
