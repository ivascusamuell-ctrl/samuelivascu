/* ===== Carousel videos and titles from the two text files in Dropbox ===== */
function applyVideoUrls(text){
  // Each line: VIDEO N "youtube link". The number picks the box; text before the quote (if any) is a title.
  text.split('\n').map(l=>l.trim()).filter(Boolean).forEach(line=>{
    const quoteMatch=line.match(/"([^"]+)"/);
    const link=quoteMatch?quoteMatch[1]:'';
    const before=line.replace(/"[^"]*"/,'').trim();
    const numMatch=before.match(/(\d+)/);
    const elId=numMatch?parseInt(numMatch[1],10):0;
    if(!elId)return;
    const inlineTitle=before.replace(/^video\s*\d+\s*[-–—:.)]*\s*/i,'').replace(/^\d+\s*[-–—:.)]*\s*/,'').trim();
    if(inlineTitle){
      const lab=document.getElementById('video-label-'+elId);
      if(lab){lab.textContent=inlineTitle;lab.dataset.fromUrls='1';}
    }
    if(!link)return;
    const idMatch=link.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    const id=idMatch?idMatch[1]:link.trim();
    if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;
    const thumb=document.getElementById('yt-thumb-'+elId);
    const img=document.getElementById('yt-img-'+elId);
    if(thumb&&thumb.dataset.vid!==id){
      thumb.dataset.vid=id;
      if(img&&!img.dataset.custom){
        img.onerror=()=>{img.onerror=null;img.src='https://img.youtube.com/vi/'+id+'/hqdefault.jpg';};
        img.src='https://img.youtube.com/vi/'+id+'/maxresdefault.jpg';
      }
    }
  });
}
function applyVideoTitles(text){
  // "VIDEO N <title>" (quotes optional). No "VIDEO N"? Use the line order.
  text.split('\n').map(l=>l.trim()).filter(Boolean).forEach((line,i)=>{
    const m=line.match(/video\s*(\d+)\s*(.*)$/i);
    let boxN,rest;
    if(m){boxN=parseInt(m[1],10);rest=m[2];}else{boxN=i+1;rest=line;}
    const q=rest.match(/"([^"]*)"/);
    let title=q?q[1]:rest;
    title=title.replace(/^[\s"'\-–—:.)]+|[\s"']+$/g,'').trim();
    const el=document.getElementById('video-label-'+boxN);
    if(el&&title&&!el.dataset.fromUrls)el.textContent=title;
  });
}
(async function loadVideoBoxes(){
  try{
    const root=(await dbxAll()).filter(e=>e['.tag']==='file'&&e.path_lower.lastIndexOf('/')===0);
    const find=k=>root.find(e=>e.name.toLowerCase().includes(k));
    const get=f=>f?dbxDownload(f.path_lower).then(r=>r.text()).catch(()=>''):Promise.resolve('');
    const [urls,titles]=await Promise.all([get(find('video urls')),get(find('video boxes'))]);
    applyVideoUrls(urls);      // links first, so a title set there wins over the titles file
    applyVideoTitles(titles);
  }catch(e){ /* the carousel keeps the videos written into the page */ }
})();

/* ===== Mobile video wheel + scroll reveals ===== */
(function(){
  const mq=matchMedia('(max-width:700px)');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const wheel=document.querySelector('.videos');
  const prevBtn=document.querySelector('.car-arrow.prev');
  const nextBtn=document.querySelector('.car-arrow.next');
  if(wheel){
    const originals=Array.from(wheel.querySelectorAll('.video-card'));
    const N=originals.length;
    let cards=originals.slice();
    let clones=[];
    // ---- infinite loop: clone one set before and one after ----
    if(N>1){
      const mk=(orig,idx)=>{
        const c=orig.cloneNode(true);
        c.classList.add('clone','entered');
        c.dataset.idx=idx;
        c.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
        c.removeAttribute('id');
        const t=c.querySelector('.yt-thumb');
        if(t){t.removeAttribute('onclick');t.__bound=1;t.tabIndex=-1;t.addEventListener('click',()=>{if(t.dataset.vid)loadYT(t,t.dataset.vid);});}
        return c;
      };
      const before=document.createDocumentFragment(),after=document.createDocumentFragment();
      for(let s=0;s<2;s++)originals.forEach((o,i)=>{const c=mk(o,i);clones.push(c);before.appendChild(c);});
      for(let s=0;s<2;s++)originals.forEach((o,i)=>{const c=mk(o,i);clones.push(c);after.appendChild(c);});
      wheel.insertBefore(before,originals[0]);
      wheel.appendChild(after);
      cards=Array.from(wheel.querySelectorAll('.video-card'));
    }
    function syncClones(){
      clones.forEach(c=>{
        const o=originals[+c.dataset.idx]; if(!o)return;
        const ot=o.querySelector('.yt-thumb'),ct=c.querySelector('.yt-thumb');
        const oi=ot&&ot.querySelector('.yt-img'),ci=ct&&ct.querySelector('.yt-img');
        if(oi&&ci&&ci.src!==oi.src)ci.src=oi.src;
        if(ot&&ct&&ot.dataset.vid)ct.dataset.vid=ot.dataset.vid;
        const ol=o.querySelector('.video-label'),cl=c.querySelector('.video-label');
        if(ol&&cl&&cl.textContent!==ol.textContent)cl.textContent=ol.textContent;
      });
    }
    originals.forEach(o=>{try{new MutationObserver(syncClones).observe(o,{attributes:true,attributeFilter:['src','data-vid'],childList:true,characterData:true,subtree:true});}catch(e){}});
    [400,1200,2500,5000].forEach(t=>setTimeout(syncClones,t));

    // a hidden page (display:none) measures as zero - never act on those numbers
    function shown(){return wheel.clientWidth>0&&wheel.getClientRects().length>0;}
    function setW(){return (N>1&&cards.length>N)?(cards[N].offsetLeft-cards[0].offsetLeft):0;}
    let raf=null;
    const wide=matchMedia('(min-width:1700px) and (pointer:fine)');
    function cfg(){
      if(mq.matches)return {sc:0.26,op:0.55,play:1.10};
      // 4-up: outer cards sit further from centre, so ease the falloff to keep them legible
      if(wide.matches)return {sc:0.10,op:0.30,play:1.05};
      return {sc:0.14,op:0.45,play:1.05};
    }
    // Percentage widths round to sub-pixels, so sets aren't all the same width.
    // Jump by the exact offset between a card and its twin instead of an average.
    function loopFix(){
      if(smoothUntil>performance.now())return false;   // don't fight an in-flight arrow scroll
      if(cards.length<=N*2||!shown())return false;
      const rect=wheel.getBoundingClientRect(),mid=rect.left+rect.width/2;
      let bi=-1,bd=1e9;
      for(let i=0;i<cards.length;i++){
        const r=cards[i].getBoundingClientRect();
        const d=Math.abs(r.left+r.width/2-mid);
        if(d<bd){bd=d;bi=i;}
      }
      if(bi<0)return false;
      if(cards[bi].classList.contains('is-playing'))return false;   // never teleport away from a playing video
      let target=bi;
      while(target<N*2)target+=N;
      while(target>=N*3)target-=N;
      if(target===bi)return false;
      const delta=cards[target].offsetLeft-cards[bi].offsetLeft;
      if(!delta)return false;
      const prev=wheel.style.scrollBehavior;
      wheel.style.scrollBehavior='auto';
      wheel.scrollLeft=wheel.scrollLeft+delta;
      void wheel.offsetWidth;
      wheel.style.scrollBehavior=prev;
      return true;
    }
    function update(){
      raf=null;
      if(!shown())return;          // keep the last good look; re-measured when Home is shown again
      if(reduce.matches){cards.forEach(c=>{c.style.transform='';c.style.opacity='';c.style.zIndex='';});return;}
      const k=cfg();
      const rect=wheel.getBoundingClientRect();
      const mid=rect.left+rect.width/2;
      const st=(cards.length>1)?(cards[1].offsetLeft-cards[0].offsetLeft):rect.width;
      cards.forEach(c=>{
        const r=c.getBoundingClientRect();
        const d=st?((r.left+r.width/2-mid)/st):0;
        const a=Math.min(Math.abs(d)/1.6,1);
        const pop=c.__pop||1;
        if(c.classList.contains('is-playing')){
          c.style.transform='scale('+(k.play*pop).toFixed(3)+')';
          c.style.opacity='1'; c.style.zIndex='200';
        }else{
          c.style.transform='scale('+((1-k.sc*a)*pop).toFixed(3)+')';
          c.style.opacity=(1-k.op*a).toFixed(3);
          c.style.zIndex=String(100-Math.round(a*60));
        }
      });
    }
    function req(){if(!raf)raf=requestAnimationFrame(update)}
    window.__carouselSync=req;

    // ---- tactile "lock in" when a card settles in the centre ----
    let popCard=null,popStart=0,lockedEl=null,idleT=null,smoothUntil=0;
    function popTick(){
      if(!popCard)return;
      const t=(performance.now()-popStart)/520;
      if(t>=1){popCard.__pop=1;popCard=null;req();return;}
      // gentle rise-and-settle: starts and ends at exactly 1, no hard edges
      const e=Math.sin(Math.PI*t), damp=Math.pow(1-t,0.55);
      popCard.__pop=1+0.030*e*damp;
      req(); requestAnimationFrame(popTick);
    }
    const coarse=matchMedia('(pointer:coarse)');
    // iOS Safari has no Vibration API; a native switch control does fire a real haptic tap (iOS 17.4+)
    let iosTap=null;
    function initIosTap(){
      if(iosTap!==null)return;
      try{
        const label=document.createElement('label');
        label.setAttribute('aria-hidden','true');
        label.style.cssText='position:fixed;top:-64px;left:-64px;width:1px;height:1px;opacity:0;pointer-events:none';
        const inp=document.createElement('input');
        inp.type='checkbox'; inp.setAttribute('switch',''); inp.tabIndex=-1;
        label.appendChild(inp); document.body.appendChild(label);
        iosTap=label;
      }catch(e){iosTap=false;}
    }
    function haptic(){
      if(!coarse.matches)return;
      try{if(navigator.vibrate&&navigator.vibrate(35))return;}catch(e){}
      initIosTap();
      if(iosTap){try{iosTap.click();}catch(e){}}
    }
    window.__iosTap=function(){initIosTap();if(iosTap){try{iosTap.click();}catch(e){}}};
    function nearest(){
      if(!shown())return lockedEl;
      const rect=wheel.getBoundingClientRect(),mid=rect.left+rect.width/2;
      let best=null,bd=1e9;
      cards.forEach(c=>{const r=c.getBoundingClientRect();const d=Math.abs(r.left+r.width/2-mid);if(d<bd){bd=d;best=c;}});
      return best;
    }
    function settle(){
      // a teleport swaps in the twin card at the same spot - adopt it without re-firing
      smoothUntil=0;
      if(!shown())return;
      if(loopFix()){lockedEl=nearest();req();idleT=setTimeout(settle,90);return;}
      const c=nearest(); if(!c)return;
      // only lock once it has actually arrived in the centre
      const rect=wheel.getBoundingClientRect(),mid=rect.left+rect.width/2;
      const r=c.getBoundingClientRect();
      const st=(cards.length>1)?(cards[1].offsetLeft-cards[0].offsetLeft):rect.width;
      const off=st?Math.abs(r.left+r.width/2-mid)/st:0;
      if(off>0.16){idleT=setTimeout(settle,90);return;}
      // stranded between snap points (touch momentum died mid-way): ease onto the card
      if(off>0.02){
        smoothUntil=performance.now()+600;
        wheel.scrollTo({left:c.offsetLeft-(wheel.clientWidth-c.offsetWidth)/2,behavior:'smooth'});
        idleT=setTimeout(settle,320);
        return;
      }
      if(c!==lockedEl){
        lockedEl=c;
        document.querySelectorAll('.video-card.is-playing').forEach(pc=>{if(pc!==c)restoreThumb(pc);});
        if(!reduce.matches&&!popCard){popCard=c;popStart=performance.now();requestAnimationFrame(popTick);}
        haptic();
      }
      cards.forEach(x=>x.classList.toggle('centered',x===lockedEl));
      req();
    }
    function step(dir){
      if(!shown())return;
      const s=(cards.length>1)?(cards[1].offsetLeft-cards[0].offsetLeft):Math.round(wheel.clientWidth*0.5);
      smoothUntil=performance.now()+700;
      wheel.scrollBy({left:dir*s,behavior:'smooth'});
    }
    /* ---- idle auto-scroll: a slow drift on desktop after 5s of no interaction ---- */
    const AUTO_DELAY=5000, AUTO_SPEED=45;   // px per second
    let autoOn=false,autoRAF=null,autoIdle=null,autoLast=0,autoPos=0,onScreen=true,snapBack=null,lastInput=0,shownAt=0;
    function autoAllowed(){
      // Tied to the LAYOUT, not the input device: anything showing the desktop
      // layout drifts - including a phone set to "Request desktop site".
      return !mq.matches && !reduce.matches
        && !document.hidden && onScreen && shown()
        && !wheel.querySelector('.video-card.is-playing');
    }
    function markCentred(){
      const c=nearest();
      if(c&&c!==lockedEl){lockedEl=c;cards.forEach(x=>x.classList.toggle('centered',x===lockedEl));}
    }
    function autoTick(ts){
      if(!autoOn){autoRAF=null;return;}
      if(!shown()){stopAuto(false);return;}
      if(wheel.querySelector('.video-card.is-playing')){stopAuto(false);return;}
      if(!autoLast)autoLast=ts;
      const dt=Math.min(ts-autoLast,64)/1000; autoLast=ts;
      autoPos+=AUTO_SPEED*dt;
      wheel.scrollLeft=autoPos;
      autoRAF=requestAnimationFrame(autoTick);
    }
    function startAuto(){
      if(autoOn)return;
      if(!autoAllowed()){clearTimeout(autoIdle);autoIdle=setTimeout(startAuto,AUTO_DELAY);return;}
      autoOn=true; autoLast=0; autoPos=wheel.scrollLeft;
      clearTimeout(snapBack);
      wheel.style.scrollSnapType='none';   // snapping would fight a continuous drift
      autoRAF=requestAnimationFrame(autoTick);
    }
    function stopAuto(settleNow){
      clearTimeout(autoIdle);
      if(!autoOn)return;
      autoOn=false;
      if(autoRAF)cancelAnimationFrame(autoRAF); autoRAF=null;
      if(settleNow){
        const c=nearest();
        if(c){
          smoothUntil=performance.now()+700;
          wheel.scrollTo({left:c.offsetLeft-(wheel.clientWidth-c.offsetWidth)/2,behavior:'smooth'});
        }
        clearTimeout(snapBack);
        snapBack=setTimeout(()=>{wheel.style.scrollSnapType='';},760);
      }else{
        wheel.style.scrollSnapType='';
      }
    }
    function poke(){ lastInput=performance.now(); stopAuto(true); clearTimeout(autoIdle); autoIdle=setTimeout(startAuto,AUTO_DELAY); }
    ['wheel','pointerdown','touchstart','keydown'].forEach(ev=>
      wheel.addEventListener(ev,poke,{passive:true}));
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)stopAuto(false); else {clearTimeout(autoIdle);autoIdle=setTimeout(startAuto,AUTO_DELAY);}
    });
    try{
      new IntersectionObserver(es=>{
        onScreen=es[0].isIntersecting;
        if(!onScreen)stopAuto(false);
        else {clearTimeout(autoIdle);autoIdle=setTimeout(startAuto,AUTO_DELAY);}
      },{threshold:0.25}).observe(wheel);
    }catch(e){}
    window.__carouselPoke=poke;

    if(prevBtn){prevBtn.disabled=false;prevBtn.addEventListener('click',()=>{poke();haptic();step(-1);});}
    if(nextBtn){nextBtn.disabled=false;nextBtn.addEventListener('click',()=>{poke();haptic();step(1);});}
    wheel.addEventListener('scroll',()=>{
      // touch momentum + snap breaks if scrollLeft teleports mid-gesture: wrap live on fine pointers only
      if(!coarse.matches&&loopFix()){lockedEl=nearest(); if(autoOn)autoPos=wheel.scrollLeft;}
      req(); if(nextBtn)nextBtn.classList.remove('hint');
      if(autoOn){markCentred();return;}      // drifting: no snap, no pop, no haptic
      clearTimeout(idleT); idleT=setTimeout(settle,200);
    },{passive:true});
    clearTimeout(autoIdle); autoIdle=setTimeout(startAuto,AUTO_DELAY);
    addEventListener('resize',req);
    if(mq.addEventListener)mq.addEventListener('change',req);
    if(wide.addEventListener)wide.addEventListener('change',()=>{req();setTimeout(req,80);});
    originals.forEach(c=>c.addEventListener('animationend',()=>{c.classList.add('entered');req();},{once:true}));
    setTimeout(()=>{originals.forEach(c=>c.classList.add('entered'));req();},1300);
    // start on the middle (real) set so it can scroll both ways forever
    // Self-heal: put the same video back in the centre of the middle (real) set.
    // force = Home was just shown / first paint; otherwise skip if the visitor is mid-gesture.
    function reHome(force){
      if(!shown())return;
      if(cards.length<=N*2){req();return;}
      if(!force&&(autoOn||smoothUntil>performance.now()||performance.now()-lastInput<1200)){req();return;}
      if(force){stopAuto(false);clearTimeout(idleT);smoothUntil=0;}
      const playing=wheel.querySelector('.video-card.is-playing');
      const li=cards.indexOf(lockedEl);
      const tgt=playing||cards[N*2+(li>=0?li%N:0)];
      const rect=wheel.getBoundingClientRect(),r=tgt.getBoundingClientRect();
      const delta=(r.left+r.width/2)-(rect.left+rect.width/2);
      if(Math.abs(delta)>0.5){
        wheel.style.scrollBehavior='auto';
        wheel.scrollLeft=wheel.scrollLeft+delta;
        void wheel.offsetWidth;
        wheel.style.scrollBehavior='';
      }
      lockedEl=tgt;
      cards.forEach(x=>x.classList.toggle('centered',x===lockedEl));
      update();
    }
    function cameBack(){
      shownAt=performance.now();
      requestAnimationFrame(()=>{reHome(true);requestAnimationFrame(()=>reHome(false));});
      clearTimeout(autoIdle); autoIdle=setTimeout(startAuto,AUTO_DELAY);
    }
    window.__carouselHome=cameBack;
    // catches every way the size can change: page switch, slow fonts/CSS, scrollbar, rotation, URL bar
    let lastW=-1;
    try{
      new ResizeObserver(()=>{
        const w=wheel.clientWidth;
        if(w===lastW)return;
        const wasHidden=lastW<=0; lastW=w;
        if(!w){stopAuto(false);clearTimeout(idleT);return;}
        if(wasHidden)cameBack(); else requestAnimationFrame(()=>reHome(false));
      }).observe(wheel);
    }catch(e){}
    reHome(true); setTimeout(()=>reHome(false),120); setTimeout(()=>reHome(false),600);
    addEventListener('load',()=>{reHome(false);});
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>reHome(false)).catch(()=>{});
    addEventListener('pageshow',e=>{if(e.persisted)cameBack();});
    if(!reduce.matches&&nextBtn){
      setTimeout(()=>{nextBtn.classList.add('hint');setTimeout(()=>nextBtn.classList.remove('hint'),3600);},1400);
    }
    // ---- desktop only: drift on its own until the visitor takes over ----
    if(!coarse.matches&&!reduce.matches){
      const GAP=5000, RESUME=9000;
      let hovering=false, pausedUntil=0;
      const hold=()=>{pausedUntil=performance.now()+RESUME;};
      function canAuto(){
        return !hovering && !document.hidden && !autoOn && onScreen && shown()
          && performance.now()-shownAt>AUTO_DELAY
          && !wheel.querySelector('.video-card.is-playing')
          && performance.now()>pausedUntil;
      }
      const host=wheel.closest('.videos-wrap')||wheel;
      host.addEventListener('mouseenter',()=>{hovering=true;});
      host.addEventListener('mouseleave',()=>{hovering=false;});
      ['wheel','pointerdown','keydown'].forEach(ev=>host.addEventListener(ev,hold,{passive:true}));
      if(prevBtn)prevBtn.addEventListener('click',hold);
      if(nextBtn)nextBtn.addEventListener('click',hold);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)pausedUntil=performance.now()+1500;});
      setTimeout(()=>{setInterval(()=>{if(canAuto())step(1);},GAP);},3500);
    }
  }
  const els=document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){els.forEach(e=>e.classList.add('revealed'));}
  else{
    const io=new IntersectionObserver(entries=>{
      entries.forEach(en=>{if(en.isIntersecting){en.target.classList.add('revealed');io.unobserve(en.target);}});
    },{threshold:0.18,rootMargin:'0px 0px -6% 0px'});
    els.forEach(e=>io.observe(e));
  }
})();
