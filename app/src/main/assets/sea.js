/* 已读 / 海边来信
 * 所有图层按同一秒数重建；无随机的逐帧状态，拖回去能准确重放。
 * 水面和云使用固定种子的散笔。海岸坐标、光源位置同时用在倒影上。
 */
'use strict';
const printFilm = (() => {
const W=390, tau=Math.PI*2, {sin,cos,abs,max,min,pow,floor,round}=Math;
const ink='#292c46', red='#f25442', paper='#f8f3e8', muted='#6d6970';
const palettes=[
 {name:'余晖',sky:['#827f9d','#d49899','#ffb788','#ffe1a1','#ffd098'],
 cloud:['#d18389','#ffb77e','#ffeabb'],sun:['#ff5444','#ff8b3d'],glow:'#ffcb64',
 hills:['#d9897c','#af6574','#7d516b','#4a425e','#302e4a','#211f38'],
 sea:['#ffcc8a','#ee9478','#a86c7b','#625577','#383955'],light:'#ffe89f',white:'#fff4c8',beam:'#f69354'},
 {name:'晨雾',sky:['#667fa4','#98b1c5','#ded2c6','#f7e0bd','#ffe6bd'],
 cloud:['#a4a7ba','#ffe3ce','#fff6d7'],sun:['#ffa383','#ffd196'],glow:'#fff1ba',
 hills:['#bca9b1','#a796aa','#847f9c','#4e6084','#2e405e','#212a47'],
 sea:['#ffeac6','#dfa9a1','#978faa','#617490','#374269'],light:'#fff3d0',white:'#fff6e6',beam:'#fcb378'},
 {name:'月色',sky:['#161937','#3b395e','#76658e','#e09288','#f7a878'],
 cloud:['#60517c','#9d6e8b','#fdbe9c'],sun:['#fffce1','#ffda9d'],glow:'#f7c7ad',
 hills:['#ae7290','#715481','#443c6a','#302f55','#212342','#151a34'],
 sea:['#f0a282','#995f7d','#534b79','#302e56','#1e2140'],light:'#ffe1a6',white:'#f9edd5',beam:'#ffac56'}
];
let c,H,h,t,p,mode,sx,sy,r,seed,day,layout;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const lerp=(a,b,k)=>a+(b-a)*k;
const clamp=x=>min(1,max(0,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const at=(a,b)=>smooth((t-a)/(b-a));
function mix(a,b,k) {
 if(k<=0)return a;if(k>=1)return b;
 const rgb=i=>round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),k));
 return 'rgb('+rgb(1)+','+rgb(3)+','+rgb(5)+')';
}
function grad(y1,y2,colors,stops) {
 const g=c.createLinearGradient(0,y1,0,y2);
 colors.forEach((v,i)=>g.addColorStop(stops?stops[i]:i/(colors.length-1),v));return g;
}
function group(alpha,draw) {
 if(alpha<=0.001)return;
 c.save();c.globalAlpha*=min(1,alpha);draw();c.restore();
}
function fill(color){c.fillStyle=color;c.fill()}
function rect(x,y,w,b,color) {c.fillStyle=color;c.fillRect(x,y,w,b)}
function ellipse(x,y,rx,ry,color) {c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);fill(color)}
function circle(x,y,rr,color){ellipse(x,y,rr,rr,color)}
function glow(x,y,radius,color,a) {
 group(a,()=>{let g=c.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,color);g.addColorStop(1,color+'00');circle(x,y,radius,g)})
}
function line(pts,color,width=1,closed=false) {
 c.beginPath(); c.moveTo(pts[0],pts[1]);
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
 if(closed){c.closePath();fill(color)}
 else{c.strokeStyle=color;c.lineWidth=width;c.stroke()}
}
const poly=(pts,color)=>line(pts,color,0,true);
function box(x,y,w,b,r,color) {
 r=min(w/2,b/2,r);
 c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+b,r);c.arcTo(x+w,y+b,x,y+b,r);c.arcTo(x,y+b,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();fill(color)
}
function text(str,x,y,size,color=ink,weight=400,align='left',serif=false) {
 c.font=weight+' '+size+'px '+(serif?'"Songti SC", "STSong", "SimSun", serif':'"Helvetica Neue", "Arial", "Noto Sans SC", "Microsoft YaHei", sans-serif');
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
}
function ticks(x,y,w,col,sw) {
 line([x,y,x+w*.24,y+w*.23,x+w*.75,y-w*.25],col,sw);
 line([x+w*.46,y+w*.13,x+w*.57,y+w*.23,x+w,y-w*.2],col,sw);
}
// Two density scales give a slightly fibrous paper surface without loading any image.
let grain;
function texture(){
 if(!grain){
  seed=1167;
  grain=document.createElement('canvas');grain.width=grain.height=240;
  const g=grain.getContext('2d'), pixels=g.createImageData(240,240),data=pixels.data;
  for(let i=0;i<data.length;i+=4){
   const tone=rng()<.5?20:255;
   data[i]=tone;data[i+1]=tone;data[i+2]=tone;data[i+3]=3+floor(rng()*21);
  }
  g.putImageData(pixels,0,0);
  g.strokeStyle='#80505e23';g.lineWidth=.8;
  for(let j=0;j<650;j++){let x=rng()*240,y=rng()*240;g.beginPath();g.moveTo(x,y);g.lineTo(x+rng()*5,y+rng()*2-1);g.stroke()}
 }
 group(.38+at(1,7)*.42,()=>{
  c.scale(.58,.58);c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,W/.58,H/.58)
 });
}
// The badge holds attention as the interface comes off the page.
function sun(){
 const a=at(.05,1.3),f=at(1.4,15.7);
 sx=128+130*at(.7,8)+(day.skyX-16)*at(8,16);
 sy=H*.123+a*H*.072+f*(h-H*.195-22+day.at/120)+(mode===2?-29:0)*at(12,18);
 r=13+29*at(1,9);
 glow(sx,sy,220,p.glow,at(1,9)*.55);
 glow(sx,sy,82,p.glow,at(2,10)*.4);
 box(sx-r-8*(1-a),sy-r,2*r+16*(1-a),2*r,r,grad(sy-r,sy+r,p.sun.map(v=>mix(red,v,at(1,9)))));
 group(1-at(.1,.95),()=>text(day.rows.length>99?'99+':String(day.rows.length),sx,sy+.6,13,'#fffaf1',700,'center'));
}
// A cloud is built up like successive printings, with a light lower rim.
function cloud(x,y,w,b,key,opacity) {
 group(opacity,()=>{
  c.translate(x,y);c.scale((key%3===1?-1:1)*w/200,b/50);
  const body=(shift,color)=>{
   c.save();c.translate(0,shift);c.beginPath();
   c.moveTo(-106,2);c.bezierCurveTo(-77,0,-92,-6,-67,-6);
   if(key%3===2){
    c.bezierCurveTo(-57,-13,-62,-17,-44,-18);
    c.bezierCurveTo(-42,-31,-31,-32,-20,-30);
    c.bezierCurveTo(-16,-52,6,-50,10,-35);
    c.bezierCurveTo(19,-38,26,-34,28,-23);
    c.bezierCurveTo(31,-21,39,-27,46,-17);
    c.bezierCurveTo(49,-12,58,-16,62,-9);
   }else if(key%3===1){
    c.bezierCurveTo(-57,-14,-48,-18,-33,-16);
    c.bezierCurveTo(-31,-23,-24,-27,-15,-21);
    c.bezierCurveTo(-12,-26,-7,-23,-2,-26);
    c.bezierCurveTo(4,-37,12,-36,24,-34);
    c.bezierCurveTo(39,-53,48,-34,49,-28);
    c.bezierCurveTo(56,-23,52,-20,55,-15);
    c.bezierCurveTo(61,-14,61,-11,62,-9);
   }else{
    c.bezierCurveTo(-63,-11,-56,-17,-48,-16);
    c.bezierCurveTo(-38,-37,-24,-35,-10,-26);
    c.bezierCurveTo(6,-33,19,-30,23,-21);
    c.bezierCurveTo(35,-21,45,-16,49,-12);
    c.bezierCurveTo(59,-17,60,-13,62,-9);
   }
   c.bezierCurveTo(80,-10,71,-9,82,-8);
   c.bezierCurveTo(85,-3,102,-3,112,-1);
   c.bezierCurveTo(83,2,29,1,26,5);
   c.bezierCurveTo(7,7,-39,1,-65,4);c.closePath();fill(color);c.restore()
  };
  body(1.4,p.cloud[2]);body(0,grad(-44,8,[p.cloud[2],p.cloud[1],p.cloud[0]]));
  seed=key;
  for(let j=0;j<24;j++){
   const y1=rng()*19-13,x1=(rng()-.5)*141;
   ellipse(x1,y1,rng()*22+2,rng()*1.6+.4,(j%2?p.cloud[0]:p.cloud[2])+'58');
  }
  for(let j=0;j<12;j++){
   let xx=rng()*220-110,yy=5+rng()*12;
   ellipse(xx,yy,2+rng()*26,.3+rng()*1.3,(j%3?p.cloud[2]:p.cloud[0])+'a0');
  }
 })
}
function sky(){
 const k=at(.08,8),night=at(1,8);
 rect(0,0,W,H,grad(0,h,p.sky.map(a=>mix(paper,a,k)),[0,.34,.65,.91,1]));
 group(night*.55,()=>{
  seed=3511^day.seed;
  for(let i=0;i<76;i++){
   const y=rng()*h;
   ellipse(rng()*395-5+t*1.5,y,(7+rng()*70)*(.18+y/h),.15+rng()*.75,p.cloud[2]+'5a')
  }
 });
 if(mode===2)group(night,()=>{
  seed=243^day.seed;
  for(let i=0;i<94;i++)circle(rng()*W,rng()*h*.62,rng()*.8+.15,'#ffebcbbe')
 });
 sun();
 cloud(31+t*.6,h*.63,187,23,183,at(3,9)*.58);
  for(let j=2;j<day.clouds;j++)cloud(68+(day.seed%257+j*153)%302+t*(j%2?-1:1),h*(.12+.064*j),106+21*Math.sin(day.angle+j),14+j,20+j,at(3+j*.25,10)*.58);
 cloud(351-t*.8,h*.81,133,13,81,at(3,10)*.8);
 cloud(152+t*.48,h*.756,97,11,82,at(4,11)*.63);
 cloud(401-t*1.2,h*.52,191,36,708,at(2.9,9)*.62);
 cloud(4+t,h*.838,126,12,933,at(4,9)*.5);
}
function arrival(j){
 const note=day.notes[j],pos=layout.notes[j];
 if(!note)return;
 const k=at(.55+j*.55,4.95+j*.66);
 const cx=lerp(pos.x+pos.w/2,(j?330:43)+t*(j?-.7:.85)+sin(day.angle+j)*18,k);
 const cy=lerp(pos.y,h*(j?.234:.42),k);
 group(1-at(2+j*.35,4.4+j*.4),()=>{
  const w=lerp(pos.w,214,k),b=lerp(pos.b,15,k);
  box(cx-w/2,cy-b/2,w,b,lerp(14,25,k),mix(j?'#e9e4ef':'#fffdf8',p.cloud[1],k));
 });
 cloud(cx,cy+9*k,185+Math.min(70,note.text.length*4),j?48:41,j+10+(day.seed%19),at(1.7+j*.56,4.7+j*.55)*.98);
}
// Text lives in the real interactive list. Only the paper and shape move on the canvas.
function heading(){
 group(1-at(.35,1.7),()=>{
   text(day.title||'今天',27,H*.123,31,ink,700);
   text(day.key.split('-').join(' / '),362,H*.123,13,muted,500,'right');
   line([27,H*.16,363,H*.16],'#292c4627');
 });
}
const ridge=[
 [107,101,118,130,114,101,97,72,68,50,24,8,4,7,0,13,27,49],
 [63,78,94,78,81,60,49,36,32,18,1,-7,-6,0,12,32,25,51],
 [47,56,59,65,51,34,29,15,-4,-7,-9,-11,-9,-2,2,8,18,22],
 [32,36,45,38,26,25,12,4,0,-2,-3,-4,-3,-2,0,4,8,10]
];
function interpolateRow(row,u) {
 const s=clamp(u)*(row.length-1),i=floor(s);
 return lerp(row[i],row[min(i+1,row.length-1)],s-i);
}
function mountains(){
 const chart=day.chart;
 const k=at(2.3,8.2),fade=1-at(2.4,4.6);
 group(fade,()=>{
  text('一天的节奏',28,H*.392,14,ink,600);
  text(day.rows.length+' 笔',361,H*.392,13,muted,500,'right');
  for(let i=0;i<3;i++)line([29,H*(.439+.04*i),361,H*(.439+.04*i)],'#64618328',.9);
  ['00','06','12','18','24'].forEach((str,i)=>text(str,28+83.4*i,H*.536,10,muted,400,i===4?'right':i===0?'left':'center'));
 });
 const x0=lerp(29,-3,k),width=lerp(332,396,k),base=lerp(H*.519,h,k);
 const points=[];
 for(let i=0;i<=204;i++){
  const u=i/204;
  const peak=interpolateRow(chart,u);
  const noise=(sin(i*.71)*1.6+sin(i*.34)*1.8+sin(i*2.6)*.76+sin(i*.177)*3.1);
  const ht=max(-2,interpolateRow(ridge[0],u)+interpolateRow(day.ridge,u)+noise);
  points.push(x0+width*u,base-lerp(peak*H*.097,ht,k));
 }
 const face=grad(base-126,base,[mix('#555678',p.hills[0],k),mix('#efded4',p.sky[4],k)]);
 poly([...points,x0+width,base,x0,base],face);
 group(1-at(4.7,7.8),()=>{
  line(points,ink,1.55);
  for(let i=0;i<chart.length;i++){
   let x=points[i*24],y=points[i*24+1];
   if(i===chart.length-1){circle(x,y,6,'#ef8f6c5e');circle(x,y,3.5,red)}
   else if(i%2)circle(x,y,1.9,ink)
  }
 });
 for(let j=1;j<=3;j++){
  const f=at(4+j*.67,8.3+j*.67);
  group(f,()=>{
   const land=[],bottom=h+6;
   for(let i=0;i<=232;i++){
    const u=i/232;
    let d=interpolateRow(ridge[j],u)+interpolateRow(day.ridge,u)*(.69-j*.16)+(sin(i*.75+j)*.8+sin(i*.392+j)*1.5+sin(i*2.886+j)*.98+sin(i*.127)*2);
    land.push(-3+u*396,bottom-(d+6)*f);
   }
   poly([...land,394,bottom,-4,bottom],grad(h-82,h+10,[p.hills[j],mix(p.hills[j],p.sky[4],.38)]));
   seed=41*j;
   for(let i=0;i<43;i++){
    let n=2*floor(rng()*218),x=land[n],y=land[n+1];
    poly([x,y,land[n+8],land[n+9],x+10+rng()*28,y+rng()*14+3],p.white+'12')
   }
  });
 }
}
// One row of voice bars broadens into the bands of light on the water.
function water(){
 const k=at(4.95,9.55), q=at(6.25,10.3);
 const y0=H*.733,barY=lerp(y0,h,k);
 const swell=at(5,6.5)*(1-at(7.25,9.4));
 const ripple=u=>swell*(9*sin(u*.032+2.9*t*day.wind+day.angle)+3*sin(u*.073-2.4*t)+1.7*cos(u*.152+1.45*t));
 group(1-at(4.9,6.1),()=>{
  text('潮汐',27,y0,12,muted,500);
  text(Journal.clock(day.at),362,y0,12,muted,500,'right')
 });
 const rim=[];
 if(k>0){
  for(let i=-2;i<=W+2;i+=2)rim.push(i,barY-.45+ripple(i));
  // Let successive wave crests sink into translucent ink, without a sheet edge.
  group(at(5.4,9.55),()=>{
   poly([...rim,W+3,H,-3,H],grad(barY,H,p.sea,[0,.14,.42,.69,1]));
   line(rim,p.light,1.12);
  });
  group(swell,()=>{
   const tint=grad(barY-10,barY+H*.17,[p.light+'e0',p.sea[1]+'73',p.sea[2]+'00'],[0,.32,1]);
   poly([...rim,W+3,H,-3,H],tint);
   for(let row=1;row<6;row++){
    let wave=[];
    for(let x=-3;x<=W+3;x+=3){
     const echo=ripple(x-row*5)*(.95-row*.105);
     wave.push(x,barY+echo+row*(3+k*17)+row*.85*cos(t*3+x*.056));
    }
    line(wave,row%2?p.hills[3]+'4a':p.light+'c5',1.4-row*.16);
   }
  });
 }
 seed=873;
 group(1-at(8.2,9.6),()=>{
  for(let i=0;i<61;i++){
   const u=i/60,span=at(5.02,7.36),barX=lerp(75+u*243,u*W,span);
   const b=day.bars[i];
   const bh=lerp(b,.72,at(6.04,8.65))*(1+swell*1.25),bw=lerp(2.4,4+rng()*9,at(6.95,9.3));
   const by=barY+ripple(barX);
   box(barX-bw/2,by-bh/2,bw,bh,2,mix('#514e67',p.hills[1],k));
   group(swell,()=>box(barX-bw/2,by-bh/2,bw,bh*.46,2,p.light+'b2'));
  }
 });
 group(q,()=>{
  c.beginPath();c.moveTo(rim[0],rim[1]);
  for(let n=2;n<rim.length;n+=2)c.lineTo(rim[n],rim[n+1]);
  c.lineTo(W,H);c.lineTo(0,H);c.clip();
  glow(sx,barY+25,128,p.glow,.37*q);
  seed=13713^day.seed;
  for(let i=0;i<475;i++){
   const depth=pow(rng(),1.75);
   const y=lerp(barY,H,depth),x=rng()*420-15;
   let l=(.2+depth)*rng()*43+2;
   const col=(i%3===1?p.hills[4]:p.light);
   const drift=sin(t*1.7+depth*64+rng())*(3+depth*9);
   ellipse(x+drift,y,l,.14+depth*rng()*1.45,col+(i%4?'23':'41'))
  }
  for(let i=0;i<148;i++){
   const a=pow(i/148,1.88),y=barY+a*H*.337;
   const x=sx+(rng()-.5)*(61-a*29)+sin(8*y+t*1.4)*(4+a*16);
   const l=2+rng()*(19-5*a);
   const col= i%4?p.light:p.white;
   group(.37+(.27+.28*cos(t*2+i))*(1-a),()=>{
    poly([x-l,y,x-l*.32,y-.54-a*.9,x+l,y,x+l*.22,y+.65+a*1.05],col)
   })
  }
 });
}
function shore(){
 const enter=at(7.15,10.2);
 group(enter,()=>{
  c.translate(0,24*(1-enter));
  poly([0,h-12,51,h-4,92,h+1,130,h+4,160,h+11,183,h+13,199,h+20,120,h+24,66,h+33,0,h+41],p.hills[3]);
  seed=515^day.seed;
  for(let i=0;i<45;i++){
   const x=rng()*155,w=2+rng()*8,y=h+10-16*(1-x/155),b=3+rng()*11;
   rect(x,y-b,w,b+2,mix(p.hills[2],p.hills[4],rng()));
   if(i<day.done)rect(x+1,y-b+1,1.35,2,p.light)
  }
  for(let i=0;i<105;i++){
   const x=rng()*190,y=h+20+(1-x/190)*rng()*49;
   ellipse(x+sin(y*1.8+t*2)*4,y,1+rng()*15,.18+rng()*1.35,i%6?p.hills[4]+'68':p.light+'ae')
  }
 });
}
function house(x,y,w,b,i) {
 const left=i%2===0;
 const wall=left?mix(p.hills[2],p.beam,.46):p.hills[3];
 rect(x,y-b,w,b,p.hills[4]);rect(x+w*.59,y-b,w*.41,b,wall);
 poly([x-1,y-b,x+w*.26,y-b-3,x+w*.8,y-b-3,x+w+1,y-b],p.hills[4]);
 for(let xx=x+2;xx<x+w-1;xx+=4.3){
  for(let yy=y-b+2;yy<y-1;yy+=4.8){
   rect(xx,yy,1.5,2,(i<day.lamps&&round(xx*4+yy*8)%3===1)?p.light:p.hills[5])
  }
 }
}
// Task rectangles become the first row of houses. The checkbox becomes a lit window.
function town(){
 const bank=at(7.2,10.4);
 group(1-at(6.25,7.8),()=>{
  text('待办',28,H*.584,14,ink,600);text('已完成 '+day.done+' / '+day.tasks.length,362,H*.584,12,muted,400,'right');
 });
 group(bank,()=>{
  c.translate(0,17*(1-bank));
  for(let i=0;i<14;i++)house(i*11-3,h+9+i*.61,9+(i%4),7+abs(sin(i*212+day.angle))*14,i);
  poly([0,h+2,45,h+1,98,h+12,155,h+17,170,h+19,182,h+17,192,h+21,134,h+22,85,h+27,0,h+42],p.hills[4]);
  line([13,h+22,98,h+17,177,h+21],p.hills[2],1.4);
 });
 for(let i=0;i<Math.min(3,day.tasks.length);i++){
  const pos=layout.tasks[i],isDone=day.tasks[i].state==='done';
  const k=at(6.2+i*.49,9.7+i*.48),x=lerp(pos.x,29+i*32,k);
  const w=lerp(pos.w,19,k),y=lerp(pos.y,h+9+i*4,k),b=lerp(pos.b,26-i*3,k);
  box(x,y-b*(.5+.5*k),w,b,10*(1-k),mix(isDone?'#e3deeb':'#e9e3d9',p.hills[3],k));
  group(at(7+i*.49,9+i*.48),()=>{
   box(x+lerp(11,4,k),y-b*(.5+.5*k)+lerp((b-14)/2,5,k),14-10*k,14-9*k,4*(1-k),isDone?p.light:p.hills[5]);
  });
  group(at(8.8+i*.49,10.3+i*.49),()=>{
   poly([x-2,y-b,x+6,y-b-4,x+w-2,y-b-4,x+w+1,y-b],p.hills[4]);
   rect(x+w-6,y-b+4,3.2,4,p.hills[5]);
   rect(x+4,y-6,3.5,6,p.hills[5]);rect(x+w-6,y-8,3.2,3.8,isDone?p.beam:p.hills[5])
  });
 }
}

// Lighthouse and sail enter last. The rigging and lantern are drawn in local coordinates.
function lantern() {
 const q=at(8.1,11.6);
 group(q,()=>{
  c.translate(74,h+3);c.scale(q,q);
  const shadow=p.hills[4],top=p.hills[5],lit=mode===2?'#dfa780':'#ffdf9c';
  poly([-9,0,-5,-68,5,-68,10,0],shadow);
  poly([-1,0,0,-68,5,-68,10,0],lit);
  poly([-8,-19,8,-19,7,-33,-7,-33],p.hills[2]);
  poly([0,-19,8,-19,7,-33,0,-33],p.sun[0]);
  rect(-3,-49,3,6,shadow);rect(-4,-12,4,9,top);
  poly([-7,-64,-10,-68,10,-68,6,-64],top);
  rect(-10,-69,20,1.6,shadow);
  rect(-6,-79,12,10,shadow);rect(-3,-78,8,8,day.later?p.light:p.hills[2]);
  rect(-10,-75,20,.8,top);
  for(let j=-10;j<=10;j+=4)rect(j-.35,-75,.7,7,top);
  poly([-8,-79,0,-86,8,-79],top);line([0,-89,0,-84],top,1);circle(0,-89,.88,top);
  group(day.later?.63+.32*cos(t*2):0,()=>{
   poly([2,-76,158,-88,158,-60,2,-72],p.light+'3b');
   glow(2,-74,22,p.light,.84);circle(2,-74,2.9,p.white)
  })
 })
}
function yacht(){
 const k=at(10.35,14.4);
 group(k,()=>{
  const x=lerp(426,300+sin(day.angle)*27,at(9.8,15.8))-(t-15.8)*2.8;
  const y=H*.747+sin(t*2.8)*1.4;
  c.translate(x,y);
  const hull=p.hills[5];
  seed=32;
  for(let i=0;i<64;i++){
   const dy=rng()*66,xx=sin(dy*2+t*2)*3+(rng()-.5)*(51-dy*.58);
   ellipse(xx,dy+4,1+rng()*7,.23+rng()*.72,i%3===0?p.light+'a1':hull+'7d')
  }
  c.rotate(sin(t*1.85)*.015);
  line([-39,1,34,-2],hull,.8);
  poly([-35,-3,-25,5,21,5,29,-3],hull);
  line([-32,-2,-17,0,17,0],p.beam,1.5);
  rect(-5,-75,1.2,75,hull);
  line([-34,-2,-5,-71,23,-4],hull,.65);
  line([-5,-8,24,-9],hull,1.5);
  poly([-6,-62,-31,-7,-6,-10],p.light);
  poly([-6,-62,-17,-17,-31,-7],p.beam);
  c.beginPath();c.moveTo(-3,-69);c.quadraticCurveTo(17,-48,22,-11);c.lineTo(-3,-9);c.closePath();fill(grad(-69,-9,[p.white,p.light,p.beam]));
  poly([-3,-66,-3,-9,1,-9],p.beam+'ab');
  line([-3,-11,7,-38,11,-26],p.beam+'99',.8);
  rect(0,-8,13,5,hull);rect(3,-7,4.2,2.2,p.light);
  circle(18,-10,1.75,hull);line([18,-8,17,-4,13,-4],hull,2);
  poly([-4,-73,5,-71+sin(t*7)*.7,10,-72,5,-68,-4,-70],red);
  line([-30,7,-61,8],p.white+'ab',.7);line([13,8,39,6],p.light+'b7',.8)
 })
}
function gulls(){
 group(at(7,12),()=>{
  const size=[.68,1.2,.76,.52,.6].slice(0,2+day.seed%4);
  for(let i=0;i<size.length;i++){
   c.save();
   c.translate(36+t*6.7+i*17-7*cos(i*14),H*(.355+.028*sin(i*33))+sin(i+t*.8)*4);
   c.rotate(.12*cos(i+t*.7));c.scale(size[i],size[i]);
   const wing=-3-1.4*sin(i+t*2.9);
   c.beginPath();c.moveTo(-8,wing);c.quadraticCurveTo(-3,wing-.3,0,-.75);
   c.quadraticCurveTo(4,wing-.8,8,wing+1);
   c.quadraticCurveTo(3,wing+1,0,1.3);c.quadraticCurveTo(-4,wing+1,-8,wing);fill(p.hills[4]);
   c.restore()
  }
 });
}
function foreground(){
 const k=at(10.2,14.5);
 group(k,()=>{
  c.translate(0,93*(1-k));
  const front=p.hills[5]; seed=248;
  poly([0,H*.805,51,H*.837,74,H*.866,125,H*.885,176,H*.948,238,H,0,H],p.hills[4]);
  poly([390,H*.897,345,H*.94,313,H*.951,268,H,390,H],p.hills[4]);
  for(let i=0;i<120;i++){
   const x=rng()*240,y=H*(.856+x*.00069)+rng()*25;
   ellipse(x,y,rng()*27+3,rng()*13+2,front)
  }
  poly([0,H*.854,139,H*.95,253,H,0,H],front);
  poly([390,H*.918,366,H*.922,327,H*.97,300,H,390,H],front);
  for(let i=0;i<124;i++){
   const left=i<76, x=left?rng()*138:390-rng()*75;
   const y=left?H*(.86+x*.0008):H*(.93+(390-x)*.001);
   const hh=5+rng()*(left?max(10,66-x*.39):35);
   const d=sin(2*t+x*.017)*3+(rng()-.48)*32;
   c.beginPath();c.moveTo(x-1.2,y);c.quadraticCurveTo(x+d*.2,y-hh*.68,x+d,y-hh);
   c.quadraticCurveTo(x+d*.2+3,y-hh*.67,x+1.3,y);fill(front);
   if(i%6===0){line([x+d,y-hh,x+d*1.17,y-hh-7],p.hills[4],2.1)}
  }
 });
}
function endtitle(){
 group(at(14.15,16.5),()=>{
  const y=H*.195+(1-at(14.15,16.5))*9;
  const phrase='今天的消息，就到这里吧。';
  const bg=mode===2?'#fff4d9':'#291f37';
  [...phrase].forEach((ch,i)=>text(ch,W/2+(i-5.25)*21,y,17.7,bg,600,'center',true));
  ticks(W/2-10,y-30,20,bg,1.9);
 })
}
function paint(ctx,height,seconds,scene,poster,model,positions) {
 day=model;layout=positions||Coast.layout(height);
 c=ctx;H=height;h=H*.601;t=seconds;mode=scene;p=palettes[scene];
 c.save(); c.lineJoin='round';c.lineCap='round';
 sky();heading();arrival(0);arrival(1);mountains();
  water();
 if(mode===1)group(at(5.35,10),()=>{
  rect(0,h-89,W,147,grad(h-89,h+58,['#ffeccf00','#fff2d650','#fae8d600'],[0,.56,1]));
  seed=61;
  for(let i=0;i<25;i++)ellipse(rng()*415+t,h-58+rng()*87,12+90*rng(),.7+2*rng(),'#fff4e134');
 });
 shore();town();lantern();yacht();gulls();foreground();
 if(!poster)endtitle();
 texture();c.restore()
}
return {paint,palettes};
})();

