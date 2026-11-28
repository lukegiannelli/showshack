/* ---- The Show Shack · first-time walkthrough. One question per screen, every screen skippable, nothing needs an account.
   1 welcome · 2 who you love seeing live (feeds Match my music) · 3 where you head out from (drive times, "leave by",
   tonight near you) · 4 your Shack name + leaderboard switch · 5 roll a friend code (🎲 until one feels like you) · 6 done.
   Name + code are kept on this phone ("shack-me-pending") and claimed the first time you sign in (social.js).
   Shown once to first-time visitors who open the app itself (not a friend's night link or a show link).
   Settings → "Replay the welcome" shows it again. ---- */
(()=>{
if(!window.SH)return;
const $=id=>document.getElementById(id),E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const PK="shack-me-pending",DONE="shack-onboarded";
const pend=()=>SH.store.get(PK,{})||{};
const setPend=o=>{try{SH.store.set(PK,{...pend(),...o});}catch(e){}};
const pretty=c=>String(c||"").toLowerCase().replace(/-/g," ");
let step=0,el=null,rolling=false;

function typedNames(){const m=SH.store.get("shack-music",{})||{};return Array.isArray(m.typed)?m.typed:[];}
function addTyped(list){const m=SH.store.get("shack-music",{})||{};const t=new Set([...(Array.isArray(m.typed)?m.typed:[]),...list]);
  try{SH.store.set("shack-music",{typed:[...t].slice(0,200),links:Array.isArray(m.links)?m.links:[],mute:Array.isArray(m.mute)?m.mute:[]});}catch(e){}}
const startLabel=()=>{try{const o=JSON.parse(SH.store.raw("radar-origin")||"null");return o&&o.label?o.label:"";}catch(e){return "";}};
function saveStart(o){try{SH.store.put("radar-origin",JSON.stringify(o));}catch(e){}if(typeof applyOrigin==="function")try{applyOrigin(o);}catch(e){}}

const STEPS=[
  ()=>`<p class="ob-kick">Welcome to</p><h1 class="ob-h">The Show Shack <span aria-hidden="true">🛖</span></h1>
    <p class="ob-p">Every show worth leaving the house for in SoCal: what's on, when, how much and how far. Plus food, afters, and your whole night planned in one link.</p>
    <div class="ob-acts"><button type="button" class="ob-go" data-ob="next">Let's set you up</button></div><p class="ob-fine">Takes about 30 seconds. Skip anything.</p>`,
  ()=>`<h1 class="ob-h">Who do you love seeing live?</h1><p class="ob-p">Artists, DJs, comedians. We'll flag their shows and can ping you when they announce one.</p>
    <form data-obf="music"><input class="ob-in" name="a" placeholder="e.g. Khruangbin, Fred again.., Ali Wong" autocomplete="off" autocapitalize="words" aria-label="Who you love seeing live"></form>
    ${typedNames().length?`<p class="ob-fine">Already have: ${E(typedNames().slice(0,6).join(", "))}</p>`:""}
    <div class="ob-acts"><button type="button" class="ob-go" data-ob="music">Next</button><button type="button" class="ob-skip" data-ob="next">Skip</button></div>`,
  ()=>`<h1 class="ob-h">Where do you usually head out from?</h1><p class="ob-p">A city or ZIP is plenty. It powers drive times, "leave by" pings and what's near you tonight. It stays on your phone.</p>
    <form data-obf="start"><input class="ob-in" name="s" placeholder="e.g. Santa Ana or 92701" autocomplete="address-level2" aria-label="City or ZIP you head out from" value="${E(startLabel())}"></form>
    <button type="button" class="ob-loc" data-ob="loc">📍 Use where I am now</button><p class="ob-msg" id="obMsg" aria-live="polite"></p>
    <div class="ob-acts"><button type="button" class="ob-go" data-ob="start">Next</button><button type="button" class="ob-skip" data-ob="next">Skip</button></div>`,
  ()=>{const p=pend();return `<h1 class="ob-h">What should friends call you?</h1><p class="ob-p">Your name on the Shack: on nights you plan and, if you want, the SoCal leaderboard.</p>
    <form data-obf="name"><input class="ob-in" name="n" maxlength="30" placeholder="Your name" autocomplete="nickname" aria-label="Your Shack name" value="${E(p.name||"")}"></form>
    <label class="ob-tog"><input type="checkbox" name="lb"${p.lb?" checked":""}> Put me on the SoCal leaderboard <small>(name, venues and nights out; you can switch it off any time)</small></label>
    <div class="ob-acts"><button type="button" class="ob-go" data-ob="name">Next</button><button type="button" class="ob-skip" data-ob="next">Skip</button></div>`;},
  ()=>{const p=pend();return `<h1 class="ob-h">Roll your friend code</h1><p class="ob-p">Friends add you with it. Keep rolling till one feels like you.</p>
    <div class="ob-code" id="obCode" aria-live="polite">${p.code?E(pretty(p.code)):"…"}</div>
    <div class="ob-acts"><button type="button" class="ob-dice" data-ob="roll" aria-label="Roll a new code">🎲 Roll again</button></div>
    <div class="ob-acts"><button type="button" class="ob-go" data-ob="next">This one's me</button><button type="button" class="ob-skip" data-ob="next">Skip</button></div>`;},
  ()=>{const p=pend(),st=startLabel(),bits=[p.name&&`<li><span>Name</span><b>${E(p.name)}</b></li>`,p.code&&`<li><span>Friend code</span><b>${E(pretty(p.code))}</b></li>`,st&&`<li><span>Heading out from</span><b>${E(st)}</b></li>`].filter(Boolean).join("");
    return `<h1 class="ob-h">You're in <span aria-hidden="true">🙌</span></h1>${bits?`<ul class="ob-sum">${bits}</ul>`:""}
    <p class="ob-p">${p.name||p.code?"It's saved on this phone. Sign in on the You tab (free, just your email) to claim your name and code, sync across devices, add friends and get reminders.":"Sign in on the You tab any time (free, just your email) to sync across devices, add friends and get reminders."}</p>
    <div class="ob-acts"><button type="button" class="ob-go" data-ob="finish">Start exploring</button><button type="button" class="ob-skip" data-ob="signin">Sign in now</button></div>`;}
];

// anonymous drop-off counts: how many devices reached each step (track.js; one count per device per day)
const STEPK=["ob_1_welcome","ob_2_artists","ob_3_start","ob_4_name","ob_5_code","ob_6_done"];
const track=k=>{try{if(SH.track)SH.track(k);}catch(e){}};
function draw(){if(!el)return;const n=STEPS.length;track(STEPK[step]);
  el.querySelector(".ob-in-wrap").innerHTML=STEPS[step]();
  el.querySelector(".ob-dots").innerHTML=Array.from({length:n},(_,i)=>`<i class="${i===step?"on":i<step?"done":""}"></i>`).join("");
  el.querySelector("[data-ob=back]").hidden=step===0;
  const f=el.querySelector(".ob-in");if(f&&step!==0)setTimeout(()=>f.focus({preventScroll:true}),250);
  if(step===4&&!pend().code)roll();}
function go(i){step=Math.max(0,Math.min(STEPS.length-1,i));draw();}
const msg=t=>{const m=$("obMsg");if(m)m.textContent=t;};

async function roll(){if(rolling)return;rolling=true;const c=$("obCode");if(c)c.classList.add("spin");
  try{const code=await SH.rpc("preview_friend_code",{});if(typeof code==="string"&&code){setPend({code});if(c){c.textContent=pretty(code);}}}
  catch(e){if(c)c.textContent="you'll get one when you sign in";}
  setTimeout(()=>{const c2=$("obCode");if(c2)c2.classList.remove("spin");rolling=false;},350);}

async function act(a,btn){const form=el.querySelector("form");
  if(a==="next"){go(step+1);return;}
  if(a==="back"){go(step-1);return;}
  if(a==="music"){const v=form?form.a.value:"";const names=v.split(/[,\n]/).map(s=>s.trim()).filter(s=>s.length>1).slice(0,30);if(names.length)addTyped(names);go(step+1);return;}
  if(a==="loc"){if(!navigator.geolocation){msg("Location isn't available here. Type a city instead.");return;}msg("Finding you…");
    navigator.geolocation.getCurrentPosition(p=>{const la=p.coords.latitude,lo=p.coords.longitude;
      if(Math.abs(la-34)>3||Math.abs(lo+118)>3){msg("That's outside SoCal. Type the city you usually head out from.");return;}
      saveStart({address:"My location",lat:Math.round(la*1e3)/1e3,lon:Math.round(lo*1e3)/1e3,label:"Near you"});msg("Got it ✓");setTimeout(()=>go(step+1),500);},
      ()=>msg("Couldn't get your location. Type a city or ZIP instead."),{timeout:9000,maximumAge:600000});return;}
  if(a==="start"){const t=form?form.s.value.trim():"";if(!t||t===startLabel()){go(step+1);return;}
    btn.disabled=true;msg("Finding it…");let g=null;try{g=typeof geocode==="function"?await geocode(t):null;}catch(e){}btn.disabled=false;
    if(!g){msg("Couldn't place that. Try a city name, like \"Costa Mesa\".");return;}
    saveStart({address:t,lat:g.lat,lon:g.lon,label:g.label||t,approx:!!g.approx});go(step+1);return;}
  if(a==="name"){const n=form?form.n.value.trim().slice(0,30):"",lb=!!el.querySelector("[name=lb]:checked");setPend({...(n?{name:n}:{}),lb});go(step+1);return;}
  if(a==="roll"){roll();return;}
  if(a==="finish"||a==="signin"){close();if(a==="signin"&&window.SHACK_YOU)SHACK_YOU.open("signin");return;}
  if(a==="skipall"){track("ob_skip");close();return;}}

function close(){if(!el)return;try{SH.store.put(DONE,"1");}catch(e){}el.classList.add("out");const d=el;el=null;
  document.documentElement.classList.remove("ob-on");setTimeout(()=>{d.close&&d.close();d.remove();},260);}
function open(){if(el)return;step=0;el=document.createElement("dialog");el.className="ob";el.setAttribute("aria-label","Welcome to The Show Shack");
  el.innerHTML=`<div class="ob-top"><button type="button" class="ob-back" data-ob="back" aria-label="Back">←</button><div class="ob-dots" aria-hidden="true"></div><button type="button" class="ob-x" data-ob="skipall">Skip</button></div><div class="ob-in-wrap"></div>`;
  document.body.appendChild(el);document.documentElement.classList.add("ob-on");
  el.addEventListener("click",ev=>{const b=ev.target.closest("[data-ob]");if(b){ev.preventDefault();act(b.dataset.ob,b);}});
  el.addEventListener("submit",ev=>{ev.preventDefault();const f=ev.target.dataset.obf;act(f,el.querySelector(`[data-ob="${f}"]`)||ev.target);});
  el.addEventListener("cancel",ev=>{ev.preventDefault();close();});
  if(el.showModal)el.showModal();else el.setAttribute("open","");draw();}

window.SHACK_ONBOARD={open};
// first visit to the app itself: not a shared night (#n= / #L=), a show link (#e-…), or a home-screen shortcut
let done=false;try{done=!!SH.store.raw(DONE);}catch(e){}
// (index.html saves the address before the app tidies it: NIGHT_HASH / SHACK_SEARCH)
const deep=/^#./.test(window.NIGHT_HASH||location.hash||"")||/[?&](n|night|go|get|by)=/.test(window.SHACK_SEARCH||location.search||"");
if(window.SHACK_FIRST&&!done&&!deep)setTimeout(()=>{if(!document.querySelector("dialog[open]:modal,#nightView"))open();},700);
})();
