// Official lesson identity is independent of whether the original message survives.
export function hasApprovedSource(l){
 if(!l||![l.sourceRaw,l.sourceContent].some(s=>typeof s==='string'&&s.trim()))return false;
 if([l.sourceChatId,l.sourceUrl].some(s=>typeof s==='string'&&s.trim()))return true;
 if(typeof l.sourceCaptureNote!=='string'||!l.sourceCaptureNote.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(l.sourceDate||''))return false;
 return l.sourceCapture==='user-approved-regenerated'||l.sourceCapture==='user-approved-reconstructed'||(l.sourceCapture==='chat-transcript-and-user-screenshots'&&l.sourceDate==='2026-12-16'&&['math-chat-04','fr-chat-06'].includes(l.id));
}
