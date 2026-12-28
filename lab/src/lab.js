/* Show Shack style lab (test only): swaps every icon and picture on screen between Original, 3D Polish and 70s Clay.
   Nothing here touches show data. Artwork lives in lab/polish and lab/clay (rendered from lab/models/*.py). */
(()=>{
const R=document.documentElement,KEY="lab-skin",SKINS=[["","Original"],["polish","3D Polish"],["clay","70s Clay"]];
const V="?v=1",dir=()=>R.dataset.skin?`lab/${R.dataset.skin}/`:"";
/* ---- which icon is this svg? matched by its drawing, so it works wherever the app puts it ---- */
const NS="http://www.w3.org/2000/svg",tmp=document.createElementNS(NS,"svg"),SIG=new Map();
const sigOf=el=>{let s="";for(const c of el.children){if(c.tagName==="defs")continue;s+=c.tagName+(c.getAttribute("href")||c.getAttribute("d")||["cx","cy","r","rx","x","y","width","height"].map(a=>c.getAttribute(a)||"").join(","))+";";if(s.length>400)break;}return s;};
const learn=(html,name)=>{tmp.innerHTML=html;const k=sigOf(tmp);if(k&&!SIG.has(k))SIG.set(k,name);};
"flame car fuel food drink home money list map venue dice chart moon sun share mic ticket taxi train parking pin sprout hand palm bell cal search cloud partly fog rain snow storm".split(" ").forEach(n=>learn(`<use href="#i-${n}"/>`,n));
const EMO={"🛖":"hut","👋":"hand","🌱":"sprout","👇":"down","👆":"up","📴":"phoneoff","🪩":"disco","🔥":"flame","💤":"zzz","🆕":"new","⏱":"timer","📍":"pin","🚶":"walk","🧭":"compass","🕘":"clock","🌋":"volcano","💃":"dance","🥁":"drum","🤝":"handshake","🔁":"repeat","✨":"sparkles","⚠":"warn","🙌":"check","🎉":"party","🔗":"link","🌍":"globe","✏":"pencil","🌅":"sunrise","👥":"people","🏆":"trophy","🙂":"smile","📷":"camera","📡":"antenna","🏷":"tag","🎧":"headphones"};
const NM=window.SHACK_NEON&&SHACK_NEON.MAP||{};for(const e in EMO)if(NM[e]&&NM[e][1])learn(NM[e][1],EMO[e]);
const IC=window.NIGHT&&NIGHT.IC||{};for(const k in IC)learn(IC[k][1],k==="drive"?"car":k);
/*LEARN*/
/* all icons for a style arrive as one file, so a page of 500 icons costs one request */
const PACK={},loadPack=k=>PACK[k]||(PACK[k]=fetch(`lab/${k}/icons.json${V}`).then(r=>r.json()).then(j=>{const o={};for(const n in j)o[n]=URL.createObjectURL(new Blob([Uint8Array.from(atob(j[n]),c=>c.charCodeAt(0))],{type:"image/webp"}));return PACK[k+":ready"]=o;}));
const srcOf=(n,big)=>{const o=PACK[R.dataset.skin+":ready"];return o&&(o[n+(big?"@2":"")]||o[n]);},BIG=new Set(["music","mic","dance","chill","food","moon"]);
window.LAB_MISS=new Set();
function paint(s){if(s.closest(".labbar,.labboard"))return;
  let n=s._lab;
  if(!n||!s.querySelector("image[data-lab]")&&s._orig!==s.innerHTML){n=SIG.get(sigOf(s));if(!n){if(s.getAttribute("viewBox")==="0 0 24 24"&&s.children.length)LAB_MISS.add(s.outerHTML.slice(0,220));return;}s._lab=n;s._orig=s.innerHTML;}
  if(!R.dataset.skin){if(s.classList.contains("labi")){s.innerHTML=s._orig;s.classList.remove("labi");}return;}
  const src=srcOf(n,BIG.has(n)&&!!s.closest(".btile"));if(!src)return;const im=s.querySelector("image[data-lab]");
  if(im){if(im.getAttribute("href")!==src)im.setAttribute("href",src);return;}
  s.innerHTML=`<image data-lab href="${src}" x="-2" y="-2" width="28" height="28"/>`;s.classList.add("labi");}
const paintAll=root=>{if(root.nodeType!==1)return;if(root.matches("svg"))paint(root);root.querySelectorAll("svg").forEach(paint);};
let q=new Set(),raf=0;new MutationObserver(ms=>{for(const m of ms){if(m.target.closest&&m.target.closest("svg"))q.add(m.target.closest("svg"));m.addedNodes.forEach(n=>{if(n.nodeType===1)q.add(n);});}
  if(q.size&&!raf)raf=requestAnimationFrame(()=>{raf=0;const x=q;q=new Set();x.forEach(n=>{if(n.isConnected){paintAll(n);pics(n);}});});}).observe(document.body,{childList:true,subtree:true});
/* ---- pictures ---- */
const PIC={"hut.webp":"hut.webp","apple-touch-icon.png":"icon.webp","icon-192.png":"icon.webp"};
function pics(root){(root.matches&&root.matches("img")?[root]:[...root.querySelectorAll("img")]).forEach(i=>{if(i.closest('.labbar,.labboard'))return;const o=i.dataset.o||i.getAttribute("src")||"",f=PIC[o.split("?")[0]];if(!f)return;i.dataset.o=o;const w=R.dataset.skin?dir()+f+V:o;if(i.getAttribute("src")!==w)i.src=w;});}
/* ---- the ball: sprite sheets for disco / globe / ramen (disco.js asks for these) ---- */
const BALL={disco:[30,6,Math.PI/2],globe:[120,12,Math.PI*2]},cache={};
const img=u=>cache[u]||(cache[u]=Object.assign(new Image(),{src:u}));
window.LAB={ball(g,mode,th,c,r){const sk=R.dataset.skin;if(!sk)return false;
  if(mode==="ramen"){const im=img(`lab/${sk}/ramen.webp${V}`);if(!im.naturalWidth)return false;g.save();g.translate(c,c+4);g.rotate(Math.sin(th*1.6)*.07);g.drawImage(im,-104,-104,208,208);g.restore();return true;}
  const [N,cols,per]=BALL[mode],im=img(`lab/${sk}/${mode}.webp${V}`);if(!im.naturalWidth)return false;
  const f=((th%per+per)%per)/per*N,i=Math.floor(f)%N,k=f-Math.floor(f),S=220,d=r*2*1.03;
  const put=(j,a)=>{g.globalAlpha=a;g.drawImage(im,(j%cols)*S,Math.floor(j/cols)*S,S,S,c-d/2,c-d/2,d,d);};put(i,1);if(k>.02)put((i+1)%N,k);g.globalAlpha=1;return true;}};
/* ---- switcher + asset board ---- */
const bar=document.createElement("div");bar.className="labbar";bar.setAttribute("role","group");bar.setAttribute("aria-label","Test styles");
bar.innerHTML=SKINS.map(([k,n])=>`<button type="button" data-lab-skin="${k}"><img src="${k?`lab/${k}/hut.webp${V}`:"hut.webp?v=3"}" alt=""><span>${n}</span></button>`).join("")+`<button type="button" class="labart" data-lab-board>All art</button>`;
document.body.prepend(bar);
const board=document.createElement("dialog");board.className="labboard";board.setAttribute("aria-label","All art");document.body.append(board);
const NAMES=/*NAMES*/[];
function openBoard(){let sk=R.dataset.skin||"polish";const draw=()=>{board.dataset.b=sk;const d=`lab/${sk}/`;
  board.innerHTML=`<div class="lb-in"><div class="lb-h"><b>All art</b><div class="lb-seg">${SKINS.slice(1).map(([k,n])=>`<button type="button" data-b="${k}" aria-pressed="${k===sk}">${n}</button>`).join("")}</div><button type="button" class="lb-x" data-x aria-label="Close">✕</button></div>
  <img class="lb-t" src="${d}title.webp${V}" alt="Title lettering"><div class="lb-pair"><figure><img src="${d}icon.webp${V}" alt=""><figcaption>App icon</figcaption></figure><figure><img src="${d}hut.webp${V}" alt=""><figcaption>The shack</figcaption></figure></div>
  <figure><img src="${d}og.jpg${V}" alt=""><figcaption>Link preview</figcaption></figure><figure><img src="${d}header.jpg${V}" alt=""><figcaption>Header scene</figcaption></figure>
  <div class="lb-four">${[["sky.jpg","Page backdrop"],["shore.jpg","Welcome screens"],["water.jpg","Plan box"],["nebula.jpg","Venue cards"],["food-bg.webp","Food backdrop"],["afters-bg.webp","Afters backdrop"],["ramen.webp","Space ramen"],["car.webp","Max drive car"]].map(([f,n])=>`<figure><span><img src="${d+f+V}" alt="" loading="lazy"></span><figcaption>${n}</figcaption></figure>`).join("")}</div>
  <h3>${NAMES.length} icons</h3><div class="lb-ic">${NAMES.map(n=>`<img data-n="${n}" alt="${n}" title="${n}">`).join("")}</div></div>`;loadPack(sk).then(o=>board.querySelectorAll("[data-n]").forEach(i=>i.src=o[i.dataset.n]));};
  draw();board.onclick=e=>{const b=e.target.closest("[data-b]");if(b&&b!==board){sk=b.dataset.b;draw();return;}if(e.target===board||e.target.closest("[data-x]"))board.close();};if(!board.open)board.showModal();}
function set(k){if(k)R.dataset.skin=k;else delete R.dataset.skin;try{localStorage.setItem(KEY,k||"original");}catch(e){}
  bar.querySelectorAll("[data-lab-skin]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.labSkin===k));
  paintAll(document.body);pics(document.body);
  const s=document.getElementById("shareApp");if(s){s._t=s._t||s.textContent;s.textContent=k?s._t.replace(/^\S+\s/,""):s._t;}
  if(k)loadPack(k).then(()=>{if(R.dataset.skin===k)paintAll(document.body);}).catch(()=>{});
  if(k){img(`lab/${k}/disco.webp${V}`).onload=()=>dispatchEvent(new Event("lab"));img(`lab/${k}/ramen.webp${V}`);setTimeout(()=>img(`lab/${k}/globe.webp${V}`),2500);}
  dispatchEvent(new Event("lab"));}
bar.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if("labBoard" in b.dataset)openBoard();else set(b.dataset.labSkin);});
set(R.dataset.skin||"");
})();
