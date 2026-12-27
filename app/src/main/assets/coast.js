/* A pure map from a dated snapshot to a view model. Keep the V1 mapping stable for replays. */
'use strict';
const Coast=(()=>{
 const J=typeof require==='function'?require('./journal.js'):Journal;
 function hash(s){
   let h=2166136261;
   for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619);
   return h>>>0
 }
 function bake(day,key,nowMinute=0,pref=-1){
   const rows=day.items.slice().reverse().sort((a,b)=>b.at-a.at);
   const notes=rows.filter(x=>x.kind==='note'),tasks=rows.filter(x=>x.kind==='todo');
   const done=tasks.filter(x=>x.state==='done').length;
   const later=tasks.filter(x=>x.state==='later').length;
   const seed=hash(key+'|'+rows.map(x=>[x.at,x.text,x.state,x.kind].join('|')).join('\n'));
   const angle=(seed%6283)*.001;
   const bins=Array(18).fill(0);
   for(const row of rows){
     // 18 equally spaced samples across the day. Each event contributes to its neighbours.
     const k=row.at/1440*17;
     bins.forEach((v,i)=>{bins[i]+=Math.exp(-1.8*(i-k)**2)});
   }
   const chart=bins.map((v,i)=>.075+.045*Math.cos(i*1.2+angle)+.79*(1-Math.exp(-v*1.5)));
   const ridge=chart.map((height,i)=>{
     const headland=Math.min(1,Math.abs(i-12.5)/4);
     return headland*(height*43+9*Math.sin(i*1.6+angle)+8*Math.cos(i+angle*2));
   });
   const at=day.end?.at??nowMinute;
   const color=day.end?.scene??J.light(day.mood,pref,at);
   const skyX=((at/1440)-.5)*54+Math.sin(angle)*19;
   const bars=Array.from({length:61},(_,i)=>{
     const wave=chart[Math.round(i/60*17)];
     return (5+wave*27)*(1+.25*Math.sin(i*1.32+angle)+.14*Math.cos(i*4.7));
   });
   return {key,at,color,seed,angle,rows,notes,tasks,done,later,chart,bars,ridge,skyX,mood:day.mood,
    lamps:Math.min(14,done), clouds:Math.min(7,notes.length),wind:.8+Math.min(.95,rows.length*.027+chart[12]*.4)};
 }
 function layout(H){
   return {notes:[0,1].map(i=>({x:26+i*25,y:(.214+i*.088)*H,w:312,b:Math.min(56,H*.073)})),
    tasks:[0,1,2].map(i=>({x:26+i*115,y:H*.65,w:108,b:Math.min(44,H*.062)}))};
 }
 return {bake,layout}
})();
if(typeof module!=='undefined')module.exports=Coast;
