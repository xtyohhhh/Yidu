/* Page controller. All user-entered text is placed with textContent. */
'use strict';
(()=>{
 const $=id=>document.getElementById(id), J=Journal, bridge=window.PocketDiary;
 const store=J.storage(bridge);
 let book, pref=-1, current, view='today', toastHandle,dialog,observer,chosen,from='today',ready=false;
 function node(tag,cls,txt){let n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
 function button(label,cls,fun){let n=node('button',cls,label);n.type='button';n.onclick=fun;return n}
 function toast(s){clearTimeout(toastHandle);$('toast').textContent=s;$('toast').hidden=false;toastHandle=setTimeout(()=>$('toast').hidden=true,2400)}
 function dismiss(){
  $('cover').hidden=true;$('body').replaceChildren();dialog=null;$('sheet').scrollTop=0;$('dismiss').hidden=false;
  for(const id of ['home','film','leaves','gallery'])$(id).inert=false
 }
 function sheet(title,kind='menu'){
  clearTimeout(toastHandle);$('toast').hidden=true;
  dismiss();dialog=kind;$('sheetTitle').textContent=title;$('cover').hidden=false;
  for(const id of ['home','film','leaves','gallery'])$(id).inert=true;
  return $('body')
 }
 function fail(error){
   const body=sheet('暂时无法保存','error');
   $('dismiss').hidden=true;
   body.append(node('p','',error.message||'请检查本地存储空间'),button('重新读取原记录','primary wide',init));
 }
 function message(label,text,yes,callback,danger=false){
   const body=sheet(label,'question');
   body.append(node('p','',text),button(yes,danger?'outline wide danger':'primary wide',callback),button('取消','outline wide',dismiss))
 }
 function fmt(key){const d=new Date(key+'T12:00:00');return (d.getMonth()+1)+' 月 '+d.getDate()+' 日　周'+'日一二三四五六'[d.getDay()]}
 function apply(action){
   const prev=book,now=new Date();
   try{book=J.update(store,book,now,action,pref);return true}
   catch(e){
    book=prev;
    if(action.day&&action.day!==J.stamp(now)){
      if(action.type==='save'){
       message('已经过了零点','刚写下的内容还在。可以把它记到今天，昨天的海岸会保留原样。','记在今天',()=>{
        dismiss();init();if(ready)applyAndHome({...action,day:current,id:null,at:J.minute(new Date())})
       });
      }else{dismiss();init();toast('已切换到今天，请重新确认')}
    }else if((dialog==='editor'||dialog==='menu')&&!e.message.includes('刷新'))toast(e.message||'保存失败');
    else fail(e);
    return false
   }
 }
 function applyAndHome(act){
   if(!apply(act))return;
   dismiss();today();
   if(act.type==='later')toast(book.days[current].items.find(i=>i.id===act.id)?.state==='later'?'已留到明天，船上会亮起桅灯':'已取消顺延');
   if(act.type==='save')toast(act.id?'修改已保存':'已记下');
   if(act.type==='remove')toast('已删除')
 }
 const film=createFilm({
  onItem:(r,long)=>long?actions(r):r.kind==='todo'?modify(r,'toggle'):edit(r),
  onEmpty:kind=>edit(null,kind),onBack:back,onFinish:()=>{},onLight:()=>{},onStory:story,notice:toast
 });
 function init(){
   ready=false;
   try{
    book=store.load();pref=store.pref();
    const now=new Date();current=J.stamp(now);
    book=J.update(store,book,now,{type:'sync'},pref);
    ready=true;dismiss();today()
   }catch(e){fail(e)}
 }
 function today(){
   observer?.disconnect();$('gallery').hidden=true;view='today';chosen=current;
   const day=book.days[current]||J.empty(),data=Coast.bake(day,current,J.minute(new Date()),pref);
   $('today').textContent=fmt(current);
   $('mood').textContent=day.mood===-1?'心情 · 随时间 ⌄':'心情 · '+J.moods[day.mood]+' ⌄';
   if(day.mood===-1&&pref!==-1)$('mood').textContent='默认 · '+J.names[pref]+' ⌄';
   $('records').textContent='全部 '+day.items.length+' 条 ›';
   $('finish').textContent=day.end?'重看今天':'✓ 全部已读';
   $('add').textContent=day.end?'＋ 继续写':'＋ 写一笔';
   const isEmpty=!day.items.length&&!day.end;
   if(isEmpty)data.color=0;
   film.view(data,'today',isEmpty)
 }
 function finish(){
   if(!apply({type:'end',day:current}))return;
   dismiss();from='today';view='watch';chosen=current;
   film.view(Coast.bake(book.days[current],current),'watch')
 }
 function demo(){
   from=view==='gallery'?'gallery':'today';$('gallery').hidden=true;view='demo';chosen=null;
   const data=Coast.bake(J.sample(),'2026-09-21');data.title='示例';film.view(data,'demo')
 }
 function goPast(key){
   from='gallery';chosen=key;view='past';$('gallery').hidden=true;
   const model=Coast.bake(book.days[key],key);model.title='那天';film.view(model,'past')
 }
 function gallery(){
   dismiss();film.pause();observer?.disconnect();view='gallery';$('gallery').hidden=false;
   const dates=Object.keys(book.days).filter(k=>book.days[k].end).sort().reverse();
   const root=$('shelf');root.replaceChildren();
   $('shelfText').textContent=dates.length?'收好 '+dates.length+' 天。点开一幅画，倒着看它的来处。':'每次点「全部已读」，这里就会留下一片海。';
   if('IntersectionObserver'in window){
     observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){paintMini(e.target);observer.unobserve(e.target)}
     },{root:$('gallery').querySelector('.scroll'),rootMargin:'180px'})
   }
   function paintMini(c){const k=c.dataset.date;if(!book.days[k])return;c.width=624;c.height=390;film.still(c,Coast.bake(book.days[k],k))}
   for(const k of dates){
     const d=book.days[k],card=button('','postcard',()=>goPast(k));
     const canvas=node('canvas');canvas.dataset.date=k;
     const row=node('div','dateName');row.append(node('strong','',k.replace(/-/g,'.')),node('small','',J.names[d.end.scene]+'　'+d.items.length+' 笔　›'));
     card.append(canvas,row);root.append(card);
     if(observer)observer.observe(canvas);else paintMini(canvas)
   }
   $('gallery').querySelector('.scroll').scrollTop=0
 }
 function edit(row,kind='note'){
   const original=current;
   const value=row||{kind,at:J.minute(new Date()),text:''};
   if(bridge){
    dismiss();bridge.openEditor(original,row?.id||'',value.kind);return
   }
   const body=sheet(row?'修改记录':'写一笔','editor');
   let selected=value.kind;
   const tabs=node('div','tabs'),note=button('随记','',()=>choose('note')),task=button('待办','',()=>choose('todo'));
   const entry=node('textarea');entry.maxLength=240;entry.rows=3;entry.value=value.text;entry.setAttribute('aria-label','记录内容');
   const time=node('input');time.type='time';time.value=J.clock(value.at);time.setAttribute('aria-label','记录时间');
   const count=node('small'),line=node('div','line'),hint=node('p','hint');
   const submit=button('保存','primary wide',()=>{
     if(!entry.value.trim()||!time.value){toast('请填写内容和时间');return}
     const [h,m]=time.value.split(':').map(Number);
     applyAndHome({type:'save',day:original,id:row?.id,kind:selected,at:h*60+m,text:entry.value})
   });
   function changed(){count.textContent=entry.value.length+' / 240';submit.disabled=!entry.value.trim()}
   function choose(kind){
    selected=kind;note.classList.toggle('on',kind==='note');task.classList.toggle('on',kind==='todo');
    entry.placeholder=kind==='note'?'有什么想记住的小事？':'想完成哪件事？';
    hint.textContent=kind==='note'?'随记会化成云。':'轻触待办可打勾，长按可留到明天。';
   }
   tabs.append(note,task);line.append(node('span','','记录时间'),time,count);body.append(tabs,entry,line,hint,submit);
   if(row)body.append(button('更多操作','outline wide',()=>actions(row)));
   entry.oninput=changed;choose(selected);changed();entry.focus()
 }
 function modify(r,type){
   if(type==='remove'){
    message('删除这条记录？','删除后，它也会从今天的风景中移除。','删除',()=>applyAndHome({type,day:current,id:r.id}),true);return
   }
   applyAndHome({type,day:current,id:r.id})
 }
 function actions(r){
   const body=sheet('这条记录');
   body.append(node('p','summary',r.text),button('修改文字与时间','setting',()=>edit(r)));
   if(r.kind==='todo')body.append(button(r.state==='done'?'取消完成':'标记完成','setting',()=>modify(r,'toggle')),
      button(r.state==='later'?'取消顺延':'留到明天','setting',()=>modify(r,'later')));
   body.append(button('删除','setting danger',()=>modify(r,'remove')))
 }
 function itemList(day,key,readOnly){
   if(bridge&&key){dismiss();bridge.openList(key,readOnly);return}
   const body=sheet(readOnly?'这一天的记录':'全部记录');
   if(!day.items.length)body.append(node('p','','这一天留了一片空白。'));
   if(!readOnly)body.append(node('p','hint','点文字修改，点左侧方框切换完成状态。'));
   for(const r of Coast.bake(day,key||'demo').rows){
    const row=node('div','row '+r.state);
    if(r.kind==='todo'){
     const mark=button(r.state==='done'?'✓':r.state==='later'?'↗':'','chip',()=>modify(r,'toggle'));mark.disabled=readOnly;
     mark.setAttribute('aria-label','完成状态');row.append(mark)
    }
    const label=button('','summary',()=>edit(r));label.disabled=readOnly;
    const s=r.kind==='note'?'随记':r.state==='done'?'已完成':r.state==='later'?'留到明天':'待办';
    label.append(node('span','label',J.clock(r.at)+'　'+s+(r.from?'　由 '+r.from+' 顺延':'')),document.createTextNode(r.text));
    row.append(label);
    if(!readOnly)row.append(button('•••','more',()=>actions(r)));
    body.append(row)
   }
   if(!readOnly)body.append(button('＋ 写一笔','primary wide',()=>edit(null)))
 }
 function settings(mood){
   const body=sheet(mood?'今天的心情':'默认光景');
   body.append(node('p','',mood?'心情会改变今天海岸的光色。':'默认按结束时刻选光景。每天的心情可单独覆盖，往日海岸保持原样。'));
   const value=mood?(book.days[current]?.mood??-1):pref;
   for(const i of [-1,0,1,2]){
     const b=button('','setting'+(value===i?' selected':''),()=>{
       if(mood){if(i===value)dismiss();else applyAndHome({type:'mood',day:current,value:i})}
       else{try{store.setPref(i);pref=i;dismiss();toast('偏好已保存')}catch(e){toast(e.message)}}
     });
     const tag=node('strong','');tag.append(node('i','swatch '+(i===-1?'auto':'s'+i)),
       document.createTextNode(i===-1?(mood?'跟随默认':'随时间'):(mood?J.moods[i]+' · ':'')+J.names[i]));
     b.append(tag,node('span','',i===value?'✓':''));body.append(b)
   }
   if(mood)body.append(button('设置默认光景','outline',()=>settings(false)))
 }

 function story(s){
   const body=sheet('这片海的来处');
   const demo=view==='demo';
   body.append(node('p','',demo?'示例里的记录是虚构的，不会放入你的海岸。':'收起于 '+J.clock(s.at)+'，最初的光景是'+J.names[s.color]+'。切换预览不会改写它。'));
   const cues=[[s.notes.length?'随记变成云':'天空留白',s.notes.length+' 条随记',3.1],['记录起伏成山',s.rows.length+' 笔',6],['横轴铺成海浪','一天的节奏',7.5]];
   if(s.boat){
     cues.push(['待办拼成船身',s.tasks.length+' 件',8.7]);
     if(s.done) cues.push(['勾号扬帆，划出金色航迹',s.done+' 件完成',14.8]);
     if(s.later) cues.push(['为明天点亮桅灯',s.later+' 件顺延',12.2]);
     if(!s.done) cues.push(['收帆静泊','今天尚未勾选',15.6]);
   } else cues.push(['没有待办，海面留白','静海',15.6]);
   for(const [name,desc,sec] of cues){
    const b=button('','setting',()=>{dismiss();film.seek(sec/18)});
    b.append(node('strong','',name),node('small','',desc+'　›'));body.append(b)
   }
   body.append(node('p','hint','轻触任意一行，停在变化发生的时刻。'),
     button('读这一天的记录','primary wide',()=>itemList(demo?J.sample():book.days[chosen],chosen,true)));
   if(chosen&&chosen<current){
    const key=chosen;
    body.append(button('删除这一天','setting danger',()=>message('删除 '+key+'？','这一天的记录和画面将一起删除。已经顺延到其他日期的待办会保留。','确认删除',()=>{
      if(apply({type:'forget',day:current,key}))gallery()
    },true)))
   }
 }
 function back(){
   if(dialog){if(dialog!=='error')dismiss();else init();return true}
   if(view==='today')return false;
   film.pause();
   if((view==='past'||view==='demo')&&from==='gallery')gallery();
   else init();
   return true
 }
 function refresh(){
   if(!ready||dialog||view!=='today')return;
   if(current!==J.stamp(new Date()))init();
 }
 $('memory').onclick=gallery;$('return').onclick=init;
 $('sample').onclick=$('demo').onclick=demo;
 $('prefs').onclick=()=>settings(false);
 $('add').onclick=$('begin').onclick=()=>edit(null);
 $('mood').onclick=()=>settings(true);
 $('records').onclick=()=>itemList(book.days[current]||J.empty(),current,false);
 $('finish').onclick=finish;
 $('blank').onclick=()=>message('把今天留白？','即使没有记录，也可以收好一片海。今天还能继续写。','全部已读',finish);
 $('dismiss').onclick=dismiss;
 $('cover').onclick=e=>{if(e.target===$('cover')&&dialog!=='error'&&dialog!=='editor')dismiss()};
 window.addEventListener('keydown',e=>{if(e.key==='Escape')back()});
 window.addEventListener('storage',e=>{if(e.key?.startsWith('art.pocket.yidu.')&&ready){
   if(!dialog&&view==='today')init();else toast('其他窗口修改了日记，返回今天可刷新')
 }});
 window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 setInterval(refresh,15000);
 window.showcase={...film,back,refresh,accept(action){
   if(!ready||view!=='today')return false;
   applyAndHome(action);return true
 }};
 init()
})();
