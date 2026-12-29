/* ---- The Show Shack · venues sky. Every venue card is a window onto ONE galaxy pinned behind the screen, and that galaxy
   drifts slowly. The pinning is plain CSS (.vsky in app.css) and the drift runs on the graphics chip, so nothing here runs
   per frame or per scroll. This only gives a sky to the cards near the screen and takes it back when they leave.
   Reduced motion: pinned, no drift. Old browsers: cards keep the still galaxy from app.css. ---- */
(function(){
  const list=document.getElementById("list");
  if(!list||!("IntersectionObserver" in window)||!CSS.supports("clip-path","inset(0 round 1px)"))return;
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DRIFT=[[0,0],[46,-30],[8,-56],[-48,-18],[-30,40],[0,0]].map(([x,y])=>({transform:`translate3d(${x}px,${y}px,0)`,easing:"ease-in-out"}));
  function add(vf){if(vf.querySelector(".vsky"))return;
    const s=document.createElement("span"),i=document.createElement("i");s.className="vsky";s.setAttribute("aria-hidden","true");s.append(i);vf.prepend(s);
    if(!still&&i.animate)i.animate(DRIFT,{duration:75000,iterations:Infinity}).startTime=0;}   // same clock for every card, so the slices line up
  const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting)add(e.target);else e.target.querySelector(".vsky")?.remove();}},{rootMargin:"250px 0px"});
  function sync(){io.disconnect();if(document.body.classList.contains("neb"))list.querySelectorAll(".vcard .vf").forEach(v=>io.observe(v));}
  new MutationObserver(ms=>{if(ms.some(m=>m.target===list))sync();}).observe(list,{childList:true});
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:["class"]});
  // iPhone: turning the phone can leave a fixed layer stuck in the wrong place (WebKit bug), so build the skies again
  matchMedia("(orientation: portrait)").addEventListener?.("change",()=>setTimeout(()=>{list.querySelectorAll(".vsky").forEach(x=>x.remove());sync();},300));
  sync();
})();
