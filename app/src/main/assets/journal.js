/* 只有这里决定一天如何结算。界面可换，已保存的日期、文字和当时的光线不跟着变。 */
'use strict';
const Journal = (()=>{
 const names=['余晖','晨雾','月色'], moods=['轻快','平静','疲惫'];
 const pad=n=>String(n).padStart(2,'0');
 const stamp=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 const minute=d=>d.getHours()*60+d.getMinutes();
 function next(key){let d=new Date(key+'T12:00:00');d.setDate(d.getDate()+1);return stamp(d)}
 const clock=m=>pad(Math.floor(m/60))+':'+pad(m%60);
 const empty=()=>({items:[],mood:-1,end:null});
 const fresh=()=>({v:1,rev:0,days:{}});
 const itemStates=['open','done','later'];
 const isDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&stamp(new Date(s+'T12:00:00'))===s;
 const goodMinute=m=>Number.isInteger(m)&&m>=0&&m<1440;
 const goodScene=s=>[-1,0,1,2].includes(s);
 function check(b) {
   if(!b||b.v!==1||!Number.isSafeInteger(b.rev)||b.rev<0||!b.days||typeof b.days!=='object'||Array.isArray(b.days))throw Error('无法读取这本日记，原记录已保留');
   for(const [date,d] of Object.entries(b.days)){
    if(!isDate(date)||!d||!Array.isArray(d.items)||!goodScene(d.mood)||
      !(d.end===null||(d.end&&goodMinute(d.end.at)&&[0,1,2].includes(d.end.scene)&&d.end.v===1)))throw Error('日期数据有误，已停止写入');
    const ids=new Set();
    for(const r of d.items){
     if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.text!=='string'||!r.text.trim()||r.text.length>240||!goodMinute(r.at)||
        !(r.kind==='note'&&r.state==='open'||r.kind==='todo'&&itemStates.includes(r.state)))throw Error('记录不完整，已停止写入');
     ids.add(r.id);
    }
   }return b
 }
 const light=(mood,preference,at)=>mood!==-1?mood:preference!==-1?preference:at>=300&&at<690?1:at>=690&&at<1140?0:2;
 function seal(d,at,pref,auto=false){d.end={v:1,at,scene:light(d.mood,pref,at),auto}}
 function step(book,now,act,pref=-1) {
   const today=stamp(now),tm=minute(now);
   if(!goodScene(pref))throw Error('请重新选择光景');
   const days={...book.days}, changed=new Set();
   // 过去的页面只在第一次跨日时归档。只把明确选了“留到明天”的待办复制一次。
   for(const key of Object.keys(days).sort()){
    if(key>=today)break;
    const old=days[key];
    if(old.end?.rolled)continue;
    const past={...old};
    if(!past.end)seal(past,1439,pref,true);
    past.end={...past.end,rolled:true};days[key]=past;changed.add(key);
    const pending=past.items.filter(i=>i.state==='later');
    if(pending.length){
     // 若隔了几天才打开，转入下一次真正使用的今天，不凭空生成一串空白日记。
     const dest=today;
     const d=days[dest]||empty();
     const extra=pending.filter(i=>!d.items.some(x=>x.from===key&&x.parent===i.id))
       .map(i=>({kind:'todo',text:i.text,state:'open',at:tm,id:'r'+key+'-'+i.id.slice(-48),from:key,parent:i.id}));
     if(extra.length){days[dest]={...d,end:null,items:d.items.concat(extra)};changed.add(dest)}
    }
   }
   if(act.type!=='sync'){
    if(act.day!==today)throw Error('已经跨天，请回到今天重新确认');
    const d={...(days[today]||empty())};
    d.items=d.items.slice();
    const i=act.id?d.items.findIndex(r=>r.id===act.id):-1;
    const existing=d.items[i];
    if(act.id&&!existing)throw Error('这条记录已经变了，请刷新');
    switch(act.type){
     case 'save':{
       const value=String(act.text??'').trim();
       if(!value||value.length>240) throw Error('请输入 1 到 240 个字符');
       if(!['note','todo'].includes(act.kind)||!goodMinute(act.at))throw Error('请检查类型和时间');
       // A restored book can have a smaller revision than the IDs it already contains.
       let number=book.rev+1;
       const occupied=new Set(d.items.map(item=>item.id));
       while(occupied.has(today+'-'+number))number++;
       const row={...existing,id:existing?.id||today+'-'+number,text:value,at:act.at,kind:act.kind,
         state:act.kind==='todo'&&existing?.kind==='todo'?existing.state:'open'};
       if(existing)d.items[i]=row;else d.items.push(row);
       d.end=null; break;
     }
     case 'toggle':case 'later':{
       if(existing?.kind!=='todo')throw Error('请选择待办');
       const s=act.type==='later'?'later':'done';
       d.items[i]={...existing,state:existing.state===s?'open':s};d.end=null;break
     }
     case 'remove':if(!existing)throw Error('记录不存在');d.items.splice(i,1);d.end=null;break;
     case 'mood':if(!goodScene(act.value))throw Error('心情无效');d.mood=act.value;d.end=null;break;
     case 'forget':{
       if(!isDate(act.key)||act.key>=today||!days[act.key]?.end)throw Error('只能删除已经结束的往日记录');
       delete days[act.key];return check({v:1,rev:book.rev+1,days});
     }
     case 'end':if(!d.end)seal(d,tm,pref);else return book;break;
     default:throw Error('不支持这个操作');
    }
    if(!d.items.length&&!d.end&&d.mood===-1)delete days[today];else days[today]=d;
    changed.add(today);
   }
   if(!changed.size)return book;
   return check({v:1,rev:book.rev+1,days})
 }
 function update(store,b,now,action,pref){
   const nextBook=step(b,now,action,pref);
   if(b!==nextBook){
    const patch={};
    for(const k of new Set([...Object.keys(b.days),...Object.keys(nextBook.days)])){
     if(b.days[k]!==nextBook.days[k])patch[k]=nextBook.days[k]||null;
    }
    store.commit(b.rev,patch,nextBook);
   }
   return nextBook
 }
 function storage(bridge){
   const key='art.pocket.yidu.v1';
   const load=()=>{
    const raw=bridge?bridge.readBook():localStorage.getItem(key);
    if(raw===null&&!bridge)return fresh();
    if(!raw)throw Error('日记暂时无法打开');
    return check(JSON.parse(raw));
   };
   return {
    load,
    commit(rev,delta,whole){
     if(bridge){
      const result=bridge.writeDays(rev,JSON.stringify(delta));
      if(result!=='ok')throw Error(result==='stale'?'记录已在别处更新，请刷新':'没有保存成功，请检查空间后重试');
     }else{
      if(load().rev!==rev)throw Error('记录已在其他窗口改变，请刷新');
      localStorage.setItem(key,JSON.stringify(whole));
     }
    },
    pref(){const n=Number(bridge?bridge.setting():localStorage.getItem(key+'.light')??-1);return goodScene(n)?n:-1},
    setPref(n){
     if(!goodScene(n))throw Error('光景无效');
     if(bridge){if(!bridge.setSetting(n))throw Error('偏好未保存')}else localStorage.setItem(key+'.light',String(n))
    }
   }
 }
 function sample(){
   return {mood:0,end:{v:1,at:1122,scene:0},items:[
    ['note','赶在铃声响起之前，交了最后一版。',550,'open'],
    ['note','小满说，快看窗外的晚霞。',1118,'open'],
    ['todo','改报告',660,'done'],['todo','回邮件',826,'done'],['todo','还书',986,'later']
   ].map(([kind,text,at,state],i)=>({kind,text,at,state,id:'sample'+i}))}
 }
 return {names,moods,pad,stamp,minute,next,clock,empty,fresh,check,light,step,update,storage,sample}
})();
if(typeof module!=='undefined')module.exports=Journal;
