// ผู้ช่วยตอบคำถาม "น้องราง" (หน้าลูกค้า) — แชทบอทแบบกดปุ่ม ตอบจากข้อมูลในเว็บ (RULES, FAQ) ไม่ใช้ AI และไม่ส่งข้อความออกนอกเครื่อง
// ลำดับ: ผู้ช่วยตอบก่อน → ถ้ายังไม่พอ ส่งต่อเจ้าหน้าที่ (โทร / ส่งคำขอพร้อมข้อความ / ติดตามสถานะ)
// ใช้ค่าจาก RULES ทุกครั้งที่ตอบ ตัวเลขจึงตรงกับที่ตั้งในหลังบ้าน
(function () {
  const AVATAR = (s = 44) => `<svg class="bot-av" width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <rect x="6" y="13" width="36" height="28" rx="12" fill="#17497D"/>
    <rect x="11" y="19" width="26" height="14" rx="7" fill="#FFF8E7"/>
    <g class="av-eyes"><circle cx="19" cy="26" r="2.6" fill="#112438"/><circle cx="29" cy="26" r="2.6" fill="#112438"/></g>
    <path d="M20 30.2c1.2 1.4 2.4 2 4 2s2.8-.6 4-2" fill="none" stroke="#112438" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M10 15c0-6 6-9 14-9s14 3 14 9z" fill="#112438"/><rect x="9" y="13" width="30" height="3.4" rx="1.7" fill="#F5B83D"/>
    <circle cx="24" cy="10.5" r="2" fill="#F5B83D"/>
    <circle cx="15" cy="40" r="3" fill="#112438"/><circle cx="33" cy="40" r="3" fill="#112438"/></svg>`;

  const $q = s => document.querySelector(s);
  const phoneLink = () => (typeof officeTel === 'function' ? officeTel() : esc(SITE.phone));
  const reply = () => (typeof RULES !== 'undefined' && RULES.replyDays > 0 ? `เจ้าหน้าที่ตั้งเป้าหมายตอบคำขอภายใน ${RULES.replyDays} วันทำการ` : '');
  const L = (href, text) => ({ href, text });   // ปุ่มลิงก์

  // หัวข้อ: คำตอบ (HTML สั้น ๆ) + ลิงก์ที่เกี่ยวข้อง + คำที่ใช้จับจากข้อความพิมพ์
  const TOPICS = [
    { id: 'price', label: 'ดูราคาและวันว่าง', keys: ['price', 'cost', 'howmuch', 'available', '价格', '多少钱', '空档', 'ราคา', 'ค่าเช่า', 'เท่าไหร่', 'เท่าไร', 'คำนวณ', 'วันว่าง', 'ว่างไหม', 'คิว'],
      html: () => `ดูราคาและวันว่างได้ที่หน้า <b>ตรวจคิวและราคา</b> เลือกประเภทรถ วันเดินทาง และปลายทาง ระบบคำนวณให้ทันที<br>ราคาคิดตามหลักกิโลเมตรของสถานีปลายทาง แยกวันจันทร์–ศุกร์กับเสาร์–อาทิตย์ และเป็นราคาของการพ่วงไปกับขบวนประจำ<br>Royal Blossom และ KIHA เหมาทั้งขบวนเป็นรายวัน ราคาเท่ากันทุกวัน นับระยะไป-กลับรวม`,
      links: [L('quote.html', 'ตรวจคิวและราคา'), L('cars.html', 'ดูประเภทรถ')] },
    { id: 'steps', label: 'ขั้นตอนการเช่า', keys: ['howto', 'step', 'book', '流程', '预订', '怎么租', 'ขั้นตอน', 'เช่ารถ', 'เช่ายังไง', 'วิธีเช่า', 'วิธีจอง', 'จองยังไง', 'เริ่ม', 'ต้องทำอะไร'],
      html: () => `<ol class="bot-ol"><li>ตรวจคิวและราคา แล้วส่งคำขอผ่านเว็บไซต์</li><li>เจ้าหน้าที่ยืนยันคิว${reply() ? ' (' + reply() + ')' : ''}</li><li>${ONLINE.on ? `ยื่นหนังสือขอเช่า${ONLINE.pay ? 'และชำระเงินมัดจำ (ทดลอง) ' : ''}ในหน้าติดตามสถานะ` : 'ยื่นหนังสือขอเช่าฉบับจริงพร้อมเงินมัดจำ'} ล่วงหน้าไม่น้อยกว่า ${RULES.leadWorkdays} วันทำการก่อนเดินทาง</li><li>ชำระค่าเช่าเต็มจำนวนภายใน ${RULES.payDays} วันทำการหลังอนุมัติ</li></ol>การส่งคำขอผ่านเว็บไซต์ <b>ยังไม่ถือเป็นการจอง</b> จนกว่าเจ้าหน้าที่จะยืนยัน`,
      links: [L('quote.html', 'เริ่มตรวจคิว'), L('track.html', 'ติดตามสถานะ')] },
    { id: 'pay', label: 'มัดจำและการชำระเงิน', keys: ['deposit', 'howmuchisthedeposit', 'howmuchdeposit', 'deposithowmuch', '订金多少', '多少订金', 'payment', '订金', '付款', 'มัดจำ', 'มัดจำเท่า', 'ชำระ', 'จ่ายเงิน', 'โอน', 'ประกัน', 'วางเงิน'],
      html: () => `${ONLINE.pay ? 'เว็บไซต์นี้มีเฉพาะการชำระเงินทดลองในหน้าติดตามสถานะ ไม่มีการรับเงินจริง กรุณาอย่าโอนเงิน<br>' : ''}เงินมัดจำ <b>${RULES.depositPct}%</b> ของค่าเช่า ชำระค่าเช่าเต็มจำนวนภายใน <b>${RULES.payDays} วันทำการ</b> หลังอนุมัติ<br>หน่วยงานราชการและรัฐวิสาหกิจที่มีหนังสือเป็นทางการ ไม่ต้องวางเงินมัดจำ<br>เรื่องเงินประกันความเสียหาย กรุณายืนยันกับเจ้าหน้าที่ เพราะเอกสารของการรถไฟฯ ยังระบุไม่ตรงกัน`,
      links: [L('info.html#rules', 'ดูเงื่อนไขทั้งหมด')] },
    { id: 'cancel', label: 'ยกเลิกหรือเลื่อนวันเดินทาง', keys: ['cancel', 'postpone', 'refund', '取消', '改期', '退款', 'ยกเลิก', 'ค่าธรรมเนียม', 'เลื่อน', 'เปลี่ยนวัน', 'เปลี่ยนแปลง', 'คืนเงิน'],
      html: () => `ยกเลิกก่อนวันเดินทางตั้งแต่ <b>${RULES.cancelDays} วัน</b> ขึ้นไป ค่าธรรมเนียม ${RULES.cancelPct}% ของค่าเช่า (ไม่ต่ำกว่าคันละ ${baht(RULES.cancelMin)})<br>เปลี่ยนแปลงการเดินทางได้ 1 ครั้ง ค่าธรรมเนียมคันละ ${baht(RULES.changeFee)} ต้องแจ้งเป็นลายลักษณ์อักษรล่วงหน้าอย่างน้อย ${RULES.cancelDays} วัน`,
      links: [L('info.html#rules', 'ดูเงื่อนไขทั้งหมด')] },
    { id: 'wait', label: 'รถรอรับกลับ', keys: ['waiting', 'roundtrip', '等候', '往返', 'รอรับ', 'รถรอ', 'จอดรอ', 'จอดกี่', 'รอที่ปลายทาง', 'ไป-กลับ', 'ไปกลับ', 'ค้างคืน'],
      html: () => `กรณีไป-กลับ รถรอรับกลับที่ปลายทางไม่คิดค่าบริการสำหรับช่วงไม่เกิน <b>${RULES.waitHours} ชั่วโมง</b> หากเกินคิดค่าเสียประโยชน์รอคอยตามตารางในหน้าเงื่อนไข<br>ไม่ใช้กับ Royal Blossom และ KIHA ซึ่งคิดเป็นรายวันแล้ว`,
      links: [L('info.html#regs', 'ดูตารางค่ารอคอย')] },
    { id: 'origin', label: 'ขึ้นรถที่สถานีอื่น', keys: ['board', 'origin', '上车', '出发站', 'ขึ้นรถที่', 'ขึ้นที่', 'ขึ้นจาก', 'ต้นทาง', 'ออกจากสถานี'],
      html: () => 'ขึ้นรถที่สถานีอื่นนอกจากกรุงเทพได้ โดยเลือก <b>สถานีต้นทาง</b> ในหน้าตรวจคิวและราคา ตามระเบียบคิดระยะทางจากสถานีกรุงเทพ เจ้าหน้าที่จะยืนยันขบวนและเวลาขึ้นรถให้ทราบ',
      links: [L('quote.html', 'ตรวจคิวและราคา')] },
    { id: 'cars', label: 'ประเภทรถที่ให้เช่า', keys: ['seat', 'toilet', 'meeting', 'sleeper', 'whatcar', '车型', '座位', 'รถอะไร', 'รถแบบ', 'มีรถ', 'ประเภทรถ', 'รถนอน', 'รถประชุม', 'ตู้', 'ประชุม', 'กี่แบบ', 'ห้องน้ำ', 'แอร์', 'ปรับอากาศ', 'ที่นั่ง', 'กี่คน', 'โอทอป', 'ดีเซลราง', 'royal', 'kiha'],
      html: () => `มีรถหลายประเภท เช่น ${(typeof CARS !== 'undefined' ? CARS.filter(c => !c.hidden).slice(0, 7).map(c => esc(c.name)).join(' · ') : '')}<br>หน้าประเภทรถมีภาพตู้ สิ่งอำนวยความสะดวก และอัตราค่าเช่าของแต่ละประเภท`,
      links: [L('cars.html', 'ดูประเภทรถ')] },
    { id: 'lost', label: 'ลืมเลขอ้างอิง', keys: ['forgotmyreference', 'forgottenmyreference', 'forgotthereference', 'forgotreference', 'forgetmyreference', 'lostmyreference', 'lostthereference', 'lostreference', "don'trememberthereference", '忘记参考编号', '忘了参考编号', '找不到参考编号', '丢失参考编号', 'ลืมเลขอ้างอิง', 'จำเลขอ้างอิง', 'หาเลขอ้างอิง', 'เลขอ้างอิงหาย', 'ลืมเลข', 'จำเลข'],
      html: () => esc(faqAll().find(([q]) => q.includes('ลืมเลขอ้างอิง'))[1]),
      links: [L('track.html', 'ติดตามสถานะ')], staff: true },
    { id: 'track', label: 'ติดตามสถานะคำขอ', keys: ['status', 'track', 'reference', '状态', '参考编号', 'สถานะ', 'ติดตาม', 'เลขอ้างอิง', 'ตรวจสอบคำขอ', 'ส่งไปแล้ว'],
      html: () => `ติดตามได้ที่หน้า <b>ติดตามสถานะ</b> กรอกเลขอ้างอิงที่ได้ตอนส่งคำขอ (ขึ้นต้นด้วย DEMO-) หรือสแกน QR จากใบประเมิน`,
      links: [L('track.html', 'ติดตามสถานะ')] },
    { id: 'contact', label: 'หมายเลขโทรศัพท์และที่อยู่', keys: ['phone', 'contact', 'address', '电话', '联系', 'เบอร์', 'โทร', 'ติดต่อ', 'ที่อยู่', 'สำนักงาน', 'เวลาทำการ', 'กี่โมง'],
      html: () => `ติดต่อเจ้าหน้าที่ได้ที่ <b>${phoneLink()}</b><br>จันทร์–ศุกร์ 08.30–16.30 น. ยกเว้นวันหยุดนักขัตฤกษ์<br><span class="small muted">${esc(SITE.office)}</span>`,
      links: [], staff: true },
    { id: 'discount', label: 'ส่วนลด', keys: ['discount', 'student', '折扣', 'ส่วนลด', 'ลดราคา', 'นักศึกษา', 'ราชการ', 'ผ่อน', 'ยกเว้น'],
      html: () => `การจองผ่านเว็บไซต์ <b>ไม่มีส่วนลด</b> ผู้เช่าทุกรายจองได้ในราคาเดียวกัน หากต้องการส่วนลด ขอยกเว้นค่าเช่า หรือขอผ่อนผันเงินมัดจำ กรุณาติดต่อการรถไฟฯ โดยตรง<br>หน่วยงานราชการและรัฐวิสาหกิจที่มีหนังสือเป็นทางการ ไม่ต้องวางเงินมัดจำ`,
      links: [], staff: true },
  ];

  const MENU_IDS = ['price', 'steps', 'pay', 'cancel', 'cars', 'track'];
  const byId = id => TOPICS.find(t => t.id === id);

  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  const ASK = [
    [/พร้อมกัน|ซ้อนกัน|ได้คิวก่อน|ได้ก่อน|คิวสำรอง|ลำดับคิว|waitlist|waitinglist|候补/, 'ขอรถเดียวกัน'],
    [/เบียร์|เหล้า|สุรา|ไวน์|แอลกอฮอล์|alcohol|beer|wine|drinking|喝酒|饮酒|啤酒/, 'ดื่มเครื่องดื่มแอลกอฮอล์'],
    [/บุหรี่|smok|吸烟|抽烟/, 'สูบบุหรี่'],
    [/สัตว์|หมา|สุนัข|แมว|สัมภาระ|กระเป๋า|\bpet|dog|cat(?!er)|luggage|baggage|宠物|行李/, 'นำสัตว์เลี้ยง'],
    [/รถเข็น|วีลแชร์|พิการ|ผู้สูงอายุ|wheelchair|disab|accessib|轮椅|残疾|残障/, 'ผู้ใช้เก้าอี้รถเข็น'],
    [/อาหาร|จัดเลี้ยง|ครัว|ข้าวกล่อง|food|cater|kitchen|餐|食物/, 'นำอาหาร'],
    [/หัวลำโพง|อภิวัฒน์|hualamphong|aphiwat|华南蓬/, 'หัวลำโพงหรือ'],
    [/ล่าช้า|ดีเลย์|รถเสีย|รถไฟเสีย|การรถไฟฯ?ยกเลิก|รฟท\.?ยกเลิก|delay|breakdown|breaksdown|晚点|故障/, 'หากรถไฟล่าช้า'],
    [/ประกันอุบัติเหตุ|ประกันผู้โดยสาร|ประกันการเดินทาง|ประกันภัย|insurance|保险/, 'ประกันอุบัติเหตุ'],
    [/ใบเสนอราคา|ใบกำกับ|ใบเสร็จ|quotation|taxinvoice|receipt|发票|报价单|收据/, 'ขอใบเสนอราคา'],
    [/พานักเรียน|โรงเรียน|ทัศนศึกษา|school|fieldtrip|学校|研学/, 'โรงเรียนพานักเรียน'],
    [/คณะเล็ก|กลุ่มเล็ก|ตั๋วหมู่คณะ|smallgroup|groupticket|小团|团体票/, 'คณะเล็กควร'],
  ];
  function findTopic(text) {
    const t = norm(text); if (t.length < 2) return null;
    // ลืม/หา + เลขอ้างอิง ในประโยคเดียวกัน (ลืมของไว้บนรถไม่เข้าข้อนี้)
    if (/forg[eo]t|lost|remember|ลืม|หาย|จำไม่|หาไม่|忘|丢|找不到/.test(t) && /reference|booking(number|code|id)|requestnumber|เลขอ้างอิง|เลขคำขอ|รหัสคำขอ|รหัสอ้างอิง|编号/.test(t)) return { topic: byId('lost') };
    // คำถามเฉพาะเรื่อง: ตรวจก่อนหัวข้อทั่วไป (คำว่า ราคา ยกเลิก ประกัน อยู่ในหัวข้ออื่นด้วย) · ค่าที่สอง = คำในคำถามของ FAQ_BOT
    const hit = ASK.find(([re]) => re.test(t)), f0 = faqAll().find(([q]) => norm(q) === t) || hit && faqAll().find(([q]) => q.includes(hit[1]));
    if (f0) return { faq: f0 };
    let best = null, score = 0;
    TOPICS.forEach(tp => { const sc = tp.keys.reduce((n, k) => n + (t.includes(norm(k)) ? Math.max(1, k.length / 2) : 0), 0); if (sc > score) { best = { topic: tp }; score = sc; } });
    if (!best && /กี่บาท/.test(t)) best = { topic: byId('price') };
    if (!best && /ล่วงหน้า/.test(t)) best = { topic: byId('steps') };
    if (best) return best;
    // ไม่ตรงหัวข้อ → ลองหาในคำถามพบบ่อย (นับคำที่ซ้ำกัน)
    const words = [...new Set(String(text).split(/[\s,.?]+/).filter(w => w.length >= 3))];
    let f = null, fs = 0;
    faqAll().forEach(([q, a]) => { const sc = words.reduce((n, w) => n + (norm(q + a).includes(norm(w)) ? 1 : 0), 0); if (sc > fs) { f = [q, a]; fs = sc; } });
    return fs >= 1 && f ? { faq: f } : null;
  }

  let open = false, built = false, hist = [], busy = false;
  // แชทกับเจ้าหน้าที่ (ต้องเชื่อมฐานข้อมูล · ตาราง chat_* ใน supabase/schema.sql)
  const CK = 'railChat', chatCapable = () => typeof SB_ON !== 'undefined' && SB_ON && typeof sbChatSend === 'function';
  let locked = false, mode = 'bot', lastTopic = '', mine = new Map(), seen = new Set(), pending = [], cursor = 0, unread = 0, loaded = false, wasClosed = false, polling = 0, tickN = 0, sending = false, chatBroken = false;
  const store = () => { try { return JSON.parse(localStorage.getItem(CK) || 'null') || {}; } catch { return {}; } };
  const keep = o => { try { localStorage.setItem(CK, JSON.stringify({ ...store(), ...o })); } catch {} };
  const newId = () => { const a = new Uint8Array(32); crypto.getRandomValues(a); return [...a].map(n => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[n % 62]).join(''); };
  const clock = t => new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

  function build() {
    if (built) return; built = true;
    document.body.insertAdjacentHTML('beforeend', `
    <aside class="bot" id="bot" aria-label="ผู้ช่วยตอบคำถาม">
      <section class="bot-panel" id="botPanel" role="dialog" aria-label="สนทนากับน้องราง ผู้ช่วยของเว็บไซต์" hidden>
        <header class="bot-head">${AVATAR(40)}<div><b>น้องราง</b><span class="small">ผู้ช่วยตอบคำถามของเว็บไซต์</span></div>
          <button type="button" class="bot-x" id="botX" aria-label="ปิดผู้ช่วย">${ic('x')}</button></header>
        <div class="bot-mode" id="botMode" hidden><span>${ic('user', 16)} กำลังสนทนากับเจ้าหน้าที่</span><button type="button" class="bot-link" id="botBack">กลับไปสนทนากับน้องราง</button></div>
        <div class="bot-log" id="botLog" role="log" aria-label="บทสนทนา" aria-live="polite" tabindex="0"></div>
        <form class="bot-in" id="botForm" autocomplete="off">
          <input id="botText" type="text" maxlength="120" placeholder="พิมพ์คำถามสั้น ๆ หรือกดปุ่มด้านบน" enterkeyhint="send" aria-label="พิมพ์คำถาม">
          <button class="btn grad" type="submit" aria-label="ส่งคำถาม">${ic('send')}</button>
        </form>
      </section>
      <button type="button" class="bot-fab" id="botFab" aria-expanded="false" aria-controls="botPanel">${AVATAR(46)}<span class="bot-fab-t">น้องราง</span><span class="bot-badge" id="botBadge" hidden></span></button>
    </aside>`);
    icons($q('#bot'));
    place(); addEventListener('resize', place);
    const cap = document.querySelector('.hero-stats');   // หน้าแรกบนมือถือ: รอให้ตัวเลขสรุปพ้นปุ่มก่อนจึงแสดง (ดู .bot.wait ใน style.css)
    if (cap && window.IntersectionObserver) new IntersectionObserver(([e]) => $q('#bot').classList.toggle('wait', e.intersectionRatio < 1), { rootMargin: '99999px 0px -160px', threshold: [0, 1] }).observe(cap);
    $q('#botFab').onclick = () => toggle();
    $q('#botX').onclick = () => toggle(false);
    const small = matchMedia('(max-width: 560px), (orientation: landscape) and (max-height: 500px) and (max-width: 1000px)');
    $q('#bot').addEventListener('click', e => { if (open && small.matches && e.target.id === 'bot') toggle(false); });   // แตะพื้นหลังที่หรี่ไว้ = ปิด
    $q('#bot').addEventListener('touchmove', e => {      // iPhone เลื่อนหน้าด้านหลังได้แม้ตั้ง overflow: hidden จึงปล่อยเฉพาะกล่องบทสนทนาที่ยาวเกินกรอบ
      const l = e.target.closest('.bot-log'); if (open && small.matches && e.cancelable && e.touches.length === 1 && !(window.visualViewport && visualViewport.scale > 1.01) && !(l && l.scrollHeight > l.clientHeight)) e.preventDefault();
    }, { passive: false });
    $q('#botPanel').addEventListener('keydown', e => { if (e.key === 'Escape') { const b = $q('#bot'), w = b.classList.contains('wait'); b.classList.toggle('wait', false); toggle(false); $q('#botFab').focus(); b.classList.toggle('wait', w); } });
    $q('#botBack').onclick = () => { setMode('bot'); botSay('กลับมาสนทนากับน้องรางแล้วครับ ข้อความที่ส่งถึงเจ้าหน้าที่ยังคงอยู่ครบถ้วน เมื่อเจ้าหน้าที่ตอบกลับ ระบบจะแจ้งเตือนที่ปุ่มน้องราง' , () => menu(false, true)); };
    $q('#botForm').onsubmit = e => {
      e.preventDefault(); const i = $q('#botText'), v = i.value.trim(); if (!v || sending) return;
      if (mode === 'staff') return sendStaff(v, i);
      i.value = ''; say(v, 'me');
      if (mode === 'name') return gotName(v);
      answerText(v);
    };
    $q('#botLog').addEventListener('click', e => {
      const b = e.target.closest('[data-bot]'); if (!b) return;
      const k = b.dataset.bot; if (mode === 'name' && k !== 'skipname') setMode('bot');   // เลือกเมนูอื่นระหว่างรอชื่อ = เลิกรอชื่อ
      b.closest('.bot-btns')?.querySelectorAll('button').forEach(x => x.disabled = true);
      say(b.textContent.trim(), 'me');
      if (k === 'newchat') return newChat();
      if (k === 'menu') { if (locked) setMode('bot'); menu(); } else if (k === 'faq') faqMenu(); else if (k === 'staff') staff();
      else if (k.startsWith('t:')) topic(byId(k.slice(2))); else if (k.startsWith('q:')) faqAnswer(+k.slice(2));
      else if (k === 'more') menu(true); else if (k === 'done') bye(); else if (k === 'skipname') gotName(''); else if (k === 'call') callInfo();
    });
  }

  // แท็บลัดด้านล่างของมือถือแสดงอยู่หรือไม่ → ยกปุ่มน้องรางให้พ้น
  function place() { const p = $q('.pillbar'), on = p && getComputedStyle(p).display !== 'none'; $q('#bot').style.setProperty('--bot-b', on ? '88px' : '20px'); }
  function toggle(o = !open) {
    build(); open = o;
    $q('#botPanel').hidden = !o; $q('#botFab').setAttribute('aria-expanded', o); $q('#bot').classList.toggle('open', o); document.documentElement.classList.toggle('botlock', o);   // จอเล็ก: หน้าด้านหลังไม่เลื่อน (.botlock ใน style.css)
    if (o && !hist.length) { hello(); }
    if (o && unread && mode !== 'staff') botSay(`เจ้าหน้าที่ตอบข้อความของท่านแล้วครับ${btns([['staff', 'ดูคำตอบของเจ้าหน้าที่', 'staff']])}`);
    if (o) { unread = 0; badge(); if (mode === 'staff') { pending.sort((x, y) => x.id - y.id).forEach(showStaffMsg); pending = []; pull(); } setTimeout(() => $q('#botText')?.focus({ preventScroll: true }), 50); }
  }

  const log = () => $q('#botLog');
  function say(html, who = 'bot') {
    const el = document.createElement('div'); el.className = 'bot-m ' + (who === 'me' ? 'me' : who === 'sys' ? 'sys' : 'them');
    el.innerHTML = who === 'me' ? esc(html) : html; log().appendChild(el); hist.push(1);
    log().scrollTop = log().scrollHeight; return el;
  }
  const btns = list => `<div class="bot-btns">${list.map(([k, t, cls]) => `<button type="button" class="bot-b${cls ? ' ' + cls : ''}" data-bot="${k}">${t}</button>`).join('')}</div>`;
  const links = ls => ls?.length ? `<div class="bot-btns">${ls.map(l => `<a class="bot-b go" href="${l.href}">${esc(l.text)} ${ic('arrow')}</a>`).join('')}</div>` : '';
  // หน่วงสั้น ๆ ให้ดูเหมือนกำลังพิมพ์ (ผู้ใช้ลดการเคลื่อนไหวจะไม่หน่วง)
  function botSay(html, after) {
    const slow = !calm();
    if (!slow) { say(html); icons(log()); after?.(); return; }
    const t = say('<span class="bot-dots" aria-label="กำลังพิมพ์"><i></i><i></i><i></i></span>'); busy = true;
    setTimeout(() => { t.innerHTML = html; busy = false; icons(log()); log().scrollTop = log().scrollHeight; after?.(); }, 380);
  }

  function hello() {
    botSay(`สวัสดีครับ น้องรางเป็นผู้ช่วยของเว็บไซต์เช่ารถโดยสารจัดเฉพาะ<br>ให้ข้อมูลเรื่องราคา ขั้นตอน มัดจำ และเงื่อนไขได้ทันที หากต้องการข้อมูลเพิ่มเติม ระบบจะส่งต่อให้เจ้าหน้าที่<br><span class="small muted">น้องรางเป็นระบบตอบคำถามอัตโนมัติ ไม่ใช่เจ้าหน้าที่</span>`, () => menu(false, true));
  }
  function menu(again, first) {
    const rows = MENU_IDS.map(id => ['t:' + id, esc(byId(id).label)]);
    rows.push(['faq', 'คำถามที่พบบ่อย'], ['staff', 'สนทนากับเจ้าหน้าที่', 'staff']);
    botSay(`${first ? '' : again ? 'ยินดีครับ ' : ''}กรุณาเลือกหัวข้อที่ต้องการสอบถาม${btns(rows)}`);
  }
  function followUp() {
    return `${btns([['more', 'สอบถามเรื่องอื่น'], ['staff', 'ยังไม่ได้รับคำตอบ สนทนากับเจ้าหน้าที่', 'staff'], ['done', 'สิ้นสุดการสอบถาม']])}`;
  }
  function topic(t) {
    if (!t) return menu();
    lastTopic = t.label;
    botSay(`${t.html()}${links(t.links)}${t.staff ? btns([['staff', 'ติดต่อเจ้าหน้าที่', 'staff']]) : followUp()}`);
  }
  function faqMenu() {
    const qs = faqAll().slice(0, 8).map(([q], i) => ['q:' + i, esc(q)]);
    botSay(`กรุณาเลือกคำถามที่ต้องการทราบ${btns(qs.concat([['menu', 'กลับเมนูหลัก']]))}`);
  }
  function faqAnswer(i) {
    const f = faqAll()[i]; if (!f) return menu();
    botSay(`<b>${esc(f[0])}</b><br>${esc(f[1])}${followUp()}`);
  }
  function answerText(v) {
    if (busy) return;
    const r = findTopic(v);
    if (r?.topic) return topic(r.topic);
    if (r?.faq) return botSay(`<b>${esc(r.faq[0])}</b><br>${esc(r.faq[1])}${followUp()}`);
    botSay(`ขออภัยครับ ระบบยังไม่พบคำตอบของเรื่องนี้ กรุณาเลือกหัวข้อด้านล่าง หรือสนทนากับเจ้าหน้าที่${btns([['menu', 'ดูหัวข้อทั้งหมด'], ['staff', 'สนทนากับเจ้าหน้าที่', 'staff']])}`);
  }
  // ส่งต่อเจ้าหน้าที่: ถ้าเชื่อมฐานข้อมูลได้ เปิดแชทจริงกับเจ้าหน้าที่หลังบ้าน · ไม่ได้ก็ให้ช่องทางอื่น (โทร / ส่งคำขอ / ติดตามสถานะ)
  function staffInfo(why) {
    botSay(`${why ? esc(why) + '<br>' : ''}การติดต่อเจ้าหน้าที่มี 3 ช่องทาง<ul class="bot-ul">
      <li><b>โทรศัพท์ติดต่อเจ้าหน้าที่</b><br>${phoneLink()}<br><span class="small muted">${esc(SITE.office)}</span></li>
      <li><b>ฝากข้อความพร้อมคำขอ</b><br>กรอกคำขอที่หน้าตรวจคิว ขั้นตอนสุดท้ายมีช่อง "ข้อความถึงเจ้าหน้าที่" เจ้าหน้าที่จะอ่านพร้อมคำขอ${reply() ? '<br><span class="small muted">' + reply() + '</span>' : ''}</li>
      <li><b>มีเลขอ้างอิงแล้ว</b><br>ดูสถานะล่าสุดที่หน้าติดตามสถานะ</li></ul>${links([L('quote.html', 'ส่งคำขอพร้อมข้อความ'), L('track.html', 'ติดตามสถานะ')])}${btns([['menu', 'กลับเมนูหลัก']])}`);
  }
  function callInfo() { staffInfo(''); }
  function staff() {
    if (!chatCapable() || chatBroken) return staffInfo(chatBroken ? 'ขออภัยครับ ขณะนี้ระบบสนทนากับเจ้าหน้าที่ยังไม่พร้อมใช้งาน' : '');
    if (store().id) return enterStaff(true);
    mode = 'name';
    botSay(`ระบบจะเชื่อมต่อท่านกับเจ้าหน้าที่ ขอทราบชื่อสำหรับใช้ในการสนทนา (พิมพ์ชื่อแล้วกดส่ง หรือกดข้าม)<br><b>เจ้าหน้าที่อาจไม่สามารถตอบได้ทันที ท่านสามารถฝากข้อความไว้ได้</b> เจ้าหน้าที่จะอ่านและตอบกลับภายหลัง<br><span class="small muted">โปรดอย่าพิมพ์เลขประจำตัวประชาชน รหัสผ่าน หรือข้อมูลบัตรเครดิตในการสนทนา</span>${btns([['skipname', 'ข้าม ไม่ระบุชื่อ'], ['call', 'โทรศัพท์แทน']])}`, () => { $q('#botText').placeholder = 'พิมพ์ชื่อของท่าน'; });
  }
  function gotName(v) { const n = v.replace(/[<>"`]/g, '').slice(0, 40).trim(); keep({ id: store().id || newId(), name: n }); enterStaff(false); }
  // สนทนาที่เจ้าหน้าที่ปิดแล้ว: ผู้เช่าพิมพ์ตอบไม่ได้ (ช่องพิมพ์ถูกล็อก) · เริ่มสนทนาใหม่ได้
  function setLocked(b) {
    locked = b; const i = $q('#botText'), s = $q('#botForm button[type=submit]');
    i.disabled = b; s.disabled = b; $q('#bot').classList.toggle('locked', b);
    if (b) { i.value = ''; i.placeholder = 'เจ้าหน้าที่ปิดการสนทนานี้แล้ว'; }
    else i.placeholder = mode === 'staff' ? 'พิมพ์ข้อความถึงเจ้าหน้าที่ (ฝากไว้ได้)' : mode === 'name' ? 'พิมพ์ชื่อของท่าน' : 'พิมพ์คำถามสั้น ๆ หรือกดปุ่มด้านบน';
  }
  function closedNotice() {
    const again = locked; setLocked(true); if (again) return;
    say('เจ้าหน้าที่ปิดการสนทนานี้แล้ว จึงไม่สามารถตอบกลับในการสนทนานี้ได้', 'sys');
    botSay(`หากยังมีคำถาม ท่านสามารถเริ่มการสนทนาใหม่กับเจ้าหน้าที่ หรือกลับไปสอบถามน้องราง${btns([['newchat', 'เริ่มสนทนาใหม่', 'staff'], ['menu', 'กลับเมนูหลัก']])}`);
  }
  function newChat() {
    seen = new Set(); mine.clear(); pending = []; cursor = 0; loaded = false; wasClosed = false; unread = 0; badge();
    keep({ id: newId(), ref: '' }); log().innerHTML = ''; hist = []; setLocked(false); setMode('bot'); enterStaff(false);
  }
  // กด "ล้างข้อมูลจากเครื่องนี้": รหัสสนทนาถูกลบแล้ว แผงที่เปิดอยู่ต้องเริ่มใหม่ ไม่ค้างชื่อและข้อความเดิม
  window.helperForget = () => {
    seen = new Set(); mine.clear(); pending = []; cursor = 0; loaded = false; wasClosed = false; unread = 0;
    if (!built) return;
    badge(); log().innerHTML = ''; hist = []; setLocked(false); setMode('bot'); menu();
  };
  function setMode(m) {
    if (m !== 'staff' && locked) setLocked(false);
    mode = m; $q('#botMode').hidden = m !== 'staff';
    $q('#botText').placeholder = m === 'staff' ? 'พิมพ์ข้อความถึงเจ้าหน้าที่ (ฝากไว้ได้)' : m === 'name' ? 'พิมพ์ชื่อของท่าน' : 'พิมพ์คำถามสั้น ๆ หรือกดปุ่มด้านบน';
    $q('#botText').maxLength = m === 'staff' ? 500 : 120;
    $q('#bot').classList.toggle('staffmode', m === 'staff');
  }
  async function enterStaff(returning) {
    setMode('staff');
    botSay(`${returning ? 'กลับมาสนทนากับเจ้าหน้าที่แล้วครับ' : 'เชื่อมต่อแล้วครับ'} กรุณาพิมพ์ข้อความถึงเจ้าหน้าที่<br><b>หากเจ้าหน้าที่ยังไม่สามารถตอบได้ ท่านสามารถฝากข้อความไว้ได้</b> กรุณาระบุเรื่องที่ต้องการและเลขอ้างอิง (ถ้ามี) ให้ครบถ้วนในข้อความเดียว<br><span class="small muted">เจ้าหน้าที่ตอบในวันทำการ${reply() ? ' · ' + reply() : ''} ท่านสามารถปิดหน้านี้แล้วกลับมาอ่านคำตอบภายหลังได้ ข้อความจะยังคงอยู่</span>`);
    if (!loaded) { while (polling) await new Promise(r => setTimeout(r, 100)); await pull(); }
    pending.sort((x, y) => x.id - y.id).forEach(showStaffMsg); pending = []; unread = 0; badge(); startPoll();
    if (wasClosed) closedNotice();
  }
  const mineRef = t => (String(t).toUpperCase().match(/DEMO-[A-Z0-9]{4,8}/) || [''])[0];
  async function sendStaff(v, input) {
    const st = store(); if (!st.id) return;
    sending = true; input.value = ''; const el = say(v, 'me'); el.classList.add('wait');
    try {
      const id = await withTimeout(sbChatSend(st.id, v, { name: st.name, topic: lastTopic, ref: mineRef(v) }), 12000);
      if (store().id !== st.id) return;   // ล้างข้อมูลจากเครื่องระหว่างส่ง: ไม่เขียนอะไรกลับลงเครื่อง
      seen.add(id); el.dataset.sent = Date.now(); mine.set(id, el); el.classList.remove('wait'); el.insertAdjacentHTML('beforeend', `<span class="bot-t">${clock(Date.now())}</span>`);
      if (!/^DEMO-/.test(st.ref || '') && mineRef(v)) keep({ ref: mineRef(v) });
      wasClosed = false;
    } catch (e) {
      if (store().id !== st.id) return;
      el.remove(); input.value = v;
      if (/CLOSED/.test(e.message)) { wasClosed = true; input.value = ''; closedNotice(); return; }
      const busy = /BUSY|มีคำขอเข้ามาเป็นจำนวนมาก/.test(e.message), miss = /could not find|does not exist|schema cache|ยังไม่ได้สร้างตารางในฐานข้อมูล/i.test(e.message);
      if (miss) chatBroken = true;
      say(busy ? 'ส่งข้อความถี่เกินไป กรุณารอสักครู่แล้วลองอีกครั้ง' : miss ? 'ขออภัย ระบบสนทนากับเจ้าหน้าที่ยังไม่พร้อมใช้งาน' : 'ส่งไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง หรือติดต่อ โทร. ' + esc(SITE.phone), 'sys');
      if (miss) { setMode('bot'); staffInfo(''); }
    } finally { sending = false; }
  }
  function showStaffMsg(m) {
    if (seen.has(m.id)) return; seen.add(m.id);
    if (m.who === 'customer') { if (mode === 'staff') { const el = say(m.body, 'me'); el.dataset.ts = m.created_at; mine.set(m.id, el); el.insertAdjacentHTML('beforeend', `<span class="bot-t">${clock(m.created_at)}</span>`); } return; }
    const el = document.createElement('div'); el.className = 'bot-m them staff';
    el.innerHTML = `<span class="bot-who">${ic('user', 14)} ${esc(m.by_name || 'เจ้าหน้าที่')}</span>${esc(m.body).replace(/\n/g, '<br>')}<span class="bot-t">${clock(m.created_at)}</span>`;
    log().appendChild(el); hist.push(1); log().scrollTop = log().scrollHeight;
  }
  // "อ่านแล้ว": ข้อความของผู้เช่าที่ส่งก่อนเวลาที่เจ้าหน้าที่เปิดอ่านล่าสุด (staff_read_at) · เวลาของข้อความใช้ของฐานข้อมูล ไม่ใช้นาฬิกาเครื่อง
  function markRead(rows) {
    rows.forEach(r => { const el = r.id != null && mine.get(r.id); if (el && r.created_at) el.dataset.ts = r.created_at; });
    const at = Date.parse(rows[0]?.staff_read_at || ''); if (!(at > 86400000)) return;   // ยังไม่เคยอ่าน (epoch) = ไม่แสดง
    mine.forEach(el => { const t = el.dataset.ts ? Date.parse(el.dataset.ts) : at > +el.dataset.sent ? 0 : Infinity;   // ไม่รู้เวลาของฐานข้อมูล (ข้อความเพิ่งส่ง) → ใช้เวลาเครื่องที่ส่ง เทียบแบบเข้มงวด
      if (t <= at && !el.querySelector('.bot-seen')) el.insertAdjacentHTML('beforeend', `<span class="bot-seen">${ic('ok', 12)} อ่านแล้ว</span>`); });
  }
  // ดึงข้อความใหม่ · อยู่ในโหมดเจ้าหน้าที่และแผงเปิด = แสดงทันที · ไม่เช่นนั้นนับเป็นข้อความยังไม่อ่านบนปุ่ม
  async function pull() {
    const st = store(); if (!st.id || !chatCapable() || chatBroken || polling || sending) return; polling = 1;
    try {
      const rows = await withTimeout(sbChatFetch(st.id, cursor), 10000);
      if (sending || store().id !== st.id) return;   // กดล้างข้อมูลระหว่างดึง: ทิ้งผลของสนทนาเดิม · กำลังส่งข้อความของเราเอง: รอบหน้าค่อยดึง ไม่ให้แสดงข้อความซ้ำ
      markRead(rows);
      const fresh = rows.filter(r => r.id != null && !seen.has(r.id) && !pending.some(x => x.id === r.id));
      fresh.forEach(r => { cursor = Math.max(cursor, r.id); });
      if (open && mode === 'staff') fresh.forEach(showStaffMsg);
      else { pending.push(...fresh); const n = fresh.filter(r => r.who === 'staff').length; if (n) { unread += n; badge(); } }
      if (!rows.length && loaded && seen.size) {   // สนทนานี้ไม่อยู่ในฐานข้อมูลแล้ว (เจ้าหน้าที่ลบ) → เริ่มสนทนาใหม่ได้
        seen = new Set(); mine.clear(); pending = []; cursor = 0; loaded = false; keep({ id: newId(), ref: '' });
        unread = 0; badge(); log().innerHTML = ''; hist = []; wasClosed = false; setLocked(false); setMode('bot');   // เจ้าหน้าที่ลบแชท → ล้างข้อความหน้าบ้านด้วย กลับเป็นเมนูน้องราง
        if (open) { say('เจ้าหน้าที่ลบการสนทนานี้แล้ว หากต้องการสนทนากับเจ้าหน้าที่อีกครั้ง กรุณากด "สนทนากับเจ้าหน้าที่"', 'sys'); menu(); }
        return;
      }
      const closed = rows.length && rows[0].closed === true;
      if (closed && !wasClosed && mode === 'staff') closedNotice();
      if (!closed && locked && mode === 'staff') { setLocked(false); say('เจ้าหน้าที่เปิดการสนทนานี้อีกครั้ง ท่านสามารถพิมพ์ข้อความได้', 'sys'); }
      wasClosed = !!closed; loaded = true;
    } catch (e) { /* เงียบ: ลองใหม่รอบถัดไป */ } finally { polling = 0; }
  }
  function badge() { const b = $q('#botBadge'); if (!b) return; b.hidden = !unread; b.textContent = unread > 9 ? '9+' : unread; $q('#botFab').setAttribute('aria-label', unread ? `สอบถามน้องราง มีข้อความใหม่จากเจ้าหน้าที่ ${unread} ข้อความ` : 'สอบถามน้องราง'); }
  let pollT = 0;
  function startPoll() {
    if (pollT || !chatCapable() || !store().id) return;
    pollT = setInterval(() => { if (document.hidden) return; tickN++; if (open && mode === 'staff') pull(); else if (tickN % 5 === 0) pull(); }, window.__botPollMs || 7000);   // ตัวแปรหน้าต่างใช้ในชุดทดสอบเท่านั้น
  }
  function bye() { botSay('ยินดีให้บริการครับ หากมีคำถามเพิ่มเติม สามารถกดปุ่มน้องรางได้ตลอดเวลา'); }

  window.helperInit = function () { if (!document.getElementById('bot')) build(); if (store().id) { startPoll(); setTimeout(pull, 2500); } };
  window.helperOpen = () => toggle(true);
})();
