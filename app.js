let origin = null; // {address, lat, lon, label} — per viewer, never shared
const CITIES = {"santa ana":[33.7455,-117.8677],"anaheim":[33.8366,-117.9143],"irvine":[33.6846,-117.8265],"costa mesa":[33.6411,-117.9187],"huntington beach":[33.6603,-117.9992],"garden grove":[33.7739,-117.9414],"fullerton":[33.8704,-117.9242],"orange":[33.7879,-117.8531],"tustin":[33.7458,-117.8262],"westminster":[33.7513,-117.9940],"fountain valley":[33.7092,-117.9537],"newport beach":[33.6189,-117.9289],"laguna beach":[33.5427,-117.7854],"mission viejo":[33.6000,-117.6720],"lake forest":[33.6469,-117.6892],"san clemente":[33.4270,-117.6120],"dana point":[33.4672,-117.6981],"san juan capistrano":[33.5017,-117.6625],"long beach":[33.7701,-118.1937],"los angeles":[34.0522,-118.2437],"hollywood":[34.0928,-118.3287],"pasadena":[34.1478,-118.1445],"santa monica":[34.0195,-118.4912],"inglewood":[33.9617,-118.3531],"torrance":[33.8358,-118.3406],"riverside":[33.9806,-117.3755],"san bernardino":[34.1083,-117.2898],"ontario":[34.0633,-117.6509],"corona":[33.8753,-117.5664],"temecula":[33.4936,-117.1484],"san diego":[32.7157,-117.1611],"oceanside":[33.1959,-117.3795],"palm springs":[33.8303,-116.5453],"ventura":[34.2746,-119.2290],"whittier":[33.9792,-118.0328],"buena park":[33.8675,-117.9981],"cypress":[33.8170,-118.0373],"yorba linda":[33.8886,-117.8131],"brea":[33.9167,-117.9001]};
function cityGuess(text){const t=text.toLowerCase();let best=null;for(const k in CITIES){if(t.includes(k)&&(!best||k.length>best.length))best=k;}return best?{lat:CITIES[best][0],lon:CITIES[best][1],approx:true}:null;}
// prices older than a week get a "may have changed" note
function priceStale(e){if(!e||!e.priceAsOf)return false;const [y,m,d]=String(e.priceAsOf).split("-").map(Number);return (Date.now()-new Date(y,m-1,d))/864e5>7;}
// search found nothing: venues that match, plus ways to add the missing show
// "Did you mean": closest artist / venue / city name within a couple of typos (odesa → ODESZA)
function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[b.length];}
function didYouMean(q){const k=s=>norm(s).replace(/[^a-z0-9]+/g,""),n=k(q);if(n.length<4)return "";const max=n.length>=7?2:1;let best="",bd=9;
  const names=new Set();for(const e of state._up||[]){const t=String(e.title||"").split(/:| w\/ | with | \+ | - | – | \| /i)[0].trim();if(t)names.add(t);String(e.artists||"").split(/\s*[,;&]\s*/).forEach(a=>a&&names.add(a.trim()));if(e.venue)names.add(e.venue);if(e.city)names.add(e.city);}
  for(const nm of names){const c=k(nm);if(!c||c===n)continue;const d=lev(n,c.length>n.length+2?c.slice(0,n.length):c);if(d<=max&&d<bd){bd=d;best=nm;if(d===1)break;}}return best;}
function noMatchHtml(q){const n=norm(q),vs=[],ws=n.split(/[^a-z0-9]+/).filter(w=>w.length>=5);const dym=didYouMean(q);
  const hit=v=>{v=norm(v);return v.includes(n)||ws.some(w=>v.includes(w));};
  if(n.length>=3){const seen=new Set();for(const e of state._up||state.events||[]){const k=(e.venue||"")+" · "+(e.city||"");if(!seen.has(k)&&hit(e.venue)){seen.add(k);vs.push(k);}if(vs.length>=4)break;}}
  return `<div class="empty bnomatch"><strong>No shows match “${esc(q)}”</strong>${dym?`<span class="bdym">Did you mean <button type="button" data-qdym="${esc(dym)}">${esc(dym)}</button>?</span>`:""}Check the spelling, try part of the name, or set the filters above to All.
    ${vs.length?`<span class="bnm-v">Venues with that name:</span><span class="bnm-row">${vs.map(k=>`<button type="button" class="chip" data-qvenue="${esc(k)}">${esc(k.split(" · ")[0])} →</button>`).join("")}</span>`:""}
    <span class="bnm-v">Not on the Shack yet?</span>${q.trim().length>=2&&!dym?`<button type="button" class="bwatch" data-qwatch="${esc(q.trim())}">${window.SHACK_MUSIC&&SHACK_MUSIC.watching&&SHACK_MUSIC.watching(q.trim())?"🔔 Watching “"+esc(q.trim())+"”":"🔔 Alert me when “"+esc(q.trim())+"” plays a Shack venue"}</button>`:""}<span class="bnm-row">${window.SHACK_HUNT&&SHACK_HUNT.can()?`<button type="button" class="chip" data-qflyer>📸 Add it from a flyer</button>`:""}<button type="button" class="chip" data-qmiss="${esc(q)}">Tell us it's missing</button></span></div>`;}
const KINDS = [["all","All"],["starred","★ Interested"],["rave","Raves & DJs"],["festival","Festivals"],["concert","Concerts"],["comedy","Comedy"],["theater","Theater & arts"],["openmic","Open mics"],["dance","Ecstatic dance"],["contact","Contact improv"],["sound","Sound baths"],["drum","Drum circles"],["social","Dance socials"],["art","Art walks"],["market","Markets & street fairs"],["volunteer","Volunteer"]];
const CONS=new Set(["dance","contact","sound","drum"]);
// Vibe groups (new home screen): each maps to several kinds.
const GROUPS={music:new Set(["concert","festival","club"]),stage:new Set(["comedy","theater","openmic"]),move:new Set(["social","dance","contact"]),chill:new Set(["art","market","sound","drum","volunteer"])};
const COMM=new Set(["social","art","market","volunteer"]);
const PLACEISH=new Set(["art","market","volunteer"]);   // place-like listings: not venues, no ticket counts
function isRec(e){return e.kind==="openmic"||((CONS.has(e.kind)||COMM.has(e.kind))&&!!e.recurrence);}
function isRave(e){return e.kind==="club"||(e.genres||[]).includes("electronic");}
let myUid=null, amOwner=false, dbRef=null;
const REGIONS = ["Orange County","Los Angeles","Inland Empire","San Diego","Desert","Ventura","Other"];
function region(e){const la=e.lat,lo=e.lon;if(typeof la!=="number"||typeof lo!=="number")return "Other";if(lo>-116.75)return "Desert";if(la<33.38)return "San Diego";if(lo<-118.65)return "Ventura";if(la<=33.95&&lo>=-118.12&&lo<=-117.41)return "Orange County";if(lo<=-117.65)return "Los Angeles";return "Inland Empire";}
function ymd(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
// u: the link the button will open (defaults to the show's own link). A seller's venue page or a search isn't this
// show's ticket page, so the button says so instead of promising "Tickets" (beta test, Dec 2026).
function tixWord(e,pi,u){pi=pi||priceInfo(e);if(e.kind==="volunteer")return "Sign up";if(e.kind==="openmic"||COMM.has(e.kind)||CONS.has(e.kind)||pi.free||pi.donation)return "Info";
  const lk=linkKind(u===undefined?e.url:u);return lk==="venue"?"Venue page":lk==="search"?"Find tickets":lk==="resale"?"Resale tickets":"Tickets";}
// r.season {from:"MM-DD",to:"MM-DD"} limits a series to part of the year (it may wrap New Year, e.g. Oct–May)
const inSeason=(s,ds)=>{const md=ds.slice(5);return s.from<=s.to?md>=s.from&&md<=s.to:md>=s.from||md<=s.to;};
function nextOccurrence(r,from){
  if(r&&r.season&&r.season.from&&r.season.to){let t=from?new Date(from):new Date();t.setHours(0,0,0,0);
    for(let i=0;i<60;i++){const o=nextOccurrence({...r,season:null},t);if(!o)return null;if(inSeason(r.season,o))return o;t=new Date(o+"T00:00:00");t.setDate(t.getDate()+1);}
    return null;}
  if(r&&Array.isArray(r.nths)&&r.nths.length){const o=r.nths.map(n=>nextOccurrence({...r,nths:null,nth:n},from)).filter(Boolean).sort();return o[0]||null;}
  if(r&&Array.isArray(r.weekdays)&&r.weekdays.length){const o=r.weekdays.map(w=>nextOccurrence({...r,weekdays:null,weekday:w},from)).filter(Boolean).sort();return o[0]||null;}
  if(!r||typeof r.weekday!=="number")return null;
  const t=from?new Date(from):new Date();t.setHours(0,0,0,0);
  if(r.freq==="monthly"&&r.nth){
    for(let i=0;i<3;i++){const m=new Date(t.getFullYear(),t.getMonth()+i,1);let d=1+((r.weekday-m.getDay()+7)%7)+7*(r.nth-1);const c=new Date(m.getFullYear(),m.getMonth(),d);if(c.getMonth()===m.getMonth()&&c>=t)return ymd(c);}
    return null;
  }
  const c=new Date(t);c.setDate(t.getDate()+((r.weekday-t.getDay()+7)%7));return ymd(c);
}
// Big US holidays: weekly/monthly listings can't know they're skipped, so their cards say "may be closed" that day.
function holidayOn(ds){if(!ds)return null;const [y,m,d]=ds.split("-").map(Number),dt=new Date(y,m-1,d),wd=dt.getDay(),md=m*100+d;
  const nth=(n,w)=>wd===w&&Math.ceil(d/7)===n,last=w=>wd===w&&d+7>new Date(y,m,0).getDate();
  if(md===101)return "New Year's Day";if(m===5&&last(1))return "Memorial Day";if(md===704)return "July 4th";if(m===9&&nth(1,1))return "Labor Day";
  if(m===11&&nth(4,4))return "Thanksgiving";if(md===1224)return "Christmas Eve";if(md===1225)return "Christmas";if(md===1231)return "New Year's Eve";return null;}
const GENRES = [["all","All"],["electronic","Electronic / house"],["hiphop","Hip-hop / R&B"],["indie","Indie / rock"],["reggae","Reggae / island"],["latin","Latin"],["jazz","Jazz / soul"],["country","Country"],["classical","Classical"],["pop","Pop / other"]];
const state = {flipped:new Set(), kind:"all", genre:"all", venue:"all", maxDrive:180, sort:"date", events:[], picks:[], stars:new Set(), loaded:false};
try{(JSON.parse(SH.store.raw("radar-stars")||"[]")).forEach(k=>state.stars.add(String(k)));}catch(e){}
let starRef=null, starBusy=false, starAgain=false, starT, starCount=0;
function skey(e){return (e.added?"p:":"e:")+e.id;}
function saveStars(){try{SH.store.put("radar-stars",JSON.stringify([...state.stars]));}catch(e){} clearTimeout(starT); starT=setTimeout(flushStars,500);}
async function flushStars(){if(!starRef)return; if(starBusy){starAgain=true;return;} starBusy=true; try{await starRef.set({ids:[...state.stars]});}catch(e){if(e&&e.code==="invalid_argument")starRef=null;} starBusy=false; if(starAgain){starAgain=false;flushStars();}}
function updateStarChip(){const c=document.getElementById("kindRow-starred");if(c)c.textContent="★ Interested"+(starCount>0?" · "+starCount:"");}
try{const s=JSON.parse(SH.store.raw("radar-prefs")||"{}");Object.assign(state,{kind:s.kind||"all",genre:s.genre||"all",maxDrive:s.maxDrive||180,sort:s.sort||"date",venue:"all",hideTBA:!!s.hideTBA,when:s.when||"any",flags:{},car:s.car||1,mpg:+s.mpg>0?+s.mpg:25,gas:+s.gas>0?+s.gas:5.85,food:s.food!=null?+s.food:0,drinks:s.drinks!=null?+s.drinks:0,home:s.home||"drive",budget:+s.budget>0?+s.budget:0,pinV:Array.isArray(s.pinV)?s.pinV:[],poolOn:!!s.poolOn});}catch(e){}
if(String(state.kind).startsWith("g:")||state.kind==="fresh")state.kind="all";
function savePrefs(){try{SH.store.put("radar-prefs",JSON.stringify({kind:state.kind,genre:state.genre,maxDrive:state.maxDrive,sort:state.sort,venue:state.venue,hideTBA:!!state.hideTBA,when:state.when,car:state.car,mpg:state.mpg,gas:state.gas,food:state.food,drinks:state.drinks,home:state.home,budget:state.budget,pinV:state.pinV,poolOn:!!state.poolOn}));}catch(e){}}

function driveEstimate(lat,lon){
  if(!origin||typeof origin.lat!=="number"||typeof lat!=="number"||typeof lon!=="number") return null;
  const real=window.realDrive&&window.realDrive(lat,lon); if(real) return real;   // Google road time (google.js)
  const R=3958.8, toR=d=>d*Math.PI/180;
  const dLat=toR(lat-origin.lat), dLon=toR(lon-origin.lon);
  const a=Math.sin(dLat/2)**2+Math.cos(toR(origin.lat))*Math.cos(toR(lat))*Math.sin(dLon/2)**2;
  const straight=2*R*Math.asin(Math.sqrt(a));
  const road=straight*1.2;
  const mins = 6 + road/55*60;
  return {miles:Math.round(road), mins:Math.max(5,Math.round(mins/5)*5)};
}
function fmtMins(m){if(m<60)return m+" min";const h=Math.floor(m/60),r=m%60;return h+" hr"+(r?" "+r+" min":"");}
function parseDay(s){if(!s)return null;const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d);}
function todayStr(){const t=new Date();return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
const TICKET_RE=/(tickpick|ticketmaster|livenation|axs\.com|gametime\.co|vividseats|stubhub|seatgeek|ticketsmarter|todaytix|boxofficeticketsales|discotech\.me|feverup|insomniac\.com\/events|eventbrite|dice\.fm|seetickets|tixr|rateyourseats|timeout\.com\/tickets|songkick\.com|bandsintown|stereoboard|coachella\.com|stagecoachfestival\.com|comedy\.tickets|jambase\.com\/show)/i;
function safeUrl(u){try{const x=new URL(u);return (x.protocol==="https:"||x.protocol==="http:")?x.href:null;}catch(e){return null;}}
/* ---- trust: "hide over guess" (Luke, Dec 2026). A ticket button only when the link is this show's own page.
   Same rules as scripts/refresh_core.py link_rank: a seller's or venue's page for this show = "event", a resale
   marketplace's page for this show = "resale", a whole-venue calendar or homepage = "venue", a web search = "search". */
const PRIMARY_HOSTS=["ticketmaster.com","livenation.com","axs.com","ticketweb.com","etix.com","eventbrite.com","dice.fm","seetickets.us","tixr.com",
  "frontgatetickets.com","prekindle.com","ticketsauce.com","showclix.com","universe.com","eventim.us","tickets.songkick.com","holdmyticket.com",
  "ticketstripe.com","todaytix.com","comedy.tickets","simpletix.com","ticketleap.com","venuepilot.co","ovationtix.com","audienceview.com","tix.com",
  "thundertix.com","ticketfly.com","tickets.com","evenue.net","ticketbud.com","posh.vip","shotgun.live","ra.co","app.discotech.me","leapevents.com"];
const RESALE_HOSTS=["gametime.co","vividseats.com","stubhub.com","seatgeek.com","tickpick.com","viagogo.com","ticketnetwork.com","megaseats.com",
  "rateyourseats.com","ticketsmarter.com","scorebig.com"];
const VENUE_LINK_RE=/gametime\.co\/(?:[^?#]*\/)?venues\/|vividseats\.com\/[^?#]*-tickets-[^?#]*--\d+\/?$|livenation\.com\/venue\/|axs\.com\/(?:[a-z]{2}\/)?venues\/|ticketmaster\.com\/(?:[^?#]*\/)?venue\/|comedy\.tickets\/venue\/|stubhub\.com\/[^?#]*-tickets\/venue\/|seatgeek\.com\/venues\/|songkick\.com\/venues\/|bandsintown\.com\/v\//i;
const SEARCH_LINK_RE=/google\.[a-z.]+\/search|bing\.com\/search|duckduckgo\.com/i;
const LISTING_PATH_RE=/^\/?(?:(?:[a-z-]+\/)?(?:shows?|events?|calendar|upcoming|tickets?|whats-on|schedule|concerts?|comedy|music|live-music|season|performances?|lineup|list|month|all-events|events-calendar)\/?)?$/i;
const onHost=(h,list)=>list.some(d=>h===d||h.endsWith("."+d));
function linkKind(u){if(!u)return "none";let x;try{x=new URL(u);}catch(_){return "none";}if(!/^https?:$/.test(x.protocol))return "none";
  if(SEARCH_LINK_RE.test(u))return "search";if(VENUE_LINK_RE.test(u))return "venue";const h=x.hostname.replace(/^www\./,"").toLowerCase();
  if(onHost(h,RESALE_HOSTS))return "resale";if(onHost(h,PRIMARY_HOSTS))return x.pathname.replace(/\//g,"")?"event":"venue";
  return LISTING_PATH_RE.test(x.pathname||"/")&&!x.search?"venue":"event";}
const realLink=u=>{const k=linkKind(u);return k==="event"||k==="resale";};
// the link a button may open: this show's own page; for free / sign-up / open-mic listings also the venue's own calendar
// (an info page, not a ticket). Anything else (a seller's venue page, a search) gets no button.
function tixUrl(e){if(!e)return null;const u=safeUrl(e.url);if(!u)return null;const k=linkKind(u);if(k==="event"||k==="resale")return u;
  if(k==="venue"&&tixWord(e,undefined,"https://x.invalid/e")!=="Tickets"){const h=hostOf(u);if(!onHost(h,PRIMARY_HOSTS)&&!onHost(h,RESALE_HOSTS))return u;}
  return null;}
// where a listing came from, in plain words, for the "From … · checked …" line on every card
const SRC_NAMES={"ticketmaster.com":"Ticketmaster","livenation.com":"Live Nation","axs.com":"AXS","ticketweb.com":"TicketWeb","etix.com":"Etix",
  "eventbrite.com":"Eventbrite","dice.fm":"DICE","seetickets.us":"See Tickets","tixr.com":"Tixr","prekindle.com":"Prekindle","comedy.tickets":"Comedy.Tickets",
  "posh.vip":"Posh","ra.co":"Resident Advisor","shotgun.live":"Shotgun","gametime.co":"Gametime","vividseats.com":"Vivid Seats","stubhub.com":"StubHub",
  "seatgeek.com":"SeatGeek","tickpick.com":"TickPick","songkick.com":"Songkick","bandsintown.com":"Bandsintown","eventim.us":"Eventim","showclix.com":"ShowClix"};
function srcOf(e){if(e.added)return "Luke";if(e.community)return "a show hunter's flyer";
  if(e.src==="tm-auto"||e.tmId)return "Ticketmaster";if(/^venue/.test(e.src||""))return "the venue's own site";
  const h=hostOf(e.url||"");if(!h)return "";const k=Object.keys(SRC_NAMES).find(d=>h===d||h.endsWith("."+d));
  if(k)return SRC_NAMES[k];if(linkKind(e.url)==="search")return "";return h;}

function buildChips(rowId,items,key){
  const row=document.getElementById(rowId);if(!row)return;
  items.forEach(([v,l])=>{const b=document.createElement("button");b.className="chip";b.type="button";b.id=rowId+"-"+v;if(typeof l==="string"&&l.startsWith("<svg"))b.innerHTML=l;else b.textContent=l;
    b.setAttribute("aria-pressed",String(state[key]===v));
    b.onclick=()=>{state[key]=v;row.querySelectorAll(".chip").forEach(c=>c.setAttribute("aria-pressed",String(c===b)));savePrefs();render();};
    row.appendChild(b);});
}
state.when=state.when||"any"; state.flags=state.flags||{}; state.view="list"; state.car=state.car||1;
/* Filters that are on, in plain words. The Filters button shows how many, and an empty list names them with one
   Clear button, so a filter left on never hides shows without saying so (beta test, Dec 2026). */
const FLAG_WORD={free:"Free only",cheap:"Free / under $25",allages:"All ages",over21:"21+",local:"Small & local",transit:"Transit-friendly"};
function activeFilters(){const a=Object.keys(FLAG_WORD).filter(k=>state.flags[k]).map(k=>FLAG_WORD[k]);
  if(state.genre&&state.genre!=="all"){const g=(typeof GENRES!=="undefined"?GENRES:[]).find(x=>x[0]===state.genre);a.push("Genre: "+(g?String(g[1]).replace(/<[^>]*>/g,"").trim():state.genre));}
  return a;}
function syncFiltBtn(){const b=document.getElementById("bFilt");if(!b)return;const n=Object.keys(FLAG_WORD).filter(k=>state.flags[k]).length;
  b.textContent=n?"Filters · "+n:"Filters";b.classList.toggle("bfon",!!n);}
function noneHint(){const a=activeFilters(),far=origin&&state.maxDrive<180;
  const parts=[];if(a.length)parts.push("On now: "+esc(a.join(", "))+".");if(state.when!=="any")parts.push("Showing "+(state.when==="tonight"?"tonight":"this weekend")+" only.");if(far)parts.push("Max drive is "+state.maxDrive+" min.");
  return (parts.length?parts.join(" ")+" ":"Try a longer max drive or a wider search. ")+(a.length||state.when!=="any"?'<button type="button" class="chip bclearf" data-clearf>Clear filters</button>':"");}
document.addEventListener("click",ev=>{if(!ev.target.closest("[data-clearf]"))return;state.flags={};state.genre="all";state.when="any";state.sub="";
  document.querySelectorAll("#flagRow .chip[data-f]").forEach(c=>c.setAttribute("aria-pressed","false"));
  document.querySelectorAll("#genreRow .chip").forEach(c=>c.setAttribute("aria-pressed",String(c.id==="genreRow-all")));
  savePrefs();render();});
buildChips("whenRow",[["any","Any day"],["tonight","Tonight"],["weekend","This weekend"]],"when");
buildChips("kindRow",KINDS,"kind");
(function(){const row=document.getElementById("flagRow");const first=row.querySelector(".range");
  [["free","Free only"],["cheap","Free / under $25"],["allages","All ages"],["over21","21+"],["local",ni("home")+" Small & local"],["transit",ni("sprout")+" Transit-friendly"]].forEach(([k,l])=>{const b=document.createElement("button");b.type="button";b.className="chip";if(l.startsWith("<svg"))b.innerHTML=l;else b.textContent=l;b.setAttribute("aria-pressed",String(!!state.flags[k]));
    b.onclick=()=>{state.flags[k]=!state.flags[k];if(k==="allages"&&state.flags.allages)state.flags.over21=false;if(k==="over21"&&state.flags.over21)state.flags.allages=false;row.querySelectorAll("button.chip").forEach(c=>{const kk=c.dataset.f;if(kk)c.setAttribute("aria-pressed",String(!!state.flags[kk]));});savePrefs();render();};
    b.dataset.f=k;row.insertBefore(b,first);});})();buildChips("genreRow",GENRES,"genre");
const md=document.getElementById("maxDrive"), mdo=document.getElementById("maxDriveOut"), sb=document.getElementById("sortBy");
md.value=state.maxDrive; sb.value=state.sort;
function syncDrive(){mdo.textContent = +md.value>=180 ? "Any" : "≤ "+fmtMins(+md.value);const fr=(+md.value-+md.min)/(+md.max-+md.min);md.style.setProperty("--p",fr*100+"%");md.parentNode.style.setProperty("--f",fr);}
syncDrive();
md.oninput=()=>{state.maxDrive=+md.value;syncDrive();savePrefs();render();};

sb.onchange=()=>{state.sort=sb.value;savePrefs();render();};
const vChip=document.getElementById("venueChip");
vChip.onclick=()=>{state.venue="all";savePrefs();render();};
const sq=document.getElementById("q"), sqc=document.getElementById("qClear"); let qT;
function norm(s){return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();}
function setQ(v){state.q=norm(v.trim());sqc.hidden=!v;render();}
sq.addEventListener("input",()=>{clearTimeout(qT);qT=setTimeout(()=>setQ(sq.value),120);});
// suggestions while you type: artists, venues and cities with shows coming up (most shows first)
const sug=document.createElement("ul");sug.className="bsug";sug.id="qSug";sug.hidden=true;sug.setAttribute("role","listbox");sq.closest("label").after(sug);
let SUGIX=null,SUGN=0;
function sugIndex(){const up=state._up||[];if(SUGIX&&SUGN===up.length)return SUGIX;const m=new Map(),add=(n,t)=>{n=String(n||"").trim();if(n.length<2)return;const k=t+"|"+n.toLowerCase();const o=m.get(k);if(o)o.c++;else m.set(k,{n,t,c:1,k:norm(n)});};
  for(const e of up){const t=String(e.title||"").split(/:| w\/ | with | \+ | - | – | \| /i)[0].trim();if(t&&t.length<=40&&!/[!?]/.test(t))add(t,"Artist");add(e.venue,"Venue");add(e.city,"City");}
  SUGIX=[...m.values()];SUGN=up.length;return SUGIX;}
function drawSug(){const q=norm(sq.value.trim());if(q.length<2||document.activeElement!==sq){sug.hidden=true;return;}
  const hits=sugIndex().map(x=>({x,s:x.k.startsWith(q)?0:x.k.includes(" "+q)?1:x.k.includes(q)?2:9})).filter(h=>h.s<9).sort((a,b)=>a.s-b.s||b.x.c-a.x.c).slice(0,6);
  if(!hits.length||(hits.length===1&&hits[0].x.k===q)){sug.hidden=true;return;}
  sug.innerHTML=hits.map(({x})=>`<li><button type="button" role="option" data-sug="${esc(x.n)}">${esc(x.n)}<small>${x.t} · ${x.c} show${x.c>1?"s":""}</small></button></li>`).join("");sug.hidden=false;}
const pickSug=v=>{sq.value=v;sug.hidden=true;clearTimeout(qT);setQ(v);sq.blur();};
sq.addEventListener("input",drawSug);sq.addEventListener("focus",drawSug);
sq.addEventListener("blur",()=>setTimeout(()=>{sug.hidden=true;},180));
sug.addEventListener("mousedown",ev=>ev.preventDefault());
sug.addEventListener("click",ev=>{const b=ev.target.closest("[data-sug]");if(b)pickSug(b.dataset.sug);});
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-qdym]");if(b){ev.preventDefault();pickSug(b.dataset.qdym);}});
sq.addEventListener("keydown",ev=>{if(ev.key==="Enter")sq.blur();if(ev.key==="Escape"){sq.value="";setQ("");}});
sqc.onclick=()=>{sq.value="";setQ("");sq.focus();};

function venueKey(e){return (e.venue||"")+" · "+(e.city||"");}
// "Been here": venues you've marked, plus venues of starred shows whose date has passed (remembered when you star them).
const BEEN=new Set(); let starVen={};
try{(JSON.parse(SH.store.raw("radar-been")||"[]")).forEach(k=>BEEN.add(k));starVen=JSON.parse(SH.store.raw("radar-starven")||"{}")||{};}catch(e){}
// stamping by hand. Taking a venue out also tells your starred shows there to stop stamping it again (o.no),
// otherwise syncBeen() below puts it straight back on the next redraw. Stamping it again lifts that.
function stampVenue(k){BEEN.add(k);for(const o of Object.values(starVen))if(o&&o.v===k)delete o.no;saveBeen();}
function unstampVenue(k){BEEN.delete(k);for(const o of Object.values(starVen))if(o&&o.v===k)o.no=1;saveBeen();}
function saveBeen(){try{SH.store.put("radar-been",JSON.stringify([...BEEN]));SH.store.put("radar-starven",JSON.stringify(starVen));}catch(e){}}
function syncBeen(up){const today=new Date().toISOString().slice(0,10);let ch=false;
  for(const e of up||[]){const k=skey(e);if(state.stars.has(k)&&(!starVen[k]||!starVen[k].t||!starVen[k].kd)){starVen[k]={v:venueKey(e),d:String(e.end||e.start).slice(0,10),t:String(e.title||"").slice(0,100),kd:e.kind};ch=true;}}
  for(const [k,o] of Object.entries(starVen)){if(!state.stars.has(k)&&o.d>=today){delete starVen[k];ch=true;continue;}
    if(o.d<today&&state.stars.has(k)&&!o.no&&!BEEN.has(o.v)){BEEN.add(o.v);ch=true;}}
  if(ch)saveBeen();}
function buildVenues(upcoming){
  upcoming=upcoming.filter(e=>!PLACEISH.has(e.kind));
  const keys=new Set(upcoming.map(venueKey));
  if(state.venue!=="all"&&!keys.has(state.venue)) state.venue="all";
  vChip.hidden=true; // the venue page header (with ← All venues) replaces this chip
  vChip.textContent=state.venue==="all"?"":state.venue.split(" · ")[0]+"  ✕";
  vChip.setAttribute("aria-label","Showing one venue: "+state.venue+". Tap to show all venues");
  return keys.size;
}

const EST=[
 [/honda center|crypto\.com|kia forum|intuit dome|acrisure|viejas|pechanga arena|sofi|rose bowl|petco/i,[60,250]],
 [/hollywood bowl|greek|amphitheat|pacific amp|frontwave|humphreys|cal coast|rady shell/i,[45,200]],
 [/pantages|ahmanson|segerstrom|civic theat|la mirada|dolby|balboa|san diego civic/i,[45,180]],
 [/south coast rep|old globe|playhouse|la jolla playhouse|geffen|kirk douglas|mark taper/i,[35,110]],
 [/improv|ice house|comedy store|laugh factory|comedy co|flappers|hollywood comedy|largo/i,[20,65]],
 [/troubadour|roxy|viper|casbah|alex'?s bar|soma|constellation|echo|lodge room|moroccan|teragram|resident|zebulon|permanent records|catch one|peppermint|whisky|redwood|che cafe|space bar/i,[15,40]],
 [/wiltern|palladium|youtube theater|fonda|belasco|novo|observatory|el rey|avalon|house of blues|glass house|fox|music box|belly up|coach house|wayfarer|garden amp|regent|bellwether|shrine|orpheum|yaamava|pappy|time nightclub|sound nightclub|exchange|spin nightclub/i,[35,95]]];
const KEST={festival:[100,350],club:[20,60],comedy:[30,90],theater:[40,150],concert:[30,90]};
const DONATE_RE=/\b(donation|pay what you (?:can|wish|want)|sliding[- ]scale|by donation)\b/i;
// listing notes like "Venue coordinates approximate (city center)." / "Map pin approximate."
const APPROX_RE=/\s*(?:Venue coordinates|Map pin|Coordinates|Pin)[^.]*approximate[^.]*\.\s*/i;
function approxPin(e){return APPROX_RE.test(e.note||"");}
// open mic notes like "Listing last updated Aug 2025. Call ahead to confirm (714-770-0411)."
const STALE_RE=/\s*(?:Listing last updated|Last confirmed date was)\s+([^.]+?)\.\s*(?:Call ahead to confirm|Check the schedule before going)\s*(?:\(([^)]+)\))?\.?\s*/i;
function staleOf(e){const m=STALE_RE.exec(e.note||"");return m?{when:m[1].trim(),phone:m[2]||""}:null;}
// the note minus the bits the card already shows as a tag or in the drive box
// how many days since the daily refresh last checked this listing (null when we don't know)
const STALE_DAYS=30;
function checkedAge(e){if(!e||!/^\d{4}-\d\d-\d\d/.test(e.updatedAt||""))return null;const [y,m,d]=e.updatedAt.split("-").map(Number);return Math.max(0,Math.floor((Date.now()-new Date(y,m-1,d))/864e5));}
function hostOf(u){try{return new URL(u).hostname.replace(/^www\./,"");}catch(_){return "";}}
function cardNote(e){return String(e.note||"").replace(APPROX_RE," ").replace(STALE_RE," ").trim();}
// every card says where the listing came from and when it was last checked; "Link broken?" sends a one-tap report
// (no sign-in) to Owner → Review. No confirmed page for the show: it says so instead of guessing.
function trustLine(e,chk,stl,tix){const src=srcOf(e),when=chk==null?"":chk<1?"today":chk<2?"yesterday":fmtShort(e.updatedAt);
  const bits=[src?"From "+src:"",when&&!stl?"checked "+when:""].filter(Boolean);
  const noLink=!tix&&!isRec(e)&&!e.added&&!e.community&&tixWord(e,undefined,"https://x.invalid/e")==="Tickets";
  if(!bits.length&&!noLink)return "";
  return `<div class="note checked">${bits.length?(when&&!stl?"✓ ":"")+esc(bits.join(" · ")):""}${noLink?`${bits.length?" · ":""}No confirmed ticket link yet`:""}${tix&&!e.added&&!e.community?` · <button type="button" class="badlink" data-badlink="${esc(hid(e))}">Link broken?</button>`:""}</div>`;}
// Ticketmaster's API gives face value; fees on top average ~29% of face value (NITO, NY primary-market study, Oct 2025)
// and ~35% on Ticketmaster/AXS. Other sellers (Gametime, TickPick, Eventbrite...) show all-in prices under the FTC rule (May 2025).
const FEE_TM=1.3;
function allIn(e,n){return n==null?n:e.priceSrc==="ticketmaster"?Math.round(n*FEE_TM):n;}
// Groupon deals for comedy clubs (groupon.json, filled on Sundays by the morning refresh; see scripts/refresh-extra.md).
// Shown only on that venue's comedy shows, only while fresh (checked in the last 14 days and not past its end date).
let GROUPON={};
fetch("groupon.json?v="+Math.floor(Date.now()/36e5)).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.venues&&Object.keys(j.venues).length){GROUPON=j.venues;if(state.loaded)render();}}).catch(()=>{});
function grouponOf(e){const g=GROUPON[e.venue];if(!g||e.kind!=="comedy"||!safeUrl(g.u||""))return null;
  const t=new Date(),iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),today=iso(t),old=iso(new Date(t-14*864e5));
  if((g.until&&(g.until<today||(e.start&&e.start>g.until)))||!g.chk||g.chk<old)return null;return g;}
// a resale marketplace's price (often above face value); the refresh labels it priceKind "resale"
const RESALE_SRC=/^(gametime|vividseats|stubhub|seatgeek|tickpick|viagogo)/i;
// priceSrc decides (later jobs update it); priceKind in the file is only a note for people reading the data
function isResale(e){return RESALE_SRC.test(String(e.priceSrc||""));}
function priceInfo(e){
  if(e.status==="cancelled") return {sold:true,cancel:true};
  if(e.status==="sold out") return {sold:true};
  if(e.priceFrom===0) return {free:true,lo:0,hi:0};
  // "donation-based" with no listed price: say so instead of guessing a typical range
  if(e.priceFrom==null&&DONATE_RE.test([e.title,e.priceNote,e.note].join(" "))) return {none:true,donation:true};
  if(isRec(e)) return e.priceFrom!=null?{lo:e.priceFrom,hi:e.priceTo??e.priceFrom}:{none:true};
  if(e.priceFrom!=null) return {lo:e.priceFrom,hi:e.priceTo??e.priceAvg??null,est:!!e.priceEst};
  const v=String(e.venue||"");
  let r=(e.kind==="comedy"&&/(theat|arena|bowl|hall|civic|observatory|humphreys)/i.test(v))?[45,150]:null;
  if(!r&&e.kind!=="festival") for(const [re,rg] of EST) if(re.test(v)){r=rg;break;}
  r=r||KEST[e.kind]||KEST.concert;
  return {lo:r[0],hi:r[1],est:true};
}
// 10 color bands, cool → hot: teal, sea-green, green, lime, yellow, amber, orange, red-orange, red, magenta
const BAND_H=[178,155,128,95,58,38,22,6,345,315];
const P_STEPS=[20,30,40,50,65,80,100,130,175];   // $ upper edges
const D_STEPS=[15,25,35,45,60,75,90,110,135];   // minutes upper edges
function band(v,steps){let i=steps.findIndex(x=>v<x);if(i<0)i=steps.length;const h=BAND_H[i];const l=(h>40&&h<110)?46:52;return `hsl(${h} 90% ${l}% / var(--tintA))`;}
const SMALL_RE=/casbah|alex'?s bar|viper room|troubadour|moroccan|lodge room|constellation|wayfarer|soma|che cafe|space bar|permanent records|zebulon|resident|catch one|gina woodruff|4th street market|beach hut|mystic water|durty nelly|callahan|pappy|ice house|american comedy|comedy store|whisky|echo\b|echoplex|teragram|redwood|alex|blue note/i;
const TRANSIT=[[/palladium|avalon|fonda|pantages|dolby|academy|sound nightclub|el rey|wiltern|crypto\.com|peacock|novo|belasco|orpheum|mayan|ahmanson|mark taper|walt disney concert|exchange la|regent|teragram|moroccan|lodge room|coliseum|bmo stadium|torch|grand park|pasadena playhouse|terrace theater|blue note|city market/i,"Metro rail"],
 [/honda center|yost|glass house|fox theater pomona|fox performing arts/i,"Metrolink"],
 [/belly up/i,"Coaster train"],
 [/balboa|san diego civic|rady shell|house of blues san diego|music box|petco|casbah/i,"SD Trolley"]];
// Rough last-ride cutoffs from agency notices (2023-25). Rail ends early or runs limited; always confirm in the maps link before relying on it.
const LASTRIDE={"Metro rail":"Metro rail trains stop around midnight","SD Trolley":"Trolleys stop around midnight (earlier on some lines)","Metrolink":"Metrolink has few evening trains, and weekend service is limited","Coaster train":"Coaster weekend trains end early in the evening"};
function lastRideHtml(e,nc){
  if(nc.home!=="transit"||!nc.tr)return "";
  const dest=encodeURIComponent((e.venue||"")+", "+(e.city||""));
  const home=origin&&origin.address?encodeURIComponent(origin.address):"";
  const link=`https://www.google.com/maps/dir/?api=1&origin=${dest}${home?"&destination="+home:""}&travelmode=transit`;
  return `<p class="nlast">${ni("train")} <b>Last ride home:</b> ${esc(LASTRIDE[nc.tr]||"check the schedule")}. <a href="${link}" target="_blank" rel="noopener">Check it in Maps ↗</a> <span>(set "Depart at" after the show)</span></p>`;
}
function transitOf(e){const v=String(e.venue||"");for(const [re,l] of TRANSIT)if(re.test(v))return l;return null;}
function shareText(e){const d=parseDay(e.start);const pi=priceInfo(e);
  const pr=pi.cancel?"cancelled (per Ticketmaster)":pi.sold?"sold out":pi.free?"free":pi.donation?"donation-based":pi.est?`~$${pi.lo}–$${pi.hi} (est.)`:pi.lo!=null?`from $${Math.round(pi.lo)}`:"";
  return [e.title+(e.artists?` (${e.artists})`:""),d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})+(e.time?" · "+e.time:""),`${e.venue}, ${e.city}`,pr,tixUrl(e)?tixWord(e)+": "+tixUrl(e):""].filter(Boolean).join(" · ")+"\n🛖 "+APP_URL+"#"+hid(e);}
function eatLink(e){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent("local restaurants and bars near "+(e.venue||"")+", "+(e.city||""));}
const VOL_KNOWN=/coachella|stagecoach/i;
function volHtml(e){if(e.kind!=="festival")return "";const y=(e.start||"").slice(0,4);const name=String(e.title).replace(/·.*$/,"").replace(/\d{4}/,"").trim();
  const q=`https://www.google.com/search?q=${encodeURIComponent(name+" "+y+" volunteer nonprofit free entry")}`;
  return VOL_KNOWN.test(e.title)?`<div class="vol">${ni("hand")} Volunteer roles were posted last year (nonprofit concessions / guest services). Free entry isn't promised in the listings, so ask before you commit. <a href="${q}" target="_blank" rel="noopener">Find ${y} roles ↗</a></div>`
    :`<div class="vol">${ni("hand")} <a href="${q}" target="_blank" rel="noopener">Check for volunteer-for-entry roles ↗</a></div>`;}
function isSmall(e){return e.kind==="openmic"||CONS.has(e.kind)||SMALL_RE.test(e.venue||"");}
function tier(e){const v=String(e.venue||"");
  if(e.kind==="festival")return "Festival";
  if(EST[0][0].test(v))return "Arena / stadium";
  if(EST[1][0].test(v))return "Amphitheater";
  if(EST[2][0].test(v)||EST[3][0].test(v))return "Theater / arts hall";
  if(EST[4][0].test(v))return "Comedy club";
  if(isSmall(e))return "Small / DIY";
  if(e.kind==="club"||EST[6][0].test(v))return "Mid-size (1–3k)";
  return "Other";}
const PARK={"Festival":40,"Arena / stadium":35,"Amphitheater":25,"Theater / arts hall":20,"Mid-size (1–3k)":15,"Comedy club":10,"Small / DIY":5,"Other":15};
// Gas default = AAA Orange County regular average, early Nov 2026 (~$5.83). Food = typical SoCal per-person spend incl. tax & tip.
// UberX Los Angeles rate card (RideWise, July 2026): $1.65 base + $1.35/mi + $0.26/min, plus a ~$3 booking fee. Before surge and tip.
const RIDE={base:1.65,mile:1.35,min:0.26,fee:3};
// Round-trip transit fare per person: LA Metro $1.75 each way; Metrolink day pass $19 weekday ($12 weekends); SD MTS $3 each way (Oct 2026); Coaster rough estimate.
const TRANSIT_RT={"Metro rail":3.5,"Metrolink":19,"Coaster train":14,"SD Trolley":6};
const DRINK={"Arena / stadium":17,"Festival":16,"Amphitheater":16,"Mid-size (1–3k)":14,"Theater / arts hall":14,"Comedy club":12,"Small / DIY":9,"Other":12};
function nightCost(e,pi){
  const n=state.carLink||state.car||1, mpg=state.mpg||25, gal=state.gas||5.85, food=state.food??0;
  const t=tier(e), dPrice=DRINK[t]??12, minTwo=t==="Comedy club";
  const dCount=CONS.has(e.kind)?0:Math.max(state.drinks??0, minTwo?2:0), drinks=dCount*dPrice*n;
  const tixEach = pi.sold||pi.none||pi.lo==null ? null : allIn(e,pi.lo);   // what you'll actually pay, fees in
  const miles = e._drive ? e._drive.miles*2 : null;
  // Getting home: sober driver (gas + parking), rideshare (round trip, one car per 4 people), or transit (per person).
  let home=state.home||"drive", tr=transitOf(e), fell=false;
  if(home==="transit"&&!tr){home="ride";fell=true;}
  let gas=null, park=null, ride=null, transit=null, cars=Math.ceil(n/4);
  if(home==="drive"){gas = miles!=null ? miles/mpg*gal : null; park = e._drive ? (e.kind==="openmic"?0:(PARK[tier(e)]??15)) : null;}
  else if(home==="ride"&&e._drive){const oneWay=RIDE.base+RIDE.mile*e._drive.miles+RIDE.min*e._drive.mins+RIDE.fee; ride=oneWay*2*cars;}
  else if(home==="transit"){transit=(TRANSIT_RT[tr]??8)*n;}
  const move = home==="drive" ? (gas??0)+(park??0) : home==="ride" ? (ride??0) : (transit??0);
  const eat = food*n;
  const total = (tixEach??0)*n + move + eat + drinks;
  return {n,mpg,gal,food,dCount,dPrice,drinks,minTwo,sober:CONS.has(e.kind),tixEach,tixEst:!!pi.est,feeEst:tixEach!=null&&e.priceSrc==="ticketmaster",miles,gas,park,eat,home,fell,tr,ride,transit,cars,
    total:Math.round(total),each:Math.round(total/n),
    partial: tixEach==null || (home!=="transit" && !e._drive)};
}
function ageOf(e){if(e.ages)return e.ages;const t=[e.title,e.artists,e.note,e.priceNote].join(" ");
  if(/21\s*\+/.test(t))return "21+";if(/18\s*\+/.test(t))return "18+";if(/all[- ]ages/i.test(t))return "all";return null;}
function likelyAllAges(e){const a=ageOf(e);if(a)return a==="all";return e.kind==="theater"||e.kind==="openmic"||CONS.has(e.kind)||(e.kind==="concert"&&/bowl|amphitheat|arena|center|forum|theat|hall|civic|stadium|dome/i.test(e.venue||"")&&!/house of blues|belly up|coach house|casbah|alex|viper|troubadour|whisky|pappy/i.test(e.venue||""));}
function likely21(e){const a=ageOf(e);if(a)return a==="21+";return e.kind==="club";}
function dayRange(when){const t=new Date();t.setHours(0,0,0,0);const d=t.getDay();
  if(when==="tonight")return [ymd(t),ymd(t)];
  if(when==="weekend"){let a=new Date(t),b=new Date(t);if(d===0){}else if(d===6){b.setDate(t.getDate()+1);}else{a.setDate(t.getDate()+(5-d));b.setDate(t.getDate()+(7-d));}return [ymd(a),ymd(b)];}
  return null;}
function fmtShort(s){const d=parseDay(String(s).slice(0,10));return d?d.toLocaleDateString("en-US",{month:"short",day:"numeric"}):"";}
function parseTime(t){const c=SH.clock(t);return c?c.h*60+c.m:null;}   // plain clock minutes (no late-night shift); see core.js
function fmtClock(mins){mins=((mins%1440)+1440)%1440;const h=Math.floor(mins/60),m=mins%60;return ((h%12)||12)+":"+String(m).padStart(2,"0")+(h<12?" AM":" PM");}
// Open mics: the sign-up time matters more than the start (the list fills). "6:00 PM (sign-up 5:00)" or "Sign-up 6:00 PM".
function signupOf(e){const m=String(e.time||"").match(/sign[- ]?up\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);if(!m)return null;
  let h=+m[1]%12;const ap=m[3]||((String(e.time).match(/(AM|PM)/i)||[])[1])||"PM";if(/pm/i.test(ap))h+=12;return h*60+(+m[2]||0);}
// Buffer before you need to be there: 10 min before a known sign-up, 15 before a start, 35 for an open mic with no
// posted sign-up time (the list fills before the start, so "arrive early" has to mean something).
function leaveBy(e){const su=signupOf(e),st=su??parseTime(e.time);if(st==null||!e._drive)return null;const buf=su!=null?10:e.kind==="openmic"?35:15;return fmtClock(Math.floor((st-e._drive.mins-buf)/5)*5);}
// a show → the shared calendar event (SH.cal in core.js). About 3 hours; all day (or the festival's days) when no time is listed.
// how long it runs, from the listing's own end times ("…–11 PM", "to 2 AM", "–midnight"): the LATEST one counts
// ("Classes 7–9 PM, dance 9–11 PM" → 11 PM; "6:30 PM–2 AM, lessons 7–9 PM" → 2 AM). Anything unclear, or under
// 30 min / over 14 h, stays the 3-hour default.
function calDur(t,st){if(st==null)return 180;let best=null,m;const rx=/(?:[–—-]|\bto)\s*(?:(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b|(midnight))/gi;
  while((m=rx.exec(String(t||"")))){const end=m[4]?1440:(+m[1]%12+(/p/i.test(m[3])?12:0))*60+(+m[2]||0);let d=end-st;if(d<=0)d+=1440;if(best==null||d>best)best=d;}
  return best!=null&&best>=30&&best<=14*60?best:180;}
// "Afternoon–10 PM": the start isn't a clock time, so the event goes in as all day rather than starting at 10 PM
const calStart=t=>/^\s*(afternoon|morning|evening|noon-?ish|all day)/i.test(String(t||""))?null:parseTime(t);
window.shackCalEv=function(e){if(!e||!e.start)return null;const lb=leaveBy(e),u=tixUrl(e)||"",st=calStart(e.time);
  return {uid:"show-"+hid(e),title:e.title,date:e.start,min:st,dur:calDur(e.time,st),endDate:e.kind==="festival"&&e.end?e.end:"",
    location:[e.venue,e.city].filter(Boolean).join(", "),url:u,
    desc:[e.artists,e.time?"Time: "+e.time:"Time TBA",lb?"Leave by "+lb+" (no-traffic estimate)":"",u?tixWord(e)+": "+u:"","Check the seller's page before you go. From The Show Shack"].filter(Boolean).join("\n")};};
function recent(s,days){if(!s)return false;const d=parseDay(String(s).slice(0,10));return d&&(Date.now()-d.getTime())<days*86400000;}
// price up/down badges were cut in Dec 2026 (to stay on finding shows); priceWas stays in the data
function alertOf(e){const out=[];
  if(recent(e.onSaleAt,7))out.push({c:"sale",t:"Just went on sale"});
  return out;}
const pMid=pi=>pi.lo==null?null:(pi.hi!=null?(pi.lo+pi.hi)/2:pi.lo*1.3);
let listObs=null;
/* ---- weekend top 5: a swipe stack, one pick per vibe. Swipe left = skip, right = star ---- */
const VIBES=[
  ["rave","flame","Bass & raves","#FF4FD8",e=>isRave(e)&&!CONS.has(e.kind)&&!isRec(e)],
  ["laugh","mic","Laughs","#FFC83D",e=>e.kind==="comedy"],
  ["band","venue","Live band","#FF7A4D",e=>(e.kind==="concert"||e.kind==="festival")&&!isRave(e)],
  ["cheap","money","Free or cheap","#4FC7B6",e=>{const pi=priceInfo(e);return pi.free||(!pi.none&&!pi.sold&&pi.lo!=null&&pi.lo<=20);}],
  ["local","home","Small & local","#9B8CFF",e=>isSmall(e)]];
const WILD=["wild","dice","Wildcard","#7FD4FF"];
function wkGone(w){try{const g=JSON.parse(SH.store.raw("radar-wkgone")||"{}");return g.w===w?new Set(g.gone||[]):new Set();}catch(e){return new Set();}}
function wkSave(w,set){try{SH.store.put("radar-wkgone",JSON.stringify({w,gone:[...set]}));}catch(e){}}
function weekendPicks(evs){
  const r=dayRange("weekend"); if(!r)return null;
  const pool=evs.filter(e=>!e.added&&e.start<=r[1]&&(e.end||e.start)>=r[0]&&!priceInfo(e).sold);
  if(pool.length<3)return null;
  const score=e=>{const pi=priceInfo(e);let sc=0;
    if(state.stars.has(skey(e)))sc+=100;
    if(pi.free)sc+=20;else if(!pi.none&&pi.lo!=null&&pi.lo<=25)sc+=10;
    if(e._drive)sc+=e._drive.mins<=30?15:e._drive.mins<=60?8:0;
    if(isSmall(e))sc+=5; if(!isRec(e))sc+=3;
    return sc;};
  const ranked=pool.map(e=>({e,s:score(e)})).sort((a,b)=>b.s-a.s||a.e.start.localeCompare(b.e.start)).map(x=>x.e);
  const used=new Set(), picks=[];
  for(const v of VIBES){const e=ranked.find(x=>!used.has(skey(x))&&v[4](x));if(e){used.add(skey(e));picks.push({e,v});}}
  for(const e of ranked){if(picks.length>=5)break;if(!used.has(skey(e))){used.add(skey(e));picks.push({e,v:WILD});}}
  return {w:r[0],picks:picks.slice(0,5)};
}
function wkCard(p,i){const e=p.e,v=p.v,pi=priceInfo(e);
  const d=parseDay(e.start);
  const day=d.toLocaleDateString("en-US",{weekday:"short"}).toUpperCase()+(e.time?" · "+e.time:"");
  const pr=pi.free?"Free":pi.donation?"Donation":pi.none?"Price TBA":pi.lo!=null?(pi.est?"≈":"")+"$"+Math.round(pi.lo):"";
  const st=state.stars.has(skey(e));
  return `<article class="wkc" data-k="${esc(skey(e))}" data-h="${esc(hid(e))}" style="--vc:${v[3]}">
    <div class="wkv">${ni(v[1])}<span>${esc(v[2])}</span>${st?'<b class="wkon">★ starred</b>':""}</div>
    <div class="wkd">${esc(day)}</div>
    <h4>${esc(e.title)}</h4>
    <p class="wkp">${esc(e.venue||"")}${e.city?" · "+esc(e.city):""}</p>
    <div class="wkm">${pr?`<b>${esc(pr)}</b>`:""}${e._drive?`<span>${ni("car")} ${e._drive.mins} min</span>`:""}</div>
    <div class="wks l">Skip</div><div class="wks r">★ Star</div></article>`;}
function weekendDigest(evs){
  if(state.view!=="list"||state.surprise||state.venue!=="all"||state.q||state.when==="tonight")return "";
  const wp=weekendPicks(evs); if(!wp)return "";
  const gone=wkGone(wp.w), left=wp.picks.filter(p=>!gone.has(skey(p.e)));
  state._wk=wp;
  return `<section class="wkstack" id="wkstack">
    <div class="wkhead">${ni("sun")}<b>This weekend</b><span class="wkn">${left.length?`${wp.picks.length-left.length+1} of ${wp.picks.length}`:""}</span></div>
    <div class="wkdeck">${left.length?left.map(wkCard).join(""):wkDone(wp)}</div>
    ${left.length?`<div class="wkbtns"><button type="button" class="wkb skip" data-wkact="skip" aria-label="Skip">✕</button><button type="button" class="wkb open" data-wkact="open">See it</button><button type="button" class="wkb star" data-wkact="star" aria-label="Star">★</button></div>`:""}
  </section>`;
}
function wkDone(wp){const n=wp.picks.filter(p=>state.stars.has(skey(p.e))).length;
  return `<div class="wkdone"><b>That's the weekend.</b><span>${n} starred</span><button type="button" class="chip" data-wkact="reset">Start over</button></div>`;}
function wkLayout(){const cs=[...document.querySelectorAll("#wkstack .wkc:not(.fly)")];
  cs.forEach((c,i)=>{c.style.setProperty("--i",i);c.style.setProperty("--rot",(i===0?0:(i%2?1.6:-1.6))+"deg");c.classList.toggle("far",i>=3);c.style.zIndex=String(10-i);c.classList.toggle("top",i===0);c.setAttribute("aria-hidden",String(i!==0));});
  const n=document.querySelector("#wkstack .wkn"),wp=state._wk;
  if(n&&wp)n.textContent=cs.length?`${wp.picks.length-cs.length+1} of ${wp.picks.length}`:"";
  return cs;}
function wkCommit(card,dir){
  if(!card||card.classList.contains("fly"))return;
  const wp=state._wk, k=card.dataset.k;
  if(dir==="r"&&!state.stars.has(k)){state.stars.add(k);starCount++;updateStarChip();saveStars();updateBudget();
    document.querySelectorAll(`button[data-star="${CSS.escape(k)}"]`).forEach(b=>{b.setAttribute("aria-pressed","true");b.textContent="★";});}
  if(wp){const g=wkGone(wp.w);g.add(k);wkSave(wp.w,g);}
  card.classList.add("fly",dir==="r"?"fr":"fl");card.style.transform="";
  if(navigator.vibrate)try{navigator.vibrate(dir==="r"?[12,40,12]:8);}catch(e){}
  setTimeout(()=>{card.remove();const cs=wkLayout();
    if(!cs.length&&wp){const deck=document.querySelector("#wkstack .wkdeck");if(deck)deck.innerHTML=wkDone(wp);
      document.querySelectorAll("#wkstack .wkbtns").forEach(x=>x.remove());}},320);
}
(function(){const L=document.getElementById("list");let drag=null;
  L.addEventListener("pointerdown",ev=>{const c=ev.target.closest("#wkstack .wkc.top");if(!c||ev.button>0)return;
    drag={c,x:ev.clientX,y:ev.clientY,dx:0,id:ev.pointerId,t:Date.now(),h:false};c.style.transition="none";});
  L.addEventListener("pointermove",ev=>{if(!drag||ev.pointerId!==drag.id)return;
    const dx=ev.clientX-drag.x, dy=ev.clientY-drag.y;
    if(!drag.h){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){drag.c.style.transition="";drag=null;return;} if(Math.abs(dx)>8){drag.h=true;try{drag.c.setPointerCapture(ev.pointerId);}catch(e){}}}
    if(!drag.h)return;
    drag.dx=dx;drag.c.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`;
    drag.c.style.setProperty("--sl",String(Math.min(1,Math.max(0,-dx/90))));drag.c.style.setProperty("--sr",String(Math.min(1,Math.max(0,dx/90))));});
  const end=ev=>{if(!drag||ev.pointerId!==drag.id)return;const d=drag;drag=null;d.c.style.transition="";
    d.c.style.setProperty("--sl","0");d.c.style.setProperty("--sr","0");
    const v=Math.abs(d.dx)/Math.max(1,Date.now()-d.t);
    if(d.h&&(Math.abs(d.dx)>90||(Math.abs(d.dx)>40&&v>0.5)))wkCommit(d.c,d.dx>0?"r":"l");
    else{d.c.style.transform="";if(!d.h&&ev.type==="pointerup")wkOpen(d.c);}};
  L.addEventListener("pointerup",end);L.addEventListener("pointercancel",end);
  L.addEventListener("click",ev=>{const b=ev.target.closest("[data-wkact]");if(!b)return;const a=b.dataset.wkact,top=document.querySelector("#wkstack .wkc.top");
    if(a==="skip")wkCommit(top,"l");else if(a==="star")wkCommit(top,"r");else if(a==="open")wkOpen(top);
    else if(a==="reset"&&state._wk){wkSave(state._wk.w,new Set());render();}});
})();
function wkOpen(c){if(!c)return;jumpToHash(c.dataset.h);}
function render(){
  const list=document.getElementById("list");
  if(!state.loaded) return;
  document.body.classList.toggle("neb",state.view==="venues");
  const dsc=document.getElementById("disco");if(dsc)dsc.hidden=!(state.view==="list"||state.view==="venues");
  const today=todayStr();
  let evs=[...state.events, ...state.picks.map(p=>({...p,added:true}))].map(e=>{
      const x={...e,_drive:driveEstimate(e.lat,e.lon)};
      if(isRec(e)){x.start=nextOccurrence(e.recurrence);x.end=null;}
      // multi-day runs already underway: show today's date (counts forward each day until the run ends)
      else if(e.end&&e.start&&e.start<today&&e.end>=today){x.runStart=e.start;x.start=today;}
      return x;})
    .filter(e=>e.start&&(e.end||e.start)>=today);
  const upcoming=evs.length; state._up=evs; syncBeen(evs);
  starCount=evs.filter(e=>state.stars.has(skey(e))).length; updateStarChip(); updateBudget();
  const venueCount=buildVenues(evs);
  // search: punctuation-blind (AC/DC = acdc = ac dc), and the show's type and genres count too ("comedy", "jazz", "rave")
  const qS=s=>s.replace(/[^a-z0-9 ]+/g,"");
  const qw = state.q ? qS(state.q).split(/\s+/).filter(Boolean) : null;
  const KW={club:"club dj nightlife rave",festival:"festival rave",comedy:"comedy standup stand up",theater:"theater theatre arts musical",openmic:"open mic",dance:"ecstatic dance",contact:"contact improv",sound:"sound bath",drum:"drum circle",social:"dance social salsa swing line",art:"art walk",market:"farmers market street fair flea",volunteer:"volunteer cleanup",concert:"concert live music"};
  const mine = state.kind==="mymusic"&&window.SHACK_MUSIC ? SHACK_MUSIC.ids() : null;   // "Match My Music" list
  const fresh = state.kind==="fresh"&&window.SHACK_FRESH ? SHACK_FRESH.ids() : null;   // "Just announced" list (this week)
  // a venue page answers "what's on here?": it lists every upcoming show at that venue, whatever When / Genre /
  // Drive / Cheap filters were last left on (those are remembered between visits and used to hide most of the list)
  const vPage=state.venue!=="all";
  evs=evs.filter(e=>vPage||!qw||!qw.length||(h=>qw.every(w=>h.includes(w)))(qS(norm([e.title,e.artists,e.venue,e.city,KW[e.kind]||e.kind,(e.genres||[]).join(" "),(e.genres||[]).includes("hiphop")?"hip hop rap rnb":""].join(" ")))))
    .filter(e=>state.venue==="all"||venueKey(e)===state.venue)
    .filter(e=>vPage||state.kind==="all"||(String(state.kind).startsWith("g:")?!!(GROUPS[state.kind.slice(2)]&&GROUPS[state.kind.slice(2)].has(e.kind)):state.kind==="starred"?state.stars.has(skey(e)):state.kind==="picks"?e.added:state.kind==="mymusic"?!!(mine&&mine.has(e.id)):state.kind==="fresh"?!!(fresh&&fresh.has(e.id)):state.kind==="rave"?isRave(e):e.kind===state.kind))
    .filter(e=>vPage||!state.sub||(state.sub==="dj"?(e.kind==="club"||(e.genres||[]).includes("electronic")):e.kind===state.sub))
    .filter(e=>vPage||state.genre==="all"||(e.genres||[]).includes(state.genre))
    .filter(e=>vPage||state.maxDrive>=180||!origin||(e._drive&&e._drive.mins<=state.maxDrive))
    .filter(e=>{const r=!vPage&&dayRange(state.when);if(!r)return true;return e.start<=r[1]&&(e.end||e.start)>=r[0];})
    .filter(e=>{if(vPage||!state.flags.cheap)return true;const pi=priceInfo(e);if(pi.sold)return false;if(pi.free||pi.donation)return true;if(pi.none)return false;return pi.est?(pi.hi!=null&&pi.hi<=25):pi.lo<=25;})   // an estimate counts only if its whole typical range is $25 or less
    .filter(e=>{if(vPage||!state.flags.free)return true;const pi=priceInfo(e);return !!pi.free;})
    .filter(e=>vPage||!state.flags.allages||likelyAllAges(e))
    .filter(e=>vPage||!state.flags.over21||likely21(e))
    .filter(e=>vPage||!state.flags.local||isSmall(e))
    .filter(e=>vPage||!state.flags.transit||transitOf(e));
  state._shown=evs;
  const price=e=>{const m=pMid(priceInfo(e));return m??Infinity;};
  const bySort=state.kind==="starred"?"date":state.sort;   // Saved always reads by date, grouped by month
  evs.sort((a,b)=> bySort==="drive" ? ((a._drive?.mins??1e9)-(b._drive?.mins??1e9)) || a.start.localeCompare(b.start)
     : bySort==="price" ? (price(a)-price(b)) || a.start.localeCompare(b.start)
     : a.start.localeCompare(b.start) || (a._drive?.mins??1e9)-(b._drive?.mins??1e9));
  document.getElementById("count").textContent = evs.length+" of "+upcoming+" shows · "+venueCount+" venues";
  updateAlertBar();
  if(state.view==="map")return;   // the Leaflet map (b.js) draws itself
  if(state.view==="ins"){renderInsights();return;}
  if(state.view==="venues"){renderVenues();return;}
  const vHead=state.venue!=="all"?venueHeader(state.venue):"";
  if(!state.events.length&&state.loadErr){list.innerHTML=loadErrHtml();return;}
  if(!state.events.length){list.innerHTML='<div class="empty"><strong>No shows yet</strong>The daily refresh adds concerts and festivals here with dates, prices and drive times. Check back after the next run.</div>';return;}
  syncFiltBtn();
  if(!evs.length&&!state.surprise){list.innerHTML = vHead + (state.venue!=="all"&&(state._up||[]).some(e=>venueKey(e)===state.venue)?'<div class="empty"><strong>Filters are hiding this venue\'s shows</strong>Set Show and Genre to All, and When to Any day.</div>':""); if(state.venue!=="all")return; list.innerHTML = state.kind==="starred" ? '<div class="empty"><strong>Nothing marked Interested yet</strong>Tap ☆ on any show you might go to. It lands here, and the Shack can remind you the day before (You tab).</div>' : state.kind==="picks" ? '<div class="empty"><strong>No added shows yet</strong>Tap ＋ Add a show to pin a gig you heard about. It shows up here and at the top of the full list.</div>' : (state.q ? noMatchHtml(sq.value.trim()) : '<div class="empty"><strong>Nothing matches these filters</strong>'+noneHint()+'</div>');return;}
  let surpriseHtml="";
  if(state.surprise){const pick=(state._up||evs).find(e=>skey(e)===state.surprise);
    // Disco pick: no banner, the picked show just lands on top of the normal list (one-shot).
    if(pick)evs=[pick,...evs.filter(e=>skey(e)!==state.surprise)];
    state.surprise=null;}
  const pinned=evs.filter(e=>e.added), rest=evs.filter(e=>!e.added);
  let html=vHead+surpriseHtml+weekendDigest(evs), lastMonth="", restStarted=false;
  if(pinned.length) html+='<h2 class="month pickh">＋ Added by you</h2>';
  // Cards are built in batches as you scroll (building all ~900 at once is what made the app feel heavy).
  const all=[...pinned,...rest]; let idx=0;
  const more=n=>{let html="";const stop=Math.min(all.length,idx+n);for(;idx<stop;idx++){const e=all[idx];
    const isPin=!!e.added;
    const d=parseDay(e.start), end=parseDay(e.end);
    const monthKey = bySort==="date" && !isPin ? d.toLocaleDateString("en-US",{month:"long",year:"numeric"}) : "";
    if(!isPin && pinned.length && !restStarted && !monthKey){html+='<h2 class="month">All shows</h2>';}
    if(!isPin) restStarted=true;
    if(monthKey && monthKey!==lastMonth){const mc=state.kind==="starred"?all.filter(x=>!x.added&&parseDay(x.start).getMonth()===d.getMonth()&&parseDay(x.start).getFullYear()===d.getFullYear()).length:0;
      html+=`<h2 class="month">${esc(monthKey)}${mc?` <small class="mcount">· ${mc} saved</small>`:""}</h2>`;lastMonth=monthKey;}
    html+=cardHtml(e);
  }
  return html;};
  if(listObs)listObs.disconnect();
  list.innerHTML=html+more(24)+(idx<all.length?'<div id="moreCards" class="morecards" aria-hidden="true"></div>':"");
  state._more=()=>{if(idx>=all.length)return false;const s=document.getElementById("moreCards");if(!s)return false;
    s.insertAdjacentHTML("beforebegin",more(40));fillWx();if(idx>=all.length){s.remove();if(listObs)listObs.disconnect();}return true;};
  const sent=document.getElementById("moreCards");
  if(sent&&"IntersectionObserver" in window){const fill=()=>{const el=document.getElementById("moreCards");if(el&&el.getBoundingClientRect().top<innerHeight+1600&&state._more())requestAnimationFrame(fill);};
    listObs=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting))fill();},{rootMargin:"1600px 0px"});listObs.observe(sent);}
  else if(sent){while(state._more());}
  fillWx();
  wkLayout();
  jumpToHash();
  const sa=document.getElementById("spAgain"),sd=document.getElementById("spDone");
  if(sa)sa.onclick=surpriseMe; if(sd)sd.onclick=()=>{state.surprise=null;render();};
}
function updateBudget(){
  const bar=document.getElementById("budgetBar"); if(!bar)return;
  const B=state.budget||0; if(!B){bar.hidden=true;return;}
  const now=new Date(), ym=ymd(now).slice(0,7), today=todayStr();
  let spent=0,count=0,partial=false;
  [...state.events,...state.picks.map(p=>({...p,added:true}))].forEach(e0=>{
    if(!state.stars.has(skey(e0)))return;
    const e={...e0,_drive:driveEstimate(e0.lat,e0.lon)};
    if(isRec(e0)){e.start=nextOccurrence(e0.recurrence);e.end=null;}
    else if(e.end&&e.start&&e.start<today&&e.end>=today)e.start=today;
    if(!e.start||e.start.slice(0,7)!==ym||(e.end||e.start)<today)return;
    const nc=nightCost(e,priceInfo(e)); spent+=nc.each; count++; if(nc.partial)partial=true;});
  const pct=Math.min(100,Math.round(spent/B*100)), over=spent>B;
  const mon=now.toLocaleDateString("en-US",{month:"long"});
  bar.hidden=false; bar.classList.toggle("over",over);
  const wfx=bar.querySelector(".waterfx");
  bar.innerHTML=`<span class="bt"><b>${mon}: $${Math.round(spent)}${partial?"+":""} of $${B}</b><small>${count} starred show${count===1?"":"s"} left this month · your share${over?" · over budget":""}</small></span><span class="bm"><i style="width:${pct}%"></i></span>`;
  if(wfx)bar.prepend(wfx);
}
/* ---- venues: directory (pinned favorites on top) + venue page header ---- */
function isPinned(k){return (state.pinV||[]).includes(k);}
function togglePin(k){const a=state.pinV=state.pinV||[];const i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);savePrefs();}
const AGE_STEPS=[3,8,15,25,40,60,80,95,110];   // years since opening
const SAFE_H={5:128,4:95,3:58,2:22,1:6}, SAFE_L={5:"Easy",4:"Pretty easy",3:"Okay",2:"Plan ahead",1:"Plan carefully"};
function safetyOf(n){const o=VOPEN[n];if(!o||!o.s||!o.w)return null;const h=SAFE_H[o.s];return {s:o.s,w:o.w,label:SAFE_L[o.s],col:`hsl(${h} 100% 62%)`,tint:`hsl(${h} 90% ${(h>40&&h<110)?46:52}% / var(--tintA))`};}
const vYear=n=>(VOPEN[n]||{}).y||null;
function venueInfo(k){
  const evs=(state._up||[]).filter(e=>venueKey(e)===k).sort((a,b)=>a.start.localeCompare(b.start));
  const e=evs[0]||{}, name=k.split(" · ")[0], city=k.split(" · ")[1]||"";
  return {k,name,city,evs,next:evs[0],drive:e._drive||driveEstimate(e.lat,e.lon),tier:e.venue?tier(e):"Other",transit:e.venue?transitOf(e):null,lat:e.lat,lon:e.lon,cap:(SCOUT[e.venue]||{}).cap,year:vYear(name)};
}
function venueHeader(k){
  const v=venueInfo(k), pin=isPinned(k), park=PARK[v.tier]??15;
  const dest=encodeURIComponent(v.name+", "+v.city);
  const maps=`https://www.google.com/maps/dir/?api=1${origin&&origin.address?"&origin="+encodeURIComponent(origin.address):""}&destination=${dest}&travelmode=driving`;
  const g=q=>"https://www.google.com/search?q="+encodeURIComponent(v.name+" "+v.city+" "+q);
  const row=(k2,val)=>`<div class="vrow"><span class="k">${k2}</span><span>${val}</span></div>`;
  return `<section class="vhead">
    <div class="vtop"><button type="button" class="chip" data-allven="1">← All venues</button>
      <button type="button" class="vpin${pin?" on":""}" data-pinv="${esc(k)}" aria-pressed="${pin}">${ni("pin")}${pin?" Pinned":" Pin"}</button></div>
    <h2>${esc(v.name)}</h2><p class="vcity">${esc(v.city)} · ${v.evs.length} upcoming show${v.evs.length===1?"":"s"}</p>
    ${row("Drive",v.drive?`${v.drive.real?"":"~"}${fmtMins(v.drive.mins)} · ${v.drive.miles} mi${v.drive.real?" by road":""}`:"set a start point")}
    <div class="gplace" data-gq="${esc(v.name+", "+v.city)}"></div>
    ${v.year?row("Opened",v.year+" · "+(new Date().getFullYear()-v.year||"<1")+" yr"+((new Date().getFullYear()-v.year)===1?"":"s")+" old"):""}
    ${row("Size",esc(v.tier)+(v.cap?` · ~${v.cap} people`:""))}
    ${row("Parking",v.tier==="Small / DIY"?"usually street or small lots · ~$"+park:"typically ~$"+park+" · lots fill up before big shows")}
    ${row("Transit",v.transit?ni("sprout")+" "+esc(v.transit)+" nearby":"best by car or rideshare")}
    <div class="vlinks"><a href="${maps}" target="_blank" rel="noopener">Directions</a><a href="${maps.replace("travelmode=driving","travelmode=transit")}" target="_blank" rel="noopener">${ni("train")} Transit</a><a href="${g("parking")}" target="_blank" rel="noopener">Parking ↗</a><a href="${g("bag policy")}" target="_blank" rel="noopener">Bag policy ↗</a></div>
    <p class="vnote">Parking prices are typical for this size of venue. Check the venue for tonight's actual rules.</p>
  </section>`;
}
function renderVenues(){}   // the venues screen is built by b.js (it replaces this)
document.getElementById("list").addEventListener("click",ev=>{
  const vm=ev.target.closest("[data-vmore]");
  if(vm){const c=vm.closest(".vcard"),m=c.querySelector(".vmore"),open=m.hidden;m.hidden=!open;vm.setAttribute("aria-expanded",String(open));c.classList.toggle("open",open);return;}
  const vf=ev.target.closest("[data-vflip]");
  if(vf){const c=vf.closest(".vcard");c.classList.remove("turn");c.classList.toggle("flipped");void c.offsetWidth;c.classList.add("turn");return;}
  const bn=ev.target.closest("[data-been]");
  if(bn){const k=bn.dataset.been;BEEN.has(k)?unstampVenue(k):stampVenue(k);render();
    const again=[...document.querySelectorAll(".vcard")].find(x=>x.querySelector(`[data-been="${CSS.escape(k)}"]`));
    if(again){again.querySelector(".vmore").hidden=false;again.classList.add("open");again.querySelector("[data-vmore]").setAttribute("aria-expanded","true");}return;}
  const pin=ev.target.closest("[data-pinv]");
  if(pin){togglePin(pin.dataset.pinv);render();return;}
  const all=ev.target.closest("[data-allven]");
  if(all){state.venue="all";savePrefs();setView("venues");window.scrollTo({top:0,behavior:"smooth"});return;}
  const v=ev.target.closest("[data-venue]");
  if(v){state.venue=v.dataset.venue;state.surprise=null;savePrefs();setView("list");window.scrollTo({top:0,behavior:"smooth"});}
});
/* ---- weather for outdoor shows in the next week (US National Weather Service, api.weather.gov: free, public domain,
   fine for commercial use; Open-Meteo's free plan is non-commercial only, see docs/data-sources.md) ---- */
const OUTDOOR=/hollywood bowl|greek theat|amphithea|rady shell|humphreys|hollywood forever|ford theat|glen helen|frontwave|cal coast|dodger stadium|petco park|snapdragon|rose bowl|bmo stadium|grand park|marina green|city beach|aliso beach|state beach|\bpier\b|outdoor|lawn/i;
function isOutdoor(e){return OUTDOOR.test(e.venue||"")||e.kind==="festival"||e.kind==="drum";}
function wxSpan(e){
  if(!isOutdoor(e)||typeof e.lat!=="number"||!e.start)return "";
  const days=(parseDay(e.start)-parseDay(todayStr()))/864e5; if(days<0||days>6)return "";   // NWS forecasts ~7 days
  return `<span class="wx" data-wx="${e.lat.toFixed(2)},${e.lon.toFixed(2)}" data-day="${e.start}"></span>`;}
const wxCache={}, wxIcon=c=>ni(c===0?"sun":c<=2?"partly":c===3?"cloud":c<=48?"fog":c<=67?"rain":c<=77?"snow":c<=82?"rain":"storm");
// NWS forecast → the same daily shape the cards and night builder read: {time:[dates], temperature_2m_max, _min,
// precipitation_probability_max, weather_code}. NWS gives day + night halves; a date needs both (or it's skipped).
// Two requests per spot (point → its forecast grid), cached 3 hours on this phone.
const wxCode=t=>{t=String(t||"").toLowerCase();return /thunder/.test(t)?95:/snow|sleet|flurr/.test(t)?71:/rain|shower|drizzle/.test(t)?61:/fog|haze|smoke/.test(t)?45
  :/mostly cloudy|^cloudy|overcast/.test(t)?3:/partly|mostly sunny|mostly clear/.test(t)?2:/sunny|clear/.test(t)?0:2;};
function nwsDaily(periods){const by={};
  for(const p of periods||[]){const d=String(p.startTime||"").slice(0,10);if(!d)continue;const o=by[d]=by[d]||{};
    const pop=(p.probabilityOfPrecipitation&&p.probabilityOfPrecipitation.value)||0;o.rain=Math.max(o.rain||0,pop);
    if(p.isDaytime){o.hi=p.temperature;o.code=wxCode(p.shortForecast);}else{o.lo=p.temperature;if(o.code==null)o.codeN=wxCode(p.shortForecast);}}
  const out={time:[],temperature_2m_max:[],temperature_2m_min:[],precipitation_probability_max:[],weather_code:[]};
  for(const d of Object.keys(by).sort()){const o=by[d];if(o.hi==null&&o.lo==null)continue;if(o.hi==null)o.hi=o.lo;if(o.lo==null)o.lo=o.hi;   // evening: only "tonight" left
    out.time.push(d);out.temperature_2m_max.push(o.hi);out.temperature_2m_min.push(o.lo);out.precipitation_probability_max.push(o.rain);out.weather_code.push(o.code??o.codeN??2);}
  return out.time.length?out:null;}
function wxGet(key){
  if(wxCache[key])return wxCache[key];
  try{const c=JSON.parse(sessionStorage.getItem("wx:"+key)||"null");if(c&&c.src==="nws"&&Date.now()-c.t<3*36e5)return wxCache[key]=Promise.resolve(c.d);}catch(e){}
  const [la,lo]=key.split(","),J={headers:{Accept:"application/geo+json"}};
  return wxCache[key]=fetch(`https://api.weather.gov/points/${(+la).toFixed(3)},${(+lo).toFixed(3)}`,J).then(r=>r.ok?r.json():null)
    .then(j=>j&&j.properties&&j.properties.forecast?fetch(j.properties.forecast,J).then(r=>r.ok?r.json():null):null)
    .then(j=>{const d=j&&j.properties?nwsDaily(j.properties.periods):null;if(d){try{sessionStorage.setItem("wx:"+key,JSON.stringify({src:"nws",t:Date.now(),d}));}catch(e){}}return d;})
    .catch(()=>null);}
function fillWx(){
  document.querySelectorAll(".wx:not([data-done])").forEach(sp=>{sp.dataset.done="1";
    wxGet(sp.dataset.wx).then(d=>{if(!d||!sp.isConnected)return;const i=d.time.indexOf(sp.dataset.day);if(i<0)return;
      const hi=Math.round(d.temperature_2m_max[i]),lo=Math.round(d.temperature_2m_min[i]),rain=d.precipitation_probability_max[i];
      sp.innerHTML=`${wxIcon(d.weather_code[i])} ${hi===lo?hi+"°":hi+"°/"+lo+"°"}${rain>=20?` · ${rain}% rain`:""}${lo<60?" · bring a layer":""}`;
      sp.title="Forecast for the venue on show day (National Weather Service)";});});}
// "Bring a first-timer": community formats that welcome newcomers, plus any listing that says beginners / all levels / intro
const FIRST_KINDS=new Set(["dance","contact","sound","drum","social","openmic","volunteer"]),FIRST_RE=/\b(beginners?|all levels|all-levels|newcomers?|first[- ]timers?|intro(?:duction)? to|no experience|lesson included|free lesson|open to all|welcoming)\b/i;
function firstTimer(e){if(FIRST_KINDS.has(e.kind))return true;return FIRST_RE.test([e.title,e.artists,e.note,e.priceNote].join(" "));}
function loadErrHtml(){const off=state.loadErr==="offline";return `<div class="bload-err" role="alert"><b>${off?"You're offline":"Couldn't load the show list"}</b><p>${off?"The show list hasn't been saved on this phone yet. Connect to Wi-Fi or data, then try again.":"The list didn't arrive. It's usually a weak signal or a moment while the daily refresh publishes. Your stars, nights and passport are safe on this phone."}</p><button type="button" data-retry="1">Try again</button></div>`;}
document.addEventListener("click",ev=>{if(ev.target.closest("[data-retry]"))location.reload();});
function cardHtml(e){
    const isPin=!!e.added;
    const d=parseDay(e.start), end=parseDay(e.end);
    const dow=d.toLocaleDateString("en-US",{weekday:"short"}).toUpperCase();
    const mon=d.toLocaleDateString("en-US",{month:"short"}).toUpperCase();
    const mic = isRec(e);
    const thru = mic ? `<span class="every">${esc(e.recurrence?.freq==="monthly"?"Monthly":"Weekly")}</span>`
      : end && e.end!==e.start ? (e.runStart?`<span class="nowon">On now</span>`:"")+`<span class="thru">thru ${esc(end.toLocaleDateString("en-US",{month:"short",day:"numeric"}))}</span>`:"";
    const pi=priceInfo(e); let priceHtml;
    const $r=n=>"$"+Math.round(n);
    if(pi.sold) priceHtml=pi.cancel?'<span class="sold">Cancelled</span><span class="pn">per Ticketmaster · double-check</span>':'<span class="sold">Sold out</span>';
    else if(pi.free) priceHtml='<span class="price">Free</span>';
    else if(pi.donation) priceHtml='<span class="price">Donation</span><span class="pn">pay what you can</span>';
    else if(pi.none&&e.priceNote) priceHtml=`<span class="price small">${esc(e.priceNote)}</span><span class="pn">no cover listed</span>`;
    else if(pi.none) priceHtml=`<span class="na">Not listed</span><span class="pn">${mic?"ask the venue":"check the link"}</span>`;
    else if(pi.est) priceHtml=`<span class="price est">≈${$r(pi.lo)}–${$r(pi.hi)}<small class="estl"> est.</small></span><span class="pn">typical · not yet listed</span>`;
    else if(pi.hi!=null&&Math.round(pi.hi)>Math.round(pi.lo)) priceHtml=`<span class="price">${$r(pi.lo)}–${$r(pi.hi)}</span><span class="pn">${e.priceSrc==="ticketmaster"?`≈ ${$r(allIn(e,pi.lo))}–${$r(allIn(e,pi.hi))} with fees`:(isResale(e)?"resale · cheapest seats listed":"cheapest seats listed")}</span>`;
    else priceHtml=`<span class="price">From ${$r(pi.lo)}</span><span class="pn">${e.priceSrc==="ticketmaster"?`≈ ${$r(allIn(e,pi.lo))} with fees`:(isResale(e)?"resale · cheapest seat":"cheapest seat")}</span>`;
    if(!pi.est&&!pi.sold&&!pi.free&&!pi.none&&e.priceAsOf) priceHtml=priceHtml.replace(/<\/span>$/,` · checked ${fmtShort(e.priceAsOf)}${priceStale(e)?' · <em class="pstale">may have changed</em>':""}</span>`);
    const gd=pi.sold?null:grouponOf(e);
    if(gd)priceHtml+=`<a class="gdeal" href="${esc(safeUrl(gd.u))}" target="_blank" rel="noopener" title="${esc(gd.fine||"Check the fine print before you buy")}">💸 Groupon: ${esc(gd.t||"deal")}${gd.p!=null?" $"+Math.round(gd.p):""} ↗</a>`;
    const nc=nightCost(e,pi), lb=leaveBy(e);
    const nightHtml = `<div class="flipbar"><button type="button" class="nightbtn" data-flip="1">🌙 Night out <b>≈ $${nc.n>1?nc.each+" each":nc.total}${nc.partial?"+":""}</b></button></div>`;
    const leaveHtml = lb ? `<span class="leave">Leave by ${lb}</span>` : "";
    const stl=staleOf(e), tel=stl&&stl.phone?stl.phone.replace(/[^\d+]/g,""):"", chk=checkedAge(e);
    const al = alertOf(e).map(a=>`<span class="badge ${a.c}">${a.c==="sale"?ni("ticket")+" ":""}${a.t}</span>`).join("")
      + (stl?`<span class="badge stale">⚠️ Not confirmed since ${esc(stl.when)} · ${tel?`<a href="tel:${esc(tel)}">call ahead</a>`:"call ahead"}</span>`
        : chk!=null&&chk>STALE_DAYS?`<span class="badge stale">⚠️ Not re-checked since ${esc(fmtShort(e.updatedAt))} · confirm before you go</span>`:"");
    const ag = ageOf(e); const extraTags = (firstTimer(e)?`<span class="tag first">👋 First-timer friendly</span>`:"")+(isSmall(e)?`<span class="tag local">${ni("home")} Small &amp; local</span>`:"")+(ag?`<span class="tag age">${ag==="all"?"All ages":ag}</span>`:"")+(transitOf(e)?`<span class="tag transit">${ni("sprout")} ${transitOf(e)}</span>`:"");
    const apx=approxPin(e), mi=e._drive&&e._drive.miles<1?"<1":e._drive&&e._drive.miles;
    const drv = e._drive ? `<span class="drive">${e._drive.real&&!apx?"":"~"}${fmtMins(e._drive.mins)} · ${apx&&mi!=="<1"?"~":""}${mi} mi</span>${apx?`<span class="pn">to ${esc(e.city)} center · exact spot not listed</span>`:""}` :(origin ? '<span class="na">n/a</span>' : '');
    const su=mic?signupOf(e):null, micTime=String(e.time||"").replace(/\s*\(?sign[- ]?up[^)]*\)?/i,"").trim();
    const time = mic ? `<span>${esc(e.recurrence?.text||"")}${micTime?" · "+esc(micTime):""}</span>${su!=null?`<span class="signup">${ni("mic")} Sign-up ${fmtClock(su)}</span>`:e.kind==="openmic"?`<span class="signup none">${ni("mic")} Sign-up: arrive early</span>`:""}${holidayOn(e.start)?`<span class="signup hol">${esc(holidayOn(e.start))}: may be closed, check first</span>`:""}` : e.time ? `<span>${esc(e.time)}</span>` : '<span class="na">Time TBA</span>';
    const tix=tixUrl(e);   // hide over guess: no confirmed page for this show, no button
    const tixLabel = tix ? tixWord(e,pi,tix) : "";
    const dest = encodeURIComponent((e.venue||"")+", "+(e.city||""));
    const maps=`https://www.google.com/maps/dir/?api=1${origin&&origin.address?"&origin="+encodeURIComponent(origin.address):""}&destination=${dest}&travelmode=driving`;
    const tags=(e.genres||[]).map(g=>`<span class="tag">${esc((GENRES.find(x=>x[0]===g)||[g,g])[1])}</span>`).join("");
    const listenQ = (e.kind!=="openmic"&&e.kind!=="contact") ? String(e.title||"").replace(/\s*\(.*?\)\s*/g," ").split(/:| & Friends/)[0].trim() : "";
    const lq = encodeURIComponent(listenQ);
    const listen = listenQ ? `<button type="button" class="listenbtn" data-listen="1" aria-expanded="false"><span class="lt">▶&#xFE0E; Listen</span></button>` : "";
    const listenMenu = listenQ ? `<div class="lm listenmenu" hidden>`+
      `<a href="https://music.youtube.com/search?q=${lq}" target="_blank" rel="noopener">YouTube Music</a>`+
      `<a href="https://open.spotify.com/search/${lq}" target="_blank" rel="noopener">Spotify</a>`+
      `<a href="https://music.apple.com/us/search?term=${lq}" target="_blank" rel="noopener">Apple Music</a>`+
      `<a href="https://soundcloud.com/search/people?q=${lq}" target="_blank" rel="noopener">SoundCloud</a>`+
      `</div>` : "";

    const pv=pMid(pi);
    const lc=(pv!=null&&!pi.sold)?band(pv,P_STEPS):"transparent";
    const rc=e._drive?band(e._drive.mins,D_STEPS):"transparent";
    const canRm = isPin && (amOwner || (myUid && e.createdBy===myUid));
    const fl=state.flipped.has(hid(e));
    return `<article id="${hid(e)}" class="card${fl?" flipped":""}"><div class="flip"><div class="ev face front${isPin?" pick":lc===rc&&lc==="transparent"?" plain":""}" style="--lc:${lc};--rc:${rc}"${fl?' aria-hidden="true"':""}>
      <div class="stub"><span class="dow">${dow}</span><span class="day">${d.getDate()}</span><span class="mon">${mon}</span>${thru}${tix?`<a class="tix stubtix" href="${esc(tix)}" target="_blank" rel="noopener">${tixLabel}</a>`:""}</div>
      <div class="body">${logoOf(e)?`<img class="sticker" src="${esc(logoOf(e))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`:""}
        ${isPin?`<span class="who">＋ Luke's pick</span>`:""}
        <div class="top"><h3>${esc(e.title)}</h3><div class="tr"><div class="trr"><span class="kind ${e.kind==="social"?"social":e.kind==="art"||e.kind==="market"?"art":e.kind==="volunteer"?"vol":CONS.has(e.kind)?"dance":e.kind==="festival"?"fest":mic?"mic":e.kind==="club"?"club":e.kind==="comedy"?"comedy":e.kind==="theater"?"theater":""}">${COMM.has(e.kind)?({social:"Dance social",art:"Art walk",market:"Market",volunteer:"Volunteer"})[e.kind]:CONS.has(e.kind)?({dance:"Dance",contact:"Contact",sound:"Sound",drum:"Drums"})[e.kind]:e.kind==="festival"?"Fest":mic?"Open mic":e.kind==="club"?"Club":e.kind==="comedy"?"Comedy":e.kind==="theater"?"Theater":"Show"}</span><button type="button" class="starbtn" data-star="${esc(skey(e))}" aria-pressed="${state.stars.has(skey(e))}" aria-label="Interested in ${esc(e.title)}">${state.stars.has(skey(e))?"★":"☆"}</button></div>${e.start?`<button type="button" class="addcal" data-ncal="${esc(hid(e))}" data-nd="${esc(e.start)}">＋ Add to calendar</button>`:""}</div></div>
        ${e.artists?`<div class="where">${esc(e.artists)}</div>`:""}
        <div class="where"><button type="button" class="vlink" data-venue="${esc(venueKey(e))}">${esc(e.venue)}</button> · ${esc(e.city)}</div>
        ${al?`<div class="row">${al}</div>`:""}
        <div class="facts">${time}${leaveHtml}${wxSpan(e)}</div>
        ${e.priceNote&&!(pi.none&&!pi.donation)?`<div class="note">${esc(e.priceNote)}</div>`:""}
        ${cardNote(e)?`<div class="note">${esc(cardNote(e))}</div>`:""}
        ${trustLine(e,chk,stl,tix)}
        ${(tags||extraTags)?`<div class="tags">${extraTags}${tags}</div>`:""}
        ${volHtml(e)}
        <button type="button" class="bmore" data-bmore="1" aria-expanded="false">Details</button>
      </div>
      <div class="links wide"><a href="${maps}" target="_blank" rel="noopener">Directions</a><a href="${maps.replace("travelmode=driving","travelmode=transit")}" target="_blank" rel="noopener">${ni("train")} Transit</a><a href="${esc(eatLink(e))}" target="_blank" rel="noopener">Eat nearby</a><button type="button" class="share" data-share="${esc(skey(e))}">Share</button>${listen}${canRm?`<button type="button" class="rm" data-rm="${esc(e.id)}">Remove</button>`:""}</div>${listenMenu}${e.community?"":`<button type="button" class="wrongbtn" data-wrong="${esc(hid(e))}" data-nd="${esc(e.start||"")}">Something wrong with this listing?</button>`}
      <div class="sides"><div class="side l"><span class="sl">Price</span>${priceHtml}</div>${drv?`<div class="side r"><span class="sl">Drive</span>${drv}</div>`:""}</div>${nightHtml}</div>
      ${backHtml(e,nc,fl)}</div></article>`;}
function backHtml(e,nc,fl){
  const $=v=>"$"+Math.round(v), who=nc.n>1?`${nc.n} people`:"just you";
  const line=(ic,k,how,v)=>`<div class="nl"><span class="nk">${ic} ${k}</span><span class="nh">${how}</span><span class="nv">${v}</span></div>`;
  const tix = nc.tixEach==null ? line(ni("ticket"),"Tickets","price not listed yet","?")
    : line(ni("ticket"),"Tickets",`${nc.tixEach===0?"free":(nc.tixEst?"≈":"")+$(nc.tixEach)}${nc.n>1?" × "+nc.n:""}${nc.tixEst?" · typical, not listed":nc.feeEst?" · incl. ~30% fees":""}`,$(nc.tixEach*nc.n));
  let gas="", park="";
  if(nc.home==="drive"){
    gas = nc.gas==null ? line(ni("fuel"),"Gas","set a start point","?")
      : line(ni("fuel"),"Gas",`${nc.miles} mi round trip ÷ ${nc.mpg} mpg × $${nc.gal.toFixed(2)} · sober driver`,$(nc.gas));
    park = nc.park==null ? line(ni("parking"),"Parking","set a start point","?")
      : line(ni("parking"),"Parking",nc.park===0?"usually free":`typical for ${tier(e).toLowerCase()}`,$(nc.park));
  }else if(nc.home==="ride"){
    gas = nc.ride==null ? line(ni("taxi"),"Rideshare","set a start point","?")
      : line(ni("taxi"),"Rideshare",`round trip${nc.cars>1?` · ${nc.cars} cars`:""} · before surge & tip${nc.fell?" · no easy transit here":""}`,$(nc.ride));
  }else{
    gas = line(ni("train"),"Transit",`${esc(nc.tr)} round trip${nc.n>1?" × "+nc.n:""} · see last ride below`,$(nc.transit));
  }
  const food = line(ni("food"),"Food",nc.food?`${$(nc.food)} × ${nc.n} · typical SoCal spend`:"skipped",$(nc.eat));
  const drk = nc.sober ? line(ni("drink"),"Drinks","usually a sober space","$0")
    : line(ni("drink"),"Drinks",nc.dCount?`${nc.dCount} × ~${$(nc.dPrice)}${nc.n>1?" × "+nc.n:""}${nc.minTwo&&(state.drinks??0)<2?" · 2-item minimum":""}`:"none",$(nc.drinks));
  return `<div class="ev face back"${fl?"":' aria-hidden="true"'}>
    <div class="bh"><span class="sl">${ni("moon")} Night cost · ${who}</span></div>
    <div class="nlist">${tix}${gas}${park}${food}${drk}</div>
    <div class="ntot"><span>Total${nc.partial?" so far":""}</span><b>${$(nc.total)}${nc.partial?"+":""}</b>${nc.n>1?`<span class="each">${$(nc.each)}${nc.partial?"+":""} each</span>`:""}</div>
    ${lastRideHtml(e,nc)}${co2Line(e,nc)}
    <p class="nfoot">Estimates · ${nc.home==="drive"?"gas & parking split across the car":nc.home==="ride"?"rides split across the group":"fares are per person"} · <a href="${esc(eatLink(e))}" target="_blank" rel="noopener">food near the venue ↗</a></p>
    <div class="flipbar"><button type="button" class="splitbtn" data-night="${esc(nightText(e,nc))}">${ni("share")} Share this night</button><button type="button" class="daybtn" data-flip="1">${ni("sun")} Back to day</button></div>
  </div>`;
}
function nightLink(e,nc){return APP_URL+"?n="+nc.n+"&night=1#"+hid(e);}
function nightText(e,nc){return "Who's in? "+splitText(e,nc)+"\n🛖 Open it in The Show Shack: "+nightLink(e,nc);}
const CO2_KG_GAL=8.887; // EPA: kg CO2 per gallon of gasoline
function co2Line(e,nc){
  if(!e._drive||!transitOf(e))return "";
  const lb=Math.round(e._drive.miles*2/nc.mpg*CO2_KG_GAL*2.2046);
  return `<p class="nlast">${ni("sprout")} <b>Eco route:</b> driving here and back burns about ${lb} lb of CO₂ per car (${nc.mpg} mpg).${nc.home==="transit"?" You're skipping that. 🌱":" "+esc(transitOf(e))+" nearby is the lower-carbon way in."}</p>`;
}
function splitText(e,nc){
  const $=v=>"$"+Math.round(v), lb=leaveBy(e), d=parseDay(String(e.start).slice(0,10));
  const day=d?d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}):"";
  const parts=[];
  if(nc.tixEach!=null&&nc.tixEach>0)parts.push("tickets "+$(nc.tixEach));
  const mv=nc.home==="drive"?(nc.gas??0)+(nc.park??0):nc.home==="ride"?(nc.ride??0):(nc.transit??0);
  if(mv)parts.push((nc.home==="drive"?"gas & parking ":nc.home==="ride"?"rides ":"transit ")+$(mv/nc.n));
  return [`${e.title} @ ${e.venue||""}${e.city?", "+e.city:""}`,[day,e.time].filter(Boolean).join(" · "),
    lb?`Leaving by ${lb} (no-traffic estimate)`:"",
    `${nc.n>1?"Split for "+nc.n+": about":"Night cost: about"} ${$(nc.each)}${nc.n>1?" each":""}${parts.length?" ("+parts.join(" + ")+" — food & drinks extra)":""}`,
    tixUrl(e)||""].filter(Boolean).join("\n");
}
function surpriseMe(){
  state.surprise=null; state.venue="all"; state.view="list"; [vL,vM,vI,vV].forEach(b=>b.setAttribute("aria-pressed",String(b===vL)));
  render(); // refreshes state._up
  const pool=(state._up||[]).filter(e=>!priceInfo(e).sold);
  if(!pool.length)return;
  const prev=state._lastSurprise;let pick=pool[Math.floor(Math.random()*pool.length)];
  if(pool.length>1&&pick&&skey(pick)===prev)pick=pool.find(e=>skey(e)!==prev);
  state._lastSurprise=skey(pick);state.surprise=skey(pick);
  state.surpriseWhy=`Random pick from all ${pool.length} upcoming shows, filters ignored.`;
  render();
  const c=document.getElementById(hid(pick))||document.querySelector("#list .card");
  if(c){c.classList.add("emerge");c.scrollIntoView({block:"center",behavior:"smooth"});}
}

/* ---- flip a card to its night-cost back: double-tap (or tap the 🌙 pill / ↩︎) ---- */
function flipCard(card){if(!card)return;const on=!card.classList.contains("flipped");
  card.classList.toggle("flipped",on);on?state.flipped.add(card.id):state.flipped.delete(card.id);
  const f=card.querySelector(".front"),b=card.querySelector(".back");
  if(f)f.setAttribute("aria-hidden",String(on)); if(b)b.setAttribute("aria-hidden",String(!on));
  try{window.getSelection().removeAllRanges();}catch(e){}}
const listEl=document.getElementById("list");
listEl.addEventListener("click",ev=>{const b=ev.target.closest("[data-listen]");if(!b)return;
  const m=b.closest(".face").querySelector(".listenmenu");if(!m)return;m.hidden=!m.hidden;b.setAttribute("aria-expanded",String(!m.hidden));b.classList.toggle("on",!m.hidden);});
listEl.addEventListener("click",ev=>{const sp=ev.target.closest("[data-split],[data-night]");if(sp){const t=sp.dataset.split||sp.dataset.night;
  if(navigator.share){navigator.share({text:t}).catch(()=>{});}
  else if(navigator.clipboard){navigator.clipboard.writeText(t).then(()=>{const o=sp.innerHTML;sp.textContent="Copied ✓";setTimeout(()=>sp.innerHTML=o,1500);});}
  return;}
  const b=ev.target.closest("[data-flip]");if(!b)return;flipCard(b.closest(".card"));});

/* ---- views: list / map / insights ---- */
function setView(v){state.view=v;render();}
const carSel=document.getElementById("carSel");carSel.value=String(state.car||1);carSel.onchange=()=>{state.carLink=null;state.car=+carSel.value;savePrefs();render();};
const mpgIn=document.getElementById("mpgIn"),gasIn=document.getElementById("gasIn"),foodSel=document.getElementById("foodSel");
mpgIn.value=state.mpg||25;gasIn.value=(state.gas||5.85).toFixed(2);foodSel.value=String(state.food??0);
function costCommit(){const m=+mpgIn.value,g=+gasIn.value;
  if(m>=5&&m<=150)state.mpg=m; if(g>=1&&g<=15)state.gas=g; state.food=+foodSel.value; savePrefs();}
let costT;function costChange(){costCommit();clearTimeout(costT);costT=setTimeout(render,150);}
// Typing stays instant: the 900+ cards only recalc when you finish (tap Done / leave the box / pause typing).
let costTyping;[mpgIn,gasIn].forEach(i=>{
  i.addEventListener("input",()=>{costCommit();clearTimeout(costTyping);costTyping=setTimeout(costChange,1200);});
  i.addEventListener("change",()=>{clearTimeout(costTyping);costChange();});
  i.addEventListener("keydown",e=>{if(e.key==="Enter")i.blur();});});
foodSel.onchange=costChange;
const homeSel=document.getElementById("homeSel"),budgetIn=document.getElementById("budgetIn");
homeSel.value=state.home||"drive";homeSel.onchange=()=>{state.home=homeSel.value;savePrefs();render();};
budgetIn.value=state.budget||"";
budgetIn.addEventListener("change",()=>{state.budget=Math.max(0,Math.round(+budgetIn.value||0));budgetIn.value=state.budget||"";savePrefs();updateBudget();});
budgetIn.addEventListener("keydown",e=>{if(e.key==="Enter")budgetIn.blur();});
document.getElementById("budgetBar").onclick=()=>{state.kind="starred";state.when="any";document.querySelectorAll("#kindRow .chip").forEach(c=>c.setAttribute("aria-pressed",String(c.id==="kindRow-starred")));document.querySelectorAll("#whenRow .chip").forEach(c=>c.setAttribute("aria-pressed",String(c.id==="whenRow-any")));savePrefs();setView("list");window.scrollTo({top:0,behavior:"smooth"});};
const drinkSel=document.getElementById("drinkSel");drinkSel.value=String(state.drinks??0);drinkSel.onchange=()=>{state.drinks=+drinkSel.value;savePrefs();render();};
[mpgIn,gasIn].forEach(i=>i.addEventListener("blur",()=>{costCommit();mpgIn.value=state.mpg;gasIn.value=state.gas.toFixed(2);}));
/* alerts on starred shows: just went on sale. They live on the You tab's bulletin board (you.js), not as a bar
   on Saved, so each one can be read and dismissed. This only works out the list and tells You it changed. */
function updateAlertBar(){
  const hits=[...state.events,...state.picks.map(p=>({...p,added:true}))].filter(e=>state.stars.has(skey(e))&&alertOf(e).length&&(e.end||e.start)>=todayStr());
  const say=(e,a)=>a.t;
  window.SHACK_BULLETIN=hits.flatMap(e=>alertOf(e).map(a=>({id:skey(e)+"|"+a.t,hid:hid(e),title:e.title,t:say(e,a),c:a.c,start:e.start})));
  document.dispatchEvent(new Event("shack-bulletin"));}
/* the map lives in b.js (Leaflet); the old SVG map that used to render here is gone */
/* Hivemind808 insights (owner only) */
function median(a){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;}
function bars(rows,fmt){const mx=Math.max(...rows.map(r=>r.v||0),1);return rows.map(r=>`<div class="bar"><span class="k">${esc(r.k)}</span><span class="t"><i style="width:${Math.round((r.v||0)/mx*100)}%"></i></span><span class="v">${fmt(r)}</span></div>`).join("");}
// Venue scouting data. src: "listed" = price published on a booking platform; "est" = my estimate by room size.
// contact.v = true when the contact came from the venue's own site or a tourism-board listing (checked Oct 30, 2026).
const SCOUT={
"Soda Bar":{cap:150,cost:"$1k–$3k",src:"est"},
"The Casbah":{cap:200,cost:"$1.2k–$2.5k/day",src:"listed",c:{t:"Hire Space listing",u:"https://hirespace.com/Spaces/San-Diego/207603/Casbah/Enclosed-Smoking-Patio/Events",v:true}},
"Alex's Bar":{cap:250,cost:"$1k–$3k",src:"est"},
"The Viper Room":{cap:250,cost:"$2k–$5k",src:"est",c:{t:"Request pricing (The Vendry)",u:"https://thevendry.com/venue/162700/the-viper-room-west-hollywood-ca",v:true}},
"Moroccan Lounge":{cap:250,cost:"$2k–$5k",src:"est",c:{t:"Private-event form",u:"https://themoroccan.com/private-events/",v:true}},
"Constellation Room, The Observatory":{cap:200,cost:"$2k–$5k",src:"est",c:{t:"Request pricing (The Vendry)",u:"https://thevendry.com/venue/224106/the-observatory-orange-county-santa-ana-ca",v:true}},
"The Wayfarer":{cap:250,cost:"$1k–$3k",src:"est"},
"Zebulon":{cap:300,cost:"$1.5k–$4k",src:"est"},
"Largo at the Coronet":{cap:280,cost:"$2k–$5k",src:"est"},
"Pappy & Harriet's":{cap:350,cost:"$3k–$8k",src:"est",c:{t:"(760) 228-2222",v:true}},
"SOMA":{cap:300,cost:"$2k–$5k",src:"est"},
"Lodge Room":{cap:450,cost:"$3k–$8k",src:"est",c:{t:"info@lodgeroomhlp.com",u:"mailto:info@lodgeroomhlp.com",v:true}},
"Troubadour":{cap:500,cost:"$4k–$10k",src:"est"},
"The Roxy Theatre":{cap:500,cost:"$4k–$10k",src:"est"},
"Whisky a Go Go":{cap:500,cost:"$3k–$8k",src:"est"},
"Sound Nightclub":{cap:500,cost:"$5k–$12k",src:"est"},
"The Coach House":{cap:660,cost:"$4k–$10k",src:"est",c:{t:"Contact page · 949-496-8930",u:"https://thecoachhouse.com/contact/",v:true}},
"Belly Up Tavern":{cap:600,cost:"$4k–$10k",src:"est",c:{t:"(858) 481-8140 · bellyup.com",u:"http://www.bellyup.com",v:true}},
"Teragram Ballroom":{cap:625,cost:"$4k–$10k",src:"est"},
"Echoplex":{cap:700,cost:"$4k–$10k",src:"est"},
"Music Box":{cap:705,cost:"$5k–$12k",src:"est",c:{t:"events@musicboxsd.com · 619-738-0736",u:"mailto:events@musicboxsd.com",v:true}},
"TIME Nightclub":{cap:700,cost:"$5k–$12k",src:"est"},
"Irvine Barclay Theatre":{cap:750,cost:"$3k–$10k + labor",src:"est",c:{t:"Rental inquiry form",u:"https://www.thebarclay.org/Online/article/rentalinquiry_new",v:true}},
"El Rey Theatre":{cap:770,cost:"$6k–$15k",src:"est"},
"The Glass House":{cap:800,cost:"$5k–$12k",src:"est"},
"Spin Nightclub":{cap:800,cost:"$5k–$12k",src:"est"},
"Yost Theater":{cap:1000,cost:"$5k min spend",src:"listed",c:{t:"Tagvenue listing",u:"https://tagvenue.com/us/rooms/los-angeles/65006/the-yost-theater/entire-venue",v:true}},
"Academy LA":{cap:1000,cost:"$15k min (patio/VIP)",src:"listed",c:{t:"Tagvenue listing",u:"https://www.tagvenue.com/us/venues/los-angeles/13903/academy-la",v:true}},
"Musco Center for the Arts":{cap:1044,cost:"$5k–$15k + labor",src:"est",c:{t:"Chapman external events",u:"https://www.chapman.edu/campus-services/event-operations/external-events/performance-venues.aspx",v:true}},
"The Observatory":{cap:1200,cost:"$8k–$20k",src:"est",c:{t:"Request pricing (The Vendry)",u:"https://thevendry.com/venue/224106/the-observatory-orange-county-santa-ana-ca",v:true}},
"Observatory North Park":{cap:1200,cost:"$8k–$20k",src:"est",c:{t:"646-242-8773 · observatorysd.com",u:"https://www.observatorysd.com/",v:true}},
"Regent Theater":{cap:1100,cost:"$8k–$20k",src:"est"},
"The Fonda Theatre":{cap:1200,cost:"$10k–$25k",src:"est"},
"Exchange LA":{cap:1050,cost:"$10k min spend",src:"listed",c:{t:"Tagvenue listing",u:"https://tagvenue.com/us/rooms/los-angeles/30202/exchange-la/whole-venue",v:true}}
};
function scoutTable(all){const g={};all.forEach(e=>{if(!SCOUT[e.venue])return;(g[e.venue]=g[e.venue]||[]).push(e);});
  Object.keys(SCOUT).forEach(v=>{if(!g[v])g[v]=[];});
  const rows=Object.entries(g).map(([v,a])=>{const info=SCOUT[v];const r=a.filter(e=>e.priceFrom>0&&!e.priceEst).map(e=>e.priceFrom);const gc={};a.forEach(e=>(e.genres||[]).forEach(x=>gc[x]=(gc[x]||0)+1));if(a.length&&a.every(e=>e.kind==="comedy"))gc.comedy=a.length;
    const top=Object.entries(gc).sort((x,y)=>y[1]-x[1]).slice(0,2).map(x=>(GENRES.find(q=>q[0]===x[0])||[0,x[0]])[1].split(" / ")[0]).join(", ");
    const dn={};a.forEach(e=>{const d=parseDay(e.start).toLocaleDateString("en-US",{weekday:"short"});dn[d]=(dn[d]||0)+1;});const bz=Object.entries(dn).sort((x,y)=>y[1]-x[1])[0];
    return {v,city:a[0]?.city||"",info,n:a.length,med:median(r),top,busy:bz?bz[0]:null};}).sort((x,y)=>x.info.cap-y.info.cap);
  const contact=(r)=>{const c=r.info.c;const q=`<a href="https://www.google.com/search?q=${encodeURIComponent(r.v+" "+r.city+" private events booking contact")}" target="_blank" rel="noopener">Search ↗</a>`;
    if(!c)return `<span class="sm">Not verified</span><br>${q}`;
    const link=c.u?(c.u.startsWith("mailto:")?`<a href="${esc(c.u)}">${esc(c.t)}</a>`:`<a href="${esc(c.u)}" target="_blank" rel="noopener">${esc(c.t)} ↗</a>`):esc(c.t);
    return `✓ ${link}`;};
  return `<div class="scl">${rows.map(r=>`<div class="sc"><div class="sch"><b>${esc(r.v.replace(", The Observatory",""))}</b><span class="n">~${r.info.cap} cap</span></div>
   <div class="sm">${esc([r.city,r.n?r.n+" upcoming show"+(r.n>1?"s":""):"no shows in the app right now",r.busy?"busiest "+r.busy:"",r.top,r.med!=null?"typical ticket $"+Math.round(r.med):""].filter(Boolean).join(" · "))}</div>
   <div class="scr"><span class="k">Est. to book</span><span><b>${esc(r.info.cost)}</b> <span class="sm">${r.info.src==="listed"?"(listed price)":"(estimate)"}</span></span></div>
   <div class="scr"><span class="k">Contact</span><span>${contact(r)}</span></div></div>`).join("")}</div>`;}
function clashRun(){const out=document.getElementById("clOut");if(!out)return;
  const c=state.clash={date:document.getElementById("clDate").value,area:document.getElementById("clArea").value,genre:document.getElementById("clGenre").value,tier:document.getElementById("clTier").value};
  if(!c.date){out.innerHTML="";return;}
  const today=todayStr();
  const pool=state.events.filter(e=>e.kind!=="openmic"&&e.start&&(e.end||e.start)>=today&&region(e)===c.area);
  const on=(e,d)=>e.start<=d&&(e.end||e.start)>=d;
  const score=e=>(c.genre==="all"||(e.genres||[]).includes(c.genre)?1:0)+(c.tier==="all"||tier(e)===c.tier?1:0);
  const base=parseDay(c.date);const days=[-3,-2,-1,0,1,2,3].map(o=>{const d=new Date(base);d.setDate(d.getDate()+o);const k=ymd(d);const m=pool.filter(e=>on(e,k));return {k,d,all:m.length,close:m.filter(e=>score(e)===2).length};});
  const sel=days[3];const list=pool.filter(e=>on(e,c.date)).sort((a,b)=>score(b)-score(a));
  const best=([...days].filter(x=>x.k>=today).sort((a,b)=>a.close-b.close||a.all-b.all)[0])||sel;
  out.innerHTML=`<div class="strip">${days.map(x=>`<button type="button" data-cd="${x.k}" aria-pressed="${x.k===c.date}"><span>${x.d.toLocaleDateString("en-US",{weekday:"short"})} ${x.d.getDate()}</span><span class="c">${x.close}</span><span class="sm">/${x.all}</span></button>`).join("")}</div>
   <p class="sm">Big number = shows matching your genre <i>and</i> size in ${esc(c.area)}; /small = all shows in the area that day. Quietest nearby night: <b>${best.d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</b> (${best.close} direct, ${best.all} total).</p>
   ${list.length?list.slice(0,12).map(e=>`<div class="cl-item"><i class="cdot ${score(e)===2?"r":score(e)===1?"o":"w"}"></i> <b>${esc(e.title)}</b> · ${esc(e.venue)}, ${esc(e.city)} · ${esc(tier(e))}${(e.genres||[]).length?" · "+esc((e.genres||[]).map(g=>(GENRES.find(q=>q[0]===g)||[0,g])[1].split(" / ")[0]).join(", ")):""}</div>`).join("")+(list.length>12?`<p class="sm">+${list.length-12} more</p>`:""):`<p class="sm">Nothing listed in ${esc(c.area)} that night yet — but far-out dates fill in as shows get announced, so recheck closer to the date.</p>`}
   <p class="sm"><i class="cdot r"></i> same genre & size · <i class="cdot o"></i> one match · <i class="cdot w"></i> other. Based only on shows in the app.</p>`;
  out.querySelectorAll("[data-cd]").forEach(b=>b.onclick=()=>{document.getElementById("clDate").value=b.dataset.cd;clashRun();});}
function renderInsights(){const list=document.getElementById("list");const today=todayStr();
  const all=state.events.filter(e=>e.kind!=="openmic"&&e.start&&(e.end||e.start)>=today);
  const real=all.filter(e=>e.priceFrom!=null&&e.priceFrom>0&&!e.priceEst);
  const group=(arr,fn)=>{const g={};arr.forEach(e=>{const k=fn(e);(g[k]=g[k]||[]).push(e);});return g;};
  const medRows=(g,min=1)=>Object.entries(g).filter(([,a])=>a.length>=min).map(([k,a])=>({k,v:median(a.map(e=>e.priceFrom)),n:a.length})).sort((a,b)=>b.v-a.v);
  const KN={festival:"Festivals",club:"Club / DJ nights",concert:"Concerts",comedy:"Comedy",theater:"Theater & arts"};
  const byKind=medRows(group(real,e=>KN[e.kind]||e.kind));
  const byTier=medRows(group(real,tier));
  const wk=group(real,e=>{const d=parseDay(e.start).getDay();return d===5||d===6?"Fri / Sat":d===0?"Sunday":"Mon–Thu";});
  const byDay=["Mon–Thu","Fri / Sat","Sunday"].filter(k=>wk[k]).map(k=>({k,v:median(wk[k].map(e=>e.priceFrom)),n:wk[k].length}));
  const cntDay={};all.forEach(e=>{const d=parseDay(e.start).toLocaleDateString("en-US",{weekday:"short"});cntDay[d]=(cntDay[d]||0)+1;});
  const days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(k=>({k,v:cntDay[k]||0}));
  const sold=all.filter(e=>e.status==="sold out");
  const vg=group(all,venueKey);const topV=Object.entries(vg).sort((a,b)=>b[1].length-a[1].length).slice(0,10).map(([k,a])=>{const r=a.filter(e=>e.priceFrom>0&&!e.priceEst);return {k:k.split(" · ")[0],v:a.length,m:median(r.map(e=>e.priceFrom))};});
  const usd=r=>"$"+Math.round(r.v)+" · n="+r.n;
  list.innerHTML=`<div class="ins">
   <section><h2>${ni("chart")} Hivemind808 insights</h2><p class="sm">Only you see this. Built from the ${all.length} upcoming shows in the app; prices use the ${real.length} shows with a real listed price (cheapest resale seat, so treat them as "what the market will bear," not face value).</p></section>
   <section class="clash"><h3>${ni("cal")} Date clash checker</h3><p class="sm">Planning a night? See what's competing for the same crowd. Tap a day in the strip to compare nearby nights.</p>
     <div class="row"><input type="date" id="clDate" value="${state.clash?.date||ymd(new Date(Date.now()+30*86400000))}">
       <select id="clArea">${["Orange County","Los Angeles","Inland Empire","San Diego","Desert"].map(r=>`<option${(state.clash?.area||"Orange County")===r?" selected":""}>${r}</option>`).join("")}</select>
       <select id="clGenre"><option value="all">Any genre</option>${GENRES.slice(1).map(g=>`<option value="${g[0]}"${state.clash?.genre===g[0]?" selected":""}>${g[1]}</option>`).join("")}</select>
       <select id="clTier"><option value="all">Any size</option>${["Small / DIY","Mid-size (1–3k)","Comedy club","Theater / arts hall","Amphitheater","Arena / stadium","Festival"].map(t=>`<option${state.clash?.tier===t?" selected":""}>${t}</option>`).join("")}</select></div>
     <div id="clOut"></div></section>
   <section><h3>Typical cheapest ticket by event type</h3>${bars(byKind,usd)}</section>
   <section><h3>…by venue size</h3><p class="sm">Useful for pricing a Hivemind808 night against similar-size rooms.</p>${bars(byTier,usd)}</section>
   <section><h3>Weekend premium</h3>${bars(byDay,usd)}</section>
   <section><h3>Which nights have the most shows</h3><p class="sm">More shows = more competition for the same crowd.</p>${bars(days,r=>r.v+" shows")}</section>
   <section><h3>Busiest venues</h3>${bars(topV,r=>r.v+" shows"+(r.m!=null?" · ~$"+Math.round(r.m):""))}</section>
   <section><h3>${ni("search")} Venue scouting: small & mid rooms</h3><p class="sm">Rooms sized for a Hivemind808 night. <b>✓</b> = contact found on the venue's own site or a tourism/booking listing (checked Oct 30). "Est. to book" is a private buyout / minimum-spend ballpark: <b>listed price</b> came from a booking platform; <b>estimate</b> is my guess from room size. For a ticketed show most rooms prefer a door split (they keep the bar, you split tickets) over a flat rental, so ask about both.</p>${scoutTable(all)}</section>
   <section><h3>Sell-outs</h3><p class="sm">${sold.length?sold.length+" marked sold out: "+sold.slice(0,8).map(e=>esc(e.title)+" ("+esc(tier(e))+")").join(", ")+".":"None marked sold out right now."} Sell-out tracking is thin — the daily refresh only flags it when a ticket site says so.</p></section>
  </div>`;
  ["clDate","clArea","clGenre","clTier"].forEach(id=>{const el=document.getElementById(id);if(el)el.onchange=clashRun;});clashRun();}

/* ---- start point: per viewer ---- */
const sv=document.getElementById("startView"), sf=document.getElementById("startForm"), sa=document.getElementById("startAddr"),
      sl=document.getElementById("startLabel"), se=document.getElementById("startEdit"), ss=document.getElementById("startSave"),
      sc=document.getElementById("startCancel"), sm=document.getElementById("startMsg");
const HINT = sm.textContent;
let settingsRef=null, sampleFn=null;
function showStart(){
  sl.textContent = origin ? (origin.label||origin.address) + (origin.approx?" (approx.)":"") : "Not set";
  se.textContent = origin ? "Change" : "Set start point";
  md.closest("label").hidden = !origin;
}
function openForm(){sf.hidden=false;sv.hidden=true;sa.value=origin?.address||"";sm.textContent=HINT;sm.classList.remove("err");sa.focus();}
function closeForm(){sf.hidden=true;sv.hidden=false;}
se.onclick=openForm; sc.onclick=closeForm;
function applyOrigin(o){origin=o;showStart();render();}
try{const s=JSON.parse(SH.store.raw("radar-origin")||"null");if(s&&typeof s.lat==="number")origin=s;}catch(e){}
showStart();
let ZIPS=null;
async function zipPlace(text){const m=/^\s*(9\d{4})(-\d{4})?\s*$/.exec(String(text||""))||/\b(9[0-6]\d{3})\b/.exec(String(text||""));if(!m)return null;
  try{ZIPS=ZIPS||await fetch("zips.json?v=1").then(r=>r.ok?r.json():{});}catch(e){ZIPS=null;return null;}
  const z=ZIPS[m[1]];return z?{lat:z[0],lon:z[1],label:z[2]+" "+m[1],approx:true}:null;}
async function geocode(text){
  // a bare ZIP (92701) needs no lookup service: the ZIP's center point is close enough for drive times
  if(/^\s*9\d{4}(-\d{4})?\s*$/.test(String(text||""))){const z=await zipPlace(text);if(z)return z;}
  if(sampleFn){
    try{
      const r=await sampleFn.json('Geocode this address in Southern California. Reply with only JSON like {"lat":33.7455,"lon":-117.8677,"label":"Santa Ana"} where label is the neighborhood or city name (never the street address). If you cannot place it, reply {"lat":null,"lon":null,"label":null}.\n\nAddress: '+text,{modelTier:"quick"});
      if(r&&typeof r.lat==="number"&&typeof r.lon==="number"&&Math.abs(r.lat-34)<3&&Math.abs(r.lon+118)<3) return {lat:r.lat,lon:r.lon,label:String(r.label||"")};
    }catch(e){}
  }
  try{
    const r=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q="+encodeURIComponent(text));
    const j=await r.json();
    if(j&&j[0]){const la=+j[0].lat,lo=+j[0].lon;if(Math.abs(la-34)<3&&Math.abs(lo+118)<3){const nm=String(j[0].display_name||"").split(",");return {lat:la,lon:lo,label:(nm[2]||nm[1]||"").trim()};}}
  }catch(e){}
  const zp=await zipPlace(text);if(zp)return zp;   // "Main St 92701" when the lookup services can't be reached
  const g=cityGuess(text);
  if(g){const k=Object.keys(CITIES).find(k=>CITIES[k][0]===g.lat);return {...g,label:k.replace(/\b\w/g,c=>c.toUpperCase())};}
  return null;
}
sf.addEventListener("submit",async ev=>{
  ev.preventDefault();
  const text=sa.value.trim(); if(!text){sm.textContent="Type an address or a city name.";sm.classList.add("err");return;}
  ss.disabled=true; sm.classList.remove("err"); sm.textContent="Finding that location…";
  const g=await geocode(text);
  ss.disabled=false;
  if(!g){sm.textContent="Couldn't place that address. Try adding the city, like \"Main St, Costa Mesa\".";sm.classList.add("err");return;}
  const o={address:text,lat:g.lat,lon:g.lon,label:g.label||text,approx:!!g.approx};
  try{SH.store.put("radar-origin",JSON.stringify(o));}catch(e){}
  if(settingsRef){try{await settingsRef.set(o);}catch(e){}}
  applyOrigin(o); closeForm();
});

/* ---- add a pick ---- */
const ao=document.getElementById("addOpen"), af=document.getElementById("addForm"), am=document.getElementById("addMsg"), asv=document.getElementById("addSave");
const AHINT=am.textContent;
const $=id=>document.getElementById(id);
ao.onclick=()=>{af.hidden=false;ao.hidden=true;am.textContent=AHINT;am.classList.remove("err");$("addTitle").focus();};
$("addCancel").onclick=()=>{af.hidden=true;ao.hidden=false;};
function to12(t){if(!t)return null;const [h,m]=t.split(":").map(Number);return ((h%12)||12)+":"+String(m).padStart(2,"0")+(h<12?" AM":" PM");}
function addErr(msg){am.textContent=msg;am.classList.add("err");}
af.addEventListener("submit",async ev=>{
  ev.preventDefault();
  const title=$("addTitle").value.trim(), date=$("addDate").value, venue=$("addVenue").value.trim(), city=$("addCity").value.trim();
  if(!title||!date||!venue||!city){addErr("Fill in the artist, date, venue and city.");return;}
  if(date<todayStr()){addErr("That date has passed. Pick today or later.");return;}
  const priceRaw=$("addPrice").value.trim(), urlRaw=$("addUrl").value.trim();
  const url = urlRaw ? safeUrl(/^https?:\/\//i.test(urlRaw)?urlRaw:"https://"+urlRaw) : null;
  if(urlRaw && !url){addErr("That link doesn't look right. Paste the full web address.");return;}
  asv.disabled=true; am.classList.remove("err"); am.textContent="Saving…";
  const g = await geocode(venue+", "+city);
  const genre=$("addGenre").value;
  const doc={title,artists:null,kind:$("addKind").value,genres:genre?[genre]:[],venue,city,lat:g?g.lat:null,lon:g?g.lon:null,
    start:date,end:null,time:to12($("addTime").value),priceFrom:priceRaw===""?null:Math.max(0,Number(priceRaw)),priceAvg:null,priceNote:null,note:null,
    url,status:"on sale",createdBy:myUid,createdAt:new Date().toISOString()};
  try{
    const q=new URLSearchParams({template:"add-show.yml",title:"Add: "+title+" · "+date,labels:"add-show",
      show:title,date,time:doc.time||"",venue,city,kind:doc.kind,genre:genre||"",price:priceRaw,url:url||"",
      lat:doc.lat==null?"":String(doc.lat),lon:doc.lon==null?"":String(doc.lon)});
    const gh="https://github.com/lukegiannelli/showshack/issues/new?"+q.toString();
    am.innerHTML='Almost there — tap <b>Create</b> on the GitHub page that opens. It goes live in about a minute. <a href="'+gh+'" target="_blank" rel="noopener">Open it again</a>';
    const w=window.open(gh,"_blank"); if(!w) location.href=gh;
    af.reset();
  }catch(e){
    addErr("Couldn't open GitHub. Check your connection and try again.");
  }finally{asv.disabled=false;}
});
document.getElementById("list").addEventListener("click",ev=>{
  const b=ev.target.closest("button[data-star]"); if(b)starBtn(b);});
function starBtn(b){
  const k=b.dataset.star, on=!state.stars.has(k);
  if(on)state.stars.add(k); else state.stars.delete(k);
  b.setAttribute("aria-pressed",String(on)); b.textContent=on?"★":"☆";
  starCount+=on?1:-1; updateStarChip(); saveStars(); updateBudget();
  document.querySelectorAll(`button[data-star="${CSS.escape(k)}"]`).forEach(x=>{x.setAttribute("aria-pressed",String(on));x.textContent=on?"★":"☆";});
  if(state.kind==="starred")render();
}
document.getElementById("list").addEventListener("click",ev=>{
  const b=ev.target.closest("button[data-share]"); if(b)shareBtn(b);});
async function shareBtn(b){
  const all=[...state.events,...state.picks.map(p=>({...p,added:true}))].map(e=>isRec(e)?{...e,start:nextOccurrence(e.recurrence)}:e);
  const e=all.find(x=>skey(x)===b.dataset.share); if(!e)return;
  const t=shareText(e); let ok=false;
  try{await navigator.clipboard.writeText(t);ok=true;}catch(err){}
  const links=b.parentElement; let box=links.querySelector(".sharebox");
  if(ok){b.textContent="✓ Copied — paste in a text";setTimeout(()=>{if(b.isConnected)b.textContent="Share";},2500);if(box)box.remove();}
  else{if(!box){box=document.createElement("div");box.className="sharebox";links.appendChild(box);}box.textContent=t;b.textContent="Press & hold to copy ↓";}
}
document.getElementById("list").addEventListener("click",async ev=>{
  const b=ev.target.closest("button[data-rm]"); if(!b||!dbRef)return;
  if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent="Tap again to remove";setTimeout(()=>{if(b.isConnected){b.dataset.confirm="";b.textContent="Remove";}},4000);return;}
  b.disabled=true;
  try{await dbRef.doc("picks/"+b.dataset.rm).delete();}catch(e){b.disabled=false;b.textContent="Couldn't remove";}
});


const APP_URL="https://theshowshack.com/";
function hid(e){return (e.added?"p-":"e-")+String(e.id).toLowerCase().replace(/[^a-z0-9-]/g,"-").slice(0,80);}
let hashDone="";
try{history.scrollRestoration="manual";}catch(e){}
if(!location.hash)addEventListener("pageshow",ev=>{if(!ev.persisted)scrollTo(0,0);});
(function(){const q=new URLSearchParams(location.search),n=Math.round(+q.get("n"));
  if(n>=1&&n<=5)state.carLink=n;
  if(q.get("night")==="1"&&location.hash.length>1)state.flipped.add(location.hash.slice(1));})();
// Show links (#show-id) jump once. A link we've already jumped to, or a page reload / tab restore,
// never jumps again, so reopening the app always starts at the top.
const NAVT=(()=>{try{return performance.getEntriesByType("navigation")[0].type;}catch(e){return "navigate";}})();
function jumped(){try{return JSON.parse(SH.store.raw("radar-jumped")||"[]");}catch(e){return [];}}
function jumpToHash(id){const h=id||(location.hash||"").slice(1);if(!h||(!id&&h===hashDone))return;
  if(!id){const seen=jumped();
    if(location.hash||location.search)try{history.replaceState(null,"",location.pathname);}catch(e){}
    if(NAVT!=="navigate"||seen.includes(h)){hashDone=h;return;}
    try{SH.store.put("radar-jumped",JSON.stringify([h,...seen].slice(0,30)));}catch(e){}}
  let el=document.getElementById(h);while(!el&&state._more&&state._more())el=document.getElementById(h);if(!el)return;hashDone=h;el.scrollIntoView({behavior:"smooth",block:"center"});el.classList.add("hl");setTimeout(()=>el.classList.remove("hl"),4000);}
let shownDay=todayStr();
function dayCheck(){if(todayStr()!==shownDay){shownDay=todayStr();render();}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)dayCheck();});
setInterval(dayCheck,60000);
window.addEventListener("hashchange",()=>{hashDone="";jumpToHash();});
async function copyOut(text,btn){
  const old=btn.textContent;
  try{await navigator.clipboard.writeText(text);btn.textContent="Copied ✓";setTimeout(()=>btn.textContent=old,1800);return;}catch(err){}
  let box=document.getElementById("copybox");
  if(!box){box=document.createElement("div");box.id="copybox";box.className="copybox";box.innerHTML='<textarea readonly></textarea><button type="button" class="sharebtn">Done</button>';document.body.appendChild(box);box.querySelector("button").onclick=()=>box.remove();}
  const ta=box.querySelector("textarea");ta.value=text;ta.focus();ta.select();
}
/* Easter egg: tap the shack to play the Shack song; the hut spins like a record, locked to the beat. */
(function(){
  // To change the song: drop the file in, set its tempo (bpm) and where the first downbeat lands (offset, seconds).
  // gapless:true decodes the whole song for a seamless loop (keep that for short loops); long songs use a normal player.
  const SHACK={src:"brain-dance.mp3?v=1", bpm:123, offset:0.46, beatsPerTurn:4, gapless:false}; // "Brain Dance" by Kevin MacLeod, measured at 123 bpm
  let SONG=SHACK, mine=null;   // mine = {name,bpm,offset} when you've swapped in your own song (kept on this device only)
  const btn=document.getElementById("hutBtn"), img=btn.querySelector("img");
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ctx=null, buf=null, src=null, gain=null, el=null, playing=false, loading=false, t0=0;
  SH.audio.solo(); // iPhone: play even with the silent switch on
  async function start(){
    if(loading)return; loading=true;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!SONG.gapless||!AC)throw 0;
      if(!ctx){ctx=new AC();gain=ctx.createGain();gain.connect(ctx.destination);}
      await ctx.resume();
      if(!buf){const r=await fetch(SONG.src);buf=await ctx.decodeAudioData(await r.arrayBuffer());}
      src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.connect(gain);
      gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(1,ctx.currentTime+0.3);
      t0=ctx.currentTime+0.05; src.start(t0);
    }catch(e){
      src=null; if(!el){el=new Audio(SONG.src);el.loop=true;el.preload="auto";}
      try{el.currentTime=0;await el.play();}catch(_){loading=false;return;}
    }
    loading=false; set(true);
  }
  function stop(){
    if(src&&ctx){const s=src;gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setValueAtTime(gain.gain.value,ctx.currentTime);gain.gain.linearRampToValueAtTime(0,ctx.currentTime+0.4);setTimeout(()=>{try{s.stop();}catch(e){}},450);src=null;}
    if(el)el.pause();
    set(false);
  }
  function set(on){playing=on;document.getElementById("songCredit").hidden=!on;credit();btn.setAttribute("aria-pressed",String(on));btn.setAttribute("aria-label",on?"Stop the Shack song":"Play the Shack song");if(!still)kick();}
  btn.addEventListener("click",()=>{playing?stop():start();});
  // seconds until the song's next beat (div=1) or 16th note (div=4); null when the song isn't playing. The disco ball uses it to land its sounds on the beat.
  window.shackBeat=function(div){if(!playing)return null;let pos=null;if(src&&ctx)pos=ctx.currentTime-t0;else if(el&&!el.paused)pos=el.currentTime;if(pos==null||pos<0)return null;
    const g=60/SONG.bpm/(div||1),ph=(((pos-SONG.offset)%g)+g)%g;return ph<.02?0:g-ph;};

  // ---- Song swap: play your own song from your phone (stored on this device only, never uploaded) ----
  const cred=document.getElementById("songCredit"), shackCred=cred.innerHTML;
  const pick=document.createElement("input");pick.type="file";pick.accept="audio/*";pick.hidden=true;document.body.appendChild(pick);
  function credit(){
    cred.innerHTML=(mine?`♪ ${esc(mine.name)} · ~${Math.round(mine.bpm)} bpm`:shackCred)+
      ` · <button type="button" class="swapbtn" data-swap="pick">${mine?"Swap":"Swap song"}</button>`+(mine?` <button type="button" class="swapbtn" data-swap="reset">Shack song</button>`:"");}
  cred.addEventListener("click",ev=>{const b=ev.target.closest("[data-swap]");if(!b)return;
    if(b.dataset.swap==="pick")pick.click(); else useSong(null);});
  const db=()=>new Promise((ok,no)=>{const r=indexedDB.open("shack-song",1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
  async function store(v){try{const d=await db();await new Promise(ok=>{const t=d.transaction("s","readwrite");v?t.objectStore("s").put(v,"mine"):t.objectStore("s").delete("mine");t.oncomplete=ok;t.onerror=ok;});}catch(e){}}
  async function load(){try{const d=await db();return await new Promise(ok=>{const r=d.transaction("s").objectStore("s").get("mine");r.onsuccess=()=>ok(r.result||null);r.onerror=()=>ok(null);});}catch(e){return null;}}
  function useSong(rec){
    const was=playing; if(playing)stop();
    if(el){el.pause();el=null;} buf=null;
    if(SONG.src&&SONG.src.startsWith("blob:"))URL.revokeObjectURL(SONG.src);
    if(rec){mine={name:rec.name,bpm:rec.bpm,offset:rec.offset};SONG={src:URL.createObjectURL(rec.blob),bpm:rec.bpm,offset:rec.offset,beatsPerTurn:4,gapless:false};}
    else{mine=null;SONG=SHACK;store(null);}
    credit(); if(was)setTimeout(start,450);
  }
  // Tempo guess: energy onsets from the first ~40s, autocorrelated over 75–180 bpm; then the beat phase with the most onsets.
  async function tempo(ab){
    const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(!AC)return {bpm:120,offset:0};
    const tmp=new AC(1,44100,44100); const b=await tmp.decodeAudioData(ab);
    const sr=b.sampleRate, n=Math.min(b.length,sr*40), hop=Math.round(sr/100), ch=b.getChannelData(0);
    const env=[];for(let i=0;i+hop<=n;i+=hop){let e=0;for(let j=i;j<i+hop;j++)e+=ch[j]*ch[j];env.push(Math.sqrt(e/hop));}
    const on=env.map((v,i)=>i?Math.max(0,v-env[i-1]):0);
    let best=0,lag=50;for(let L=Math.round(6000/180);L<=Math.round(6000/75);L++){let c=0;for(let i=L;i<on.length;i++)c+=on[i]*on[i-L];c/=on.length-L;if(c>best){best=c;lag=L;}}
    let bpm=6000/lag; while(bpm<90)bpm*=2; while(bpm>180)bpm/=2;
    const per=6000/bpm;let bp=0,ph=0;for(let p=0;p<per;p++){let c=0;for(let t=p;t<on.length;t+=per)c+=on[Math.round(t)]||0;if(c>bp){bp=c;ph=p;}}
    return {bpm:Math.round(bpm*10)/10,offset:ph/100};
  }
  pick.addEventListener("change",async()=>{
    const f=pick.files&&pick.files[0]; pick.value=""; if(!f)return;
    if(f.size>40e6){alert("That file is over 40 MB — try a shorter song.");return;}
    cred.hidden=false; cred.textContent="♪ Finding the beat…";
    let t={bpm:120,offset:0}; try{t=await tempo(await f.arrayBuffer());}catch(e){}
    const rec={name:f.name.replace(/\.[^.]+$/,"").slice(0,40),blob:f,bpm:t.bpm,offset:t.offset};
    await store(rec); useSong(rec); if(!playing)start();
  });
  load().then(r=>{if(r&&r.blob)useSong(r);});

  // Spin runs as a compositor animation (Web Animations), so it stays buttery even while you scroll.
  // One full turn per bar of the song; started so the turn lines up with the first beat.
  const barMs=()=>SONG.beatsPerTurn*60000/SONG.bpm;
  let spin=null, brake=null;
  function curAngle(){
    if(spin&&spin.currentTime!=null){const t=spin.currentTime;return t<0?0:(t%barMs())/barMs()*360;}
    if(brake){const m=getComputedStyle(img).transform;if(m&&m!=="none"){const v=m.match(/matrix\(([^)]+)\)/);if(v){const p=v[1].split(",").map(Number);let d=Math.atan2(p[1],p[0])*180/Math.PI;return (d+360)%360;}}}
    return 0;}
  function kick(){
    if(playing){
      const from=curAngle(); if(brake){brake.cancel();brake=null;}
      spin=img.animate([{transform:"rotate(0deg)"},{transform:"rotate(360deg)"}],{duration:barMs(),iterations:Infinity,easing:"linear"});
      // line the turn up with the beat grid: start at the angle we're already at, offset by the song's first downbeat
      spin.currentTime=from/360*barMs() - (from?0:SONG.offset*1000);
    }else if(spin){
      const from=curAngle(); spin.cancel(); spin=null;
      let to=360; if(to-from<120)to+=360;                     // always coast a bit, like a turntable losing power
      const speed=360/barMs();                                 // deg per ms
      const dur=2*(to-from)/speed;                             // ease-out quad starts at full speed, ends at zero
      brake=img.animate([{transform:`rotate(${from}deg)`},{transform:`rotate(${to}deg)`}],{duration:dur,easing:"cubic-bezier(.33,.66,.66,1)",fill:"forwards"});
      brake.onfinish=()=>{if(brake){brake.cancel();brake=null;}};
    }}
})();
/* ---- Get the app: one-tap install on Android, a short guide on iPhone ---- */
(function(){
  const bar=document.getElementById("getApp"),bg=document.getElementById("sheetBg"),sh=document.getElementById("sheet"),body=document.getElementById("sheetBody");
  const ua=navigator.userAgent;
  const installed=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const iOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const inApp=/Instagram|FBAN|FBAV|FB_IAB|TikTok|Line\/|Snapchat|LinkedInApp|Twitter/i.test(ua);
  let deferred=null, pointer=null;
  if(installed)return;
  const snoozed=()=>{try{return +SH.store.raw("shack-getapp-x")>Date.now();}catch(e){return false;}};
  function showBar(){if(!snoozed())bar.hidden=false;}
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;showBar();});   // Android / desktop Chrome
  window.addEventListener("appinstalled",()=>{bar.hidden=true;close();});
  if(iOS)showBar();
  document.getElementById("getX").onclick=()=>{bar.hidden=true;try{SH.store.put("shack-getapp-x",String(Date.now()+14*864e5));}catch(e){}};
  function close(){sh.hidden=true;bg.hidden=true;if(pointer){pointer.remove();pointer=null;}}
  bg.onclick=close;document.getElementById("sheetDone").onclick=close;
  function open(){
    if(deferred){deferred.prompt();deferred.userChoice.finally(()=>{deferred=null;});return;}
    const step=(n,h)=>`<div class="step"><span class="n">${n}</span><span>${h}</span></div>`;
    if(inApp){
      body.innerHTML=step(1,"This app's built-in browser can't install it. Tap <kbd>⋯</kbd> or <kbd>Share</kbd> and choose <b>Open in Safari</b> (or your browser).")+
        step(2,"Then tap <b>Get</b> again from there.");
    }else if(iOS){
      body.innerHTML=step(1,"Tap <kbd>⋯</kbd> at the bottom right of Safari, then <kbd>Share&nbsp;⬆︎</kbd>. <span class='note'>(Older iPhones: the <kbd>⬆︎</kbd> button is right on the bottom bar.)</span>")+
        step(2,"Scroll down and tap <kbd>Add to Home Screen</kbd>.")+
        step(3,"Make sure <b>Open as Web App</b> is on, then tap <kbd>Add</kbd>. 🛖")+
        `<p class="note">The Shack lands on your home screen and opens full screen, like any app.</p>`;
      pointer=document.createElement("div");pointer.className="pointer";pointer.textContent="👇";document.body.appendChild(pointer);
    }else{
      body.innerHTML=step(1,"Open your browser menu <kbd>⋮</kbd>.")+step(2,"Tap <kbd>Install app</kbd> or <kbd>Add to Home screen</kbd>.");
    }
    sh.hidden=false;bg.hidden=false;
  }
  document.getElementById("getBtn").onclick=open;
  window.shackGetApp=open;
  // a friend's link (?get=1&by=Name): the sheet says who sent it and what the Shack does before the install steps
  const by=(/[?&]by=([^&#]+)/.exec(location.search)||[])[1];let byName="";try{byName=decodeURIComponent(by||"").replace(/[^\p{L}\p{N} .'-]/gu,"").trim().slice(0,20);}catch(e){}
  if(byName){const t=document.getElementById("sheetTitle");if(t)t.textContent=byName+" sent you The Show Shack";
    const o=open;open=function(){o();if(!sh.hidden&&!body.querySelector(".welcome"))body.insertAdjacentHTML("afterbegin",`<div class="welcome"><p><b>What it is:</b> every show, rave, comedy night and open mic around SoCal, with real prices and drive times.</p><p><b>Plan a night</b> (dinner, show, afters) and send it to the group as one link.</p></div><p class="note"><b>To keep it on your phone:</b></p>`);};window.shackGetApp=open;document.getElementById("getBtn").onclick=open;}
  if(/[?&]get=1/.test(location.search)){showBar();setTimeout(open,700);}   // links from "Share the Shack" / the QR code
})();
document.getElementById("shareApp").addEventListener("click",ev=>{
  // signed in: the link carries your first name (their welcome says who sent it)
  const me=window.SHACK_ME&&SHACK_ME();
  const url=APP_URL+"?get=1"+(me&&me.name?"&by="+encodeURIComponent(me.name):"");
  const text=me?"🛖 Come find shows with me on The Show Shack: SoCal shows, raves, comedy, open mics & more, with prices, drive times and what the night will cost. Free, no login. Tap to get it:"
    :"🛖 The Show Shack: SoCal shows, raves, comedy, open mics & more, with prices, drive times and what your night will cost. Free, no login. Tap to get it:";
  if(navigator.share){navigator.share({title:"The Show Shack",text,url}).catch(()=>{});return;}
  copyOut(text+"\n"+url,ev.currentTarget);
});
// Owner mode: open the site once with #owner to show the Add button on this device.
try{if(location.hash==="#owner"){SH.store.put("shack-owner","1");history.replaceState(null,"",location.pathname);}
  if(SH.store.raw("shack-owner")==="1")document.getElementById("addOpen").hidden=false;}catch(e){}
// the service worker pre-caches ~40 files for offline use: register it after the page (and the show list) has loaded,
// so a first visit spends its bandwidth on what's on, not on background copies
if("serviceWorker" in navigator&&location.protocol==="https:"){const reg=()=>setTimeout(()=>navigator.serviceWorker.register("sw.js").catch(()=>{}),1500);
  if(document.readyState==="complete")reg();else addEventListener("load",reg,{once:true});}
// Shows come from events.json (works for everyone, no login). The database is only a fallback.
const NEON8='<svg class="neon8" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" class="n8o"/><circle cx="12" cy="10.6" r="4.6" class="n8i"/><text x="12" y="13.4" text-anchor="middle" class="n8t">8</text></svg>';
let LOGOS={};fetch("logos.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).then(j=>{LOGOS=(j&&j.logos)||{};if(Object.keys(LOGOS).length)render();}).catch(()=>{});
function logoKey(t){t=String(t||"").replace(/\s*\(.*?\)\s*/g," ").split(/:| & Friends| - | – | — | w\/ | with | feat\.? | ft\.? | \/ |, | \+ | x /i)[0].trim().toLowerCase().replace(/&/g,"and").replace(/^the /,"");return t.replace(/[^a-z0-9]+/g,"");}
function logoOf(e){if(!["concert","festival","club"].includes(e.kind))return null;const u=LOGOS[logoKey(e.title)];return u&&/^https:\/\/[a-z0-9.-]*theaudiodb\.com\//.test(u)?u:null;}
let POOL=[];fetch("pool.json?v=3").then(r=>r.ok?r.json():{}).then(j=>{POOL=((j||{}).places||[]).filter(p=>typeof p.lat==="number"&&!p.gone);if(state.view==="map"&&state.poolOn)render();}).catch(()=>{});
let VOPEN={};fetch("venues.json").then(r=>r.ok?r.json():{}).then(j=>{VOPEN=j||{};if(state.view==="venues"||state.venue!=="all")render();}).catch(()=>{});
/* community.json: weekly farmers markets & street fairs (Chill & community), merged into the show list.
   Markets the daily refresh files under "art" (flea markets, Smorgasburg, the Mercato) are re-filed as "market" here. */
const MKT_RE=/farmers'? market|mercato|smorgasburg|flea market|trading post|antique market|night market/i;
let COMMX=[];
/* The same show listed twice under two venue names (beta test, Dec 2026): "The Parish, House of Blues" and "House of
   Blues Anaheim", or a Gametime venue-page copy next to the seller's own listing. Same title on the same day, where one
   copy has the show's own ticket link and the other only a venue page or a search, and the two are in the same building
   (under 400 m apart) or start at the same time. Keeps the copy with the show's own link (a star on the other copy moves
   to it). Two copies that both have their own links stay: those can be two real shows (two tours, two productions).
   Also: AXS links for another country (axs.com/nz/...) open the same event on the US site. */
function tidyShows(evs){const AXS=/^(https?:\/\/(www\.)?axs\.com)\/[a-z]{2}\/(events\/)/i;
  evs=evs.map(e=>e.url&&AXS.test(e.url)?{...e,url:e.url.replace(AXS,"$1/$3")}:e);
  // the refresh merges one show listed at two venues into one copy and keeps the other id in "aka": move its star over
  evs.forEach(e=>{if(Array.isArray(e.aka))e.aka.forEach(a=>{try{const k=(e.added?"p:":"e:")+a;if(state.stars.has(k)&&!state.stars.has(skey(e)))state.stars.add(skey(e));}catch(x){}});});
  const nt=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,""),t1=t=>(String(t||"").toUpperCase().replace(/\s+/g,"").match(/^\d{1,2}(:\d\d)?[AP]M/)||[""])[0];
  const near=(a,b)=>typeof a.lat==="number"&&typeof b.lat==="number"&&typeof a.lon==="number"&&typeof b.lon==="number"&&Math.hypot((a.lat-b.lat)*111,(a.lon-b.lon)*92)<0.4;
  const groups=new Map();evs.forEach(e=>{if(isRec(e)||!e.start||!e.title)return;const k=nt(e.title)+"|"+String(e.start).slice(0,10);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e);});
  const drop=new Set();
  groups.forEach(g=>{if(g.length<2)return;g.forEach(w=>{if(drop.has(w)||realLink(w.url))return;
    const keep=g.find(s=>s!==w&&!drop.has(s)&&s.venue!==w.venue&&realLink(s.url)&&(near(s,w)||!t1(s.time)||!t1(w.time)||t1(s.time)===t1(w.time)));
    if(!keep)return;drop.add(w);try{if(state.stars.has(skey(w))&&!state.stars.has(skey(keep)))state.stars.add(skey(keep));}catch(e){}});});
  return drop.size?evs.filter(e=>!drop.has(e)):evs;}
function withComm(evs){return tidyShows(evs.filter(e=>!e._cx)).map(e=>e.kind==="art"&&MKT_RE.test(e.title||"")?{...e,kind:"market"}:e).concat(COMMX.filter(c=>!evs.some(e=>!e._cx&&e.title===c.title)));}
fetch("community.json?v=6").then(r=>r.ok?r.json():{}).then(j=>{j=j||{};window.SHACK_SEASONAL=Array.isArray(j.seasonal)?j.seasonal:[];
  COMMX=(j.events||[]).filter(e=>e.title&&e.recurrence&&typeof e.lat==="number").map(e=>({...e,_cx:1}));
  if(state.loaded&&state.events.length){state.events=withComm(state.events);render();}}).catch(()=>{});
let fileLoaded=false;
// repeat visits: paint the last copy the service worker kept (if it's under 3 days old) right away,
// then swap in the fresh file when the network answers. First visits just wait for the network.
let paintedFrom=null;
(async()=>{try{if(!("caches" in window))return;const c=await caches.match("events.json",{ignoreSearch:true});if(!c||fileLoaded)return;
  const d=await c.json();if(fileLoaded||!d.lastRun||Date.now()-new Date(d.lastRun)>3*864e5)return;
  const evs=(d.events||[]).filter(e=>e.title&&!e.hidden&&(e.start||isRec(e)));if(!evs.length||fileLoaded)return;
  paintedFrom=d.lastRun;state.events=withComm(evs);state.loaded=true;window.SHACK_META={lastRun:d.lastRun,tmRun:d.tmRun,tmNote:d.tmNote};render();}catch(e){}})();
// first visits: the next 30 days (soon.json) arrive first. state.partial = the rest is still on its way, so totals wait.
(async()=>{const d=await window.SHACK_SOON;if(!d||fileLoaded||state.loaded)return;
  const evs=(d.events||[]).filter(e=>e.title&&!e.hidden&&(e.start||isRec(e)));if(!evs.length)return;
  paintedFrom=d.lastRun;state.partial=true;state.events=withComm(evs);state.loaded=true;window.SHACK_META={lastRun:d.lastRun,tmRun:d.tmRun,tmNote:d.tmNote};render();})();
(async()=>{
  try{
    const early=window.SHACK_EV;window.SHACK_EV=null;   // started in <head> (index.html) so it downloads alongside the scripts
    const r=(early&&await early)||await fetch("events.json",{cache:"no-store"});
    if(!r.ok) throw 0;
    const d=await r.json();
    const evs=(d.events||[]).filter(e=>e.title&&!e.hidden&&(e.start||isRec(e)));
    if(!evs.length) throw 0;
    fileLoaded=true; state.partial=false; state.events=withComm(evs); state.loaded=true;
    window.SHACK_META={lastRun:d.lastRun,tmRun:d.tmRun,tmNote:d.tmNote};
    const el=document.getElementById("refreshed");
    if(d.lastRun){const t=new Date(d.lastRun);el.innerHTML="Updated <b>"+esc(t.toLocaleDateString("en-US",{month:"short",day:"numeric"}))+"</b>";}
    render();
  }catch(err){
    if(paintedFrom){fileLoaded=true;if(state.partial){state.partial=false;render();}return;}   // offline or a hiccup: keep showing the cached list
    const fail=()=>{if(!fileLoaded&&!dbRef&&!state.loaded){state.loaded=true;state.loadErr=navigator.onLine===false?"offline":"failed";document.getElementById("refreshed").textContent="Couldn't load shows";render();}};
    if(window.claude)setTimeout(fail,12000);else fail();   // inside a Claude artifact a second source may still answer; on the live site, say so now
  }
})();

(async()=>{
  const db = window.claude ? await window.claude.use("db") : null;
  if(window.claude){
    window.claude.use("sample").then(s=>{sampleFn=s;});
    const user=await window.claude.use("user");
    const uid = user ? await user.id() : null;
    myUid=uid; amOwner = user ? !!(await user.isOwner()) : false;
    if(db&&uid){
      try{
        settingsRef=db.doc("data/users/"+uid+"/settings");
        const snap=await settingsRef.get();
        if(snap.exists){const d=snap.data();if(typeof d.lat==="number"){applyOrigin(d);try{SH.store.put("radar-origin",JSON.stringify(d));}catch(e){}}}
      }catch(e){settingsRef=null;}
      try{
        starRef=db.doc("data/users/"+uid+"/starred");
        const ss=await starRef.get(); const ids=ss.exists?(ss.data().ids||[]):[];
        ids.forEach(k=>state.stars.add(String(k)));
        if(state.stars.size!==ids.length) flushStars();
        try{SH.store.put("radar-stars",JSON.stringify([...state.stars]));}catch(e){}
        render();
      }catch(e){starRef=null;}
    }
  }
  if(!db)return;   // no second source (the live site): the events.json fetch above decides loaded / failed on its own
  dbRef=db;
  if(!fileLoaded){
    db.collection("events").onSnapshot(snap=>{
      if(fileLoaded)return;
      state.events=snap.docs.map(d=>({id:d.id,...d.data()})).filter(e=>e.title&&(e.start||isRec(e)));
      state.loaded=true;render();
    },err=>{if(!fileLoaded){state.loaded=true;document.getElementById("list").innerHTML='<div class="empty"><strong>Couldn\'t load shows</strong>Reload the page to try again.</div>';}});
    db.doc("meta/refresh").onSnapshot(s=>{
      if(fileLoaded)return;
      const el=document.getElementById("refreshed");
      if(s.exists&&s.data().lastRun){const t=new Date(s.data().lastRun);el.innerHTML="Updated <b>"+esc(t.toLocaleDateString("en-US",{month:"short",day:"numeric"}))+"</b>";}
      else el.textContent="Not refreshed yet";
    },()=>{});
  }
  // "＋ Add a show" opens a GitHub issue that only the repo owner can publish, so it stays owner-mode only (#owner above)
  db.collection("picks").onSnapshot(snap=>{
    state.picks=snap.docs.map(d=>({id:d.id,...d.data()})).filter(e=>e.title&&e.start);
    render();
  },()=>{});
})();
