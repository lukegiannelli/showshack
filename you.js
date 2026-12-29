/* ---- The Show Shack · You tab. One place for your account, sync, reminders, your name, sharing and help:
   · You sheet (bottom tab): sign-in + sync (cloud.js), reminders (push), your Shack name (social.js), Share, report a
     missing show, settings, and for the owner: Review (flyer shows + missing-show reports + weekly coverage gaps).
   · Share sheet: one place for every kind of share (passport picture, compare passports, share the app, send a night).
   · Gentle sign-in nudge after your 3rd ★ (once). One-time explainer of ★ Interested / Follow / ✓ Been on Saved.
   · Offline: anything that needs the internet says so instead of failing quietly.
   · Empty search: venue suggestions + "add it from a flyer" / "tell us it's missing". ---- */
(()=>{
if(!window.SH||!window.SHACK_CLOUD)return;
const C=window.SHACK_CLOUD,$=id=>document.getElementById(id);
const E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const say=(m,a,f)=>{if(window.NIGHT&&NIGHT.toast)NIGHT.toast(m,a,f);};
const dlgOpen=d=>{if(!d.open){if(d.showModal)d.showModal();else d.setAttribute("open","");}},dlgClose=d=>{d.close?d.close():d.removeAttribute("open");};
const VAPID="BEtEpmMDVDp_B9DwYCAcK_whdpEXTK1sHCgId6DHcv1EFGUWwJoieTdvSiy01DmAExShwfzWu4PA3yJzIhb9-nc";   // public half of the push key (safe to publish)
let counts=[];
const FEAT={ob_1_welcome:"Walkthrough 1: saw the welcome",ob_2_artists:"Walkthrough 2: music",ob_3_start:"Walkthrough 3: start point",ob_4_range:"Walkthrough 4: max drive",ob_5_crew:"Walkthrough 5: carpool",ob_6_ride:"Walkthrough 6: getting home",ob_7_haul:"Walkthrough 7: food & budget",ob_6_done:"Walkthrough: finished",ob_4_name:"Walkthrough (old): name",ob_5_code:"Walkthrough (old): friend code",ob_skip:"Walkthrough: skipped out",ob_claim_nudge:"Tapped 'sign in to claim'",tab_shows:"Opened Shows",tab_map:"Opened Map",tab_venues:"Opened Venues",tab_saved:"Opened Saved",tab_plan:"Opened Plan",tab_you:"Opened You",share:"Used the Share sheet",
  flyer_open:"Opened Add a flyer",flyer_add:"Added a flyer show",signin:"Signed in",reminders_on:"Turned on reminders",music_match:"Matched their music",ears_tap:"Tapped Match My Music",
  tonight_tap:"Tapped Still on tonight",star:"Starred a show",stamp:"Stamped a venue",search_none:"Search found nothing",add_missing:"Tapped add-missing",follow:"Followed a venue",night_send:"Sent a night",friend_add:"Added a friend"};
let admin=false,review=null,remState=null,remMsg="",missMsg="",missDraft="";

/* ===== offline: say so up front for things that need the internet ===== */
const NEEDS_NET="[data-cl],[data-cl-form] button,[data-so],[data-so-form] button,#bFlyAdd,[data-fly='signin'],[data-rem],[data-miss-form] button,[data-adm],[data-qflyer]";
addEventListener("click",ev=>{if(navigator.onLine)return;const t=ev.target.closest(NEEDS_NET);if(!t||t.matches("[data-cl='x'],[data-rem='close']"))return;
  ev.preventDefault();ev.stopImmediatePropagation();say("That needs internet. You're offline right now, so try again once you're back.");},true);
addEventListener("submit",ev=>{if(navigator.onLine)return;if(!ev.target.closest("[data-cl-form],[data-so-form],[data-fly-form],[data-miss-form]"))return;
  ev.preventDefault();ev.stopImmediatePropagation();say("That needs internet. You're offline right now, so try again once you're back.");},true);

/* ===== the You sheet ===== */
function youHTML(){const u=C.user,owner=SH.store.raw("shack-owner")==="1";
  return `<div class="btitle byou-title"><h1 id="bYouH">You</h1><p class="byou-hi">${u?`Hey, <span id="bYouName">${E((window.SHACK_ME&&SHACK_ME()||{}).full||"there")}</span>`:"Make the Shack yours"}</p></div>
    ${u?"":`<p class="bset-p byou-lede">Everything works without an account. Sign in (just your email, free) to sync across devices and get reminders.</p>`}
    ${bbSec()}
    ${nightsSec()}
    ${recapSec()}
    ${passSec()}
    <section class="byou-sec byou-plan" id="bYouPlan"><h3>🌊 Your nights out</h3><p class="bset-p">Where you leave from, who's rolling with you, and what you want to spend. Drive times, the map rings and every Night out price use these.</p></section>
    ${window.SHACK_TIX?SHACK_TIX.sectionHTML():""}
    <section class="byou-sec" style="--vc:#8fb0ff"><h3>☁ Account &amp; sync</h3>${window.shackSocialHTML?shackSocialHTML():""}${window.shackCloudHTML?shackCloudHTML():""}</section>
    <details class="byou-more" data-ymore${moreOpen()?" open":""}><summary><span>More</span><small>${E(moreList())}</small></summary>
    ${window.SHACK_MUSIC?SHACK_MUSIC.sectionHTML():""}
    ${remShown()?`<section class="byou-sec" style="--vc:#ffd23f"><h3>🔔 Reminders</h3><div id="bRem">${remHTML()}</div></section>`:""}
    ${u?`<section class="byou-sec" style="--vc:#7ee0b8"><h3>📅 Shows in your calendar</h3><div id="bCal">${calHTML()}</div></section>`:""}
    <section class="byou-sec"><h3>↗ Share</h3><p class="bset-p">Your year, your passport, a night plan, or the Shack itself.</p><div class="bset-acts"><button type="button" data-yshare="all">Open the Share sheet</button></div></section>
    <section class="byou-sec" style="--vc:#ffb347"><h3>🏷 Missing a show?</h3><div id="bMiss">${missHTML()}</div></section>
    </details>
    ${u&&(admin||owner)?`<section class="byou-sec byou-adm"><h3>📊 Owner: Hivemind808 &amp; review</h3>${insHTML()}<div id="bAdm">${admHTML(owner)}</div></section>`:""}
    <div class="bset-acts byou-foot"><button type="button" data-yset>⚙ Settings &amp; your data</button></div><p class="bset-p byou-priv"><a href="privacy.html">Privacy</a></p>`;}
/* ===== bulletin board: updates on your starred shows (just went on sale), worked out in app.js.
   Each note stays until you clear it (×). The You tab gets a dot for an unseen note until you open You.
   Price-drop notes were cut in Dec 2026 (they needed constant upkeep). */
const BBK="shack-bb-gone",BBS="shack-bb-seen";
const bbGone=()=>new Set(SH.store.get(BBK,[])||[]);
const bbItems=()=>{const g=bbGone();return (window.SHACK_BULLETIN||[]).filter(x=>!g.has(x.id));};
function bbHide(ids){const g=[...bbGone(),...ids];SH.store.set(BBK,[...new Set(g)].slice(-150));bbDot();
  const sec=$("bYouBB");if(sec)sec.outerHTML=bbSec()||"";}
function bbDot(){const t=$("bYouTab"),seen=new Set(SH.store.get(BBS,[])||[]);if(t)t.classList.toggle("bdot",bbItems().some(x=>!seen.has(x.id)));}
function bbSeen(){const xs=bbItems();if(!xs.length)return;SH.store.set(BBS,[...new Set([...(SH.store.get(BBS,[])||[]),...xs.map(x=>x.id)])].slice(-150));bbDot();}
function bbSec(){const xs=bbItems();if(!xs.length)return "";
  const d=s=>{const x=new Date(String(s||"").slice(0,10)+"T12:00");return isNaN(x)?"":x.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});};
  return `<section class="byou-sec bbb" id="bYouBB" aria-labelledby="bYouBBH"><div class="bbb-h"><h3 id="bYouBBH">📌 Bulletin board</h3>${xs.length>1?`<button type="button" class="bbb-all" data-bb-all>Clear all</button>`:""}</div>
    <ul class="bbb-list">${xs.map(x=>`<li class="bbb-note bbb-${E(x.c)}"><button type="button" class="bbb-go" data-bb-go="${E(x.hid)}"><b>${E(x.title)}</b><span>${E(x.t)}${x.start?` · ${E(d(x.start))}`:""}</span></button><button type="button" class="bbb-x" data-bb-x="${E(x.id)}" aria-label="Clear this note about ${E(x.title)}">×</button></li>`).join("")}</ul></section>`;}
document.addEventListener("shack-bulletin",()=>{const d=$("bYou");if(d&&d.open){const sec=$("bYouBB"),h=bbSec();if(sec)sec.outerHTML=h;else if(h)redrawYou();bbSeen();}bbDot();});
document.addEventListener("click",ev=>{
  const x=ev.target.closest("[data-bb-x]");if(x){bbHide([x.dataset.bbX]);return;}
  if(ev.target.closest("[data-bb-all]")){bbHide(bbItems().map(i=>i.id));return;}
  const go=ev.target.closest("[data-bb-go]");if(go){const id=go.dataset.bbGo,t=document.querySelector('#bTabs [data-tab="saved"]');if(t)t.click();
    if(window.BUI&&BUI.openCard)setTimeout(()=>BUI.openCard(id),80);}});
// Nights out: "5 planned · 3 played", plus ONE question about your latest past night you haven't answered (last 2 weeks)
const isoDay=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
function nightStats(){const L=window.NIGHT&&NIGHT.nlog?NIGHT.nlog():{},xs=Object.values(L),m=isoDay(new Date()).slice(0,7);
  return {L,planned:xs.length,played:xs.filter(x=>x.g===1).length,mPlayed:xs.filter(x=>x.g===1&&String(x.d).startsWith(m)).length};}
// monthly recap: this month so far, or last month during the first week of a new one. Shown once there's something.
function recapData(){const now=new Date(),early=now.getDate()<=7,d=early?new Date(now.getFullYear(),now.getMonth()-1,1):now;
  const ym=isoDay(d).slice(0,7),name=d.toLocaleDateString("en-US",{month:"long"});
  const L=window.NIGHT&&NIGHT.nlog?Object.values(NIGHT.nlog()):[],out=L.filter(x=>x.g===1&&String(x.d).startsWith(ym)).length,plan=L.filter(x=>String(x.d).startsWith(ym)).length;
  const sh=window.SHACK_PASS&&SHACK_PASS.showsIn?SHACK_PASS.showsIn(ym):[],ven=new Set(sh.map(x=>x.k)).size;
  return {ym,name,done:early,out,plan,shows:sh.length,ven};}
function recapSec(){const r=recapData();if(!r.out&&!r.shows)return "";
  const bits=[[r.out,"night"+(r.out===1?"":"s")+" out"],[r.shows,"show"+(r.shows===1?"":"s")],[r.ven,"venue"+(r.ven===1?"":"s")],[r.plan,"planned"]].filter(x=>x[0]);
  return `<section class="byou-sec byou-recap"><h3>${r.done?"Your "+E(r.name):E(r.name)+" so far"}</h3><div class="byou-rc">${bits.map(([n,l])=>`<span><b>${n}</b>${E(l)}</span>`).join("")}</div>
    <div class="bset-acts"><button type="button" data-recap>↗ Share my ${E(r.name)}</button></div></section>`;}
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-recap]");if(!b)return;ev.preventDefault();ev.stopPropagation();const r=recapData();
  const txt=`My ${r.name}${r.done?"":" so far"} on The Show Shack 🛖 ${[r.out&&`${r.out} night${r.out===1?"":"s"} out`,r.shows&&`${r.shows} show${r.shows===1?"":"s"}`,r.ven&&`${r.ven} venue${r.ven===1?"":"s"}`].filter(Boolean).join(" · ")}`,url=location.origin+location.pathname;
  if(navigator.share){try{await navigator.share({text:txt,url});return;}catch(e){if(e&&e.name==="AbortError")return;}}
  try{await navigator.clipboard.writeText(txt+"\n"+url);say("Copied. Paste it anywhere");}catch(e){prompt("Copy this",txt+"\n"+url);}},true);
function nightsSec(){const st=nightStats();if(!st.planned)return "";
  const t=isoDay(new Date()),from=isoDay(new Date(Date.now()-14*864e5)),all=NIGHT.allNights?NIGHT.allNights():[];
  const ask=all.filter(x=>{const o=st.L[x.id];return o&&o.g==null&&o.d<t&&o.d>=from;}).sort((a,b)=>b.p.d.localeCompare(a.p.d))[0];
  const when=ask?new Date(ask.p.d+"T12:00").toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"}):"";
  return `<div class="byou-nights" id="bYouNights"><p class="byou-nstat">🌙 <b>${st.planned}</b> night${st.planned===1?"":"s"} planned · <b>${st.played}</b> played${st.mPlayed?` · ${st.mPlayed} this month`:""}</p>
    ${ask?`<div class="byou-ask"><p>Did <b>${E(ask.p.t||(ask.p.s.find(x=>x.k==="show")||{}).n||"your night")}</b> happen? <span>${E(when)}</span></p><div class="bset-acts"><button type="button" data-ngo="${E(ask.id)}" data-g="1">🙌 We went</button><button type="button" data-ngo="${E(ask.id)}" data-g="0">Didn't happen</button></div></div>`:""}</div>`;}
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-ngo]");if(!b||!window.NIGHT)return;ev.preventDefault();ev.stopPropagation();
  if(b.getAttribute("aria-pressed")==="true")return;   // already the answer
  const g=b.dataset.g==="1";NIGHT.answerNight(b.dataset.ngo,g);const el=$("bYouNights");if(el)el.outerHTML=nightsSec();
  const n=nightStats().played;say(g?`🙌 Logged. That's ${n} night${n===1?"":"s"} out`:"Got it. It won't count as a night out");},true);
// "More": the rarely-used sections fold away (remembered on this device)
const MOREK="shack-you-more";
const moreOpen=()=>{try{return localStorage.getItem(MOREK)==="1";}catch(e){return false;}};
const moreList=()=>[window.SHACK_MUSIC?"music":"",remShown()?"reminders":"",C.user?"calendar":"","share","missing a show"].filter(Boolean).join(" · ");
document.addEventListener("toggle",ev=>{const d=ev.target;if(!d.matches||!d.matches("[data-ymore]"))return;try{localStorage.setItem(MOREK,d.open?"1":"0");}catch(e){}},true);
// Reminders only show where they can work (or where one step makes them work: iPhone → Home Screen app)
const remShown=()=>canPush()||(isIOS&&!standalone);
// Show passport + badges in one card (built by b.js: stamps, show log, regions, badges)
function passSec(){const P=window.SHACK_PASS;if(!P||!P.passHtml)return "";try{return P.passHtml();}catch(e){return "";}}
function ensureDialog(id,label){let d=$(id);if(!d){d=document.createElement("dialog");d.id=id;d.className="binfo bset byou";d.setAttribute("aria-labelledby",label);d.innerHTML=`<div class="binfo-in"></div>`;document.body.appendChild(d);
  d.addEventListener("click",ev=>{if(ev.target===d||ev.target.closest("[data-close]"))dlgClose(d);});}return d;}
// The You tab is a page like Shows / Saved / Plan: it takes the place of the main column, keeps the tab bar and the backdrop.
// (Still a <dialog> so everything that closes it keeps working; it's opened non-modal so the tab bar stays tappable.)
function youPage(){let d=$("bYou");if(d)return d;d=document.createElement("dialog");d.id="bYou";d.className="byou byou-page";d.setAttribute("aria-labelledby","bYouH");
  d.innerHTML=`<div class="binfo-in"></div>`;const w=document.querySelector(".wrap");(w?w.parentNode:document.body).insertBefore(d,w?w.nextSibling:null);
  d.addEventListener("close",()=>{document.documentElement.classList.remove("b-you");const t=$("bYouTab");if(t)t.removeAttribute("aria-current");
    const prev=d._prev&&document.querySelector(`#bTabs [data-tab="${d._prev}"]`);if(prev&&!document.querySelector("#bTabs [data-tab][aria-current]"))prev.setAttribute("aria-current","page");
    window.scrollTo(0,d._y||0);});
  return d;}
// The Plan-a-night water box (start point, carpool, MPG, food, drinks, getting home, budget) and the monthly budget bar are
// live app.js elements, so they're moved in under the passport, and parked back in .wrap before every redraw so
// replacing the page's HTML never destroys them (outside You they stay hidden: b.css).
const planEls=()=>[document.querySelector("section.start"),$("budgetBar")].filter(Boolean);
function parkPlan(){const w=document.querySelector(".wrap");if(w)planEls().forEach(x=>{if(x.closest("#bYou"))w.appendChild(x);});}
function mountPlan(d){const h=d.querySelector("#bYouPlan");if(h)planEls().forEach(x=>h.appendChild(x));}
function paintYou(d){parkPlan();d.querySelector(".binfo-in").innerHTML=youHTML();mountPlan(d);}
// the budget bar opens your starred shows: leave You for Saved
document.addEventListener("click",ev=>{if(ev.target.closest("#bYou #budgetBar"))setTimeout(()=>{const t=document.querySelector('#bTabs [data-tab="saved"]');if(t)t.click();},0);});
function openYou(focus){const d=youPage();paintYou(d);bbSeen();
  if(!d.open){const cur=document.querySelector("#bTabs [data-tab][aria-current]");d._prev=cur?cur.dataset.tab:"";d._y=window.scrollY;
    document.querySelectorAll("#bTabs [aria-current]").forEach(b=>b.removeAttribute("aria-current"));const t=$("bYouTab");if(t)t.setAttribute("aria-current","page");
    document.documentElement.classList.add("b-you");d.show();}
  window.scrollTo(0,0);
  if(C.user)refreshAdmin();refreshRem();calLoad().catch(()=>{});
  if(focus==="signin"){const b=d.querySelector('[data-cl="in"]');if(b)b.click();}
  if(focus==="start"){const p=$("bYouPlan");if(p)setTimeout(()=>{p.scrollIntoView({block:"start"});const b=$("startEdit");if(b)b.click();},30);}
  if(focus==="pass"){const p=$("bYouPass");if(p)setTimeout(()=>p.scrollIntoView({block:"start"}),30);}
  if(focus==="missing"){const m=d.querySelector("[data-ymore]");if(m)m.open=true;const i=d.querySelector("[data-miss-form] textarea");if(i){i.scrollIntoView({block:"center"});i.focus();}}}
function redrawYou(){const d=$("bYou");if(d&&d.open){const y=window.scrollY;paintYou(d);window.scrollTo(0,y);}}
// leaving You: another tab, the phone's back gesture, or Esc
document.addEventListener("click",ev=>{const t=ev.target.closest("#bTabs [data-tab]");const d=$("bYou");if(t&&d&&d.open){d._prev="";d._y=0;d.close();}},true);
addEventListener("popstate",()=>{const d=$("bYou");if(d&&d.open)d.close();});
addEventListener("keydown",ev=>{const d=$("bYou");if(ev.key==="Escape"&&d&&d.open&&!(()=>{try{return document.querySelector("dialog[open]:modal");}catch(e){return null;}})())d.close();});
C.onUser(()=>{admin=false;review=null;redrawYou();if(C.user)refreshAdmin();});
window.SHACK_YOU={open:openYou};

// bottom tab + header gear → You / Settings
const tabs=$("bTabs");
if(tabs&&!$("bYouTab")){tabs.insertAdjacentHTML("beforeend",`<button type="button" id="bYouTab"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>You</button>`);}
bbDot();
document.addEventListener("click",ev=>{
  if(ev.target.closest("#bYouTab,[data-yopen]")){ev.preventDefault();ev.stopPropagation();openYou();return;}
  if(ev.target.closest("[data-ypass]")){ev.preventDefault();ev.stopPropagation();openYou("pass");return;}
  if(ev.target.closest("[data-yset]")){const y=$("bYou");if(y)dlgClose(y);const g=$("bSetBtn");if(g)g.click();return;}
  const sh=ev.target.closest("[data-yshare]");if(sh){ev.preventDefault();ev.stopPropagation();openShare();return;}},true);

/* ===== reminders (web push) ===== */
const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent),standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const canPush=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const b64=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");const r=atob(s+"===".slice((s.length+3)%4));return Uint8Array.from(r,c=>c.charCodeAt(0));};
async function swReg(){if(!("serviceWorker" in navigator))return null;return Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(()=>r(null),2500))]);}
async function refreshRem(){if(!C.user){remState=null;drawRem();return;}
  try{const reg=await swReg();const sub=reg&&await reg.pushManager.getSubscription();let row=null;
    if(sub){const sb=await C.client();const {data}=await sb.from("push_subscriptions").select("*").eq("endpoint",sub.endpoint).maybeSingle();row=data;}
    remState={on:!!(sub&&row),tmrw:row?row.remind_day_before:true,drop:row?row.price_drops:true,newv:row&&row.new_shows!=null?row.new_shows:true,wknd:row&&row.weekend_picks!=null?row.weekend_picks:true,leave:row&&row.leave_now!=null?row.leave_now:true,reg:!!reg};}catch(e){remState={on:false,tmrw:true,drop:true,newv:true,wknd:true,leave:true,reg:false};}
  drawRem();}
function remHTML(){if(!C.user)return `<p class="bset-p">Sign in above, then turn on a ping the day before shows you're interested in (★) and when they go on sale.</p>`;
  if(isIOS&&!standalone)return `<p class="bset-p">On iPhone, reminders work from the Home Screen app: tap <b>Share → Add to Home Screen</b>, open the Shack from there, then turn this on.</p>`;
  const s=remState||{on:false,tmrw:true,drop:true,newv:true,wknd:true,leave:true,reg:true};
  return `<label class="bso-t"><input type="checkbox" data-rem="tmrw"${s.tmrw?" checked":""}> The day before a show I'm interested in, and the day it goes on sale</label>
    <label class="bso-t"><input type="checkbox" data-rem="newv"${s.newv!==false?" checked":""}> When an artist I listen to or a venue I follow announces a show</label>
    <label class="bso-t"><input type="checkbox" data-rem="wknd"${s.wknd!==false?" checked":""}> Thursdays: my weekend picks</label>
    <div class="bset-acts">${s.on?`<button type="button" data-rem="test">Send me a test</button><button type="button" data-rem="off">Turn reminders off on this device</button>`:`<button type="button" data-rem="on">Turn on reminders</button>`}</div>
    ${remMsg?`<p class="bset-msg">${E(remMsg)}</p>`:""}${s.on?`<p class="bset-p">On for this device · sent around 9 AM.</p>`:""}`;}
function drawRem(){const el=$("bRem");if(el)el.innerHTML=remHTML();}
async function remOn(){remMsg="";const reg=await swReg();if(!reg){remMsg="Open the Shack from its web address or Home Screen app (not a preview) and try again.";drawRem();return;}
  const perm=await Notification.requestPermission();if(perm!=="granted"){remMsg="Notifications are blocked. Allow them for the Shack in your browser or phone settings, then try again.";drawRem();return;}
  const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID)});
  const j=sub.toJSON(),sb=await C.client(),box=$("bRem");
  const tm=box?box.querySelector('[data-rem="tmrw"]').checked:true,nv=remNew(box);
  // price_drops / leave_now columns stay in the table, unused (those pings were cut in Dec 2026)
  const {error}=await remWrite(row=>sb.from("push_subscriptions").upsert(row),{endpoint:j.endpoint,user_id:C.user.id,p256dh:j.keys.p256dh,auth_key:j.keys.auth,remind_day_before:tm,new_shows:nv,weekend_picks:remWk(box)});
  if(error){remMsg=/cap/.test(error.message)?"Reminders are already on for 6 devices. Turn one off first.":"Couldn't save that. Try again.";drawRem();return;}
  remMsg="Reminders are on ✓";await refreshRem();}
async function remOff(){const reg=await swReg();const sub=reg&&await reg.pushManager.getSubscription();
  if(sub){try{const sb=await C.client();await sb.from("push_subscriptions").delete().eq("endpoint",sub.endpoint);}catch(e){}try{await sub.unsubscribe();}catch(e){}}
  remMsg="Reminders are off on this device.";await refreshRem();}
async function remSave(){const reg=await swReg();const sub=reg&&await reg.pushManager.getSubscription();if(!sub)return;const box=$("bRem");
  const sb=await C.client();await remWrite(row=>sb.from("push_subscriptions").update(row).eq("endpoint",sub.endpoint),{remind_day_before:box.querySelector('[data-rem="tmrw"]').checked,new_shows:remNew(box),weekend_picks:remWk(box)});remMsg="Saved ✓";drawRem();}
const remWk=box=>{const x=box&&box.querySelector('[data-rem="wknd"]');return x?x.checked:true;};
const remNew=box=>{const x=box&&box.querySelector('[data-rem="newv"]');return x?x.checked:true;};
// write a reminders row; if the database doesn't have the "new_shows" switch yet, save the other two and carry on
async function remWrite(go,row){let r=await go(row);if(r.error&&/new_shows|weekend_picks/.test(r.error.message||"")){const {new_shows,weekend_picks,...rest}=row;r=await go(rest);}return r;}
async function remTest(){try{const sb=await C.client();const {data}=await sb.auth.getSession();const r=await fetch(SH.sb.url+"/functions/v1/reminders",{method:"POST",headers:{"Content-Type":"application/json",apikey:SH.sb.key,Authorization:"Bearer "+data.session.access_token},body:JSON.stringify({test:true})});
  const j=await r.json();remMsg=j.sent?"Test sent ✓ It should pop up in a few seconds.":"Couldn't reach this device. Turn reminders off and on again.";}catch(e){remMsg="Couldn't send the test. Try again.";}drawRem();}
document.addEventListener("click",ev=>{const b=ev.target.closest("button[data-rem]");if(!b)return;ev.preventDefault();const a=b.dataset.rem;b.disabled=true;
  (a==="on"?remOn():a==="off"?remOff():a==="test"?remTest():Promise.resolve()).catch(()=>{remMsg="Something went wrong. Try again.";drawRem();});},true);
document.addEventListener("change",ev=>{if(ev.target.closest("input[data-rem]")&&remState&&remState.on)remSave().catch(()=>{});},true);

/* ===== calendar link: one secret address a calendar app keeps checking (supabase/functions/calendar) ===== */
let calTok=null,calMsg="";
const calUrl=()=>SH.sb.url+"/functions/v1/calendar?t="+calTok;
function calHTML(){const hook=calUrl().replace(/^https/,"webcal");
  return calTok?`<p class="bset-p">On. New ★ shows turn up by themselves, but calendar apps only check a few times a day. Weekly series aren't included.</p>
    <div class="bset-acts"><a href="${SH.cal.apple()?hook:"https://calendar.google.com/calendar/r?cid="+encodeURIComponent(hook)}"${SH.cal.apple()?"":' target="_blank" rel="noopener"'}>${SH.cal.apple()?"Add to Apple Calendar":"Add to Google Calendar"}</a><button type="button" data-calk="copy">Copy the link</button><button type="button" data-calk="off">Turn off</button></div>
    ${SH.cal.apple()?"":`<p class="bset-p">Google only takes calendar links on a computer. Its phone app shows them after that.</p>`}<p class="bset-p">Keep the link to yourself: anyone who has it can see your ★ shows.</p>${calMsg?`<p class="bset-msg">${E(calMsg)}</p>`:""}`
    :`<p class="bset-p">Your ★ shows in Apple or Google Calendar, kept up to date.</p><div class="bset-acts"><button type="button" data-calk="on">Get my calendar link</button></div>${calMsg?`<p class="bset-msg">${E(calMsg)}</p>`:""}`;}
function drawCal(){const el=$("bCal");if(el)el.innerHTML=calHTML();}
async function calLoad(){if(!C.user)return;const {data}=await (await C.client()).from("calendar_links").select("token").eq("user_id",C.user.id).maybeSingle();calTok=data?data.token:null;drawCal();}
document.addEventListener("click",async ev=>{const b=ev.target.closest("button[data-calk]");if(!b)return;ev.preventDefault();const a=b.dataset.calk;calMsg="";
  if(a==="copy"){copyOut(calUrl(),b);return;}
  b.disabled=true;
  try{const t=(await C.client()).from("calendar_links");
    const {data,error}=a==="on"?await t.insert({user_id:C.user.id}).select("token").single():await t.delete().eq("user_id",C.user.id);if(error)throw error;
    calTok=a==="on"?data.token:null;if(a==="off")calMsg="Off. The old link stopped working; you can delete it from your calendar app.";
  }catch(e){calMsg="Couldn't do that. Try again.";}drawCal();},true);

/* ===== report a missing show ===== */
function huntRow(){const H=window.SHACK_HUNT;if(!H)return "";
  if(H.can())return `<div class="bset-acts"><button type="button" data-qflyer>📸 Add one from a flyer</button></div>`;
  if(H.status()==="asked")return `<p class="bset-p">You've asked to be a show hunter ✓ Once you're on the list you can add shows from flyers.</p>`;
  return `<p class="bset-p">Want to add shows yourself? Show hunters are people on the Shack's list who add shows from flyers.</p><div class="bset-acts"><button type="button" data-hunt-ask>Ask to be a show hunter</button></div>`;}
document.addEventListener("shack-hunter",()=>{const el=$("bMiss");if(el)el.innerHTML=missHTML();});
document.addEventListener("click",ev=>{if(!ev.target.closest("[data-hunt-ask]"))return;ev.preventDefault();ev.stopPropagation();const y=$("bYou");if(y&&y.open)dlgClose(y);if(window.SHACK_HUNT)SHACK_HUNT.ask();},true);
function missHTML(){if(!C.user)return `<p class="bset-p">Know a show that's not on here? Sign in above and tell us.</p>`;
  return huntRow()+`<form class="bmiss-f" data-miss-form><textarea name="w" maxlength="300" rows="2" required placeholder="Artist, venue and date, e.g. Khruangbin at the Observatory, Dec 12">${E(missDraft)}</textarea>
    <input name="l" type="url" maxlength="300" placeholder="Link to the listing (optional)"><button type="submit" class="bpass-share">Send it in</button></form>${missMsg?`<p class="bset-msg">${E(missMsg)}</p>`:""}`;}
document.addEventListener("submit",async ev=>{const f=ev.target.closest("[data-miss-form]");if(!f)return;ev.preventDefault();ev.stopPropagation();
  const what=f.w.value.trim(),link=f.l.value.trim();if(what.length<3)return;
  try{const sb=await C.client();const {error}=await sb.from("missing_reports").insert({user_id:C.user.id,what,link:/^https?:\/\//.test(link)?link:null});if(error)throw error;missMsg="Thanks! We'll look for it and add it.";missDraft="";}
  catch(e){missMsg=/cap/.test(String(e&&e.message))?"That's 10 for today, thanks! Try again tomorrow.":"Couldn't send that. Try again.";}
  const el=$("bMiss");if(el)el.innerHTML=missHTML();if(admin)refreshAdmin();},true);

/* ===== owner: Hivemind808 at a glance (same data as the full insights screen), with a button to open it ===== */
function insHTML(){if(typeof state==="undefined"||!(state.events||[]).length)return "";
  const today=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
  const all=state.events.filter(e=>e.kind!=="openmic"&&e.start&&(e.end||e.start)>=today),real=all.filter(e=>e.priceFrom>0&&!e.priceEst).map(e=>e.priceFrom).sort((a,b)=>a-b);
  const med=real.length?real[Math.floor(real.length/2)]:0,wd={};all.forEach(e=>{const d=new Date(e.start+"T12:00").toLocaleDateString("en-US",{weekday:"long"});wd[d]=(wd[d]||0)+1;});
  const busy=Object.entries(wd).sort((a,b)=>b[1]-a[1])[0],sold=all.filter(e=>e.status==="sold out").length,wk=new Date(Date.now()+7*864e5).toISOString().slice(0,10);
  const thisWk=all.filter(e=>e.start<=wk).length,venues=new Set(all.map(e=>e.venue)).size;
  const st=(n,l)=>`<span><b>${E(n)}</b>${E(l)}</span>`;
  return `<div class="bins-mini">${st(all.length.toLocaleString(),"upcoming shows")}${st(med?"$"+Math.round(med):"–","typical ticket")}${st(thisWk,"next 7 days")}${st(venues,"venues with shows")}${st(busy?busy[0].slice(0,3):"–","busiest night")}${st(sold,"sold out")}</div>
    <div class="bset-acts"><button type="button" data-yins>📊 Open Hivemind808 insights</button></div>
    <p class="bset-p">Prices by kind, venue size and night, the date clash checker and venue scouting for a Hivemind808 night.</p>`;}
document.addEventListener("click",ev=>{if(!ev.target.closest("[data-yins]"))return;ev.preventDefault();ev.stopPropagation();const y=$("bYou");if(y)dlgClose(y);
  const b=document.querySelector("#bSet [data-sins]");if(b)b.click();},true);

/* ===== "Something wrong with this listing?" on an opened show card: pick what, add a note, send. And "Link broken?"
   on every card: one tap, sent at once. Both land in Owner → Review (missing_reports, kind 'wrong') through the
   database function report_listing, so no sign-in is needed. Signed out, a random code that changes every day goes
   with the report (only to cap it at 5 a day per phone); signed in, the usual 10 a day. ===== */
function repDevice(){const day=new Date().toLocaleDateString("en-CA");let o={};try{o=JSON.parse(localStorage.getItem("shack-rep")||"{}");}catch(e){}
  if(o.d!==day||!/^[a-z0-9]{20}$/.test(o.id||"")){const a=new Uint8Array(20);crypto.getRandomValues(a);o={d:day,id:[...a].map(x=>"abcdefghijklmnopqrstuvwxyz0123456789"[x%36]).join("")};try{localStorage.setItem("shack-rep",JSON.stringify(o));}catch(e){}}
  return o.id;}
async function sendReport(kind,what,link,showId){const args={p_kind:kind,p_what:what,p_link:link||null,p_show_id:showId||null,p_device:repDevice()};
  if(C.user){const sb=await C.client();const {error}=await sb.rpc("report_listing",args);if(error)throw error;return;}
  await SH.rpc("report_listing",args);}
const WRONG=[["time","Wrong time or date"],["cancel","Cancelled or postponed"],["price","Wrong price or link"],["place","Wrong venue"],["other","Something else"]];
function wrongEv(b){const id=b.dataset.wrong,e=[...(state.events||[]),...(state.picks||[])].find(x=>hid(x)===id);return e?{...e,start:b.dataset.nd||e.start}:null;}
document.addEventListener("click",async ev=>{
  const b=ev.target.closest("[data-wrong]");
  if(b){ev.preventDefault();ev.stopPropagation();
    const box=document.createElement("form");box.className="wrongf";box.dataset.wrongForm=b.dataset.wrong;box.dataset.nd=b.dataset.nd||"";
    box.innerHTML=`<p>What's wrong?</p><div class="wrong-ch">${WRONG.map(([k,t],i)=>`<label><input type="radio" name="r" value="${k}"${i?"":" checked"}> ${t}</label>`).join("")}</div>
      <input name="n" maxlength="160" placeholder="What's right, if you know (optional)" aria-label="What's right" autocomplete="off">
      <div class="bset-acts"><button type="submit">Send</button><button type="button" data-wrongx>Cancel</button></div>`;
    b.replaceWith(box);box.querySelector("input[name=n]").focus({preventScroll:true});return;}
  const x=ev.target.closest("[data-wrongx]");if(x){ev.preventDefault();ev.stopPropagation();const f=x.closest("form");
    f.outerHTML=`<button type="button" class="wrongbtn" data-wrong="${E(f.dataset.wrongForm)}" data-nd="${E(f.dataset.nd)}">Something wrong with this listing?</button>`;}},true);
document.addEventListener("submit",async ev=>{const f=ev.target.closest("[data-wrong-form]");if(!f)return;ev.preventDefault();ev.stopPropagation();
  const e=wrongEv({dataset:{wrong:f.dataset.wrongForm,nd:f.dataset.nd}});if(!e){say("Couldn't find that show");return;}
  const r=(f.querySelector("input[name=r]:checked")||{}).value||"other",why=(WRONG.find(w=>w[0]===r)||WRONG[4])[1],note=f.n.value.trim();
  const what=`[${why}] ${e.title} · ${[e.venue,e.city].filter(Boolean).join(", ")}${e.start?" · "+e.start:""}${note?" — "+note:""}`.slice(0,300);
  const btn=f.querySelector("button[type=submit]");btn.disabled=true;
  try{await sendReport("wrong",what,(typeof safeUrl==="function"&&safeUrl(e.url))||null,String(e.id).slice(0,120));f.outerHTML=`<p class="wrongf-ok">Thanks, sent ✓ We'll check it.</p>`;}
  catch(err){btn.disabled=false;say(/cap|busy/.test(String(err&&err.message))?"That's the limit for today. Thanks! Try again tomorrow.":"Couldn't send that. Try again.");}},true);
// "Link broken?": one tap, no form
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-badlink]");if(!b)return;ev.preventDefault();ev.stopPropagation();if(b.disabled)return;
  const e=wrongEv({dataset:{wrong:b.dataset.badlink,nd:""}});if(!e){say("Couldn't find that show");return;}
  b.disabled=true;b.textContent="Sending…";
  const what=`[Bad ticket link] ${e.title} · ${[e.venue,e.city].filter(Boolean).join(", ")}${e.start?" · "+e.start:""}`.slice(0,300);
  try{await sendReport("wrong",what,(typeof safeUrl==="function"&&safeUrl(e.url))||null,String(e.id).slice(0,120));b.textContent="Thanks, we'll check it ✓";}
  catch(err){b.disabled=false;b.textContent="Link broken?";say(/cap|busy/.test(String(err&&err.message))?"That's the limit for today. Thanks!":"Couldn't send that. Try again.");}},true);

/* ===== owner: show hunters (supabase/show-hunters.sql). Only people on this list can add shows. ===== */
let HUNTERS=null,huntMsg="";
function huntersHTML(){if(HUNTERS===null)return "";
  if(HUNTERS===false)return `<h4 class="badm-h">🎯 Show hunters</h4><p class="bset-p">Needs the show hunter database update first (supabase/show-hunters.sql). Until then, anyone signed in can still add flyer shows.</p>`;
  const who=x=>`<b>${E(x.name||x.email||"Someone")}</b><span>${x.name&&x.email?E(x.email)+" · ":""}${x.note?"“"+E(x.note)+"” · ":""}${E(new Date(x.at||x.since).toLocaleDateString("en-US",{month:"short",day:"numeric"}))}</span>`;
  const R=HUNTERS.requests||[],H=HUNTERS.hunters||[];
  return `<h4 class="badm-h">🎯 Show hunters (${H.length})</h4><p class="bset-p">Only people on this list (and you) can add shows.</p>
    ${R.length?`<p class="bset-p"><b>${R.length}</b> asked to join:</p><ul class="badm-list">${R.map(x=>`<li><div>${who(x)}</div><button type="button" class="bpass-share" data-adm="hunt-on" data-id="${E(x.user_id)}">Add</button><button type="button" class="bpass-share" data-adm="hunt-off" data-id="${E(x.user_id)}">Skip</button></li>`).join("")}</ul>`:""}
    ${H.length?`<ul class="badm-list">${H.map(x=>`<li><div>${who(x)}</div><button type="button" class="bpass-share" data-adm="hunt-off" data-id="${E(x.user_id)}">Remove</button></li>`).join("")}</ul>`:""}
    <form class="bmiss-f" data-hunt-add><input name="e" type="email" required maxlength="200" placeholder="Add by sign-in email (they sign in once first)" autocomplete="off"><button type="submit" class="bpass-share">Add</button></form>${huntMsg?`<p class="bset-msg">${E(huntMsg)}</p>`:""}`;}
document.addEventListener("submit",async ev=>{const f=ev.target.closest("[data-hunt-add]");if(!f)return;ev.preventDefault();ev.stopPropagation();
  try{const sb=await C.client();const {data,error}=await sb.rpc("admin_add_hunter_by_email",{p_email:f.e.value.trim()});if(error)throw error;
    huntMsg=data?"Added ✓":"No Shack account with that email yet. Ask them to sign in once, then add them.";}
  catch(e){huntMsg="Couldn't add that. Try again.";}
  await refreshAdmin();},true);

/* ===== owner review: flyer shows, missing-show reports, coverage gaps ===== */
async function refreshAdmin(){if(!C.user)return;try{const sb=await C.client();const {data}=await sb.rpc("is_admin");admin=!!data;
  if(admin){const h=await sb.rpc("admin_hunters");HUNTERS=h.error?false:(h.data||{hunters:[],requests:[]});
    const r=await sb.rpc("admin_review");review=r.data||null;const c=await sb.rpc("admin_counts");counts=c.data||[];
    try{const er=await sb.rpc("admin_errors");ERRS=er.error?null:(er.data||[]);}catch(e){ERRS=null;}}
  const s=$("bYou");if(s&&s.open&&(admin||SH.store.raw("shack-owner")==="1")){if(!$("bAdm"))redrawYou();else $("bAdm").innerHTML=admHTML(SH.store.raw("shack-owner")==="1");}}catch(e){}}
// errors on people's phones, last 7 days (core.js sends them; supabase/feedback.sql)
let ERRS=null;
function errsHTML(){if(!ERRS)return "";
  if(!ERRS.length)return `<h4 class="badm-h">Errors on people's phones (7 days)</h4><p class="bset-p">None ✓</p>`;
  const ago=t=>{const m=Math.round((Date.now()-new Date(t))/6e4);return m<60?m+" min ago":m<1440?Math.round(m/60)+" h ago":Math.round(m/1440)+" d ago";};
  const br=u=>/iPhone|iPad/.test(u)?"iPhone":/Android/.test(u)?"Android":/Mac/.test(u)?"Mac":/Windows/.test(u)?"Windows":"other";
  return `<h4 class="badm-h">Errors on people's phones (7 days)</h4><ul class="badm-list">${ERRS.map(x=>`<li><div><b>${E(x.msg)}</b><span>${x.n}× · ${E(ago(x.last))}${x.src?` · ${E(x.src)}${x.line?":"+x.line:""}`:""}${x.page?` · ${E(x.page)} tab`:""} · ${E(br(x.ua||""))}${x.browsers>1?` +${x.browsers-1} more browser${x.browsers>2?"s":""}`:""}${x.ver?` · ${E(x.ver)}`:""}</span></div></li>`).join("")}</ul>`;}
let COV=null;fetch("coverage.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{COV=j;}).catch(()=>{});
/* weekly credibility audit (scripts/credibility.py): a score per area, the change since last week, and the spots to fix first */
// weekly data quality check (scripts/quality.py via the Coverage workflow): listings that look wrong
let QUAL=null;fetch("quality.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{QUAL=j;}).catch(()=>{});
const QLBL={time:"Time looks off",duplicate:"Listed twice",place:"Location outside SoCal",price:"Odd price",link:"Bad ticket link",date:"No usable date",far:"Over 14 months away"};
function qualHTML(){const q=QUAL;if(!q||!q.counts)return "";const n=Object.values(q.counts).reduce((a,b)=>a+b,0);
  return `<h4 class="badm-h">Data check (weekly, ${E(q.checked||"")}): ${n?`${n} listing${n===1?"":"s"} to look at`:`all ${q.events} listings look fine ✓`}</h4>${n?`<ul class="badm-list">${(q.items||[]).slice(0,12).map(x=>`<li><div><b>${E(x.title)}</b><span>${E(QLBL[x.type]||x.type)} · ${E(x.why)} · ${E(x.venue||"")} ${E(x.start||"")}</span></div></li>`).join("")}</ul>`:""}`;}
let CRED=null;fetch("credibility.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{CRED=j;}).catch(()=>{});
function credHTML(){const c=CRED;if(!c||!c.areas)return "";const H=c.history||[],prev=H.length>1?H[H.length-2]:null;
  const SUB={hours:"hours",location:"pins",price:"prices",fresh:"freshness"};
  const row=([k,v])=>{const d=prev&&typeof prev[k]==="number"?Math.round((v.score-prev[k])*10)/10:null;
    const sub=v.sub?Object.entries(v.sub).filter(([,x])=>x!=null).map(([s,x])=>`${SUB[s]} ${x}`).join(" · "):"";
    const extra=[v.n!=null?v.n+(k==="Deals"?" deals":k==="Markets"?" listings":" spots"):"",v.googleHours!=null?`${v.googleHours}% hours from Google`:"",v.googlePrice?`${v.googlePrice}% Google prices`:"",v.stale?`${v.stale} stale`:""].filter(Boolean).join(" · ");
    return `<li><div><b>${E(k)}</b><span>${E(extra)}${sub?`<br>${E(sub)}`:""}</span></div><span class="bcnt-n">${v.score}/10${d?` <small>${d>0?"▲":"▼"}${Math.abs(d)}</small>`:""}</span></li>`;};
  const W=(c.worst||[]).slice(0,10),md=x=>x?new Date(x+"T12:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):"";
  return `<h4 class="badm-h">📊 Credibility (weekly audit, ${E(md(c.checked))}${prev?`, change since ${E(md(prev.date))}`:""})</h4>
    <ul class="badm-list bcnt">${Object.entries(c.areas).map(row).join("")}</ul>
    ${W.length?`<h4 class="badm-h">Fix these first</h4><ul class="badm-list">${W.map(w=>`<li><div><b>${E(w.n)}</b><span>${E(w.area)} · ${E(w.city)} · ${E(w.why.join(", "))}</span></div><span class="bcnt-n">${w.score}</span></li>`).join("")}</ul>`:""}`;}
function admHTML(owner){if(!admin)return owner?`<p class="bset-p">You opened owner mode on this phone. Make this account the Shack's admin to review flyer shows and reports. (Only works once, for the first person.)</p><div class="bset-acts"><button type="button" data-adm="claim">Make me the admin</button></div>`:"";
  if(!review)return `<p class="bset-p">Loading…</p>`+dealsHTML();
  const fl=review.flyers||[],all=review.missing||[],ms=all.filter(x=>x.kind!=="wrong"),wr=all.filter(x=>x.kind==="wrong"),d=s=>new Date(s+"T12:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
  const listed=new Set((state.events||[]).filter(e=>!e.community).map(e=>e.start+"|"+String(e.venue).toLowerCase()));
  return `<p class="bset-p"><b>${fl.length}</b> flyer show${fl.length===1?"":"s"} · <b>${ms.length}</b> missing-show report${ms.length===1?"":"s"} · <b>${wr.length}</b> wrong-listing report${wr.length===1?"":"s"}</p>
    ${huntersHTML()}
    ${wr.length?`<h4 class="badm-h">Listings people say are wrong</h4><ul class="badm-list">${wr.map(x=>`<li><div><b>${E(x.what)}</b><span>${E(new Date(x.created_at).toLocaleDateString("en-US",{month:"short",day:"numeric"}))}${x.link?` · <a href="${E(x.link)}" target="_blank" rel="noopener">listing ↗</a>`:""}</span></div><button type="button" class="bpass-share" data-adm="added" data-id="${E(x.id)}">Fixed</button><button type="button" class="bpass-share" data-adm="skip" data-id="${E(x.id)}">Skip</button></li>`).join("")}</ul>`:""}
    ${fl.length?`<ul class="badm-list">${fl.map(x=>`<li class="${x.status==="hidden"?"off":""}"><div><b>${E(x.title)}</b><span>${E(d(x.start))} · ${E(x.venue)}, ${E(x.city)}${x.reports?` · ⚠ ${x.reports} report${x.reports>1?"s":""}`:""}${listed.has(x.start+"|"+String(x.venue).toLowerCase())?" · now on the official list":""}</span></div>
      ${x.flyer_path?`<a class="bpass-share" href="${E(SH.sb.url+"/storage/v1/object/public/flyers/"+x.flyer_path)}" target="_blank" rel="noopener">Flyer</a>`:""}<button type="button" class="bpass-share" data-adm="${x.status==="hidden"?"show":"hide"}" data-id="${E(x.id)}">${x.status==="hidden"?"Restore":"Hide"}</button></li>`).join("")}</ul>`:""}
    ${ms.length?`<h4 class="badm-h">Missing shows people asked for</h4><ul class="badm-list">${ms.map(x=>`<li><div><b>${E(x.what)}</b><span>${E(new Date(x.created_at).toLocaleDateString("en-US",{month:"short",day:"numeric"}))}${x.link?` · <a href="${E(x.link)}" target="_blank" rel="noopener">link ↗</a>`:""}</span></div><button type="button" class="bpass-share" data-adm="added" data-id="${E(x.id)}">Added</button><button type="button" class="bpass-share" data-adm="skip" data-id="${E(x.id)}">Skip</button></li>`).join("")}</ul>`:""}
    ${counts.length?`<h4 class="badm-h">What people use (devices per feature · last 7 days / 30 days)</h4><ul class="badm-list bcnt">${counts.map(c=>`<li><div><b>${E(FEAT[c.feature]||c.feature)}</b></div><span class="bcnt-n">${c.week||0} / ${c.total}</span></li>`).join("")}</ul>`:`<p class="bset-p">Usage counts show up here once people start using the app (private: counts only, no names).</p>`}
    ${COV&&COV.gaps&&COV.gaps.length?`<h4 class="badm-h">Venues that may be missing shows (weekly check, ${E(COV.checked||"")})</h4><ul class="badm-list">${COV.gaps.slice(0,12).map(g=>`<li><div><b>${E(g.venue)}</b><span>We list ${g.ours} · Ticketmaster has ${g.tm} in the next 60 days</span></div></li>`).join("")}</ul>`:""}
    ${errsHTML()}
    ${qualHTML()}
    ${credHTML()}
    ${window.SHACK_OWNERV?SHACK_OWNERV.html():""}
    ${dealsHTML()}`;}
/* ===== owner: food & afters deals (a code a restaurant gave you, a happy hour you saw). Shows on that spot's card for everyone. ===== */
let DEALS=null,dealMsg="";
async function loadOwnDeals(){try{DEALS=await SH.rpc("list_food_deals")||[];}catch(e){DEALS=DEALS||[];}const el=$("bDeals");if(el)el.outerHTML=dealsHTML();}
function dealsHTML(){if(!admin)return "";if(DEALS===null){loadOwnDeals();}
  const spots=window.SHACK_DEALS?SHACK_DEALS.spots():[];
  return `<div id="bDeals"><h4 class="badm-h">🏷 Food &amp; afters deals</h4>
    <p class="bset-p">Add a deal to a food or afters spot: it shows on that spot's card with a 🏷 tag. Only add deals you've seen posted or that the place gave you.</p>
    <form class="bmiss-f bdeal-f" data-deal-form>
      <input name="s" list="bDealSpots" required maxlength="80" placeholder="Spot (start typing a name)" autocomplete="off">
      <datalist id="bDealSpots">${spots.map(p=>`<option value="${E(p.n)}${p.city?" · "+E(p.city):""}"></option>`).join("")}</datalist>
      <input name="t" required maxlength="90" placeholder="The deal, e.g. Show your ticket: 15% off">
      <input name="d" maxlength="60" placeholder="When (optional), e.g. Mon–Fri 3–6 PM">
      <label class="bdeal-l">Ends (optional)<input name="until" type="date"></label>
      <input name="u" type="url" maxlength="300" placeholder="Link where it's posted (optional)">
      <button class="bpass-share">Add deal</button></form>
    ${dealMsg?`<p class="bset-msg">${E(dealMsg)}</p>`:""}
    ${DEALS&&DEALS.length?`<ul class="badm-list">${DEALS.map(x=>`<li><div><b>${E(x.t)}</b><span>${E(x.spot)}${x.city?" · "+E(x.city):""}${x.d?" · "+E(x.d):""}${x.until?" · until "+E(x.until):""}</span></div><button type="button" class="bpass-share" data-deal-del="${E(x.id)}">Remove</button></li>`).join("")}</ul>`:""}</div>`;}
document.addEventListener("submit",async ev=>{const f=ev.target.closest("[data-deal-form]");if(!f)return;ev.preventDefault();ev.stopPropagation();
  const [spot,city]=f.s.value.split(" · ").map(s=>s.trim()),u=f.u.value.trim();
  if(u&&!/^https:\/\//.test(u)){dealMsg="Links need to start with https://";$("bDeals").outerHTML=dealsHTML();return;}
  f.querySelector("button").disabled=true;
  try{const sb=await C.client();const {error}=await sb.rpc("admin_add_deal",{p_spot:spot,p_city:city||"",p_t:f.t.value.trim(),p_d:f.d.value.trim(),p_until:f.until.value||null,p_u:u||null});if(error)throw error;
    dealMsg=`Added ✓ It shows on ${spot}'s card now.`;if(window.SHACK_DEALS)SHACK_DEALS.reload();}
  catch(e){dealMsg=/cap/.test(String(e&&e.message))?"That's 300 deals, remove some old ones first.":"Couldn't add that. Check the details and try again.";}
  await loadOwnDeals();},true);
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-deal-del]");if(!b)return;ev.preventDefault();ev.stopPropagation();b.disabled=true;
  try{const sb=await C.client();await sb.rpc("admin_del_deal",{p_id:b.dataset.dealDel});dealMsg="Removed.";if(window.SHACK_DEALS)SHACK_DEALS.reload();}catch(e){dealMsg="Couldn't remove that. Try again.";}
  await loadOwnDeals();},true);
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-adm]");if(!b)return;ev.preventDefault();ev.stopPropagation();const a=b.dataset.adm,id=b.dataset.id;b.disabled=true;
  try{const sb=await C.client();
    if(a==="claim"){const {data,error}=await sb.rpc("claim_admin");if(error)throw error;say(data?"You're the admin ✓":"Someone already claimed admin.");}
    if(a==="hunt-on"||a==="hunt-off"){const {error}=await sb.rpc("admin_set_hunter",{p_user:id,p_on:a==="hunt-on"});if(error)throw error;huntMsg=a==="hunt-on"?"Added ✓":"";}
    if(a==="hide"||a==="show")await sb.rpc("admin_set_show",{p_id:id,p_status:a==="hide"?"hidden":"live"});
    if(a==="added"||a==="skip")await sb.rpc("admin_set_missing",{p_id:id,p_status:a==="added"?"added":"skipped"});
    await refreshAdmin();}catch(e){b.disabled=false;say("Couldn't do that. Try again.");}},true);

/* ===== the Share sheet ===== */
function shareHTML(){const nights=window.NIGHT&&NIGHT.allNights?NIGHT.allNights().filter(x=>x.p.s.length).slice(0,4):[],stamps=window.SHACK_PASS?SHACK_PASS.stamps:0;
  const row=(k,ic,t,p)=>`<button type="button" class="bshr" data-shr="${k}"><i aria-hidden="true">${ic}</i><span><b>${t}</b><small>${p}</small></span></button>`;
  return `<button type="button" class="binfo-x" data-close aria-label="Close">✕</button><p class="binfo-kick"><img class="bshack-ic" src="hut.webp?v=3" alt="">share</p><h2 id="bShareH">What do you want to share?</h2>
    <div class="bshr-list">
      ${nights.length?`<p class="bshr-h">A night plan ${C.user?"(the link keeps updating as you edit)":"(sign in on You and the link keeps updating)"}</p>${nights.map(x=>`<button type="button" class="bshr" data-shr="night" data-id="${E(x.id)}"><i aria-hidden="true">🌙</i><span><b>${E(x.p.t||"Our night")}</b><small>${E([x.p.d?new Date(x.p.d+"T12:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}):"",x.p.s.length+" stop"+(x.p.s.length>1?"s":"")].filter(Boolean).join(" · "))}</small></span></button>`).join("")}`:""}
      <p class="bshr-h">Your passport</p>
      ${stamps?row("year","🎟","My year in shows","A picture of your stamps and badges"):""}
      ${stamps?row("compare","👥","Compare passports","A link a friend opens to see what you both have"):""}
      ${!stamps?`<p class="bset-p">Stamp a venue (Venues → I've been here) to share your passport.</p>`:""}
      <p class="bshr-h">The Shack</p>
      ${row("invite","🤙","Share the Shack","Send the app to a friend")}
    </div><button type="button" class="binfo-ok" data-close>Done</button>`;}
function openShare(){const y=$("bYou");if(y&&y.open)dlgClose(y);const d=ensureDialog("bShareDlg","bShareH");d.querySelector(".binfo-in").innerHTML=shareHTML();dlgOpen(d);}
window.SHACK_SHARE={open:openShare};
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-shr]");if(!b)return;ev.preventDefault();ev.stopPropagation();const k=b.dataset.shr;
  if(k==="year"&&window.SHACK_PASS)SHACK_PASS.shareYear(b.querySelector("b"));
  if(k==="compare"&&window.SHACK_PASS)SHACK_PASS.compare(b.querySelector("b"));
  if(k==="night"&&window.NIGHT&&NIGHT.shareNight){const x=NIGHT.allNights().find(n=>n.id===b.dataset.id);if(x)NIGHT.shareNight(x.p,b.querySelector("b"),x.id);}
  if(k==="invite"){const s=$("shareApp");if(s)s.click();}},true);

/* ===== sign-in nudge after your 3rd ★ (once) ===== */
addEventListener("shack:store",ev=>{if(!ev.detail||ev.detail.key!=="radar-stars"||C.user||SH.store.raw("shack-nudge-signin"))return;
  if((state.stars||new Set()).size>=3){SH.store.put("shack-nudge-signin","1");setTimeout(()=>say("Keep your ★ shows on all your devices, with reminders the day before?","Sign in",()=>openYou("signin")),400);}});

/* ===== Saved: a one-time explainer of ★ / Follow / ✓ ===== */
function explainer(){if(!window.BUI||BUI.screen!=="saved"||SH.store.raw("shack-explain-saved"))return;const list=$("list");if(!list||list.querySelector(".bexpl"))return;
  list.insertAdjacentHTML("afterbegin",`<div class="bexpl" role="note"><b>Three ways to keep track</b>
    <span><i>★</i><b>Interested</b> shows you might go to. They live here, and remind you the day before.</span>
    <span><i>🔔</i><b>Follow</b> venues to watch. A dot on Venues means they added a show.</span>
    <span><i>✓</i><b>Been</b> venues you've been to. They stamp your passport.</span>
    <button type="button" class="bpass-share" data-explx>Got it</button></div>`);}
document.addEventListener("click",ev=>{if(ev.target.closest("[data-explx]")){SH.store.put("shack-explain-saved","1");const x=document.querySelector(".bexpl");if(x)x.remove();}},true);
const L=$("list");if(L)new MutationObserver(()=>explainer()).observe(L,{childList:true});

/* ===== empty search: venue suggestions + add it ===== */
document.addEventListener("click",ev=>{
  const v=ev.target.closest("[data-qvenue]");if(v){ev.preventDefault();ev.stopPropagation();const q=$("q");if(q){q.value="";q.dispatchEvent(new Event("input",{bubbles:true}));}state.q="";state.venue=v.dataset.qvenue;state.kind="all";state.when="any";render();return;}
  if(ev.target.closest("[data-qflyer]")){ev.preventDefault();ev.stopPropagation();const y=$("bYou");if(y&&y.open)dlgClose(y);if(window.SHACK_FLYER)SHACK_FLYER.open();return;}
  const w=ev.target.closest("[data-qwatch]");if(w&&window.SHACK_MUSIC){ev.preventDefault();ev.stopPropagation();const n=w.dataset.qwatch;SHACK_MUSIC.watch(n);w.textContent="🔔 Watching “"+n+"”";w.disabled=true;
    const ping=!!(remState&&remState.on);if(window.NIGHT&&NIGHT.toast)NIGHT.toast(ping?`You'll get a ping when ${esc(n)} lands at a Shack venue.`:`Watching ${esc(n)}. Turn on reminders to get the phone ping.`,ping?"":"Set up",ping?null:()=>openYou(C.user?"":"signin"));return;}
  const m=ev.target.closest("[data-qmiss]");if(m){ev.preventDefault();ev.stopPropagation();missDraft=m.dataset.qmiss;openYou(C.user?"missing":"signin");}},true);
})();
