// หน้าประเภทรถ
boot('cars.html', () => {
$('#ver').textContent = SITE.rateVersion;

function rateRows(C, zone, offset) {
  return ZONES[zone].map((d, i) => C.noDest.includes(i + offset) ? '' :
    `<tr><td>${d}</td>${C.rates[zone].map(n => `<td class="num">${n.toLocaleString('th-TH')}</td>`).join('')}</tr>`).join('');
}

$('#list').innerHTML = CARS.map((C, i) => `
  <section class="card section" style="margin-top:${i ? 32 : 0}px">
    <div class="split">
      <div>
        <span class="chip" style="--c:${C.color}">${C.group}</span>
        <h2>${C.name}</h2>
        <p class="muted">${C.code}</p>
        <p>${C.use}</p>
        <ul style="list-style:none;padding:0">${C.features.map(f => `<li style="display:flex;gap:8px;margin:6px 0"><span style="color:var(--ok)">${ic('ok')}</span>${f}</li>`).join('')}</ul>
        <p class="small muted">หน่วยคิดราคา: ต่อ${C.unit}</p>
        <a class="btn grad" href="quote.html?car=${i}">ตรวจคิวรถนี้ ${ic('arrow')}</a>
      </div>
      <div class="grid" style="grid-template-columns:1fr">
        ${C.imgs.length ? C.imgs.map(f => `<img src="${imgUrl(f)}" alt="ภายใน${C.name}" loading="lazy" style="border-radius:14px;aspect-ratio:3/2;object-fit:cover">`).join('')
          : `<div class="noimg" style="border-radius:14px">${ic('train', 48)}<br>ยังไม่มีภาพประกอบ</div>`}
      </div>
    </div>
    <h3 style="margin-top:24px">อัตราค่าเช่า (บาท ต่อ${C.unit}) ต้นทางกรุงเทพ</h3>
    <div class="scroll"><table>
      <thead><tr><th>ปลายทาง</th><th class="num">จ–ศ เที่ยวเดียว</th><th class="num">จ–ศ ไป-กลับ</th><th class="num">ส–อา เที่ยวเดียว</th><th class="num">ส–อา ไป-กลับ</th></tr></thead>
      <tbody>${rateRows(C, 'near', 0)}${rateRows(C, 'far', ZONES.near.length)}</tbody>
    </table></div>
  </section>`).join('');
});
