// หน้าตรวจคิวและราคา
layout('quote.html');
const f = $('#f');
const first = firstBookable();
$('#first').textContent = thDate(iso(first));
$('#lead').textContent = RULES.leadWorkdays;
$('#phone').textContent = 'โทร ' + SITE.phone;

f.car.innerHTML = CARS.map((c, i) => `<option value="${i}">${c.group} ${c.name}</option>`).join('');
f.dest.innerHTML =
  `<optgroup label="ระยะใกล้">${ZONES.near.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</optgroup>` +
  `<optgroup label="ระยะไกล">${ZONES.far.map((d, i) => `<option value="${i + ZONES.near.length}">${d}</option>`).join('')}</optgroup>`;
f.date.min = iso(first);
const params = new URLSearchParams(location.search);
if (params.has('car')) f.car.value = params.get('car');
if (params.has('dest')) f.dest.value = params.get('dest');

const say = (html, cls = '') => { $('#msg').innerHTML = html ? `<div class="note ${cls}">${html}</div>` : ''; };
const clear = () => { say(''); $('#result').innerHTML = ''; };

f.who.onchange = () => {
  const ex = f.who.value === 'exempt';
  $('#exempt').hidden = !ex;
  $('#calc').disabled = ex;
};
f.addEventListener('input', clear);

// วันที่ว่างใกล้เคียง (สูงสุด 3 วัน)
function nearbyFree(car, dest, date) {
  const out = [];
  for (let k = 1; k <= 60 && out.length < 3; k++) {
    for (const d of [addDays(toDate(date), k), addDays(toDate(date), -k)]) {
      if (d >= first && free(car, iso(d)) > 0 && out.length < 3) out.push(iso(d));
    }
  }
  return out.sort();
}

f.onsubmit = e => {
  e.preventDefault();
  clear();
  const v = Object.fromEntries(new FormData(f));
  const car = +v.car, dest = +v.dest, trip = +v.trip;

  if (v.who === 'exempt') return;
  if (!v.name.trim()) return say('กรุณากรอกชื่อผู้ติดต่อ', 'bad'), f.name.focus();
  if (!f.phone.checkValidity() || !v.phone) return say('กรุณากรอกเบอร์โทรศัพท์ 9–10 หลัก', 'bad'), f.phone.focus();
  if (!v.date) return say('กรุณาเลือกวันเดินทาง', 'bad'), f.date.focus();
  if (toDate(v.date) < first) return say(`ต้องยื่นล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการ วันแรกที่เลือกได้คือ <b>${thDate(iso(first))}</b>`, 'bad');

  const price = priceOf(car, dest, v.date, trip);
  if (price == null) return say('ตารางอัตราของรถกลุ่มนี้ไม่มีปลายทางที่เลือก กรุณาเลือกปลายทางอื่น หรือติดต่อเจ้าหน้าที่', 'bad');

  const left = free(car, v.date);
  if (left <= 0) {
    const alt = nearbyFree(car, dest, v.date);
    return say(`<b>✖ เต็ม</b> ${CARS[car].name} วันที่ ${thDate(v.date)} ไม่ว่างแล้ว ไม่ต้องเดินทางมาติดต่อ<br>
      ${alt.length ? 'วันที่ว่างใกล้เคียง: ' + alt.map(d => `<button type="button" class="btn small line" data-date="${d}">${thDate(d)}</button>`).join(' ') : 'กรุณาเลือกกลุ่มรถอื่น'}`, 'bad');
  }

  say(`<b>✔ ว่าง</b> เหลือ ${left} จาก ${CARS[car].cap} ${CARS[car].unit} ในวันที่ ${thDate(v.date)}
    <span class="small muted">(ตรวจเมื่อ ${nowText()})</span>`, 'ok');

  const q = {
    ref: newRef(), made: nowText(), st: null,
    who: v.who, name: v.name.trim(), org: v.org.trim(), phone: v.phone.trim(), people: +v.people || 0,
    car, dest, trip, date: v.date, price, rateVersion: SITE.rateVersion,
  };
  showQuote(q);
};

// ปุ่มวันที่ว่างใกล้เคียง
$('#msg').onclick = e => {
  const d = e.target.dataset.date;
  if (d) { f.date.value = d; f.requestSubmit(); }
};

function showQuote(q) {
  const sent = q.st != null;
  $('#result').innerHTML = quoteHTML(q) + `<div class="actions">
    ${sent
      ? `<button class="btn gold" id="print">พิมพ์ / บันทึก PDF</button><a class="btn line" href="track.html?ref=${q.ref}">ติดตามสถานะ</a>`
      : `<button class="btn" id="send">ส่งคำขอให้เจ้าหน้าที่</button><span class="muted small" style="align-self:center">ตรวจข้อมูลให้ถูกต้องก่อนส่ง</span>`}
  </div>`;
  drawQR(q);
  if (sent) {
    $('#print').onclick = () => print();
    say(`<b>ส่งคำขอแล้ว</b> เลขอ้างอิง <b>${q.ref}</b> กรุณาบันทึกหรือพิมพ์ใบประเมินนี้ไว้ เจ้าหน้าที่จะยืนยันคิวและติดต่อกลับ`, 'ok');
  } else {
    $('#send').onclick = () => {
      if (free(q.car, q.date) <= 0) return say('ขออภัย คิววันนี้เพิ่งเต็ม กรุณาตรวจใหม่', 'bad');
      q.st = 0;
      q.log = [{ t: nowText(), st: 0, by: 'ผู้เช่า (ส่งผ่านเว็บ)' }];
      save([...load(), q]);
      showQuote(q);
    };
  }
}
