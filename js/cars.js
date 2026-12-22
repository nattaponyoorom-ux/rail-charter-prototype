// หน้าประเภทรถ (แสดงเฉพาะรถที่เปิดให้เช่า — แก้ข้อมูลรถที่หลังบ้าน เมนู "จัดการรถ")
boot('cars.html', () => {
$('#ver').textContent = SITE.rateVersion;
const cars = shownCars();
const credits = carCredits(cars); $('#creditList').innerHTML = credits; $('#photo-credits').hidden = !credits;
const RATE_HEAD = '<tr><th>ระยะทาง</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr>';

// ตารางอัตรา: ค่าเช่าคิดตามระยะทาง 2 ช่วง จึงแสดงช่วงละ 1 แถว · สถานีที่รถนี้ไปได้แยกตามสายอยู่ใต้ตาราง (มือถือไม่ต้องเลื่อนข้าง)
const canGo = C => { const off = new Set(C.noStn || []); return shownStations().filter(s => !off.has(s.name)); };
function rateRows(C) {
  if (C.daily) return ['near', 'far'].map(z => `<tr><td><b>ระยะไป-กลับรวม ${BAND_NAME[z]}</b></td><td class="num">${C.rates[z][0] > 0 ? C.rates[z][0].toLocaleString('th-TH') : 'สอบถาม'}</td></tr>`).join('');
  return ['near', 'far'].map(z => { const n = canGo(C).filter(s => fareBand(C, s) === z).length;
    return n ? `<tr><td style="white-space:nowrap"><b>${BAND_NAME[z]}</b> <span class="small muted">(${n} สถานี)</span></td>${C.rates[z].map(n => `<td class="num">${n > 0 ? n.toLocaleString('th-TH') : 'สอบถาม'}</td>`).join('')}</tr>` : '';
  }).join('');
}
// สถานีที่รถนี้ไปได้: ส่วนใหญ่ไปได้ทุกสถานี (หลายร้อยสถานี) จึงแสดงเฉพาะสถานีที่ "ไม่ไป" (กดเปิดจึงวาด)
const stnOff = C => { const off = new Set(C.noStn || []); return shownStations().filter(s => off.has(s.name)); };
function stnLists(C, i) {
  const off = stnOff(C).length, n = canGo(C).length.toLocaleString('th-TH');
  return off ? `<details class="stnbox" data-car="${i}"><summary><b>ไปได้ ${n} สถานี</b> · ไม่ไป ${off.toLocaleString('th-TH')} สถานี <span class="small muted">(เลือกดูสถานีที่ไม่ไป)</span></summary><div class="stnbody"></div></details>`
    : `<p class="small stnall">${ic('ok', 16)} <span>ไปได้ทุกสถานี (${n} สถานี) · ดูรหัส ชื่อ และระยะทางของแต่ละสถานีได้ที่ช่องเลือกสถานีในหน้า <a href="quote.html?car=${i}">ตรวจคิวและราคา</a></span></p>`;
}
function stnBody(C) {
  const list = stnOff(C);
  return LINES.map((line, i) => { const st = list.filter(s => s.line === i);
    return st.length ? `<p class="small"><b>${esc(line)} (${st.length}):</b></p><ul class="stncols">${st.map(s => `<li><span class="muted">${s.code ?? '–'}</span> ${esc(s.name)}${s.km == null ? '' : ` <span class="muted">${kmText(s.km)}</span>`}</li>`).join('')}</ul>` : '';
  }).join('');
}

// ทางลัดไปแต่ละรถ + ตารางเปรียบเทียบ
$('#jump').innerHTML = cars.map(([C, i]) => `<a class="chip" style="--c:${C.color}" href="#car${i}">${esc(C.name)}</a>`).join('');
const seats = cars.some(([C]) => C.seats);   // ยังไม่มีรถคันไหนใส่จำนวนที่นั่ง = ไม่แสดงคอลัมน์
$('#compare').innerHTML = `<table><thead><tr><th>รถ</th><th class="num">ราคาเริ่มต้น</th><th class="use">เหมาะกับ</th><th class="num">ให้เช่าได้/วัน</th>${seats ? '<th class="num">ที่นั่ง</th>' : ''}<th class="amencol">สิ่งอำนวยความสะดวกเด่น</th></tr></thead><tbody>
  ${cars.map(([C, i]) => { const p = startPrice(C); return `<tr>
    <td><a href="#car${i}"><b>${esc(C.name)}</b></a></td>
    <td class="num">${p ? baht(p) : 'สอบถาม'}</td>
    <td class="small use">${esc(C.use)}</td>
    <td class="num">${C.cap} ${esc(C.unit)}</td>
    ${seats ? `<td class="num">${C.seats ? C.seats : 'สอบถาม'}</td>` : ''}
    <td class="amencol"><span class="amenicons">${C.features.slice(0, 6).map(f => `<span title="${esc(f)}" aria-label="${esc(f)}">${ic(amenIcon(f), 18)}</span>`).join('')}</span></td></tr>`; }).join('')}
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
          <span>${ic('baht', 18)} ${startPrice(C) ? 'เริ่มต้น ' + baht(startPrice(C)) : 'สอบถามราคา'}</span>
        </div>
        <h3>สิ่งอำนวยความสะดวก</h3>
        ${amenList(C.features, 'amen big') || '<p class="muted">สอบถามรายละเอียดจากเจ้าหน้าที่</p>'}
        ${C.about ? `<details class="about"><summary><b>ข้อมูลและแหล่งอ้างอิง</b></summary><p>${esc(C.about)}</p>
          ${C.src ? `<p class="small muted">ที่มา: <a href="${esc(C.src[1])}" target="_blank" rel="noopener">${esc(C.src[0])}</a></p>` : ''}</details>` : ''}
        <div class="actions"><a class="btn grad" href="quote.html?car=${i}">ดูวันว่างของรถนี้ ${ic('arrow')}</a></div>
      </div>
      <div>${slider(C.imgs, C.name, { cls: 'tall' })}
        ${C.imgs.length > 1 ? `<div class="gthumbs" data-for="car${i}">${C.imgs.map((f, n) =>
          `<button type="button" data-go="${n}" aria-label="ดูภาพที่ ${n + 1}" aria-current="${!n}"><img src="${esc(imgUrl(f))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      </div>
    </div>
    <h3 style="margin-top:24px">อัตราค่าเช่า (บาท ต่อ${esc(C.unit)}) ต้นทางกรุงเทพ</h3>
    ${startPrice(C) ? `<div class="scroll"><table><thead>${C.daily ? '<tr><th>ระยะทาง</th><th class="num">บาทต่อวัน</th></tr>' : RATE_HEAD}</thead><tbody>${rateRows(C)}</tbody></table></div>
      ${stnLists(C, i)}
      ${C.daily ? '<p class="small muted">เหมาทั้งขบวนเป็นรายวัน ราคาเท่ากันทุกวันในสัปดาห์ · นับระยะไปและกลับรวมกันจากสถานีกรุงเทพ · ตามประกาศของการรถไฟฯ</p>' : `<p class="small muted">ระยะทาง = หลักกิโลของสถานีปลายทางนับจากสถานีกรุงเทพ · ต้นทางนอกกรุงเทพใช้หลักกิโลของสถานีที่ไกลกว่า · ไป-กลับคนละวัน ขาไปใช้อัตราของวันไป ขากลับใช้อัตราของวันกลับ (ขาละครึ่งหนึ่งของราคาไป-กลับ) · เงินประกันความเสียหาย เจ้าหน้าที่จะแจ้งให้ทราบ${C.wait ? ` · รอที่ปลายทางเกิน 24 ชม. ${C.unit}ละ ${baht(C.wait)} ต่อ 24 ชม.` : ''}</p>`}`
      : `<div class="note info">${ic('phone')}<div>ยังไม่มีตารางอัตราของรถประเภทนี้ในเว็บ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร ${esc(SITE.phone)}</div></div>`}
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
if (location.hash && !jumped) { jumped = true; setTimeout(() => { let id = location.hash.slice(1); try { id = decodeURIComponent(id); } catch {} document.getElementById(id)?.scrollIntoView(); }, 50); }
});
var jumped = false;
