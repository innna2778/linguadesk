// Google Drive sync via user's own browser OAuth Client ID; scope limited to files created by this app.
const BASE='https://www.googleapis.com/drive/v3';
const UPLOAD='https://www.googleapis.com/upload/drive/v3';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const DATA_NAME='linguadesk-data.json';
// Canonical archive: the file already used by this PWA's Google OAuth client.
// The formerly separate chat-archive file was merged here in December 2026.
export const CANONICAL_FILE_ID='1citlNOth7n0P8X1SafmAv7daEjUnEpXJ';
const FOLDER_NAME='LinguaDesk · 语言学习档案';
let accessToken=null;

function loadGIS(){return new Promise((resolve,reject)=>{if(window.google?.accounts?.oauth2) return resolve();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=()=>resolve();s.onerror=()=>reject(new Error('Google 授权脚本未加载。请检查网络、拦截插件或 HTTPS 部署。'));document.head.appendChild(s)})}
export async function authorize(clientId){if(!clientId||!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId.trim()))throw Error('请先填写 Google Cloud 的 Web OAuth 客户端 ID。');if(!(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname)))throw Error('Google OAuth 需要 HTTPS 域名或 localhost 环境，直接打开 HTML 文件无法授权。');await loadGIS();return await new Promise((resolve,reject)=>{const client=window.google.accounts.oauth2.initTokenClient({client_id:clientId.trim(),scope:SCOPE,callback:response=>{if(response.error)reject(Error(response.error_description||response.error));else {accessToken=response.access_token;resolve(response)}}});client.requestAccessToken({prompt:'consent'});})}
export function isAuthorized(){return !!accessToken}
export function disconnect(){accessToken=null}
async function api(path,options={}){if(!accessToken)throw Error('请先连接 Google Drive。');const resp=await fetch(path.startsWith('http')?path:BASE+path,{...options,headers:{Authorization:`Bearer ${accessToken}`,...(options.headers||{})}});if(!resp.ok){const body=await resp.text();if(resp.status===401)accessToken=null;throw Error(`Google Drive 请求失败 (${resp.status})：${body.slice(0,360)}`)}return resp.status===204?null:resp.json()}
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
export async function getMetadata(id){return api('/files/'+encodeURIComponent(id)+'?fields=id,name,modifiedTime,size,mimeType,parents')}
export async function copyDataBackup(id,name){
 if(id!==CANONICAL_FILE_ID)throw Error('目标不是固定云端主档，禁止复制');
 const m=await getMetadata(id);
 if(m?.name!==DATA_NAME||!Array.isArray(m.parents)||m.parents.length!==1)throw Error('无法核对主档父目录，不执行备份');
 const back=await api('/files/'+encodeURIComponent(id)+'/copy?fields=id,name,mimeType,parents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,parents:m.parents})});
 if(!back?.id||back.name!==name||!back.parents?.includes(m.parents[0]))throw Error('备份文件位置未验证');
 return back;
}
