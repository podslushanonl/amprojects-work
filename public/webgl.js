// WebGL layer for AM Projects. Small fragment-shader scenes, no libraries:
//  1. backdrop — fixed full-page liquid colour with a dot grid that wakes up under the pointer; scroll speed stirs it;
//  2. hero     — one calm object behind the mock: a slowly turning glass ring (or a band of silk);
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

// 2. Hero, variant "ring": a glass ring around the mock with a thin second ring, both precessing slowly.
const HERO_RING=HEAD+`mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float torus(vec3 p,float R,float w){return length(vec2(length(p.xz)-R,p.y))-w;}
float sdf(vec3 p){
 float asp=r.x/r.y,hx=2.05*asp,hy=2.05,sc=clamp(asp/1.6,.5,1.),pt=smoothstep(1.,.7,asp);
 p-=vec3(mix(vec2(hx*.53,hy*.03),vec2(hx*.12,-hy*.36),pt),0.);
 vec2 mc=clamp(m,-1.,1.);
 vec3 a=p;
 a.yz*=rot(1.18+.13*sin(t*.31)-mc.y*.16);
 a.xy*=rot(.2+.13*cos(t*.31)+mc.x*.12);
 float d=torus(a,1.34*sc,.17*sc);
 vec3 b=p;
 b.xy*=rot(-.6+t*.11);
 b.yz*=rot(1.02+.2*sin(t*.2+1.));
 d=min(d,torus(b,1.68*sc,.035*sc));
 return d*.8;
}
vec3 nrm(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(sdf(p+e.xyy)-sdf(p-e.xyy),sdf(p+e.yxy)-sdf(p-e.yxy),sdf(p+e.yyx)-sdf(p-e.yyx)));}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
 vec3 ro=vec3(0.,0.,3.4),rd=normalize(vec3(uv*2.9,-2.4));
 float d=0.,minD=1.;bool hit=false;vec3 pos;
 for(int i=0;i<56;i++){pos=ro+rd*d;float h=sdf(pos);minD=min(minD,h);if(h<.002){hit=true;break;}d+=h;if(d>9.)break;}
 float a=hit?1.:1.-smoothstep(0.,.012,minD);
 vec3 lime=vec3(.773,.961,0.),col=vec3(0.);float op=0.;
 if(a>0.){
  vec3 n=nrm(pos),vw=-rd,l=normalize(vec3(-.45,.8,.65));
  float fres=pow(1.-max(dot(n,vw),0.),2.6);
  vec3 rf=reflect(rd,n);
  // studio environment: white from above, deep lime from below, a darker horizon line that gives the glass its shape
  vec3 env=mix(vec3(.52,.68,0.),lime,smoothstep(-1.,-.1,rf.y));
  env=mix(env,vec3(.97,1.,.8),smoothstep(-.05,.75,rf.y));
  env=mix(env,vec3(.3,.4,.02),(1.-smoothstep(.0,.16,abs(rf.y+.12)))*.4);
  env=mix(env,vec3(.72,.87,.99),smoothstep(.35,.95,rf.x)*.35);
  vec3 film=.5+.5*cos(6.2832*(fres+rf.y*.3+vec3(0.,.33,.67)));
  col=mix(env,film,fres*.3);
  col+=vec3(1.)*pow(max(dot(reflect(-l,n),vw),0.),70.)*.9;
  op=mix(.86,1.,fres);
 }
 float al=a*op;
 float halo=(1.-a)*exp(-max(minD,0.)*8.)*.09;
 gl_FragColor=vec4(col*al+lime*halo,al+halo);
}`;

// 2. Hero, variant "silk": a pleated ribbon that rises from the bottom edge and widens behind the mock. No ray marching.
const HERO_SILK=HEAD+`void main(){
 vec2 uv=gl_FragCoord.xy/r,p=(gl_FragCoord.xy-.5*r)/r.y;
 float asp=r.x/r.y,pt=smoothstep(1.,.7,asp);
 float x=p.x/asp*1.6,k=smoothstep(-.35,.9,x);
 float cy=mix(-.56+.68*k,-.3+.1*k,pt)+.045*sin(x*2.3+t*.21)+.02*sin(x*5.1-t*.29)+m.y*.02;
 float half_=mix(mix(.07,.27,k),.15,pt)*(1.+.12*sin(x*1.9-t*.16));
 float v=(p.y-cy)/half_;
 float aa=.012/half_;
 float body=1.-smoothstep(1.-aa,1.,abs(v));
 // pleats: each one runs from a lit upper edge to a shaded lower one
 float u=v*1.45+.55*sin(x*2.1+t*.24)+.5*fbm(vec2(x*1.3+t*.05,2.7))+4.;
 float id=floor(u),f=fract(u);
 vec3 lime=vec3(.773,.961,0.);
 vec3 lit=mix(vec3(.95,1.,.62),vec3(.86,.96,.99),step(.5,fract(id*.5))*.55);
 vec3 col=mix(lit,mix(lime,vec3(.56,.74,0.),f),smoothstep(0.,.62,f));
 col=mix(col,vec3(.4,.55,0.),smoothstep(.8,1.,f)*.45);
 col+=vec3(1.)*(1.-smoothstep(0.,aa*1.6,f))*.35;
 float al=body*.9*smoothstep(-.02,.22,uv.x);
 gl_FragColor=vec4(col*al,al);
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
let velocity=0,lastScroll=scrollY;
// Slow devices: when frames keep taking longer than ~40 ms, render fewer pixels; at the floor, freeze the picture.
let last=0,slow=0,quality=1,frozen=false;

function createLayer(canvas,frag,{scale=1,alpha=false,fixed=false,maxDpr=1.5}={}){
 const gl=canvas.getContext('webgl',{alpha,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)return null;
 const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn('shader',gl.getShaderInfoLog(o));return null}return o};
 const vs=sh(gl.VERTEX_SHADER,VERT),fs=sh(gl.FRAGMENT_SHADER,frag);if(!vs||!fs)return null;
 const prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
 gl.useProgram(prog);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const u={};for(const k of ['r','t','s','v','m'])u[k]=gl.getUniformLocation(prog,k);
 const layer={canvas,gl,u,scale,fixed,maxDpr,visible:fixed,alive:true,mx:0,my:0};
 layer.resize=()=>{const dpr=Math.min(devicePixelRatio||1,maxDpr)*scale*quality,w=Math.max(2,Math.round(canvas.clientWidth*dpr)),h=Math.max(2,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}};
 layer.draw=time=>{
  if(!layer.alive)return;
  const rect=fixed?{left:0,top:0,width:innerWidth,height:innerHeight}:canvas.getBoundingClientRect();
  // Pointer in the shader's space: centred, y up, divided by the height.
  const tx=(pointer.x-rect.left-rect.width/2)/rect.height,ty=-(pointer.y-rect.top-rect.height/2)/rect.height;
  layer.mx+=(tx-layer.mx)*.07;layer.my+=(ty-layer.my)*.07;
  gl.uniform2f(u.r,canvas.width,canvas.height);gl.uniform1f(u.t,time);gl.uniform1f(u.s,scrollY/Math.max(1,innerHeight));gl.uniform1f(u.v,velocity);gl.uniform2f(u.m,layer.mx,layer.my);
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
 if(last){slow=now-last>40?slow+1:Math.max(0,slow-2);if(slow>45){slow=0;if(quality>.45){quality*=.7;for(const l of layers)l.resize()}else frozen=true}}
 last=now;
 velocity+=(Math.min(1,Math.abs(scrollY-lastScroll)/45)-velocity)*.08;lastScroll=scrollY;
 for(const l of layers)if(l.alive&&l.visible){l.draw(time);active=true}
 if(active&&!document.hidden&&!reduced.matches&&!frozen)raf=requestAnimationFrame(frame);else last=0;
}
function kick(){if(!raf&&!document.hidden&&!frozen){if(reduced.matches){for(const l of layers)l.draw(12)}else raf=requestAnimationFrame(frame)}}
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

export function mountWebGL(){
 try{
  const small=innerWidth<700;
  const backdrop=canvasIn(document.body,'gl-backdrop');
  if(!createLayer(backdrop,BACKDROP,{scale:small?.6:.75,fixed:true,maxDpr:1.5}))backdrop.remove();
  else document.documentElement.classList.add('has-gl');
  // Hero blobs live in a document-level canvas that spans the first screen edge to edge and scrolls with the page.
  const hero=document.querySelector('.hero');
  if(hero){
   const c=canvasIn(document.body,'gl-hero',false);
   const fit=()=>{c.style.height=Math.round(hero.getBoundingClientRect().bottom+scrollY+70)+'px'};fit();
   const kind=new URLSearchParams(location.search).get('hero')==='silk'?'silk':'ring';
   if(createLayer(c,kind==='silk'?HERO_SILK:HERO_RING,{alpha:true,scale:kind==='silk'?.8:small?.7:.72,maxDpr:1.5})){if('ResizeObserver' in window)new ResizeObserver(fit).observe(hero)}else c.remove();
  }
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
