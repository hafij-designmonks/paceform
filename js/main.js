/* Paceform · DRIBB-1261 · final
   One motion language for every section:
   – Lenis smooth scroll (21tsi / Prägen / Matteron all run it)
   – movement on expo-out (.19,1,.22,1), fades linear
   – images arrive out of focus and sharpen (21tsi), words rise from a mask, leave as blur
   – drawings draw, then the real object fades through (Prägen)
   – pinned chapters step on scroll with a hairline progress (21tsi hero, Institute of Health) */

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=t=>t===1?1:1-Math.pow(2,-10*t);               // expo-out, same curve as the CSS
const seg=(p,a,b)=>clamp((p-a)/(b-a));
const VH=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vh'))||810;

/* ---------- templates: button, arrow, logo ---------- */
$$('[data-btn]').forEach(e=>e.prepend($('#btn').content.cloneNode(true)));
$$('[data-arr]').forEach(e=>e.replaceWith($('#arr').content.cloneNode(true)));
$$('[data-logo]').forEach(e=>e.prepend($('#logo').content.cloneNode(true)));
const playBtn=b=>{if(b.classList.contains('play'))return;b.classList.add('play');setTimeout(()=>b.classList.add('done'),1700)};

/* ---------- split words into masked spans ---------- */
$$('.split').forEach(el=>{let i=0;const wrap=n=>[...n.childNodes].forEach(c=>{
  if(c.nodeType===3){const f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(p=>{if(!p)return;
    if(/^\s+$/.test(p)){f.append(' ');return}const m=document.createElement('span');m.className='wm';const w=document.createElement('span');w.className='w';w.textContent=p;w.style.transitionDelay=(i++*40)+'ms';m.append(w);f.append(m)});c.replaceWith(f)}
  else if(c.nodeType===1&&c.tagName!=='BR')wrap(c)});wrap(el)});

/* ---------- stepped chapters: previous blurs out, next rises in ---------- */
function stepper(units){const st={cur:null};
  const parts=u=>u.matches('.split,.rise')?[u]:$$('.split,.rise',u);
  return i=>{if(st.cur===i)return;const prev=st.cur;st.cur=i;
    if(prev!==null){const p=units[prev];parts(p).forEach(x=>x.classList.add('out'));
      setTimeout(()=>{if(st.cur!==prev)parts(p).forEach(x=>{x.classList.add('reset');x.classList.remove('in','out');void x.offsetWidth;x.classList.remove('reset')})},620)}
    const n=units[i];parts(n).forEach(x=>x.classList.remove('out'));
    setTimeout(()=>{if(st.cur===i)parts(n).forEach(x=>x.classList.add('in'))},prev===null?0:300)}}

/* ---------- reveal on enter ---------- */
const manual=el=>el.closest('#hero')||el.closest('#load')||el.matches('[data-step]')||el.closest('[data-step]')||el.closest('#act');
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const el=e.target;io.unobserve(el);
  if(el.matches('section'))el.classList.add('in');else el.classList.add('in');
  if(el.matches('[data-btn]'))setTimeout(()=>playBtn(el),300);
  if(el.matches('#plan'))countUp(el)}),{threshold:.25});
$$('.rise,.split,.hl,#programs .row,#plan,#start,[data-btn]').forEach(el=>{if(!manual(el))io.observe(el)});

function countUp(root){$$('.cnt',root).forEach((el,i)=>{const to=+el.dataset.to,t0=performance.now()+300+i*60;
  (function f(t){const p=clamp((t-t0)/1400);el.textContent=Math.round(to*ease(p));if(p<1)requestAnimationFrame(f)})(t0)})}

/* ---------- Lenis ---------- */
const lenis=new Lenis({lerp:.07,wheelMultiplier:.85});
const scrollers=[];
lenis.on('scroll',()=>scrollers.forEach(f=>f()));
(function raf(t){lenis.raf(t);requestAnimationFrame(raf)})(0);
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const id=a.getAttribute('href');if(id.length<2)return;const t=$(id);if(!t)return;e.preventDefault();lenis.scrollTo(t,{duration:1.6,easing:ease})}));
// progress through a pinned section, 0 → 1
function prog(sec){const r=sec.getBoundingClientRect(),s=$('.stick',sec).getBoundingClientRect().height||1;return clamp(-r.top/(r.height-s))}
function onScreen(el){const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}

/* ---------- WebGL helpers ---------- */
function glProgram(gl,fs){
  const vs=`attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0,1);}`;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
  const bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);return pr}
function glTex(gl){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(([a,b])=>gl.texParameteri(gl.TEXTURE_2D,a,b));return t}
function cover(iw,ih,cw,ch,px=.5,py=.5){const ia=iw/ih,sa=cw/ch;let sx=1,sy=1;if(ia>sa)sx=sa/ia;else sy=ia/sa;return [(1-sx)*px,(1-sy)*py,sx,sy]}
function sizeCanvas(cv){const h=Math.round(VH());if(cv.height!==h){cv.width=1440;cv.height=h}return h}

/* cursor trail: a soft wet-glass smear the shader bends the image with (21tsi) */
function makeTrail(scr){const c=document.createElement('canvas');c.width=320;c.height=180;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,320,180);
  let hover=false,tx=160,ty=90,px=null,py=null;
  scr.addEventListener('mousemove',e=>{const r=scr.getBoundingClientRect();tx=(e.clientX-r.left)/r.width*320;ty=(e.clientY-r.top)/r.height*180;hover=true});
  scr.addEventListener('mouseleave',()=>hover=false);
  return{canvas:c,step(t){if(!hover){const T=t/1000;tx=170+Math.sin(T*.5)*110;ty=90+Math.sin(T*.9)*50}
    if(px===null){px=tx;py=ty}const nx=px+(tx-px)*.22,ny=py+(ty-py)*.22,sp=Math.hypot(nx-px,ny-py);
    x.globalCompositeOperation='source-over';x.fillStyle='rgba(0,0,0,.05)';x.fillRect(0,0,320,180);
    const R=10+Math.min(sp*1.4,18),n=Math.max(1,Math.ceil(sp/2));
    for(let i=0;i<=n;i++){const a=px+(nx-px)*i/n,b=py+(ny-py)*i/n,g=x.createRadialGradient(a,b,0,a,b,R);g.addColorStop(0,`rgba(255,255,255,${.16+Math.min(sp*.04,.34)})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(a,b,R,0,7);x.fill()}
    px=nx;py=ny}}}

/* ============================================================
   1 · HERO — focus pull, liquid cursor, stepped headline
   ============================================================ */
(function(){const sec=$('#hero'),stk=$('.stick',sec),cv=$('#heroGL'),gl=cv.getContext('webgl');if(!gl)return;
  // photo is anchored so the neck joint (891,450 in the 1440x810 image frame) sits on the ring at mid-screen
  const pr=glProgram(gl,`precision mediump float;varying vec2 v;uniform sampler2D img,tr,msk;uniform float zoom,H;
    vec2 IMG(vec2 p){float Z=max(1.13,H/720.)*zoom;return (vec2(891.,450.)+(p-vec2(891.,H*.5))/Z)/vec2(1440.,810.);}
    vec2 PAD(vec2 d){return (d+vec2(.2))/1.4;}
    void main(){float e=1./160.;float l=texture2D(tr,v-vec2(e,0)).r,r=texture2D(tr,v+vec2(e,0)).r,t=texture2D(tr,v-vec2(0,e)).r,b=texture2D(tr,v+vec2(0,e)).r,c=texture2D(tr,v).r;
    vec2 g=vec2(r-l,b-t);vec2 p=vec2(v.x*1440.,v.y*H);vec2 d=IMG(p);vec2 uv=clamp(PAD(d-g*.17),0.,1.);
    vec2 ch=g*.0204+vec2(c*.0102,0.);vec3 col;col.r=texture2D(img,uv+ch).r;col.g=texture2D(img,uv).g;col.b=texture2D(img,uv-ch).b;
    float bw=smoothstep(.02,.35,c)*.85;if(bw>.001){vec3 bs=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.785;vec2 o=vec2(cos(a),sin(a)*1.78)*.0153;bs.r+=texture2D(img,uv+o+ch).r;bs.g+=texture2D(img,uv+o).g;bs.b+=texture2D(img,uv+o-ch).b;}col=mix(col,bs/8.,bw);}
    vec2 mp=(vec2(891.,405.)+(d*vec2(1440.,810.)-vec2(891.,450.))*1.13)/vec2(1440.,810.);vec3 mk=texture2D(msk,mp).rgb;
    float lum=dot(col,vec3(.299,.587,.114));float hi=smoothstep(.04,.3,lum)*(1.-smoothstep(.62,.9,lum));
    vec3 iri=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+lum*2.4+mp.x*1.3+mp.y*.7));col=1.-(1.-col)*(1.-iri*mk.r*hi*2.1);
    vec3 grn=mix(iri,vec3(.184,.973,.322),.72);col=1.-(1.-col)*(1.-grn*mk.g*smoothstep(.16,.5,lum)*.88);
    col+=c*.05;gl_FragColor=vec4(col,1.);}`);
  const U=n=>gl.getUniformLocation(pr,n);gl.activeTexture(gl.TEXTURE0);const tI=glTex(gl);gl.activeTexture(gl.TEXTURE1);const tT=glTex(gl);gl.uniform1i(U('img'),0);gl.uniform1i(U('tr'),1);gl.uniform1i(U('msk'),2);
  // static sheen mask (shirt folds only): painted once, never animated
  const sc=document.createElement('canvas');sc.width=320;sc.height=180;const sx=sc.getContext('2d');sx.fillStyle='#000';sx.fillRect(0,0,320,180);sx.globalCompositeOperation='lighter';
  [[[770,528],[900,566],[1040,526],11,.5,'r'],[[1090,540],[1130,660],[1120,800],20,.5,'r']].forEach(([a,b,e,r0,al,ch])=>{const rgb=ch==='g'?'0,255,0':'255,0,0';
    for(let k=0;k<=60;k++){const u=k/60,q=1-u,X=(q*q*a[0]+2*q*u*b[0]+u*u*e[0])/4.5,Y=(q*q*a[1]+2*q*u*b[1]+u*u*e[1])/4.5,R=r0*(.6+.4*Math.sin(u*Math.PI));
      const g=sx.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,`rgba(${rgb},${al*.12})`);g.addColorStop(1,`rgba(${rgb},0)`);sx.fillStyle=g;sx.beginPath();sx.arc(X,Y,R,0,7);sx.fill()}});
  gl.activeTexture(gl.TEXTURE2);glTex(gl);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,sc);
  // cursor smear: only follows a real cursor; strength grows with speed, so a resting cursor leaves nothing
  const tc=document.createElement('canvas');tc.width=320;tc.height=180;const x=tc.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,320,180);
  let hover=false,tx=0,ty=0,px=null,py=null;
  stk.addEventListener('mousemove',e=>{const r=stk.getBoundingClientRect();tx=(e.clientX-r.left)/r.width*320;ty=(e.clientY-r.top)/r.height*180;hover=true});
  stk.addEventListener('mouseleave',()=>{hover=false;px=null});
  function trail(){x.fillStyle='rgba(0,0,0,.05)';x.fillRect(0,0,320,180);if(!hover)return;
    if(px===null){px=tx;py=ty}const nx=px+(tx-px)*.22,ny=py+(ty-py)*.22,sp=Math.hypot(nx-px,ny-py),R=(10+Math.min(sp*1.4,18))*1.45,n=Math.max(1,Math.ceil(sp/2));
    for(let i=0;i<=n;i++){const a=px+(nx-px)*i/n,b=py+(ny-py)*i/n,g=x.createRadialGradient(a,b,0,a,b,R);g.addColorStop(0,`rgba(255,255,255,${.015+Math.min(sp*.06,.4)})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(a,b,R,0,7);x.fill()}px=nx;py=ny}
  const img=new Image();img.src='img/hero-man-pad.jpg';let ok=false,t0=0,sz=.8;
  img.onload=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tI);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);ok=true;t0=performance.now();intro()};
  (function f(t){requestAnimationFrame(f);if(!ok||!onScreen(sec))return;const h=sizeCanvas(cv);trail();
    gl.uniform1f(U('zoom'),(1.06-.06*Math.min(1,(t-t0)/9000))*sz);gl.uniform1f(U('H'),h);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,tc);gl.viewport(0,0,1440,h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)})(0);
  const steps=$$('[data-step]',sec),show=stepper(steps),rest=$$('.hchip,.cl .hl,.com,.under .rise,.tbl',sec);let started=false;
  function intro(){requestAnimationFrame(()=>sec.classList.add('ready'));
    setTimeout(()=>$('#nav').classList.add('in'),500);
    setTimeout(()=>{started=true;show(0)},900);
    setTimeout(()=>rest.forEach((e,i)=>setTimeout(()=>e.classList.add('in'),i*90)),1200);
    setTimeout(()=>playBtn($('.under .pbtn',sec)),1900)}
  scrollers.push(()=>{const p=clamp(prog(sec)*1.5),q=p*p*(3-2*p);sz=.8+.2*q;if(!started)return;const i=Math.min(2,Math.floor(p*3.2));show(i)});
})();

/* ============================================================
   2 · LOAD — entrance is scrubbed by scroll, starting once the hero is finished:
   darkness fades in over the hero → outline loads (nothing else) → divider opens from the centre,
   dimension lines draw one by one → copy and button rise → glass photo → a short dead hold, then Plan.
   ============================================================ */
(function(){const sec=$('#load'),svg=$('#dims'),NS='http://www.w3.org/2000/svg',line=$('.line',sec),photo=$('.photo',sec),
    dark=$('.dark',sec),ax=$$('.axis i',sec),cta=$('.cta',sec),words=$$('.stmt .w',sec),tag=$('.tag',sec),rd=$('.readout',sec),para=$('.para',sec);
  let parts=[];
  function build(){svg.innerHTML='';parts=[];const T=VH()*.5-250,L=510,s=420/1024,X=v=>L+v*s,Y=v=>T+v*s;
    const P=(d,txt,tx,ty,anchor='middle',rot=0)=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);svg.append(p);const len=p.getTotalLength();p.style.strokeDasharray=len;p.style.strokeDashoffset=len;
      const t=document.createElementNS(NS,'text');t.textContent=txt;t.setAttribute('x',tx);t.setAttribute('y',ty);t.setAttribute('text-anchor',anchor);if(rot)t.setAttribute('transform',`rotate(${rot} ${tx} ${ty})`);t.style.opacity=0;svg.append(t);parts.push({p,t,len})};
    P(`M${X(507)} ${Y(330)}V${Y(912)}M${X(140)} ${Y(640)}H${X(812)}`,'',0,0);   // centre crosshair first
    const by=Y(935);P(`M${X(235)} ${by-8}v16M${X(235)} ${by}H${X(780)}M${X(780)} ${by-8}v16`,'Ø 224 mm',(X(235)+X(780))/2,by+28);
    const rx=X(840);P(`M${rx-8} ${Y(112)}h16M${rx} ${Y(112)}V${Y(905)}M${rx-8} ${Y(905)}h16`,'H 330 mm',rx+24,Y(262),'middle',90);
    P(`M${X(268)} ${Y(190)}L${X(150)} ${Y(80)}H${X(40)}`,'R 38',X(40),Y(80)-12,'start');
    P(`M${X(660)} ${Y(640)}L${X(980)} ${Y(740)}H${X(1110)}`,'Load 16 kg',X(1110)+12,Y(740)+5,'start')}
  build();addEventListener('resize',build);
  const fps=$('#loadFps');setInterval(()=>{fps.textContent=58+Math.round(Math.random()*2)},700);
  const IO=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,SM=t=>t*t*(3-2*t);
  const T={dark:[.6,2.6],load:[2.6,4.8],lines:5.0,text:6.4,end:9.4};       // storyboard timeline (options/load-reveal-storyboard.html)
  // scroll (screens past the hero) → storyboard time; the whole reveal is done before the glass, the glass before the hold
  const K=[[0,.6],[.8,2.6],[.9,2.6],[1.7,4.8],[1.75,5],[2.25,6.4],[2.95,9.4]],GL=[2.95,3.6],LEN=3.75;   // 3.6 → 3.75 = dead hold
  const toT=x=>{if(x<=0)return 0;for(let i=1;i<K.length;i++)if(x<=K[i][0]){const[a,b]=K[i-1],[c,d]=K[i];return b+(d-b)*(x-a)/(c-a)}return 99};
  const rise=(el,t,a,dy=32)=>{el.style.opacity=seg(t,a,a+.8);el.style.transform=`translateY(${dy*(1-ease(seg(t,a,a+1.4)))}px)`;el.style.filter=`blur(${10*(1-seg(t,a,a+1))}px)`};
  const ell=$('ellipse',cta),tk=$('.tk',cta);
  function btn(t){if(t>=T.end){if(!cta.classList.contains('drawn')){ell.removeAttribute('style');tk.removeAttribute('style');cta.classList.add('play','drawn','done')}return}
    if(cta.classList.contains('drawn'))cta.classList.remove('play','drawn','done');
    const d=seg(t,T.text+1.1,T.text+2.3);ell.style.strokeDashoffset=480*(1-ease(d));
    tk.style.opacity=seg(t,T.text+2.55,T.text+2.8)}
  function render(t,p){
    dark.style.opacity=SM(seg(t,...T.dark));                               // opaque by 0.8 screens, before the hero unpins at 1
    const q=seg(t,...T.load);line.style.setProperty('--a',IO(q)*360+'deg');
    const v=ease(seg(t,T.lines,T.lines+1.4));ax.forEach(i=>i.style.transform=`scaleX(${v})`);
    parts.forEach((o,i)=>{const a=T.lines+.15+i*.14;o.p.style.strokeDashoffset=o.len*(1-ease(seg(t,a,a+1.2)));o.t.style.opacity=seg(t,a+.5,a+1.1)});
    rise(tag,t,T.text);rise(rd,t,T.text+.08);words.forEach((w,i)=>rise(w,t,T.text+.2+i*.04,13));rise(para,t,T.text+.6);rise(cta,t,T.text+.85);btn(t);
    // glass photo after the copy is in
    const f=seg(p,...GL);photo.style.opacity=f;photo.style.filter=`blur(${18*(1-ease(f))}px)`;photo.style.transform=`scale(${1.04-.04*ease(f)})`;
    line.style.opacity=SM(seg(t,T.load[0],T.load[0]+.5))*(1-.75*f);svg.style.opacity=1-.55*seg(p,3.3,GL[1])}
  const upd=()=>{if(!onScreen(sec))return;const x=prog(sec)*LEN;render(toT(x),x)};
  scrollers.push(upd);upd();
})();

/* ============================================================
   3 · PLAN — tabs filter the glass board
   ============================================================ */
(function(){const sec=$('#plan');const tabs=$$('#tabs button');
  const apply=f=>{tabs.forEach(b=>b.classList.toggle('on',b.dataset.f===f));
    $$('#pcards [data-f]',sec).forEach(el=>el.classList.toggle('dim',f!=='all'&&el.dataset.f!==f))};
  tabs.forEach(b=>b.addEventListener('click',()=>apply(b.dataset.f)));
  const cards=$('#pcards'),box=$('.pright',sec);let dist=0;
  const size=()=>{dist=Math.max(0,cards.scrollWidth-box.clientWidth);sec.style.height=(VH()*3+dist*1.4)+'px'};
  size();addEventListener('resize',size);addEventListener('load',size);
  scrollers.push(()=>{const z=innerWidth/1440,q=clamp(-sec.getBoundingClientRect().top/(dist*1.4*z||1));cards.style.transform=`translateX(${-dist*q}px)`});
})();

/* ============================================================
   4 · COACH — liquid image change + joint read-outs
   ============================================================ */
(function(){const sec=$('#coach'),cv=$('#coachGL'),gl=cv.getContext('webgl');if(!gl)return;
  const FS=`precision mediump float;varying vec2 v;uniform sampler2D A,B;uniform vec4 cA,cB;uniform float mixv,sm,time;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
  vec3 S(sampler2D t,vec4 c,vec2 uv){uv=clamp(uv,0.,1.);return texture2D(t,c.xy+uv*c.zw).rgb;}
  vec3 G(sampler2D t,vec4 c,vec2 uv,float s){float st=(n(vec2(uv.y*14.,time*.25))-.5)*.8+(n(vec2(uv.y*80.,time*.6+3.))-.5)*.5;vec2 o=vec2(st*s*.07,0.);vec3 col=vec3(0.);
    for(int i=0;i<7;i++){float k=float(i)/6.-.5;vec2 q=uv+o+vec2(k*s*.035,0.);float ch=s*.006;col.r+=S(t,c,q+vec2(ch,0.)).r;col.g+=S(t,c,q).g;col.b+=S(t,c,q-vec2(ch,0.)).b;}return col/7.;}
  void main(){vec3 col=G(A,cA,v,sm);if(mixv>.001){vec3 c1=G(B,cB,v,sm);float th=n(vec2(v.x*2.,v.y*10.)+time*.1)*.55+v.x*.45;float m=smoothstep(th-.12,th+.12,mixv*1.3-.15);col=mix(col,c1,m);}gl_FragColor=vec4(col,1.);}`;
  const pr=glProgram(gl,FS),U=n=>gl.getUniformLocation(pr,n);gl.uniform1i(U('A'),0);gl.uniform1i(U('B'),1);
  const srcs=['img/focus-1.jpg','img/focus-2.jpg','img/focus-3.jpg'],tex=[],ims=[];let loaded=0;
  srcs.forEach((s,i)=>{tex[i]=glTex(gl);const im=new Image();im.src=s;ims[i]=im;im.onload=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);loaded++}});
  // joints in 1024² image space
  const J=[[[790,330,'Shoulder','load 22%'],[500,430,'Knee','92°'],[700,700,'Calf','load 61%']],
           [[616,420,'Core','stable'],[496,600,'Knee drive','118°'],[856,600,'Arm','84°']],
           [[652,370,'Breathing','6 / min'],[572,720,'Knee','168°'],[892,660,'Hamstring','34°']]];
  const svg=$('#marks'),NS='http://www.w3.org/2000/svg';const groups=[];
  function build(){svg.innerHTML='';groups.length=0;const h=VH(),sc=1440/1024,oy=(1440-h)*.5;
    J.forEach(js=>{const g=document.createElementNS(NS,'g');const pts=js.map(([x,y])=>[x*sc,y*sc-oy]);
      const pl=document.createElementNS(NS,'path');pl.setAttribute('d','M'+pts.map(p=>p.join(' ')).join('L'));g.append(pl);
      pts.forEach(([x,y],k)=>{const m=document.createElementNS(NS,'path');m.setAttribute('class','x');m.setAttribute('d',`M${x-8} ${y}h16M${x} ${y-8}v16`);g.append(m);
        const t1=document.createElementNS(NS,'text');t1.setAttribute('x',x+16);t1.setAttribute('y',y-6);t1.setAttribute('class','k');t1.textContent=js[k][2];
        const t2=document.createElementNS(NS,'text');t2.setAttribute('x',x+16);t2.setAttribute('y',y+14);t2.textContent=js[k][3];g.append(t1,t2)});
      svg.append(g);groups.push({g,pl})})}
  build();addEventListener('resize',build);
  const st={a:0,b:0,mix:0,sm:0,t0:0,anim:false};let cur=-1;
  const show=stepper($$('#act>div')),btns=$$('#clist button');
  function go(i){if(i===cur)return;const first=cur<0;cur=i;show(i);btns.forEach((b,k)=>b.classList.toggle('on',k===i));
    groups.forEach((o,k)=>{o.g.classList.toggle('on',k===i);if(k===i){const len=o.pl.getTotalLength();o.pl.style.transition='none';o.pl.style.strokeDasharray=len;o.pl.style.strokeDashoffset=len;void o.pl.getBoundingClientRect();o.pl.style.transition='stroke-dashoffset 1.4s cubic-bezier(.19,1,.22,1) .5s';o.pl.style.strokeDashoffset=0}});
    if(first){st.a=st.b=i;return}st.b=i;st.t0=performance.now();st.anim=true}
  btns.forEach((b,k)=>b.addEventListener('click',()=>{const r=sec.getBoundingClientRect(),ih=innerHeight,y=scrollY+r.top+ih+(r.height-2*ih)*((k+.5)/3);lenis.scrollTo(y,{duration:1.4,easing:ease})}));
  const stk=$('.stick',sec);
  let entered=false;
  scrollers.push(()=>{const r=sec.getBoundingClientRect(),ih=innerHeight,top=r.top;
    const f=clamp(-top/ih),fe=f*f*(3-2*f);  // smoothstep: calm in, calm out
    stk.style.opacity=fe.toFixed(3);stk.style.filter=fe>=.999?'none':`blur(${((1-fe)*18).toFixed(1)}px)`;stk.style.transform=fe>=.999?'none':`scale(${(1.04-.04*fe).toFixed(4)})`;
    const p=clamp((-top-ih)/(r.height-2*ih));
    if(!entered&&top<-ih*.7){entered=true;$$('.ttl',sec).forEach(e=>e.classList.add('in'))}
    if(!entered)return;const i=Math.min(2,Math.floor(p*3));go(i);btns.forEach((b,k)=>$('i',b).style.transform=`scaleX(${clamp(p*3-k)})`)});
  (function f(t){requestAnimationFrame(f);if(loaded<3||!onScreen(sec))return;const h=sizeCanvas(cv);
    if(st.anim){const q=clamp((t-st.t0)/1300);st.mix=ease(q);st.sm=Math.sin(q*Math.PI)*.55;if(q>=1){st.anim=false;st.a=st.b;st.mix=0;st.sm=0}}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex[st.a]);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex[st.b]);
    gl.uniform4f(U('cA'),...cover(1024,1024,1440,h,.5,.5));gl.uniform4f(U('cB'),...cover(1024,1024,1440,h,.5,.5));
    gl.uniform1f(U('mixv'),st.mix);gl.uniform1f(U('sm'),st.sm);gl.uniform1f(U('time'),(t/1000)%500);gl.viewport(0,0,1440,h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)})(0);
})();

/* ============================================================
   5 · PROGRAMS — dotted globe of athletes training now
   ============================================================ */
(function(){const cv=$('#globe'),x=cv.getContext('2d'),W=1200,R=470,N=2600,pts=[];
  for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;pts.push([Math.cos(a)*r,y,Math.sin(a)*r])}
  const ll=(la,lo)=>{la*=Math.PI/180;lo*=Math.PI/180;return[Math.cos(la)*Math.sin(lo),-Math.sin(la),Math.cos(la)*Math.cos(lo)]};
  const cities=[[51.5,-.1],[40.7,-74],[34,-118],[48.9,2.3],[52.5,13.4],[35.7,139.7],[-33.9,151.2],[1.3,103.8],[19.4,-99.1],[-23.5,-46.6],[55.8,37.6],[25.2,55.3],[6.5,3.4],[-1.3,36.8],[59.3,18.1],[41.4,2.2],[37.6,127],[28.6,77.2],[-34.6,-58.4],[43.7,-79.4],[60.2,24.9],[30,31.2],[13.8,100.5],[-26.2,28]].map(c=>ll(...c));
  let ry=0,rx=-.32,drag=null,vel=.0016;
  cv.addEventListener('pointerdown',e=>{drag=[e.clientX,ry];cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});
  cv.addEventListener('pointermove',e=>{if(drag){const d=(e.clientX-drag[0])/300;ry=drag[1]+d}});
  cv.addEventListener('pointerup',()=>{drag=null;cv.style.cursor='grab'});
  const rot=([a,b,c])=>{const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx);let X=a*cy+c*sy,Z=-a*sy+c*cy,Y=b*cx-Z*sx;Z=b*sx+Z*cx;return[X,Y,Z]};
  (function f(t){requestAnimationFrame(f);if(!onScreen(cv))return;if(!drag)ry+=vel;x.clearRect(0,0,W,W);
    // halo: a faint, tight glow just outside the sphere's edge
    const hl=x.createRadialGradient(W/2,W/2,R*.96,W/2,W/2,R*1.08);hl.addColorStop(0,'rgba(255,255,255,.05)');hl.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=hl;x.beginPath();x.arc(W/2,W/2,R*1.08,0,7);x.fill();
    // body: key light from the upper left, falling into shade at the lower right (no outline)
    const g=x.createRadialGradient(W/2-R*.38,W/2-R*.42,0,W/2,W/2,R);g.addColorStop(0,'rgba(255,255,255,.2)');g.addColorStop(.6,'rgba(255,255,255,.07)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(W/2,W/2,R,0,7);x.fill();
    const sh=x.createRadialGradient(W/2+R*.42,W/2+R*.46,R*.1,W/2+R*.2,W/2+R*.24,R*1.05);sh.addColorStop(0,'rgba(0,0,0,.22)');sh.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=sh;x.beginPath();x.arc(W/2,W/2,R,0,7);x.fill();
    const Lx=-.48,Ly=-.52,Lz=.71;
    for(const p of pts){const [X,Y,Z]=rot(p);
      if(Z<0){x.fillStyle='rgba(255,255,255,.1)';x.fillRect(W/2+X*R-.9,W/2+Y*R-.9,1.8,1.8);continue}
      const lit=Math.max(0,X*Lx+Y*Ly+Z*Lz),a=Math.min(1,(.42+.58*(.5+.5*lit))*(.6+.4*Z));x.fillStyle=`rgba(255,255,255,${a.toFixed(3)})`;const s=1.8+3.2*Z;x.fillRect(W/2+X*R-s/2,W/2+Y*R-s/2,s,s)}
    cities.forEach((c,i)=>{const [X,Y,Z]=rot(c);if(Z<0)return;const cx=W/2+X*R,cy=W/2+Y*R;x.fillStyle='#2FF852';x.beginPath();x.arc(cx,cy,4+3*Z,0,7);x.fill();
      const ph=((t/1000+i*.37)%2.4)/2.4;x.strokeStyle=`rgba(47,248,82,${(1-ph)*.7*Z})`;x.lineWidth=1.5;x.beginPath();x.arc(cx,cy,6+ph*30,0,7);x.stroke()})})(0);
  const n=$('#liveN');let v=20418;setInterval(()=>{v+=Math.round(Math.random()*7-2);n.textContent=v.toLocaleString('en-US')},1200);
  // nav over the light half
  const sec=$('#programs');scrollers.push(()=>{const r=sec.getBoundingClientRect();$('#nav').classList.toggle('sp',r.top<40&&r.bottom>40)});
})();

/* ============================================================
   6 · WHY — pinned statements over a slow 3D particle field
   ============================================================ */
(function(){const sec=$('#why'),bg=$('#whyBg'),cv=$('#dust'),x=cv.getContext('2d');
  const show=stepper($$('[data-step]',sec));let on=false,mx=0,my=0;
  sec.addEventListener('mousemove',e=>{const r=sec.getBoundingClientRect();mx=(e.clientX-r.left)/r.width-.5;my=(e.clientY-r.top)/r.height-.5});
  const P=Array.from({length:180},()=>({x:Math.random()*1440,y:Math.random()*900,z:Math.random(),s:Math.random()}));
  scrollers.push(()=>{const p=prog(sec),r=sec.getBoundingClientRect();if(!on&&r.top<innerHeight*.3){on=true}if(!on)return;
    const i=Math.min(2,Math.floor(p*3));show(i);$('#whyN').textContent=i+1;$('#whyBar').style.transform=`scaleX(${p})`});
  let sx=0,sy=0;(function f(t){requestAnimationFrame(f);if(!onScreen(sec))return;const h=sizeCanvas(cv);sx+=(mx-sx)*.05;sy+=(my-sy)*.05;
    const p=prog(sec);bg.style.transform=`translate(${-sx*30}px,${-sy*20}px) scale(${1.12-p*.08})`;
    x.clearRect(0,0,1440,h);for(const q of P){q.y-=(.15+q.z*.5);if(q.y<-20){q.y=h+20;q.x=Math.random()*1440}
      const px=q.x+sx*80*(q.z+.2),py=q.y+sy*50*(q.z+.2),r=1+q.z*q.z*9,a=q.z>.8?.08:.22+.3*q.s;
      const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,7);x.fill()}})(0);
})();

/* ============================================================
   7 · SESSION — timeline player, playhead walks the blocks
   ============================================================ */
(function(){const ruler=$('#ruler'),ph=$('#ph'),sel=$('#sel'),tiles=$$('#tiles .tile'),W=()=>ruler.clientWidth;
  const D=[8,14,12,10,6],T=50,start=D.map((d,i)=>D.slice(0,i).reduce((a,b)=>a+b,0)),HR=[118,134,168,176,112];
  for(let m=0;m<=T;m++){const tk=document.createElement('div');tk.className='tk';tk.style.left=(m/T*100)+'%';if(m%10===0){tk.style.height='0'}ruler.append(tk);
    if(m%10===0){const lb=document.createElement('div');lb.className='lab';lb.textContent=m+'m';lb.style.left=(m/T*100)+'%';if(m===0)lb.style.transform='none';if(m===T)lb.style.transform='translateX(-100%)';ruler.append(lb)}}
  let t=0,playing=true,last=0,cur=-1;const pp=$('#pp');
  const pauseI=pp.innerHTML,playI='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>';
  pp.addEventListener('click',()=>{playing=!playing;pp.innerHTML=playing?pauseI:playI});
  tiles.forEach((el,i)=>el.addEventListener('click',()=>{t=start[i]+.01}));
  const fmt=m=>{const s=Math.floor(m*60);return`00:${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`};
  (function f(now){requestAnimationFrame(f);const dt=Math.min(.1,(now-last)/1000);last=now;if(!onScreen(ruler))return;if(playing)t=(t+dt*.9)%T;
    ph.style.left=(t/T*100)+'%';$('#tNow').textContent=fmt(t);
    let i=0;while(i<4&&t>=start[i+1])i++;
    if(i!==cur){cur=i;tiles.forEach((e,k)=>e.classList.toggle('on',k===i));sel.style.left=(start[i]/T*100)+'%';sel.style.width=(D[i]/T*100)+'%'}
    $('#hr').textContent=Math.round(HR[i]+Math.sin(now/700)*2)})(0);
})();

/* ============================================================
   8 · START — the mark leans toward the cursor; footer wordmark runs
   ============================================================ */
(function(){const sec=$('#start'),tks=$('#tks');let a=0,ta=0,sc=1,ts=1;
  sec.addEventListener('mousemove',e=>{const r=$('#mark').getBoundingClientRect();ta=Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI*.12});
  $$('.pbtn',sec).forEach(b=>{b.addEventListener('mouseenter',()=>ts=.86);b.addEventListener('mouseleave',()=>ts=1)});
  tks.style.transformOrigin='170px 170px';tks.style.transition='none';
  (function f(){requestAnimationFrame(f);if(!onScreen(sec))return;a+=(ta-a)*.06;sc+=(ts-sc)*.08;tks.style.transform=`rotate(${a}deg) scale(${sc})`})();
  // footer strip: the logo mark rolls right to left, spinning as it travels (speeds up with scroll)
  const w2=$('#w2'),word=$('footer .word'),mk=$('#logo').innerHTML.replace('width="20" height="20"','class="ic"');w2.innerHTML=mk.repeat(9);let off=0,lastY=scrollY,v=0;
  (function f(){requestAnimationFrame(f);const y=scrollY;v+=((y-lastY)-v)*.1;lastY=y;if(!onScreen(w2))return;off+=.6+Math.abs(v)*.25;const span=192+80;const o=-(off%span);w2.style.transform=`translateX(${o}px)`;
    word.style.setProperty('--r',(-off/96*180/Math.PI).toFixed(2)+'deg')})();   // roll: angle = distance / radius
})();

/* ---------- nav: active tab follows the section in view ---------- */
(function(){const links=$$('#navlinks a'),secs=links.map(a=>$(a.getAttribute('href')));
  scrollers.push(()=>{const y=innerHeight*.4;let on=-1;secs.forEach((s,i)=>{const r=s.getBoundingClientRect(),t=r.top+(s.id==='coach'?innerHeight:s.id==='load'?innerHeight:0);if(t<=y&&r.bottom>y)on=i});links.forEach((a,i)=>a.classList.toggle('on',i===on))})})();
/* ---------- nav tone ---------- */
scrollers.push(()=>{
  const s=$('#session').getBoundingClientRect();$('#nav').classList.toggle('k',s.top<40&&s.bottom>40)});
scrollers.forEach(f=>f());

/* ---------- preview only: ?tiles=a|b|c swaps the session tile set (default page unchanged) ---------- */
(function(){const o=new URLSearchParams(location.search).get('tiles');if(!/^[a-e]$/.test(o||''))return;
  $$('#tiles .tile img').forEach((im,i)=>im.src='img/options/'+o+'-'+(i+1)+'.png')})();

/* ---------- preview only: ?brk=1|2|3 swaps the CTA divider for a logo-inspired one (default page unchanged) ---------- */
(function(){const v=new URLSearchParams(location.search).get('brk');if(!/^[123]$/.test(v||''))return;
  const sec=$('#start'),old=$('#start .brk');old.style.display='none';
  const NS='http://www.w3.org/2000/svg',el=document.createElement('div');el.className='brk2 v'+v;
  const H='rgba(255,255,255,.32)',G='#2FF852';
  if(v==='1')      // the mark's crosshair, stretched: hairline broken by the logo ring and dot
    el.innerHTML=`<svg width="40" height="360" viewBox="0 0 40 360"><path d="M20 0V156M20 204V360M14 0h12M14 360h12" stroke="${H}" fill="none"/><circle cx="20" cy="180" r="14" stroke="${H}" fill="none"/><circle cx="20" cy="180" r="3" fill="${G}"/></svg>`;
  else if(v==='2') // the mark's four ticks, set around the copy like the logo's N/E/S/W marks
    el.innerHTML=`<svg width="524" height="370" viewBox="0 0 524 370"><path d="M262 0v16M262 354v16M0 185h16M508 185h16" stroke="${H}" fill="none"/></svg>`;
  else             // a slice of the logo ring, curving round the copy, one tick and the dot at its centre
    el.innerHTML=`<svg width="120" height="440" viewBox="0 0 120 440"><path d="M112 4A620 620 0 0 0 112 436" stroke="${H}" fill="none"/><path d="M73 220h16" stroke="${H}"/><circle cx="73" cy="220" r="3" fill="${G}"/></svg>`;
  sec.append(el)})();
