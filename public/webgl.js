// WebGL layer for AM Projects. Three small fragment-shader scenes, no libraries:
//  1. backdrop — a fixed full-page field of slow liquid colour that reacts to the pointer and to scroll;
//  2. orb      — a ray-marched liquid lime form behind the hero scene;
//  3. contact  — a flowing lime surface behind the lead form.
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
uniform vec2 r;uniform float t;uniform float s;uniform vec2 m;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
`;

// 1. Backdrop: paper with drifting lime, sky and a touch of orange. Kept light so text stays readable.
const BACKDROP=HEAD+`void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec2 md=p-m;float glow=exp(-dot(md,md)*3.2);
 p.y-=s*.32;
 vec2 q=p*1.15+vec2(t*.028,-t*.02);
 vec2 w=vec2(fbm(q+vec2(0.,t*.045)),fbm(q+vec2(5.2,1.3)-t*.035));
 float f=fbm(q+1.9*w+glow*.7);
 float g=fbm(q*1.6-1.5*w+vec2(3.1,7.7));
 float k=mix(1.,.62,clamp(s,0.,1.));
 vec3 col=vec3(.957,.949,.925);
 col=mix(col,vec3(.773,.961,0.),smoothstep(.5,.86,f)*.44*k);
 col=mix(col,vec3(.76,.89,.98),smoothstep(.52,.9,g)*.5*k);
 col=mix(col,vec3(.961,.482,.212),smoothstep(.3,.5,f*g)*.2*k);
 col=mix(col,vec3(.773,.961,0.),glow*.26);
 col+=(hash(gl_FragCoord.xy+fract(t))-.5)*.012;
 gl_FragColor=vec4(col,1.);
}`;

// 2. Orb: a sphere pushed around by sine waves, shaded like liquid lime glass with a chrome-ish reflection.
const ORB=HEAD+`float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float sdf(vec3 p){
 vec3 a=p-vec3(.95,.78,0.);
 float d=length(a)-1.;
 d+=.17*sin(a.x*2.6+t*.9)*sin(a.y*2.9+t*.7)*sin(a.z*2.3+t*1.1);
 d+=.04*sin(a.x*6.1+t*1.3)*sin(a.y*5.3-t*1.1)*sin(a.z*5.7+t*.8);
 vec3 b=p-vec3(-1.5+.14*sin(t*.5),-1.32+.1*cos(t*.4),0.);
 d=smin(d,length(b)-.4,.6);
 vec3 c=p-vec3(m*4.1,.25);
 d=smin(d,length(c)-.24,.55);
 return d*.6;
}
vec3 nrm(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(sdf(p+e.xyy)-sdf(p-e.xyy),sdf(p+e.yxy)-sdf(p-e.yxy),sdf(p+e.yyx)-sdf(p-e.yyx)));}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*r)/min(r.x,r.y);
 vec3 ro=vec3(0.,0.,3.4),rd=normalize(vec3(uv*2.9,-2.4));
 float d=0.,minD=1.;bool hit=false;vec3 pos;
 for(int i=0;i<48;i++){pos=ro+rd*d;float h=sdf(pos);minD=min(minD,h);if(h<.002){hit=true;break;}d+=h;if(d>7.)break;}
 float a=hit?1.:1.-smoothstep(0.,.02,minD);
 vec3 col=vec3(0.);
 if(a>0.){
  vec3 n=nrm(pos),v=-rd;
  vec2 mc=clamp(m,-1.,1.);vec3 l=normalize(vec3(-.5+mc.x*.6,.8+mc.y*.4,.7));
  float diff=max(dot(n,l),0.);
  float fres=pow(1.-max(dot(n,v),0.),3.);
  vec3 rf=reflect(rd,n);
  float env=smoothstep(-.25,.75,rf.y+.25*sin(rf.x*4.+t*.4));
  vec3 lime=vec3(.773,.961,0.);
  col=mix(lime*.5,lime*1.08,diff);
  col=mix(col,mix(vec3(.09,.1,.08),vec3(1.),env),.26);
  col+=vec3(1.)*fres*.55;
  col+=vec3(1.)*pow(max(dot(reflect(-l,n),v),0.),48.)*.7;
 }
 gl_FragColor=vec4(col*a,a);
}`;

// 3. Contact: the lime field breathes, and rings spread from the pointer.
const CONTACT=HEAD+`void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec2 q=p*1.4+vec2(t*.04,t*.025);
 vec2 w=vec2(fbm(q),fbm(q+vec2(4.1,2.7)-t*.05));
 float f=fbm(q+2.1*w);
 float g=fbm(q*2.1-1.3*w+vec2(1.7,6.2));
 vec3 col=mix(vec3(.773,.961,0.),vec3(.86,1.,.24),smoothstep(.3,.78,f));
 col=mix(col,vec3(.64,.83,0.),smoothstep(.5,.92,g)*.55);
 vec2 md=p-m;float len=length(md);
 col+=sin(len*22.-t*3.2)*exp(-len*3.4)*.045;
 col+=exp(-len*len*5.)*.07;
 gl_FragColor=vec4(col,1.);
}`;

const layers=[];let raf=0,start=performance.now();
const pointer={x:innerWidth/2,y:innerHeight/2};
addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY},{passive:true});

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
 const u={r:gl.getUniformLocation(prog,'r'),t:gl.getUniformLocation(prog,'t'),s:gl.getUniformLocation(prog,'s'),m:gl.getUniformLocation(prog,'m')};
 const layer={canvas,gl,u,scale,fixed,maxDpr,visible:fixed,alive:true,mx:0,my:0,rect:null};
 layer.resize=()=>{const dpr=Math.min(devicePixelRatio||1,maxDpr)*scale*quality,w=Math.max(2,Math.round(canvas.clientWidth*dpr)),h=Math.max(2,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}layer.rect=canvas.getBoundingClientRect()};
 layer.draw=time=>{
  if(!layer.alive)return;
  const rect=fixed?{left:0,top:0,width:innerWidth,height:innerHeight}:canvas.getBoundingClientRect();
  // Pointer in the shader's space: centred, y up, divided by height (the orb divides by the short side).
  const tx=(pointer.x-rect.left-rect.width/2)/rect.height,ty=-(pointer.y-rect.top-rect.height/2)/rect.height;
  layer.mx+=(tx-layer.mx)*.06;layer.my+=(ty-layer.my)*.06;
  gl.uniform2f(u.r,canvas.width,canvas.height);gl.uniform1f(u.t,time);gl.uniform1f(u.s,scrollY/Math.max(1,innerHeight));gl.uniform2f(u.m,layer.mx,layer.my);
  gl.drawArrays(gl.TRIANGLES,0,3);
 };
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();layer.alive=false;canvas.classList.add('gl-off')});
 layer.resize();
 if(!fixed&&'IntersectionObserver' in window)new IntersectionObserver(es=>{layer.visible=es[0].isIntersecting;kick()},{rootMargin:'120px'}).observe(canvas);
 else layer.visible=true;
 if('ResizeObserver' in window)new ResizeObserver(()=>{layer.resize();if(reduced.matches)layer.draw(12)}).observe(canvas);
 layers.push(layer);canvas.classList.add('gl-on');
 return layer;
}

// Slow devices: when frames keep taking longer than ~40 ms, render fewer pixels; at the floor, freeze the picture.
let last=0,slow=0,quality=1,frozen=false;
function frame(now){
 raf=0;const time=(now-start)/1000;let active=false;
 if(last){slow=now-last>40?slow+1:Math.max(0,slow-2);if(slow>45){slow=0;if(quality>.45){quality*=.7;for(const l of layers)l.resize()}else frozen=true}}
 last=now;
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
 document.addEventListener('pointermove',e=>{
  const el=e.target.closest?.(selector);
  if(current&&current!==el){current.style.transform='';current.classList.remove('gl-tilting');current=null}
  if(!el)return;current=el;
  const b=el.getBoundingClientRect(),px=(e.clientX-b.left)/b.width,py=(e.clientY-b.top)/b.height;
  el.classList.add('gl-tilting');
  el.style.transform=`perspective(1100px) translateY(-6px) rotateX(${((.5-py)*5).toFixed(2)}deg) rotateY(${((px-.5)*6).toFixed(2)}deg)`;
  el.style.setProperty('--gx',(px*100).toFixed(1)+'%');el.style.setProperty('--gy',(py*100).toFixed(1)+'%');
 },{passive:true});
 document.addEventListener('pointerleave',()=>{if(current){current.style.transform='';current.classList.remove('gl-tilting');current=null}});
}

export function mountWebGL(){
 try{
  const small=innerWidth<700;
  const backdrop=canvasIn(document.body,'gl-backdrop');
  if(!createLayer(backdrop,BACKDROP,{scale:small?.4:.5,fixed:true,maxDpr:1.5}))backdrop.remove();
  else document.documentElement.classList.add('has-gl');
  const art=document.getElementById('heroScene');
  if(art){const c=canvasIn(art,'gl-orb');if(!createLayer(c,ORB,{alpha:true,scale:small?.8:1,maxDpr:1.5}))c.remove()}
  for(const host of document.querySelectorAll('.contact-section,.sv-hero .sv-card.featured,.bt-tile.theme-lime')){
   const c=canvasIn(host,'gl-contact');if(!createLayer(c,CONTACT,{scale:.5,maxDpr:1.5}))c.remove();else host.classList.add('gl-lime');
  }
  addEventListener('resize',()=>{for(const l of layers)l.resize();if(reduced.matches)kick()},{passive:true});
  kick();
 }catch(err){console.warn('WebGL layer disabled:',err.message)}
 mountTilt('.bt-tile');
}
