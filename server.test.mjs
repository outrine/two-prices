import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {server} from './server.mjs'

test('Local HTTP contract and cached quotes without external requests',async t=>{
  const request=globalThis.fetch
  const provider=t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(opts.redirect,'error')
    if(url.includes('cbr.ru'))return new Response('<ValCurs Date="01.01.2026"><Valute><CharCode>KZT</CharCode><Nominal>100</Nominal><Value>20,00</Value></Valute>')
    if(url.includes('nationalbank.kz'))return new Response('<item><title>RUB</title><description>52</description><quant>10</quant><pubDate>01.01.2026</pubDate></item>')
    if(url.includes('mig.kz'))return new Response('1 января 2026 10:10<tr><td class="buy">5</td><td>RUB</td><td class="sell">5.4</td></tr>')
    const currency=url.includes('RUB=X')?'RUB':'KZT'
    return Response.json({chart:{result:[{meta:{currency,regularMarketPrice:currency==='RUB'?80:440,regularMarketTime:1700000000}}]}})
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const get=(path,opts)=>request('http://127.0.0.1:'+server.address().port+path,opts)
  const page=await get('/')
  assert.match(await page.text(),/Две цены/)
  assert.equal(page.headers.get('x-content-type-options'),'nosniff')
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.equal((await get('/server.mjs')).status,404)
  assert.equal((await get('/rates',{method:'POST'})).status,405)
  const quotes=await (await get('/rates')).json()
  assert.deepEqual(['market','cb','nb','buy','sell'].map(k=>quotes[k].v),[5.5,5,5.2,5,5.4])
  assert.equal(provider.mock.callCount(),5)
  assert.deepEqual(await (await get('/rates')).json(),quotes)
  provider.mock.mockImplementation(async()=>{throw Error('offline')})
  t.mock.method(Date,'now',()=>quotes.market.checked+61000)
  const cached=await (await get('/rates')).json()
  assert.equal(cached.market.v,5.5)
  assert.equal(cached.market.failed,true)
})
