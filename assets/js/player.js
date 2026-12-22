/* ===== Dropbox player ===== */
let tracks=[];
const audio=document.getElementById('audioPlayer');
let current=-1;
const NOTE_CSS='padding:1rem;font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:var(--text-muted);opacity:0.6';
function formatTime(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function trackNote(msg){
  const list=document.getElementById('trackList');
  const d=document.createElement('div');d.style.cssText=NOTE_CSS;d.textContent=msg;
  list.innerHTML='';list.appendChild(d);
}
// A streamable link for a track. Nothing is downloaded until it is played.
function trackLink(i,fresh){
  const t=tracks[i];
  if(!fresh&&t.src&&(t.blob||Date.now()-t.at<3*3600*1000))return Promise.resolve(t.src);
  return dbxPost('files/get_temporary_link',{path:t.path})
    .then(d=>{if(!d||!d.link)throw new Error('no link');t.src=d.link;t.at=Date.now();t.blob=false;return t.src;})
    .catch(()=>dbxDownload(t.path).then(r=>r.blob()).then(b=>{t.src=URL.createObjectURL(b);t.blob=true;return t.src;}));
}
function setDuration(i,secs){
  const el=document.getElementById('trackdur'+i);
  if(el&&isFinite(secs)&&secs>0)el.textContent=formatTime(secs);
}
// Track lengths: read only each file's header, one at a time, and only once Projects is open.
let durationsStarted=false;
async function loadDurations(){
  if(durationsStarted||!tracks.length)return;
  durationsStarted=true;
  for(let i=0;i<tracks.length;i++){
    try{
      const src=await trackLink(i);
      await new Promise(done=>{
        const probe=new Audio();
        const end=()=>{probe.removeAttribute('src');try{probe.load();}catch(e){}done();};
        probe.preload='metadata';
        probe.addEventListener('loadedmetadata',()=>{setDuration(i,probe.duration);end();},{once:true});
        probe.addEventListener('error',end,{once:true});
        setTimeout(end,8000);
        probe.src=src;
      });
    }catch(e){}
  }
}
function projectsOpen(){const p=document.getElementById('projects');return !!p&&p.classList.contains('active');}
window.__projectsShown=loadDurations;

async function loadTracksFromDropbox(){
  const trackList=document.getElementById('trackList');
  try{
    const data=await dbxPost('files/list_folder',{path:'/Primary Showcase',recursive:false});
    const audioFiles=(data.entries||[])
      .filter(e=>e['.tag']==='file'&&/\.(mp3|wav|aac|m4a|flac|ogg)$/i.test(e.name))
      .sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
    if(!audioFiles.length){trackNote('No tracks found.');return;}
    tracks=audioFiles.map(f=>({
      name:f.name.replace(/\.[^.]+$/,'').replace(/^\d+[\s.\-)]+/,'').replace(/[-_]+/g,' ').trim(),
      path:f.path_lower
    }));
    trackList.innerHTML='';
    tracks.forEach((t,i)=>{
      const track=document.createElement('div');track.className='track';
      const row=document.createElement('div');row.className='track-row';
      const numSpan=document.createElement('span');numSpan.className='track-num';numSpan.textContent=String(i+1).padStart(2,'0');
      const btn=document.createElement('button');btn.type='button';btn.className='play-btn';btn.id='btn'+i;btn.setAttribute('aria-label','Play '+t.name);
      btn.innerHTML='<svg class="pi" width="7" height="9" viewBox="0 0 7 9"><path d="M0 0l7 4.5L0 9z"/></svg><svg class="pause-icon" width="7" height="9" viewBox="0 0 7 9"><rect x="0" y="0" width="2.5" height="9"/><rect x="4.5" y="0" width="2.5" height="9"/></svg>';
      const nameSpan=document.createElement('span');nameSpan.className='track-name';nameSpan.textContent=t.name;
      const durSpan=document.createElement('span');durSpan.className='track-duration';durSpan.id='trackdur'+i;durSpan.textContent='–:––';
      row.append(numSpan,btn,nameSpan,durSpan);
      const prog=document.createElement('div');prog.className='track-progress';prog.id='trackprog'+i;
      const fill=document.createElement('div');fill.className='track-progress-fill';fill.id='trackfill'+i;
      prog.appendChild(fill);
      track.append(row,prog);
      // the whole row plays, not just the small round button
      track.addEventListener('click',e=>{if(!e.target.closest('.track-progress'))playTrack(i);});
      trackList.appendChild(track);
    });
    if(projectsOpen())loadDurations();
  }catch(e){
    trackNote('Tracks could not be loaded. Please try again later.');
  }
}
// The list is only needed on Projects: load it straight away there, otherwise once the page is idle.
if(projectsOpen())loadTracksFromDropbox();
else{
  const later=()=>('requestIdleCallback' in window)?requestIdleCallback(loadTracksFromDropbox,{timeout:4000}):setTimeout(loadTracksFromDropbox,1200);
  if(document.readyState==='complete')later(); else addEventListener('load',later,{once:true});
}

function showProgress(i){
  document.querySelectorAll('.track-progress').forEach(p=>{p.style.display='none';});
  const prog=document.getElementById('trackprog'+i);if(prog)prog.style.display='block';
}
function clearTrack(i){
  const b=document.getElementById('btn'+i);if(b)b.classList.remove('playing');
  const f=document.getElementById('trackfill'+i);if(f)f.style.width='0%';
  const p=document.getElementById('trackprog'+i);if(p)p.style.display='none';
}
function startTrack(i,fresh,at){
  return trackLink(i,fresh).then(src=>{
    if(current!==i)return;                       // another track was chosen while this one was loading
    audio.src=src;
    if(at)audio.addEventListener('loadedmetadata',()=>{try{audio.currentTime=at;}catch(e){}},{once:true});
    return audio.play();
  });
}
function playTrack(i){
  if(!tracks[i])return;
  if(current===i){
    if(audio.paused)audio.play().catch(()=>{}); else audio.pause();
    return;
  }
  if(current>=0){audio.pause();clearTrack(current);}
  current=i;
  const btn=document.getElementById('btn'+i);if(btn)btn.classList.add('playing');
  showProgress(i);
  startTrack(i,false,0).catch(()=>{if(current===i){clearTrack(i);current=-1;}});
}
// the button always mirrors the real state (media keys, headphones, a video starting)
audio.addEventListener('play',()=>{const b=document.getElementById('btn'+current);if(b)b.classList.add('playing');tickProgress();});
audio.addEventListener('pause',()=>{const b=document.getElementById('btn'+current);if(b)b.classList.remove('playing');});
// a stream link that has expired (page left open for hours): fetch a new one and carry on
let retried=-1;
audio.addEventListener('error',()=>{
  if(current<0||!audio.src)return;
  const i=current,at=audio.currentTime||0;
  if(retried===i){clearTrack(i);current=-1;return;}
  retried=i;
  startTrack(i,true,at).catch(()=>{if(current===i){clearTrack(i);current=-1;}});
});
audio.addEventListener('playing',()=>{retried=-1;});
document.addEventListener('click',function(e){
  const prog=e.target.closest('.track-progress');
  if(!prog)return;
  e.stopPropagation();
  if(!audio.duration||!isFinite(audio.duration))return;
  const rect=prog.getBoundingClientRect();
  audio.currentTime=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*audio.duration;
  if(audio.paused)audio.play().catch(()=>{});
},true);
audio.addEventListener('loadedmetadata',()=>{if(current>=0)setDuration(current,audio.duration);});
// the progress bar only animates while something is playing
let progRAF=null;
function tickProgress(){
  if(progRAF)return;
  const step=()=>{
    progRAF=null;
    if(current>=0&&audio.duration){
      const fill=document.getElementById('trackfill'+current);
      if(fill)fill.style.width=(audio.currentTime/audio.duration*100)+'%';
    }
    if(!audio.paused&&!audio.ended)progRAF=requestAnimationFrame(step);
  };
  progRAF=requestAnimationFrame(step);
}
audio.addEventListener('seeked',tickProgress);
audio.addEventListener('ended',()=>{if(current>=0){clearTrack(current);current=-1;}});
