/* ตัวแสดงโมเดลรถไฟ 3 มิติ (.glb) เขียนเองทั้งหมด ไม่ใช้ไลบรารีภายนอก ไม่ใช้ WASM หรือ eval จึงผ่าน CSP ของเว็บได้
   ใช้งาน:
     const v = new TrainViewer(canvas, { page: true });      // page: true = อยู่ในหน้าเว็บที่เลื่อนได้
     v.load(await (await fetch('royal-blossom.glb')).arrayBuffer());
     v.select('car5')  เลือกตู้ (null = ทั้งขบวน) · v.roof(true)  เปิดหลังคา · v.stand(0)  ยืนในตู้ที่จุด 0 · v.leave()  ออกจากตู้
     v.view('run')  รถวิ่งผ่านทุ่งนา · v.shot(0)  มุมกล้องตอนวิ่ง · v.travel(true)  ให้รถวิ่งหรือหยุด · v.couple('loco_a', true)  ต่อหัวรถจักร (a = ฝั่งตู้ 1, b = ฝั่งตู้ 5) · v.couple('power_a', true)  ต่อตู้ปั่นไฟ
     v.quick = true  เดินเร็ว · v.crouch(true)  ย่อตัว · v.sit()  นั่งเก้าอี้ใกล้ที่สุด · v.rise()  ลุก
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
  // เงาแดดของตัวรถ: ลากเส้นจากจุดไปหาดวงอาทิตย์ แล้วดูว่าผ่านกล่องตัวรถหรือไม่ (ไม่ต้องวาดขบวนซ้ำเพื่อทำเงา) คืน 1 = โดนแดด
  const SUN = 'float sun(vec3 p,vec3 l){vec3 m=1./(l+vec3(.00013)),n=m*(p-vec3(uB.x,2.36,uB.y)),k=abs(m)*vec3(uB.z+.1,1.29,1.36),a=-n-k,b=k-n;float t=max(max(a.x,a.y),max(a.z,0.));return 1.-smoothstep(0.,.22+t*.12,min(min(b.x,b.y),b.z)-t);}';
  // uK = (ภายในตู้, แรงแดด, ความเข้มกระจก, ความสว่างภายใน) · uB = กรอบเงาขบวนบนพื้น (กลาง x, กลาง z, ครึ่งยาว, ครึ่งกว้าง)
  const LIT = 'precision highp float;varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec4 vM;uniform vec3 uE;uniform vec3 uL;uniform vec4 uK;uniform vec4 uB;uniform float uG;uniform float uX;' + SUN +
    // ฉากสมมติรอบรถสำหรับแสงสะท้อน เป็นกล่องห่างตัวรถ 9 ม.: พื้นมีแถบสว่าง-มืดขนานราง ผนังไกลมืด ขอบบนหยักแบบแนวอาคารและต้นไม้ แล้วเป็นฟ้าสว่าง
    'vec3 env(vec3 r,float k,float fw){vec2 c=vP.xz-uB.xy,a=max(abs(r.xz),vec2(.002)),w=(uB.zw+vec2(9.)-sign(r.xz)*c)/a;float t=min(w.x,w.y),g=(vP.y+.3)/max(-r.y,.0001);' +
    'if(g<t){vec2 q=abs(c+r.xz*g)-uB.zw;float d=max(q.x,q.y),e=.10+k*2.5+fw*(1.+g*.6);return vec3(.06)+vec3(1.15,1.12,1.08)*smoothstep(1.6-e,1.6+e,d)*(1.-smoothstep(1.6,3.4+k*4.,d))+vec3(.95,.93,.89)*smoothstep(4.5-e,4.5+e,d)*(1.-smoothstep(4.5,8.8+k*4.,d))+vec3(.16)*smoothstep(6.,9.,d);}' +
    'float h=vP.y+r.y*t,x=w.x<w.y?uB.x+sign(r.x)*(uB.z+uB.w+18.-abs(c.y+r.z*t)):vP.x+r.x*t+uG,j=1./(1.+2.*fw*fw*t*t+t*t*.0022),b=3.5+.7*sin(x*.31)*sqrt(j)+(.45*sin(x*.83+1.3)+.3*sin(x*2.1+.5))*j*j,e=.12+k*(4.+t*.6)+fw*t;' +
    'float tr=smoothstep(-.2,1.3,sin(x*.47)+.7*sin(x*1.13+2.1)+.45*j*sin(x*2.7+.6))*smoothstep(3.4,.6,h+.6*sin(x*.9));return mix(mix(vec3(.20,.20,.20),mix(vec3(.055,.07,.05),vec3(.62,.66,.58),tr*(1.-.6*k)),smoothstep(-.3,1.6,h)),mix(vec3(2.05,2.25,2.5),vec3(.72,1.02,1.5),smoothstep(3.,30.,h)),smoothstep(b-e,b+e,h));}' +
    // ในตู้: เพดานมีไฟ ผนังข้างมีแสงจากหน้าต่าง
    'vec3 room(vec3 r){float w=smoothstep(-.02,.08,r.y)*smoothstep(.55,.32,r.y)*smoothstep(.35,.75,abs(r.z));return vec3(.40,.37,.33)+vec3(1.1)*w+vec3(.7,.64,.54)*smoothstep(.75,.97,r.y);}' +
    // ปรับแสงช่วงสว่าง: ส่วนที่เกิน 0.75 ค่อย ๆ โค้งเข้าหา 1 และจางเป็นขาวเล็กน้อย ช่วงมืดลดฝ้าขาว สีตัวรถจึงไม่ซีด
    'vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b));c-=.04*(1.-exp(-25.*x));float p=max(c.r,max(c.g,c.b)),q=p<.75?p:1.-.0625/(p-.5);return mix(c*q/max(p,.001),vec3(q),min(.4,(p-q)*.12));}' +
    'void main(){vec3 N=normalize(vN),V=normalize(uE-vP);if(dot(N,V)<0.)N=-N;float ro=vM.r,me=vM.g,ao=vM.a;vec3 A=vC.rgb;' +
    // ลายผิวคำนวณสด (ไม่มีไฟล์ภาพ): 1 ลายไม้ 2 ไม้เซาะร่องตั้ง 3 กำมะหยี่ 4 ครีบตะแกรงตั้งห่าง 4.5 ซม. 5 ครีบตื้นสีอ่อน (ไกลจนครีบเล็กกว่าจุดภาพ จะเฉลี่ยเป็นสีเรียบ ไม่กะพริบ)
    'float sf=me<.105?floor(me*51.+.5):0.,far=length(uE-vP);if(sf>0.)me=0.;' +
    'if(sf==1.||sf==2.){vec2 g=abs(N.x)>.6?vec2(vP.z,vP.y):vec2(vP.y+vP.z,vP.x);if(sf==2.)g=vec2(vP.x+(N.x*N.z>0.?-1.:1.)*vP.z,0.);' +
    'float n=sf==1.?sin(g.x*47.+2.6*sin(g.y*.9+g.x*3.)+1.2*sin(g.y*2.3))*.45+sin(g.x*121.+3.2*sin(g.y*.55+g.x*6.)+g.y)*.35*smoothstep(14.,5.,far)+sin(g.x*317.+g.y*1.7+2.*sin(g.y*.8))*.30*smoothstep(6.,2.,far):sin(g.x*230.)*.9*smoothstep(9.,3.,far);A*=1.+n*(sf==1.?.085:.16);}' +
    'if(sf>3.5){float q=vP.x*139.63,k=1.-smoothstep(.10,.30,far*uX*22.2/max(abs(dot(N,V)),.12)),f=.5+.5*sin(q);if(sf<4.5){A*=mix(.80,.24+.76*smoothstep(.05,.95,f),k);ao*=mix(.95,.62+.46*f,k);}else A*=mix(.93,.80+.24*smoothstep(.0,.8,f),k);N=normalize(N+vec3((sf<4.5?.30:.12)*k*k*cos(q),0.,0.));}' +
    // ผิวสีรถเงา: แผ่นเหล็กจริงไม่เรียบสนิท เงาสะท้อนจึงเป็นคลื่นเล็กน้อย
    'float pa=step(ro,.16)*step(.08,ro)*(1.-uK.x)*clamp(abs(V.y)*4.,.22,1.);vec2 u=vec2(vP.x+vP.z*.7,vP.y);N=normalize(N+pa*(.007+.005*sin(u.x*.83+2.*u.y))*vec3(sin(u.x*2.3+u.y*3.1)+.6*sin(u.x*5.1-u.y*2.3+1.7),sin(u.x*1.45+u.y*4.6+.6)+.6*sin(u.x*3.7+u.y*1.9),0.));' +
    'float nv=max(dot(N,V),.001);vec3 F0=mix(vec3(vC.a<.995&&uK.x<.5?.10:.04),A,me),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.)*mix(.55,.42,uK.x);' +
    'bool lo=vP.y<1.06&&uB.z>0.&&!(abs(N.x)>.9&&abs(vP.x-uB.x)>uB.z-.45);float nl=max(dot(N,uL),0.);if(uK.x<.5&&lo)nl*=sun(vP,uL);vec3 amb=mix(mix(vec3(.40,.39,.38),vec3(.86,.89,.94),N.y*.5+.5),mix(vec3(.80,.77,.72),vec3(1.0,.97,.92),N.y*.5+.5)*(1.-.10*abs(N.x))*uK.w,uK.x);' +
    'if(uK.x<.5)amb*=mix(.66,1.04,smoothstep(.7,3.3,vP.y+max(N.y,0.)*2.));vec3 d=A*(1.-me)*(amb*ao+vec3(1.16,1.09,.99)*nl*uK.y*mix(ao,1.,.35*smoothstep(.22,.5,ao)));' +
    'vec3 R=reflect(-V,N);float fw=min(length(fwidth(R)),2.);vec3 e=mix(uK.z<.5?vec3(.35):env(R,ro*ro*.5,fw)*(lo?.12+.88*sun(vP,R):1.),mix(room(R),vec3(.6,.57,.52),min(ro*1.4,1.)),uK.x);vec3 s=e*F*mix(1.,.45,ro)*mix(ao,1.,.25);' +
    'vec3 Hh=normalize(V+uL);float a=min(max(ro*ro,.012)+fw*.4,1.),q=dot(N,Hh);q=q*q*(a*a-1.)+1.;s+=F*nl*uK.y*min(a*a/(3.14159*q*q),9.)*.35*ao;' +
    'if(sf==3.){float w=sin(vP.x*41.+3.*sin(vP.y*23.+vP.z*17.))*sin(vP.y*37.+2.*sin(vP.z*29.));d*=1.+.10*w*smoothstep(9.,2.,far);d+=A*pow(1.-nv,2.2)*.75*ao;s*=.25;}' +
    'd+=A*vM.b*2.;' +
    'if(vC.a>.995){gl_FragColor=vec4(pow(tone(d+s),vec3(1./2.2)),1.);}else{float al=vC.a*mix(uK.z,1.,step(.05,ro));if(uK.x<.5&&uK.z>.9){float m=smoothstep(.22,.78,1.-nv);al=mix(al,.96,m);s=mix(s,e*.20,m);d*=1.-.6*m;}gl_FragColor=vec4(pow(tone(d),vec3(1./2.2))*al+pow(s,vec3(1./2.2))*mix(uK.z,1.,.25)*.9,al);}}';
  const VG = 'attribute vec2 aP;uniform mat4 uV;uniform vec4 uB;uniform float uY;varying vec2 vP;void main(){vP=aP*(uB.zw+vec2(6.));gl_Position=uV*vec4(uB.x+vP.x,uY,uB.y+vP.y,1.);}';
  const FG = 'precision highp float;varying vec2 vP;uniform vec4 uB;void main(){vec2 q=abs(vP)-uB.zw,m=1.-smoothstep(-1.1,.35,q),w=1.-smoothstep(-.6,2.6,q);' +
    'float a=(.62*m.x*m.y+.24*w.x*w.y)*.8;gl_FragColor=vec4(vec3(.10,.105,.11)*a,a);}';

  /* ฉากข้างทาง: ฟ้า เมฆ ภูเขา และแนวไม้ไกลคำนวณในโปรแกรมลงสี · พื้น ราง และต้นไม้ใกล้เลื่อนผ่านตามระยะที่รถวิ่ง จึงไม่มีไฟล์เพิ่ม */
  const HAZE = 'const vec3 H=vec3(.875,.915,.93);float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}',
    NOISE = HAZE + 'float ns(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,w),b=mod(i.x+1.,w);return mix(mix(h2(vec2(a,i.y)),h2(vec2(b,i.y)),f.x),mix(h2(vec2(a,i.y+1.)),h2(vec2(b,i.y+1.)),f.x),f.y);}';
  const VD = 'attribute vec2 aP;uniform vec3 uF;uniform vec3 uR;uniform vec3 uU;varying vec3 vD;void main(){vD=uF+uR*aP.x+uU*aP.y;gl_Position=vec4(aP,1.,1.);}';
  const FD = 'precision highp float;varying vec3 vD;uniform vec3 uO;' + NOISE +
    'void main(){vec3 d=normalize(vD);float l=max(length(d.xz),.001),e=d.y/l;vec2 q=d.xz/l+9.;vec3 c=mix(H,vec3(.47,.67,.87),smoothstep(-.02,.65,e));' +
    'if(d.y>0.){vec2 p=d.xz/(d.y+.12)*1.1+vec2(uO.z+90.,70.);float n=ns(p,1e4)*.5+ns(p*2.1,1e4)*.3+ns(p*4.3,1e4)*.2;c=mix(c,vec3(.985),smoothstep(.46,.76,n)*smoothstep(.02,.18,d.y)*.85);}' +
    'float a=.012+.075*pow(ns(q*3.1+vec2(uO.y,0.),1e4)*.6+ns(q*7.3+vec2(uO.y*2.35,0.),1e4)*.4,1.5),b=.006+.012*ns(q*42.+vec2(uO.x,0.),1e4)+.006*ns(q*130.+vec2(uO.x*3.1,0.),1e4);' +
    'c=mix(c,vec3(.69,.79,.84),1.-smoothstep(a-.0015,a+.0015,e));c=mix(c,vec3(.60,.71,.60),1.-smoothstep(b-.002,b+.002,e));gl_FragColor=vec4(mix(c,H,1.-smoothstep(-.004,.006,e)),1.);}';
  const VT = 'attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;uniform mat4 uV;uniform vec3 uT;varying vec3 vP;varying vec3 vN;varying vec4 vC;' +
    'void main(){vP=aP*uT.z;vP.y=vP.y>-.5?-.5+(vP.y+.5)*uT.y:vP.y;vP.x+=uT.x;vN=aN;vC=aC;gl_Position=uV*vec4(vP,1.);}';
  // uO = (ระยะที่วิ่ง, ระยะต่อ 1 ภาพ, ระยะหมอก) · สีที่ alpha 0 = พื้นดิน ลายคำนวณจากระยะจริง
  const FT = 'precision highp float;varying vec3 vP;varying vec3 vN;varying vec4 vC;uniform vec3 uE;uniform vec3 uO;uniform vec4 uB;uniform float uX;uniform vec3 S;' + SUN + NOISE +
    'float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 o=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+o.yxx),f.x),mix(h3(i+o.xyx),h3(i+o.yyx),f.x),f.y),mix(mix(h3(i+o.xxy),h3(i+o.yxy),f.x),mix(h3(i+o.xyy),h3(i+o.yyy),f.x),f.y),f.z);}' +
    // หินโรยทาง: แบ่งเป็นก้อนด้วยจุดสุ่ม แต่ละก้อนสีต่างกัน ด้านรับแดดสว่าง ร่องระหว่างก้อนมืด
    'float peb(vec2 p){vec2 i=floor(p),f=fract(p),o,q=vec2(0.);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y)),c=vec2(mod(i.x+g.x,48000.),i.y+g.y);float h=h2(c);o=g+vec2(h,fract(h*57.31))*.8+.1-f;float d=dot(o,o);if(d<a){b=a;a=d;id=h;q=o;}else if(d<b)b=d;}' +
    'float t=fract(id*91.7),k=id*39.;return (.62+.62*t*t+.12*fract(id*13.3))*(1.-.9*dot(q,S.xz)+.75*dot(q,vec2(sin(k),cos(k))))*mix(.40,1.,smoothstep(.0,.34,sqrt(b)-sqrt(a)))*(1.10-.30*a);}' +
    'float bar(float x,float p,float w){return floor(x/p)*w+min(mod(x,p),w);}' +
    'void main(){float far=length(uE-vP),X=vP.x+uO.x,z=vP.z,a=abs(z),nr=1./(1.+far*far*.0016),mv=max(uO.y,far*.0012);vec3 c;' +
    'if(vC.a>.5){vec3 n=normalize(vN);if(vC.a<.9){vec3 q=vec3(mod(X,240.),vP.y+3.,z+300.);float m=1.-smoothstep(60.,170.,far),l=n3(q*1.7),t=n3(q*6.7),y=mix(.5,n3(q*17.),1.-smoothstep(16.,50.,far)),g=clamp((vC.a-.56)/.24,0.,1.)+(t-.5)*.95+(y-.5)*.55-.30,al=smoothstep(-.10,.10,g);if(al<.12)discard;float k=l*.30+t*.42+y*.28;c=vC.rgb*mix(1.,.52+.96*k,m*.85+.15)*(.80+.40*clamp(g,0.,1.));c*=.60+.24*n.y+.50*max(dot(n,S),0.);c=mix(c,c*vec3(1.12,1.06,.74),.45*smoothstep(.45,.75,k)*max(dot(n,S),0.));gl_FragColor=vec4(mix(H,c,exp(-far*far/(uO.z*uO.z))),al);return;}c=vC.rgb*(.66+.16*n.y+.34*max(dot(n,vec3(.42,.78,.46)),0.));}' +
    'else{' +
    // ทุ่งนาเป็นแปลง มีคันนา
    'float s=z>0.?0.:50.,r=floor((a-9.)/27.),o=h2(vec2(r,s+3.))*40.,u=mod(X+o,2400.)/40.,k=h2(vec2(floor(u),r+s)),w=.35+far*.004;vec2 g=vec2(min(fract(u),1.-fract(u))*40.,min(fract((a-9.)/27.),1.-fract((a-9.)/27.))*27.);' +
    'c=mix(vec3(.50,.63,.31),vec3(.70,.71,.37),k*k);c=mix(c,vec3(.41,.56,.31),step(.72,fract(k*7.3)));c*=.93+.14*ns(vec2(X*.18,z*.18),432.);c*=1.+(ns(vec2(X*2.,z*5.),4800.)-.5)*.22*nr;' +
    'c=mix(vec3(.46,.55,.30),c,smoothstep(w*.4,w*1.5,min(g.x,g.y)));float gb=1./(1.+mv*mv*60.),gf=1.-smoothstep(.10,.45,far*uX*14./sqrt(max(abs(uE.y-vP.y)/far,.04)));c*=1.+((ns(vec2(X*29.,z*23.),69600.)-.5)*.42+(ns(vec2(X*11.+z*5.,z*47.),26400.)-.5)*.34)*gf*gb;' +
    // หญ้าริมทาง
    'vec3 v=mix(vec3(.45,.51,.27),vec3(.62,.59,.38),smoothstep(.35,.75,ns(vec2(X*.45,z*.6),1080.)))*(.84+.32*ns(vec2(X*.7,z*.7),1680.))*(1.+(ns(vec2(X*6.,z*9.),14400.)-.5)*.45*nr*gb+((ns(vec2(X*31.,z*19.),74400.)-.5)*.75+(ns(vec2(X*13.+z*7.,z*61.),31200.)-.5)*.55)*gf*gb);c=mix(v,c,smoothstep(8.,10.,a+ns(vec2(X*.3,s),720.)*2.));' +
    // หินโรยทางและหมอนคอนกรีต: เบลอตามความเร็ว ลายจึงไม่กะพริบ
    'float st=1./(1.+mv*mv*260.),fp=far*uX*20./sqrt(max(abs(uE.y-vP.y)/far,.04)),pk=st*(1.-smoothstep(.30,.85,fp));vec3 b=vec3(.565,.54,.505)*(1.+(ns(vec2(X*1.7,z*2.3),4080.)-.5)*.16)*(1.+(ns(vec2(X*15.,z*15.),36000.)-.5)*.75*st*nr*(1.-pk)+(ns(vec2(X*.25,z*24.),600.)-.5)*.16*nr);' +
    'if(pk>.01&&a<3.1){vec2 g=vec2(X,z)*20.;g+=(vec2(ns(g*.61,29280.),ns(g.yx*.67+7.,29280.))-.5)*.9;b*=mix(1.,.72*peb(g)+.42*(peb(g*1.7+11.3)-.25),pk);}b*=mix(vec3(1.),vec3(.80,.74,.68),(1.-smoothstep(.06,.30,abs(a-.533)))*.8);' +
    'b=mix(b,b*vec3(.93,.90,.86),1.-smoothstep(1.,1.5,a));float e=(bar(X+mv*.5,.665557,.25)-bar(X-mv*.5,.665557,.25))/mv;b=mix(b,vec3(.66,.645,.61)*(.93+.14*ns(vec2(X*9.,z*3.),21600.)*st),clamp(e,0.,1.)*(1.-smoothstep(1.,1.04+far*.002,a)));c=mix(b,c,smoothstep(2.55,2.95,a+ns(vec2(X*1.1,z),2640.)*.25));' +
    'vec2 q=abs(vP.xz-uB.xy)-uB.zw;float d=length(max(q,0.))+min(max(q.x,q.y),0.);c*=1.-.42*(1.-smoothstep(-1.1,.5,d))-.12*(1.-smoothstep(0.,2.6,d));}c*=mix(vec3(.50,.54,.62),vec3(1.),sun(vP,S));' +
    'gl_FragColor=vec4(mix(H,c,exp(-far*far/(uO.z*uO.z))),1.);}';

  /* ปั้นของข้างทาง 1 ช่วงยาว 240 ม. (วางซ้ำต่อกัน) คืนชุดจุดและสามเหลี่ยม หน่วยเซนติเมตร */
  function roadside() {
    const P = [], I = [], SPAN = 240;
    let seed = 11;
    const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
    const put = (p, n, c, a) => P.push([p, n, c, a === undefined ? 255 : a]) - 1;
    const quad = (a, b, c, d, n, col, al) => { const i = P.length; for (const p of [a, b, c, d]) put(p, n, col, al); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const box = (x0, x1, y0, y1, z0, z1, c, up) => {
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], c);
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], c); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], c); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], up || c);
    };
    const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => v.map(x => x / Math.hypot(1, t)));
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const mids = {}, mid = (a, b) => { const k = Math.min(a, b) + '_' + Math.max(a, b); if (!(k in mids)) { const m = V[a].map((x, i) => x + V[b][i]), l = Math.hypot(...m); mids[k] = V.push(m.map(x => x / l)) - 1; } return mids[k]; };
    F = F.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
    const blob = (x, y, z, r, h, c, rough) => {                 // พุ่มใบ: ทรงกลมผิวขรุขระ ล่างมืดบนสว่าง
      const i = P.length;
      for (const v of V) { const k = 1 + rnd(-rough, rough); put([x + v[0] * r * k, y + v[1] * h * k, z + v[2] * r * k], v, c.map(q => q * (.80 + .26 * v[1] + rnd(-.05, .05))), 200); }
      for (const f of F) I.push(i + f[0], i + f[1], i + f[2]);
    };
    const unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const leaf = (o, e1, e2, d, c) => { const i = put(o, d, c, 204); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(o.map((q, j) => q + e1[j] * u + e2[j] * v), d, c, 143); for (let k = 0; k < 4; k++) I.push(i, i + 1 + k, i + 1 + (k + 1) % 4); };
    const crown = (x, y, z, r, h, c, n) => {                    // พุ่มต้นไม้: แกนทึบเล็กกว่า แล้วโปรยช่อใบรอบนอก
      blob(x, y, z, r * .80, h * .80, c.map(q => q * .74), .14);
      for (let i = 0; i < n; i++) {
        const u = rnd(-.6, 1), a = rnd(0, 6.2832), l = Math.sqrt(1 - u * u), d = [l * Math.cos(a), u, l * Math.sin(a)], m = unit(d.map(q => q + rnd(-.75, .75))), q = r * rnd(.30, .50), e1 = unit(crs(m, Math.abs(m[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs(m, e1), k = .88 + .24 * u + rnd(-.10, .10);
        leaf([x + d[0] * r * .84, y + d[1] * h * .84, z + d[2] * r * .84], e1.map(w => w * q), e2.map(w => w * q), d, c.map(w => Math.min(255, w * k)));
      }
    };
    const shade = (x, z, a, b) => leaf([x, -.525, z], [a, 0, 0], [0, 0, b], [0, 1, 0], [58, 72, 38]);      // เงาใต้พุ่ม โคนไม้และโคนเสา
    const bush = (x, z, r, c) => {                              // พุ่มไม้เตี้ย: ช่อใบเล็กถี่คลุมมิดถึงพื้น
      shade(x, z, r * 1.5, r * 1.25); blob(x, -.55 + r * .32, z, r * .66, r * .52, c.map(q => q * .84), .12);
      for (let i = 0; i < 34; i++) {
        const u = rnd(-.1, 1), a = rnd(0, 6.2832), l = Math.sqrt(1 - u * u), d = [l * Math.cos(a), u, l * Math.sin(a)], m = unit(d.map(q => q + rnd(-.6, .6))), q = r * rnd(.22, .36), e1 = unit(crs(m, Math.abs(m[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs(m, e1), k = .92 + .16 * u + rnd(-.08, .08), f = rnd(.62, .84);
        leaf([x + d[0] * r * f, -.55 + r * .30 + d[1] * r * f * .82, z + d[2] * r * f], e1.map(w => w * q), e2.map(w => w * q), d, c.map(w => Math.min(255, w * k)));
      }
    };
    const fan = (x, y, z, c) => {                               // ยอดต้นตาล: ใบพัดแผ่ออกรอบยอด ใบล่างห้อย
      blob(x, y, z, .55, .6, c.map(q => q * .7), .2);
      for (let i = 0; i < 30; i++) {
        const a = i * 2.4 + rnd(-.2, .2), e = 1.25 - i * .066, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], w = unit(crs(d, [0, 1, 0.001])), q = .78 + rnd(-.1, .1), k = .92 + .22 * d[1] + rnd(-.08, .08);
        leaf([x + d[0] * 1.35, y + d[1] * 1.25, z + d[2] * 1.35], d.map(v => v * q), w.map(v => v * q * .82), unit([d[0], d[1] + .5, d[2]]), c.map(v => v * k));
      }
    };
    const trunk = (x, z, h, r, c, lean) => { for (let k = 0; k < 5; k++) { const a = k * 1.2566, b = a + 1.2566, p = (q, y, s) => [x + Math.sin(q) * r * s + (lean || 0) * (y > 0 ? 1 : 0), y, z + Math.cos(q) * r * s]; quad(p(a, -.6, 1.25), p(b, -.6, 1.25), p(b, h, .7), p(a, h, .7), [Math.sin(a + .63), 0, Math.cos(a + .63)], c); } };
    const G = [[104, 138, 70], [122, 150, 74], [90, 126, 72], [136, 156, 82]], parts = [];
    const cut = () => { const s = parts.reduce((a, p) => a + p.n, 0); parts.push({ at: s, n: I.length - s }); };
    // 0: คันทาง (ลายหินคำนวณในโปรแกรม) และราง
    for (const s of [1, -1]) { quad([-120, -.55, s * 2.95], [120, -.55, s * 2.95], [120, -.165, s * 1.75], [-120, -.165, s * 1.75], [0, .95, s * .3], [0, 0, 0], 0); }
    quad([-120, -.165, 1.75], [120, -.165, 1.75], [120, -.165, -1.75], [-120, -.165, -1.75], [0, 1, 0], [0, 0, 0], 0);
    for (const s of [1, -1]) { box(-120, 120, -.17, -.12, s * .533 - .07, s * .533 + .07, [112, 92, 80]); box(-120, 120, -.12, 0, s * .533 - .035, s * .533 + .035, [104, 84, 72], [196, 198, 200]); }
    cut();
    for (const s of [1, -1]) {                                  // 1: ฝั่ง +z, 2: ฝั่ง -z
      for (let i = 0; i < 6; i++) {                             // เสาไฟฟ้าคอนกรีตและสายไฟ
        const x = -100 + i * 40, z = s * 9.2, top = 7.2;
        box(x - .13, x + .13, -.6, top + .3, z - .11, z + .11, [186, 183, 176]); box(x - .06, x + .06, top - .5, top - .38, z - .9, z + .9, [160, 150, 138]);
        for (const w of [-.8, 0, .8]) for (let k = 0; k < 6; k++) { const y = q => top - .32 - 1.1 * (1 - Math.pow(q / 3 - 1, 2)), a = x + k * 40 / 6, b = a + 40 / 6; quad([a, y(k), z + w], [b, y(k + 1), z + w], [b, y(k + 1) + .035, z + w], [a, y(k) + .035, z + w], [0, 1, 0], [128, 136, 142]); }
      }
      box(-61.1, -60.9, -.6, .55, s * 3.5 - .1, s * 3.5 + .1, [240, 240, 236]); box(58.9, 59.1, -.6, .55, s * 3.5 - .1, s * 3.5 + .1, [240, 240, 236]);      // หลักบอกระยะ
      for (let i = 0; i < 15; i++) { const r = rnd(.5, 1.3); bush(rnd(-119, 119), s * rnd(11, 17), r, G[i % 4]); }      // พุ่มไม้ริมทาง
      for (let i = 0; i < 13; i++) {                            // ต้นไม้ใหญ่ริมคันนา
        const x = -115 + i * 18.4 + rnd(-6, 6), z = s * (i % 3 ? rnd(36, 90) : rnd(22, 30)), h = rnd(2.4, 4), r = rnd(1.8, 3), c = G[Math.floor(rnd(0, 4))];
        shade(x, z, r * 1.7, r * 1.35); trunk(x, z, h + r * .3, .22, [104, 88, 72]); crown(x, h + r * .62, z, r * .86, r * .66, c, 34); for (let j = 0; j < 4; j++) { const a = j * 1.571 + rnd(-.5, .5), k = rnd(.5, .66); crown(x + Math.cos(a) * r * .78, h + r * rnd(.12, .48), z + Math.sin(a) * r * .7, r * k, r * k * .74, c, 16); }
      }
      for (let i = 0; i < 9; i++) {                             // ต้นตาล
        const x = rnd(-118, 118), z = s * rnd(28, 75), h = rnd(8.5, 12);
        trunk(x, z, h, .20, [122, 112, 100], rnd(-.4, .4)); shade(x, z, 1.9, 1.5); fan(x, h + .1, z, [104, 134, 80]);
      }
      for (const [x, z] of [[-34, 58], [112, 62]]) {             // บ้านกลางนา
        const q = s * (z + 3), w = s * (z - 3);
        box(x - 4, x + 4, .9, 3.6, Math.min(q, w), Math.max(q, w), [214, 200, 176]); for (const a of [-3.6, 3.6]) for (const b of [q - s * .3, w + s * .3]) box(x + a - .12, x + a + .12, -.6, .9, b - .12, b + .12, [150, 138, 122]);
        for (const k of [q + s * .7, w - s * .7]) quad([x - 4.7, 3.4, k], [x + 4.7, 3.4, k], [x + 4.7, 5.6, s * z], [x - 4.7, 5.6, s * z], [0, .8, k > s * z ? .6 : -.6], [178, 92, 74]);
        for (const e of [-4, 4]) { const i = P.length; put([x + e, 3.6, q], [Math.sign(e), 0, 0], [204, 190, 166]); put([x + e, 3.6, w], [Math.sign(e), 0, 0], [204, 190, 166]); put([x + e, 5.5, s * z], [Math.sign(e), 0, 0], [204, 190, 166]); I.push(i, i + 1, i + 2); }
      }
      cut();
    }
    quad([-300, -.055, 300], [300, -.055, 300], [300, -.055, -300], [-300, -.055, -300], [0, 1, 0], [0, 0, 0], 0); cut();      // 3: พื้นดิน (ขยาย 10 เท่าตอนวาด)
    const raw = new ArrayBuffer(P.length * 16), s16 = new Int16Array(raw), s8 = new Int8Array(raw), u8 = new Uint8Array(raw);
    P.forEach(([p, n, c, a], i) => { for (let r = 0; r < 3; r++) { s16[i * 8 + r] = Math.round(p[r] * 100); s8[i * 16 + 8 + r] = Math.round(n[r] * 127); u8[i * 16 + 12 + r] = Math.max(0, Math.min(255, c[r])); } u8[i * 16 + 15] = a; });
    return { raw, ix: new Uint16Array(I), parts, span: SPAN };
  }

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
      this.run = -1; this.going = false; this.speed = 0; this.trip = 0; this.hitched = { loco_a: false, loco_b: false }; this.hitched.power_a = this.hitched.power_b = false; this.lent = false; this.spare = ''; this.mine = false; this.heading = 1; this.quick = false; this.low = false; this.seat = null; this.onscreen = true;
      const mq = matchMedia('(prefers-reduced-motion: reduce)');
      const calm = () => { this.still = this.o.still || mq.matches; };
      calm(); this.on(mq, 'change', calm);
      this.init();
      this.on(canvas, 'webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      this.on(canvas, 'webglcontextrestored', () => { this.lost = false; this.init(); if (this.buf) { this.upload(this.buf); this.apply(); } this.draw(); });
      this.size = new ResizeObserver(() => {                      // หมุนจอหรือย่อหน้าต่าง: จัดให้พอดีกรอบใหม่ แต่คงมุมที่ผู้ใช้หมุนไว้
        const g = this.goal, k = this.wide(62);
        if (!canvas.clientWidth || !this.items) return;
        if (g.eye) this.look({ fov: g.fov * k / (this.lens || k) }, true); else if (this.run >= 0 && !this.turned) this.shot(this.run, true); else if (this.auto && this.turned) this.look(this.fit(g.yaw, g.pitch, g.fov), true); else if (this.auto) this.home(true); else this.draw();
        this.lens = k;
      });
      this.size.observe(canvas);
      if (window.IntersectionObserver) { const io = new IntersectionObserver(e => { this.onscreen = e[e.length - 1].isIntersecting; if (this.onscreen && (this.going || this.speed)) this.tick(); }); io.observe(canvas); this.off.push(() => io.disconnect()); }      // เลื่อนพ้นจอ: พักการวาด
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
      this.gnd = program(gl, VG, FG, ['aP']); this.sky = program(gl, VD, FD, ['aP']); this.way = program(gl, VT, FT, ['aP', 'aN', 'aC']); this.land = null;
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
      const bits = m => Object.fromEntries(Object.entries(m || {}).map(([k, s]) => [k, Uint8Array.from(atob(s), c => c.charCodeAt(0))]));
      this.walk = W ? Object.assign({}, W, { free: bits(W.free), see: bits(W.see) }) : null;      // free = เดินได้ · see = ไม่มีผนังบังที่ระดับสายตา
      this.cars = J.nodes.filter(n => n.extras && n.extras.kind).map(n => ({ id: n.name, title: n.extras.title, kind: n.extras.kind, x: (n.translation || [0])[0], back: !!n.rotation, views: n.extras.views || [] }));
      const extra = (key, kind) => J.nodes.filter(n => n.extras && n.extras[key]).map(n => { const own = this.items.filter(it => it.path.includes(n.name)); return { id: n.name, kind, side: n.extras[key], x: n.translation[0], back: !!n.rotation, views: [], out: 0, own: [new Set(own.map(it => it.m)), new Set(own.map(it => it.box))] }; });
      this.engines = extra('engine', 'loco'); this.powers = extra('power', 'power');      // หัวรถจักรและตู้ปั่นไฟ อย่างละ 2 ฝั่ง
      this.seats = (J.asset.extras && J.asset.extras.seats) || {};
      if (this.car) this.car = this.cars.concat(this.engines, this.powers).find(c => c.id === this.car.id) || null;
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
          const M = J.materials[p.material], b = M.pbrMetallicRoughness || {}, bc = b.baseColorFactor || [1, 1, 1, 1], em = Math.max.apply(0, M.emissiveFactor || [0]), top = Math.max(bc[0], bc[1], bc[2], .001), sf = (M.extras && M.extras.surface) || 0, m8 = byte(b.metallicFactor === undefined ? 1 : b.metallicFactor), me = m8 && m8 < 28 ? 28 : m8;      // ค่าต่ำกว่า 28 เป็นรหัสลายผิว (sf) โลหะจริงต้องไม่ตกในช่วงนั้น ไม่อย่างนั้นตัวอักษรทองจะมีลายริ้ว
          for (let i = 0; i < P.n; i++) {
            const k = (v + i) * 20, a = C ? [C.get(i, 0) / C.norm, C.get(i, 1) / C.norm, C.get(i, 2) / C.norm] : [1, 1, 1], ao = Math.max(a[0], a[1], a[2]);
            for (let r = 0; r < 3; r++) {
              s16[k / 2 + r] = P.get(i, r); s8[k + 8 + r] = N.get(i, r);
              u8[k + 12 + r] = byte(Math.sqrt(bc[r] * (ao ? a[r] / ao : 1)));
            }
            u8[k + 15] = byte(bc[3]);
            u8[k + 16] = byte(b.roughnessFactor === undefined ? 1 : b.roughnessFactor); u8[k + 17] = sf ? sf * 5 : me; u8[k + 18] = byte(em / top / 2); u8[k + 19] = byte(ao);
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
      const set = id === 'loco' ? this.engines : id === 'power' ? this.powers : null, one = set && (set.find(e => this.hitched[e.id]) || set[0]);      // หัวรถจักรหรือตู้ปั่นไฟ ดูได้เฉพาะภายนอก
      this.car = one || this.cars.find(c => c.id === id) || null; this.spot = -1; this.drive = null;
      if (this.inside && this.car && !one) { this.stand(0); return; }      // กำลังเดินอยู่ = ย้ายไปเดินในตู้นั้น
      if (this.run >= 0 && !this.car) { this.shot(2); return; }
      this.inside = false; if (one) this.open = false; this.halt(); this.apply(); this.home(true);
    }
    pull() {                                                    // รถวิ่งต้องมีหัวรถจักรลาก: ยังไม่ได้ต่อหัวใด ให้ต่อฝั่งตู้ 5 เอง (lent) แล้วปลดคืนเมื่อเลิกดูรถวิ่ง · ตู้ปั่นไฟต่อให้ฝั่งเดียวกับหัว (berth)
      const h = this.hitched, need = !h.loco_a && !h.loco_b;
      if (need) this.lent = h.loco_b = true;
      return this.berth() || need;
    }
    berth() {                                                   // ตู้ปั่นไฟที่ต่อให้เอง (spare) อยู่ฝั่งเดียวกับหัวรถจักรเสมอ · ผู้ใช้ต่อเอง หรือถอดออกระหว่างรถวิ่ง (mine) ระบบไม่ย้ายและไม่เพิ่มให้
      const h = this.hitched, to = this.dir > 0 ? 'power_a' : 'power_b';
      if (this.mine || h[to] && this.spare !== to || this.spare === to) return false;
      if (this.spare) h[this.spare] = false;
      return h[this.spare = to] = true;
    }
    halt() { if (this.lent) this.lent = this.hitched.loco_b = false; if (this.spare) { this.hitched[this.spare] = false; this.spare = ''; } this.heading = 1; this.run = -1; this.going = false; this.speed = 0; this.seat = null; this.low = false; }
    roof(on) { this.open = !!on; if (on && !this.cars.includes(this.car)) this.car = null; this.spot = -1; this.inside = false; this.drive = null; this.halt(); this.apply(); this.home(); }
    view(mode) {                                                // out ดูรอบคัน · roof เปิดหลังคา · walk เดินในรถ · run รถวิ่ง
      if (mode === 'walk') { if (!this.inside) { this.car = this.cars.includes(this.car) ? this.car : this.cars[0]; this.run = -1; this.stand(0); } return; }
      if (mode === 'run') { if (this.run >= 0) return; this.car = null; this.open = this.inside = false; this.drive = this.seat = null; this.low = false; this.spot = -1; this.run = 0; this.pull(); this.apply(); if (!this.still) this.going = true; this.shot(0, true); return; }
      if (this.inside) { this.open = mode === 'roof'; this.leave(); } else this.roof(mode === 'roof');
    }
    couple(id, on) {                                            // ต่อหรือปลดหัวรถจักรหรือตู้ปั่นไฟทีละฝั่ง รถวิ่งไปทางฝั่งที่มีหัว
      const was = this.dir;
      this.hitched[id] = !!on; if (id === 'loco_b') this.lent = false; if (/^power/.test(id)) { this.mine = this.run >= 0 || this.going || this.hitched.power_a || this.hitched.power_b; if (id === this.spare) this.spare = ''; } else if (this.spare && (this.hitched.loco_a || this.hitched.loco_b)) this.berth();
      if (!this.hitched.loco_a && !this.hitched.loco_b) { this.going = false; this.heading = was; }      // ปลดหัวสุดท้าย = ขบวนค่อย ๆ หยุดตามทิศเดิม
      if (was !== this.dir) this.speed = 0;
      this.apply();
      if (this.run >= 0) this.shot(this.run, was !== this.dir); else if (!this.inside) this.home();
      this.tell();
    }
    get dir() { const h = this.hitched; return h.loco_a ? 1 : h.loco_b ? -1 : this.heading; }
    travel(on) { const was = this.dir; if (on && this.pull()) { if (was !== this.dir) this.speed = 0; this.apply(); if (this.run >= 0) this.shot(this.run, was !== this.dir); } this.going = !!on; this.tell(); this.tick(); }
    shot(i, now) {                                              // มุมกล้องตอนรถวิ่ง: 0 ข้าง · 1 เฉียงหน้า · 2 ทั้งขบวน · 3 ท้ายขบวน (ปลายที่อยู่ใกล้อยู่ขวาของภาพเสมอ วงกลมหมุนดูจึงไม่บัง)
      const s = this.dir, a = this.c.clientWidth / Math.max(1, this.c.clientHeight), b = this.box, nose = s > 0 ? b.hi[0] : b.lo[0], tail = s > 0 ? b.lo[0] : b.hi[0], ty = Math.tan(13 * Math.PI / 180), w = 15 + 14 * a;
      this.run = i; this.turned = false; this.auto = i === 2;
      const g = [() => ({ yaw: 0, pitch: 4, dist: w / 2 / ty / a, target: [nose - s * w * .39, a < 1.2 ? .8 : 1.9, 0] }), () => ({ yaw: s > 0 ? 62 : -118, pitch: 6, dist: a < 1 ? 34 : 27, target: [nose - s * 5, 2.2, 0] }),
        () => { const q = a < 1.15 ? 74 : 52, y = s > 0 ? q : q - 180; return Object.assign({ yaw: y, pitch: 9 }, this.fit(y, 9, 26)); }, () => ({ yaw: s > 0 ? -120 : 60, pitch: 6, dist: a < 1 ? 32 : 26, target: [tail + s * 5, 2.2, 0] })][i]();
      g.yaw += 360 * Math.round((this.goal.yaw - g.yaw) / 360);
      this.max = this.fit(90, 9, 26).dist * .4 + this.fit(0, 9, 26).dist; this.rest = [0, 0, 0, 0];
      if (this.auto) { const z = this.fit(this.v.yaw, this.v.pitch, this.v.fov); this.rest = [this.v.dist - z.dist].concat(this.v.target.map((q, k) => q - z.target[k])); }
      this.look(Object.assign({ fov: 26, eye: null }, g), now);
      this.tell();
    }
    stand(i) {
      const c = this.car, w = c && c.views[i];
      if (!w) return;
      const s = c.back ? -1 : 1;
      this.spot = i; this.inside = true; this.run = -1; this.seat = null; this.low = false; this.auto = false; this.lens = this.wide(62); this.apply();
      this.look({ eye: [c.x + s * w.eye[0], w.eye[1], s * w.eye[2]], yaw: w.yaw + (c.back ? 180 : 0), pitch: w.pitch, fov: this.lens, dist: 1 }, true);
      this.tell();
    }
    leave() { if (!this.inside) return; this.spot = -1; this.inside = false; this.drive = null; this.halt(); this.apply(); this.home(true); }

    /* ---------- ย่อตัวและนั่งเก้าอี้ ---------- */
    height() { return this.low ? 2.02 : 2.74; }                 // ระดับสายตาจากหัวราง (พื้นรถ 1.22): ยืน 1.52 ม. ย่อ 0.80 ม.
    crouch(on) { if (!this.inside) return; if (this.seat !== null) this.rise(); this.low = !!on; const e = this.goal.eye; this.look({ eye: [e[0], this.height(), e[2]] }); this.tell(); }
    chairs() {                                                  // ที่นั่งของตู้ที่ยืนอยู่ ในพิกัดขบวน
      const c = this.car, s = c.back ? -1 : 1;
      return (this.seats[c.kind] || []).map(q => ({ q, p: [c.x + s * q[0], q[1], s * q[2]], yaw: q[3] + (c.back ? 180 : 0) }));
    }
    exit(c) {                                                   // จุดยืนข้างเก้าอี้: ทางเดินที่ใกล้ที่สุดในฝั่งเดียวกันของผนัง (คำนวณครั้งแรกแล้วจำไว้ในพิกัดของตู้)
      const s = this.car.back ? -1 : 1, x = this.car.x;
      if (!c.q.exit) { const n = this.near2(c.p[0], c.p[2], 40, true) || [c.p[0], c.p[2]]; c.q.exit = [(n[0] - x) * s, n[1] * s]; }
      return [x + c.q.exit[0] * s, c.q.exit[1] * s];
    }
    sit(i) {                                                    // ไม่ระบุ = เก้าอี้ใกล้ที่สุดที่เดินไปถึงได้ โดยให้ที่อยู่ตรงหน้าก่อน
      if (!this.inside) return;
      const g = this.goal, all = this.chairs(), [x, , z] = g.eye, r = Math.PI / 180;
      if (!all.length) return;
      if (i === undefined) {
        const far = this.reach(...(this.near2(x, z, 40, true) || [x, z]));
        i = all.map((c, k) => {
          const dx = c.p[0] - x, dz = c.p[2] - z, d = Math.hypot(dx, dz) || .01, n = this.exit(c);
          return [(far(...n) + Math.hypot(c.p[0] - n[0], c.p[2] - n[1])) * (1.5 - .5 * (-dx * Math.sin(g.yaw * r) - dz * Math.cos(g.yaw * r)) / d), k];
        }).reduce((a, b) => b[0] < a[0] ? b : a)[1];
      }
      const c = all[i], w = c.yaw * r, open = this.line(x, z, c.p[0], c.p[2], 'see');
      this.low = false; this.seat = i; this.spot = -1; this.auto = false; this.drive = null;
      this.look({ eye: [c.p[0] - Math.sin(w) * .05, c.p[1] + .74, c.p[2] - Math.cos(w) * .05], yaw: c.yaw + 360 * Math.round((g.yaw - c.yaw) / 360), pitch: 5 }, !open);      // มีผนังคั่น: ตัดภาพไปที่เก้าอี้เลย ไม่ลอยทะลุผนัง
      this.tell();
    }
    rise() { if (this.seat === null) return; const to = this.exit(this.chairs()[this.seat]); this.seat = null; this.look({ eye: [to[0], this.height(), to[1]] }); this.tell(); }
    ray(px, py) {                                               // ทิศจากตาผ่านจุดบนจอ
      const c = this.c, v = this.v, r = Math.PI / 180, ty = Math.tan(v.fov * r / 2), a = (px / c.clientWidth * 2 - 1) * ty * c.clientWidth / c.clientHeight, b = (1 - py / c.clientHeight * 2) * ty, cp = Math.cos(v.pitch * r), sp = Math.sin(v.pitch * r), sy = Math.sin(v.yaw * r), cy = Math.cos(v.yaw * r);
      const d = [-cp * sy + cy * a - sp * sy * b, -sp + cp * b, -cp * cy - sy * a - sp * cy * b], l = Math.hypot(...d);
      return d.map(q => q / l);
    }
    pick(px, py) {                                              // เก้าอี้ที่อยู่ตรงจุดที่แตะ (-1 = ไม่มี)
      if (!this.inside || !this.v.eye || !this.car) return -1;
      const d = this.ray(px, py), e = this.v.eye;
      let best = 1, hit = -1;
      this.chairs().forEach((c, i) => {
        if (i === this.seat) return;
        const q = [c.p[0] - e[0], c.p[1] + .18 - e[1], c.p[2] - e[2]], t = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], off = Math.hypot(...q.map((v, k) => v - d[k] * t)) / .34;
        if (t > .3 && t < 7 && off < 1 && off * .5 + t / 14 < best && this.line(e[0], e[2], c.p[0], c.p[2], 'see')) { best = off * .5 + t / 14; hit = i; }
      });
      return hit;
    }
    wide(f) { const a = this.c.clientWidth / Math.max(1, this.c.clientHeight); return a >= 1.2 ? f : Math.min(84, f * (1 + (1.2 - a) * .5)); }     // จอแนวตั้งเปิดมุมให้กว้างขึ้น
    apply() {
      for (const c of this.cars) {
        this.hidden[c.id] = !!this.car && this.car !== c;
        this.hidden[c.id + '_roof'] = this.open && !this.inside;
      }
      for (const e of this.engines) {                           // ฝั่งที่มีตู้ปั่นไฟ หัวรถจักรเลื่อนออกไปอีก 1 ช่วงตู้
        const p = this.powers.find(q => q.side === e.side), to = p && this.hitched[p.id] ? e.side * Math.abs(this.cars[0].x - this.cars[1].x) : 0, d = to - e.out;
        if (d) { e.out = to; e.x += d; e.own[0].forEach(m => { m[12] += d; }); e.own[1].forEach(b => { b.lo[0] += d; b.hi[0] += d; }); }
      }
      for (const e of this.engines.concat(this.powers)) this.hidden[e.id] = this.inside ? !(this.hitched[e.id] && Math.abs(e.x - this.car.x) < 22) : this.car ? this.car !== e : !this.hitched[e.id];      // เดินอยู่: เห็นจากตู้ที่ติดกันเท่านั้น
      this.bound(); this.near = null;
    }
    tell() {
      if (this.onchange) this.onchange({ car: this.car ? (this.cars.includes(this.car) ? this.car.id : this.car.kind) : null, roof: this.open, spot: this.spot, inside: this.inside, run: this.run, going: this.going, seated: this.seat !== null, low: this.low, quick: this.quick });
    }

    /* ---------- เดินในรถ ---------- */
    free(x, z, map) {                                           // จุดนี้ของขบวนเดินได้หรือไม่ (map 'see' = มองผ่านได้หรือไม่)
      const W = this.walk, c = this.cars.find(k => Math.abs(x - k.x) <= W.nx * W.size / 2);
      if (!c) return false;
      const s = c.back ? -1 : 1, i = Math.floor((x - c.x) * s / W.size + W.nx / 2), j = Math.floor(z * s / W.size + W.nz / 2);
      if (i < 0 || j < 0 || i >= W.nx || j >= W.nz) return false;
      const n = i * W.nz + j;
      return !!(W[map || 'free'][c.kind][n >> 3] >> (n & 7) & 1);
    }
    push(f, t, side, fast) {                                    // กดค้าง: f เดินหน้า t หันขวา side ก้าวขวา (-1 ถึง 1) · push(0, 0) = หยุด · นอกรถ = หมุนรอบคัน
      this.drive = f || t || side ? { f, t, side: side || 0, fast } : null;
      if (this.drive && this.items) this.tick();
    }
    pace(f, t) {                                                // กดครั้งเดียวจากแป้นพิมพ์หรือโปรแกรมอ่านหน้าจอ: 1 ก้าว หรือหัน 1 จังหวะ
      const g = this.goal;
      if (!this.inside) { this.turn(-25 * t, 12 * f); return; }
      if (t) { g.yaw -= 30 * t; }
      for (let i = 0; i < (this.quick ? 32 : 16) && f; i++) this.go(f, 0, .04);
      this.look({});
    }
    move(dt) {
      const d = this.drive, g = this.goal;
      if (!this.inside) { this.turn(-75 * d.t * dt, 40 * d.f * dt); return; }
      g.yaw -= 100 * d.t * dt;
      let far = Math.min(1, Math.hypot(d.f, d.side)) * (d.fast || this.quick ? 3.4 : 1.6) * (this.low ? .55 : 1) * dt;
      for (; far > 0; far -= .04) this.go(d.f, d.side, Math.min(far, .04));
    }
    go(f, side, len) {                                          // ก้าวสั้น ๆ มีของขวางก็เลี่ยงไปตามทางเดินที่ใกล้ทิศที่หันที่สุด
      const g = this.goal, W = this.walk;
      if (!W || !g.eye) return;
      let [x, y, z] = g.eye;
      if (this.seat !== null) { [x, z] = this.exit(this.chairs()[this.seat]); this.seat = null; this.tell(); }      // นั่งอยู่แล้วกดเดิน = ลุกเอง
      if (!this.free(x, z)) { const to = this.near2(x, z, 40, true); if (to) [x, z] = to; }      // จุดยืนชมบางจุดอยู่ชิดของ ออกมาที่ทางเดินที่ใกล้ที่สุดก่อน
      const a0 = g.yaw * Math.PI / 180 - Math.atan2(side, f), dx = -Math.sin(a0), dz = -Math.cos(a0);      // ทิศเดิน: yaw 0 = -z
      const wide = Math.abs(dx) > .85, clear = n => this.line(x, z, x + dx * n, z + dz * n);      // เดินตามยาวขบวน: มองไกลขึ้น จึงอ้อมบาร์หรือผนังกลางตู้ได้ก่อนชน
      const to = clear(wide ? 1.2 : .35) ? null : this.around(x, z, dx, dz, wide ? 44 : 14);
      if (to) { const a = to[0] - x, b = to[1] - z, r = Math.hypot(a, b), k = Math.min(1, len * Math.max(.5, (a * dx + b * dz) / r) / r); x += a * k; z += b * k; }
      else if (clear(.35)) { x += dx * len; z += dz * len; }
      g.eye = [x, y + (this.height() - y) * .08, z];
      const c = this.cars.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), moved = this.spot >= 0;
      this.spot = -1;
      if (c !== this.car) { this.car = c; this.apply(); this.tell(); } else if (moved) this.tell();
    }
    near2(x, z, R, see) {                                       // จุดเดินได้ที่ใกล้ที่สุดในรัศมี R ช่อง · see = ต้องไม่มีผนังคั่น
      const s = this.walk.size;
      let best = 9, to = null;
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const q = Math.hypot(i, j) * s; if (q < best && this.free(x + i * s, z + j * s) && (!see || this.line(x, z, x + i * s, z + j * s, 'see'))) { best = q; to = [x + i * s, z + j * s]; } }
      return to;
    }
    reach(x, z) {                                               // ระยะเดินจริง (อ้อมผนัง) จากจุดนี้ไปยังจุดใดก็ได้ในตู้ คืนฟังก์ชัน (x, z) -> เมตร
      const { size: s, nx, nz } = this.walk, x0 = this.car.x - nx * s / 2, z0 = -nz * s / 2, d = new Float32Array(nx * nz).fill(1e9), at = (p, q) => Math.max(0, Math.min(nx - 1, Math.floor((p - x0) / s))) * nz + Math.max(0, Math.min(nz - 1, Math.floor((q - z0) / s)));
      const list = [at(x, z)];
      d[list[0]] = 0;
      for (let n = 0; n < list.length; n++) {
        const c = list[n], i = Math.floor(c / nz), j = c % nz;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
          const p = i + a, q = j + b, k = p * nz + q, w = d[c] + Math.hypot(a, b) * s;
          if (p >= 0 && q >= 0 && p < nx && q < nz && w < d[k] - 1e-4 && this.free(x0 + (p + .5) * s, z0 + (q + .5) * s)) { d[k] = w; list.push(k); }
        }
      }
      return (p, q) => Math.min(...[-s, 0, s].flatMap(a => [-s, 0, s].map(b => d[at(p + a, q + b)])));      // เผื่อจุดที่ตกบนเส้นตารางพอดี
    }
    line(x, z, p, q, map) {                                     // เส้นตรงระหว่างสองจุดเดินได้ (หรือมองผ่านได้) ตลอดหรือไม่
      const s = this.walk.size, cut = [0, 1];                   // แบ่งเส้นตรงเส้นตารางทุกเส้น จึงตรวจครบทุกช่องที่ผ่าน
      for (const [a, b] of [[x, p], [z, q]]) for (let k = Math.ceil(Math.min(a, b) / s); k * s < Math.max(a, b); k++) cut.push((k * s - a) / (b - a));
      cut.sort((a, b) => a - b);
      return cut.every((t, i) => { const m = i ? (t + cut[i - 1]) / 2 : 1; return i && t - cut[i - 1] < 1e-9 || this.free(x + (p - x) * m, z + (q - z) * m, map); });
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
      if (this.run >= 0) { this.shot(this.run, now); return; }
      const tall = this.c.clientWidth < this.c.clientHeight * 1.15, one = !!this.car;
      let yaw = one ? -138 : tall ? -112 : -125;
      if (!one && (this.hitched.loco_a || this.hitched.power_a && !this.hitched.loco_b)) yaw += 180;      // ให้หัวรถจักรอยู่ด้านใกล้
      const pitch = this.open ? (one ? 50 : 21) : one ? 11 : 9, fov = 26;
      if (one && this.open) yaw = [-140, -152, -164].reduce((a, b) => this.fit(b, pitch, fov).dist < this.fit(a, pitch, fov).dist ? b : a);     // เปิดหลังคา: มุมที่เห็นรถใหญ่ที่สุดในกรอบนี้
      if (one && this.car.back !== (this.car.kind === 'power')) yaw += 180;      // ตู้ปั่นไฟ: หันปลายสีเหลืองมาด้านใกล้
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
      const ty = Math.tan(fov * r / 2), tx = ty * .93 * this.step(), up = this.c.clientWidth < this.c.clientHeight * 1.15 && !this.open ? .2 : 0, tv = ty * (.86 - up), m = [-1e9, -1e9, -1e9, -1e9], pts = [];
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
        cr += (b[0] + b[1]) / 2 * near; cu += ((b[2] + b[3]) / 2 - up * ty) * near;      // กรอบแนวตั้ง: ยกรถขึ้นเหนือปุ่มมุมล่าง
      }
      const eye = lo.map((v, i) => R[i] * cr + U[i] * cu + f[i] * cf), mid = lo.map((v, i) => (v + hi[i]) / 2 - eye[i]);
      const d = Math.abs(f[2]) > .3 ? -eye[2] / f[2] : Math.abs(f[0]) > .5 ? ((f[0] > 0 ? lo[0] : hi[0]) - eye[0]) / f[0] : dot(mid, f);     // จุดหมุนอยู่บนแนวกลางขบวน ถ้ามองจากหัวท้ายอยู่ที่ปลายด้านใกล้
      return { target: eye.map((v, i) => v + f[i] * d), dist: d };
    }
    step() {                                                    // สัดส่วนกว้างต่อสูงของกรอบที่ใช้จัดภาพ · ทั้งขบวน 5 คัน: ปัดลงให้เท่าสัดส่วนของภาพนิ่ง (o.steps) ภาพนิ่งตอนโหลดกับโมเดลจึงซ้อนกันพอดี
      const w = Math.max(1, this.c.clientWidth), h = Math.max(1, this.c.clientHeight), a = w / h * (h < 360 && w > 520 ? 1 - 152 / Math.max(400, w) : .93) / .93;
      if (!this.o.steps || this.car || this.open || this.run >= 0) return a;
      return this.o.steps(w, h, a) || a;
    }
    look(v, now) {
      Object.assign(this.goal, v);
      const g = this.goal, m = (x, a, b) => Math.max(a, Math.min(b, x));
      if (g.eye) { g.pitch = m(g.pitch, -60, 70); g.fov = m(g.fov, 26, 88); } else { g.pitch = m(g.pitch, this.least(), 86); this.max = Math.max(this.max || 0, this.fit(g.yaw, g.pitch, g.fov).dist * 1.15); g.dist = m(g.dist, this.clear(g), this.max); }
      if (this.busy) return this;
      if (now || this.still || !!g.eye !== !!this.v.eye) { cancelAnimationFrame(this.raf); this.raf = 0; this.rest = [0, 0, 0, 0]; this.v = JSON.parse(JSON.stringify(g)); this.draw(); if (this.drive || this.going || this.speed) this.tick(); } else this.tick();
      return this;
    }
    least() { return this.c.clientWidth >= this.c.clientHeight * 1.15 ? 1 : this.box.hi[0] - this.box.lo[0] > 60 ? 3 : 2; }      // มุมก้มต่ำสุด: จอแนวตั้งดูทั้งขบวนจากไกลมาก ต่ำกว่านี้กล้องจะอยู่ใต้ราง
    clear(g) {                                                  // ใกล้ได้แค่ 0.8 ม. จากผิวตัวรถ กล้องจึงไม่ทะลุเข้าไปข้างใน
      const r = Math.PI / 180, c = Math.cos(g.pitch * r), b = this.box;
      return Math.max(5, Math.min(...[c * Math.sin(g.yaw * r), Math.sin(g.pitch * r), c * Math.cos(g.yaw * r)].map((k, i) => Math.abs(k) < 1e-6 ? 1e9 : Math.max(0, ((k > 0 ? b.hi[i] + .8 : b.lo[i] - .8) - g.target[i]) / k))));
    }
    turn(dx, dy) {                                              // ยังไม่ได้ซูมหรือเลื่อนเอง = จัดให้เห็นครบไปตลอดที่หมุน
      const g = this.goal, w = { yaw: g.yaw + dx, pitch: g.eye ? g.pitch + dy : Math.max(this.least(), Math.min(86, g.pitch + dy)) };
      this.turned = true;
      if (this.auto && !g.eye) Object.assign(w, this.fit(w.yaw, w.pitch, g.fov));
      this.look(w);
    }
    zoom(k) {
      const g = this.goal, d = g.dist;
      this.auto = false; this.turned = true;
      if (g.eye) { this.look({ fov: g.fov / k }); return; }
      this.look({ dist: d / k });
      this.look({ target: [g.target[0], 2 + (g.target[1] - 2) * g.dist / d, g.target[2]] });      // จอแนวตั้งวางจุดหมุนไว้ใต้ราง: ยิ่งใกล้ยิ่งเลื่อนขึ้นมาที่ตัวรถ
    }
    slide(px) {                                                 // เลื่อนไปตามแนวขบวน (จุดภาพบนจอ)
      const g = this.goal, r = Math.PI / 180;
      if (g.eye) return;
      const s = Math.cos(g.yaw * r), k = px * g.dist * Math.tan(g.fov * r / 2) * 2 / Math.max(1, this.c.clientHeight);
      this.auto = false; this.turned = true;
      const x = Math.max(this.box.lo[0], Math.min(this.box.hi[0], g.target[0] - k * (Math.abs(s) > .35 ? 1 / s : Math.sign(s || 1) / .35)));
      this.look({ target: [x, g.target[1], g.target[2] * .9] });
    }

    /* ---------- เมาส์ นิ้ว แป้นพิมพ์ ---------- */
    input() {
      const c = this.c, P = new Map();
      if (!c.hasAttribute('tabindex')) c.tabIndex = 0;
      this.full(false); c.style.cursor = 'grab';
      let pinch = 0, mid = 0, tap = null;
      const at = e => { const r = c.getBoundingClientRect(); return this.pick(e.clientX - r.left, e.clientY - r.top); };
      this.on(c, 'pointerdown', e => {
        if (e.button > 0 && e.pointerType === 'mouse' && e.button !== 2) return;
        P.set(e.pointerId, [e.clientX, e.clientY, e.clientX]); try { c.setPointerCapture(e.pointerId); } catch (x) { } c.style.cursor = 'grabbing';
        tap = P.size === 1 && e.button < 1 ? [e.clientX, e.clientY, Date.now()] : null;
        if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mid = (a[0] + b[0]) / 2; }
      });
      this.on(c, 'pointermove', e => {
        const p = P.get(e.pointerId);
        if (!p) { if (this.inside && !P.size) c.style.cursor = at(e) < 0 ? 'grab' : 'pointer'; return; }
        if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 8) tap = null;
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
      this.on(c, 'pointerup', e => { if (tap && P.has(e.pointerId) && Date.now() - tap[2] < 500) { const i = at(e); if (i >= 0) this.sit(i); } tap = null; up(e); }); this.on(c, 'pointercancel', e => { tap = null; up(e); });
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
    scenery() { return this.run >= 0 || this.inside; }
    roll(dt) {                                                  // ความเร็วรถ: ค่อย ๆ ออกตัวและค่อย ๆ หยุด คืนค่าว่ายังเคลื่อนที่อยู่หรือไม่
      const to = this.going && this.scenery() ? 16 : 0;
      this.speed += (to - this.speed) * (1 - Math.exp(-dt / (to ? 1.5 : .8)));
      if (!to && this.speed < .12) this.speed = 0;
      this.blur = this.speed * dt; this.trip += this.speed * dt * this.dir;
      return this.speed > 0 && this.onscreen;
    }

    tick() {
      if (this.raf) return;
      let last = 0, slow = 0, n = 0;
      const step = t => {
        this.raf = 0;
        const gap = last ? t - last : 16, dt = Math.min(120, gap), k = this.still ? 1 : 1 - Math.exp(-dt / 85), v = this.v, g = this.goal;
        if (this.drive) { this.busy = true; this.move(dt / 1000); this.busy = false; }
        const moving = this.roll(dt / 1000);
        if (gap > 250) { slow = 0; n = 0; } else if (last && ++n > 6) { slow += gap; if (n === 18) { if (slow / 12 > 36 && this.cap > 1) this.cap = Math.max(1, this.cap * .75); slow = 0; n = 6; } }     // เครื่องช้าลดความละเอียดให้เอง (ช่วงที่สลับไปแท็บอื่นไม่นับ)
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
        if (moving && !this.raf) this.raf = requestAnimationFrame(step);
        this.draw();
      };
      this.raf = requestAnimationFrame(step);
    }

    seen(it) { return !it.path.some(n => this.hidden[n]); }
    bound() {                                                   // กรอบรวมของชิ้นที่มองเห็น
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const it of this.items) if (this.seen(it)) for (let r = 0; r < 3; r++) { lo[r] = Math.min(lo[r], it.box.lo[r]); hi[r] = Math.max(hi[r], it.box.hi[r]); }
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
      const scene = this.scenery() && !v.fixed, asp = w / h, near = v.eye ? .06 : Math.max(.1, .5 * Math.hypot(...eye.map((x, i) => Math.max(0, this.box.lo[i] - x, x - this.box.hi[i])))), P = perspective(v.fov * r, asp, scene && !v.eye ? Math.max(.1, Math.min(near, .5 * (eye[1] + .55) / Math.sin(Math.min(1.5, (v.pitch + v.fov / 2) * r)))) : near, scene ? 4200 : v.dist + 260), VP = mul(P, lookAt(eye, aim));
      const bg = [1, 3, 5].map(i => parseInt(this.o.background.slice(i, i + 2), 16) / 255);
      gl.viewport(0, 0, w, h); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // เงานุ่มใต้ขบวน
      const b = this.box, B = [(b.lo[0] + b.hi[0]) / 2, 0, (b.hi[0] - b.lo[0]) / 2 - .3, 1.25];
      const px = 2 * Math.tan(v.fov * r / 2) / h;                // ขนาดจุดภาพต่อระยะ 1 ม.
      if (!scene) {                                             // ดูรอบคัน: มีแค่ตัวรถกับเงาจาง ๆ ใต้ล้อ ไม่มีราง หิน หรือหญ้า
      gl.useProgram(this.gnd.p); gl.enable(gl.BLEND); gl.depthMask(false);
      gl.uniformMatrix4fv(this.gnd.u.uV, false, VP); gl.uniform1f(this.gnd.u.uY, -.03);
      gl.uniform4f(this.gnd.u.uB, B[0], B[1], B[2], B[3]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true); gl.disable(gl.BLEND);
      }
      // ตัวรถ: ของทึบก่อน แล้วจึงกระจก
      const s = this.lit; gl.useProgram(s.p);
      const ly = (v.yaw + 38) * r, L = [Math.sin(ly) * .62, .72, Math.cos(ly) * .62], ll = Math.hypot(L[0], L[1], L[2]);
      gl.uniformMatrix4fv(s.u.uV, false, VP); gl.uniform3f(s.u.uE, eye[0], eye[1], eye[2]); gl.uniform3f(s.u.uL, L[0] / ll, L[1] / ll, L[2] / ll); gl.uniform4f(s.u.uB, B[0], B[1], B[2], B[3]); gl.uniform1f(s.u.uX, px); gl.uniform1f(s.u.uG, scene ? this.trip % 628.3185307 : 0);
      const inside = !!v.eye && !v.outside, open = Object.keys(this.hidden).some(k => this.hidden[k] && /_roof$/.test(k));
      for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
      for (const blend of [false, true]) {
        if (blend) { if (scene) { this.outdoors(VP, eye, aim, v.fov * r, asp, B, px); gl.useProgram(s.p); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); } gl.enable(gl.BLEND); gl.depthMask(false); }
        for (const it of blend && !inside ? this.items.slice().sort((a, b) => b.indoor - a.indoor) : this.items) {     // มองจากนอกรถ กระจกในตู้อยู่หลังกระจกหน้าต่าง
          if (it.b.blend !== blend || !this.seen(it)) continue;
          let m = it.m;
          if (it.slide) {                                       // บานเลื่อน: เปิดตามระยะที่เดินเข้าใกล้ · ดูทั้งขบวนจากนอกรถมองไม่เห็น ไม่ต้องวาด
            if (!this.inside && !this.open && !this.car) continue;
            const o = this.inside ? Math.max(0, Math.min(1, (1.9 - Math.abs(eye[0] - m[12])) / .8)) : 0;
            if (o) { m = m.slice(); m[14] += it.slide * o * o * (3 - 2 * o); }
          }
          gl.uniformMatrix4fv(s.u.uW, false, m);
          gl.uniform4f(s.u.uK, it.indoor ? 1 : 0, it.indoor ? (open ? .28 : 0) : 1, inside ? .16 : 1, inside ? 1 : open ? .92 : .50);
          gl.bindBuffer(gl.ARRAY_BUFFER, it.b.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.b.ib);
          gl.vertexAttribPointer(0, 3, gl.SHORT, false, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 8);
          gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 12); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 20, 16);
          gl.drawElements(gl.TRIANGLES, it.b.n, it.b.t, 0);
        }
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
      if (this.onframe) this.onframe();
    }

    outdoors(VP, eye, aim, fov, asp, B, px) {                   // ฟ้าและข้างทาง วาดหลังตัวรถ เฉพาะส่วนที่รถไม่บัง
      const gl = this.gl, mod = (a, n) => ((a % n) + n) % n;
      if (!this.land) {                                         // สร้างครั้งแรกที่ใช้
        const L = this.land = roadside();
        L.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, L.vb); gl.bufferData(gl.ARRAY_BUFFER, L.raw, gl.STATIC_DRAW);
        L.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, L.ix, gl.STATIC_DRAW);
      }
      const L = this.land, s = this.way, far = Math.hypot(eye[0] - Math.max(this.box.lo[0], Math.min(this.box.hi[0], eye[0])), eye[2]), fog = Math.max(430, far * 2.4), reach = Math.max(2, Math.ceil((Math.abs(eye[0]) + fog * 1.7) / L.span));
      gl.useProgram(s.p); gl.disableVertexAttribArray(3);
      gl.uniformMatrix4fv(s.u.uV, false, VP); gl.uniform3f(s.u.uE, eye[0], eye[1], eye[2]); gl.uniform3f(s.u.uO, mod(this.trip, 2400), Math.max(.004, this.blur || 0), fog); gl.uniform4f(s.u.uB, B[0], B[1], B[2], B[3]); gl.uniform1f(s.u.uX, px); gl.uniform3f(s.u.S, .4208, .7815, .4609 * Math.max(-1, Math.min(1, Math.cos(this.v.yaw * Math.PI / 180) * 4)));
      gl.bindBuffer(gl.ARRAY_BUFFER, L.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ib);
      gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 8); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12);
      const part = (i, x, grow, k) => { gl.uniform3f(s.u.uT, x, grow, k); gl.drawElements(gl.TRIANGLES, L.parts[i].n, gl.UNSIGNED_SHORT, L.parts[i].at * 2); };
      const shift = mod(this.trip, L.span), side = q => { const t = Math.max(0, Math.min(1, (eye[2] * q - 3.5) / 1.6)); return 1 - t * t * (3 - 2 * t); };      // กล้องอยู่ฝั่งไหน ของฝั่งนั้นยุบลง ไม่บังรถ
      const up = [0, side(1), side(-1)];
      for (let k = -reach; k <= reach; k++) {
        const x = k * L.span - shift;
        if (Math.abs(x - eye[0]) - L.span / 2 > fog * 1.8) continue;
        part(0, k * L.span, 1, .01);                            // คันทางและรางยาวเท่ากันตลอด ไม่ต้องเลื่อน
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);                 // ขอบใบไม้เนียนตามจุดย่อยของการลบรอยหยัก
        for (const i of [1, 2]) if (up[i] > .01) part(i, x, up[i], .01);
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      gl.uniform3f(s.u.uT, 0, 1, .1); gl.drawElements(gl.TRIANGLES, L.parts[3].n, gl.UNSIGNED_SHORT, L.parts[3].at * 2);
      const f = aim.map((q, i) => q - eye[i]), l = Math.hypot(...f), F = f.map(q => q / l), h = Math.hypot(F[0], F[2]) || 1, R = [-F[2] / h, 0, F[0] / h], U = [-R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1]], t = Math.tan(fov / 2);
      const y = this.sky; gl.useProgram(y.p); gl.depthFunc(gl.LEQUAL);
      gl.uniform3f(y.u.uF, F[0], F[1], F[2]); gl.uniform3f(y.u.uR, R[0] * t * asp, 0, R[2] * t * asp); gl.uniform3f(y.u.uU, U[0] * t, U[1] * t, U[2] * t); gl.uniform3f(y.u.uO, this.trip * .042, this.trip * .0006, this.trip * .0008);
      for (let i = 1; i < 3; i++) gl.disableVertexAttribArray(i);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthFunc(gl.LESS);
    }
  }
  window.TrainViewer = TrainViewer;
})();
