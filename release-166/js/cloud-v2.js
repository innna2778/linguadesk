// Safe dual-format migration. Old fixed primary remains authoritative until all publishers are switched.
import {partitionDocument,restorePartitions,equal,hash} from './storage-v2.js';
export async function migrateCloudV2(drive,{onStatus=()=>{}}={}){
 const base=await drive.findData();const before=await drive.getMetadata(base.id);const doc=await drive.readData(base.id);const afterRead=await drive.getMetadata(base.id);
 const unchanged=(a,b)=>a.modifiedTime===b.modifiedTime&&a.size===b.size&&a.md5Checksum===b.md5Checksum;
 if(!unchanged(before,afterRead))throw Error('读取期间旧主档已变化，停止迁移，请重试');
 const {manifest,parts}=await partitionDocument(doc);let created=0,reused=0;
 for(let i=0;i<parts.length;i++){const p=parts[i];onStatus(`${i+1}/${parts.length} · ${p.key}`);const result=await drive.ensureV2JSON(p.name,p.payload);manifest.parts[i].fileId=result.id;result.created?created++:reused++;}
 // A complete readback, then publish a new immutable manifest. No partially verified manifest can be selected.
 const restored=await restorePartitions(manifest,p=>drive.readData(p.fileId));if(!equal(restored,doc))throw Error('分片还原与旧主档内容不一致');
 const latest=await drive.getMetadata(base.id);if(!unchanged(afterRead,latest))throw Error('迁移期间旧主档出现新写入，分片保留但未发布索引；请重试');
 manifest.legacyFileId=base.id;const filename='ld-v2-manifest-'+await hash(manifest)+'.json';const m=await drive.ensureV2JSON(filename,manifest);if(!equal(await drive.readData(m.id),manifest))throw Error('索引回读失败');
 const final=await drive.getMetadata(base.id);if(!unchanged(latest,final))throw Error('旧主档在索引发布后变化；索引只是历史快照，不可作为主档');
 return {manifestId:m.id,manifest,created,reused,legacyUnchanged:true};
}
export async function loadVerifiedManifest(drive,id){const meta=await drive.getMetadata(id);const m=await drive.readData(id);if(meta.parents?.length!==1||meta.parents[0]!=='19QGEkYqTqh960oJTRIkAc3YsP2sZzCmV'||m?.app!=='LinguaDesk'||m.schemaVersion!==2||m.legacyFileId!==drive.CANONICAL_FILE_ID||meta.name!=='ld-v2-manifest-'+await hash(m)+'.json')throw Error('分科索引身份或校验失败');return m;}
export async function readSubject(drive,manifest,lang){const ids=new Set(manifest.catalog.filter(l=>l.lang===lang).map(l=>l.id));const result=[],seen=new Set();for(const p of manifest.parts.filter(p=>p.key.startsWith('courses-'+lang+'-'))){const payload=await drive.readData(p.fileId);if(await hash(payload)!==p.hash||payload.type!=='courses'||!Array.isArray(payload.items))throw Error('科目分片校验失败：'+p.key);for(const l of payload.items){if(l.lang!==lang)throw Error('科目分片包含错误语言');if(ids.has(l.id)){if(seen.has(l.id))throw Error('科目分片包含重复课程');seen.add(l.id);result.push(l);}}}if(seen.size!==ids.size)throw Error('科目索引缺少课程正文');return result;}

