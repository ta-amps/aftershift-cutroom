from playwright.sync_api import sync_playwright
from pathlib import Path
import json,base64,time,sys
if len(sys.argv)!=3:
    raise SystemExit('Usage: python3 capture.py PATH_TO_WAKE_CIRCUIT NEW_DIRECTORY')
game=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2])
out.mkdir(parents=True)
with sync_playwright() as p:
    b=p.chromium.launch(headless=True,channel='chromium',timeout=150000,args=['--enable-gpu','--enable-webgl','--use-gl=angle','--use-angle=gl','--disable-renderer-backgrounding'])
    page=b.new_page(viewport=dict(width=630,height=1120))
    page.on('pageerror',lambda e: print('ERROR',str(e)[:190],flush=True))
    info=page.evaluate('''() => {const gl=document.createElement("canvas").getContext("webgl2");if(!gl)return null;const ext=gl.getExtension("WEBGL_debug_renderer_info");return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL'}''')
    print(info,flush=True)
    if not info: raise RuntimeError('WebGL 2 is unavailable')
    if 'SwiftShader' in info: print('Software rendering can be slow.')
    page.goto((game/'Wake-Circuit.html').as_uri()+'#pilot=expert&seed=2176&graphics=Standard',wait_until='domcontentloaded',timeout=80000)
    page.wait_for_function('wakeCircuit.ready',timeout=150000)
    page.add_script_tag(path='drive.js')
    print(page.evaluate("""() => {
      const w=wakeCircuit;
      window.R=Drive.makeRace(2176,[]);
      w.scene.resize(630,1120);
      return [Drive.HZ,w.settings.quality,R.gates.length];
    }"""),flush=True)
    log=[]
    t=time.time()
    for i in range(341):
        item=page.evaluate("""n => {
            const ticks=6495+5*n, w=wakeCircuit;
            while(!R.end&&R.step<ticks)Drive.tick(R,Drive.pilot(R,'expert'));
            const view=n<96?'Chase':n<144?'High':n<192?'Pilot':n<240?'Chase':n<288?'Pilot':'Chase';
            const info=w.scene.draw(R,{...w.settings,view},null,null,{b:0,hi:0});
            if(info.gl)throw Error(info.gl);
            const src=document.getElementById('field').toDataURL('image/jpeg',.965);
            return {src,view,time:R.t,gate:R.i,hits:R.hits,kph:R.speed*3.6,points:R.points,ended:R.end,last:R.crossings.at(-1).kind}
        }""",i)
        (out/f'{i:04d}.jpg').write_bytes(base64.b64decode(item.pop('src').split(',')[1]))
        log.append(item)
        if i%24==0 or i==340:
            print(i,round(time.time()-t,1),item,flush=True)
            (out/'lap.json').write_text(json.dumps(log))
    b.close()
    assert log[0]['gate']==25 and log[-1]['hits']==32 and log[-1]['ended']
