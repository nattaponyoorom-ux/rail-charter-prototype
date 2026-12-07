// หน้าที่เที่ยว
layout('places.html');
$('#places').innerHTML = PLACES.map(placeCard).join('');
