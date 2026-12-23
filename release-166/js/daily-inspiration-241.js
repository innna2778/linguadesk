// A tiny offline deck; never fetches or appends content, only remembers today's dismissal.
import {dateLocal,htmlSafe as e} from './engine.js';
const LINES=[
 ['数学','从一个例子开始，再寻找它背后的规律。'],
 ['罗马尼亚语','Încet, dar sigur. · 慢慢来，但稳稳前进。'],
 ['数学','向量既可以描述位移，也可以组织多个数值。'],
 ['英语','Small steps, steady progress. · 一小步，也是在前进。'],
 ['法语','Petit à petit. · 一点一点地积累。'],
 ['数学','公式不是咒语：每个符号都有自己的含义。'],
 ['日语','継続は力なり。 · 坚持本身就是力量。'],
 ['语言','试着用今天学到的一个词，写一句自己的话。'],
 ['数学','先画图，再计算；有时图像会让问题更容易。'],
 ['德语','Schritt für Schritt. · 一步接一步。'],
 ['韩语','천천히, 꾸준히. · 慢慢地，持续地。'],
 ['数学','同一个问题，可能有代数和几何两种看法。'],
 ['文化','不同的语言有不同的礼貌表达；先观察语境，再选择措辞。'],
 ['数学','把复杂问题拆成小问题，逐个解决。'],
 ['希伯来语','שלום (shalom) · 你好、和平。'],
 ['罗马尼亚语','Bună dimineața! · 早上好！'],
 ['数学','素数只有两个正因数：1 和它本身。'],
 ['英语','Curiosity is a good teacher. · 好奇心是个好老师。'],
 ['数学','零向量的每个分量都是零。'],
 ['文化','学习另一种语言，也是在学习另一种观察世界的方式。'],
 ['法语','On apprend en pratiquant. · 在实践中学习。'],
 ['数学','矩阵可以把一个向量变换成另一个向量。'],
 ['日语','一歩ずつ。 · 一步一步。'],
 ['语言','今天复述一句昨天的课文，比只是重新读一遍更主动。'],
 ['德语','Übung macht den Meister. · 熟能生巧。'],
 ['数学','不知道从哪里开始？先给符号代入一个具体数字。'],
 ['文化','同样一句问候，在不同场合可能有不同表达。'],
 ['韩语','오늘도 한 걸음. · 今天也迈出一步。'],
 ['数学','一个反例，就能推翻一个声称对所有情况都成立的命题。'],
 ['罗马尼亚语','Mulțumesc! · 谢谢！'],
 ['学习','不懂的地方先标出来；下一次再试着解释给自己听。']
];
// Verified fixed-date notes. Sources are recorded here, no network needed at runtime.
const CALENDAR={
 '02-21':['国际母语日','语言承载文化与记忆。今天试着用正在学习的语言介绍自己的母语。'], // https://www.unesco.org/en/days/mother-language
 '03-14':['国际数学日','π 约等于 3.14159。今天是国际数学日：数学藏在游戏、音乐与生活中。'], // https://www.unesco.org/en/days/mathematics
 '04-15':['数学史上的今天','1707 年，欧拉出生。他在微积分和数论等领域留下了深远影响。'], // https://mathshistory.st-andrews.ac.uk/Biographies/Euler/
 '04-23':['世界图书与版权日','今天读一页外文原著，用自己的语言复述它。'], // https://www.unesco.org/en/days/world-book-and-copyright
 '09-17':['数学史上的今天','1826 年，黎曼出生。他的研究连接了数学分析、几何与数论。'], // https://mathshistory.st-andrews.ac.uk/Biographies/Riemann/
 '09-26':['欧洲语言日','用一种陌生的语言说你好，就是认识另一种文化的开始。'], // https://www.coe.int/en/web/language-policy/european-day-of-languages
 '10-16':['数学史上的今天','1843 年，哈密顿发现四元数。今天它也用于三维旋转与游戏开发。'], // https://mathshistory.st-andrews.ac.uk/Biographies/Hamilton/
 '12-24':['节日文化 · 罗马尼亚语','Crăciun fericit! · 圣诞快乐！'],
 '12-25':['节日文化 · 法语','Joyeux Noël ! · 圣诞快乐！']
};
export const DISMISS_KEY='ld_daily_inspiration_dismissed_date';
export function dailyInspiration(now=new Date()){
 const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
 const [category,line]=CALENDAR[dateLocal(now).slice(5)]||LINES[((day%LINES.length)+LINES.length)%LINES.length];
 return {date:dateLocal(now),category,line};
}
export function isDismissed(storage,date){try{return storage.getItem(DISMISS_KEY)===date;}catch{return false;}}
export function dismissToday(storage,date){try{storage.setItem(DISMISS_KEY,date);}catch{}}
export function inspirationHtml(storage,now=new Date()){
 const d=dailyInspiration(now);if(isDismissed(storage,d.date))return '';
 return '<section class="panel ld-daily-inspiration" aria-label="今日学习灵感"><div class="ld-inspiration-head"><span class="small">今日学习灵感 · '+e(d.category)+' · '+e(d.date.slice(5).replace('-','/'))+'</span><button class="btn ghost ld-inspiration-dismiss" data-dismiss-inspiration="1" aria-label="今日隐藏学习灵感" title="今日隐藏">×</button></div><p>'+e(d.line)+'</p></section>';
}
