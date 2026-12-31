import os
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
 for width in [1366,375]:
  p=b.new_page(viewport={'width':width,'height':920});p.set_default_timeout(9000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto('http://127.0.0.1:8777');p.wait_for_timeout(300);p.screenshot(path=f'/tmp/a{width}.png')
  def click(t):p.get_by_role('button',name=t,exact=True).first.click()
  def balance(i): return p.evaluate(f'Number(bal({i}))')
  def fits():assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  def done():click('Confirm demo transaction');click('Close')
  def tx(button,amt,submit):
   click(button)
   if button!='Deposit':p.fill('[name=target]','Example')
   p.fill('[name=value]',amt);click(submit)
  print(width,errors,flush=True);fits()
  tx('Send','0','Review send');assert balance(0)==75000000;p.fill('[name=value]','900000');click('Review send');assert 'Insufficient' in p.inner_text('dialog')
  p.fill('[name=value]','100');p.fill('[name=fee]','2');click('Review send');done();assert balance(0)==74989800
  tx('Deposit','102','Review deposit');done();p.reload();assert balance(0)==75000000
  click('Review swap');done();assert balance(0)==73500000 and balance(1)==151000
  tx('Pay bills','1000','Review bill');done();tx('Airtime','100','Review airtime');done();assert balance(0)==73390300
  click('Activity');fits()
  with p.expect_download() as d:click('Export CSV')
  assert 'Cashback' in d.value.path().read_text()
  click('Insights');fits();p.select_option('#scenario','0');assert '176,500' in p.inner_text('main')
  click('Wallets');fits();click('Settings');p.locator('main').get_by_text('Freeze wallet',exact=True).click();click('Confirm');click('Overview');click('Deposit');assert 'Wallet frozen' in p.inner_text('dialog');click('Close')
  click('Assistant');p.fill('#ask','my balance');click('Ask assistant');assert 'estimated' in p.inner_text('#answer');click('Close')
  click('Settings');click('Reset demo');click('Reset permanently');assert balance(0)==75000000;assert not errors,errors;print('pass')
 b.close()
