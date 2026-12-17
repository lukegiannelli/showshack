/* ---- The Show Shack · social (Supabase, free plan). Built on cloud.js's sign-in.
   Live night links (same link, plan keeps updating) · who said "I'm in" on your shared nights · your Shack name
   (greets you on You, fills in "I'm in") · a photo per stamped venue (private to you).
   Friends, the friends feed, "going together" on show cards, the leaderboard and public venue ratings were cut in
   Dec 2026 to keep the app on finding shows. Their tables stay in the database, unused, so this can be undone. ---- */
(()=>{
const C=window.SHACK_CLOUD;if(!C||!window.SH)return;
const E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);const ch="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";return [...a].map(x=>ch[x%ch.length]).join("");};
const base=()=>location.origin+location.pathname;
const say=m=>{if(window.NIGHT&&NIGHT.toast)NIGHT.toast(m);};

/* ===== live night links ===== */
const LIVE=()=>SH.store.get("shack-live",{})||{};   // {night id: link id}; syncs, so all your devices update the same link
const sent={};
async function liveLink(id,p){if(!C.user)return null;const sb=await C.client(),map=LIVE();let slug=map[id];
  if(!slug){slug=rid(12);map[id]=slug;SH.store.set("shack-live",map);}
  const {error}=await sb.from("live_nights").upsert({id:slug,owner:C.user.id,plan:p});if(error)throw error;
  sent[slug]=JSON.stringify(p);return base()+"#L="+slug;}
let liveT=0;
async function pushLive(){const map=LIVE();if(!C.user||!window.NIGHT||!NIGHT.allNights||!Object.keys(map).length)return;const sb=await C.client();
  for(const x of NIGHT.allNights()){const slug=map[x.id];if(!slug)continue;const j=JSON.stringify(x.p);if(sent[slug]===j)continue;
    const {error}=await sb.from("live_nights").update({plan:x.p}).eq("id",slug);if(!error)sent[slug]=j;}}
addEventListener("shack:store",ev=>{if(!ev.detail||ev.detail.key!=="shack-nights"||!C.user)return;clearTimeout(liveT);liveT=setTimeout(()=>pushLive().catch(()=>{}),2000);});
window.SHACK_LIVE={link:liveLink,on:()=>!!C.user};
// who you are on the Shack: your first name (night links, the You greeting), or null when signed out
window.SHACK_ME=()=>prof?{name:String(prof.name||"").split(/\s+/)[0].slice(0,20),full:String(prof.name||"").trim().slice(0,30)}:null;

/* ===== your Shack name ===== */
let prof=null,msg="",busy=false;
// a name picked before signing in (kept on the phone) is claimed on the first sign-in
const MEK="shack-me-pending";
async function createProfile(sb,name){const {error}=await sb.from("profiles").insert({user_id:C.user.id,name});
  if(!error)try{SH.store.del(MEK);}catch(e){}
  return error;}
async function loadSocial(){if(!C.user)return;try{const sb=await C.client();
  let p=await sb.from("profiles").select("name").maybeSingle();
  const pend=SH.store.get(MEK,{})||{};
  if(!p.data&&pend.name){const err=await createProfile(sb,String(pend.name).slice(0,30));if(!err){p=await sb.from("profiles").select("name").maybeSingle();msg="Welcome, "+pend.name+" ✓";}}
  prof=p.data||null;}catch(e){msg="Couldn't load your name right now.";}
  redraw();decorate();}
C.onUser(u=>{if(u)loadSocial();else{prof=null;msg="";redraw();decorate();}});

document.addEventListener("click",ev=>{if(ev.target.closest("[data-claim]")){ev.preventDefault();if(C.signIn)C.signIn();}});
window.shackSocialHTML=()=>{const u=C.user;let h="";
  // picked a name before signing in: one quiet line, no pop-up
  if(!u){const pd=SH.store.get(MEK,{})||{};if(pd.name)h+=`<span class="bcloud-t bso-claim">✨ <b>${E(pd.name)}</b> is waiting for you. <button type="button" class="blink" data-claim>Sign in to claim it</button></span>`;
    else h+=`<span class="bcloud-t">Sign in above to pick the name your night links use.</span>`;}
  if(u&&!prof)h+=`<form class="bcloud-f" data-so-form="name"><input name="n" maxlength="30" required placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${E((SH.store.get(MEK,{})||{}).name||"")}"><button class="bpass-share">Save</button></form>
    <span class="bcloud-t">It greets you here and fills in "I'm in" on night links.</span>`;
  if(u&&prof)h+=`<form class="bcloud-f" data-so-form="rename"><input name="n" maxlength="30" required value="${E(prof.name||"")}" aria-label="Your name" placeholder="Your name" autocomplete="nickname"><button class="bpass-share">Change name</button></form>`;
  if(msg)h+=`<span class="bcloud-s" aria-live="polite">${E(msg)}</span>`;
  return `<div class="bcloud bsocial" id="bSocial">${h}</div>`;};
function redraw(){const el=document.getElementById("bSocial");if(el)el.outerHTML=window.shackSocialHTML();
  // the You page says hi by your Shack name once it's loaded
  const h=document.getElementById("bYouName");if(h)h.textContent=prof&&prof.name?String(prof.name).trim():"there";}

// old friend-invite links (#F=CODE): friends are gone, so just tidy the address
if(/^#F=/i.test(window.NIGHT_HASH||location.hash||""))try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}
const errMsg=e=>{const m=String(e&&e.message||"");return /name/.test(m)?"Names need 1 to 30 characters.":"Something went wrong. Try again.";};

document.addEventListener("submit",async ev=>{const f=ev.target.closest("[data-so-form]");if(!f)return;ev.preventDefault();ev.stopPropagation();if(busy)return;busy=true;
  try{const sb=await C.client(),k=f.dataset.soForm;
    if(k==="name"){const name=f.n.value.trim();const error=await createProfile(sb,name);if(error)throw error;msg="Saved ✓";await loadSocial();}
    if(k==="rename"){const name=f.n.value.trim();if(!name||name===prof.name){msg=name?"That's already your name.":"Names need 1 to 30 characters.";redraw();busy=false;return;}
      const {error}=await sb.from("profiles").update({name}).eq("user_id",C.user.id);if(error)throw error;prof.name=name;msg="Name changed ✓";redraw();
      const h=document.getElementById("bYouName");if(h)h.textContent=name;}
  }catch(e){msg=errMsg(e);redraw();}busy=false;},true);
/* ===== photo stamps: one photo per stamped venue, shrunk on your phone first, kept private in your own folder ===== */
const PH=()=>SH.store.get("shack-photos",{})||{};   // {venue key: storage path}; syncs, so the photo shows on all your devices
const urls={};
async function urlFor(path){if(urls[path])return urls[path];const sb=await C.client();const {data}=await sb.storage.from("stamps").createSignedUrl(path,3600);
  if(data&&data.signedUrl)urls[path]=data.signedUrl;return urls[path]||null;}
async function shrink(file){const src=URL.createObjectURL(file);try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src;});
  const s=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);let blob=null;
  for(const q of [.82,.7,.6,.5,.4]){blob=await new Promise(r=>c.toBlob(r,"image/jpeg",q));if(blob&&blob.size<290000)return blob;}return blob;}finally{URL.revokeObjectURL(src);}}
async function addPhoto(k,file,box){if(!C.user)return;box.querySelector(".bphoto-s").textContent="Uploading…";
  try{const blob=await shrink(file);if(!blob||blob.size>=300000)throw new Error("big");const sb=await C.client(),path=`${C.user.id}/${rid(10)}.jpg`;
    const {error}=await sb.storage.from("stamps").upload(path,blob,{contentType:"image/jpeg",upsert:false});if(error)throw error;
    const map=PH(),old=map[k];map[k]=path;SH.store.set("shack-photos",map);if(old)sb.storage.from("stamps").remove([old]).catch(()=>{});
    box.dataset.done="";decorate();}
  catch(e){box.querySelector(".bphoto-s").textContent=/big/.test(String(e&&e.message))?"That photo's too big even after shrinking.":/limit|policy|row-level/i.test(String(e&&e.message))?"You've hit the 100-photo limit. Remove one first.":"Couldn't upload. Try again.";}}
async function removePhoto(k){const map=PH(),old=map[k];if(!old)return;delete map[k];SH.store.set("shack-photos",map);
  try{const sb=await C.client();await sb.storage.from("stamps").remove([old]);}catch(e){}decorate();}
document.addEventListener("change",ev=>{const i=ev.target.closest("[data-so-photo]");if(!i||!i.files||!i.files[0])return;ev.stopPropagation();addPhoto(i.dataset.soPhoto,i.files[0],i.closest(".bphoto"));},true);
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-so-unphoto]");if(!b)return;ev.stopPropagation();ev.preventDefault();if(confirm("Remove this photo?"))removePhoto(b.dataset.soUnphoto);},true);

/* ===== decorate whatever's on screen: photo row in the passport log, "I'm in" on your shared nights ===== */
let decoT=0;
function decorate(){clearTimeout(decoT);decoT=setTimeout(doDecorate,200);}
// only touch the page when something changed (keeps the watcher quiet). Compares what we last wrote, not textContent,
// because neon.js swaps the emoji for an icon after we write it.
const setText=(el,t)=>{if(el.dataset.t!==t){el.dataset.t=t;el.textContent=t;}};
/* ===== going together: who said "I'm in" on your shared nights (Saved → night cards) ===== */
const RS={};   // link id → {at, list}, re-checked at most once a minute
async function rsvpsFor(slug){const c=RS[slug];if(c&&Date.now()-c.at<60000)return c.list;
  let list=[];try{list=await SH.rpc("get_live_rsvps",{p_id:slug})||[];}catch(e){list=c?c.list:[];}RS[slug]={at:Date.now(),list};return list;}
async function decorateNights(){const map=LIVE();if(!Object.keys(map).length)return;
  for(const b of document.querySelectorAll("[data-nshare]")){const slug=map[b.dataset.nshare],art=b.closest(".bnc");if(!slug||!art)continue;
    const list=await rsvpsFor(slug),n=list.length,old=art.querySelector(".bnc-in");
    const txt=n?`🙌 ${n} in: ${list.slice(0,4).map(r=>r.name).join(", ")}${n>4?` +${n-4}`:""}`:"";
    if(!txt){if(old)old.remove();continue;}if(old){setText(old,txt);continue;}
    const act=art.querySelector(".bnc-act");if(act)act.insertAdjacentHTML("beforebegin",`<p class="bnc-in" data-t="${E(txt)}">${E(txt)}</p>`);}}
async function doDecorate(){const list=document.body;decorateNights().catch(()=>{});
  // sign-in box gets the name box right under it
  const cl=document.getElementById("bCloud");if(cl&&!document.getElementById("bSocial"))cl.insertAdjacentHTML("afterend",window.shackSocialHTML());
  // photo on the open passport stamp
  const pf=list.querySelector(".bplog [data-pform]");
  if(pf){const k=pf.dataset.pform,panel=pf.closest(".bplog");let box=panel.querySelector(".bphoto");
    const path=PH()[k],sig=(C.user?"u":"")+(path||"");
    if(!box||box.dataset.k!==k||box.dataset.done!==sig){if(box)box.remove();
      panel.querySelector(".bplog-h").insertAdjacentHTML("afterend",C.user?`<div class="bphoto" data-k="${E(k)}" data-done="${E(sig)}">${path?`<img alt="Your photo from here" loading="lazy">`:""}
        <label class="bpass-share">📷 ${path?"Change photo":"Add a photo"}<input type="file" accept="image/*" data-so-photo="${E(k)}" hidden></label>${path?`<button type="button" class="bpass-share" data-so-unphoto="${E(k)}">Remove</button>`:""}<span class="bphoto-s bcloud-s" aria-live="polite"></span></div>`
        :`<div class="bphoto" data-k="${E(k)}" data-done=""><button type="button" class="bpass-share" data-yopen="1">📷 Sign in on You to add a photo to this stamp</button></div>`);
      box=panel.querySelector(".bphoto");
      if(path){const img=box.querySelector("img");urlFor(path).then(u=>{if(u&&img)img.src=u;else if(img)img.remove();}).catch(()=>{});}}}
}
// cards show up in several places (Shows, home picks, Saved, Venues), so watch the whole page for new ones
new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&!(n.matches&&n.matches(".bphoto,.bnc-in,#bSocial")))))decorate();}).observe(document.body,{childList:true,subtree:true});
addEventListener("shack:store",ev=>{if(ev.detail&&(ev.detail.key==="shack-photos"))decorate();});
decorate();
})();
