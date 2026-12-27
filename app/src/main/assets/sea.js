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
 const {x:x0,w:width,y:base,f:k}=Coast.axis(H,t),fade=1-at(2.4,4.6);
 group(fade,()=>{
  text('一天的节奏',28,H*.392,14,ink,600);
  text(day.rows.length+' 笔',361,H*.392,13,muted,500,'right');
  for(let i=0;i<2;i++)line([29,H*(.438+.048*i),361,H*(.438+.048*i)],'#64618328',.9);
  ['00','06','12','18','24'].forEach((str,i)=>text(str,28+83.4*i,H*.554,10,muted,400,i===4?'right':i===0?'left':'center'));
 });

 const points=[];
 for(let i=0;i<=204;i++){
  const u=i/204;
  const peak=interpolateRow(chart,u);
  const noise=(sin(i*.71)*1.6+sin(i*.34)*1.8+sin(i*2.6)*.76+sin(i*.177)*3.1);
  const ht=max(-2,interpolateRow(ridge[0],u)+interpolateRow(day.ridge,u)+noise);
  points.push(x0+width*u,base-lerp(peak*H*.107,ht,k));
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
   const land=[],bottom=base+6;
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
// The chart baseline is one continuous stroke. Its echoes travel downward, leaving
// bands of light on the water. There is no second waveform or independent widget.
function water(){
 const axis=Coast.axis(H,t);
 const k=at(4.1,9.2),q=at(5.6,10.2),base=axis.y;
 const swell=at(4.2,6.6)*(1-at(7.35,10.15));
 function wave(u,row){
  const x=axis.x+axis.w*u;
  const peak=interpolateRow(day.chart,u);
  const pulse=(.48+peak)*swell*sin(Math.PI*u);
  return (8*sin(x*.041+2.4*t*day.wind+day.angle-row*.66)
     +3.2*cos(x*.085-t*1.65-row*.38)+1.8*cos(x*.183+t))*pulse
 }
 function crest(row){
  const pts=[];
  for(let j=0;j<=112;j++){
    const u=j/112;
    const y=base+(row?row*(2+k*13):0)+wave(u,row)*(1-.074*row);
    pts.push(axis.x+u*axis.w,y)
  }
  return pts
 }
 const rim=crest(0);
 group(1-at(8.5,10.2),()=>line(rim,mix('#716980',p.light,k),1.05+.55*swell));
 group(at(4.65,9.4),()=>{
   // Transparent at the advancing edge, even on a tall screen.
   const front=lerp(base+28,H+H*.45,k);
   poly([-1,base,...rim,W+1,base,W+1,H,-1,H],grad(base,front,
     [p.sea[0],p.sea[1],p.sea[2],p.sea[3],p.sea[4],p.sea[4]+'00'],[0,.097,.29,.477,.69,1]));
 });
 group(swell,()=>{
   for(let row=1;row<10;row++){
     const fade=at(4.25+row*.24,5.5+row*.24);
     group(fade*(1-row*.064),()=>line(crest(row),
       row%2?p.hills[3]+'75':p.light+'e3',1.65-row*.082));
   }
 });
 group(q,()=>{
  c.beginPath();c.moveTo(-1,base);c.lineTo(rim[0],rim[1]);
  for(let n=2;n<rim.length;n+=2)c.lineTo(rim[n],rim[n+1]);
  c.lineTo(W,base);c.lineTo(W,H);c.lineTo(0,H);c.clip();
  glow(sx,base+25,128,p.glow,.37*q);
  seed=13713^day.seed;
  for(let i=0;i<475;i++){
   const depth=pow(rng(),1.75);
   const y=lerp(base,H,depth),x=rng()*420-15;
   let l=(.2+depth)*rng()*43+2;
   const col=(i%3===1?p.hills[4]:p.light);
   const drift=sin(t*1.7+depth*64+rng())*(3+depth*9);
   ellipse(x+drift,y,l,.14+depth*rng()*1.45,col+(i%4?'23':'41'))
  }
  for(let i=0;i<148;i++){
   const a=pow(i/148,1.88),y=base+a*H*.337;
   const x=sx+(rng()-.5)*(61-a*29)+sin(8*y+t*1.4)*(4+a*16);
   const l=2+rng()*(19-5*a);
   const col= i%4?p.light:p.white;
   group(.37+(.27+.28*cos(t*2+i))*(1-a),()=>{
    poly([x-l,y,x-l*.32,y-.54-a*.9,x+l,y,x+l*.22,y+.65+a*1.05],col)
   })
  }
 });
}
// Coordinates and motion are recomputed from absolute time, including during reverse playback.
function boatHull(v){
 const count=day.boat.panels,shade=p.hills[5];
 for(let i=0;i<count;i++){
  const slot=layout.tasks[i],x0=slot.x,y0=slot.y-slot.b/2;
  const k=at(6.52+i*.17,9.82+i*.19);
  const startColor=day.tasks[i].state==='done'?'#e3deeb':'#e9e3d9';
  const wall=mix(startColor,shade,k);
  if(!k){box(x0,y0,slot.w,slot.b,10,startColor);continue}
  // Fold each rounded task into a distinct plank. Adjacent planks share an edge.
  const angle=-sin(k*Math.PI)*(.085-.085*i);
  const arc=sin(k*Math.PI)*(6+i*4);
  function corner(u,bottom){
   const part=(i+u)/count,xx=bottom?-36+73*part:-49+103*part;
   const yy=bottom?4+2.3*sin(Math.PI*part)-part*3:-10+4.3*sin(Math.PI*part)-6*part**5;
   const tx=v.x+v.scale*(xx*cos(v.roll)-yy*sin(v.roll));
   const ty=v.y+v.scale*(xx*sin(v.roll)+yy*cos(v.roll));
   return [lerp(x0+slot.w*u,tx,k),lerp(y0+slot.b*bottom,ty,k)-arc+slot.w*angle*(u-.5)]
  }
  const a=corner(0,0),b=corner(1,0),d=corner(1,1),e=corner(0,1);
  c.beginPath();
  const rad=10*(1-k);
  c.moveTo((a[0]+b[0])/2,(a[1]+b[1])/2);
  c.arcTo(...b,...d,rad);c.arcTo(...d,...e,rad);c.arcTo(...e,...a,rad);c.arcTo(...a,...b,rad);
  c.closePath();fill(wall);
  group(sin(Math.PI*k)*.76,()=>{
   poly([...a,...b,...e],mix(p.white,p.beam,k));
   line([...e,...b],p.white+'ac',1.15)
  });
 }
}
function inBoat(v,draw){
 c.save();c.translate(v.x,v.y);c.rotate(v.roll);c.scale(v.scale,v.scale);draw();c.restore()
}
function wake(v){
 if(v.wake<=0)return;
 // Ripples broaden behind the stern. More completed tasks give a longer, denser wake.
 const len=156*v.wake;
 group(v.wake,()=>{
  glow(-39,5,20,'#ffb44c',.74);
  for(let j=0;j<3;j++){
   const ribbon=[];
   for(let n=0;n<=48;n++){
    const u=n/48,x=-35-len*u,y=4+u*(10+8*j)+(.65+1.7*u)*sin(u*12-2.35*t+j*.72);
    ribbon.push(x,y)
   }
   const shimmer=c.createLinearGradient(-35,0,-35-len,0);
   shimmer.addColorStop(0,'#fff8cf');shimmer.addColorStop(.32,'#ffd071');
   shimmer.addColorStop(1,'#ffb74200');line(ribbon,shimmer,2.85-j*.62)
  }
  seed=day.seed^5731;
  const sparks=53+min(58,day.done*9);
  for(let j=0;j<sparks;j++){
   const u=(rng()+t*.094)%1,spread=2+u*17;
   const x=-32-len*u,y=5+u*18+spread*(rng()*2-1)+sin(u*14-t*2)*1.25;
   const rr=rng()*4+.7;
   group(1-u*u,()=>ellipse(x,y,rr,.38+rng()*.82,j%3?'#ffe49a':'#fff4ce'))
  }
 })
}
function reflection(v){
 group(at(8.2,10.45),()=>{
  c.save();c.translate(v.x,v.y);c.scale(v.scale,v.scale);
  wake(v);
  seed=812;
  for(let j=0;j<97;j++){
    const depth=pow(rng(),1.48);
    const x=sin(depth*26-t*2.3)*4+(rng()-.5)*(82-38*depth);
    const highlight=day.boat.sail&&j%4===1;
    const y=6+depth*82;
    ellipse(x,y,1+rng()*(9-4*depth),.3+rng()*.97,
       highlight?p.light+'98':p.hills[5]+(depth<.25?'af':'46'))
  }
  c.restore();
 })
}
function rig(v){
 const ink=p.hills[5],rise=v.mast;
 group(at(8.78,10.35),()=>inBoat(v,()=>{
   // Continuous curved gunwale, paint stripe, keel, cabin and an angled bowsprit.
   c.beginPath();c.moveTo(-49,-10);c.quadraticCurveTo(-6,-.5,54,-16);
   c.quadraticCurveTo(49,-7,36,1);c.quadraticCurveTo(4,8,-36,4);c.closePath();fill(ink);
   c.beginPath();c.moveTo(-46,-8);c.quadraticCurveTo(1,-.25,51,-14);
   c.strokeStyle=p.beam;c.lineWidth=1.8;c.stroke();
   line([-47,-9,-53,-12],ink,1.2);line([36,-12,61,-19],ink,1.6);
   line([-37,4,-29,5,15,4,36,1],p.hills[3],2);
   rect(-26,-14,19,7,ink);line([-28,-14,-23,-17,-10,-17,-5,-14],ink,2);
   for(let n=0;n<3;n++)rect(-23+n*5,-13,3,2.7,p.hills[2]);
   rect(1,-12,10,5,ink);line([28,-12,28,-16,38,-16,38,-13],ink,1);
   const tip=-9-96*rise;
   line([-3,-5,-3,tip],ink,2.18);
   line([-2.45,-8,-2.45,tip],p.light+'a6',.52);
   line([-44,-9,-3,tip+3,53,-16],ink,.86);
   line([0,tip+8,32,-13],p.hills[4],.58);
   line([-42,-12-rise*7,-3,-11-rise*9],ink,1.9);
   if(!day.boat.sail){
     // Unfinished work stays at rest. The canvas remains furled on the boom.
     line([-40,-14-rise*7,-23,-15-rise*8,-5,-15-rise*8],p.light,3.2);
     for(let x=-37;x<-5;x+=8)line([x,-17-rise*8,x+1.1,-11-rise*8],ink,.9);
   }
   if(!day.boat.lamp)group(rise,()=>{
      poly([-3,tip,-11,tip-2.9+sin(t*3),-21,tip-.8,-14,tip+3,-3,tip+4],red);
   })
 }))
}
// Outline of a tick opens on the mast, its short arm becoming the foot of the sail.
// The centre seam and the curved edge move with the hull throughout the shot.
function sail(v){
 if(!day.boat.sail)return;
 const k=v.cloth;
 group(k,()=>inBoat(v,()=>{
   const billow=1.6*sin(t*1.7+day.angle);
   const head=-24-71*k,foot=-21,reach=-10-33*k;
   const fabric=grad(head,foot,[p.white,'#ffdfa7',p.beam]);
   c.beginPath();c.moveTo(-5.5,head);
   c.bezierCurveTo(reach*.58,head+16*k,reach+billow,foot-32*k,reach,foot+1.5);
   c.quadraticCurveTo(-24,foot-3,-5.5,foot-1);c.closePath();fill(fabric);
   poly([-5.5,head,-11,foot-2,-5.5,foot-1],p.white+'b8');
   c.beginPath();c.moveTo(-5.5,head);c.quadraticCurveTo(reach*.76,head+35*k,reach,foot+1.5);
   c.strokeStyle='#fff5d9';c.lineWidth=1;c.stroke();
   for(let j=1;j<=3;j++){
    const f=j/4,yy=lerp(head,foot,f);
    c.beginPath();c.moveTo(-6,yy);c.quadraticCurveTo(-9-13*f,yy-1.6,-6+f*(reach+7),yy+2.5);
    c.strokeStyle=p.hills[2]+'69';c.lineWidth=.54;c.stroke()
   }
   // A second piece of canvas catches the wind when more than one task is done.
   if(day.done>1){
     const hi=-21-58*k,X=8+34*k;
     c.beginPath();c.moveTo(1,hi);c.lineTo(X,-19);
     c.quadraticCurveTo(26,-24,3,-19);c.quadraticCurveTo(11+billow,-47,1,hi);
     c.closePath();fill(grad(hi,-19,[p.white,p.light,p.beam]));
     poly([1,hi,X-9,-21,X,-19],p.white+'ae');
     line([2,hi+4,X,-19],p.light,1.08)
   }
 }))
}
function guideLight(v){
 if(!v.lamp)return;
 group(v.lamp,()=>inBoat(v,()=>{
   const y=-105,beat=.9+.1*cos(t*2.48);
   glow(-3,y,34,'#ffb140',.70*beat);glow(-3,y,13,'#ffdd74',beat);
   box(-6.4,y-4,6.8,8.4,2,'#ffdc79');circle(-3,y,2.75,'#fff9d6');
   line([-7.4,y-4.4,1.4,y-4.4],p.hills[5],1.25);
   line([-6.8,y+4.1,.8,y+4.1],p.hills[5],1.18);
   line([-3,y-7.6,-3,y-5.1],p.hills[5],1);
   line([-3,y-11,-3,y-9],p.white,.9);
   for(let i of [-1,1])line([-3+8*i,y,-3+14*i,y],'#ffeb9e',1.3)
 }))
}
function symbols(v){
 // A marker beyond the three preview rows travels from the task summary at the right.
 const shown=day.tasks.slice(0,day.boat.panels);
 for(const state of ['done','later']){
  const total=state==='done'?day.done:day.later;
  if(!total)continue;
  const origins=[];
  shown.forEach((task,i)=>{if(task.state===state){
   const a=layout.tasks[i];origins.push({x:a.x+17,y:a.y,delay:i*.17})
  }});
  if(total>origins.length)origins.push({x:330,y:H*.625,delay:.27});
  origins.forEach((pt,i)=>{
   const check=state==='done',front=check&&i%2===1;
   const flight=at(6.75+pt.delay,check?9.9:10.8);
   const open=at(9.05,11.5);
   const x=lerp(pt.x,v.x+v.scale*(check?(front?5:-7):-3),flight);
   const y=lerp(pt.y,v.y-v.scale*(check?23:105),flight)-sin(flight*Math.PI)*(24+9*i);
   const opacity=at(6.02+pt.delay,6.7+pt.delay)*(1-at(check?10.45:10.59,check?11.92:11.68));
   group(opacity,()=>{
    const size=1+.47*sin(Math.PI*flight);
    group(1-flight,()=>box(x-8,y-8,16,16,5,check?'#595271':'#efe5cd'));
    if(check){
     const a=lerp(-5*size,(front?37:-36)*v.scale,open);
     const b=lerp(5*size,(front?-4:2)*v.scale,open);
     const rise=lerp(5*size,(front?56:71)*v.scale,open);
     line([x+a,y-1,x,y+4*(1-open),x+b,y-rise],p.hills[4]+'98',3.4);
     line([x+a,y-1,x,y+4*(1-open),x+b,y-rise],mix('#fffaf4','#ffe589',flight),1.93);
    }else{
     group(1-at(8.68,10.2),()=>{
      line([x-4,y+4,x+4,y-4,x-2,y-4], '#aa4b2c',1.7);
      line([x+4,y-4,x+4,y+2],'#aa4b2c',1.6);
     });
     group(at(8.3,9.6),()=>{glow(x,y,14,'#ffad34',.96);circle(x,y,3.35,'#fff5ba')})
    }
   })
  })
 }
}
function boat(){
 group(1-at(5.16,6.38),()=>{
   text('待办',28,H*.625,14,ink,600);
   const desc=(day.later?'留到明天 '+day.later+'   ':'')+'已完成 '+day.done+' / '+day.tasks.length;
   text(desc,362,H*.625,12,muted,400,'right')
 });
 const v=Coast.voyage(day,H,t);
 if(!v)return;
 if(t>8.2)reflection(v);
 boatHull(v);
 if(t>8.78){rig(v);sail(v);guideLight(v)}
 if(t>6&&t<11.92)symbols(v)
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
 boat();gulls();foreground();
 if(!poster)endtitle();
 texture();c.restore()
}
return {paint,palettes};
})();

