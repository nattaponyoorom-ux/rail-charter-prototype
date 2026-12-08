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
      <div class="gallery">
        ${C.imgs.length ? `<img class="main" src="${esc(imgUrl(C.imgs[0]))}" alt="${esc(C.name)} ภาพที่ 1 จาก ${C.imgs.length}" loading="lazy">
          ${C.imgs.length > 1 ? `<div class="gthumbs">${C.imgs.map((f, n) =>
            `<button type="button" data-src="${esc(imgUrl(f))}" data-alt="${esc(C.name)} ภาพที่ ${n + 1} จาก ${C.imgs.length}" aria-pressed="${!n}" aria-label="ดูภาพที่ ${n + 1}"><img src="${esc(imgUrl(f))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}`
          : `<div class="noimg" style="border-radius:14px">${ic('train', 48)}<br>ยังไม่มีภาพประกอบ</div>`}
      </div>
    </div>
    <h3 style="margin-top:24px">อัตราค่าเช่า (บาท ต่อ${esc(C.unit)}) ต้นทางกรุงเทพ</h3>
    ${startPrice(C) ? `<div class="scroll"><table>
      <thead><tr><th>ปลายทาง</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr></thead>
      <tbody>${rateRows(C, 'near', 0)}${rateRows(C, 'far', ZONES.near.length)}</tbody>
    </table></div>` : `<div class="note info">${ic('phone')}<div>ยังไม่มีตารางอัตราของรถกลุ่มนี้ในเว็บ กรุณาสอบถามราคาและวันว่างจากเจ้าหน้าที่ โทร ${esc(SITE.phone)}</div></div>`}
  </section>`).join('') + `<p class="small muted" style="margin-top:24px">${esc(SITE.photoCredit || '')}</p>`;

// แกลเลอรี: กดภาพเล็กเพื่อดูภาพใหญ่
$('#list').addEventListener('click', e => {
  const b = e.target.closest('.gthumbs button'); if (!b) return;
  const g = b.closest('.gallery'), main = g.querySelector('.main');
  main.src = b.dataset.src; main.alt = b.dataset.alt;
  g.querySelectorAll('.gthumbs button').forEach(x => x.setAttribute('aria-pressed', x === b));
});
});
