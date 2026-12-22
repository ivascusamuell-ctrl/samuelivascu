/* ===== bio text scales to fill its card ===== */
(function(){
  const card=document.querySelector('.about-section');
  if(!card)return;
  const kids=Array.prototype.filter.call(card.children,e=>e.nodeType===1);
  if(!kids.length)return;
  function contentH(){
    const a=kids[0].getBoundingClientRect(),b=kids[kids.length-1].getBoundingClientRect();
    return b.bottom-a.top;
  }
  function fit(){
    card.style.setProperty('--fit','1');
    const cs=getComputedStyle(card);
    const avail=card.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
    if(!avail||avail-contentH()<8)return;      // card isn't stretched - leave it alone
    let lo=1,hi=1.75,best=1;
    for(let i=0;i<16;i++){
      const mid=(lo+hi)/2;
      card.style.setProperty('--fit',mid.toFixed(4));
      if(contentH()<=avail){best=mid;lo=mid;}else{hi=mid;}
    }
    card.style.setProperty('--fit',best.toFixed(4));
  }
  let t=null;
  const run=()=>{clearTimeout(t);t=setTimeout(fit,60);};
  fit(); setTimeout(fit,300); setTimeout(fit,1200);
  addEventListener('resize',run);
  addEventListener('load',run);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(run).catch(()=>{});
})();
