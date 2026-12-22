/* YouTube thumbnails: click or press Enter/Space to play in place */
function restoreThumb(card){
  if(!card)return;
  const t=card.querySelector('.yt-thumb');
  card.classList.remove('is-playing');
  if(!t||!t.__thumbHtml)return;
  t.innerHTML=t.__thumbHtml;
  const vid=t.dataset.vid;
  if(!t.__bound)t.onclick=()=>loadYT(t,t.dataset.vid);
  card.style.transform='';
  if(window.__carouselSync)window.__carouselSync();
}
function loadYT(el, id){
  if(!el.__thumbHtml)el.__thumbHtml=el.innerHTML;
  const iframe = document.createElement('iframe');
  iframe.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0';
  iframe.title = 'YouTube video player';
  iframe.allowFullscreen = true;
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  try{if(!audio.paused)audio.pause();}catch(err){}
  el.innerHTML = '';
  el.appendChild(iframe);
  el.onclick = null;
  const card = el.closest ? el.closest('.video-card') : null;
  if(card){
    document.querySelectorAll('.video-card.is-playing').forEach(c=>{if(c!==card)c.classList.remove('is-playing');});
    card.classList.add('is-playing');
    if(window.__carouselPoke)window.__carouselPoke();
    if(matchMedia('(pointer:coarse)').matches){
      try{if(!(navigator.vibrate&&navigator.vibrate(45))&&window.__iosTap)window.__iosTap();}catch(err){}
    }
    try{card.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});}catch(err){}
    if(window.__carouselSync)window.__carouselSync();
  }
}

/* ===== Carousel videos: Enter or Space plays the focused thumbnail ===== */
document.addEventListener('keydown',e=>{
  const t=e.target;
  if((e.key==='Enter'||e.key===' ')&&t&&t.classList&&t.classList.contains('yt-thumb')&&t.querySelector('img')){e.preventDefault();t.click();}
});
