from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);p=b.new_page()
 p.on("requestfailed", lambda r: print(r.failure))
 p.goto('http://127.0.0.1:8788');p.locator('button',has_text='Rates').first.click();p.click('#refresh');p.wait_for_selector('text=Quotes refreshed',timeout=15000);print(p.inner_text('dialog')[-150:]);b.close()
