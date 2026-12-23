// WebGL layer for AM Projects. Small fragment-shader scenes, no libraries:
//  1. backdrop — fixed full-page liquid colour with a dot grid that wakes up under the pointer; scroll speed stirs it;
//  2. companion — one object that travels with the visitor: big on the first screen, then docked at the edge of
//                 the viewport, spinning with the scroll and changing shape from section to section;
//  3. lime     — flowing lime surfaces (lead form, flagship service card, support tile) with pointer ripples;
//  4. word     — liquid colour poured into the giant footer wordmark.
// Plus a pointer tilt with glare on the project tiles. Everything is optional: without WebGL, with reduced
// motion, or after a lost context the page simply keeps its CSS look.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
const VERT='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const HEAD=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r;uniform float t;uniform float s;uniform float v;uniform vec2 m;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
`;

// 1. Backdrop. Kept light enough for text; the dot grid is faint everywhere and swells near the pointer.
const BACKDROP=HEAD+`void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 float dist=length(p-m),glow=exp(-dist*dist*3.2);
 vec2 ps=p;ps.y-=s*.32;
 vec2 q=ps*1.15+vec2(t*.03,-t*.022);
 vec2 w=vec2(fbm(q+vec2(0.,t*.05)),fbm(q+vec2(5.2,1.3)-t*.04));
 float f=fbm(q+(1.9+v*1.4)*w+glow*.8);
 float g=fbm(q*1.6-1.5*w+vec2(3.1,7.7));
 float k=mix(1.,.74,clamp(s,0.,1.))+v*.25;
 vec3 col=vec3(.957,.949,.925);
 col=mix(col,vec3(.773,.961,0.),smoothstep(.48,.86,f)*.42*k);
 col=mix(col,vec3(.72,.87,.99),smoothstep(.5,.88,g)*.45*k);
 col=mix(col,vec3(.961,.482,.212),smoothstep(.28,.5,f*g)*.2*k);
 col=mix(col,vec3(.773,.961,0.),glow*.14);
 vec2 gp=ps*26.;vec2 cell=fract(gp)-.5;vec2 id=floor(gp);
 float reveal=smoothstep(.42,0.,dist);
 float rad=.045+reveal*.06;
 float dotm=1.-smoothstep(rad-.035,rad,length(cell));
 col=mix(col,mix(vec3(.09,.1,.08),vec3(.36,.5,0.),reveal),dotm*(.06+.16*reveal));
 col+=(hash(gl_FragCoord.xy+fract(t))-.5)*.012;
 gl_FragColor=vec4(col,1.);
}`;

// 2. Companion: one object for the whole page — a warm core inside a shell that changes shape from section to section
//    (lattice sphere → trefoil knot → cube frame → gyroscope). It is drawn in its own small canvas, which the script
//    moves around the viewport; k is the shape index (fractional while morphing), q the spin collected from scrolling.
const BUDDY=HEAD+`uniform float k;uniform float q;
float gi,gf;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float torus(vec3 p,float R,float w){return length(vec2(length(p.xz)-R,p.y))-w;}
float sLattice(vec3 p){
 float f=4.4;
 float g=(abs(dot(sin(p*f+vec3(t*.3,0.,-t*.2)),cos(p.zxy*f)))-.34)/f;
 return max(abs(length(p)-.8)-.19,g*.9);
}
float sKnot(vec3 p){
 vec2 c=vec2(length(p.xz)-.68,p.y);
 c*=rot(atan(p.z,p.x)*1.5);
 c.x=abs(c.x)-.22;
 return (length(c)-.13)*.8;
}
float sFrame(vec3 p){
 p=abs(p)-vec3(.6);
 vec3 w=abs(p+.07)-.07;
 float d=min(min(
  length(max(vec3(p.x,w.y,w.z),0.))+min(max(p.x,max(w.y,w.z)),0.),
  length(max(vec3(w.x,p.y,w.z),0.))+min(max(w.x,max(p.y,w.z)),0.)),
  length(max(vec3(w.x,w.y,p.z),0.))+min(max(w.x,max(w.y,p.z)),0.));
 return d-.035;
}
float sGimbal(vec3 p){
 vec3 a=p;a.xy*=rot(t*.45);
 float d=torus(a,.95,.06);
 vec3 b=p;b.yz*=rot(1.5708);b.xy*=rot(t*.6+1.);
 d=min(d,torus(b,.75,.06));
 vec3 c=p;c.xy*=rot(1.5708);c.yz*=rot(t*.8+2.);
 return min(d,torus(c,.55,.055));
}
float shell(vec3 p,float i){
 if(i<.5)return sLattice(p);
 if(i<1.5)return sKnot(p);
 if(i<2.5)return sFrame(p);
 return sGimbal(p);
}
vec2 map(vec3 p){
 vec2 mc=clamp(m,-1.,1.);
 p.yz*=rot(-.5-mc.y*.22);
 p.xz*=rot(q+t*.16+mc.x*.3);
 float d=shell(p,gi);
 if(gf>.002){d=mix(d,shell(p,mod(gi+1.,4.)),gf)-.05*sin(gf*3.1416);}
 float c=length(p)-.25*(1.+.05*sin(t*1.6));
 return vec2(min(d,c),step(c,d));
}
vec3 nrm(vec3 p){vec2 e=vec2(.0025,-.0025);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
 gi=mod(floor(k),4.);gf=smoothstep(.2,.8,fract(k));
 vec3 ro=vec3(0.,0.,4.),rd=normalize(vec3(uv*.66,-1.));
 // everything lives inside a sphere of radius 1.3: rays that miss it cost nothing
 float bb=dot(ro,rd),h=bb*bb-(16.-1.69);
 if(h<0.){gl_FragColor=vec4(0.);return;}
 h=sqrt(h);float d=-bb-h,far=-bb+h,minD=1.;bool hit=false;vec3 pos;
 for(int n=0;n<72;n++){pos=ro+rd*d;float e=map(pos).x;minD=min(minD,e);if(e<.0018){hit=true;break;}d+=e*.75;if(d>far)break;}
 float a=hit?1.:1.-smoothstep(0.,.012,minD);
 vec3 lime=vec3(.773,.961,0.),col=vec3(0.);
 if(a>0.){
  vec3 n=nrm(pos),vw=-rd,l=normalize(vec3(-.45,.8,.65));
  float core=map(pos).y;
  vec3 base=mix(lime,vec3(.98,.5,.2),core);
  float fres=pow(1.-max(dot(n,vw),0.),2.6);
  vec3 rf=reflect(rd,n);
  // studio light: bright from above, the base colour from below, a cool window on the right
  vec3 env=mix(base*.55,base,smoothstep(-1.,-.1,rf.y));
  env=mix(env,mix(base,vec3(1.),.78),smoothstep(-.05,.8,rf.y));
  env=mix(env,vec3(.72,.87,.99),smoothstep(.35,.95,rf.x)*.3);
  float ao=mix(.42,1.,clamp(map(pos+n*.16).x/.16,0.,1.));
  vec3 film=.5+.5*cos(6.2832*(fres+rf.y*.3+vec3(0.,.33,.67)));
  col=mix(env,film,fres*.34)*ao;
  col+=vec3(1.)*pow(max(dot(reflect(-l,n),vw),0.),64.)*.85;
 }
 gl_FragColor=vec4(col*a,a);
}`;

// 3. Lime surfaces: the field breathes, rings spread from the pointer.
const LIME=HEAD+`void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec2 q=p*1.4+vec2(t*.045,t*.03);
 vec2 w=vec2(fbm(q),fbm(q+vec2(4.1,2.7)-t*.055));
 float f=fbm(q+2.2*w);
 float g=fbm(q*2.1-1.3*w+vec2(1.7,6.2));
 vec3 col=mix(vec3(.773,.961,0.),vec3(.88,1.,.3),smoothstep(.28,.78,f));
 col=mix(col,vec3(.6,.8,0.),smoothstep(.48,.9,g)*.62);
 float len=length(p-m);
 col+=sin(len*24.-t*3.6)*exp(-len*3.2)*.07;
 col+=exp(-len*len*5.)*.1;
 gl_FragColor=vec4(col,1.);
}`;

// 4. Footer wordmark: the canvas is blended with "darken" over white letters, so colour appears only inside them.
const WORD=HEAD+`void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec2 q=p*.8+vec2(t*.06,0.);
 vec2 w=vec2(fbm(q+t*.04),fbm(q+vec2(4.,2.)-t*.05));
 float f=fbm(q+2.2*w);
 vec3 col=mix(vec3(.773,.961,0.),vec3(.961,.482,.212),smoothstep(.36,.68,f));
 col=mix(col,vec3(.72,.87,.99),smoothstep(.52,.82,fbm(q*1.7-w))*.75);
 float len=length(p-m);col+=exp(-len*len*7.)*.4;
 gl_FragColor=vec4(max(col,vec3(.09)),1.);
}`;

const layers=[];let raf=0,start=performance.now();
const pointer={x:innerWidth*.72,y:innerHeight*.75};
addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY},{passive:true});
let velocity=0,lastScroll=scrollY,scrollStep=0;
// Slow devices: when frames keep taking longer than ~40 ms, render fewer pixels; at the floor, freeze the picture.
let last=0,slow=0,quality=1,frozen=false;

function createLayer(canvas,frag,{scale=1,alpha=false,fixed=false,maxDpr=1.5,extra=[]}={}){
 const gl=canvas.getContext('webgl',{alpha,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)return null;
 const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn('shader',gl.getShaderInfoLog(o));return null}return o};
 const vs=sh(gl.VERTEX_SHADER,VERT),fs=sh(gl.FRAGMENT_SHADER,frag);if(!vs||!fs)return null;
 const prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
 gl.useProgram(prog);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const u={};for(const k of ['r','t','s','v','m',...extra])u[k]=gl.getUniformLocation(prog,k);
 const layer={canvas,gl,u,scale,fixed,maxDpr,visible:fixed,alive:true,mx:0,my:0};
 layer.resize=()=>{const dpr=Math.min(devicePixelRatio||1,maxDpr)*layer.scale*quality,w=Math.max(2,Math.round(canvas.clientWidth*dpr)),h=Math.max(2,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}};
 layer.draw=time=>{
  if(!layer.alive)return;
  const rect=fixed?{left:0,top:0,width:innerWidth,height:innerHeight}:canvas.getBoundingClientRect();
  // Pointer in the shader's space: centred, y up, divided by the height.
  const tx=(pointer.x-rect.left-rect.width/2)/rect.height,ty=-(pointer.y-rect.top-rect.height/2)/rect.height;
  layer.mx+=(tx-layer.mx)*.07;layer.my+=(ty-layer.my)*.07;
  gl.uniform2f(u.r,canvas.width,canvas.height);gl.uniform1f(u.t,time);gl.uniform1f(u.s,scrollY/Math.max(1,innerHeight));gl.uniform1f(u.v,velocity);gl.uniform2f(u.m,layer.mx,layer.my);layer.uni?.(gl,u);
  gl.drawArrays(gl.TRIANGLES,0,3);
 };
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();layer.alive=false;canvas.classList.add('gl-off')});
 layer.resize();
 if(!fixed&&'IntersectionObserver' in window)new IntersectionObserver(es=>{layer.visible=es[0].isIntersecting;kick()},{rootMargin:'120px'}).observe(canvas);
 else layer.visible=true;
 if('ResizeObserver' in window)new ResizeObserver(()=>{layer.resize();if(reduced.matches||frozen)layer.draw(12)}).observe(canvas);
 layers.push(layer);canvas.classList.add('gl-on');
 return layer;
}

function frame(now){
 raf=0;const time=(now-start)/1000;let active=false;
 if(last&&!frozen){slow=now-last>40?slow+1:Math.max(0,slow-2);if(slow>45){slow=0;if(quality>.45){quality*=.7;for(const l of layers)l.resize()}else frozen=true}}
 last=now;
 scrollStep=scrollY-lastScroll;lastScroll=scrollY;
 velocity+=(Math.min(1,Math.abs(scrollStep)/45)-velocity)*.08;
 // tick hooks (the companion's flight) keep running even when the pictures are frozen on a slow device
 for(const l of layers){if(l.tick&&l.alive){l.tick();if(frozen)active=true}if(!frozen&&l.alive&&l.visible){l.draw(time);active=true}}
 if(active&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(frame);else last=0;
}
function kick(){if(!raf&&!document.hidden){if(reduced.matches){for(const l of layers)l.draw(12)}else raf=requestAnimationFrame(frame)}}
document.addEventListener('visibilitychange',kick);
reduced.addEventListener?.('change',kick);

function canvasIn(parent,cls,first=true){const c=document.createElement('canvas');c.className=cls;c.setAttribute('aria-hidden','true');first?parent.prepend(c):parent.append(c);return c}

// Pointer tilt with a moving glare on the project tiles (desktop pointers only).
function mountTilt(selector){
 if(!finePointer.matches||reduced.matches)return;
 let current=null;
 const release=()=>{if(current){current.style.transform='';current.classList.remove('gl-tilting');current=null}};
 document.addEventListener('pointermove',e=>{
  const el=e.target.closest?.(selector);
  if(current&&current!==el)release();
  if(!el)return;current=el;
  const b=el.getBoundingClientRect(),px=(e.clientX-b.left)/b.width,py=(e.clientY-b.top)/b.height;
  el.classList.add('gl-tilting');
  el.style.transform=`perspective(900px) translateY(-8px) rotateX(${((.5-py)*9).toFixed(2)}deg) rotateY(${((px-.5)*11).toFixed(2)}deg) scale(1.015)`;
  el.style.setProperty('--gx',(px*100).toFixed(1)+'%');el.style.setProperty('--gy',(py*100).toFixed(1)+'%');
 },{passive:true});
 document.addEventListener('pointerleave',release);
}

// The companion's flight. On the first screen it is perched on the mock, behind the content. As the hero scrolls away
// it slips out past the right edge and comes back in front of the page, docked at the edge; "multiply" blending keeps
// anything it touches readable. While the page is moving (or the pointer is near) it comes out almost whole; when the
// page is at rest it pulls back into the margin. It slides down the edge with the reading progress, lags a little
// behind fast scrolling, spins with the scroll, changes shape per section and fades out over the dark footer.
function mountBuddy(){
 const hero=document.querySelector('.hero'),art=document.querySelector('#heroScene');if(!hero||!art)return;
 const c=canvasIn(document.body,'gl-buddy',false);
 const layer=createLayer(c,BUDDY,{alpha:true,scale:1,maxDpr:1.5,extra:['k','q']});
 if(!layer){c.remove();return}
 const RAD=.385;                       // the figure's radius as a share of the canvas side
 const marks=[...document.querySelectorAll('#services,#tools,#projects,#process,#reviews,#about,.faq-section,#apply')];
 const footer=document.querySelector('.site-footer');
 const st={x:0,y:0,s:1,k:0,q:0,qt:0,peek:0,lag:0,front:false,intro:0,init:false};
 let tops=[],heroH=1,docH=1,margin=40,home={x:0,y:0,d:200},moved=0;
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ease=x=>x*x*(3-2*x);
 const measure=()=>{
  const sy=scrollY,box=e=>e?e.getBoundingClientRect():null;
  tops=marks.map(e=>box(e).top+sy);const hb=box(hero);heroH=hb.height;margin=hb.left;docH=document.documentElement.scrollHeight;
  // home: on top of the mock's browser window, in the gap between the two floating chips
  const ab=box(art),me=box(art.querySelector('.hs-me')),lead=box(art.querySelector('.hs-lead')),br=box(art.querySelector('.hs-browser'));
  const d=clamp(ab.width*.46,110,250);
  home={d,x:me&&lead?(me.right+lead.left)/2:ab.left+ab.width*.4,y:(br?br.top:ab.top+50)+sy-d*.44};
 };
 measure();if('ResizeObserver' in window)new ResizeObserver(measure).observe(document.body);
 addEventListener('scroll',()=>{moved=performance.now()},{passive:true});
 const place=()=>{c.style.transform=`translate3d(${(st.x-c.offsetWidth/2).toFixed(1)}px,${(st.y-c.offsetHeight/2).toFixed(1)}px,0) scale(${st.s.toFixed(4)})`};
 if(reduced.matches){
  // No flight with reduced motion: the figure stays perched on the mock and scrolls away with the first screen.
  c.classList.add('gl-buddy-still');st.x=home.x;st.y=home.y;st.s=home.d/(c.offsetWidth*RAD*2);place();return;
 }
 layer.uni=(gl,u)=>{gl.uniform1f(u.k,st.k);gl.uniform1f(u.q,st.q)};
 layer.tick=()=>{
  const w=innerWidth,h=innerHeight,S0=c.offsetWidth,sm=w<700,now=performance.now();
  const dia=sm?104:clamp(w*.13,150,196),dr=dia/2,ds=dia/(S0*RAD*2),hs=home.d/(S0*RAD*2);
  const p=clamp(scrollY/Math.max(1,heroH*.6),0,1),prog=clamp(scrollY/Math.max(1,docH-h),0,1);
  const rest=clamp(margin+22,dia*.3,dia*.94),out=Math.max(rest,dia*(sm?.6:.8));
  const near=finePointer.matches&&Math.hypot(pointer.x-(w-dr),pointer.y-st.y)<dia*1.1;
  st.peek+=((now-moved<1300||near?1:0)-st.peek)*.06;
  st.lag+=(clamp(scrollStep*1.6,-70,70)-st.lag)*.12;
  const dockX=w-(rest+(out-rest)*st.peek)+dr,dockY=h*(.25+.4*prog)-st.lag,homeY=home.y-scrollY;
  let tx,ty,ts,front=p>=.5;
  if(!front){const a=ease(p/.5);tx=home.x+(w+dr*1.2-home.x)*a;ty=homeY+(dockY-homeY)*a;ts=hs+(ds-hs)*a}
  else{const b=ease((p-.5)/.5),off=w+dr*1.2;tx=off+(dockX-off)*b;ty=dockY;ts=ds}
  // the figure changes sides of the page (behind ↔ in front) only while it is out of sight
  if(front!==st.front){if(!st.init||st.x-st.s*S0*RAD>=w-2){st.front=front;c.classList.toggle('gl-front',front);st.x=Math.max(st.x,tx)}else{tx=w+st.s*S0*RAD+40;ty=st.y;ts=st.s}}
  if(!st.init){st.x=tx;st.y=ty;st.s=ts;st.init=true}
  st.x+=(tx-st.x)*.14;st.y+=(ty-st.y)*.16;st.s+=(ts-st.s)*.14;
  st.qt+=scrollStep*.0042;st.q+=(st.qt-st.q)*.09;
  let kt=0;const line=scrollY+h*.55;for(const top of tops)kt+=clamp((line-top+h*.3)/(h*.6),0,1);
  st.k+=(kt-st.k)*.1;
  st.intro+=(1-st.intro)*.035;
  const rad=st.s*S0*RAD,ft=footer?footer.getBoundingClientRect().top:1e9;
  c.style.opacity=(st.intro*clamp((ft-(st.y-rad))/(rad*2),0,1)).toFixed(3);
  place();
 };
}

export function mountWebGL(){
 try{
  const small=innerWidth<700;
  const backdrop=canvasIn(document.body,'gl-backdrop');
  if(!createLayer(backdrop,BACKDROP,{scale:small?.6:.75,fixed:true,maxDpr:1.5}))backdrop.remove();
  else document.documentElement.classList.add('has-gl');
  mountBuddy();
  for(const host of document.querySelectorAll('.contact-section,.sv-hero .sv-card.featured,.bt-tile.theme-lime')){
   const c=canvasIn(host,'gl-lime-canvas');if(!createLayer(c,LIME,{scale:.5,maxDpr:1.5}))c.remove();else host.classList.add('gl-lime');
  }
  const word=document.querySelector('.ft-word');
  if(word&&CSS.supports('mix-blend-mode','darken')){const c=canvasIn(word,'gl-word',false);if(!createLayer(c,WORD,{scale:.5,maxDpr:1.5}))c.remove();else word.classList.add('gl-liquid')}
  addEventListener('resize',()=>{for(const l of layers)l.resize();if(reduced.matches||frozen)for(const l of layers)l.draw(12)},{passive:true});
  kick();
 }catch(err){console.warn('WebGL layer disabled:',err.message)}
 mountTilt('.bt-tile');
}
