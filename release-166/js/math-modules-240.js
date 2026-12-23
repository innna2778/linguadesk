// Mathematical module identity is independent of the historic global math counter.
// Reserved internal numbers prevent collisions with the immutable math-chat-NN archive.
export const MATH_MODULES=Object.freeze([
 {id:'riemann',label:'黎曼猜想',code:'RH',total:17,description:'指数、复数、素数与 ζ 函数'},
 {id:'atg',label:'算术张量几何',code:'ATG',total:30,offset:1000,description:'线性代数、张量、数论与前沿研究'},
 {id:'la04',label:'线性代数',code:'LA',total:64,offset:2000,description:'Gilbert Strang《Introduction to Linear Algebra》第 4 版'}
]);
export const moduleById=id=>MATH_MODULES.find(x=>x.id===id);
export function mathModule(l){
 if(l?.lang!=='math')return null;
 const m=/^math-(atg|la04)-(\d{2})$/.exec(l.id||'');
 if(m){const d=moduleById(m[1]),n=Number(m[2]);return n>=1&&n<=d.total&&l.number===d.offset+n?d:null;}
 if(/^math-chat-\d+$/.test(l.id||'')&&l.number>=1&&l.number<=17||/^math-review-\d{2}-\d+$/.test(l.id||''))return moduleById('riemann');
 return null;
}
export function moduleNumber(l){const m=mathModule(l);return m?.offset?l.number-m.offset:l?.number;}
export function moduleProgress(rows,completed,id){
 const matching=rows.filter(l=>mathModule(l)?.id===id&&l.track!=='extension'&&l.resourceType!=='review');
 return {published:matching.length,completed:matching.filter(l=>completed[l.id]).length};
}
export function independentMath(l){return !!mathModule(l)?.offset;}
