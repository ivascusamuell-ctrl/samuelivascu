/* ===== Dropbox, through the proxy worker ===== */
const DBX='https://dropbox-proxy.ivascusamuell.workers.dev?endpoint=';
const DBX_API='https://api.dropboxapi.com/2/', DBX_CONTENT='https://content.dropboxapi.com/2/';
// header-safe JSON: accented file names must be escaped or the request is rejected
function dbxArg(o){return JSON.stringify(o).replace(/[\u007f-￿]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));}
function dbxPost(ep,body){
  return fetch(DBX+DBX_API+ep,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(r=>{if(!r.ok)throw new Error('Dropbox '+r.status);return r.json();});
}
function dbxDownload(path){
  return fetch(DBX+DBX_CONTENT+'files/download',{method:'POST',headers:{'Dropbox-API-Arg':dbxArg({path})}})
    .then(r=>{if(!r.ok)throw new Error('Dropbox '+r.status);return r;});
}
// one listing of the whole app folder, shared by everything that needs it
let dbxAllP=null;
function dbxAll(){
  if(!dbxAllP){
    dbxAllP=(async()=>{
      let d=await dbxPost('files/list_folder',{path:'',recursive:true});
      let all=d.entries||[],pages=0;
      while(d.has_more&&d.cursor&&++pages<10){
        d=await dbxPost('files/list_folder/continue',{cursor:d.cursor});
        all=all.concat(d.entries||[]);
      }
      return all;
    })();
    dbxAllP.catch(()=>{dbxAllP=null;});
  }
  return dbxAllP;
}
window.__dbxAll=dbxAll;
