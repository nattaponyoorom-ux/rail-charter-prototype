// หน้าประเภทรถ (แสดงเฉพาะรถที่เปิดให้เช่า — แก้ข้อมูลรถที่หลังบ้าน เมนู "จัดการรถ")
boot('cars.html', () => {
$('#ver').textContent = SITE.rateVersion;

function rateRows(C, zone, offset) {
  return ZONES[zone].map((d, i) => C.noDest.includes(i + offset) ? '' :
    `<tr><td>${d}</td>${C.rates[zone].map(n => `<td class="num">${n > 0 ? n.toLocaleString('th-TH') : 'สอบถาม'}</td>`).join('')}</tr>`).join('');
}

$('#list').innerHTML = shownCars().map(([C, i], k) => `
  <section class="card section" id="car${i}" style="margin-top:${k ? 32 : 0}px">
    <div class="split">
      <div>
        <span class="chip" style="--c:${C.color}">${esc(C.group)}</span>
        <h2>${esc(C.name)}</h2>
        <p class="muted">${esc(C.code)}</p>
        <p>${esc(C.use)}</p>
        <h3>สิ่งอำนวยความสะดวก</h3>
        ${C.features.length ? `<ul class="amen big">${C.features.map(f => `<li>${ic('ok')}${esc(f)}</li>`).join('')}</ul>` : '<p class="muted">สอบถามรายละเอียดจากเจ้าหน้าที่</p>'}
        <p class="small muted">หน่วยคิดราคา: ต่อ${esc(C.unit)} · ให้เช่าได้ไม่เกิน ${C.cap} ${esc(C.unit)} ต่อวัน</p>
        <a class="btn grad" href="quote.html?car=${i}">ตรวจคิวรถนี้ ${ic('arrow')}</a>
      </div>
      <div class="grid" style="grid-template-columns:1fr">
        ${C.imgs.length ? C.imgs.map((f, n) => `<img src="${esc(imgUrl(f))}" alt="${esc(C.name)} ภาพที่ ${n + 1}" loading="lazy" style="border-radius:14px;aspect-ratio:3/2;object-fit:cover;width:100%">`).join('')
          : `<div class="noimg" style="border-radius:14px">${ic('train', 48)}<br>ยังไม่มีภาพประกอบ</div>`}
      </div>
    </div>
    <h3 style="margin-top:24px">อัตราค่าเช่า (บาท ต่อ${esc(C.unit)}) ต้นทางกรุงเทพ</h3>
    <div class="scroll"><table>
      <thead><tr><th>ปลายทาง</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr></thead>
      <tbody>${rateRows(C, 'near', 0)}${rateRows(C, 'far', ZONES.near.length)}</tbody>
    </table></div>
  </section>`).join('');
});
