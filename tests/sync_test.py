"""
İki bilgisayarlı eşitleme testi (sahte Supabase ile).

Gerçek Supabase'e hiç bağlanmaz: sayfadaki Supabase kütüphanesinin yerine, aynı sözleşmeyi
(shared_app_state tablosu, write_shared_app_state fonksiyonu, revision kontrolü, canlı güncelleme)
taklit eden küçük bir sahte kütüphane yüklenir. İki ayrı tarayıcı oturumu (A ve B) aynı sahte
buluta bağlanır ve şunlar denetlenir:
  1. Uygulama açılıyor, JS hatası yok, ilk kayıt buluta yazılıyor.
  2. Aynı anda farklı alanlara yazılanların ikisi de korunuyor (birleştirme).
  3. Aynı alana aynı anda yazıldığında iki ekran ve bulut aynı sonuçta buluşuyor.
  4. Bundan sonraki düzenlemeler iki yönde de akmaya devam ediyor (hiçbir cihaz kopmuyor).
  5. Uygulama doğru tabloyu, fonksiyonu ve satır kimliğini kullanıyor.

Çalıştırma:  pip install playwright && python -m playwright install chromium
             python tests/sync_test.py
"""
import asyncio, json, os, sys, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(os.environ.get('INDEX_PATH', ROOT / 'index.html')).resolve().as_uri()
ROW_ID, TABLE, RPC = 'cblok-main', 'shared_app_state', 'write_shared_app_state'

MOCK = r"""
window.supabase={createClient(url,key){
 const q=(table)=>({select(){return {eq(col,val){const get=async()=>({data:JSON.parse(await window.__mockGet(table,val)),error:null});return {maybeSingle:get,single:get}}}}});
 return {
  from:q,
  rpc:async(name,args)=>({data:[JSON.parse(await window.__mockWrite(name,JSON.stringify(args)))],error:null}),
  channel(){const ch={on(ev,filter,cb){window.__rtcb=cb;return ch},subscribe(s){setTimeout(()=>s&&s('SUBSCRIBED'),0);return ch}};return ch},
  removeChannel(){}
 }}};"""

store = {'state': None, 'revision': 0, 'updated_by': None}
seen = {'tables': set(), 'rpcs': set(), 'row_ids': set()}
stats = {'ok': 0, 'conflict': 0}
pages, failures, js_errors = [], [], []


def check(cond, msg):
    print(('  OK   ' if cond else '  HATA ') + msg)
    if not cond:
        failures.append(msg)


async def main():
    async with async_playwright() as p:
        exe = os.environ.get('CHROME_PATH')
        browser = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else await p.chromium.launch()

        async def device(name):
            ctx = await browser.new_context(viewport={'width': 1400, 'height': 1000})
            page = await ctx.new_page()
            await page.route('**/supabase*.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MOCK))

            async def get(table, row_id):
                seen['tables'].add(table); seen['row_ids'].add(row_id)
                if store['state'] is None:
                    return 'null'
                return json.dumps({'state': store['state'], 'revision': store['revision'], 'updated_by': store['updated_by']})

            async def write(rpc, raw):
                seen['rpcs'].add(rpc)
                a = json.loads(raw); seen['row_ids'].add(a.get('p_id'))
                if a['p_expected_revision'] == store['revision']:
                    store.update(state=a['p_state'], revision=store['revision'] + 1, updated_by=a['p_updated_by'])
                    stats['ok'] += 1
                    row = {'id': ROW_ID, 'state': store['state'], 'revision': store['revision'], 'updated_by': store['updated_by']}
                    for other in pages:
                        asyncio.ensure_future(other.evaluate("r=>{setTimeout(()=>window.__rtcb&&window.__rtcb({new:r}),30)}", row))
                    return json.dumps({'success': True, 'new_revision': store['revision'], 'current_state': store['state']})
                stats['conflict'] += 1
                return json.dumps({'success': False, 'new_revision': store['revision'], 'current_state': store['state']})

            await page.expose_function('__mockGet', get)
            await page.expose_function('__mockWrite', write)
            page.on('pageerror', lambda e: js_errors.append(f'{name}: {e}'))
            await page.goto(SRC)
            await page.wait_for_timeout(1200)
            pages.append(page)
            return page

        print('1) Açılış')
        A = await device('A'); await asyncio.sleep(1.5)
        B = await device('B'); await asyncio.sleep(2.0)
        check(store['state'] is not None and store['revision'] >= 1, f"İlk kayıt buluta yazıldı (sürüm {store['revision']})")
        status = lambda pg: pg.text_content('#saveStatus')
        check('sürüm' in (await status(A)) and 'sürüm' in (await status(B)), 'İki cihaz da buluta bağlı görünüyor')
        key = (await A.input_value('#planDate')) + '|C Blok'

        print('2) Aynı anda farklı alanlar')
        await A.click('#noteLessons'); await A.keyboard.type('A cihazı ders notu')
        await B.click('[data-clinic-note-input="mrNote"]'); await B.keyboard.type('B cihazı MR notu')
        await asyncio.sleep(0.3)
        await A.click('body', position={'x': 3, 'y': 3}); await B.keyboard.press('Enter')
        await asyncio.sleep(4)
        n = (store['state'].get('dailyNotes') or {}).get(key, {})
        check(n.get('lessons') == 'A cihazı ders notu' and n.get('mrNote') == 'B cihazı MR notu', 'Bulutta iki not birden var')
        check(await B.input_value('#noteLessons') == 'A cihazı ders notu', "B ekranında A'nın ders notu görünüyor")
        check(await A.input_value('[data-clinic-note-input="mrNote"]') == 'B cihazı MR notu', "A ekranında B'nin MR notu görünüyor")

        print('3) Aynı alana aynı anda yazma')
        await A.fill('#noteLessons', 'A ikinci'); await A.dispatch_event('#noteLessons', 'input')
        await B.fill('#noteLessons', 'B ikinci'); await B.dispatch_event('#noteLessons', 'input')
        await asyncio.sleep(4.5)
        cloud = store['state']['dailyNotes'][key].get('lessons')
        a_val, b_val = await A.input_value('#noteLessons'), await B.input_value('#noteLessons')
        check(cloud == a_val == b_val and cloud in ('A ikinci', 'B ikinci'), f'İki ekran ve bulut aynı sonuçta buluştu ({cloud!r})')

        print('4) Sonraki düzenlemeler iki yönde akıyor')
        await A.fill('#noteLessons', 'Son hal A'); await A.dispatch_event('#noteLessons', 'input'); await asyncio.sleep(3)
        await B.fill('[data-clinic-note-input="transferNote"]', 'B nakil'); await B.press('[data-clinic-note-input="transferNote"]', 'Enter'); await asyncio.sleep(3)
        check(await B.input_value('#noteLessons') == 'Son hal A', "A'daki düzenleme B'ye ulaştı")
        check(await A.input_value('[data-clinic-note-input="transferNote"]') == 'B nakil', "B'deki düzenleme A'ya ulaştı")

        print('5) Bulut sözleşmesi')
        check(seen['tables'] == {TABLE}, f'Yalnızca {TABLE} tablosu okundu ({sorted(seen["tables"])})')
        check(seen['rpcs'] == {RPC}, f'Yalnızca {RPC} ile yazıldı ({sorted(seen["rpcs"])})')
        check(seen['row_ids'] == {ROW_ID}, f'Yalnızca {ROW_ID} satırı kullanıldı ({sorted(map(str, seen["row_ids"]))})')
        check(not js_errors, 'JS hatası yok' + ('' if not js_errors else ': ' + '; '.join(js_errors[:3])))
        print(f"   (yazma: başarılı {stats['ok']}, birleştirilen çakışma {stats['conflict']}, son sürüm {store['revision']})")
        await browser.close()

    if failures:
        print(f'\nEŞİTLEME TESTİ BAŞARISIZ ({len(failures)} hata).'); sys.exit(1)
    print('\nEşitleme testi başarılı.')

asyncio.run(main())
