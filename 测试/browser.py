"""Run against real assets in a new, offline browser context, with fictional data only."""
import sys, time, json, hashlib, struct, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

def run(chrome, html, out, package=None):
    out=Path(out);out.mkdir(exist_ok=True,parents=True)
    result={'screens':[],'package':False}; errors=[]
    with sync_playwright() as pw:
        br=pw.chromium.launch(executable_path=chrome,headless=True,args=['--disable-gpu','--disable-extensions','--disable-background-networking','--no-first-run'])
        result['version']=br.version
        def show(w,h,dpr=1,target=html,init=''):
            c=br.new_context(offline=True,locale='zh-CN',timezone_id='Asia/Shanghai',viewport={'width':w,'height':h},is_mobile=w<900,has_touch=w<900,device_scale_factor=dpr)
            if init:c.add_init_script(init)
            page=c.new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda req:errors.append('unexpected external request') if req.url.startswith('http') else None)
            page.set_default_timeout(5000)
            page.clock.set_fixed_time('2026-12-21T18:05:00+08:00')
            page.goto(Path(target).resolve().as_uri())
            page.wait_for_function('!!window.showcase')
            return page
        def check(p):
            bad=p.evaluate("""()=>[...document.querySelectorAll('button:not([hidden])')].filter(b=>b.offsetWidth>0&&getComputedStyle(b).visibility!=='hidden'&&!(b.closest('#sheet,.scroll'))).filter(el=>{let r=el.getBoundingClientRect();return r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5}).map(b=>b.id||b.className)""")
            assert not bad,(p.viewport_size,bad)
        def moment(p,n):p.evaluate('s=>showcase.seek(s)',n)
        def pixels(p):return p.evaluate("""()=>{let c=document.getElementById('art'),px=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<px.length;i+=23)h=(Math.imul(h,33)+px[i])>>>0;return h}""")
        def photo(p,name):
            p.evaluate("document.querySelector('#toast').hidden=true")
            p.screenshot(path=out/(name+'.png'))
        for w,h in ((320,568),(360,600),(390,844),(430,932),(1280,800),(800,390)):
            page=show(w,h)
            check(page);page.locator('#sample').click();moment(page,.53);check(page)
            moment(page,1); check(page);page.locator('#back').click()
            assert page.evaluate("localStorage.length")==0
            page.locator('#blank').click();page.locator('#body .primary').click()
            moment(page,.7);page.locator('#back').click();page.locator('#memory').click()
            assert page.locator('.postcard').count()==1
            result['screens'].append([w,h]);page.context.close()
        p=show(390,800,2)
        def db():return p.evaluate("JSON.parse(localStorage.getItem('art.pocket.yidu.v1'))")
        def query(s):return p.locator(s)
        def click(s):query(s).click()
        def today(date):p.clock.set_fixed_time(date+'T18:15:00+08:00');p.reload();p.wait_for_function('!!window.showcase')
        def save(text,at,task=False):
            click('#begin' if query('#begin').is_visible() else '#add')
            if task:query('.tabs button').last.click()
            query('textarea').fill(text);query('input[type=time]').fill(at);click('#body .primary')
        photo(p,'empty')
        save('海边的小店，开门了。','08:12')
        save('小满说，晚霞像橘子汽水。','16:35')
        save('还书','09:16',True);save('理照片','13:38',True);save('寄明信片','18:10',True)
        query('.task').first.click();query('.task').nth(1).click()
        last=query('.task').last
        last.click(button='right');p.get_by_text('留到明天',exact=True).click()
        assert db()['days']['2026-12-21']['items'][2]['state']=='later'
        click('#mood');query('.setting').nth(1).click()
        p.reload();p.wait_for_function('!!window.showcase')
        assert query('.task.done').count()==2
        assert query('.task.later').count()==1
        photo(p,'day')
        click('#records');assert query('.row').count()==5;photo(p,'entries');click('#dismiss')
        click('#finish');p.wait_for_timeout(460);assert p.evaluate('showcase.progress()')>0
        click('#surface');before=p.evaluate('showcase.progress()');p.wait_for_timeout(130);assert p.evaluate('showcase.progress()')==before
        moment(p,7.8/18);photo(p,'wave')
        for sec, name in [(8.7,'fold'),(10.5,'hoist'),(13.45,'glow')]:
            moment(p,sec/18); photo(p,name)
            frame=pixels(p);moment(p,.9);moment(p,sec/18)
            assert pixels(p)==frame, 'Backward seek changed '+name
        moment(p,1);photo(p,'sunset');orig=pixels(p)
        click('#about');photo(p,'map')
        for cue in ['横轴铺成海浪','待办拼成船身','勾号扬帆','点亮桅灯']:
            assert cue in query('#body').inner_text(),cue
        query('#body .setting').nth(2).click()
        assert abs(p.evaluate('showcase.progress()')-7.5/18)<.01
        moment(p,1)
        click('#reverse');p.wait_for_timeout(500);assert p.evaluate('showcase.progress()')<.999
        moment(p,1);click('#mode');assert orig!=pixels(p);click('#mode');photo(p,'moon')
        with p.expect_download(timeout=10000) as dl:click('#save')
        png=dl.value.path().read_bytes()
        assert png[:4]==b'\x89PNG' and struct.unpack('>II',png[16:24])==(1080,2215)
        result['wallpaper']=[1080,2215,len(png)]
        click('#back');click('#memory');query('.postcard').first.click()
        assert pixels(p)==orig
        click('#back');click('#return')
        first=db()['days']['2026-12-21']
        today('2026-12-22')
        for _ in range(2):
            p.reload();assert query('.task').count()==1
        assert not query('.later').count()
        assert db()['days']['2026-12-22']['items'][0]['text']=='还书'
        save('不小心踩进一个水洼。','12:27')
        click('.leaf.note');query('textarea').fill('在水洼里发现了天空。');click('#body .primary')
        assert '天空' in query('.leaf.note').inner_text()
        save('这条是临时记录','16:35');click('#records');query('.row .more').first.click()
        click('#body .danger');click('#body .danger')
        assert len(db()['days']['2026-12-22']['items'])==2
        click('#mood');query('.setting').nth(2).click();click('#finish');moment(p,1);click('#back')
        today('2026-12-23')
        save('等到星星出来。','18:05')
        click('#mood');query('.setting').last.click();click('#finish');moment(p,1);click('#back')
        click('#memory');assert query('.postcard').count()==3;p.wait_for_timeout(370);photo(p,'coasts')
        query('.postcard').last.click();assert pixels(p)==orig
        assert db()['days']['2026-12-21']['items']==first['items']
        click('#about');click('#body .primary');assert query('.row').count()==5;click('#dismiss')
        click('#about');click('#body .danger');click('#body .danger')
        assert query('.postcard').count()==2
        click('#prefs');query('.setting').last.click();click('#return')
        assert p.evaluate("localStorage.getItem('art.pocket.yidu.v1.light')")=='2'
        today('2026-12-24');click('#begin');query('textarea').fill('过了零点，也不丢稿。')
        p.clock.set_fixed_time('2026-12-25T00:01:00+08:00');click('#body .primary')
        assert '零点' in query('#sheetTitle').inner_text()
        click('#body .primary');assert db()['days']['2026-12-25']['items'][0]['text'].startswith('过了')
        p.context.close()
        result['replays']=True
        # Same date and content, only task status changes. A replay must be seekable both ways.
        palette=show(390,790)
        status_images={}
        for state,states in [('none',[]),('open',['open']),('sail',['done']),('lamp',['later']),
                             ('both',['done','later']),('hidden',['open','open','open','done','later'])]:
            palette.evaluate("""states=>{
                const sample=Journal.sample();
                sample.items=sample.items.slice(0,2).concat(states.map((state,i)=>({
                    id:'item'+i,kind:'todo',text:'待办'+(i+1),state,at:15*60-i
                })));
                localStorage.setItem('art.pocket.yidu.v1',JSON.stringify({v:1,rev:42,days:{'2026-12-21':sample}}));
            }""",states)
            palette.reload()
            palette.locator('#finish').click();moment(palette,1)
            photo(palette,'case-'+state)
            status_images[state]=pixels(palette)
            palette.locator('#about').click()
            cues=palette.locator('#body').inner_text()
            assert ('待办拼成船身' in cues)==bool(states)
            assert ('勾号扬帆' in cues)==('done' in states)
            assert ('桅灯' in cues)==('later' in states)
            assert '灯塔' not in cues and '潮汐' not in cues
            palette.locator('#dismiss').click()
            moment(palette,.34);moment(palette,1)
            assert status_images[state]==pixels(palette)
        assert len(set(status_images.values()))==6
        result['sailCases']=list(status_images)
        palette.context.close()
        if package:
            data=json.dumps({'v':1,'rev':1,'days':{'2026-12-21':first}},ensure_ascii=False)
            mock="""let db=DATA;window.PocketDiary={readBook(){return JSON.stringify(db)},setting(){return -1},writeDays(rev,delta){if(rev!==db.rev)return 'stale';Object.assign(db.days,JSON.parse(delta));db.rev++;return 'ok'},openEditor(...args){window.wrote=args},openList(...args){window.listed=args}};window.PocketArt={savePng(data){window.png=data}}""".replace('DATA',data)
            pr=show(390,800,2,target=package,init=mock)
            pr.locator('#finish').click()
            moment(pr,1)
            assert pixels(pr)==orig
            pr.locator('#save').click()
            assert pr.evaluate("png.startsWith('data:image/png;base64,')")
            pr.locator('#back').click();pr.locator('#records').click()
            assert pr.evaluate('listed[0]')=='2026-12-21'
            pr.locator('#add').click()
            assert pr.evaluate('wrote[2]')=='note'
            pr.evaluate("showcase.accept({day:'2026-12-21',type:'save',kind:'note',text:'<script>日记</script>',at:1140})")
            assert '<script>' in pr.locator('.leaf.note').first.inner_text()
            result['package']=True;pr.context.close()
        br.close()
    assert not errors,errors
    result['errors']=errors
    (out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf8')
    print(json.dumps(result,ensure_ascii=False))
if __name__=='__main__':run(*sys.argv[1:])
