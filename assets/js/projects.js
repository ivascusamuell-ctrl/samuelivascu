/* ===== Game download (Windows chip): prefer the live app-folder zip, fall back to the share link ===== */
(function(){
  var btn=document.getElementById('game-dl'); if(!btn)return;
  var PROXY='https://dropbox-proxy.ivascusamuell.workers.dev?endpoint=';
  var MATCH=/ninth|witch/i;              // find it even if the name is tweaked
  function post(ep,body){
    return fetch(PROXY+ep,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){if(!r.ok)throw 0;return r.json();});
  }
  function listAll(){
    var all=[],pages=0;
    function more(d){
      all=all.concat(d.entries||[]);
      if(d.has_more&&d.cursor&&++pages<10)return post('https://api.dropboxapi.com/2/files/list_folder/continue',{cursor:d.cursor}).then(more);
      return all;
    }
    return post('https://api.dropboxapi.com/2/files/list_folder',{path:'',recursive:true}).then(more);
  }
  listAll().then(function(entries){
      var f=entries.filter(function(e){
        return e['.tag']==='file'&&/\.zip$/i.test(e.name)&&MATCH.test(e.name)&&!/asset/i.test(e.path_lower);
      }).sort(function(a,b){return new Date(b.server_modified)-new Date(a.server_modified);})[0];   // newest upload wins
      if(!f)throw 0;
      return post('https://api.dropboxapi.com/2/files/get_temporary_link',{path:f.path_lower});
    })
    .then(function(r){if(r&&r.link){btn.href=r.link;btn.removeAttribute('target');btn.dataset.src='app-folder';}})
    .catch(function(){ /* share link already in href */ });
})();

/* ===== Featured trailer: keyboard play ===== */
(function(){
  var art=document.getElementById('feat-art'); if(!art)return;
  art.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&art.querySelector('img')){e.preventDefault();art.click();}});
})();

/* ===== Featured release: live status from Steam (via the steam-status worker) ===== */
(function(){
  var STATUS_URL='https://steam-status.ivascusamuell.workers.dev';
  var KEY='steam-status-5185320';
  var st=document.getElementById('feat-status'), desc=document.getElementById('feat-desc'),
      meta=document.getElementById('feat-meta'), btn=document.getElementById('feat-steam-btn'),
      winDl=document.getElementById('game-dl');
  if(!st)return;
  var ICONS={
    windows:'<svg width="10" height="10" viewBox="0 0 24 24"><path d="M0,0H11.377V11.372H0ZM12.623,0H24V11.372H12.623ZM0,12.623H11.377V24H0Zm12.623,0H24V24H12.623"/></svg>',
    mac:'',
    linux:''
  };
  function txt(s){var t=document.createElement('textarea');t.innerHTML=String(s||'');return t.value.trim().replace(/(\w)'(\w)/g,'$1\u2019$2');}
  function chip(html){var s=document.createElement('span');s.innerHTML=html;return s;}
  function apply(d){
    if(!d||!d.ok)return;
    var soon=!!d.coming_soon, date=txt(d.release_date);
    var label;
    if(soon) label=(date&&!/coming soon|to be announced|tba|tbd/i.test(date))?('Releases on Steam \u00b7 '+date):'Coming soon on Steam';
    else label=d.is_free?'Out now on Steam \u00b7 Free to play':'Out now on Steam';
    st.querySelector('.lbl').textContent=label;
    st.classList.toggle('is-out',!soon);
    var sd=txt(d.short_description); if(sd&&desc)desc.textContent=sd;
    if(meta){
      meta.innerHTML='';
      var pf=d.platforms||{};
      if(winDl)meta.appendChild(winDl); else if(pf.windows)meta.appendChild(chip(ICONS.windows+'Windows'));
      if(pf.mac)meta.appendChild(chip(ICONS.mac+'macOS'));
      if(pf.linux)meta.appendChild(chip(ICONS.linux+'Linux'));
      (d.genres||[]).slice(0,2).forEach(function(g){var c=document.createElement('span');c.textContent=txt(g);meta.appendChild(c);});
      if(!soon){
        var p=document.createElement('span');
        p.textContent=d.is_free?'Free':(d.price?(d.discount>0?('−'+d.discount+'% · '):'')+txt(d.price):'');
        if(p.textContent)meta.appendChild(p);
      }
    }
    if(btn){
      btn.querySelector('.lbl').textContent=soon?'Wishlist on Steam':(d.is_free?'Play free on Steam':'Get it on Steam');
      if(d.url&&/^https:\/\/store\.steampowered\.com\//.test(d.url))btn.href=d.url;
    }
  }
  try{var c=JSON.parse(localStorage.getItem(KEY)||'null');if(c)apply(c);}catch(e){}
  if(!window.fetch)return;
  fetch(STATUS_URL,{cache:'no-cache'})
    .then(function(r){if(!r.ok)throw 0;return r.json();})
    .then(function(d){if(d&&d.ok){apply(d);try{localStorage.setItem(KEY,JSON.stringify(d));}catch(e){}}})
    .catch(function(){});
})();

/* ===== Audio asset pack: find the "asset" folder in the Dropbox app folder and offer it as a zip ===== */
(function(){
  var btn=document.getElementById('asset-dl'); if(!btn)return;
  var PROXY='https://dropbox-proxy.ivascusamuell.workers.dev?endpoint=';
  var API='https://api.dropboxapi.com/2/', CONTENT='https://content.dropboxapi.com/2/';
  var MATCH=/asset/i;
  var lbl=btn.querySelector('.lbl'), label=lbl.textContent, folder=null;
  function post(ep,body){
    return fetch(PROXY+API+ep,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){if(!r.ok)throw r.status;return r.json();});
  }
  function listAll(){return window.__dbxAll();}
  function show(href){
    if(href){btn.href=href;btn.removeAttribute('target');}
    btn.hidden=false;
  }
  function dlLink(u){var v=u.replace(/([?&])dl=0/,'$1dl=1');return /[?&]dl=1/.test(v)?v:v+(v.indexOf('?')<0?'?':'&')+'dl=1';}
  // last resort: zip the folder on the fly through the proxy and save it
  function zipDownload(e){
    if(btn.getAttribute('href')!=='#')return;
    e.preventDefault(); if(!folder)return;
    btn.classList.add('is-busy'); lbl.textContent='Preparing download…';
    fetch(PROXY+CONTENT+'files/download_zip',{method:'POST',headers:{'Dropbox-API-Arg':JSON.stringify({path:folder.path_lower})}})
      .then(function(r){
        if(!r.ok||!r.body)return r.ok?r.blob():Promise.reject(r.status);
        var reader=r.body.getReader(),chunks=[],got=0;
        function pump(){return reader.read().then(function(x){
          if(x.done)return new Blob(chunks,{type:'application/zip'});
          chunks.push(x.value);got+=x.value.length;
          lbl.textContent='Downloading… '+(got/1048576).toFixed(1)+' MB';
          return pump();});}
        return pump();
      })
      .then(function(blob){
        var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=folder.name+'.zip';
        document.body.appendChild(a);a.click();a.remove();
        setTimeout(function(){URL.revokeObjectURL(a.href);},60000);
        lbl.textContent=label;
      })
      .catch(function(){lbl.textContent='Download failed – try again';setTimeout(function(){lbl.textContent=label;},3000);})
      .then(function(){btn.classList.remove('is-busy');});
  }
  btn.addEventListener('click',zipDownload);
  listAll().then(function(entries){
    var folders=entries.filter(function(e){return e['.tag']==='folder'&&MATCH.test(e.name);})
      .sort(function(a,b){return a.path_lower.split('/').length-b.path_lower.split('/').length;});
    folder=folders[0]; if(!folder)return;
    var inside=entries.filter(function(e){return e['.tag']==='file'&&e.path_lower.indexOf(folder.path_lower+'/')===0;});
    var zips=inside.filter(function(e){return /\.zip$/i.test(e.name);});
    // 1) a ready-made zip inside the folder: direct temporary link
    if(zips.length===1&&inside.length===1){
      return post('files/get_temporary_link',{path:zips[0].path_lower}).then(function(r){show(r.link);});
    }
    // 2) a shared link for the folder: Dropbox zips it natively with dl=1
    return post('sharing/list_shared_links',{path:folder.path_lower,direct_only:true})
      .then(function(r){var l=(r.links||[])[0];if(l&&l.url)return l.url;throw 0;})
      .catch(function(){return post('sharing/create_shared_link_with_settings',{path:folder.path_lower}).then(function(r){if(r.url)return r.url;throw 0;});})
      .then(function(u){show(dlLink(u));})
      // 3) no sharing permission: zip it through the proxy on click
      .catch(function(){show(null);});
  }).catch(function(){});
})();
