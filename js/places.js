// หน้าที่เที่ยว (แก้รายการที่หลังบ้าน เมนู "ที่เที่ยว")
let placesJumped = false;
boot('places.html', () => {
  const list = shownPlaces();
  $('#places').innerHTML = list.length ? list.map((p, i) => placeCard(p, !i)).join('') : '<p class="muted">ยังไม่มีสถานที่ท่องเที่ยว</p>';
  $('#moreStn').innerHTML = MORE_STN.filter(n => { const s = stationOf(n); return s && !s.hidden && !list.some(x => x.stn === n); }).map(n => `<a class="chip" href="quote.html?stn=${encodeURIComponent(n)}">${esc(n)}</a>`).join('');
  $('#moreStn').closest('section').hidden = !$('#moreStn').children.length;
  const credits = typeof creditList === 'function' ? creditList(list) : '';   // เครดิตภาพของการ์ดที่แสดงอยู่ (ไม่มีรูปเลย = ซ่อนส่วนนี้)
  const box = $('#creditList'), sec = $('#photo-credits');
  if (!box || !sec) return;
  box.innerHTML = credits; sec.hidden = !credits;
  // ลิงก์จากหน้าแรก (places.html#photo-credits): การ์ดเพิ่งขึ้น ต้องเลื่อนหลังวาดเสร็จ
  if (credits && location.hash === '#photo-credits' && !placesJumped) { placesJumped = true; sec.open = true; setTimeout(() => sec.scrollIntoView(), 50); }
});
