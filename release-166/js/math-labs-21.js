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
 if(type==='exp-growth-decay'){const {k,t}=p;const g=x=>100*Math.exp(k*x),d=x=>100*Math.exp(-k*x);return {lines:[line('指数增长',blue,samples(0,5,g)),line('指数衰减',green,samples(0,5,d))],points:[[t,g(t),blue],[t,d(t),green]],cursor:t,metrics:[['指数增长',g(t),2],['指数衰减',d(t),2],['半衰期 / 翻倍时间',Math.log(2)/k,3]]}}
 if(type==='complex-spiral'){const {a,omega,t}=p;const at=u=>[4*Math.exp(a*u)*Math.cos(omega*u),4*Math.exp(a*u)*Math.sin(omega*u)];const points=samples(0,6,at).map(x=>x[1]);return {plane:true,lines:[line('复指数轨迹',blue,points)],points:[[...at(t),orange]],metrics:[['半径 (m)',4*Math.exp(a*t),3],['相位 (rad)',omega*t,3],['速度 (m/s)',4*Math.exp(a*t)*Math.hypot(a,omega),3]]}}
 if(type==='camera-exp-smoothing'){const {lambda,t}=p;const distance=100*Math.exp(-lambda*t);return {lines:[],camera:1-distance/100,metrics:[['剩余距离 (cm)',distance,2],['30 FPS 每帧插值系数',-Math.expm1(-lambda/30),5],['60 FPS 每帧插值系数',-Math.expm1(-lambda/60),5]]}}
 return null;
}
const specs={"compound-limit":{"title":"连续复利与极限","formula":"(1+1/n)ⁿ → e","controls":[["n","一年内复利次数",1,365,1,12]]},"exp-tangent":{"title":"指数函数的切线","formula":"f(x)=eˣ，f′(x)=eˣ","controls":[["x","切点 x",-1.5,1.5,0.1,0.5]]},"exp-integral":{"title":"指数函数积分面积","formula":"∫₀ᵇ eˣ dx = eᵇ−1","controls":[["b","积分上限 b",0,3,0.1,1]]},"factorial-series":{"title":"阶乘级数的收敛","formula":"Sₙ=Σₖ₌₀ⁿ 1/k!","controls":[["n","最高阶数 n",0,15,1,3]]},"maclaurin-exp":{"title":"麦克劳林级数逼近","formula":"Pₙ(x)=Σₖ₌₀ⁿ xᵏ/k!","controls":[["n","展开阶数 n",0,12,1,2],["x","取样位置 x",-2,2,0.1,1]]}};
Object.assign(specs,{'exp-growth-decay':{title:'指数增长与衰减实验',formula:'初始数量 100 · y(t)=100e^(±kt)',controls:[['k','变化率绝对值 k',0.1,0.6,0.05,0.2],['t','经过时间 t',0,5,0.1,3]]},'camera-exp-smoothing':{title:'摄像机指数平滑模拟',formula:'初始误差 100 cm · d(t)=100e^(−λt)',controls:[['lambda','平滑系数 λ (s⁻¹)',1,12,0.5,4],['t','经过时间 (s)',0,2,0.01,0.25]]}});
Object.assign(specs,{'complex-spiral':{title:'复指数螺旋实验',formula:'z(t)=4e^((a+iω)t)',controls:[['a','增长率 a (s⁻¹)',-0.5,0.25,0.025,-0.35],['omega','角速度 ω (rad/s)',-3.14,3.14,0.01,1.57],['t','时间 (s)',0,6,0.05,2]]}});
const legacy={"math-chat-10":["complex-spiral"],"math-chat-01":["compound-limit"],"math-chat-02":["exp-tangent","exp-integral"],"math-chat-03":["factorial-series"],"math-chat-04":["maclaurin-exp"],"math-chat-05":["exp-growth-decay","camera-exp-smoothing"],"math-review-04-01":["maclaurin-exp"]};
function el(tag,cls,text){const d=document.createElement(tag);if(cls)d.className=cls;if(text!==undefined)d.textContent=text;return d}
function drawChart(svg,m){
 if(m.plane){svg.replaceChildren();svg.setAttribute('viewBox','0 0 350 350');svg.setAttribute('role','img');svg.setAttribute('aria-label','等比例复平面螺旋轨迹');const add=(tag,attrs,text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;svg.append(e)};const bound=Math.max(4,...m.lines.flatMap(l=>l.points.map(([x,y])=>Math.max(Math.abs(x),Math.abs(y)))))*1.1,S=147/bound,X=x=>175+x*S,Y=y=>175-y*S;
 add('line',{x1:20,x2:330,y1:175,y2:175,stroke:'currentColor',opacity:.5});add('line',{x1:175,x2:175,y1:20,y2:330,stroke:'currentColor',opacity:.5});add('text',{x:330,y:169,fill:'currentColor','font-size':12},'x');add('text',{x:181,y:23,fill:'currentColor','font-size':12},'y');
 for(const l of m.lines)add('polyline',{points:l.points.map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' '),fill:'none',stroke:l.color,'stroke-width':2.5});
 for(const [x,y,c] of m.points){add('line',{x1:175,y1:175,x2:X(x),y2:Y(y),stroke:c,'stroke-width':2,'stroke-dasharray':'5 3'});add('circle',{cx:X(x),cy:Y(y),r:5,fill:c});}return;}

 if(Number.isFinite(m.camera)){svg.replaceChildren();svg.setAttribute('viewBox','0 0 350 148');svg.setAttribute('role','img');svg.setAttribute('aria-label','摄像机与目标之间的实时距离');const add=(tag,attrs,text)=>{const a=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));if(text!==undefined)a.textContent=text;svg.append(a)};const x=30+280*m.camera;add('line',{x1:30,x2:310,y1:75,y2:75,stroke:'currentColor',opacity:.3,'stroke-width':3});add('line',{x1:x,x2:310,y1:75,y2:75,stroke:'#3698dc','stroke-dasharray':'5 4'});add('circle',{cx:310,cy:75,r:12,fill:'none',stroke:'#28a88b','stroke-width':2});add('circle',{cx:310,cy:75,r:4,fill:'#28a88b'});add('rect',{x:x-13,y:65,width:23,height:20,rx:4,fill:'#3698dc'});add('path',{d:'M'+(x+10)+' 70 L'+(x+19)+' 64 V86 L'+(x+10)+' 80 Z',fill:'#3698dc'});add('text',{x:Math.min(282,Math.max(45,x)),y:48,'text-anchor':'middle','font-size':12,fill:'currentColor'},'Camera');add('text',{x:310,y:108,'text-anchor':'middle','font-size':11,fill:'currentColor'},'Target');add('text',{x:30,y:108,'text-anchor':'middle','font-size':11,fill:'currentColor'},'起点');return;}
 const pts=m.lines.flatMap(l=>l.points);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);let xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(0,...ys),ymax=Math.max(1,...ys);const span=ymax-ymin||1;ymin-=span*.04;ymax+=span*.07;
 const X=x=>40+(x-xmin)/(xmax-xmin||1)*286,Y=y=>20+(ymax-y)/(ymax-ymin)*184;
 const ns='http://www.w3.org/2000/svg';function add(tag,attrs,text){const a=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));if(text!==undefined)a.textContent=text;svg.append(a)}
 svg.replaceChildren();svg.setAttribute('viewBox','0 0 350 234');svg.setAttribute('role','img');svg.setAttribute('aria-label','实时函数曲线');
 for(let i=0;i<=4;i++){const x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;add('line',{x1:X(x),x2:X(x),y1:20,y2:204,stroke:'currentColor',opacity:.12});add('line',{x1:40,x2:326,y1:Y(y),y2:Y(y),stroke:'currentColor',opacity:.12});add('text',{x:X(x),y:222,'text-anchor':'middle','font-size':10,fill:'currentColor'},Number(x.toFixed(2)));add('text',{x:35,y:Y(y)+3,'text-anchor':'end','font-size':10,fill:'currentColor'},Number(y.toFixed(2)))}
 add('line',{x1:40,x2:326,y1:Y(0),y2:Y(0),stroke:'currentColor',opacity:.6});
 const path=p=>p.map(([x,y],i)=>(i?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join(' ');
 if(m.fill?.length){const f=m.fill;add('path',{d:path(f)+' L'+X(f.at(-1)[0])+' '+Y(0)+' L'+X(f[0][0])+' '+Y(0)+' Z',fill:'#3698dc',opacity:.2})}
 for(const l of m.lines)add('path',{d:path(l.points),fill:'none',stroke:l.color,'stroke-width':2.5,'stroke-dasharray':l.dash?'5 3':'none'});
 if(Number.isFinite(m.cursor))add('line',{x1:X(m.cursor),x2:X(m.cursor),y1:20,y2:204,stroke:'currentColor',opacity:.5,'stroke-dasharray':'4 4'});
 for(const [x,y,color] of m.points||[])add('circle',{cx:X(x),cy:Y(y),r:4,fill:color,stroke:'currentColor','stroke-width':.5});
}
export function mountMathLabs(root,lesson,onlyType=null){
 if(!root||lesson?.lang!=='math')return;
 const requested=Array.isArray(lesson.interactiveLabs)?lesson.interactiveLabs.map(x=>typeof x==='string'?x:x?.type):[];
 const types=[...new Set([...(legacy[lesson.id]||[]),...requested])].filter(x=>Object.hasOwn(specs,x)&&(!onlyType||x===onlyType)).slice(0,6);
 if(!types.length)return;
 if(!onlyType)root.append(el('h2','chapter','数学实验室 · 互动函数演示'));
 for(const type of types){
 const spec=type==='maclaurin-exp'&&lesson.id==='math-review-04-01'?{...specs[type],controls:[['n','展开阶数 n',0,15,1,3],['x','取样位置 x',-2,2,0.1,1]]}:specs[type],p={},inputs=[];const panel=el('section','panel ld-lab');panel.append(el('h3','',spec.title),el('p','math-formula',spec.formula));const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('ld-lab-chart');const metrics=el('div','ld-lab-metrics'),legend=el('p','small muted');
 const update=()=>{const m=labModel(type,p);drawChart(svg,m);metrics.replaceChildren();for(const [label,value,digits] of m.metrics){const box=el('div','ld-lab-value');box.append(el('small','muted',label),el('strong','',value===0?'0':Math.abs(value)<.0001?value.toExponential(5):value.toFixed(digits??7)));metrics.append(box)}legend.textContent=m.lines.map(l=>l.name).join(' · ');legend.hidden=!m.lines.length};
 for(const [id,label,min,max,step,initial] of spec.controls){p[id]=initial;const wrap=el('label','ld-lab-control'),title=el('span','',label),value=el('output','',String(initial)),input=el('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=initial;input.setAttribute('aria-label',label);wrap.append(title,value,input);input.addEventListener('input',()=>{p[id]=Number(input.value);value.textContent=input.value;update()});inputs.push({id,input,value,initial});panel.append(wrap)}
 panel.append(svg,legend,metrics);const reset=el('button','btn secondary','重置实验');reset.type='button';reset.addEventListener('click',()=>{for(const a of inputs){p[a.id]=a.initial;a.input.value=a.initial;a.value.textContent=a.initial}update()});panel.append(reset);root.append(panel);update();
 }
}
export {partialExp,labModel};
