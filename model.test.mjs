import test from 'node:test'
import assert from 'node:assert/strict'
import {product,number,paste,csv,costs,basket} from './public/model.mjs'
import monitors from './public/dns-oled-2026-12-16.json' with {type:'json'}
test('DNS offers have matching product IDs and card prices',()=>{
  const rows=monitors.map(product)
  assert.equal(new Set(rows.map(p=>p.lr)).size,11)
  for(const p of rows){
    assert.equal(p.a,p.b)
    assert.equal(p.lr.split('/')[4],p.lk.split('/')[4])
  }
  const t=basket(rows,5)
  assert.deepEqual([t.n,t.r,t.k],[11,764489,5389690])
})
test('Only digits and decimal comma in pasted prices, numeric values survive round trips',()=>{
  const p=product({a:'OLED',r:'Цена: 65.790,25 ₽!',k:'656 790 ₸',dk:'≈ 1 200,50 ₸'})
  assert.deepEqual([p.r,p.k,p.dk],[65790.25,656790,1200.5])
  assert.deepEqual(product(p),p)
  assert.deepEqual(paste(csv([p])),[p])
  assert.equal(paste('OLED\tот 49 990 ₽\t656 790 ₸')[0].k,656790)
  assert.equal(product({a:'x',r:'12.34'}).r,1234)
  assert.throws(()=>product({a:'x',r:'1,2,3'}))
})
test('Russian and international currency formats',()=>{
  for(const raw of ['1 235,40 ₽','1,235.40','1.235,40 ₸'])assert.equal(number(raw),1235.4)
  assert.throws(()=>number('-5'))
  assert.throws(()=>product({a:'a',k:5,lr:'javascript:alert(1)'}))
})
test('CSV and JSON round trips',()=>{
  const rows=[product({a:'=A;"B"',qr:2,r:5,sr:'A',off:true}),product({b:'Другой',k:0})]
  assert.deepEqual(paste(csv(rows)),rows)
  assert.deepEqual(JSON.parse(JSON.stringify(rows)).map(product),rows)
})
test('Mixed basket, missing prices and exclusion',()=>{
  const rows=paste('Сок 100 550\nХлеб 60 400\nСыр 50')
  const t=basket(rows,6)
  assert.equal(t.n,2)
  assert.equal(t.min,910)
  assert.equal(t.d,10)
  assert.equal(t.ru,1)
  assert.equal(t.kz,1)
  rows[0].off=true
  assert.equal(basket(rows,6).d,40)
})
test('Fee, quantity, delivery, crossover and percent base',()=>{
  const p=product({a:'a',r:40,qr:2,dr:20,k:500})
  assert.equal(costs(p,5).win,'tie')
  assert.equal(costs(p,5,10,'r').k,550)
  assert.equal(costs(p,5,10,'k').r,110)
  assert.equal(costs(p,4).win,'r')
  assert.equal(costs(p,4).pct,20)
  assert.equal(costs(p,6).win,'k')
  assert.equal(costs(p,null).win,undefined)
})
import {readList,checkCount,MAX_BYTES,MAX_ITEMS} from './public/model.mjs'
test('Limits apply before reading files, parsing rows and merging lists',async()=>{
  await assert.rejects(readList({size:MAX_BYTES+1}),/МиБ/)
  await assert.rejects(readList({size:2,name:'a.json',text:async()=>'{}'}),/массив/)
  assert.throws(()=>checkCount(MAX_ITEMS+1),/товаров/)
  assert.throws(()=>paste('a;1;2\n'.repeat(MAX_ITEMS+1)),/товаров/)
  assert.throws(()=>paste('a'.repeat(MAX_BYTES+1)),/МиБ/)
  assert.throws(()=>paste('a;'.repeat(50)),/колонок/)
  assert.throws(()=>product({a:'a'.repeat(2049),r:2}),/поле/)
  assert.throws(()=>product({a:['a'],r:1}),/формат/)
})
test('Only plain HTTP(S) shop URLs and literal spreadsheet text',()=>{
  assert.throws(()=>product({a:'a',r:3,lr:'https://user@example.org'}))
  assert.match(csv([product({a:'=1+1',r:1})]),/"'=1\+1"/)
})
