"""Optional local browser acceptance test. All API requests intercepted; no real data or credits."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import threading, os, json
os.chdir(Path(__file__).resolve().parents[1])
srv=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    t=b.new_page(viewport={'width':768,'height':1024},service_workers='block')
    t.set_default_timeout(5000)
    errors=[]; requests=[]; photo_requests=[]; enabled=False
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('dialog',lambda d:d.accept())
    def respond(route):
        global enabled
        if route.request.method=='OPTIONS':
            return route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'})
        action=route.request.url.split('/')[-1]
        if action.startswith('photos?') or action.startswith('photo?'):
            photo_requests.append((action,route.request.post_data))
            data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
            return route.fulfill(json={'photos':[{'kind':'reference','data':data,'credit':'Example artist · Flickr via Openverse','license':'CC BY 2.0','link':'https://openverse.org/image/12345678-1234-1234-1234-000000000007','licenseLink':'https://creativecommons.org/licenses/by/2.0/'}]},headers={'Access-Control-Allow-Origin':'*'})
        if action in ['enable','disable']: enabled=action=='enable'
        answer='Sample reply'
        if action=='ask':
            payload=json.loads(route.request.post_data);requests.append(payload)
            if payload.get('discover'):
                drink=payload['discover']=='cocktail'
                answer=json.dumps({'name':'Example cooler' if drink else 'Example skillet','why':'Uses stock','minutes':8,'servings':1,'tags':[],'equipment':[],'ingredients':[{'name':'Example juice' if drink else 'Eggs','qty':2,'unit':'fl oz' if drink else 'each'}],'steps':['Mix.'] if drink else ['Cook until set.'],'garnish':''})
        route.fulfill(json={'state':{'on':enabled,'limit':4000000000,'count':len(requests),'spent':0,'held':0},'answer':answer},headers={'Access-Control-Allow-Origin':'*'})
    t.route('https://demo.example.workers.dev/**',respond)
    t.goto('http://127.0.0.1:'+str(srv.server_port))
    t.evaluate("localStorage.setItem('mk-key','x'.repeat(32));localStorage.setItem('mk-host','https://demo.example.workers.dev')")
    def tap(label): t.get_by_role('button',name=label,exact=True).first.click()
    tap('Settings');tap('Load sample data (replace all)')
    tap('Enable AI');t.wait_for_function("localStorage.getItem('mk-ai')==='on'")
    t.get_by_text('Taste preferences · Optional',exact=True).click()
    t.locator('[name=cuisines]').fill('Example cuisine')
    t.locator('[name=quick]').check()
    tap('Save preferences')
    t.get_by_text('Profile saved on this device.').wait_for()
    tap('Ask Morgan');t.locator('#aiTaste').check()
    tap('New meal');t.locator('#recipeSourceMode').select_option('AI-generated only');t.locator('#onlyHave').check();tap('Suggest a new meal')
    t.get_by_role('heading',name='Example skillet').wait_for()
    assert requests[-1]['preferences']['cuisines']==['Example cuisine']
    assert requests[-1]['onHandOnly']
    before=t.evaluate('JSON.stringify(state.inventory)')
    count_before=len(requests)
    tap('Not my taste')
    t.get_by_text('Feedback saved. Morgan will treat this as a mild negative signal.').wait_for()
    assert len(requests)==count_before
    tap('Undo feedback')
    t.locator('#ideaPhotoEditor .photoSource').select_option('openverse')
    tap('Find reference photos')
    t.get_by_role('button',name='Use photo 1 by Example artist · Flickr via Openverse').wait_for()
    assert photo_requests==[('photos?choices=4&source=openverse','Example skillet')]
    for width in [390,768,1024]:
        t.set_viewport_size({'width':width,'height':1024})
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    t.get_by_role('button',name='Use photo 1 by Example artist · Flickr via Openverse').click()
    assert t.evaluate("discovered.draft.photo.credit.includes('Flickr')")
    tap('Save to My Recipes')
    t.get_by_role('button',name='✓ Saved').wait_for()
    assert t.evaluate('JSON.stringify(state.inventory)')==before
    tap('New cocktail');tap('Suggest a new cocktail')
    t.get_by_role('heading',name='Example cooler').wait_for()
    tap('Save to My Bar')
    assert requests[-1].get('learnedPreferences') is not None
    assert t.evaluate('JSON.stringify(state.inventory)')==before
    t.locator('#aiTaste').uncheck()
    tap('Chat');t.fill('#aiText','What is a quick dinner?');tap('Send to Morgan')
    t.get_by_text('Sample reply').wait_for()
    assert requests[-1]['preferences'] is None
    assert 'learnedPreferences' not in requests[-1]
    tap('Settings')
    t.get_by_text('Learned preferences · On',exact=True).click()
    assert t.get_by_text('2 saved suggestions · 0 explicit dislikes recorded').is_visible()
    t.locator('select').filter(has=t.locator('option',has_text='Dark')).select_option('Dark')
    tap('Ask Morgan')
    for width in [390,768,1024]:
        t.set_viewport_size({'width':width,'height':1024})
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert t.locator('#aiText').is_visible()
    tap('My Recipes')
    card=t.locator('.book').filter(has_text='Example skillet')
    assert card.locator('.recipeTitle').is_visible()
    assert card.locator('figcaption,.recipeSource,[data-action^=editR],[data-action^=delR]').count()==0
    card.locator('.recipeTitle').click()
    assert t.get_by_role('heading',name='Example skillet').is_visible()
    assert t.locator('.cookingOverview figcaption').is_visible()
    assert t.get_by_role('button',name='Edit',exact=True).is_visible()
    assert t.get_by_role('button',name='Remove',exact=True).is_visible()
    t.get_by_role('button',name='5 of 5 stars').click()
    t.get_by_text('Rating saved',exact=True).wait_for()
    assert t.evaluate('JSON.stringify(state.inventory)')==before
    tap('Back to recipes')
    tap('Settings');tap('Disable AI');t.wait_for_function("!localStorage.getItem('mk-ai')")
    tap('Ask Morgan');assert t.locator('#aiText').count()==0
    assert not errors,errors
    print('Browser simulation passed')
    b.close()
srv.shutdown()
