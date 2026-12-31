"""Run directly with Playwright Chromium. Exercise the local lounge without a server."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

INDEX = Path(__file__).resolve().parents[2] / 'ui/lounge/index.html'

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('POKERBOTS_CHROMIUM'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 740, 'height': 700}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(INDEX.as_uri())
    page.evaluate("""() => {
      const players = [1,2].map(id=>({id,name:'Seat '+id,chips:100,spent:5,cards:[]}))
      render({players,local:true,viewer:null,active:1,pot:10,hand:1,dealer:1,
              seconds:30,board:[],legal:{},token:'0',speech:'',reduced:true})
    }""")
    page.wait_for_function("document.body.classList.contains('painted')",timeout=60000)
    assert page.evaluate('!!room')
    page.evaluate("""() => {
      window.resets=0
      const canvas=document.querySelector('canvas')
      window.seat=document.querySelector('.tag')
      new MutationObserver(rows=>window.resets+=rows.length)
        .observe(canvas,{attributes:true,attributeFilter:['width','height']})
      window.initialHeight=document.querySelector('main').offsetHeight
      for(let i=0;i<100;i++){
        const viewer=i%2?1:null
        const players=state.players.map(p=>({...p,cards:p.id===viewer?[['A','♠'],['K','♠']]:[]}))
        render({...state,players,token:String(i+1),viewer})
        room.resize()
      }
    }""")
    page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
    assert page.evaluate("""!window.resets && window.seat===document.querySelector('.tag')
      && document.querySelector('main').offsetHeight===window.initialHeight
      && getComputedStyle(document.querySelector('#view')).visibility==='visible'""")
    for width in [390, 880, 420, 740]:
        page.set_viewport_size({'width':width,'height':700})
        page.wait_for_function("""() => {
          const c=document.querySelector('canvas')
          return c.clientWidth===innerWidth-2 && c.width>0 &&
            Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.025
        }""")
    assert page.evaluate("0<window.resets && window.resets<=8")
    assert not errors,errors
    browser.close()
    print('PASS 100 state updates without a buffer reset, 4 responsive resizes')
