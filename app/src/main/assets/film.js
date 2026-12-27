/* Director for the 18s print. Frame drawing is pure with respect to the journal. */
'use strict';
function createFilm({onItem,onEmpty,onFinish,onLight,onStory,onBack,notice}){
 const $=id=>document.getElementById(id);
 const stage=$('stage'),art=$('art'),ctx=art.getContext('2d',{alpha:false});
 const film=$('film'), leaves=$('leaves'), range=$('progress');
 const D=18;
 let scene,sec=0,color=0,active=false,blank=false,playing=0,handle=0,sleep,epoch=0,start=0;
 let boxes, H, labels=[],hideUI=false;
 function dimensions(){
   const rect=stage.getBoundingClientRect();
   const dpr=Math.min(window.devicePixelRatio||1,2.25,1024/rect.width);
   art.width=Math.max(1,Math.round(rect.width*dpr));art.height=Math.max(1,Math.round(rect.height*dpr));
   H=390*art.height/art.width;boxes=Coast.layout(H)
 }
 function putLabel(row,b,kind,i){
   const el=document.createElement('button');
   el.className='leaf '+(i?'second ':'')+(row?(kind==='todo'?'task '+row.state:'note'):'blank');
   const task=kind==='todo', content=document.createElement('span');
   const text=row?.text||(task?'＋ 待办':'＋ 记件小事');
   el.setAttribute('aria-label',row?(task?(row.state==='done'?'取消完成 ':'完成 '):'编辑 ')+text:text);
   if(row){
     const mark=document.createElement('span');mark.className=task?'chip':'orb';
     mark.textContent=!task?'':row.state==='done'?'✓':row.state==='later'?'↗':'';
     el.append(mark)
   }
   content.className='body';content.textContent=text;
   el.append(content);
   if(!task&&row){const stamp=document.createElement('time');stamp.textContent=Journal.clock(row.at);el.append(stamp)}
   Object.assign(el.style,{left:b.x/3.9+'%',width:b.w/3.9+'%',top:(b.y-b.b/2)/H*100+'%',height:b.b/H*100+'%'});
   let timer,long=false,origin;
   const cancel=()=>clearTimeout(timer);
   el.onpointerdown=e=>{
    if(!row||!e.isPrimary)return;
    cancel();long=false;origin=[e.clientX,e.clientY];
    timer=setTimeout(()=>{long=true;onItem(row,true)},570);
   };
   el.onpointermove=e=>{if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>9)cancel()};
   el.onpointercancel=el.onpointerup=el.onpointerleave=cancel;
   el.oncontextmenu=e=>{e.preventDefault();cancel();if(!long&&row){long=true;onItem(row,true)}};
   el.onclick=()=>{if(!long){if(row)onItem(row,false);else onEmpty(kind)}long=false};
   leaves.append(el); labels.push({el,task,i,live:!!row});
 }
 function layout(){
   labels=[];leaves.replaceChildren();
   if(blank)return;
   for(let i=0;i<2;i++)if(scene.notes[i]||i===0)putLabel(scene.notes[i],boxes.notes[i],'note',i);
   for(let i=0;i<3;i++)if(scene.tasks[i]||i===0)putLabel(scene.tasks[i],boxes.tasks[i],'todo',i);
   // Actual button rectangles are the starting coordinates of moving clouds and hull segments.
   const frame=art.getBoundingClientRect();
   for(const {el,task,i} of labels){
     const r=el.getBoundingClientRect(), scale=390/frame.width;
     if(r.width>0)(task?boxes.tasks:boxes.notes)[i]={x:(r.left-frame.left)*scale,y:(r.top-frame.top+r.height/2)*scale,w:r.width*scale,b:r.height*scale};
   }
 }
 function draw(){
   if(!scene||stage.hidden)return;
   const scale=art.width/390;ctx.setTransform(scale,0,0,scale,0,0);
   printFilm.paint(ctx,H,blank?15.4:sec,color,blank,scene,boxes);
   for(const {el,task,i,live} of labels){
     let start=!live ? .05 : task ? 6.05+i*.17 : .35+i*.55;
     let k=Math.max(0,Math.min(1,(sec-start)/(!live ? .48 : task ? .78 : 1.15)));
     el.style.opacity=String(1-k);el.tabIndex=active?-1:0;
     el.style.transform='translateY('+(-k*(task?3:7))+'px)';
     el.hidden=!live&&active;
   }
   if(active){
    $('seconds').textContent=Journal.pad(Math.floor(sec))+' / 18';
    range.value=Math.round(sec*1000);
    $('mode').textContent=Journal.names[color];
    $('forward').textContent=playing>0?'暂停':sec>=D?'重播':'播放';
    $('reverse').textContent=playing<0?'暂停':'倒放';
    film.classList.toggle('light',sec<7.65);
    $('save').disabled=sec<11.9;
   }
 }
 function wake(){
   clearTimeout(sleep);film.classList.remove('sleep');
   if(playing)sleep=setTimeout(()=>{if(playing)film.classList.add('sleep')},2100)
 }
 function halt(){
   cancelAnimationFrame(handle);playing=0;wake()
 }
 function pause(){halt();draw()}
 function tick(ts){
   if(!playing)return;
   sec=Math.min(D,Math.max(0,start+playing*Math.max(0,ts-epoch)/1000));
   if(playing>0?sec>=D:sec<=0){halt();onFinish(sec)}else handle=requestAnimationFrame(tick);
   draw()
 }
 function play(dir=1){
   halt();if(dir>0&&sec>=D)sec=0;if(dir<0&&sec<=0)sec=D;
   start=sec;playing=dir;epoch=performance.now();draw();wake();handle=requestAnimationFrame(tick)
 }
 function seek(fraction){halt();sec=D*Math.min(1,Math.max(0,Number(fraction)||0));draw()}
 function view(model,type,empty=false){
   halt();scene=model;color=model.color;active=type!=='today';blank=empty;
   $('home').hidden=active;$('intro').hidden=!empty;$('foot').hidden=empty;film.hidden=!active;
   stage.classList.toggle('editing',!active);stage.classList.toggle('empty',empty);
   $('reel').textContent=type==='demo'?'示例 · 海边来信':model.key.split('-').join('.');
   $('back').textContent=type==='past'?'‹ 海岸':'‹ 今天';
   sec=type==='past'?D:0;
   dimensions();layout();draw();
   if(type==='watch'||type==='demo')play(1)
 }
 function save(){
   pause();if(sec<10.8)return;
   const poster=document.createElement('canvas');poster.width=1080;poster.height=Math.min(2600,Math.round(H*1080/390));
   try{
     const dst=poster.getContext('2d',{alpha:false}),k=1080/390;dst.setTransform(k,0,0,k,0,0);
     printFilm.paint(dst,poster.height/k,sec,color,true,scene);
     const png=poster.toDataURL('image/png');
     if(window.PocketArt)window.PocketArt.savePng(png);
     else{
      const link=document.createElement('a');link.href=png;link.download='已读-'+scene.key+'-'+Journal.names[color]+'.png';
      document.body.append(link);link.click();link.remove();notice('已生成无字壁纸')
     }
   }catch(_){notice('保存失败，请检查空间后重试')}finally{poster.width=poster.height=1}
 }
 function still(canvas,model){
   const k=canvas.width/390,dc=canvas.getContext('2d',{alpha:false});
   dc.setTransform(k,0,0,k,0,-k*268);
   printFilm.paint(dc,642,17.3,model.color,true,model)
 }
 $('surface').onclick=()=>playing?pause():play();
 $('back').onclick=()=>{pause();onBack()};
 $('forward').onclick=()=>playing===1?pause():play(1);
 $('reverse').onclick=()=>playing===-1?pause():play(-1);
 $('mode').onclick=()=>{color=(color+1)%3;draw();wake();onLight(color)};
 $('save').onclick=save;
 $('about').onclick=()=>{pause();onStory(scene)};
 range.oninput=()=>seek(range.value/18000);
 window.addEventListener('resize',()=>{if(scene&&!stage.hidden){dimensions();layout();draw()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
 window.addEventListener('keydown',e=>{
   if(!active||!$('cover').hidden||!$('gallery').hidden||e.target.tagName==='BUTTON'||e.target.tagName==='INPUT')return;
   if(e.code==='Space'){e.preventDefault();$('surface').click()}
   if(e.key==='ArrowRight'||e.key==='ArrowLeft')seek((sec+(e.key==='ArrowRight'?1:-1))/18)
 });
 return {view,seek,play,pause,still,progress:()=>sec/D,capture(b){hideUI=!!b;film.hidden=!active||hideUI;$('home').hidden=active||hideUI}}
}
