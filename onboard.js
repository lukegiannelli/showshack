/* ---- The Show Shack · first-time walkthrough. A dusk shoreline (shore.js): the question sits in the sky, the answers float
   on the sea. One question per screen, every screen skippable, nothing needs an account.
   1 welcome (the tap also asks for motion, so tilting leans the sea) · 2 your music: a playlist/profile link or typed
   artists (music.js) · 3 where you head out from · 4 max drive · 5 carpool · 6 getting home (+ MPG and $/gal for drivers)
   · 7 food, drinks each, monthly fun budget · 8 summary.
   Steps 3-7 fill the Plan a night box on Saved: the walkthrough sets those same controls and fires their own change
   events, so drive times, gas splits and every Night out price use the answers right away (app.js keeps one source).
   Name, friend code and the leaderboard live on the You tab. Shown once to first-time visitors who open the app itself
   (not a friend's night link or a show link). Settings → "Replay the welcome" shows it again. ---- */
(()=>{
if(!window.SH)return;
const $=id=>document.getElementById(id),E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DONE="shack-onboarded";
let step=0,el=null,shore=null,linkJob=null,linkRes=null;

const startLabel=()=>{try{const o=JSON.parse(SH.store.raw("radar-origin")||"null");return o&&o.label?o.label:"";}catch(e){return "";}};
const startObj=()=>{try{return JSON.parse(SH.store.raw("radar-origin")||"null");}catch(e){return null;}};
function saveStart(o){try{SH.store.put("radar-origin",JSON.stringify(o));}catch(e){}if(typeof applyOrigin==="function")try{applyOrigin(o);}catch(e){}}
const prefs=()=>{try{return JSON.parse(SH.store.raw("radar-prefs")||"{}")||{};}catch(e){return {};}};
// set a Plan-a-night control and let the app's own handler save + redraw
function setCtl(id,v,ev){const c=$(id);if(!c)return;c.value=String(v);c.dispatchEvent(new Event(ev||"change",{bubbles:true}));}
const typedNames=()=>{const m=SH.store.get("shack-music",{})||{};return Array.isArray(m.typed)?m.typed:[];};
function addTyped(list){if(window.SHACK_MUSIC&&SHACK_MUSIC.addTyped){SHACK_MUSIC.addTyped(list);return;}
  const m=SH.store.get("shack-music",{})||{};const t=new Set([...(Array.isArray(m.typed)?m.typed:[]),...list]);
  try{SH.store.set("shack-music",{typed:[...t].slice(0,200),links:Array.isArray(m.links)?m.links:[],mute:Array.isArray(m.mute)?m.mute:[]});}catch(e){}}

// how many shows fall inside each drive time (only once we know where you start)
function within(m){if(!startObj()||typeof driveEstimate!=="function"||typeof state!=="object"||!Array.isArray(state.events))return null;
  let n=0;for(const e of state.events){if(e.lat==null)continue;const d=driveEstimate(e.lat,e.lon);if(d&&d.mins<=m)n++;}return n;}

const chip=(grp,val,label,on,sub)=>`<button type="button" class="ob-chip" data-pick="${grp}" data-v="${E(val)}" aria-pressed="${on}">${label}${sub?`<small>${sub}</small>`:""}</button>`;
const row=(grp,label,items)=>`<div class="ob-row ob-bob" role="group" aria-label="${E(label)}">${items}</div>`;
const lab=t=>`<p class="ob-lab">${t}</p>`;
const acts=(go,skip)=>`<div class="ob-acts"><button type="button" class="ob-go" data-ob="${go}">Next</button>${skip?`<button type="button" class="ob-skip" data-ob="next">Skip</button>`:""}</div>`;
const msgP=`<p class="ob-msg" id="obMsg" aria-live="polite"></p>`;

const STEPS=[
  {k:"ob_1_welcome",h:"Welcome, traveler.",p:"Every show worth leaving the house for in SoCal: what's on, when, how much and how far. Tell us a little and we'll tune the tides to you.",
   sea:()=>`<div class="ob-acts ob-bob"><button type="button" class="ob-go" data-ob="hello">Let's toss you a line</button></div>`},
  {k:"ob_2_artists",h:"What's in your ears?",p:"Spotify, Apple Music, YouTube or SoundCloud: drop a public playlist or profile link and we'll find their shows. Or just type a few names.",
   sea:()=>`<input class="ob-in ob-bob" name="l" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Paste a playlist or profile link" aria-label="Playlist or profile link">
     <input class="ob-in ob-bob" name="a" autocomplete="off" autocapitalize="words" placeholder="Or type artists: Khruangbin, Fred again.." aria-label="Artists you love seeing live">
     ${typedNames().length?`<p class="ob-fine">Already have: ${E(typedNames().slice(0,6).join(", "))}</p>`:""}${msgP}${acts("music",true)}`},
  {k:"ob_3_start",h:"Where do you push off from?",p:"A city or ZIP is plenty. It powers drive times and \"leave by\" pings, and it stays on your phone.",
   sea:()=>`<input class="ob-in ob-bob" name="s" autocomplete="address-level2" placeholder="e.g. Santa Ana or 92701" aria-label="City or ZIP you head out from" value="${E(startLabel())}">
     <div class="ob-row ob-bob"><button type="button" class="ob-chip" data-ob="loc">📍 Use where I am now</button></div>${msgP}${acts("start",true)}`},
  {k:"ob_4_range",h:"How far will you paddle?",p:"Shows past this drive stay hidden until you widen it. You can change it any time.",
   sea:()=>{const cur=+prefs().maxDrive||180;
     return row("drive","Max drive",[[15,"15 min"],[30,"30 min"],[60,"1 hr"],[180,"Any"]].map(([v,l])=>{const n=v<180?within(v):null;
       return chip("drive",v,l,cur===v,n!=null?`${n} show${n===1?"":"s"}`:"");}).join(""))+acts("next")}},
  {k:"ob_5_crew",h:"Who's in the boat?",p:"Usually rolling solo, or with a carpool? Gas and rideshare get split this many ways.",
   sea:()=>{const cur=+prefs().car||1;return row("car","Carpool",[1,2,3,4,5].map(v=>chip("car",v,v===1?"Just me":String(v),cur===v)).join(""))+acts("next")}},
  {k:"ob_6_ride",h:"How do you get home?",p:"Drivers: your car's MPG and the gas price turn drive times into real dollars.",
   sea:()=>{const pr=prefs(),cur=pr.home||"drive";
     return row("home","Getting home",[["drive","Sober driver"],["ride","Rideshare"],["transit","Transit"]].map(([v,l])=>chip("home",v,l,cur===v)).join(""))+
     `<div class="ob-two ob-bob" id="obCar"${cur==="drive"?"":" hidden"}><label>${lab("Driver MPG")}<input class="ob-in" name="mpg" type="number" inputmode="decimal" min="5" max="150" step="1" value="${E(+pr.mpg>0?+pr.mpg:25)}"></label>
       <label>${lab("$ / gal")}<input class="ob-in" name="gal" type="number" inputmode="decimal" min="1" max="15" step="0.05" value="${E((+pr.gas>0?+pr.gas:5.85).toFixed(2))}"></label></div>${acts("ride")}`}},
  {k:"ob_7_haul",h:"What's the night worth?",p:"Food and drinks go into every Night out price. A monthly budget is optional.",
   sea:()=>{const pr=prefs(),f=pr.food!=null?+pr.food:0,d=pr.drinks!=null?+pr.drinks:0;
     return lab("Food")+row("food","Food",[[0,"Skip"],[15,"Quick bite ~$15"],[30,"Sit-down ~$30"],[60,"Nice dinner ~$60"]].map(([v,l])=>chip("food",v,l,f===v)).join(""))+
     lab("Drinks each")+row("drinks","Drinks each",[[0,"None"],[1,"1"],[2,"2"],[3,"3"],[4,"4+"]].map(([v,l])=>chip("drinks",v,l,d===v)).join(""))+
     `<input class="ob-in ob-bob" name="bud" type="number" inputmode="numeric" min="0" step="10" placeholder="Monthly fun budget $ (optional)" aria-label="Monthly fun budget in dollars" value="${+pr.budget>0?E(pr.budget):""}">`+acts("haul")}},
  {k:"ob_6_done",h:"Washed up on shore",p:"You're set. Change any of this later on the You tab.",
   sea:()=>{const pr=prefs(),st=startLabel(),tn=typedNames();
     const mus=linkRes&&linkRes.ok?`${E(linkRes.title||"Your link")}${linkRes.artists?` · ${linkRes.artists} artists`:""}`:linkJob?"Reading your link…":tn.length?E(tn.slice(0,3).join(", "))+(tn.length>3?` +${tn.length-3}`:""):"";
     const home={drive:`Sober driver · ${+pr.mpg>0?+pr.mpg:25} mpg`,ride:"Rideshare",transit:"Transit"}[pr.home||"drive"];
     const food={0:"",15:"Quick bite",30:"Sit-down",60:"Nice dinner"}[pr.food??0]||"",dr=+pr.drinks||0;
     const bits=[mus&&["Music",mus],st&&["Heading out from",E(st)],["Max drive",(+pr.maxDrive||180)>=180?"Any":`${pr.maxDrive} min`],
       ["Crew",(+pr.car||1)>1?`${pr.car} people`:"Just you"],["Getting home",home],
       (food||dr)&&["Food · drinks",[food,dr?`${dr>=4?"4+":dr} drink${dr===1?"":"s"} each`:""].filter(Boolean).join(" · ")],
       +pr.budget>0&&["Monthly budget","$"+E(pr.budget)]].filter(Boolean);
     return `<ul class="ob-sum ob-bob">${bits.map(([a,b])=>`<li><span>${a}</span><b>${b}</b></li>`).join("")}</ul>
       <div class="ob-acts"><button type="button" class="ob-go" data-ob="finish">Start exploring</button><button type="button" class="ob-skip" data-ob="signin">Sign in to sync and add friends</button></div>`}}
];

// anonymous drop-off counts: how many devices reached each step (track.js; one count per device per day)
const track=k=>{try{if(SH.track)SH.track(k);}catch(e){}};
const msg=t=>{const m=$("obMsg");if(m)m.textContent=t;};
const touchy=matchMedia("(pointer:coarse)").matches;

function draw(dir){if(!el)return;const s=STEPS[step],n=STEPS.length;track(s.k);
  if(shore)shore.setSun(step/(n-1));
  const sky=el.querySelector(".ob-sky"),sea=el.querySelector(".ob-sea");
  const paint=()=>{sky.innerHTML=`<h1 class="ob-h" id="obH">${s.h}</h1><p class="ob-p">${s.p}</p>`;sea.innerHTML=s.sea();sea.scrollTop=0;fit();
    sky.classList.remove("out");sea.classList.remove("out");
    if(!touchy){const f=sea.querySelector(".ob-in");if(f&&step)setTimeout(()=>f.focus({preventScroll:true}),200);}};
  if(dir){sky.classList.add("out");sea.classList.add("out");setTimeout(paint,220);}else paint();
  el.querySelector(".ob-dots").innerHTML=Array.from({length:n},(_,i)=>`<i class="${i===step?"on":i<step?"done":""}"></i>`).join("");
  el.querySelector("[data-ob=back]").hidden=step===0;}
// Slides with more answers raise the horizon so every button sits on the water, never under the sand or off-screen.
// The sky keeps room for the question, plus room for the sun while it's still up (it sinks as you go).
function fit(){if(!el)return;const sky=el.querySelector(".ob-sky"),sea=el.querySelector(".ob-sea"),H=el.clientHeight;if(!H)return;
  const kids=[...sea.children].filter(k=>k.offsetParent);const last=kids[kids.length-1];if(!last)return;
  const need=last.offsetTop+last.offsetHeight+6,bot=H-(sea.offsetTop+sea.offsetHeight);
  const sk=[...sky.children].reduce((a,k)=>a+k.offsetHeight,0)+12;
  const sunUp=.09-.13*(step/(STEPS.length-1))+.078,room=Math.max(.035,Math.min(.11,sunUp+.02));
  el.style.setProperty("--room",(room*100).toFixed(2)+"%");
  const base=shore&&shore.base?shore.base():(innerWidth/innerHeight<.8?.56:.46);
  const topMin=(sky.offsetTop+sk)/H+room, topFit=(H-bot-need)/H-.02;   // horizon as a share from the top
  let top=Math.min(1-base,topFit);top=Math.max(top,topMin,.22);
  const v=top>=1-base-1e-3?null:1-top;
  if(shore&&shore.setHz)shore.setHz(v);else el.style.setProperty("--hz",((v==null?1-base:top)*100).toFixed(2)+"%");}
function go(i){const was=step;step=Math.max(0,Math.min(STEPS.length-1,i));draw(step-was||1);}

function pick(b){const g=b.dataset.pick,v=b.dataset.v;
  b.parentNode.querySelectorAll("[data-pick]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  if(g==="drive")setCtl("maxDrive",v,"input");
  else if(g==="car")setCtl("carSel",v);
  else if(g==="home"){setCtl("homeSel",v);const c=$("obCar");if(c)c.hidden=v!=="drive";}
  else if(g==="food")setCtl("foodSel",v);
  else if(g==="drinks")setCtl("drinkSel",v);}

async function act(a,btn){const sea=el.querySelector(".ob-sea"),val=n=>{const i=sea.querySelector(`[name="${n}"]`);return i?i.value.trim():"";};
  if(a==="next"){go(step+1);return;}
  if(a==="back"){go(step-1);return;}
  if(a==="hello"){if(shore)shore.tilt();go(step+1);return;}
  if(a==="music"){const names=val("a").split(/[,\n]/).map(s=>s.trim()).filter(s=>s.length>1).slice(0,30);if(names.length)addTyped(names);
    const l=val("l");
    if(l){if(!/^https?:\/\/\S*(spotify|apple|youtu|soundcloud)/i.test(l)){msg("That doesn't look like a Spotify, Apple Music, YouTube or SoundCloud link.");return;}
      // reading a link can take 20 s: let it run while you answer the rest; the summary shows how it went
      if(window.SHACK_MUSIC&&SHACK_MUSIC.addLink){linkRes=null;linkJob=SHACK_MUSIC.addLink(l).then(r=>{linkRes=r;linkJob=null;if(el&&step===STEPS.length-1)draw();});}}
    go(step+1);return;}
  if(a==="loc"){if(!navigator.geolocation){msg("Location isn't available here. Type a city instead.");return;}msg("Finding you…");
    navigator.geolocation.getCurrentPosition(p=>{const la=p.coords.latitude,lo=p.coords.longitude;
      if(Math.abs(la-34)>3||Math.abs(lo+118)>3){msg("That's outside SoCal. Type the city you usually head out from.");return;}
      saveStart({address:"My location",lat:Math.round(la*1e3)/1e3,lon:Math.round(lo*1e3)/1e3,label:"Near you"});msg("Got it ✓");setTimeout(()=>go(step+1),500);},
      ()=>msg("Couldn't get your location. Type a city or ZIP instead."),{timeout:9000,maximumAge:600000});return;}
  if(a==="start"){const t=val("s");if(!t||t===startLabel()){go(step+1);return;}
    btn.disabled=true;msg("Finding it…");let g=null;try{g=typeof geocode==="function"?await geocode(t):null;}catch(e){}btn.disabled=false;
    if(!g){msg("Couldn't place that. Try a city name, like \"Costa Mesa\".");return;}
    saveStart({address:t,lat:g.lat,lon:g.lon,label:g.label||t,approx:!!g.approx});go(step+1);return;}
  if(a==="ride"){if((prefs().home||"drive")==="drive"){const m=+val("mpg"),g=+val("gal");
      if(m>=5&&m<=150)setCtl("mpgIn",m);if(g>=1&&g<=15)setCtl("gasIn",g.toFixed(2));}
    go(step+1);return;}
  if(a==="haul"){const b=val("bud");if(b!==""&&+b>=0)setCtl("budgetIn",Math.round(+b));go(step+1);return;}
  if(a==="finish"||a==="signin"){close();if(a==="signin"&&window.SHACK_YOU)SHACK_YOU.open("signin");return;}
  if(a==="skipall"){track("ob_skip");close();return;}}

let fitT=0;const refit=()=>{clearTimeout(fitT);fitT=setTimeout(fit,120);};
function close(){if(!el)return;removeEventListener("resize",refit);try{SH.store.put(DONE,"1");}catch(e){}el.classList.add("out");const d=el,sh=shore;el=null;shore=null;
  document.documentElement.classList.remove("ob-on");setTimeout(()=>{if(sh)sh.destroy();d.close&&d.close();d.remove();},260);}
function open(){if(el)return;step=0;linkJob=null;linkRes=null;el=document.createElement("dialog");el.className="ob";el.setAttribute("aria-labelledby","obH");
  el.innerHTML=`<div class="ob-top"><button type="button" class="ob-back" data-ob="back" aria-label="Back">←</button><div class="ob-dots" aria-hidden="true"></div><button type="button" class="ob-x" data-ob="skipall">Skip all</button></div>
    <div class="ob-sky ob-gut" aria-live="polite"></div><form class="ob-sea ob-gut" novalidate></form>`;
  document.body.appendChild(el);document.documentElement.classList.add("ob-on");
  if(window.SHACK_SHORE)try{shore=SHACK_SHORE.mount(el);}catch(e){shore=null;}
  el.addEventListener("click",ev=>{const p=ev.target.closest("[data-pick]");if(p){ev.preventDefault();pick(p);return;}
    const b=ev.target.closest("[data-ob]");if(b){ev.preventDefault();act(b.dataset.ob,b);}});
  // Enter in a box = that slide's main button
  el.addEventListener("submit",ev=>{ev.preventDefault();const g=el.querySelector(".ob-sea .ob-go");if(g)act(g.dataset.ob,g);});
  el.addEventListener("focusin",ev=>{if(touchy&&ev.target.matches(".ob-in"))setTimeout(()=>ev.target.scrollIntoView({block:"center",behavior:"smooth"}),300);});
  el.addEventListener("cancel",ev=>{ev.preventDefault();close();});
  addEventListener("resize",refit);
  if(el.showModal)el.showModal();else el.setAttribute("open","");draw(0);}

window.SHACK_ONBOARD={open};
// first visit to the app itself: not a shared night (#n= / #L=), a show link (#e-…), or a home-screen shortcut
let done=false;try{done=!!SH.store.raw(DONE);}catch(e){}
// (index.html saves the address before the app tidies it: NIGHT_HASH / SHACK_SEARCH)
const deep=/^#./.test(window.NIGHT_HASH||location.hash||"")||/[?&](n|night|go|get|by)=/.test(window.SHACK_SEARCH||location.search||"");
// a modal already open (":modal" isn't understood by older browsers, so fall back to any open dialog)
const modalOpen=()=>{try{return !!document.querySelector("dialog[open]:modal,#nightView");}catch(e){return !!document.querySelector("dialog[open],#nightView");}};
if(window.SHACK_FIRST&&!done&&!deep&&!SH.isBot)setTimeout(()=>{if(!modalOpen())open();},700);
})();
