/* A dated snapshot stays intact. Its status drives the boat independently of the landscape. */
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
   const seed=hash(key+'|'+rows.map(x=>[x.at,x.text,x.kind].join('|')).join('\n'));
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
   // All records, including tasks outside the three visible boxes, contribute to one boat.
   const boat=tasks.length===0?null:{
     panels:Math.min(3,tasks.length),
     sail:done>0, lamp:later>0,
     wake:done ? .50+.50*(1-Math.exp(-done/3)) : 0
   };
   return {key,at,color,seed,angle,rows,notes,tasks,done,later,chart,boat,ridge,skyX,mood:day.mood,
    clouds:Math.min(7,notes.length),wind:.8+Math.min(.95,rows.length*.027+chart[12]*.4)};
 }
 function layout(H){
   return {notes:[0,1].map(i=>({x:26+i*25,y:(.214+i*.088)*H,w:312,b:Math.min(56,H*.073)})),
    tasks:[0,1,2].map(i=>({x:26+i*115,y:H*.699,w:108,b:Math.min(50,H*.069)}))};
 }
 // The mountain base and the horizontal time axis share their endpoints at every frame.
 function axis(H,seconds){
   const x=Math.max(0,Math.min(1,(seconds-2.3)/5.9));
   const f=x*x*(3-2*x);
   return {x:29-32*f,w:332+64*f,y:H*(.534+.067*f),f}
 }
 function voyage(d,H,t){
   if(!d.boat)return null;
   const ramp=(a,b)=>{const k=Math.min(1,Math.max(0,(t-a)/(b-a)));return k*k*(3-2*k)};
   const travel=d.boat.sail?ramp(10.45,18):0;
   const dock=104+Math.sin(d.angle)*12;
   const bob=Math.sin(t*2.1+d.angle)*1.4;
   return {x:dock+travel*(55+d.skyX*.24)+Math.sin(t*1.1)*1.1,
     y:H*(.767-.035*travel)+bob,
     scale:Math.min(1.13,H/723)*(1-.12*travel),
     roll:.021*Math.sin(1.75*t+d.angle),
     mast:ramp(9,10.95), cloth:d.boat.sail?ramp(9.75,12.1):0,
     lamp:d.boat.lamp?ramp(10.25,11.6):0, wake:d.boat.wake*ramp(11.1,14.2),travel}
 }
 return {bake,layout,axis,voyage}
})();
if(typeof module!=='undefined')module.exports=Coast;
