'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const J=require('../app/src/main/assets/journal.js');
const C=require('../app/src/main/assets/coast.js');
const day='2026-12-31',date=new Date(day+'T18:15:05'),jan=new Date('2027-01-01T03:10:00');
const step=(b,type,data={})=>J.step(b,date,{type,day,...data});
function add(b=J.fresh(),text='海边',kind='note',at=690){return step(b,'save',{text,kind,at})}
const toggle=(b,id,type='toggle')=>step(b,type,{id});
test('adding and editing preserve identity and leave old state untouched',()=>{
 const b=add(),r=b.days[day].items[0],s=step(b,'save',{id:r.id,text:'  <b>海</b>　',kind:'todo',at:10});
 assert.equal(r.kind,'note');assert.equal(s.days[day].items.length,1);
 assert.deepEqual(s.days[day].items[0],{id:r.id,kind:'todo',text:'<b>海</b>',state:'open',at:10})
});
test('validation rejects missing content, invalid time and corrupted persistence',()=>{
 for(const t of ['','\n　\t','a'.repeat(241)])assert.throws(()=>add(J.fresh(),t));
 assert.throws(()=>add(J.fresh(),'x','todo',1440));
 assert.throws(()=>J.check({v:1,rev:0,days:{'2026-02-31':J.empty()}}));
 assert.throws(()=>J.check({v:2,rev:36,days:{}}));
 assert.throws(()=>toggle(add(),'missing'));
});
test('a low revision never causes a restored record to be overwritten',()=>{
 const b=add(add());b.rev=1;
 const next=add(b,'新记录');
 assert.equal(next.days[day].items.length,3);
 assert.equal(new Set(next.days[day].items.map(r=>r.id)).size,3)
});
test('todo status changes are reversible and mutually exclusive',()=>{
 const b=add(J.fresh(),'喝茶','todo'),id=b.days[day].items[0].id;
 const c=toggle(b,id),l=toggle(c,id,'later'),d=toggle(l,id,'later');
 assert.deepEqual([b,c,l,d].map(x=>x.days[day].items[0].state),['open','done','later','open']);
 assert.equal(Object.keys(toggle(d,id,'remove').days).length,0);
});
test('a quiet day is valid, end is idempotent, another edit reopens the same date',()=>{
 const b=step(J.fresh(),'end');
 assert.equal(b.days[day].end.scene,0);
 assert.strictEqual(step(b,'end'),b);assert.equal(add(b).days[day].end,null);
 assert.throws(()=>step(b,'forget',{key:day}));
});
test('dates and daybreak use the local calendar, including leap days',()=>{
 assert.equal(J.next('2024-02-28'),'2024-02-29');
 assert.equal(J.next(day),'2027-01-01');
 assert.throws(()=>J.step(add(),jan,{day,type:'end'}));
});
test('only explicitly postponed items cross a year boundary, once',()=>{
 let b=add(J.fresh(),'顺延','todo'),id=b.days[day].items[0].id;
 b=add(toggle(b,id,'later'),'普通','todo');
 b=add(b,'完成','todo');b=toggle(b,b.days[day].items[2].id);
 const closed=step(b,'end'), before=C.bake(closed.days[day],day);
 let moved=J.step(closed,jan,{type:'sync'});
 for(let i=0;i<4;i++)moved=J.step(JSON.parse(JSON.stringify(moved)),jan,{type:'sync'});
 const arr=moved.days[J.stamp(jan)].items;
 assert.equal(arr.length,1);assert.equal(arr[0].text,'顺延');assert.equal(arr[0].state,'open');
 assert.deepEqual(C.bake(moved.days[day],day),before);
 const gone=J.step(moved,jan,{day:J.stamp(jan),key:day,type:'forget'});
 assert.equal(gone.days[J.stamp(jan)].items.length,1);assert.equal(gone.days[day],undefined)
});
test('gaps do not create fake days, old entries close at the end of the day',()=>{
 const b=add(J.fresh(),'读完','todo');
 const c=J.step(toggle(b,b.days[day].items[0].id,'later'),new Date('2027-01-06T08:12:00'),{type:'sync'});
 assert.deepEqual(Object.keys(c.days),[day,'2027-01-06']);assert.equal(c.days[day].end.at,1439);
 assert.strictEqual(J.step(c,new Date('2027-01-06T23:02:00'),{type:'sync'}),c);
});
test('a failed write never mutates the book, revision conflicts stop the update',()=>{
 const b=add(), old=JSON.stringify(b);
 const store=J.storage({readBook:()=>old,writeDays:()=> 'stale'});
 assert.throws(()=>J.update(store,b,date,{day,type:'end'},0),/刷新/);
 assert.equal(JSON.stringify(b),old);
 assert.throws(()=>J.update({commit(){throw Error('quota')}},b,date,{day,type:'end'},0),/quota/);
 assert.equal(JSON.stringify(b),old)
});
test('clock, preference and mood have an explicit order, old colours remain fixed',()=>{
 assert.deepEqual([299,300,689,690,1139,1140].map(m=>J.light(-1,-1,m)),[2,1,1,0,0,2]);
 assert.equal(J.light(-1,2,300),2);
 const d=step(step(add(),'mood',{value:1}),'end').days[day];
 assert.equal(C.bake(d,day,1100,2).color,1)
});
test('same diary gives same landscape, text and time change drawing inputs',()=>{
 const m=C.bake(add().days[day],day,995),old=C.bake(JSON.parse(JSON.stringify(add().days[day])),day,995);
 assert.deepEqual(m,old);assert.notEqual(m.seed,C.bake(add(J.fresh(),'下雨').days[day],day).seed);
 const late=C.bake(add(J.fresh(),'海边','note',1200).days[day],day);
 assert.notDeepEqual(m.ridge,late.ridge);assert.notDeepEqual(m.chart,late.chart);
 const demo=C.bake(J.sample(),day);assert.equal(demo.done,2);assert.equal(demo.later,1)
});
test('native persistence passes both calendar changes in one delta',()=>{
 let b=add(J.fresh(),'写作业','todo');
 b=toggle(b,b.days[day].items[0].id,'later');
 let calls=0;
 const layer=J.storage({writeDays(rev,delta){
   calls++;assert.equal(rev,b.rev);
   assert.deepEqual(Object.keys(JSON.parse(delta)),[day,'2027-01-01']);return 'ok'
 }});
 const c=J.update(layer,b,jan,{type:'sync'},0);
 assert.equal(calls,1);assert.equal(c.rev,b.rev+1)
});
test('the chart baseline and rolling horizon share a single expanding line',()=>{
 for(const h of [591,642,790,932]){
   assert.deepEqual(C.axis(h,0),{x:29,w:332,y:h*.534,f:0});
   let old=C.axis(h,0);
   for(let i=1;i<=180;i++){
    let a=C.axis(h,i/10);
    assert.ok(a.x<=old.x&&a.w>=old.w&&a.y>=old.y);
    assert.ok(a.y-old.y<h*.003);
    old=a
   }
   assert.equal(old.x,-3);assert.equal(old.w,396);
   assert.ok(Math.abs(old.y-h*.601)<1e-6);
 }
});
function materialize(states){
 const items=states.map((state,i)=>({id:'task'+i,state,kind:'todo',text:'第'+i+'件事',at:450+i}));
 return C.bake({...J.empty(),items},day,1130)
}
test('empty and note-only days leave the sea open, even in wallpaper and history frames',()=>{
 for(const page of [J.empty(),add().days[day]]){
    const d=C.bake(page,day);
    assert.equal(d.boat,null);
    for(const s of [0,7.5,9,11.9,15.4,17.3,18])assert.equal(C.voyage(d,790,s),null)
 }
});
test('a single boat reflects completed work separately from postponed tasks',()=>{
 const cases=[['open'],['done'],['later'],['done','later'],['open','open','later'],['done','done','done']];
 for(const states of cases){
    const d=materialize(states),b=C.voyage(d,790,18);
    assert.equal(b.mast,1);
    assert.equal(b.cloth===1,states.includes('done'));
    assert.equal(b.wake>0,states.includes('done'));
    assert.equal(b.travel>0,states.includes('done'));
    assert.equal(b.lamp===1,states.includes('later'));
    assert.equal(d.boat.panels,Math.min(states.length,3))
 }
 assert.ok(materialize(['done','done']).boat.wake>materialize(['done']).boat.wake);
});
test('offscreen tasks matter; changing only the status leaves the shore, sky and weather stable',()=>{
 const a=materialize(['open','open','open','open','open']);
 const b=materialize(['done','later','open','open','open']);
 assert.deepEqual(b.tasks.slice(0,3),a.tasks.slice(0,3));
 assert.deepEqual(b.chart,a.chart);assert.deepEqual(b.ridge,a.ridge);assert.equal(b.seed,a.seed);
 assert.equal(b.boat.panels,3);assert.equal(b.boat.lamp,true);assert.equal(b.boat.sail,true)
});
test('forward and reverse motion agree; boat stays in frame and approaches open water',()=>{
 const d=materialize(['done','later','done']);
 for(const h of [591,642,790,980]){
   const frames=Array.from({length:541},(_,i)=>C.voyage(d,h,i/30));
   for(let i=540;i>=0;i--){
     const v=frames[i];
     assert.deepEqual(v,C.voyage(d,h,i/30));
     assert.ok(v.x-55*v.scale>0&&v.x+62*v.scale<390);
     assert.ok(v.y-107*v.scale>h*.55&&v.y+7*v.scale<h*.81);
     if(i)assert.ok(Math.abs(v.x-frames[i-1].x)<1)
   }
   assert.ok(frames[540].x>frames[320].x&&frames[540].y<frames[320].y)
 }
});
