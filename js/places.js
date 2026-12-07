// หน้าที่เที่ยว
boot('places.html', () => { $('#places').innerHTML = PLACES.map(placeCard).join(''); });
