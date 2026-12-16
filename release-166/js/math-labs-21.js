// Native, allowlisted interactive labs. Cloud course text is never executed.
function partialExp(x,n){let s=1,t=1;for(let k=1;k<=n;k++){t*=x/k;s+=t}return s}
function labModel(type,p){
 const samples=(a,b,f,n=160)=>Array.from({length:n+1},(_,i)=>{const x=a+(b-a)*i/n;return [x,f(x)]});
 const line=(name,color,points,dash=false)=>({name,color,points,dash});
 const blue='#3698dc',orange='#ec9e35',green='#28a88b';
 if(type==='maclaurin-exp'){const {n,x}=p;const a=Math.exp(x),b=partialExp(x,n);return {lines:[line('eˣ',blue,samples(-2,2,Math.exp)),line('Pₙ(x)',orange,samples(-2,2,t=>partialExp(t,n)),true)],points:[[x,a,blue],[x,b,orange]],metrics:[['真实值',a],['近似值',b],['绝对误差',Math.abs(a-b)]]}}
 if(type==='exp-tangent'){const {x}=p,y=Math.exp(x);return {lines:[line('eˣ',blue,samples(-2,2,Math.exp)),line('切线',orange,samples(-2,2,t=>y*(1+t-x)),true)],points:[[x,y,orange]],metrics:[['函数值',y],['切线斜率',y]]}}
 if(type==='exp-integral'){const {b}=p;return {lines:[line('eˣ',blue,samples(0,3,Math.exp))],fill:samples(0,b,Math.exp),points:[[b,Math.exp(b),blue]],metrics:[['积分面积',Math.expm1(b)],['上限',b]]}}
 if(type==='factorial-series'){const {n}=p;return {lines:[line('部分和',blue,Array.from({length:16},(_,k)=>[k,partialExp(1,k)])),line('e',green,[[0,Math.E],[15,Math.E]],true)],points:[[n,partialExp(1,n),orange]],metrics:[['部分和',partialExp(1,n)],['误差',Math.abs(Math.E-partialExp(1,n))]]}}
 if(type==='compound-limit'){const {n}=p;const value=Math.exp(n*Math.log1p(1/n));return {lines:[line('(1+1/n)ⁿ',blue,samples(1,365,k=>Math.exp(k*Math.log1p(1/k)))),line('e',green,[[1,Math.E],[365,Math.E]],true)],points:[[n,value,orange]],metrics:[['复利终值（本金1，年利率100%）',value],['与 e 的差',Math.E-value]]}}
 return null;
}
const specs={"compound-limit":{"title":"连续复利与极限","formula":"(1+1/n)ⁿ → e","controls":[["n","一年内复利次数",1,365,1,12]]},"exp-tangent":{"title":"指数函数的切线","formula":"f(x)=eˣ，f′(x)=eˣ","controls":[["x","切点 x",-1.5,1.5,0.1,0.5]]},"exp-integral":{"title":"指数函数积分面积","formula":"∫₀ᵇ eˣ dx = eᵇ−1","controls":[["b","积分上限 b",0,3,0.1,1]]},"factorial-series":{"title":"阶乘级数的收敛","formula":"Sₙ=Σₖ₌₀ⁿ 1/k!","controls":[["n","最高阶数 n",0,15,1,3]]},"maclaurin-exp":{"title":"麦克劳林级数逼近","formula":"Pₙ(x)=Σₖ₌₀ⁿ xᵏ/k!","controls":[["n","展开阶数 n",0,12,1,2],["x","取样位置 x",-2,2,0.1,1]]}};
const legacy={"math-chat-01":["compound-limit"],"math-chat-02":["exp-tangent","exp-integral"],"math-chat-03":["factorial-series"],"math-chat-04":["maclaurin-exp"]};
function el(tag,cls,text){const d=document.createElement(tag);if(cls)d.className=cls;if(text!==undefined)d.textContent=text;return d}
function drawChart(svg,m){
 const pts=m.lines.flatMap(l=>l.points);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);let xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(0,...ys),ymax=Math.max(1,...ys);const span=ymax-ymin||1;ymin-=span*.04;ymax+=span*.07;
 const X=x=>40+(x-xmin)/(xmax-xmin||1)*286,Y=y=>20+(ymax-y)/(ymax-ymin)*184;
 const ns='http://www.w3.org/2000/svg';function add(tag,attrs,text){const a=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));if(text!==undefined)a.textContent=text;svg.append(a)}
 svg.replaceChildren();svg.setAttribute('viewBox','0 0 350 234');svg.setAttribute('role','img');svg.setAttribute('aria-label','实时函数曲线');
 for(let i=0;i<=4;i++){const x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;add('line',{x1:X(x),x2:X(x),y1:20,y2:204,stroke:'currentColor',opacity:.12});add('line',{x1:40,x2:326,y1:Y(y),y2:Y(y),stroke:'currentColor',opacity:.12});add('text',{x:X(x),y:222,'text-anchor':'middle','font-size':10,fill:'currentColor'},Number(x.toFixed(2)));add('text',{x:35,y:Y(y)+3,'text-anchor':'end','font-size':10,fill:'currentColor'},Number(y.toFixed(2)))}
 add('line',{x1:40,x2:326,y1:Y(0),y2:Y(0),stroke:'currentColor',opacity:.6});
 const path=p=>p.map(([x,y],i)=>(i?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join(' ');
 if(m.fill?.length){const f=m.fill;add('path',{d:path(f)+' L'+X(f.at(-1)[0])+' '+Y(0)+' L'+X(f[0][0])+' '+Y(0)+' Z',fill:'#3698dc',opacity:.2})}
 for(const l of m.lines)add('path',{d:path(l.points),fill:'none',stroke:l.color,'stroke-width':2.5,'stroke-dasharray':l.dash?'5 3':'none'});
 for(const [x,y,color] of m.points||[])add('circle',{cx:X(x),cy:Y(y),r:4,fill:color,stroke:'currentColor','stroke-width':.5});
}
export function mountMathLabs(root,lesson){
 if(!root||lesson?.lang!=='math')return;
 const requested=Array.isArray(lesson.interactiveLabs)?lesson.interactiveLabs.map(x=>typeof x==='string'?x:x?.type):[];
 const types=[...new Set([...(legacy[lesson.id]||[]),...requested])].filter(x=>Object.hasOwn(specs,x)).slice(0,6);
 if(!types.length)return;
 root.append(el('h2','chapter','数学实验室 · 互动函数演示'));
 for(const type of types){
 const spec=specs[type],p={},inputs=[];const panel=el('section','panel ld-lab');panel.append(el('h3','',spec.title),el('p','math-formula',spec.formula));const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('ld-lab-chart');const metrics=el('div','ld-lab-metrics'),legend=el('p','small muted');
 const update=()=>{const m=labModel(type,p);drawChart(svg,m);metrics.replaceChildren();for(const [label,value] of m.metrics){const box=el('div','ld-lab-value');box.append(el('small','muted',label),el('strong','',value===0?'0':Math.abs(value)<.0001?value.toExponential(5):value.toFixed(7)));metrics.append(box)}legend.textContent=m.lines.map(l=>l.name).join(' · ')};
 for(const [id,label,min,max,step,initial] of spec.controls){p[id]=initial;const wrap=el('label','ld-lab-control'),title=el('span','',label),value=el('output','',String(initial)),input=el('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=initial;input.setAttribute('aria-label',label);wrap.append(title,value,input);input.addEventListener('input',()=>{p[id]=Number(input.value);value.textContent=input.value;update()});inputs.push({id,input,value,initial});panel.append(wrap)}
 panel.append(svg,legend,metrics);const reset=el('button','btn secondary','重置实验');reset.type='button';reset.addEventListener('click',()=>{for(const a of inputs){p[a.id]=a.initial;a.input.value=a.initial;a.value.textContent=a.initial}update()});panel.append(reset);root.append(panel);update();
 }
}
export {partialExp,labModel};
