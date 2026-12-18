"""Contrôles locaux de la carte. Toutes les requêtes vers Google sont simulées."""
import os
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
class StaticHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass

def check(browser, url):
    errors, posts = [], []
    def intercept(route):
        req = route.request
        if req.url.startswith(url):
            route.continue_()
        elif req.url.startswith('https://script.google.com/') and req.method == 'POST':
            posts.append(req.post_data)
            status = 503 if len(posts) == 1 else 200
            route.fulfill(status=status, body='ok', headers={'Access-Control-Allow-Origin': '*'})
        else:
            route.abort()

    ctx = browser.new_context(viewport={'width':390,'height':844}, locale='fr-FR',
                              reduced_motion='reduce', service_workers='block', is_mobile=True,has_touch=True)
    ctx.route('**/*', intercept)
    p = ctx.new_page()
    p.set_default_timeout(6000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(url)
    loc = p.locator
    click = lambda sel: loc(sel).first.click()
    count = p.evaluate('ccAll.length')
    assert count > 0
    click('#ccWelcomeConfirm')
    expect(loc('#ccWelcomeDialog')).not_to_be_visible()
    for w,h in [(320,568),(390,844),(768,1024),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(150)
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth && innerWidth <= '+str(w+1)), w
        assert p.evaluate("getComputedStyle(products).display") == ('grid' if w>=760 else 'flex')
        assert p.evaluate("""() => {
            const rect = s => document.querySelector(s).getBoundingClientRect();
            const logo = rect('.brand-logo'), input = rect('.search'), feedback = rect('#ccFbBtn');
            return logo.right <= feedback.left && (input.top >= logo.bottom || (input.left >= logo.right && input.right <= feedback.left));
        }"""), w
    p.set_viewport_size({'width':390,'height':844})
    click('#ccFbBtn')
    msg = loc('#ccFeedback textarea')
    msg.fill('Test local de la carte')
    click('.cc-fb-form button[type=submit]')
    expect(loc('.cc-fb-status')).to_have_class('cc-fb-status is-bad')
    assert len(posts)==1 and 'message=Test+local' in posts[0] and 'type=R%C3%A9clamation' in posts[0]
    assert p.evaluate("localStorage.getItem('ccFb.draft.v1')")
    expect(loc('.cc-fb-thanks')).not_to_be_visible()
    click('.cc-fb-form button[type=submit]')
    expect(loc('.cc-fb-thanks')).to_be_visible()
    assert len(posts)==2 and p.evaluate("localStorage.getItem('ccFb.draft.v1')")==None
    click('.cc-fb-done')
    print('OK — affichage, accueil et confirmation réelle exigée')
    loc('#search').fill('latte')
    expect(loc('#listTitle')).to_contain_text('Résultats')
    click('#chips [data-cat=matin]')
    expect(loc('#search')).to_have_value('')
    expect(loc('#listTitle')).to_have_text('Petit-déjeuner')
    assert loc('#products .product').count()==p.evaluate("items.filter(x=>x.cat==='matin').length")
    click('#homeBtn')
    p.wait_for_timeout(500)
    loc('#search').fill('cappuccino')
    loc('#search').press('Enter')
    click('#products [data-id="162"]')
    expect(loc('#mobileDetail .pricepill')).to_contain_text('3,80')
    click('#mobileDetail .cc-size:nth-child(2)')
    expect(loc('#mobileDetail .pricepill')).to_contain_text('4,40')
    click('#mobileDetail [data-fav]')
    click('#mobileDetail [data-back]')
    click('#ccNavFav')
    expect(loc('#ccFavoritePanel .product h3')).to_contain_text('Cappuccino')
    click('#homeBtn')
    p.wait_for_timeout(500)
    click('#menuBtn')
    click('[data-category="offres"]')
    expect(loc('#products .offer-card')).to_have_count(2)
    click('#homeBtn')
    p.wait_for_timeout(500)
    click('#aboutBtn')
    expect(loc('.club-info')).to_be_visible()
    click('#homeBtn')
    p.wait_for_timeout(500)
    click('.cc-shop-card')
    expect(loc('dialog.cc-shop-dialog')).to_be_visible()
    click('dialog.cc-shop-dialog button')
    print('OK — recherche, catégories, tailles, favoris, boutique et navigation')
    p.evaluate("""()=>{const d=JSON.parse(JSON.stringify(CC_SNAPSHOT));d.time=Date.now()-365*864e5;
        d.menuItems[0].price='OLD_PRICE';localStorage.setItem('ccSheetCache.v4',JSON.stringify(d));}""")
    p.reload()
    expect(loc('#ccSourceNotice')).to_be_visible()
    assert p.evaluate('ccSheetStatus.source')=='snapshot'
    assert loc('#products .price').first.text_content()!='OLD_PRICE'
    def sheets(route):
        if 'TfNz9' in route.request.url:
            data='id,cat,name,price,desc,img\n1,menus,Menu Test,"9,50€",Exemple,images/Menu-club.webp\n'
        else:
            data='id,name\nmenus,Les menus\n'
        route.fulfill(status=200,content_type='text/csv; charset=utf-8',body=data,headers={'Access-Control-Allow-Origin':'*'})
    p.route('https://docs.google.com/**',sheets)
    p.evaluate("window.dispatchEvent(new Event('online'))")
    expect(loc('#products .price').first).to_have_text('9,50€')
    expect(loc('#ccSourceNotice')).not_to_be_visible()
    p.unroute('https://docs.google.com/**')
    p.reload()
    expect(loc('#products .price').first).to_have_text('9,50€')
    assert p.evaluate('ccSheetStatus.source')=='cache'
    print('OK — cache expiré, synchronisation simulée et restauration du cache récent')
    ctx.close()
    ctx = browser.new_context(viewport={'width':390,'height':844},locale='fr-FR',reduced_motion='reduce',service_workers='allow')
    ctx.route('**/*',intercept)
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(url)
    p.locator('#ccWelcomeConfirm').click()
    p.wait_for_function("navigator.serviceWorker.controller?.state === 'activated' && !history.state?.cc")
    p.wait_for_function("() => performance.getEntriesByType('navigation')[0].loadEventEnd > 0")
    assert p.evaluate("""async () => {
        const pics=[...document.images].filter(i=>i.src.includes('/thumbs/'));
        return pics.length>0 && (await Promise.all(pics.map(i=>caches.match(i.src)))).every(Boolean);
    }""")
    ctx.set_offline(True)
    p.wait_for_function('!navigator.onLine')
    p.reload(wait_until='domcontentloaded')
    p.wait_for_function('window.ccReady && !!navigator.serviceWorker.controller')
    assert p.evaluate('ccAll.length')==count
    p.evaluate("document.querySelectorAll('img[src]').forEach(i=>i.loading='eager')")
    p.wait_for_function("[...document.images].filter(i=>i.src.includes('/thumbs/')).every(i=>i.naturalWidth>0)")
    incomplete = p.evaluate("[...document.images].filter(i=>i.dataset.ccFailed).map(i=>i.outerHTML)")
    assert not incomplete, incomplete
    ctx.close()
    assert not errors, errors
    print('OK — rechargement hors connexion, sans erreur JavaScript')

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(StaticHandler,directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                      args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
            try:
                check(b,'http://127.0.0.1:'+str(server.server_port)+'/')
            finally:
                b.close()
                server.shutdown()
