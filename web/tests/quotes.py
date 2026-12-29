import os
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
 p=b.new_page();p.set_default_timeout(5000)
 p.goto('http://127.0.0.1:8777');p.locator('#content .row').first.click()
 with p.expect_download() as d:p.click('#dl')
 assert 'DEMO ONLY' in d.value.path().read_text()
 p.select_option('[name=cat]','2');p.click('dialog .solid');p.reload();assert 'Shopping' in p.inner_text('main')
 def refresh():
  p.locator('button',has_text='Rates').first.click();p.click('#refresh')
 p.route('https://**/*',lambda r:r.abort());refresh();p.wait_for_selector('text=Refresh unavailable',timeout=2500);p.click('[aria-label=Close]');p.unroute('https://**/*')
 def fake(r):
  rates={'base_code':'USD','rates':dict(GBP=.8,EUR=.9,NGN=1400)} if 'open.er' in r.request.url else {x:{'ngn':1400} for x in ['bitcoin','ethereum','tether']}
  r.fulfill(json=rates,headers={'Access-Control-Allow-Origin':'*'})
 p.route('https://**/*',fake);before=p.evaluate('state.balances');refresh();p.wait_for_selector('text=Quotes refreshed');assert p.evaluate('state.balances')==before;assert p.evaluate('state.rates[1]')=='1400000000';print('receipt, category, offline failure and mock refresh pass')
 p.click("[aria-label=Close]");p.unroute("https://**/*")
 def malformed(r):
  if "open.er" in r.request.url:
   r.fulfill(json={"base_code":"USD","rates":{"NGN":"1400","GBP":1,"EUR":1}},headers={"Access-Control-Allow-Origin":"*"})
  else: fake(r)
 p.route("https://**/*",malformed)
 before=p.evaluate("[state.balances,state.rates,state.stamp]")
 refresh();p.wait_for_selector("text=Refresh unavailable")
 assert p.evaluate("[state.balances,state.rates,state.stamp]")==before
 p.click("[aria-label=Close]");p.unroute("https://**/*")
 calls=[]
 def limited(r):
  calls.append(1);r.fulfill(status=429,headers={"Access-Control-Allow-Origin":"*","Access-Control-Expose-Headers":"Retry-After","Retry-After":"999999999"})
 p.route("https://**/*",limited);refresh();p.wait_for_selector("text=Refresh unavailable")
 import re
 def remaining(page, reason):
  message=page.inner_text("#rateInfo")
  assert reason in message, message
  return int(re.search(r"Try again in (\d+) seconds", message).group(1))
 assert 86390 <= remaining(p,"Rate limit reached") <= 86400
 count=len(calls);p.click("#refresh");assert 86390 <= remaining(p,"Rate limit reached") <= 86400;assert len(calls)==count
 p.close()
 # A local proxy can report temporary unavailability with a Retry-After.
 p=b.new_page();p.set_default_timeout(5000);p.goto('http://127.0.0.1:8777')
 proxy_calls=[]
 def limited_proxy(r):
  proxy_calls.append(1)
  r.fulfill(status=503,headers={"Access-Control-Allow-Origin":"*","Access-Control-Expose-Headers":"Retry-After","Retry-After":"120"})
 p.route("https://**/*",limited_proxy)
 refresh();p.wait_for_selector("text=Refresh unavailable")
 assert 110 <= remaining(p,"Quote service temporarily unavailable") <= 120
 count=len(proxy_calls)
 p.click("#refresh");p.wait_for_selector("text=Quote service temporarily unavailable");assert len(proxy_calls)==count
 b.close()
