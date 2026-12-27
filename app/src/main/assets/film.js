'use strict';
(() => {
 const $=sel=>document.querySelector(sel);
 const stage=$('main'), art=$('#art'), context=art.getContext('2d',{alpha:false});
 const deck=$('#deck'), start=$('#start'), bar=$('#bar'), fill=$('#bar i');
 const toggle=$('#toggle'), replay=$('#replay'), save=$('#save'), mode=$('#mode'), time=$('#time');
 const toast=$('#toast'),D=18;
 const icons={
  play:'<path d="M6 3l14 9-14 9z" fill="currentColor"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3.3"/>',
  scenes:[
   '<path d="M3 17h18M8 21h8M5 13a7 7 0 0 1 14 0M12 2v1M4 5l1 1M20 5l-1 1"/>',
   '<path d="M3 14h18M5 18h14M8 22h8M5 10a7 7 0 0 1 14 0"/>',
   '<path d="M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11z"/>'
  ]
 };
 let sec=0,scene=0,frame=0,epoch=0,playing=false,clean=false,dragging=false,resumeAfter=false,overlayTimer;
 const clamp=x=>Math.max(0,Math.min(1,x));
 function notice(msg){
  clearTimeout(overlayTimer);toast.textContent=msg;toast.hidden=false;
  overlayTimer=setTimeout(()=>toast.hidden=true,1800);
 }
 function resize(){
  const size=stage.getBoundingClientRect();
  if(size.width<1||size.height<1)return;
  const ratio=Math.min(2.25,window.devicePixelRatio||1,1024/size.width);
  art.width=Math.round(size.width*ratio);art.height=Math.round(size.height*ratio);
  render();
 }
 function draw(dst,at,poster=false) {
  const ratio=dst.canvas.width/390;
  dst.setTransform(ratio,0,0,ratio,0,0);
  printFilm.paint(dst,dst.canvas.height/ratio,at,scene,poster)
 }
 const fmt=s=>'0:'+String(Math.floor(s)).padStart(2,'0');
 function render(){
  draw(context,sec);
  start.hidden=playing||sec>0||dragging;
  deck.hidden=!start.hidden;
  deck.classList.toggle('light',sec<7.5);
  time.textContent=fmt(sec)+' / 0:18';
  fill.style.width=sec*100/D+'%';
  bar.setAttribute('aria-valuenow',Math.round(sec*100/D));
  save.hidden=sec<10.5;
 }
 function updateIcon(){
  toggle.querySelector('svg').innerHTML=playing?icons.pause:icons.play;
  toggle.setAttribute('aria-label',playing?'暂停':sec>=D?'重新播放':'播放');
  mode.querySelector('span').textContent=printFilm.palettes[scene].name;
  mode.querySelector('svg').innerHTML=icons.scenes[scene];
 }
 function halt(){
  playing=false;cancelAnimationFrame(frame);updateIcon();
 }
 function pause(){halt();render()}
 function tick(now){
  if(!playing)return;
  sec=clamp((now-epoch)/(1000*D))*D;
  if(sec>=D)halt();else frame=requestAnimationFrame(tick);
  render();
 }
 function play(){
  if(playing)return;
  if(sec>=D)sec=0;
  playing=true;epoch=performance.now()-1000*sec;
  updateIcon();render();frame=requestAnimationFrame(tick)
 }
 function seek(t){
  halt();sec=clamp(Number(t)||0)*D;updateIcon();render();
 }
 function capture(hide){
  clean=!!hide;stage.classList.toggle('clean',clean);render();
 }
 function flip(){if(playing)pause();else play()}
 function scrub(ev){
  const box=bar.getBoundingClientRect();seek((ev.clientX-box.left)/box.width)
 }
 start.onclick=play;toggle.onclick=flip;art.onclick=flip;
 replay.onclick=()=>seek(0);
 bar.onpointerdown=ev=>{
  dragging=true;resumeAfter=playing;bar.setPointerCapture(ev.pointerId);scrub(ev)
 };
 bar.onpointermove=ev=>{if(dragging)scrub(ev)};
 bar.onpointerup=bar.onpointercancel=()=>{
  if(!dragging)return;dragging=false;
  if(resumeAfter&&sec<D)play();else render()
 };
 bar.onkeydown=ev=>{
  if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){
   seek((sec+(ev.key==='ArrowLeft'?-1:1))/D);ev.preventDefault();
  }
 };
 mode.onclick=()=>{scene=(scene+1)%3;updateIcon();render()};
 save.onclick=()=>{
  if(playing)pause();
  const poster=document.createElement('canvas');poster.width=1080;
  poster.height=Math.min(2600,Math.round(1080*art.height/art.width));
  try{
   draw(poster.getContext('2d',{alpha:false}),sec,true);
   const url=poster.toDataURL('image/png');
   if(window.PocketArt&&typeof window.PocketArt.savePng==='function'){
    window.PocketArt.savePng(url);
   } else {
    const link=document.createElement('a');
    link.href=url;link.download='已读-'+printFilm.palettes[scene].name+'.png';
    document.body.appendChild(link);link.click();link.remove();
    notice('已生成无字壁纸');
   }
  }catch(_){notice('导出失败，请稍后再试')}
  finally{poster.width=poster.height=1}
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
 document.addEventListener('keydown',e=>{
  if(e.key===' '&&document.activeElement.tagName!=='BUTTON'){flip();e.preventDefault()}
  if(e.key==='Escape'&&clean)capture(false)
 });
 window.addEventListener('resize',resize);
 window.showcase={seek,play,pause,progress:()=>sec/D,capture};
 updateIcon();resize();
})();

