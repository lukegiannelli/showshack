/* ---- The Show Shack · the welcome walkthrough's backdrop (onboard.js). A dusk shoreline in WebGL: a galaxy opening up
   behind a setting sun, a sea with the sun's glitter path, and a beach where the wash runs up and slides back.
   Your cursor or finger leaves ripples on the water; with motion allowed (asked inside the welcome tap), tilting the
   phone leans the sea. setSun(0..1) sinks the sun as you move through the slides.
   Only runs while the walkthrough is open; draws at half resolution and drops lower if the phone struggles.
   Reduced motion: still frames only. No WebGL: a CSS gradient (onboard.css). ---- */
(()=>{
const NR=12;
const VS="attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FS=`precision mediump float;
uniform vec2 uRes,uTilt;uniform float uT,uSun,uAsp,uHz;uniform vec4 uR[${NR}];
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
vec3 space(vec2 p,float t){
  vec2 c0=p-vec2(uAsp*.5,uHz+.1);
  vec2 q=vec2(c0.x*.87+c0.y*.5,-c0.x*.5+c0.y*.87)+vec2(0.,.62);
  float band=exp(-pow((q.y-.62)*3.2,2.));
  float dust=fbm(q*3.+vec2(t*.004,0.));
  float lanes=smoothstep(.45,.75,fbm(q*7.+3.1));
  vec3 c=vec3(.035,.02,.07);
  c+=vec3(.38,.16,.48)*band*dust*1.3;
  c+=vec3(.75,.25,.45)*band*pow(dust,3.)*1.6;
  c+=vec3(.20,.45,.55)*pow(fbm(q*2.2+7.),3.)*.5;
  c*=1.-.55*lanes*band;
  c+=vec3(1.,.92,.85)*band*exp(-pow((q.y-.62)*9.,2.))*.12;
  for(int k=0;k<2;k++){float sc=k==0?90.:180.;vec2 g=p*sc;vec2 id=floor(g),f=fract(g)-.5;
    float r=h(id+float(k)*7.);if(r>.93){vec2 o=vec2(h(id+3.),h(id+5.))-.5;float d=length(f-o*.7);
      float tw=.6+.4*sin(t*(1.+r*3.)+r*40.);c+=vec3(1.,.95-r*.2,.9)*smoothstep(.09,0.,d)*tw*(k==0?1.:.6)*(.6+band);}}
  return c;}
vec3 skyCol(float y,float s){
  vec3 top=mix(vec3(.16,.10,.30),vec3(.07,.05,.16),s);
  vec3 mid=mix(vec3(.62,.30,.52),vec3(.34,.17,.38),s);
  vec3 low=mix(vec3(.98,.55,.40),vec3(.86,.36,.38),s);
  vec3 hz =mix(vec3(1.,.80,.48),vec3(.98,.55,.34),s);
  vec3 c=mix(hz,low,smoothstep(0.,.12,y));c=mix(c,mid,smoothstep(.10,.30,y));return mix(c,top,smoothstep(.28,.62,y));}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;vec2 p=vec2(uv.x*uAsp,uv.y);
  vec2 dsp=vec2(0.);float ring=0.;
  for(int i=0;i<${NR};i++){vec4 r=uR[i];float age=uT-r.z;if(age<0.||age>2.6)continue;
    vec2 d=p-r.xy;float L=length(d)+1e-4;float fr=age*.32;float k=(L-fr)*16.;
    float w=exp(-k*k)*r.w*(1.-age/2.6);dsp+=d/L*sin((L-fr)*70.)*w*.010;ring+=w*.5+.5*w*sin((L-fr)*70.);}
  float hzY=uHz;
  p+=dsp*mix(1.,.25,smoothstep(hzY-.02,hzY+.04,uv.y));
  uv=vec2(p.x/uAsp,p.y);
  float s=uSun;
  float ph=uT*.42;
  float sandY=.13+.026*sin(ph)+.012*sin(p.x*4.3+uT*.5)+.010*(fbm(vec2(p.x*3.,uT*.12))-.5);
  float reach=.13+.026+.012*sin(p.x*4.3+uT*.5)+.006;
  vec3 col;
  vec2 sunP=vec2(.5*uAsp,hzY+mix(.09,-.04,s));
  hzY+=uTilt.x*(p.x/uAsp-.5)*.05;
  /* the horizon is water, not a ruler: slow rolling swells plus a choppy ripple riding on them */
  float swell=.0045*sin(p.x*9.+uT*.75)+.003*sin(p.x*19.3-uT*1.15+1.3)+.003*(n(vec2(p.x*30.,uT*.9))-.5)*2.+.0018*sin(p.x*53.+uT*2.1);
  hzY+=swell;
  sandY+=uTilt.y*.03;
  float up=uv.y-hzY;
  float glow=exp(-max(up,0.)*mix(3.2,6.5,s));
  vec3 skyC=mix(space(p,uT),skyCol(max(up,0.),s),glow);
  float dy=max(hzY-uv.y,0.);
  vec3 refl=skyCol(dy*1.6,s)*.62;
  refl+=space(vec2(p.x,hzY+dy*2.+.3),uT)*.35*(1.-smoothstep(0.,.3,dy));
  float wav=sin(p.y*140./(dy+.25)+n(vec2(p.x*6.,p.y*30.+uT*.4))*6.+uT*1.4);
  float path=exp(-pow((p.x-sunP.x)/(.07+dy*.5),2.));
  refl+=mix(vec3(1.,.74,.45),vec3(1.,.48,.62),smoothstep(0.,.25,dy))*path*smoothstep(.3,1.,wav)*(.6-.4*s)*(1.-smoothstep(0.,.4,dy));
  float wet=smoothstep(.0035,-.0035,up);
  col=mix(skyC,refl,wet);
  /* light catching the crest of each swell */
  float crestL=exp(-pow(up*420.,2.))*(.5+.5*sin(p.x*60.+uT*1.7));
  col+=mix(vec3(1.,.82,.6),vec3(1.,.6,.7),s)*crestL*(.35+.5*path)*(1.-.4*s);
  /* the sun: a gradient disc (butter on top, hot pink at the waterline) with drifting bands cut through its lower half,
     a slow breathing bloom, and the swells lapping across its foot */
  float sd=length(p-sunP);
  float breathe=.92+.08*sin(uT*.6);
  col+=vec3(1.,.42,.55)*exp(-sd*3.2)*.22*breathe*(1.-.4*s);
  col+=vec3(1.,.72,.42)*exp(-sd*9.)*.38*breathe*(1.-.5*s);
  vec2 sq=(p-sunP)/.078;
  float disc=smoothstep(1.,.95,length(sq));
  float bt=fract(sq.y*4.2+uT*.12);
  float gap=mix(0.,.5,smoothstep(.15,-1.,sq.y));
  disc*=mix(1.,smoothstep(gap,gap+.05,bt),step(sq.y,.15));
  vec3 sunC=mix(vec3(1.,.36,.56),vec3(1.,.95,.62),smoothstep(-.95,.75,sq.y));
  sunC+=vec3(.25,.2,.1)*exp(-dot(sq-vec2(0.,.35),sq-vec2(0.,.35))*2.5);
  col=mix(col,sunC,disc*(1.-wet)*(1.-.3*s));
  /* shore */
  float dw=uv.y-sandY;
  vec3 dry=mix(vec3(.60,.40,.36),vec3(.33,.20,.25),s);
  vec3 sunTint=mix(vec3(1.,.62,.42),vec3(.80,.36,.50),s);
  if(uv.y<sandY+.09){
    if(dw>0.){float sh=1.-smoothstep(0.,.09,dw);
      vec3 under=dry*.75+vec3(.08,.20,.22)*.7;
      col=mix(col,under+col*.3,sh*.6);
      for(int k=0;k<3;k++){float fk=float(k);float cy=sandY+.012+.075*fract(-uT*.09+fk/3.);
        float crest=exp(-pow((uv.y-cy)*260.,2.))*smoothstep(.35,.7,fbm(vec2(p.x*9.+fk*5.,uT*.3+fk)));
        col+=vec3(1.,.93,.9)*crest*.45*(1.-smoothstep(.02,.09,cy-sandY));}
      float lace=fbm(vec2(p.x*16.,p.y*40.-uT*.5));
      col+=vec3(1.,.95,.92)*smoothstep(.6,.78,lace)*sh*sh*.35;}
    float bub=fbm(vec2(p.x*38.,p.y*70.+uT*.8));
    float lip=smoothstep(.016,0.,abs(dw-.004))*(.55+.6*bub);
    col=mix(col,vec3(1.,.95,.92),clamp(lip,0.,1.)*.75);}
  if(dw<0.){
    float d=-dw;
    float grain=h(floor(gl_FragCoord.xy))*.06-.03;
    float rip=sin(p.y*150.+fbm(vec2(p.x*4.,p.y*9.))*9.)*.5+.5;
    float depth=clamp((sandY-uv.y)/max(sandY,.01),0.,1.);
    vec3 sand=dry*(1.-.55*depth)+grain+rip*.025*(1.-depth);
    sand=mix(sand,sunTint*.85,exp(-d*18.)*.25);
    float wet=smoothstep(reach-sandY+.03,0.,d)*.95;
    vec3 mirror=skyCol(d*1.4+.02,s)*.8;
    float glint=exp(-pow((p.x-.5*uAsp)/(.05+d*.8),2.))*(.5+.5*sin(p.y*220.+uT*2.));
    mirror+=vec3(1.,.78,.52)*glint*.6*(1.-s*.6);
    sand=mix(sand,sand*.45+mirror*.75,wet);
    float hl=smoothstep(.006,0.,abs(uv.y-reach))*step(sandY,reach);
    sand=mix(sand,sand*.7,hl*.6);sand+=vec3(1.,.95,.9)*hl*step(.72,h(floor(p*vec2(400.,120.))))*.25;
    vec2 gq=p*160.;float gr=h(floor(gq));
    if(gr>.985){float tw=.5+.5*sin(uT*(2.+gr*6.)+gr*50.);sand+=vec3(1.,.9,.8)*smoothstep(.35,0.,length(fract(gq)-.5))*tw*.5*(1.-depth*.7);}
    col=mix(col,sand,smoothstep(0.,.004,d));}
  col+=vec3(1.,.9,.8)*ring*.06;
  col=mix(col,vec3(.09,.05,.14),.18);
  float v=length((uv-.5)*vec2(1.,1.2));col*=1.-.35*v*v;
  gl_FragColor=vec4(col,1.);}`;

function mount(host){
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cv=document.createElement("canvas");cv.className="ob-fx";cv.setAttribute("aria-hidden","true");host.prepend(cv);
  const gl=cv.getContext("webgl",{alpha:false,antialias:false,powerPreference:"low-power"});
  const setHz=hz=>host.style.setProperty("--hz",((1-hz)*100).toFixed(2)+"%");
  const base0=()=>innerWidth/innerHeight<.8?.56:.46;
  // horizon height (share of the screen below it). null = the default for this screen shape
  const api={ok:false,setSun(){},splashAt(){},tilt(){},base:base0,setHz(v){setHz(v==null?base0():v);},destroy(){cv.remove();}};
  setHz(base0());
  if(!gl){host.classList.add("ob-nogl");return api;}
  let pr;
  try{const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
    pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error("link");}
  catch(e){host.classList.add("ob-nogl");cv.remove();return api;}
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const al=gl.getAttribLocation(pr,"a");gl.enableVertexAttribArray(al);gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
  const U=k=>gl.getUniformLocation(pr,k),uRes=U("uRes"),uHz=U("uHz"),uT=U("uT"),uSun=U("uSun"),uAsp=U("uAsp"),uR=U("uR"),uTilt=U("uTilt");

  let W=1,H=1,asp=1,scale=.5,base=.56,want=null,hzCur=.56,hzGoal=.56;
  function size(){const q=Math.min(devicePixelRatio||1,2)*scale;W=Math.max(2,Math.round(innerWidth*q));H=Math.max(2,Math.round(innerHeight*q));
    cv.width=W;cv.height=H;asp=W/H;gl.viewport(0,0,W,H);gl.uniform2f(uRes,W,H);gl.uniform1f(uAsp,asp);
    base=asp<.8?.56:.46;if(want==null){hzCur=hzGoal=base;}gl.uniform1f(uHz,hzCur);setHz(hzCur);if(still)draw();}

  let t=0,last=performance.now(),sunT=0,sunGoal=0,raf=0,alive=true,lastSpl=0,prev=null;
  const R=[...Array(NR)].map(()=>[0,0,-9,0]);let ri=0;
  const grav={x:0,y:0},lean={x:0,y:0,vx:0,vy:0};
  function splash(x,y,a){R[ri]=[x,y,t,a];ri=(ri+1)%NR;if(still)draw();}
  const toA=(cx,cy)=>({x:cx/innerWidth*asp,y:1-cy/innerHeight});

  function draw(){gl.uniform1f(uT,t);gl.uniform1f(uSun,sunT);gl.uniform2f(uTilt,lean.x,lean.y);
    gl.uniform4fv(uR,new Float32Array(R.flat()));gl.drawArrays(gl.TRIANGLES,0,3);}
  // phones that can't keep up drop to a lower resolution once, instead of stuttering
  let slow=0,checked=0;
  function frame(now){if(!alive)return;const ms=now-last,dt=Math.min(ms/1000,1/30);last=now;t+=dt;
    if(scale>.34&&checked<180){checked++;if(ms>26)slow++;if(checked===180&&slow>90){scale=.34;size();}}
    const tx=Math.max(-1,Math.min(1,grav.x)),ty=Math.max(-1,Math.min(1,grav.y+.1));
    lean.vx+=((tx-lean.x)*14-lean.vx*2.6)*dt;lean.vy+=((ty-lean.y)*14-lean.vy*2.6)*dt;lean.x+=lean.vx*dt;lean.y+=lean.vy*dt;
    sunT+=(sunGoal-sunT)*Math.min(1,dt*2.4);
    if(Math.abs(hzGoal-hzCur)>1e-4){hzCur+=(hzGoal-hzCur)*Math.min(1,dt*5);if(Math.abs(hzGoal-hzCur)<=1e-4)hzCur=hzGoal;gl.uniform1f(uHz,hzCur);setHz(hzCur);}
    draw();raf=requestAnimationFrame(frame);}

  // ripples follow the cursor / finger on the water; a tap drops one exactly where you tapped
  const onMove=e=>{const q=toA(e.clientX,e.clientY);if(prev){const dt=Math.max(t-prev.t,1/120),sp=Math.hypot(q.x-prev.x,q.y-prev.y)/dt;
      if(sp>.25&&t-lastSpl>.08){splash(q.x,q.y,Math.min(1,.25+sp*.25));lastSpl=t;}}prev={...q,t};};
  const onDown=e=>{const q=toA(e.clientX,e.clientY);splash(q.x,q.y,.9);lastSpl=t;};
  const onVis=()=>{if(document.hidden)cancelAnimationFrame(raf);else if(alive&&!still){last=performance.now();raf=requestAnimationFrame(frame);}};
  let g0=null;
  const onOri=e=>{if(e.beta==null)return;if(!g0)g0={b:e.beta,g:e.gamma};const r=Math.PI/180;
    grav.x=Math.sin((e.gamma-g0.g)*r)*1.3;grav.y=-Math.sin((e.beta-g0.b)*r)*1.3-.1;};
  host.addEventListener("pointermove",onMove,{passive:true});
  host.addEventListener("pointerdown",onDown,{passive:true});
  document.addEventListener("visibilitychange",onVis);
  addEventListener("resize",size);
  size();
  if(still){t=4;draw();}else raf=requestAnimationFrame(frame);

  api.ok=true;
  api.base=()=>base;
  api.setHz=v=>{want=v;hzGoal=v==null?base:v;if(still){hzCur=hzGoal;gl.uniform1f(uHz,hzCur);setHz(hzCur);draw();}};
  api.setSun=v=>{sunGoal=Math.max(0,Math.min(1,v));if(still){sunT=sunGoal;draw();}};
  // must be called straight from a tap (iOS only asks for motion inside one)
  api.tilt=()=>{if(still||typeof DeviceOrientationEvent==="undefined")return;
    try{const D=DeviceOrientationEvent;
      if(typeof D.requestPermission==="function")D.requestPermission().then(s=>{if(s==="granted"&&alive)addEventListener("deviceorientation",onOri);}).catch(()=>{});
      else addEventListener("deviceorientation",onOri);}catch(e){}};
  api.destroy=()=>{alive=false;cancelAnimationFrame(raf);removeEventListener("deviceorientation",onOri);removeEventListener("resize",size);
    document.removeEventListener("visibilitychange",onVis);try{const x=gl.getExtension("WEBGL_lose_context");if(x)x.loseContext();}catch(e){}cv.remove();};
  return api;}
window.SHACK_SHORE={mount};
})();
