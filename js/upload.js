// การ์ดอัปโหลดภาพของหลังบ้าน: ลากวางหรือเลือกไฟล์ → แถบความคืบหน้าจริง (จำนวนไบต์ที่ส่งแล้ว) เวลาที่เหลือ ยกเลิก และลองใหม่เฉพาะไฟล์ที่ไม่สำเร็จ
//   ใช้: uploadBox(กล่อง .upbox, { room: () => รับได้อีกกี่ภาพ, alive: () => ฟอร์มยังเปิดอยู่ไหม, add: (path, dataUrl) => {}, done: 'ข้อความบอกขั้นต่อไป' })
//   โหลดก่อน staff.js · เตรียมภาพ = prepImage() ส่งภาพ = sendImage() ใน cloud.js
const CLOUD_ART = kind => `<svg class="upart ${kind}" viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 42h-6a12 12 0 0 1-2-23.8A18 18 0 0 1 48.6 16 13.2 13.2 0 0 1 48 42h-6"/>${
  kind === 'ok' ? '<path class="upk" d="M23 33l6.5 6.5L42 26"/>' : kind === 'bad' ? '<path d="M32 24v10M32 41v.1"/>' : kind === 'down' ? '<path d="M32 26v18M24.5 36.5 32 44l7.5-7.5"/>' : '<path d="M32 44V26M24.5 33 32 25.5 39.5 33"/>'}</svg>`;
const mbText = n => (n / 1048576).toLocaleString('th-TH', { minimumFractionDigits: n < 1048576 ? 2 : 1, maximumFractionDigits: n < 1048576 ? 2 : 1 });
// แถบความคืบหน้า (ใช้ร่วมกับการสำรองข้อมูล) · pct = 0–100
const progBar = (label, pct = 0) => `<div class="upbar"><div class="uptrack" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="transform:translateX(${pct - 100}%)"></i></div><b class="uppct">${pct}%</b></div>`;
function progSet(root, pct) {
  const t = $('.uptrack', root); if (!t) return;
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  t.setAttribute('aria-valuenow', pct); t.firstElementChild.style.transform = `translateX(${pct - 100}%)`; $('.uppct', root).textContent = pct + '%';
}
function uploadBox(box, opt) {
  const input = $('input[type=file]', box), drop = $('.updrop', box), card = document.createElement('div');
  card.className = 'upcard'; card.hidden = true; box.append(card);
  let stop = null, again = [];
  const swap = on => { card.hidden = !on; drop.hidden = on; };
  const say = document.createElement('p'); say.className = 'sronly'; say.setAttribute('role', 'status'); box.append(say);
  const failList = fail => `<ul class="upfail">${fail.map(x => `<li><b>${esc(x.name)}</b> ${esc(x.why)}</li>`).join('')}</ul>`;

  async function run(files) {
    if (stop || !files.length) return;
    if (!canWrite()) return toast(needLogin(), true);
    const fail = [], ready = [], ctl = stop = new AbortController(), dead = () => ctl.signal.aborted || !opt.alive();
    const room = opt.room(), many = files.length > 1;
    if (files.length > room) { files.slice(room).forEach(f => fail.push({ name: f.name, why: room ? 'เกินจำนวนภาพที่เพิ่มได้' : 'มีภาพครบจำนวนแล้ว', full: true })); files = files.slice(0, room); }
    const had = box.contains(document.activeElement);
    card.innerHTML = `${CLOUD_ART('go')}<h4 class="uptitle">กำลังเตรียมภาพ</h4>${progBar('ความคืบหน้าการอัปโหลดภาพ')}<p class="upmeta">&nbsp;</p><button type="button" class="btn small line" data-up="stop">ยกเลิก</button>`;
    card.className = 'upcard'; swap(true); if (had) $('[data-up]', card).focus({ preventScroll: true });
    const title = $('.uptitle', card), meta = $('.upmeta', card); say.textContent = many ? `กำลังอัปโหลด ${files.length} ภาพ` : 'กำลังอัปโหลดภาพ';
    // 1) ย่อทุกภาพก่อน จึงรู้ขนาดรวมที่ต้องส่งจริง
    for (const [i, file] of files.entries()) {
      if (dead()) break;
      if (many) title.textContent = `กำลังเตรียมภาพ ${i + 1} จาก ${files.length}`;
      meta.textContent = file.name;
      try { ready.push({ file, ...await prepImage(file) }); } catch (e) { fail.push({ name: file.name, why: e.message, file: e.retry ? file : null }); }
    }
    // 2) ส่งทีละภาพ · ความคืบหน้านับจากไบต์ที่ส่งแล้วของทุกภาพรวมกัน
    const total = ready.reduce((s, r) => s + r.size, 0), t0 = performance.now(); let sent = 0, ok = 0, told = 0;
    const show = now => {
      const n = Math.min(total, sent + now), sec = (performance.now() - t0) / 1000;
      progSet(card, total ? Math.min(99, n / total * 100) : 0);   // 100% เมื่อที่เก็บไฟล์ตอบรับครบแล้วเท่านั้น
      if (sec - told < .5 && now) return; told = sec;
      const left = n > 0 && sec > 1 ? Math.ceil((total - n) / (n / sec)) : 0;
      meta.textContent = `${mbText(n)} MB จาก ${mbText(total)} MB${left > 0 && left < 3600 ? ` · เหลือประมาณ ${left > 90 ? Math.ceil(left / 60) + ' นาที' : left + ' วินาที'}` : ''}`;
    };
    for (const [i, r] of ready.entries()) {
      if (dead()) break;
      title.textContent = ready.length > 1 ? `กำลังอัปโหลดภาพที่ ${i + 1} จาก ${ready.length}` : 'กำลังอัปโหลดภาพ'; show(0);
      try { const path = await sendImage(r, show, ctl.signal); ok++; if (opt.alive()) opt.add(path, r.dataUrl); }
      catch (e) { if (!ctl.signal.aborted) fail.push({ name: r.file.name, why: e.message, file: r.file }); }
      sent += r.size;
    }
    const cancel = ctl.signal.aborted; stop = null; again = fail.map(f => f.file).filter(Boolean);
    if (!opt.alive()) {   // ปิดฟอร์มระหว่างอัปโหลด: การ์ดไม่อยู่บนจอแล้ว ถ้ามีไฟล์ที่ไม่สำเร็จให้แจ้งด้วยข้อความ
      swap(false); if (fail.length) toast(`อัปโหลดไม่สำเร็จ ${fail.length} ไฟล์: ${fail.map(x => `${x.name}: ${x.why}`).join(' · ')}`, true, 'upload'); return;
    }
    if (cancel && !fail.length && !ok) { say.textContent = 'ยกเลิกการอัปโหลดแล้ว'; const f = card.contains(document.activeElement); swap(false); if (f) input.focus({ preventScroll: true }); return; }
    const focus = card.contains(document.activeElement), full = !cancel && !fail.length;
    const head = cancel ? `ยกเลิกแล้ว อัปโหลดสำเร็จ ${ok} ภาพ` : full ? (ok > 1 ? `อัปโหลดครบ ${ok} ภาพแล้ว` : 'อัปโหลดภาพแล้ว') : ok ? `อัปโหลดสำเร็จ ${ok} ภาพ ไม่สำเร็จ ${fail.length} ไฟล์` : `อัปโหลดไม่สำเร็จ ${fail.length} ไฟล์`;
    card.className = `upcard ${full ? 'ok' : fail.length ? 'bad' : ''}`;
    card.innerHTML = `${CLOUD_ART(full ? 'ok' : fail.length ? 'bad' : 'go')}<h4 class="uptitle">${head}</h4>${full ? progBar('ความคืบหน้าการอัปโหลดภาพ', 100) : ''}${fail.length ? failList(fail) : ''}${ok ? `<p class="upmeta">${opt.done}</p>` : ''}
      <div class="actions">${again.length ? `<button type="button" class="btn small grad" data-up="again">${ic('refresh', 16)} ลองอีกครั้ง</button>` : ''}<button type="button" class="btn small line" data-up="more">${opt.more || 'เพิ่มภาพอีก'}</button></div>`;
    say.textContent = `${head}${fail.length ? ' ' + fail.map(x => `${x.name}: ${x.why}`).join(' ') : ''}`;
    if (focus) $('[data-up]', card).focus({ preventScroll: true });
  }
  input.onchange = e => { const l = [...e.target.files]; e.target.value = ''; return run(l); };
  card.onclick = e => {
    const b = e.target.closest('[data-up]'); if (!b) return;
    if (b.dataset.up === 'stop') { b.setAttribute('aria-disabled', 'true'); stop?.abort(); }
    else if (b.dataset.up === 'again') run(again);
    else { swap(false); input.focus({ preventScroll: true }); }
  };
  // ลากไฟล์มาวาง (คอมพิวเตอร์) · วางนอกกล่องเบราว์เซอร์จะเปิดไฟล์ทับหน้านี้ จึงกันไว้ที่ document ด้านล่าง
  let depth = 0; const files = e => [...(e.dataTransfer?.types || [])].includes('Files');
  box.addEventListener('dragenter', e => { if (files(e)) { e.preventDefault(); depth++; box.classList.add('over'); } });
  box.addEventListener('dragleave', () => { if (depth && !--depth) box.classList.remove('over'); });
  box.addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); depth = 0; box.classList.remove('over'); if (!input.disabled) run([...e.dataTransfer.files].slice(0, input.multiple ? 99 : 1)); });
  return { reset() { stop?.abort(); if (!stop) swap(false); }, get busy() { return !!stop; } };
}
['dragover', 'drop'].forEach(t => document.addEventListener(t, e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); if (t === 'dragover') e.dataTransfer.dropEffect = e.target.closest?.('.upbox') ? 'copy' : 'none'; } }));
