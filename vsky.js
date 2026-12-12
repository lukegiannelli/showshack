/* ---- The Show Shack · venues sky. Each venue card is a window onto ONE galaxy pinned behind the screen (the
   "Chowder" trick: the pattern stays put while the cards slide over it), and that galaxy drifts very slowly.
   app.css paints nebula.jpg at --nx/--ny on .vcard .vf; this keeps those in step with each card's spot on screen.
   Runs only while the Venues list is showing. Reduced motion: still pinned, no drift (repaints on scroll only). ---- */
(function(){
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches,T0=performance.now();
  let raf=0;
  function paint(){
    const t=still?0:(performance.now()-T0)/1000;
    // gentle drift: about 5 px a second sideways with a slow sway, a slow rise and fall (the image tiles, so it never runs out)
    const dx=t*5+Math.sin(t/17)*24,dy=t*1.6+Math.sin(t/23)*36,vh=innerHeight;
    const els=document.querySelectorAll(".vcard .vf"),rs=[];
    for(const el of els){const r=el.getBoundingClientRect();rs.push(r.width&&r.bottom>-40&&r.top<vh+40?r:null);}   // read everything first,
    els.forEach((el,i)=>{const r=rs[i];if(!r)return;                                                                // then write (one layout per frame)
      el.style.setProperty("--nx",(dx-r.left).toFixed(1)+"px");el.style.setProperty("--ny",(dy-r.top).toFixed(1)+"px");});
  }
  const on=()=>document.body.classList.contains("neb")&&!document.hidden;
  function loop(){raf=requestAnimationFrame(loop);paint();}
  function sync(){
    if(still){if(on())requestAnimationFrame(paint);return;}
    if(on()&&!raf)raf=requestAnimationFrame(loop);else if(!on()&&raf){cancelAnimationFrame(raf);raf=0;}
  }
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:["class"]});
  document.addEventListener("visibilitychange",sync);
  if(still){addEventListener("scroll",sync,{passive:true});addEventListener("resize",sync);
    const list=document.getElementById("list");if(list)new MutationObserver(sync).observe(list,{childList:true,subtree:true});}
  sync();
})();
