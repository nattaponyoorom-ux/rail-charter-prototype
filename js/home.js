// หน้าแรก
layout('index.html');
$('#hero').style.setProperty('--img', `url("${imgUrl(SITE.hero)}")`);
$('#heroStats').innerHTML = [
  [CARS.length, 'กลุ่มรถให้เช่า'],
  [DEST.length, 'กลุ่มปลายทาง'],
  [RULES.leadWorkdays, 'วันทำการ ยื่นล่วงหน้า'],
].map(([n, t]) => `<div><b>${n}</b>${t}</div>`).join('');
$('#cars').innerHTML = CARS.map(carCard).join('');
$('#places').innerHTML = PLACES.slice(0, 4).map(placeCard).join('');
$('#phone').textContent = 'โทร ' + SITE.phone;
