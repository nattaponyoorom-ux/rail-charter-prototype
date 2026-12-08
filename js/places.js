// หน้าที่เที่ยว (แก้รายการที่หลังบ้าน เมนู "ที่เที่ยว")
boot('places.html', () => {
  const list = shownPlaces();
  $('#places').innerHTML = list.length ? list.map(placeCard).join('') : '<p class="muted">ยังไม่มีสถานที่ท่องเที่ยว</p>';
});
