/* ตัวแสดงโมเดลรถไฟ 3 มิติ (.glb) เขียนเองทั้งหมด ไม่ใช้ไลบรารีภายนอก ไม่ใช้ WASM หรือ eval จึงผ่าน CSP ของเว็บได้
   ใช้งาน:
     const v = new TrainViewer(canvas, { page: true });      // page: true = อยู่ในหน้าเว็บที่เลื่อนได้
     v.load(await (await fetch('royal-blossom.glb')).arrayBuffer());
     v.select('car5')  เลือกตู้ (null = ทั้งขบวน) · v.roof(true)  เปิดหลังคา · v.stand(0)  ยืนในตู้ที่จุด 0 · v.leave()  ออกจากตู้
     v.zoom(1.25) · v.turn(15, 0) · v.home() · v.destroy() · v.onchange = state => {}
   ถ้าเครื่องแสดง 3 มิติไม่ได้ constructor จะ throw ให้แสดงภาพนิ่งแทน */
(function () {
  'use strict';

  /* ---------- เมทริกซ์ 4x4 (เรียงตามคอลัมน์) ---------- */
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
    return o;
  }
  function perspective(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), d = 1 / (n - f);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (n + f) * d, -1, 0, 0, 2 * n * f * d, 0]);
  }
  function lookAt(e, t) {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;                                  // แกนขวา = up x z
    const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  }
  function trs(n) {
    const t = n.translation || [0, 0, 0], s = n.scale || [1, 1, 1], q = n.rotation || [0, 0, 0, 1], x = q[0], y = q[1], z = q[2], w = q[3];
    return new Float32Array([(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
      2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
      2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]);
  }

  /* ---------- โปรแกรมลงสี ---------- */
  const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;attribute vec4 aM;uniform mat4 uV;uniform mat4 uW;varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec4 vM;' +
    'void main(){vec4 p=uW*vec4(aP,1.);vP=p.xyz;vN=mat3(uW)*aN;vC=vec4(aC.rgb*aC.rgb,aC.a);vM=aM;gl_Position=uV*p;}';
  // uK = (ภายในตู้, แรงแดด, ความเข้มกระจก, ความสว่างภายใน) · uB = กรอบเงาขบวนบนพื้น (กลาง x, กลาง z, ครึ่งยาว, ครึ่งกว้าง)
  const LIT = 'precision highp float;varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec4 vM;uniform vec3 uE;uniform vec3 uL;uniform vec4 uK;uniform vec4 uB;' +
    // ฉากสมมติรอบรถสำหรับแสงสะท้อน เป็นกล่องห่างตัวรถ 9 ม.: พื้นมีแถบสว่าง-มืดขนานราง ผนังไกลมืด ขอบบนหยักแบบแนวอาคารและต้นไม้ แล้วเป็นฟ้าสว่าง
    'vec3 env(vec3 r,float k,float fw){vec2 c=vP.xz-uB.xy,a=max(abs(r.xz),vec2(.002)),w=(uB.zw+vec2(9.)-sign(r.xz)*c)/a;float t=min(w.x,w.y),g=(vP.y+.3)/max(-r.y,.0001);' +
    'if(g<t){vec2 q=abs(c+r.xz*g)-uB.zw;float d=max(q.x,q.y),e=.10+k*2.5+fw*(1.+g*.6);return vec3(.06)+vec3(2.5,2.45,2.35)*smoothstep(1.6-e,1.6+e,d)*(1.-smoothstep(1.6,3.4+k*4.,d))+vec3(2.1,2.06,1.98)*smoothstep(4.5-e,4.5+e,d)*(1.-smoothstep(4.5,8.8+k*4.,d))+vec3(.16)*smoothstep(6.,9.,d);}' +
    'float h=vP.y+r.y*t,x=w.x<w.y?uB.x+sign(r.x)*(uB.z+uB.w+18.-abs(c.y+r.z*t)):vP.x+r.x*t,j=1./(1.+2.*fw*fw*t*t+t*t*.0022),b=6.2+.9*sin(x*.31)*sqrt(j)+(.55*sin(x*.83+1.3)+.35*sin(x*2.1+.5))*j*j,e=.12+k*(4.+t*.6)+fw*t;' +
    'return mix(mix(vec3(.20,.20,.20),vec3(.07,.075,.08),smoothstep(-.3,1.6,h)),mix(vec3(2.6,2.62,2.65),vec3(1.0,1.1,1.25),smoothstep(6.,40.,h)),smoothstep(b-e,b+e,h));}' +
    // ในตู้: เพดานมีไฟ ผนังข้างมีแสงจากหน้าต่าง
    'vec3 room(vec3 r){float w=smoothstep(-.02,.08,r.y)*smoothstep(.55,.32,r.y)*smoothstep(.35,.75,abs(r.z));return vec3(.40,.37,.33)+vec3(1.1)*w+vec3(.7,.64,.54)*smoothstep(.75,.97,r.y);}' +
    // ปรับแสงช่วงสว่าง: ส่วนที่เกิน 0.75 ค่อย ๆ โค้งเข้าหา 1 และจางเป็นขาวเล็กน้อย ช่วงมืดลดฝ้าขาว สีตัวรถจึงไม่ซีด
    'vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b));c-=.04*(1.-exp(-25.*x));float p=max(c.r,max(c.g,c.b)),q=p<.75?p:1.-.0625/(p-.5);return mix(c*q/max(p,.001),vec3(q),min(.4,(p-q)*.12));}' +
    'void main(){vec3 N=normalize(vN),V=normalize(uE-vP);if(dot(N,V)<0.)N=-N;float ro=vM.r,me=vM.g,ao=vM.a;vec3 A=vC.rgb;' +
    // ลายผิวคำนวณสด (ไม่มีไฟล์ภาพ): 1 ลายไม้ 2 ไม้เซาะร่องตั้ง 3 กำมะหยี่
    'float sf=me<.07?floor(me*51.+.5):0.,far=length(uE-vP);if(sf>0.)me=0.;' +
    'if(sf==1.||sf==2.){vec2 g=abs(N.x)>.6?vec2(vP.z,vP.y):vec2(vP.y+vP.z,vP.x);if(sf==2.)g=vec2(vP.x+(N.x*N.z>0.?-1.:1.)*vP.z,0.);' +
    'float n=sf==1.?sin(g.x*47.+2.6*sin(g.y*.9+g.x*3.)+1.2*sin(g.y*2.3))*.45+sin(g.x*121.+3.2*sin(g.y*.55+g.x*6.)+g.y)*.35*smoothstep(14.,5.,far)+sin(g.x*317.+g.y*1.7+2.*sin(g.y*.8))*.30*smoothstep(6.,2.,far):sin(g.x*230.)*.9*smoothstep(9.,3.,far);A*=1.+n*(sf==1.?.085:.16);}' +
    // ผิวสีรถเงา: แผ่นเหล็กจริงไม่เรียบสนิท เงาสะท้อนจึงเป็นคลื่นเล็กน้อย
    'float pa=step(ro,.16)*step(.08,ro)*(1.-uK.x)*clamp(abs(V.y)*4.,.22,1.);vec2 u=vec2(vP.x+vP.z*.7,vP.y);N=normalize(N+pa*(.007+.005*sin(u.x*.83+2.*u.y))*vec3(sin(u.x*2.3+u.y*3.1)+.6*sin(u.x*5.1-u.y*2.3+1.7),sin(u.x*1.45+u.y*4.6+.6)+.6*sin(u.x*3.7+u.y*1.9),0.));' +
    'float nv=max(dot(N,V),.001);vec3 F0=mix(vec3(.04),A,me),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.)*mix(.55,.42,uK.x);' +
    'float nl=max(dot(N,uL),0.);vec3 amb=mix(mix(vec3(.40,.39,.38),vec3(.86,.89,.94),N.y*.5+.5),mix(vec3(.80,.77,.72),vec3(1.0,.97,.92),N.y*.5+.5)*(1.-.10*abs(N.x))*uK.w,uK.x);' +
    'vec3 d=A*(1.-me)*(amb*ao+vec3(1.12,1.08,1.02)*nl*uK.y*mix(ao,1.,.35));' +
    'vec3 R=reflect(-V,N);float fw=min(length(fwidth(R)),2.);vec3 e=mix(uK.z<.5?vec3(.35):env(R,ro*ro*.5,fw),mix(room(R),vec3(.6,.57,.52),min(ro*1.4,1.)),uK.x);vec3 s=e*F*mix(1.,.45,ro)*mix(ao,1.,.25);' +
    'vec3 Hh=normalize(V+uL);float a=min(max(ro*ro,.012)+fw*.4,1.),q=dot(N,Hh);q=q*q*(a*a-1.)+1.;s+=F*nl*uK.y*min(a*a/(3.14159*q*q),9.)*.35*ao;' +
    'if(sf==3.){float w=sin(vP.x*41.+3.*sin(vP.y*23.+vP.z*17.))*sin(vP.y*37.+2.*sin(vP.z*29.));d*=1.+.10*w*smoothstep(9.,2.,far);d+=A*pow(1.-nv,2.2)*.75*ao;s*=.25;}' +
    'd+=A*vM.b*2.;' +
    'if(vC.a>.995){gl_FragColor=vec4(pow(tone(d+s),vec3(1./2.2)),1.);}else{float al=vC.a*mix(uK.z,1.,step(.05,ro));gl_FragColor=vec4(pow(tone(d),vec3(1./2.2))*al+pow(s,vec3(1./2.2))*mix(uK.z,1.,.25)*.9,al);}}';
  const VG = 'attribute vec2 aP;uniform mat4 uV;uniform vec4 uB;uniform float uY;varying vec2 vP;void main(){vP=aP*(uB.zw+vec2(6.));gl_Position=uV*vec4(uB.x+vP.x,uY,uB.y+vP.y,1.);}';
  const FG = 'precision highp float;varying vec2 vP;uniform vec4 uB;void main(){vec2 q=abs(vP)-uB.zw;float d=length(max(q,0.))+min(max(q.x,q.y),0.);' +
    'float a=(.62*(1.-smoothstep(-1.1,.35,d))+.20*(1.-smoothstep(0.,2.6,d)))*.8;gl_FragColor=vec4(vec3(.10,.105,.11)*a,a);}';

  function program(gl, vs, fs, names) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    names.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    const u = {}, k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < k; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }

  /* ---------- อ่านไฟล์ .glb ---------- */
  const SIZE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  function readGlb(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('ไม่ใช่ไฟล์ .glb');
    let o = 12, json = null, bin = 0;
    while (o < dv.byteLength) {
      const n = dv.getUint32(o, true), t = dv.getUint32(o + 4, true);
      if (t === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, n)));
      else if (t === 0x004E4942) bin = o + 8;
      o += 8 + n;
    }
    json.at = function (i) {                                   // คืนตัวอ่านค่า (แถว, ช่อง)
      const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = SIZE[a.componentType], w = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
      const st = (v.byteStride || w * T.BYTES_PER_ELEMENT) / T.BYTES_PER_ELEMENT, base = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
      const d = new T(buf, base, st * (a.count - 1) + w);
      return { n: a.count, get: (r, c) => d[r * st + c], norm: a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1, d };
    };
    return json;
  }

  class TrainViewer {
    constructor(canvas, opt) {
      this.c = canvas;
      this.o = Object.assign({ background: '#F4F5F3', page: false, still: false }, opt || {});
      this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' });
      if (!this.gl) throw new Error('เครื่องนี้แสดงภาพ 3 มิติไม่ได้');
      this.v = { yaw: -135, pitch: 10, dist: 30, target: [0, 1.8, 0], fov: 26, eye: null };
      this.goal = JSON.parse(JSON.stringify(this.v));
      this.hidden = {}; this.rest = [0, 0, 0, 0]; this.car = null; this.spot = -1; this.inside = false; this.drive = null; this.open = false; this.cap = 2; this.off = [];
      const mq = matchMedia('(prefers-reduced-motion: reduce)');
      const calm = () => { this.still = this.o.still || mq.matches; };
      calm(); this.on(mq, 'change', calm);
      this.init();
      this.on(canvas, 'webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      this.on(canvas, 'webglcontextrestored', () => { this.lost = false; this.init(); if (this.buf) this.upload(this.buf); this.draw(); });
      this.size = new ResizeObserver(() => {                      // หมุนจอหรือย่อหน้าต่าง: จัดให้พอดีกรอบใหม่ แต่คงมุมที่ผู้ใช้หมุนไว้
        const g = this.goal, k = this.wide(62);
        if (!canvas.clientWidth || !this.items) return;
        if (g.eye) this.look({ fov: g.fov * k / (this.lens || k) }, true); else if (this.auto && this.turned) this.look(this.fit(g.yaw, g.pitch, g.fov), true); else if (this.auto) this.home(true); else this.draw();
        this.lens = k;
      });
      this.size.observe(canvas);
      let res = null;
      const sharp = () => {                                       // ย้ายหน้าต่างไปจอที่ละเอียดต่างกัน: วาดใหม่ให้คมทันที
        if (res) { res.removeEventListener('change', sharp); this.draw(); }
        res = matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
        if (res.addEventListener) res.addEventListener('change', sharp); else res = null;
      };
      sharp(); this.off.push(() => { if (res) res.removeEventListener('change', sharp); });
      this.input();
    }

    on(el, type, fn, opt) { if (!el.addEventListener) return; el.addEventListener(type, fn, opt); this.off.push(() => el.removeEventListener(type, fn, opt)); }

    destroy() {
      cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.size.disconnect(); this.items = null; this.buf = null;
      const x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    }

    init() {
      const gl = this.gl;
      gl.getExtension('OES_element_index_uint');
      const dx = gl.getExtension('OES_standard_derivatives');
      this.lit = program(gl, VS, dx ? '#extension GL_OES_standard_derivatives : enable\n' + LIT : LIT.replace('fwidth(R)', 'R*.02'), ['aP', 'aN', 'aC', 'aM']);
      this.gnd = program(gl, VG, FG, ['aP']);
      this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    }

    load(buf) {
      this.upload(buf);
      this.select(null);
      return this;
    }

    upload(buf) {
      const gl = this.gl, J = readGlb(buf);
      this.buf = buf; this.items = []; this.names = [];
      const meshes = J.meshes.map(m => this.batch(J, m)), inst = [];
      let tris = 0;
      const walk = (i, w, path) => {
        const n = J.nodes[i], m = mul(w, trs(n)), p = path.concat(n.name || ''), it = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
        this.names.push(n.name);
        if (n.mesh !== undefined) {
          for (const b of meshes[n.mesh]) { this.items.push({ b, m, path: p, name: n.name, box: it, indoor: !!(n.extras && n.extras.indoor), slide: (n.extras && n.extras.slide) || 0 }); tris += b.n / 3; }
          for (const q of J.meshes[n.mesh].primitives) {
            const a = J.accessors[q.attributes.POSITION];
            for (let k = 0; k < 8; k++) for (let r = 0; r < 3; r++) {
              const v = [k & 1 ? a.max[0] : a.min[0], k & 2 ? a.max[1] : a.min[1], k & 4 ? a.max[2] : a.min[2]], x = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r];
              it.lo[r] = Math.min(it.lo[r], x); it.hi[r] = Math.max(it.hi[r], x);
            }
          }
        }
        (n.children || []).forEach(c => walk(c, m, p));
      };
      const I = trs({});
      J.scenes[J.scene || 0].nodes.forEach(n => walk(n, I, []));
      this.tris = tris; this.bound();
      const W = J.asset.extras && J.asset.extras.walk;          // แผนที่ทางเดิน: 1 บิตต่อช่อง เรียงตามขวางก่อน
      this.walk = W ? Object.assign({}, W, { free: Object.fromEntries(Object.entries(W.free).map(([k, s]) => [k, Uint8Array.from(atob(s), c => c.charCodeAt(0))])) }) : null;
      this.cars = J.nodes.filter(n => n.extras && n.extras.kind).map(n => ({ id: n.name, title: n.extras.title, kind: n.extras.kind, x: (n.translation || [0])[0], back: !!n.rotation, views: n.extras.views || [] }));
      if (this.car) this.car = this.cars.find(c => c.id === this.car.id) || null;
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }

    batch(J, mesh) {                                            // รวมทุกวัสดุของชิ้นเดียวกันเป็น 1–2 ก้อน เพื่อให้การ์ดจอวาดน้อยครั้ง
      const gl = this.gl, out = [], byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
      for (const blend of [false, true]) {
        const ps = mesh.primitives.filter(p => (J.materials[p.material].alphaMode === 'BLEND') === blend);
        if (!ps.length) continue;
        let nv = 0, ni = 0;
        for (const p of ps) { nv += J.accessors[p.attributes.POSITION].count; ni += J.accessors[p.indices].count; }
        const raw = new ArrayBuffer(nv * 20), s16 = new Int16Array(raw), s8 = new Int8Array(raw), u8 = new Uint8Array(raw), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
        let v = 0, q = 0;
        for (const p of ps) {
          const P = J.at(p.attributes.POSITION), N = J.at(p.attributes.NORMAL), C = p.attributes.COLOR_0 !== undefined ? J.at(p.attributes.COLOR_0) : null, X = J.at(p.indices);
          const M = J.materials[p.material], b = M.pbrMetallicRoughness || {}, bc = b.baseColorFactor || [1, 1, 1, 1], em = Math.max.apply(0, M.emissiveFactor || [0]), top = Math.max(bc[0], bc[1], bc[2], .001), sf = (M.extras && M.extras.surface) || 0;
          for (let i = 0; i < P.n; i++) {
            const k = (v + i) * 20, a = C ? [C.get(i, 0) / C.norm, C.get(i, 1) / C.norm, C.get(i, 2) / C.norm] : [1, 1, 1], ao = Math.max(a[0], a[1], a[2]);
            for (let r = 0; r < 3; r++) {
              s16[k / 2 + r] = P.get(i, r); s8[k + 8 + r] = N.get(i, r);
              u8[k + 12 + r] = byte(Math.sqrt(bc[r] * (ao ? a[r] / ao : 1)));
            }
            u8[k + 15] = byte(bc[3]);
            u8[k + 16] = byte(b.roughnessFactor === undefined ? 1 : b.roughnessFactor); u8[k + 17] = sf ? sf * 5 : byte(b.metallicFactor === undefined ? 1 : b.metallicFactor); u8[k + 18] = byte(em / top / 2); u8[k + 19] = byte(ao);
          }
          for (let i = 0; i < X.n; i++) ix[q + i] = X.get(i, 0) + v;
          v += P.n; q += X.n;
        }
        const vb = gl.createBuffer(), ib = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, raw, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
        out.push({ vb, ib, n: ni, t: nv > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, blend });
      }
      return out;
    }

    /* ---------- เลือกตู้ เปิดหลังคา ยืนในตู้ ---------- */
    select(id) {
      this.car = this.cars.find(c => c.id === id) || null; this.spot = -1; this.drive = null;
      if (this.inside && this.car) { this.stand(0); return; }   // กำลังเดินอยู่ = ย้ายไปเดินในตู้นั้น
      this.inside = false; this.apply(); this.home(true);
    }
    roof(on) { this.open = !!on; this.spot = -1; this.inside = false; this.drive = null; this.apply(); this.home(); }
    view(mode) {                                                // out ดูรอบคัน · roof เปิดหลังคา · walk เดินในรถ
      if (mode === 'walk') { if (!this.inside) { this.car = this.car || this.cars[0]; this.stand(0); } return; }
      if (this.inside) { this.open = mode === 'roof'; this.leave(); } else this.roof(mode === 'roof');
    }
    stand(i) {
      const c = this.car, w = c && c.views[i];
      if (!w) return;
      const s = c.back ? -1 : 1;
      this.spot = i; this.inside = true; this.auto = false; this.lens = this.wide(62); this.apply();
      this.look({ eye: [c.x + s * w.eye[0], w.eye[1], s * w.eye[2]], yaw: w.yaw + (c.back ? 180 : 0), pitch: w.pitch, fov: this.lens, dist: 1 }, true);
      this.tell();
    }
    leave() { if (!this.inside) return; this.spot = -1; this.inside = false; this.drive = null; this.apply(); this.home(true); }
    wide(f) { const a = this.c.clientWidth / Math.max(1, this.c.clientHeight); return a >= 1.2 ? f : Math.min(84, f * (1 + (1.2 - a) * .5)); }     // จอแนวตั้งเปิดมุมให้กว้างขึ้น
    apply() {
      for (const c of this.cars) {
        this.hidden[c.id] = !!this.car && this.car !== c;
        this.hidden[c.id + '_roof'] = this.open && !this.inside;
      }
      this.bound(); this.near = null;
    }
    tell() {
      if (this.onchange) this.onchange({ car: this.car ? this.car.id : null, roof: this.open, spot: this.spot, inside: this.inside });
    }

    /* ---------- เดินในรถ ---------- */
    free(x, z) {                                                // จุดนี้ของขบวนเดินได้หรือไม่
      const W = this.walk, c = this.cars.find(k => Math.abs(x - k.x) <= W.nx * W.size / 2);
      if (!c) return false;
      const s = c.back ? -1 : 1, i = Math.floor((x - c.x) * s / W.size + W.nx / 2), j = Math.floor(z * s / W.size + W.nz / 2);
      if (i < 0 || j < 0 || i >= W.nx || j >= W.nz) return false;
      const n = i * W.nz + j;
      return !!(W.free[c.kind][n >> 3] >> (n & 7) & 1);
    }
    push(f, t, side, fast) {                                    // กดค้าง: f เดินหน้า t หันขวา side ก้าวขวา (-1 ถึง 1) · push(0, 0) = หยุด · นอกรถ = หมุนรอบคัน
      this.drive = f || t || side ? { f, t, side: side || 0, fast } : null;
      if (this.drive && this.items) this.tick();
    }
    pace(f, t) {                                                // กดครั้งเดียวจากแป้นพิมพ์หรือโปรแกรมอ่านหน้าจอ: 1 ก้าว หรือหัน 1 จังหวะ
      const g = this.goal;
      if (!this.inside) { this.turn(-25 * t, 12 * f); return; }
      if (t) { g.yaw -= 30 * t; }
      for (let i = 0; i < 16 && f; i++) this.go(f, 0, .04);
      this.look({});
    }
    move(dt) {
      const d = this.drive, g = this.goal;
      if (!this.inside) { this.turn(-75 * d.t * dt, 40 * d.f * dt); return; }
      g.yaw -= 100 * d.t * dt;
      let far = Math.min(1, Math.hypot(d.f, d.side)) * (d.fast ? 2.8 : 1.6) * dt;
      for (; far > 0; far -= .04) this.go(d.f, d.side, Math.min(far, .04));
    }
    go(f, side, len) {                                          // ก้าวสั้น ๆ มีของขวางก็เลี่ยงไปตามทางเดินที่ใกล้ทิศที่หันที่สุด
      const g = this.goal, W = this.walk;
      if (!W || !g.eye) return;
      let [x, y, z] = g.eye;
      if (!this.free(x, z)) {                                   // จุดยืนชมบางจุดอยู่ชิดของ ออกมาที่ทางเดินที่ใกล้ที่สุดก่อน
        let best = 9, to = null;
        for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const a = x + i * W.size, b = z + j * W.size, q = Math.hypot(a - x, b - z); if (q < best && this.free(a, b)) { best = q; to = [a, b]; } }
        if (to) [x, z] = to;
      }
      const a0 = g.yaw * Math.PI / 180 - Math.atan2(side, f), dx = -Math.sin(a0), dz = -Math.cos(a0);      // ทิศเดิน: yaw 0 = -z
      const wide = Math.abs(dx) > .85, clear = n => this.line(x, z, x + dx * n, z + dz * n);      // เดินตามยาวขบวน: มองไกลขึ้น จึงอ้อมบาร์หรือผนังกลางตู้ได้ก่อนชน
      const to = clear(wide ? 1.2 : .35) ? null : this.around(x, z, dx, dz, wide ? 44 : 14);
      if (to) { const a = to[0] - x, b = to[1] - z, r = Math.hypot(a, b), k = Math.min(1, len * Math.max(.5, (a * dx + b * dz) / r) / r); x += a * k; z += b * k; }
      else if (clear(.35)) { x += dx * len; z += dz * len; }
      g.eye = [x, y + (2.74 - y) * .08, z];
      const c = this.cars.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), moved = this.spot >= 0;
      this.spot = -1;
      if (c !== this.car) { this.car = c; this.apply(); this.tell(); } else if (moved) this.tell();
    }
    line(x, z, p, q) {                                          // เส้นตรงระหว่างสองจุดเดินได้ตลอดหรือไม่
      const s = this.walk.size, cut = [0, 1];                   // แบ่งเส้นตรงเส้นตารางทุกเส้น จึงตรวจครบทุกช่องที่ผ่าน
      for (const [a, b] of [[x, p], [z, q]]) for (let k = Math.ceil(Math.min(a, b) / s); k * s < Math.max(a, b); k++) cut.push((k * s - a) / (b - a));
      cut.sort((a, b) => a - b);
      return cut.every((t, i) => { const m = i ? (t + cut[i - 1]) / 2 : 1; return i && t - cut[i - 1] < 1e-9 || this.free(x + (p - x) * m, z + (q - z) * m); });
    }
    around(x, z, dx, dz, R) {                                   // หาทางในรัศมี R ช่อง (0.7 หรือ 2.2 ม.) ที่พาไปทางทิศที่หันมากที่สุด คืนจุดที่เดินตรงไปได้เลย
      const s = this.walk.size, X = Math.floor(x / s), Z = Math.floor(z / s), M = 2 * R + 1, at = (i, j) => [(X + i + .5) * s, (Z + j + .5) * s];
      const from = new Int16Array(M * M).fill(-1), far = new Float32Array(M * M), id = (i, j) => (i + R) * M + j + R, ok = (i, j) => this.free(...at(i, j)), list = [[0, 0]];
      let best = .03, to = null;
      from[id(0, 0)] = id(0, 0);
      for (let n = 0; n < list.length; n++) {
        const [i, j] = list[n], me = id(i, j), [p, q] = at(i, j), gain = (p - x) * dx + (q - z) * dz - far[me] * .15;
        if (gain > best) { best = gain; to = me; }
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const u = i + a, w = j + b;
          if (Math.hypot(u, w) > R || from[id(u, w)] >= 0 || !ok(u, w) || a && b && !(ok(i + a, j) && ok(i, j + b))) continue;
          from[id(u, w)] = me; far[id(u, w)] = far[me] + s * Math.hypot(a, b); list.push([u, w]);
        }
      }
      if (to === null) return null;
      const home = id(0, 0);
      for (; ; to = from[to]) {                                 // ย้อนจากปลายทางจนพบจุดที่มองเห็นตรง ๆ
        const [p, q] = at(Math.floor(to / M) - R, to % M - R);
        if (from[to] === home || this.line(x, z, p, q)) return [p, q];
      }
    }
    peek() {                                                    // ใกล้ประตูเชื่อม ให้เห็นตู้ถัดไป
      const e = this.v.eye, half = this.walk ? this.walk.nx * this.walk.size / 2 : 0, c = this.car, side = e[0] > c.x ? 1 : -1;
      const n = half && half - Math.abs(e[0] - c.x) < 2.6 ? this.cars.find(k => Math.abs(k.x - c.x - side * half * 2) < 1) : null;
      if (n === this.near) return;
      for (const k of this.cars) this.hidden[k.id] = k !== c && k !== n;
      this.near = n;
    }

    /* ---------- มุมกล้อง ---------- */
    home(now) {                                                 // มุมเริ่มต้นของสิ่งที่กำลังแสดง จัดให้พอดีกรอบทุกขนาดจอ
      if (!this.items) return;
      const tall = this.c.clientWidth < this.c.clientHeight * 1.15, one = !!this.car;
      let yaw = one ? -138 : tall ? -112 : -125;
      const pitch = this.open ? (one ? 50 : 21) : one ? 11 : 9, fov = 26;
      if (one && this.open) yaw = [-140, -152, -164].reduce((a, b) => this.fit(b, pitch, fov).dist < this.fit(a, pitch, fov).dist ? b : a);     // เปิดหลังคา: มุมที่เห็นรถใหญ่ที่สุดในกรอบนี้
      if (one && this.car.back) yaw += 180;
      yaw += 360 * Math.round((this.goal.yaw - yaw) / 360);     // กลับทางใกล้ ไม่หมุนย้อนทุกรอบที่ผ่านมา
      this.max = 0;
      for (const y of [0, 45, 90, 135, 180]) this.max = Math.max(this.max, this.fit(y, pitch, fov).dist * 1.15);
      this.auto = true; this.turned = false;
      const w = this.v, z = this.fit(w.yaw, w.pitch, w.fov);     // ซูมหรือเลื่อนค้างไว้: จำส่วนต่างจากมุมพอดีกรอบ แล้วให้ tick ค่อย ๆ ลดจนหมด ภาพจึงไม่กระโดด
      this.rest = [w.dist - z.dist].concat(w.target.map((a, i) => a - z.target[i]));
      this.look(Object.assign({ yaw, pitch, fov, eye: null }, this.fit(yaw, pitch, fov)), now);
      this.tell();
    }
    fit(yaw, pitch, fov) {                                      // ระยะใกล้ที่สุดที่ยังเห็นครบทั้งกล่อง: ดันระนาบสี่ด้านของมุมมองให้แตะมุมกล่อง
      const { lo, hi } = this.box, r = Math.PI / 180, cp = Math.cos(pitch * r), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const f = [-cp * Math.sin(yaw * r), -Math.sin(pitch * r), -cp * Math.cos(yaw * r)], R = [Math.cos(yaw * r), 0, -Math.sin(yaw * r)];
      const U = [R[1] * f[2] - R[2] * f[1], R[2] * f[0] - R[0] * f[2], R[0] * f[1] - R[1] * f[0]];
      const ty = Math.tan(fov * r / 2), tx = ty * Math.max(1, this.c.clientWidth) / Math.max(1, this.c.clientHeight) * .93, tv = ty * .86, m = [-1e9, -1e9, -1e9, -1e9], pts = [];
      for (let k = 0; k < 8; k++) {
        const p = [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]], x = dot(p, R), y = dot(p, U), z = dot(p, f);
        pts.push([x, y, z]);
        [x - tx * z, -x - tx * z, y - tv * z, -y - tv * z].forEach((v, i) => { m[i] = Math.max(m[i], v); });
      }
      let cr = (m[0] - m[1]) / 2, cu = (m[2] - m[3]) / 2;
      const cf = Math.min(-(m[0] + m[1]) / (2 * tx), -(m[2] + m[3]) / (2 * tv));
      for (let n = 0; n < 8; n++) {                              // แกนที่ยังเหลือที่ว่าง เลื่อนให้อยู่กลางกรอบจริง
        const b = [1e9, -1e9, 1e9, -1e9];
        for (const [x, y, z] of pts) { const w = z - cf, p = (x - cr) / w, q = (y - cu) / w; b[0] = Math.min(b[0], p); b[1] = Math.max(b[1], p); b[2] = Math.min(b[2], q); b[3] = Math.max(b[3], q); }
        const near = Math.min(...pts.map(p => p[2])) - cf;
        cr += (b[0] + b[1]) / 2 * near; cu += (b[2] + b[3]) / 2 * near;
      }
      const eye = lo.map((v, i) => R[i] * cr + U[i] * cu + f[i] * cf), mid = lo.map((v, i) => (v + hi[i]) / 2 - eye[i]);
      const d = Math.abs(f[2]) > .3 ? -eye[2] / f[2] : Math.abs(f[0]) > .5 ? ((f[0] > 0 ? lo[0] : hi[0]) - eye[0]) / f[0] : dot(mid, f);     // จุดหมุนอยู่บนแนวกลางขบวน ถ้ามองจากหัวท้ายอยู่ที่ปลายด้านใกล้
      return { target: eye.map((v, i) => v + f[i] * d), dist: d };
    }
    look(v, now) {
      Object.assign(this.goal, v);
      const g = this.goal, m = (x, a, b) => Math.max(a, Math.min(b, x));
      if (g.eye) { g.pitch = m(g.pitch, -60, 70); g.fov = m(g.fov, 26, 88); } else { g.pitch = m(g.pitch, 1, 86); this.max = Math.max(this.max || 0, this.fit(g.yaw, g.pitch, g.fov).dist * 1.15); g.dist = m(g.dist, this.clear(g), this.max); }
      if (this.busy) return this;
      if (now || this.still || !!g.eye !== !!this.v.eye) { cancelAnimationFrame(this.raf); this.raf = 0; this.rest = [0, 0, 0, 0]; this.v = JSON.parse(JSON.stringify(g)); this.draw(); if (this.drive) this.tick(); } else this.tick();
      return this;
    }
    clear(g) {                                                  // ใกล้ได้แค่ 0.8 ม. จากผิวตัวรถ กล้องจึงไม่ทะลุเข้าไปข้างใน
      const r = Math.PI / 180, c = Math.cos(g.pitch * r), b = this.box;
      return Math.max(5, Math.min(...[c * Math.sin(g.yaw * r), Math.sin(g.pitch * r), c * Math.cos(g.yaw * r)].map((k, i) => Math.abs(k) < 1e-6 ? 1e9 : Math.max(0, ((k > 0 ? b.hi[i] + .8 : b.lo[i] - .8) - g.target[i]) / k))));
    }
    turn(dx, dy) {                                              // ยังไม่ได้ซูมหรือเลื่อนเอง = จัดให้เห็นครบไปตลอดที่หมุน
      const g = this.goal, w = { yaw: g.yaw + dx, pitch: g.eye ? g.pitch + dy : Math.max(1, Math.min(86, g.pitch + dy)) };
      this.turned = true;
      if (this.auto && !g.eye) Object.assign(w, this.fit(w.yaw, w.pitch, g.fov));
      this.look(w);
    }
    zoom(k) { this.auto = false; if (this.goal.eye) this.look({ fov: this.goal.fov / k }); else this.look({ dist: this.goal.dist / k }); }
    slide(px) {                                                 // เลื่อนไปตามแนวขบวน (จุดภาพบนจอ)
      const g = this.goal, r = Math.PI / 180;
      if (g.eye) return;
      const s = Math.cos(g.yaw * r), k = px * g.dist * Math.tan(g.fov * r / 2) * 2 / Math.max(1, this.c.clientHeight);
      this.auto = false;
      const x = Math.max(this.box.lo[0], Math.min(this.box.hi[0], g.target[0] - k * (Math.abs(s) > .35 ? 1 / s : Math.sign(s || 1) / .35)));
      this.look({ target: [x, g.target[1], g.target[2] * .9] });
    }

    /* ---------- เมาส์ นิ้ว แป้นพิมพ์ ---------- */
    input() {
      const c = this.c, P = new Map();
      if (!c.hasAttribute('tabindex')) c.tabIndex = 0;
      this.full(false); c.style.cursor = 'grab';
      let pinch = 0, mid = 0;
      this.on(c, 'pointerdown', e => {
        if (e.button > 0 && e.pointerType === 'mouse' && e.button !== 2) return;
        P.set(e.pointerId, [e.clientX, e.clientY, e.clientX]); try { c.setPointerCapture(e.pointerId); } catch (x) { } c.style.cursor = 'grabbing';
        if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mid = (a[0] + b[0]) / 2; }
      });
      this.on(c, 'pointermove', e => {
        const p = P.get(e.pointerId);
        if (!p) return;
        const dx = e.clientX - p[0];
        if (Math.abs(e.clientX - p[2]) > 10) p[2] = 1e6;           // นิ้วเริ่มไปทางข้างแล้ว จึงให้เงยหรือก้มตามได้
        const dy = e.pointerType === 'touch' && p[2] < 1e6 && !this.big ? 0 : e.clientY - p[1];
        p[0] = e.clientX; p[1] = e.clientY;
        if (P.size === 1) {
          if (e.shiftKey || e.buttons === 2) this.slide(dx);
          else if (this.goal.eye) { const k = this.goal.fov / Math.max(300, c.clientHeight) * 1.1; this.turn(dx * k, -dy * k); }
          else this.turn(-dx * .32, dy * .25);
        } else if (P.size === 2) {
          const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = (a[0] + b[0]) / 2;
          if (pinch) { this.zoom(d / pinch); this.slide(m - mid); }     // เพิ่งยกหรือเพิ่มนิ้ว: ครั้งแรกจำตำแหน่งใหม่อย่างเดียว
          pinch = d; mid = m;
        }
      });
      const up = e => { P.delete(e.pointerId); pinch = 0; if (!P.size) c.style.cursor = 'grab'; };
      this.on(c, 'pointerup', up); this.on(c, 'pointercancel', up);
      this.on(c, 'contextmenu', e => e.preventDefault());
      this.on(c, 'wheel', e => {                                // ในหน้าที่เลื่อนได้ ล้อเมาส์ซูมเฉพาะเมื่อคลิกที่ภาพก่อน หรือกด Ctrl ค้าง
        if (this.o.page && !this.big && document.activeElement !== c && !e.ctrlKey) return;
        e.preventDefault();
        if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.slide(-e.deltaX); return; }
        this.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? .01 : .0016)));
      }, { passive: false });
      this.on(c, 'keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const s = this.goal.eye ? -1 : 1, K = { ArrowLeft: () => e.shiftKey ? this.slide(60) : this.turn(8, 0), ArrowRight: () => e.shiftKey ? this.slide(-60) : this.turn(-8, 0),
          ArrowUp: () => this.turn(0, 6 * s), ArrowDown: () => this.turn(0, -6 * s), '+': () => this.zoom(1.2), '=': () => this.zoom(1.2), '-': () => this.zoom(1 / 1.2), _: () => this.zoom(1 / 1.2),
          0: () => this.reset(), Home: () => this.reset() }[{ Equal: '+', NumpadAdd: '+', Minus: '-', NumpadSubtract: '-', Digit0: '0', Numpad0: '0' }[e.code] || e.key];     // ใช้ตำแหน่งปุ่ม จึงกดได้แม้ตั้งแป้นเป็นภาษาไทย
        if (K && !e.defaultPrevented) { e.preventDefault(); K(); }
      });
    }

    full(on) { this.big = !!on; this.c.style.touchAction = on ? 'none' : 'pan-y'; }     // ในหน้าปกติ นิ้วปัดขึ้นลงบนภาพเป็นการเลื่อนหน้า ไม่กักผู้ใช้ไว้กับภาพ
    reset() { if (this.inside) this.stand(Math.max(0, this.spot)); else this.home(); }

    tick() {
      if (this.raf) return;
      let last = 0, slow = 0, n = 0;
      const step = t => {
        this.raf = 0;
        const gap = last ? t - last : 16, dt = Math.min(120, gap), k = this.still ? 1 : 1 - Math.exp(-dt / 85), v = this.v, g = this.goal;
        if (this.drive) { this.busy = true; this.move(dt / 1000); this.busy = false; }
        if (last && ++n > 6) { slow += gap; if (n === 18) { if (slow / 12 > 36 && this.cap > 1) this.cap = Math.max(1, this.cap * .75); slow = 0; n = 6; } }     // เครื่องช้าลดความละเอียดให้เอง
        last = t;
        let far = 0;
        const go = (a, b, s) => { const d = b - a; far = Math.max(far, Math.abs(d) / s); return a + d * k; };
        v.yaw = go(v.yaw, g.yaw, 1); v.pitch = go(v.pitch, g.pitch, 1); v.fov = go(v.fov, g.fov, 1);
        if (this.auto && !g.eye) {                                // หมุนอยู่ก็ยังเห็นครบทุกจังหวะ
          const z = this.fit(v.yaw, v.pitch, v.fov), e = this.rest = this.rest.map((a, i) => go(a, 0, i ? .02 : z.dist * .02));
          v.target = z.target.map((a, i) => a + e[i + 1]); v.dist = z.dist + e[0];
          if (Math.abs(e[0]) > .001) v.dist = Math.max(v.dist, this.clear(v));
        } else { v.dist = go(v.dist, g.dist, v.dist * .02); v.target = v.target.map((a, i) => go(a, g.target[i], .02)); if (!g.eye) v.dist = Math.max(v.dist, this.clear(v)); }
        if (v.eye && g.eye) v.eye = v.eye.map((a, i) => go(a, g.eye[i], .02));
        if (far < .02 && !this.drive) this.v = JSON.parse(JSON.stringify(g)); else this.raf = requestAnimationFrame(step);
        this.draw();
      };
      this.raf = requestAnimationFrame(step);
    }

    seen(it) { return !it.path.some(n => this.hidden[n]); }
    bound() {                                                   // กรอบรวมของชิ้นที่มองเห็น ไม่นับราง
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const it of this.items) if (this.seen(it) && !/_track$/.test(it.name)) for (let r = 0; r < 3; r++) { lo[r] = Math.min(lo[r], it.box.lo[r]); hi[r] = Math.max(hi[r], it.box.hi[r]); }
      this.box = { lo, hi };
    }
    show(name, on) { this.hidden[name] = !on; if (this.items) this.bound(); this.draw(); }

    draw() {
      const gl = this.gl, c = this.c;
      if (this.lost || !this.items) return;
      if (this.inside && this.v.eye) this.peek();
      const dpr = Math.min(window.devicePixelRatio || 1, this.cap), w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const v = this.v, r = Math.PI / 180, cp = Math.cos(v.pitch * r), aim = v.eye && !v.fixed ? [v.eye[0] - cp * Math.sin(v.yaw * r), v.eye[1] - Math.sin(v.pitch * r), v.eye[2] - cp * Math.cos(v.yaw * r)] : v.target, eye = v.eye || [v.target[0] + v.dist * cp * Math.sin(v.yaw * r), v.target[1] + v.dist * Math.sin(v.pitch * r), v.target[2] + v.dist * cp * Math.cos(v.yaw * r)];
      const asp = w / h, near = v.eye ? .06 : Math.max(.1, .5 * Math.hypot(...eye.map((x, i) => Math.max(0, this.box.lo[i] - x, x - this.box.hi[i])))), P = perspective(v.fov * r, asp, near, v.dist + 260), VP = mul(P, lookAt(eye, aim));
      const bg = [1, 3, 5].map(i => parseInt(this.o.background.slice(i, i + 2), 16) / 255);
      gl.viewport(0, 0, w, h); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // เงานุ่มใต้ขบวน
      const b = this.box;
      gl.useProgram(this.gnd.p); gl.enable(gl.BLEND); gl.depthMask(false);
      gl.uniformMatrix4fv(this.gnd.u.uV, false, VP); gl.uniform1f(this.gnd.u.uY, -.302);
      const B = [(b.lo[0] + b.hi[0]) / 2, 0, (b.hi[0] - b.lo[0]) / 2 - .3, 1.25];
      gl.uniform4f(this.gnd.u.uB, B[0], B[1], B[2], B[3]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true); gl.disable(gl.BLEND);
      // ตัวรถ: ของทึบก่อน แล้วจึงกระจก
      const s = this.lit; gl.useProgram(s.p);
      const ly = (v.yaw + 38) * r, L = [Math.sin(ly) * .62, .72, Math.cos(ly) * .62], ll = Math.hypot(L[0], L[1], L[2]);
      gl.uniformMatrix4fv(s.u.uV, false, VP); gl.uniform3f(s.u.uE, eye[0], eye[1], eye[2]); gl.uniform3f(s.u.uL, L[0] / ll, L[1] / ll, L[2] / ll); gl.uniform4f(s.u.uB, B[0], B[1], B[2], B[3]);
      const inside = !!v.eye && !v.outside, open = Object.keys(this.hidden).some(k => this.hidden[k] && /_roof$/.test(k));
      for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
      for (const blend of [false, true]) {
        if (blend) { gl.enable(gl.BLEND); gl.depthMask(false); }
        for (const it of blend && !inside ? this.items.slice().sort((a, b) => b.indoor - a.indoor) : this.items) {     // มองจากนอกรถ กระจกในตู้อยู่หลังกระจกหน้าต่าง
          if (it.b.blend !== blend || !this.seen(it)) continue;
          let m = it.m;
          if (it.slide) {                                       // บานเลื่อน: เปิดตามระยะที่เดินเข้าใกล้ · ดูทั้งขบวนจากนอกรถมองไม่เห็น ไม่ต้องวาด
            if (!this.inside && !this.open && !this.car) continue;
            const o = this.inside ? Math.max(0, Math.min(1, (1.9 - Math.abs(eye[0] - m[12])) / .8)) : 0;
            if (o) { m = m.slice(); m[14] += it.slide * o * o * (3 - 2 * o); }
          }
          gl.uniformMatrix4fv(s.u.uW, false, m);
          gl.uniform4f(s.u.uK, it.indoor ? 1 : 0, it.indoor ? (open ? .28 : 0) : 1, inside ? .16 : 1, inside ? 1 : open ? .92 : .62);
          gl.bindBuffer(gl.ARRAY_BUFFER, it.b.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.b.ib);
          gl.vertexAttribPointer(0, 3, gl.SHORT, false, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 8);
          gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 12); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 20, 16);
          gl.drawElements(gl.TRIANGLES, it.b.n, it.b.t, 0);
        }
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
      if (this.onframe) this.onframe();
    }
  }
  window.TrainViewer = TrainViewer;
})();
