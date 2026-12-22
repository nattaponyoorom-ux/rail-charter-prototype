// หน้าที่เที่ยว (แก้รายการที่หลังบ้าน เมนู "ที่เที่ยว")
let placesJumped = false;
boot('places.html', () => {
  const list = shownPlaces();
  $('#places').innerHTML = list.length ? list.map(placeCard).join('') : '<p class="muted">ยังไม่มีสถานที่ท่องเที่ยว</p>';
  const credits = typeof creditList === 'function' ? creditList(list) : '';   // เครดิตภาพของการ์ดที่แสดงอยู่ (ไม่มีรูปเลย = ซ่อนส่วนนี้)
  const box = $('#creditList'), sec = $('#photo-credits');
  if (!box || !sec) return;
  box.innerHTML = credits; sec.hidden = !credits;
  // ลิงก์จากหน้าแรก (places.html#photo-credits): การ์ดเพิ่งขึ้น ต้องเลื่อนหลังวาดเสร็จ
  if (credits && location.hash === '#photo-credits' && !placesJumped) { placesJumped = true; sec.open = true; setTimeout(() => sec.scrollIntoView(), 50); }
});
