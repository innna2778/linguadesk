// Google Drive sync via user's own browser OAuth Client ID; scope limited to files created by this app.
const BASE='https://www.googleapis.com/drive/v3';
const UPLOAD='https://www.googleapis.com/upload/drive/v3';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const DATA_NAME='linguadesk-data.json';
// Canonical archive: the file already used by this PWA's Google OAuth client.
// The formerly separate chat-archive file was merged here in December 2026.
export const CANONICAL_FILE_ID='1citlNOth7n0P8X1SafmAv7daEjUnEpXJ';
const FOLDER_NAME='LinguaDesk · 语言学习档案';
const READ_SCOPE='https://www.googleapis.com/auth/drive.readonly';
let session=null, sdk=null, authorization=null;
function clientKey(clientId,publicationRead){return clientId.trim()+'|'+String(publicationRead);}
export function prepareAuthorization(){
 if(window.google?.accounts?.oauth2?.initTokenClient)return Promise.resolve();
 if(sdk)return sdk;
 sdk=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
  const finish=(error)=>{clearTimeout(timeout);script.onload=script.onerror=null;if(error){script.remove();reject(error);}else resolve();};
  const timeout=setTimeout(()=>finish(Error('Google 授权加载超时。请确认网络后重新点「手动同步」。')),12000);
  script.onload=()=>finish(window.google?.accounts?.oauth2?.initTokenClient?null:Error('Google 授权暂时不可用，请重试。'));
  script.onerror=()=>finish(Error('未能加载 Google 授权，请检查网络后重试。'));
  document.head.appendChild(script);
 }).catch(err=>{sdk=null;throw err;});
 return sdk;
}
export function authorize(clientId,{publicationRead=false}={}){
 if(!clientId||!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId.trim()))throw Error('请先填写 Google Cloud 的 Web OAuth 客户端 ID。');
 if(!(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname)))throw Error('Google OAuth 需要 HTTPS。');
 if(!window.google?.accounts?.oauth2?.initTokenClient){
  return prepareAuthorization().then(()=>{throw Error('Google 授权已就绪，请再点一次「手动同步」。');});
 }
 if(authorization)return authorization;
 const scope=SCOPE+(publicationRead?' '+READ_SCOPE:'');
 authorization=new Promise((resolve,reject)=>{
  let done=false;
  function finish(err){if(done)return;done=true;clearTimeout(timeout);if(err)reject(err);else resolve();}
  const timeout=setTimeout(()=>finish(Error('Google 授权超时。没有修改本机记录，可重新点「手动同步」。')),90000);
  try{
   const client=window.google.accounts.oauth2.initTokenClient({
    client_id:clientId.trim(),scope,include_granted_scopes:false,
    callback(response){
     if(done)return;
     if(response.error)return finish(Error('Google 未授权：'+response.error));
     const granted=new Set(String(response.scope??'').split(/\s+/));
     const seconds=Number(response.expires_in);
     if(!response.access_token||!Number.isFinite(seconds)||seconds<=0||!granted.has(SCOPE)||(publicationRead&&!granted.has(READ_SCOPE)))return finish(Error('Google 未授予所选权限，本次未同步。'));
     session={token:response.access_token,key:clientKey(clientId,publicationRead),read:publicationRead,expiresAt:Date.now()+seconds*1000};
     finish();
    },
    error_callback({type}={}){finish(Error(type==='popup_closed'?'你已关闭 Google 授权窗口，本次未同步。':type==='popup_failed_to_open'?'Google 授权窗口未打开，请允许此站点打开弹窗后重试。':'Google 授权窗口未返回结果，请重试。'));}
   });
   // No await before this call when the SDK has loaded: preserve the click gesture.
   client.requestAccessToken({prompt:''});
  }catch(err){finish(err);}
 }).finally(()=>{authorization=null;});
 return authorization;
}
export function isAuthorized(config){
 if(!session||Date.now()+2000>=session.expiresAt)return false;
 return !config||session.key===clientKey(config.clientId||'',config.publicationRead===true);
}
export function disconnect(){session=null;}
async function api(path,options={}){
 if(!isAuthorized())throw Error('Google 授权已过期，请点「手动同步」续连。');
 const current=session;
 const resp=await fetch(path.startsWith('http')?path:BASE+path,{...options,headers:{Authorization:`Bearer ${current.token}`,...(options.headers||{})}});
 if(!resp.ok){
  if(resp.status===401){if(session===current)session=null;throw Error('Google 授权已失效，请点「手动同步」续连。');}
  const body=await resp.text();throw Error(`Google Drive 请求失败 (${resp.status})：${body.slice(0,360)}`);
 }
 return resp.status===204?null:resp.json();
}
function escapeQuery(v){return v.replaceAll('\\','\\\\').replaceAll("'","\\'")}
async function findByName(name,mime){const q=`name = '${escapeQuery(name)}' and trashed = false${mime?` and mimeType = '${mime}'`:''}`;const r=await api(`/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime,mimeType),nextPageToken&pageSize=100&spaces=drive`);return r.files?.[0]||null}
async function getOrCreateFolder(){let folder=await findByName(FOLDER_NAME,'application/vnd.google-apps.folder');if(!folder)folder=await api('/files?fields=id,name',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:FOLDER_NAME,mimeType:'application/vnd.google-apps.folder'})});return folder}
export async function findData(){
  // Never pick the first same-named file in Google Drive. Multiple old folders
  // with identical titles exist; a name-only query silently selects the wrong one.
  try {
    const item=await getMetadata(CANONICAL_FILE_ID);
    if(item?.name!==DATA_NAME)throw Error('云端文件名称不符，已停止以防写错档案。');
    return item;
  } catch (e) {
    throw Error('无法访问固定的 LinguaDesk 云端主档案（ID 末尾：'+CANONICAL_FILE_ID.slice(-8)+'）。请确认登录原 Google 账号及 OAuth 授权；为防止新建第三份同名档案，本次同步已停止。原始错误：'+e.message);
  }
}
export async function readData(fileId){return api(`/files/${encodeURIComponent(fileId)}?alt=media`)}
export async function pushData(snapshot,existingId){
  if(existingId!==CANONICAL_FILE_ID)throw Error('目标不是固定的 LinguaDesk 主档案，已拒绝写入，防止出现第三份同名数据。');
  await api(`${UPLOAD}/files/${encodeURIComponent(existingId)}?uploadType=media&fields=id,modifiedTime`,{method:'PATCH',headers:{'Content-Type':'application/json;charset=utf-8'},body:JSON.stringify(snapshot)});
  return existingId;
}
export async function getMetadata(id){return api('/files/'+encodeURIComponent(id)+'?fields=id,name,modifiedTime,size,mimeType,parents,md5Checksum')}
export async function copyDataBackup(id,name){
 if(id!==CANONICAL_FILE_ID)throw Error('目标不是固定云端主档，禁止复制');
 const m=await getMetadata(id);
 if(m?.name!==DATA_NAME||!Array.isArray(m.parents)||m.parents.length!==1)throw Error('无法核对主档父目录，不执行备份');
 const back=await api('/files/'+encodeURIComponent(id)+'/copy?fields=id,name,mimeType,parents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,parents:m.parents})});
 if(!back?.id||back.name!==name||!back.parents?.includes(m.parents[0]))throw Error('备份文件位置未验证');
 return back;
}

// v2 immutable files are created by this same browser OAuth client in the verified legacy folder.
export async function ensureV2JSON(name,doc){
 if(!/^ld-math-module-pub-(atg|la04)-math-(atg|la04)-[0-9]{2}-[a-f0-9]{64}\.json$/.test(name)&&!/^ld-ai-pub-ai-ai-chat-[0-9]+-[a-f0-9]{64}\.json$/.test(name)&&!/^ld-v2-[a-zA-Z0-9_-]+\.json$/.test(name)&&!/^ld-chem-pub-chem-chem-chat-[0-9]+-[a-f0-9]{64}\.json$/.test(name)&&!/^ld-chem-ext-chem-chem-extra-[a-z0-9]+(?:-[a-z0-9]+)*-[0-9]+-[a-f0-9]{64}\.json$/.test(name))throw Error('分片文件名无效');
 const main=await findData(),meta=await getMetadata(main.id);const parent=meta.parents?.[0];
 if(meta.parents?.length!==1||parent!=='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV')throw Error('旧主档的实际目录不符，停止创建分片');
 const query=`trashed = false and '${escapeQuery(parent)}' in parents and name = '${escapeQuery(name)}'`;
 let all=[],token='';do{const page=await api('/files?q='+encodeURIComponent(query)+'&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents,modifiedTime,md5Checksum,size)&pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));if(page.incompleteSearch)throw Error('分片搜索结果不完整');all.push(...(page.files||[]));token=page.nextPageToken||'';}while(token);
 const {equal}=await import('./storage-v2.js');
 if(all.length>1)throw Error('云端同名分片重复，停止：'+name);
 if(all.length===1){const f=all[0];if(f.mimeType!=='application/json'||!f.parents?.includes(parent)||!equal(await readData(f.id),doc))throw Error('已有同名分片内容不符：'+name);return {id:f.id,created:false};}
 const boundary='ldv2_'+crypto.randomUUID().replaceAll('-','');const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify({name,mimeType:'application/json',parents:[parent]}),'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(doc),'\r\n--'+boundary+'--\r\n']);
 const result=await api(UPLOAD+'/files?uploadType=multipart&fields=id,name,mimeType,parents',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
 if(!result?.id||result.name!==name||!result.parents?.includes(parent)||!equal(await readData(result.id),doc))throw Error('新建分片回读验证失败：'+name);return {id:result.id,created:true};
}

export async function listV2Publications(){
 if(!isAuthorized()||!session?.read)throw Error('请在云端档案勾选跨应用只读权限并重新连接 Google Drive，确保能完整列出自动发布的新课。');
 const parent='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV';
 const query="trashed = false and '"+parent+"' in parents and name contains 'ld-v2-pub-'";
 let all=[],token='';do{const p=await api('/files?q='+encodeURIComponent(query)+'&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents)&pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));if(p.incompleteSearch)throw Error('增量文件搜索不完整');all.push(...(p.files||[]));token=p.nextPageToken||'';}while(token);return all;
}

export async function listChemPublications(){
 if(!isAuthorized()||!session?.read)throw Error("请启用跨应用只读权限以同步化学课程。");
 const parent="19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV";
 const query="trashed = false and '"+parent+"' in parents and name contains 'ld-chem-pub-'";
 let all=[],token="";do{const p=await api("/files?q="+encodeURIComponent(query)+"&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents)&pageSize=100"+(token?"&pageToken="+encodeURIComponent(token):""));if(p.incompleteSearch)throw Error("化学分片搜索不完整");all.push(...(p.files||[]));token=p.nextPageToken||"";}while(token);return all;
}

export async function listChemExtensions(){
 if(!isAuthorized()||!session?.read)throw Error("请启用跨应用只读权限以同步化学课程。");
 const parent="19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV";
 const query="trashed = false and '"+parent+"' in parents and name contains 'ld-chem-ext-'";
 let all=[],token="";do{const p=await api("/files?q="+encodeURIComponent(query)+"&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents)&pageSize=100"+(token?"&pageToken="+encodeURIComponent(token):""));if(p.incompleteSearch)throw Error("化学分片搜索不完整");all.push(...(p.files||[]));token=p.nextPageToken||"";}while(token);return all;
}

export async function listAiPublications(){
 if(!isAuthorized()||!session?.read)throw Error('请启用跨应用只读权限以同步人工智能课程。');
 const parent='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV';
 const query="trashed = false and '"+parent+"' in parents and name contains 'ld-ai-pub-'";
 let all=[],token='';do{const p=await api('/files?q='+encodeURIComponent(query)+'&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents)&pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));if(p.incompleteSearch)throw Error('人工智能分片搜索不完整');all.push(...(p.files||[]));token=p.nextPageToken||'';}while(token);return all;
}


export async function listMathModulePublications(module=null){
 if(module!==null&&!['atg','la04'].includes(module))throw Error('未知数学模块');
 if(!isAuthorized()||!session?.read)throw Error('请启用跨应用只读权限以同步数学模块。');
 const parent='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV';
 const prefix='ld-math-module-pub-'+(module?module+'-':'');
 const query="trashed = false and '"+parent+"' in parents and name contains '"+prefix+"'";
 let all=[],token='';do{const p=await api('/files?q='+encodeURIComponent(query)+'&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents)&pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));if(p.incompleteSearch)throw Error('数学模块分片搜索不完整');all.push(...(p.files||[]));token=p.nextPageToken||'';}while(token);return all;
}
