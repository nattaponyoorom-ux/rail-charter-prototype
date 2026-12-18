// ผู้ช่วยตอบคำถาม "น้องราง" (หน้าลูกค้า) — แชทบอทแบบกดปุ่ม ตอบจากข้อมูลในเว็บ (RULES, FAQ) ไม่ใช้ AI และไม่ส่งข้อความออกนอกเครื่อง
// ลำดับ: ผู้ช่วยตอบก่อน → ถ้ายังไม่พอ ส่งต่อเจ้าหน้าที่ (โทร / ส่งคำขอพร้อมข้อความ / ติดตามสถานะ)
// ใช้ค่าจาก RULES ทุกครั้งที่ตอบ ตัวเลขจึงตรงกับที่ตั้งในหลังบ้าน
(function () {
  const AVATAR = (s = 44) => `<svg class="bot-av" width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <rect x="6" y="13" width="36" height="28" rx="12" fill="#4338CA"/>
    <rect x="11" y="19" width="26" height="14" rx="7" fill="#FFF8E7"/>
    <circle cx="19" cy="26" r="2.6" fill="#12122A"/><circle cx="29" cy="26" r="2.6" fill="#12122A"/>
    <path d="M20 30.2c1.2 1.4 2.4 2 4 2s2.8-.6 4-2" fill="none" stroke="#12122A" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M10 15c0-6 6-9 14-9s14 3 14 9z" fill="#12122A"/><rect x="9" y="13" width="30" height="3.4" rx="1.7" fill="#F5B83D"/>
    <circle cx="24" cy="10.5" r="2" fill="#F5B83D"/>
    <circle cx="15" cy="40" r="3" fill="#12122A"/><circle cx="33" cy="40" r="3" fill="#12122A"/></svg>`;

  const $q = s => document.querySelector(s);
  const phoneLink = () => (typeof officeTel === 'function' ? officeTel() : esc(SITE.phone));
  const reply = () => (typeof RULES !== 'undefined' && RULES.replyDays > 0 ? `เจ้าหน้าที่พยายามตอบคำขอภายใน ${RULES.replyDays} วันทำการ` : '');
  const L = (href, text) => ({ href, text });   // ปุ่มลิงก์

  // หัวข้อ: คำตอบ (HTML สั้น ๆ) + ลิงก์ที่เกี่ยวข้อง + คำที่ใช้จับจากข้อความพิมพ์
  const TOPICS = [
    { id: 'price', label: 'ดูราคาและวันว่าง', keys: ['ราคา', 'ค่าเช่า', 'เท่าไหร่', 'เท่าไร', 'คำนวณ', 'วันว่าง', 'ว่างไหม', 'คิว'],
      html: () => `ดูราคาและวันว่างได้ที่หน้า <b>ตรวจคิวและราคา</b> เลือกประเภทรถ วันเดินทาง และปลายทาง ระบบคำนวณให้ทันที<br>ราคาคิดตามหลักกิโลของสถานีปลายทาง แยกวันจันทร์–ศุกร์กับเสาร์–อาทิตย์ และเป็นราคาของการพ่วงไปกับขบวนประจำ`,
      links: [L('quote.html', 'ตรวจคิวและราคา'), L('cars.html', 'ดูประเภทรถ')] },
    { id: 'steps', label: 'ขั้นตอนการเช่า', keys: ['ขั้นตอน', 'วิธีเช่า', 'วิธีจอง', 'จองยังไง', 'เริ่ม', 'ต้องทำอะไร'],
      html: () => `<ol class="bot-ol"><li>ตรวจคิวและราคา แล้วส่งคำขอในเว็บ</li><li>เจ้าหน้าที่ยืนยันคิว${reply() ? ' (' + reply() + ')' : ''}</li><li>ยื่นหนังสือขอเช่าฉบับจริงพร้อมเงินมัดจำ ล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการก่อนเดินทาง</li><li>ชำระค่าเช่าเต็มจำนวนภายใน ${RULES.payDays} วันทำการหลังอนุมัติ</li></ol>การส่งคำขอในเว็บ <b>ยังไม่ถือว่าจอง</b> จนกว่าเจ้าหน้าที่จะยืนยัน`,
      links: [L('quote.html', 'เริ่มตรวจคิว'), L('track.html', 'ติดตามสถานะ')] },
    { id: 'pay', label: 'มัดจำและการชำระเงิน', keys: ['มัดจำ', 'ชำระ', 'จ่ายเงิน', 'โอน', 'ประกัน', 'วางเงิน'],
      html: () => `เงินมัดจำ <b>${RULES.depositPct}%</b> ของค่าเช่า ชำระค่าเช่าเต็มจำนวนภายใน <b>${RULES.payDays} วันทำการ</b> หลังอนุมัติ<br>การรถไฟฯ ยกเว้นเงินประกันความเสียหายแล้ว ไม่ต้องวางเพิ่ม`,
      links: [L('info.html#rules', 'ดูเงื่อนไขทั้งหมด')] },
    { id: 'cancel', label: 'ยกเลิกหรือเปลี่ยนวัน', keys: ['ยกเลิก', 'เลื่อน', 'เปลี่ยนวัน', 'เปลี่ยนแปลง', 'คืนเงิน'],
      html: () => `ยกเลิกก่อนวันเดินทางตั้งแต่ <b>${RULES.cancelDays} วัน</b> ขึ้นไป ค่าธรรมเนียม ${RULES.cancelPct}% ของค่าเช่า (ไม่ต่ำกว่าคันละ ${baht(RULES.cancelMin)})<br>เปลี่ยนแปลงการเดินทางได้ 1 ครั้ง ค่าธรรมเนียมคันละ ${baht(RULES.changeFee)} ต้องแจ้งเป็นลายลักษณ์อักษรล่วงหน้าอย่างน้อย ${RULES.cancelDays} วัน`,
      links: [L('info.html#rules', 'ดูเงื่อนไขทั้งหมด')] },
    { id: 'wait', label: 'รถรอรับกลับ', keys: ['รอรับ', 'รถรอ', 'รอที่ปลายทาง', 'ไป-กลับ', 'ไปกลับ', 'ค้างคืน'],
      html: () => `กรณีไป-กลับ รถรอรับกลับที่ปลายทางฟรีไม่เกิน <b>${RULES.waitHours} ชั่วโมง</b> หากเกินคิดค่าเสียประโยชน์รอคอยตามตารางในหน้าเงื่อนไข`,
      links: [L('info.html#rules', 'ดูตารางค่ารอคอย')] },
    { id: 'cars', label: 'มีรถแบบไหนบ้าง', keys: ['รถ', 'ประเภท', 'ตู้', 'ที่นั่ง', 'นอน', 'ประชุม', 'โอทอป', 'ดีเซลราง', 'royal', 'kiha'],
      html: () => `มีรถหลายประเภท เช่น ${(typeof CARS !== 'undefined' ? CARS.filter(c => !c.hidden).slice(0, 7).map(c => esc(c.name)).join(' · ') : '')}<br>หน้าประเภทรถมีภาพตู้ สิ่งอำนวยความสะดวก และอัตราค่าเช่าของแต่ละประเภท`,
      links: [L('cars.html', 'ดูประเภทรถ')] },
    { id: 'track', label: 'ติดตามสถานะคำขอ', keys: ['สถานะ', 'ติดตาม', 'เลขอ้างอิง', 'ตรวจสอบคำขอ', 'ส่งไปแล้ว'],
      html: () => `ติดตามได้ที่หน้า <b>ติดตามสถานะ</b> กรอกเลขอ้างอิงที่ได้ตอนส่งคำขอ (ขึ้นต้นด้วย DEMO-) หรือสแกน QR จากใบประเมิน`,
      links: [L('track.html', 'ติดตามสถานะ')] },
    { id: 'discount', label: 'ส่วนลด', keys: ['ส่วนลด', 'ลดราคา', 'นักศึกษา', 'ราชการ', 'ผ่อน', 'ยกเว้น'],
      html: () => `ในเว็บ <b>ไม่มีส่วนลด</b> ทุกคนจองได้ในราคาเดียวกัน หากต้องการส่วนลด ขอยกเว้นค่าเช่า หรือขอผ่อนผันเงินมัดจำ กรุณาติดต่อการรถไฟฯ โดยตรง`,
      links: [], staff: true },
  ];

  const MENU_IDS = ['price', 'steps', 'pay', 'cancel', 'cars', 'track'];
  const byId = id => TOPICS.find(t => t.id === id);

  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  function findTopic(text) {
    const t = norm(text); if (t.length < 2) return null;
    let best = null, score = 0;
    TOPICS.forEach(tp => { const sc = tp.keys.reduce((n, k) => n + (t.includes(norm(k)) ? Math.max(1, k.length / 2) : 0), 0); if (sc > score) { best = { topic: tp }; score = sc; } });
    if (best) return best;
    // ไม่ตรงหัวข้อ → ลองหาในคำถามพบบ่อย (นับคำที่ซ้ำกัน)
    const words = [...new Set(String(text).split(/[\s,.?]+/).filter(w => w.length >= 3))];
    let f = null, fs = 0;
    (typeof FAQ !== 'undefined' ? FAQ : []).forEach(([q, a]) => { const sc = words.reduce((n, w) => n + (norm(q + a).includes(norm(w)) ? 1 : 0), 0); if (sc > fs) { f = [q, a]; fs = sc; } });
    return fs >= 1 && f ? { faq: f } : null;
  }

  let open = false, built = false, hist = [], busy = false;

  function build() {
    if (built) return; built = true;
    document.body.insertAdjacentHTML('beforeend', `
    <aside class="bot" id="bot" aria-label="ผู้ช่วยตอบคำถาม">
      <section class="bot-panel" id="botPanel" role="dialog" aria-label="คุยกับน้องราง ผู้ช่วยของเว็บ" hidden>
        <header class="bot-head">${AVATAR(40)}<div><b>น้องราง</b><span class="small">ผู้ช่วยตอบคำถามของเว็บ</span></div>
          <button type="button" class="bot-x" id="botX" aria-label="ปิดผู้ช่วย">${ic('x')}</button></header>
        <div class="bot-log" id="botLog" role="log" aria-live="polite" tabindex="0"></div>
        <form class="bot-in" id="botForm" autocomplete="off">
          <input id="botText" type="text" maxlength="120" placeholder="พิมพ์คำถามสั้น ๆ หรือกดปุ่มด้านบน" enterkeyhint="send" aria-label="พิมพ์คำถาม">
          <button class="btn grad" type="submit" aria-label="ส่งคำถาม">${ic('send')}</button>
        </form>
      </section>
      <button type="button" class="bot-fab" id="botFab" aria-expanded="false" aria-controls="botPanel">${AVATAR(46)}<span class="bot-fab-t">ถามน้องราง</span></button>
    </aside>`);
    icons($q('#bot'));
    place(); addEventListener('resize', place);
    $q('#botFab').onclick = () => toggle();
    $q('#botX').onclick = () => toggle(false);
    $q('#botPanel').addEventListener('keydown', e => { if (e.key === 'Escape') { toggle(false); $q('#botFab').focus(); } });
    $q('#botForm').onsubmit = e => { e.preventDefault(); const i = $q('#botText'), v = i.value.trim(); if (!v) return; i.value = ''; say(v, 'me'); answerText(v); };
    $q('#botLog').addEventListener('click', e => {
      const b = e.target.closest('[data-bot]'); if (!b) return;
      const k = b.dataset.bot; b.closest('.bot-btns')?.querySelectorAll('button').forEach(x => x.disabled = true);
      say(b.textContent.trim(), 'me');
      if (k === 'menu') menu(); else if (k === 'faq') faqMenu(); else if (k === 'staff') staff();
      else if (k.startsWith('t:')) topic(byId(k.slice(2))); else if (k.startsWith('q:')) faqAnswer(+k.slice(2));
      else if (k === 'more') menu(true); else if (k === 'done') bye();
    });
  }

  // แท็บลัดด้านล่างของมือถือแสดงอยู่หรือไม่ → ยกปุ่มน้องรางให้พ้น
  function place() { const p = $q('.pillbar'), on = p && getComputedStyle(p).display !== 'none'; $q('#bot').style.setProperty('--bot-b', on ? '88px' : '20px'); }
  function toggle(o = !open) {
    build(); open = o;
    $q('#botPanel').hidden = !o; $q('#botFab').setAttribute('aria-expanded', o); $q('#bot').classList.toggle('open', o);
    if (o && !hist.length) { hello(); }
    if (o) setTimeout(() => $q('#botText')?.focus({ preventScroll: true }), 50);
  }

  const log = () => $q('#botLog');
  function say(html, who = 'bot') {
    const el = document.createElement('div'); el.className = 'bot-m ' + (who === 'me' ? 'me' : 'them');
    el.innerHTML = who === 'me' ? esc(html) : html; log().appendChild(el); hist.push(1);
    log().scrollTop = log().scrollHeight; return el;
  }
  const btns = list => `<div class="bot-btns">${list.map(([k, t, cls]) => `<button type="button" class="bot-b${cls ? ' ' + cls : ''}" data-bot="${k}">${t}</button>`).join('')}</div>`;
  const links = ls => ls?.length ? `<div class="bot-btns">${ls.map(l => `<a class="bot-b go" href="${l.href}">${esc(l.text)} ${ic('arrow')}</a>`).join('')}</div>` : '';
  // หน่วงสั้น ๆ ให้ดูเหมือนกำลังพิมพ์ (ผู้ใช้ลดการเคลื่อนไหวจะไม่หน่วง)
  function botSay(html, after) {
    const slow = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!slow) { say(html); icons(log()); after?.(); return; }
    const t = say('<span class="bot-dots" aria-label="กำลังพิมพ์"><i></i><i></i><i></i></span>'); busy = true;
    setTimeout(() => { t.innerHTML = html; busy = false; icons(log()); log().scrollTop = log().scrollHeight; after?.(); }, 380);
  }

  function hello() {
    botSay(`สวัสดีครับ ผมน้องราง ผู้ช่วยของเว็บเช่ารถโดยสารจัดเฉพาะ<br>ตอบเรื่องราคา ขั้นตอน มัดจำ และเงื่อนไขได้ทันที ถ้ายังไม่พอจะส่งต่อให้เจ้าหน้าที่<br><span class="small muted">ผมเป็นระบบตอบอัตโนมัติ ไม่ใช่เจ้าหน้าที่ตัวจริง</span>`, () => menu(false, true));
  }
  function menu(again, first) {
    const rows = MENU_IDS.map(id => ['t:' + id, esc(byId(id).label)]);
    rows.push(['faq', 'คำถามที่พบบ่อย'], ['staff', 'คุยกับเจ้าหน้าที่', 'staff']);
    botSay(`${first ? '' : again ? 'ยินดีครับ ' : ''}อยากให้ช่วยเรื่องไหน กดเลือกได้เลย${btns(rows)}`);
  }
  function followUp() {
    return `${btns([['more', 'ถามเรื่องอื่น'], ['staff', 'ยังไม่ได้คำตอบ คุยกับเจ้าหน้าที่', 'staff'], ['done', 'พอแล้ว ขอบคุณ']])}`;
  }
  function topic(t) {
    if (!t) return menu();
    botSay(`${t.html()}${links(t.links)}${t.staff ? btns([['staff', 'ติดต่อเจ้าหน้าที่', 'staff']]) : followUp()}`);
  }
  function faqMenu() {
    const qs = (typeof FAQ !== 'undefined' ? FAQ : []).slice(0, 8).map(([q], i) => ['q:' + i, esc(q)]);
    botSay(`เลือกคำถามได้เลยครับ${btns(qs.concat([['menu', 'กลับเมนูหลัก']]))}<a class="bot-more" href="info.html#faq">ดูคำถามทั้งหมดในหน้าข้อมูล</a>`);
  }
  function faqAnswer(i) {
    const f = (typeof FAQ !== 'undefined' ? FAQ : [])[i]; if (!f) return menu();
    botSay(`<b>${esc(f[0])}</b><br>${esc(f[1])}${followUp()}`);
  }
  function answerText(v) {
    if (busy) return;
    const r = findTopic(v);
    if (r?.topic) return topic(r.topic);
    if (r?.faq) return botSay(`<b>${esc(r.faq[0])}</b><br>${esc(r.faq[1])}${followUp()}`);
    botSay(`ขออภัยครับ ผมยังไม่พบคำตอบของเรื่องนี้ ลองกดเลือกหัวข้อด้านล่าง หรือคุยกับเจ้าหน้าที่ได้เลย${btns([['menu', 'ดูหัวข้อทั้งหมด'], ['staff', 'คุยกับเจ้าหน้าที่', 'staff']])}`);
  }
  // ส่งต่อเจ้าหน้าที่: เว็บยังไม่มีแชทสดกับเจ้าหน้าที่ จึงให้ช่องทางที่ใช้ได้จริง 3 ทาง
  function staff() {
    botSay(`ได้ครับ ช่องทางติดต่อเจ้าหน้าที่ มี 3 ทาง<ul class="bot-ul">
      <li><b>โทรหาเจ้าหน้าที่</b><br>${phoneLink()}<br><span class="small muted">${esc(SITE.office)}</span></li>
      <li><b>ฝากข้อความพร้อมคำขอ</b><br>กรอกคำขอที่หน้าตรวจคิว ขั้นตอนสุดท้ายมีช่อง "ข้อความถึงเจ้าหน้าที่" เจ้าหน้าที่จะอ่านพร้อมคำขอ${reply() ? '<br><span class="small muted">' + reply() + '</span>' : ''}</li>
      <li><b>มีเลขอ้างอิงแล้ว</b><br>ดูสถานะล่าสุดที่หน้าติดตามสถานะ</li></ul>${links([L('quote.html', 'ส่งคำขอพร้อมข้อความ'), L('track.html', 'ติดตามสถานะ')])}${btns([['menu', 'กลับเมนูหลัก']])}`);
  }
  function bye() { botSay('ยินดีครับ ถ้ามีคำถามอีก กดที่ปุ่มน้องรางได้ตลอด'); }

  window.helperInit = function () { if (!document.getElementById('bot')) build(); };
  window.helperOpen = () => toggle(true);
})();
