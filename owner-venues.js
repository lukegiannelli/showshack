/* ---- The Show Shack · owner panel: venue health and the venue contact book. Only the admin account sees this.
   Venue health: worked out on this phone from events.json + venue-sources.json (public data already on the site):
     real show links (seller or venue event page) · links that only go to a venue page · missing city or map pin ·
     the last day the daily refresh read the venue's own calendar (events.json "venueReads").
   Contact book: Supabase table venue_contacts (supabase/venue-contacts.sql), admins only. Contacts never go in this repo. ---- */
(()=>{
if(!window.SHACK_CLOUD)return;
const C=window.SHACK_CLOUD,$=id=>document.getElementById(id);
const E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"");
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};

/* ---------- link quality (same rules as scripts/refresh_core.py link_rank) ---------- */
const PRIMARY=["ticketmaster.com","livenation.com","axs.com","ticketweb.com","etix.com","eventbrite.com","dice.fm","seetickets.us","tixr.com",
  "frontgatetickets.com","prekindle.com","ticketsauce.com","showclix.com","universe.com","eventim.us","tickets.songkick.com","holdmyticket.com",
  "ticketstripe.com","todaytix.com","comedy.tickets","simpletix.com","ticketleap.com","venuepilot.co","ovationtix.com","audienceview.com","tix.com",
  "thundertix.com","ticketfly.com","tickets.com","evenue.net","ticketbud.com","posh.vip","shotgun.live","ra.co","app.discotech.me","leapevents.com"];
const RESALE=["gametime.co","vividseats.com","stubhub.com","seatgeek.com","tickpick.com","viagogo.com","ticketnetwork.com","megaseats.com",
  "rateyourseats.com","ticketsmarter.com","scorebig.com"];
const VENUE_PAGE=/gametime\.co\/[^?#]*\/venues\/|vividseats\.com\/[^?#]*-tickets-[^?#]*--\d+\/?$|livenation\.com\/venue\/|axs\.com\/(?:[a-z]{2}\/)?venues\/|ticketmaster\.com\/(?:[^?#]*\/)?venue\/|comedy\.tickets\/venue\/|stubhub\.com\/[^?#]*-tickets\/venue\/|seatgeek\.com\/venues\/|songkick\.com\/venues\/|bandsintown\.com\/v\//i;
const SEARCH=/google\.[a-z.]+\/search|bing\.com\/search|duckduckgo\.com/i;
const LISTING=/^\/?(?:(?:[a-z-]+\/)?(?:shows?|events?|calendar|upcoming|tickets?|whats-on|schedule|concerts?|comedy|music|live-music|season|performances?|lineup|list|month|all-events|events-calendar)\/?)?$/i;
const host=u=>{try{return new URL(u).hostname.toLowerCase().replace(/^www\./,"");}catch(e){return "";}};
const on=(h,l)=>l.some(d=>h===d||h.endsWith("."+d));
function rank(u){u=String(u||"").trim();if(!/^https?:\/\//i.test(u))return 0;if(SEARCH.test(u))return 1;if(VENUE_PAGE.test(u))return 2;
  let p;try{p=new URL(u);}catch(e){return 0;}const h=host(u);if(on(h,RESALE))return 3;if(on(h,PRIMARY))return p.pathname.replace(/\//g,"")?5:2;
  return LISTING.test(p.pathname||"/")&&!p.search?2:4;}

/* ---------- venue health ---------- */
let SRC=null,READS=null,HEALTH=null,loading=false;
async function load(){if(SRC||loading)return;loading=true;
  try{const [s,ev]=await Promise.all([fetch("venue-sources.json",{cache:"no-cache"}).then(r=>r.json()),fetch("events.json",{cache:"no-cache"}).then(r=>r.json())]);
    SRC=s.venues||[];READS=ev.venueReads||{};HEALTH=score(ev.events||[]);}
  catch(e){SRC=[];HEALTH=[];}loading=false;draw();}
function score(evs){const t=today(),by={};
  for(const e of evs){if(!e.start||(e.end||e.start)<t||e.recurrence)continue;(by[norm(e.venue)]=by[norm(e.venue)]||[]).push(e);}
  const week=new Date(Date.now()-7*864e5).toISOString().slice(0,10),out=[];
  for(const v of SRC){const L=by[norm(v.name)]||[];if(!L.length)continue;
    const r=L.map(e=>rank(e.url)),good=r.filter(x=>x>=4).length,resale=r.filter(x=>x===3).length,weak=r.filter(x=>x<=2).length;
    const noCity=L.filter(e=>!e.city).length,noPin=L.filter(e=>e.lat==null||e.lon==null).length;
    const rd=READS[v.name]||{},fresh=rd.lastRead&&rd.lastRead>=week;
    const link=(good+.5*resale)/L.length,loc=1-Math.max(noCity,noPin)/L.length;
    out.push({name:v.name,city:v.city,site:v.site||"",n:L.length,good,resale,weak,noCity,noPin,lastRead:rd.lastRead||"",how:rd.how||"",
      score:Math.round(100*(.6*link+.2*loc+.2*(fresh?1:0)))});}
  return out.sort((a,b)=>a.score-b.score||b.n-a.n);}
const md=d=>d?new Date(d+"T12:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):"never";
function healthHTML(){if(!HEALTH)return `<p class="bset-p">Loading venue health…</p>`;if(!HEALTH.length)return `<p class="bset-p">Couldn't load venue health. Try again later.</p>`;
  const avg=Math.round(HEALTH.reduce((a,x)=>a+x.score,0)/HEALTH.length);
  const why=x=>[`${Math.round(100*x.good/x.n)}% real show links`,x.weak?`${x.weak} go to a venue page`:"",x.resale?`${x.resale} resale`:"",
    x.noPin?`${x.noPin} missing a pin`:"",x.noCity?`${x.noCity} missing a city`:"",`read ${E(md(x.lastRead))}`].filter(Boolean).join(" · ");
  return `<p class="bset-p">${HEALTH.length} venues with upcoming shows · average <b>${avg}</b>/100. Worst first. Score: 60% real show links, 20% city and pin, 20% read by the daily refresh this week.</p>
    <ul class="badm-list bcnt">${HEALTH.slice(0,15).map(x=>`<li><div><b>${E(x.name)}</b><span>${x.n} shows · ${why(x)}${x.site?` · <a href="${E(x.site)}" target="_blank" rel="noopener">site ↗</a>`:""}</span></div><span class="bcnt-n">${x.score}</span></li>`).join("")}</ul>`;}

/* ---------- contact book ---------- */
let BOOK=null,bMsg="",bQ="";
async function loadBook(){try{const sb=await C.client();const {data,error}=await sb.from("venue_contacts").select("*").order("venue").order("role");BOOK=error?false:(data||[]);}catch(e){BOOK=false;}draw();}
const SUBJ="Your calendar on The Show Shack";
const body=(venue,name)=>`Hi ${name?name.split(/\s+/)[0]:venue+" team"},\n\nI run The Show Shack, a free list of live shows across Southern California, and ${venue} is on it. Could you send me the link to your events calendar or feed? Then your shows update on their own every day, each linked to your own ticket page. I'd also be glad to send you a "Listed on The Show Shack" badge for your site.\n\nThanks,\nLuke`;
const mail=c=>`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(SUBJ)}&body=${encodeURIComponent(body(c.venue,c.name))}`;
const STATUSES=["not contacted","emailed","replied","feed received","no reply"];
function bookHTML(){if(BOOK===null)return `<p class="bset-p">Loading contacts…</p>`;
  if(BOOK===false)return `<p class="bset-p">The contact book needs its database table first (supabase/venue-contacts.sql). Contacts are kept only there, never in the public code.</p>`;
  const have=new Set(BOOK.map(c=>norm(c.venue))),missing=(SRC||[]).filter(v=>!have.has(norm(v.name)));
  const qq=norm(bQ),rows=BOOK.filter(c=>!qq||norm(c.venue+" "+(c.name||"")+" "+c.role).includes(qq));
  const done=BOOK.filter(c=>c.status!=="not contacted").length;
  return `<p class="bset-p"><b>${have.size}</b> venues with a contact · <b>${done}</b> contacted · ${missing.length} venues without one yet. Email opens your mail app with the calendar ask filled in, so you send it yourself.</p>
    <input class="bvc-q" data-vc-q type="search" placeholder="Search venue or name" value="${E(bQ)}" autocomplete="off">
    <ul class="badm-list">${rows.slice(0,80).map(c=>`<li><div><b>${E(c.venue)}</b><span>${E(c.role)}${c.name?" · "+E(c.name):""}${c.email?` · <a href="${E(mail(c))}">${E(c.email)}</a>`:""}${c.phone?` · <a href="tel:${E(c.phone.replace(/[^\d+]/g,""))}">${E(c.phone)}</a>`:""}${c.form_url?` · <a href="${E(c.form_url)}" target="_blank" rel="noopener">contact form ↗</a>`:""}${c.source_url?` · <a href="${E(c.source_url)}" target="_blank" rel="noopener">source</a>`:""}${c.note?`<br>${E(c.note)}`:""}</span></div>
      <select class="bvc-s" data-vc-status="${E(c.id)}" aria-label="Outreach for ${E(c.venue)}">${STATUSES.map(s=>`<option${s===c.status?" selected":""}>${s}</option>`).join("")}</select></li>`).join("")}</ul>
    ${rows.length>80?`<p class="bset-p">Showing 80 of ${rows.length}. Search to narrow it.</p>`:""}
    <details class="bvc-add"><summary>Add a contact</summary><form class="bmiss-f" data-vc-add>
      <input name="venue" required maxlength="100" placeholder="Venue" list="bVcVenues" autocomplete="off"><datalist id="bVcVenues">${(SRC||[]).map(v=>`<option value="${E(v.name)}">`).join("")}</datalist>
      <input name="role" maxlength="40" placeholder="Role, e.g. booking, press, general"><input name="name" maxlength="80" placeholder="Name (if public)">
      <input name="email" type="email" maxlength="120" placeholder="Email"><input name="phone" maxlength="40" placeholder="Phone"><input name="form_url" type="url" maxlength="300" placeholder="Contact form link">
      <button type="submit" class="bpass-share">Save</button></form></details>
    ${missing.length?`<details class="bvc-add"><summary>Venues without a contact (${missing.length})</summary><p class="bset-p">${missing.map(v=>E(v.name)).join(" · ")}</p></details>`:""}
    ${bMsg?`<p class="bset-msg">${E(bMsg)}</p>`:""}`;}
document.addEventListener("change",async ev=>{const s=ev.target.closest("[data-vc-status]");if(!s)return;
  try{const sb=await C.client();const {error}=await sb.from("venue_contacts").update({status:s.value}).eq("id",s.dataset.vcStatus);if(error)throw error;
    const c=(BOOK||[]).find(x=>x.id===s.dataset.vcStatus);if(c)c.status=s.value;bMsg="";}catch(e){bMsg="Couldn't save that. Try again.";draw();}},true);
document.addEventListener("input",ev=>{const i=ev.target.closest("[data-vc-q]");if(!i)return;bQ=i.value;const pos=i.selectionStart;draw();const n=document.querySelector("[data-vc-q]");if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(e){}}},true);
document.addEventListener("submit",async ev=>{const f=ev.target.closest("[data-vc-add]");if(!f)return;ev.preventDefault();ev.stopPropagation();
  const g=k=>f[k].value.trim()||null,row={venue:g("venue"),role:g("role")||"general",name:g("name"),email:g("email"),phone:g("phone"),form_url:g("form_url")};
  if(!row.email&&!row.phone&&!row.form_url){bMsg="Add an email, phone or contact form link.";draw();return;}
  try{const sb=await C.client();const {error}=await sb.from("venue_contacts").insert(row);if(error)throw error;bMsg="Saved ✓";await loadBook();}catch(e){bMsg="Couldn't save that. Try again.";draw();}},true);

/* ---------- panel ---------- */
function inner(){return `<details class="bvc" data-vc-sec="health"${OPEN.health?" open":""}><summary><h4 class="badm-h">🩺 Venue health (worst first)</h4></summary>${healthHTML()}</details>
  <details class="bvc" data-vc-sec="book"${OPEN.book?" open":""}><summary><h4 class="badm-h">📇 Venue contact book</h4></summary>${bookHTML()}</details>`;}
const OPEN={health:false,book:false};
document.addEventListener("toggle",ev=>{const d=ev.target;if(!d.matches||!d.matches("[data-vc-sec]"))return;OPEN[d.dataset.vcSec]=d.open;
  if(d.open&&d.dataset.vcSec==="health")load();if(d.open&&d.dataset.vcSec==="book"){load();if(BOOK===null)loadBook();}},true);
function draw(){const el=$("bOwnV");if(el)el.innerHTML=inner();}
window.SHACK_OWNERV={html:()=>`<div id="bOwnV">${inner()}</div>`};
})();
