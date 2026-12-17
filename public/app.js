import {number,priceText,product,costs,basket,csv,paste,readList,checkCount,checkText} from './model.mjs'
import monitors from './dns-oled-2026-12-16.json' with {type:'json'}
const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 logo:'M3 8h17l-5-5M21 16H4l5 5',list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
 down:'m6 9 6 6 6-6',moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 settings:'M10 2h4l1 3 2 1 3-.4 2 3-2 2.5v2l2 2.4-2 3-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5-2-3 2-2.4v-2L2 8.6l2-3L7 6l2-1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 refresh:'M20 4v6h-6M4 20v-6h6M4 9a8.5 8.5 0 0 1 16 1M20 15a8.5 8.5 0 0 1-16-1',
 paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4',plus:'M12 4v16M4 12h16',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 dots:'M5 12h.2M12 12h.2M19 12h.2',chart:'M4 20V10m8 10V4m8 16v-7',
 edit:'m4 16 13-13 4 4-13 13-5 1ZM14 6l4 4',close:'M6 6l12 12M6 18 18 6',
 trend:'M2 18l7-7 4 4L22 5m-7 0h7v7',bank:'M2 9l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
 cart:'M3 9h18l-3 11H6L3 9Zm4 0 3-6m7 6-3-6m-4 10v3m4-3v3',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
 link:'M9 15l6-6m-5-1 4-4a4.2 4.2 0 0 1 6 6l-4 4m-2 2-4 4a4.2 4.2 0 0 1-6-6l4-4'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='dots'?3.5:1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const flag=c=>c==='r'?'<span class="flag ru"></span>':'<span class="flag kz"><svg viewBox="0 0 32 21"><path stroke="gold" stroke-width="2" stroke-dasharray="2 1" d="M3 1V20"/><circle cx="17" cy="9" r="4" fill="gold"/><path fill="gold" d="M8 11Q17 18 26 11L17 18Z"/></svg></span>'
let timer
function notify(s){
  $('toast').textContent=s
  $('toast').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,3700)
}
const db='two-prices-1'
let stored
try{stored=JSON.parse(localStorage.getItem(db))}catch{notify('Хранилище недоступно. Сохраните список через экспорт.')}
const state=stored||{lists:[{name:'Мой список',items:[]}],index:0,rate:'market',quotes:{},unit:'r',from:'r',fee:0}
if(!state.dnsOled20261216){
  state.index=state.lists.push({name:'DNS OLED · 16.12.2026',items:monitors.map(product)})-1
  state.dnsOled20261216=true
}
const list=()=>state.lists[state.index]
const items=()=>list().items
function save(){
  try{localStorage.setItem(db,JSON.stringify(state))}catch{notify('Не удалось сохранить данные. Экспортируйте список.')}
}
const names={market:'Рыночный',nb:'НБ Казахстана',cb:'ЦБ России',manual:'Свой курс',buy:'МиГ покупает ₽',sell:'МиГ продаёт ₽'}
const sources={market:['Yahoo Finance · USD','https://finance.yahoo.com/quote/KZT=X/'],nb:['НБК','https://nationalbank.kz/rss/rates_all.xml'],cb:['ЦБ РФ','https://www.cbr.ru/scripts/XML_daily.asp'],buy:['МиГ','https://mig.kz/'],sell:['МиГ','https://mig.kz/']}
const q=state.quotes
const fmt=(n,d=2)=>n==null?'—':n.toLocaleString('ru-RU',{maximumFractionDigits:d,useGrouping:'always'})
const rub=n=>n==null?'—':fmt(n)+' ₽'
const ten=n=>n==null?'—':fmt(n)+' ₸'
const pair=(r,k)=>state.unit==='r'?[rub(r),ten(k)]:[ten(k),rub(r)]
const value=()=>q[state.rate]?.v
const quote=n=>n?'1 ₽ = '+n.toFixed(4).replace('.',',')+' ₸':'Нет данных'
const date=t=>new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const cash=k=>['buy','sell'].includes(k)
let loading=false
function rates(){
  const checked=Math.max(...Object.values(q).map(o=>o.checked||0),0)
  $('stamp').textContent=loading?'Обновление…':checked?'Обновлено '+date(checked):'Нет связи'
  $('refresh').disabled=loading
  $('cash').value=cash(state.rate)?state.rate:''
  $('cash').options[0].disabled=cash(state.rate)
  for(const k of ['buy','sell'])$('cash').querySelector('[value='+k+']').textContent=names[k]+' · '+quote(q[k]?.v)
    const bad=[]
  for(const k of ['buy','sell']){
    const o=q[k]
    const option=$('cash').querySelector('[value='+k+']')
    option.disabled=!o
    if(o&&(o.failed||Date.now()-o.time>86400000))option.textContent+=' ⚠ сохранённый'
  }
  $('rates').innerHTML=Object.keys(names).filter(k=>!cash(k)||state.rate===k).map(k=>{
    const o=q[k],manual=k==='manual',time=o?.date|| (o?.time?date(o.time):'')
    const old=o?.date?o.date!==new Date().toLocaleDateString('ru-RU'):Date.now()-o?.time>86400000
    if(!manual&&(!loading||o)&&(o?.failed||!o||old))bad.push(names[k]+(o?' (сохранённый курс)':' (недоступен)'))
    const sub=manual?(time?'Задан '+time:'Указать вручную'):`<a href="${sources[k][1]}" target="_blank" rel="noopener">${sources[k][0]}</a> ${time}`
    return `<article class="${state.rate===k?'active':''}"><button data-rate="${k}" aria-pressed="${state.rate===k}">${icon(manual?'edit':k==='market'?'trend':'bank')}${names[k]}<b></b><strong>${manual&&!o?'Задать курс':!o&&loading?'Загрузка…':quote(o?.v)}</strong></button><small>${sub}</small>${manual&&o?'<button class="icon pen" title="Изменить курс" id="pen">'+icon('edit')+'</button>':''}</article>`
  }).join('')
  $('warning').textContent=[bad.length?'⚠ '+bad.join(', '):'',state.fee?'Комиссия '+fmt(state.fee)+'%, оплата в '+(state.from==='r'?'₽':'₸'):''].filter(Boolean).join(' · ')
  if($('pen'))$('pen').onclick=manualRate
}
async function refresh(force=false){
  loading=true
  rates()
  let data={}
  try{data=await (await fetch('/rates'+(force?'?refresh':''))).json()}catch{}
  for(const k of Object.keys(sources)){
    if(data[k]?.v && (!q[k] || data[k].checked>=q[k].checked))q[k]=data[k]
    else if(q[k])q[k].failed=true
  }
  if(!q[state.rate]&&q.market)state.rate='market'
  loading=false
  render()
}
$('refresh').onclick=()=>refresh(true)
function choose(k){
  if(!q[k])return notify('Курс пока недоступен')
  state.rate=k
  render()
}
$('rates').onclick=e=>{
  const k=e.target.closest('[data-rate]')?.dataset.rate
  if(k==='manual'&&(!q.manual||state.rate===k))manualRate()
  else if(k)choose(k)
}
$('cash').onchange=e=>{choose(e.target.value);rates()}
$('theme').onclick=()=>{state.dark=!state.dark;render()}
$('rub').onclick=()=>{state.unit='r';render()}
$('kzt').onclick=()=>{state.unit='k';render()}

const field=(name,title,val='',placeholder='',attributes='')=>`<label>${title}<input name="${name}" value="${esc(val)}" placeholder="${placeholder}" ${attributes}></label>`
const decimal='inputmode="decimal"'
const moneyText=n=>String(n??'').replace('.',',')
document.addEventListener('input',({target})=>{
  if(!target.matches('input[data-money]'))return
  const start=priceText(target.value.slice(0,target.selectionStart)).length
  const cleaned=priceText(target.value)
  if(target.value!==cleaned){
    target.value=cleaned
    target.setSelectionRange(start,start)
  }
})
function fields(p={},open=false){
  return ['r','k'].map(c=>{
    const ru=c==='r',key=ru?'a':'b'
    return `<div class="country"><h3>${flag(c)}${ru?'Россия':'Казахстан'}<small>${ru?'RUB':'KZT'}</small></h3>
    <div class="inputs">${field(key,'Название товара',p[key],'Например, молоко')}
    ${field(c,'Цена, '+(ru?'₽':'₸'),moneyText(p[c]),'0,00',decimal+' data-money')}
    ${field('q'+c,'Кол-во',p['q'+c]??1,'',decimal)}</div>
    <div class="extra" ${open?'':'hidden'}>
    ${field('s'+c,'Магазин',p['s'+c])}
    ${field('l'+c,'Ссылка',p['l'+c],'https://')}
    ${field('d'+c,'Доставка, '+(ru?'₽':'₸'),moneyText(p['d'+c]),0,decimal+' data-money')}</div></div>`
  }).join('')+`<div class="extra category" ${open?'':'hidden'}>${field('cat','Категория',p.cat,'Без категории','list="categories"')}</div>`
}
const entry=$('entry')
$('pair').innerHTML=fields()
let linked=true
entry.elements.a.oninput=e=>{if(linked)entry.elements.b.value=e.target.value}
entry.elements.b.oninput=e=>linked=!e.target.value
$('more').onclick=()=>{
  entry.querySelectorAll('.extra').forEach(el=>el.hidden=!el.hidden)
  $('more').classList.toggle('expanded')
}
const read=form=>Object.fromEntries(new FormData(form))
let filter='',category='',sort='',editing=null
function reset(){
  filter=category=sort=$('search').value=''
  editing=null
}
function add(rows){
  if(!rows.length)throw Error('Нет товаров')
  checkCount(items().length+rows.length)
  items().push(...rows)
  reset()
  notify('Добавлено в список · '+rows.length)
  render()
}
entry.onsubmit=e=>{
  e.preventDefault()
  try{add([product(read(entry))]);entry.reset();linked=true;entry.elements.a.focus()}catch(err){notify(err.message)}
}
const dialog=document.querySelector('dialog')
const modal=$('modal')
function show(title,html,action,ok='Сохранить'){
  modal.innerHTML=`<div class="flex"><h2>${title}</h2><div class="grow"></div><button type="button" class="icon" title="Закрыть" id="cancel">${icon('close')}</button></div>${html}<output></output>${action?'<button class="primary">'+ok+'</button>':''}`
  $('cancel').onclick=()=>dialog.close()
  modal.onsubmit=e=>{
    e.preventDefault()
    try{action?.(read(modal));dialog.close();render()}catch(err){modal.querySelector('output').textContent=err.message}
  }
  dialog.showModal()
  modal.querySelector('input,textarea')?.focus()
}
const select=(key,title,options,val)=>`<label>${title}<select name="${key}">${Object.entries(options).map(([k,v])=>`<option value="${esc(k)}" ${k===val?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`
function manualRate(){
  show('Свой курс',field('rate','Сколько тенге за 1 ₽',q.manual?.v,'0,0000',decimal),data=>{
    const v=number(data.rate)
    if(!v||v<0.0001)throw Error('Введите курс от 0,0001')
    q.manual={v,time:Date.now()}
    state.rate='manual'
  })
}
$('settings').onclick=()=>show('Настройки расчёта',
  select('from','Валюта оплаты',{r:'Рубли',k:'Тенге'},state.from)+field('fee','Комиссия за обмен, %',state.fee,'',decimal)+
  '<small>Комиссия прибавляется к сумме в другой валюте вместе с доставкой. Доставка задаётся на всю позицию. Процент экономии считается от большей суммы.</small>',d=>{
    const fee=number(d.fee)??0
    if(fee>100)throw Error('Комиссия до 100%')
    Object.assign(state,{fee,from:d.from})
  })
$('lists').onclick=()=>{
  show('Списки покупок',state.lists.map((l,i)=>`<button type="button" data-list="${i}" class="${state.index===i?'selected':''}">${esc(l.name)} · ${l.items.length}</button>`).join('')+
    field('name','Новый список','','Название'),d=>{
      if(!d.name.trim())throw Error('Введите название')
      state.index=state.lists.push({name:d.name.trim(),items:[]})-1
      reset()
    },'Создать список')
  modal.querySelectorAll('[data-list]').forEach(el=>el.onclick=()=>{
    state.index=+el.dataset.list;reset();dialog.close();render()
  })
}
function bulk(s=''){
  show('Вставить списком','<small>Каждая строка содержит название, цену в России и цену в Казахстане. Разделяйте столбцы табуляцией или точкой с запятой. Для целых цен без пробелов подойдёт и пробел.</small><textarea rows="7" name="text" placeholder="Молоко;100;550&#10;Хлеб;60;400">'+esc(s)+'</textarea>',d=>add(paste(d.text)),'Добавить в список')
}
$('bulk').onclick=()=>bulk()
entry.onpaste=e=>{
  const s=e.clipboardData.getData('text')
  try{checkText(s)}catch(err){e.preventDefault();notify(err.message);return}
  if(e.target.hasAttribute('data-money')&&!/[\t\n]/.test(s.trimEnd()))return
  if(/[\t\n;]/.test(s.trimEnd())){e.preventDefault();bulk(s)}
}
$('files').onclick=()=>{
  show('Данные списка','<button type="button" id="csv">Скачать CSV</button><button type="button" id="json">Скачать JSON</button><label>Добавить из CSV или JSON<input type="file" accept=".csv,.json" id="file"></label><button type="button" class="loss" id="clear">Очистить список</button>')
  for(const type of ['csv','json'])$(type).onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([type==='csv'?'\uFEFF'+csv(items()):JSON.stringify(items(),null,2)]))
    a.download=list().name+'.'+type
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
  $('file').onchange=async e=>{
    try{
      const f=e.target.files[0]
      if(!f)return
      const target=list()
      const rows=await readList(f)
      if(!dialog.open||target!==list()||!e.target.isConnected)return
      add(rows)
      dialog.close()
    }catch(err){modal.querySelector('output').textContent=err.message}
  }
  $('clear').onclick=()=>show('Очистить список?',`Будут удалены все товары из списка «${esc(list().name)}».`,()=>{list().items=[];reset()},'Удалить все товары')
}
const cats=()=>[...new Set(items().map(p=>p.cat).filter(Boolean))]
$('filters').onclick=()=>show('Фильтры и сортировка',select('filter','Выгода',{'':'Все товары',r:'Выгоднее в России',k:'Выгоднее в Казахстане',missing:'Нет второй цены'},filter)+
  select('category','Категория',Object.fromEntries(['',...cats()].map(c=>[c,c||'Все категории'])),category)+
  select('sort','Сортировка',{'':'По добавлению',name:'По названию',r:'По цене в России ↑',k:'По цене в Казахстане ↑',d:'По экономии ↓',pct:'По проценту экономии ↓'},sort),
  d=>{filter=d.filter;category=d.category;sort=d.sort;editing=null},'Применить')
$('search').oninput=()=>{editing=null;table()}

const calc=(p,k=state.rate)=>costs(p,q[k]?.v,state.fee,state.from)
const total=k=>basket(items(),q[k]?.v,state.fee,state.from)
const where=t=>({r:'Россия',k:'Казахстан',tie:'Поровну'})[t.win]||'—'
const saving=(t,v)=>t.win?pair(t.d/v,t.d):['—','—']
const stack=(a,b)=>`<strong>${a}</strong><small>${b}</small>`
const action=(k,title)=>`<button type="button" class="icon" data-action="${k}" title="${title}">${icon(k)}</button>`
function price(p,t,c){
  const ru=c==='r',link=p['l'+c]
  const shop=esc(p['s'+c])
  const sub=link?`<a href="${esc(link)}" target="_blank" rel="noopener">${shop||'Ссылка'} ${icon('link')}</a>`:shop
  const cls=!t.win||t.win==='tie'?'':c===t.win?'win':'loss'
  return `<td class="${cls}">${stack(ru?rub(t.r):ten(t.k),ru?ten(t.x):rub(t.y))}<small>${p['q'+c]!==1?'× '+fmt(p['q'+c])+' ':''}${sub}</small></td>`
}
function row({p,t,i}){
  if(i===editing)return `<tr><td colspan="8"><form id="edit"><div class="editgrid">${fields(p,true)}</div><div class="flex"><button class="primary">Сохранить</button><button type="button" data-action="cancel">Отмена</button></div></form></td></tr>`
  const other=['market','nb','cb','manual',...(cash(state.rate)?[state.rate]:[])].filter(k=>q[k]).map(k=>[k,calc(p,k)])
  const wins=new Set(other.map(([,o])=>o.win))
  const details=other.map(([k,o])=>names[k]+' · '+where(o)+' '+saving(o,q[k].v)[0]).join('\n')
  const extra=k=>{
    const o=calc(p,k)
    return stack(saving(o,q[k]?.v)[0],where(o))
  }
  return `<tr data-i="${i}" class="${p.off?'off':''}">
    <td><input type="checkbox" title="Включить в корзину" ${p.off?'':'checked'}></td>
    <td class="title">${stack(esc(p.a||p.b),[p.a&&p.b!==p.a?p.b:'',p.cat].filter(Boolean).map(esc).join(' · '))}
    ${wins.has('r')&&wins.has('k')?'<small class="alert">⚠ Зависит от курса</small>':''}</td>
    ${price(p,t,'r')}${price(p,t,'k')}
    <td>${stack(...saving(t,value()))}${t.win?`<span class="badge">${where(t)} · ${fmt(t.pct,1)}%</span>`:''}</td>
    <td>${extra('market')}</td><td><details><summary>${extra('nb')}</summary><small style="white-space:pre-line">${esc(details)}</small></details></td>
    <td><div class="flex">${action('edit','Изменить')+action('copy','Дублировать')+action('trash','Удалить')}</div></td></tr>`
}
function table(){
  const s=$('search').value.toLowerCase().trim()
  const rows=items().map((p,i)=>({p,i,t:calc(p),missing:p.r==null||p.k==null}))
    .filter(({p,t,missing})=>(!filter||(filter==='missing'?missing:t.win===filter))&&(!category||category===p.cat)&&[p.a,p.b,p.sr,p.sk,p.cat].join(' ').toLowerCase().includes(s))
  if(sort)rows.sort((a,b)=>sort==='name'?(a.p.a||a.p.b).localeCompare(b.p.a||b.p.b,'ru'):['d','pct'].includes(sort)?(b.t[sort]??-1)-(a.t[sort]??-1):(a.t[sort]??Infinity)-(b.t[sort]??Infinity))
  $('count').textContent=rows.length
  $('filters').classList.toggle('selected',!!(filter||category||sort))
  const head=`<thead><tr><th></th><th>Товар</th><th>Россия, ₽</th><th>Казахстан, ₸</th><th>Экономия</th><th>Рынок</th><th>НБК</th><th></th></tr></thead>`
  const missing=rows.filter(r=>r.missing)
  $('results').innerHTML=`<div class="scroll"><table>${head}<tbody>${rows.filter(r=>!r.missing).map(row).join('')}${missing.length?'<tr><td colspan="8" class="missing">Нет второй цены · вне итогов</td></tr>'+missing.map(row).join(''):''}</tbody></table></div>`+
    (rows.length?'':`<div class="empty"><div>${icon('cart')}</div><strong>${items().length?'Ничего не найдено':'Список пока пуст'}</strong><small>${items().length?'Измените поиск или фильтры':'Добавьте товар выше или вставьте список из Excel'}</small></div>`)
  if($('edit'))$('edit').onsubmit=e=>{
    e.preventDefault()
    try{
      items()[editing]=product({...read(e.target),off:items()[editing].off})
      editing=null
      render()
    }catch(err){notify(err.message)}
  }
}
$('results').onclick=e=>{
  const btn=e.target.closest('[data-action],input[type=checkbox]')
  if(!btn)return
  const i=+btn.closest('tr').dataset.i
  editing=null
  switch(btn.dataset.action){
    case 'edit':editing=i;break
    case 'copy':
      try{checkCount(items().length+1)}catch(err){notify(err.message);return}
      items().splice(i+1,0,{...items()[i]});break
    case 'trash':return show('Удалить товар?',esc(items()[i].a||items()[i].b),()=>items().splice(i,1),'Удалить')
    case 'cancel':break
    default:items()[i].off=!btn.checked
  }
  render()
}
function stats(){
  const t=total(state.rate)
  const bar=(c,label,n,values)=>`<div class="flex">${flag(c)}${label}<div class="grow"></div><strong>${values.join(' · ')}</strong></div><div class="bar"><div class="${c}" style="width:${100*n/(Math.max(t.x,t.k)||1)}%"></div></div>`
  const entries=['market','nb','cb','manual'].map(k=>{
    const o=total(k)
    return `<div class="flex"><span>${names[k]}</span><div class="grow"></div>${o.n&&o.win?where(o)+' · '+saving(o,q[k]?.v)[0]:'—'}</div>`
  })
  $('stats').innerHTML=`<div>${bar('r','Россия',t.x,pair(t.r,t.x))}${bar('k','Казахстан',t.k,pair(t.y,t.k))}
    <small>В корзине · ${t.n} &nbsp; В России дешевле · ${t.ru} &nbsp; В Казахстане · ${t.kz}</small></div>
    <div><strong class="win">${t.n&&t.win?(t.win==='tie'?'Цены равны':where(t)+' выгоднее на '+fmt(t.pct,1)+'% · '+saving(t,value()).join(' / ')):'Экономия по курсам'}</strong>
    ${entries.join('')}<b>Минимум · ${value()?pair(t.min/value(),t.min).join(' / '):'—'}</b></div>`
}
function render(){
  save()
  document.body.classList.toggle('dark',!!state.dark)
  $('theme').innerHTML=icon(state.dark?'sun':'moon')
  $('rub').classList.toggle('on',state.unit==='r')
  $('kzt').classList.toggle('on',state.unit==='k')
  $('listName').textContent=list().name
  $('categories').innerHTML=cats().map(c=>`<option value="${esc(c)}">`).join('')
  rates()
  if(!$('edit')||editing===null)table()
  stats()
}
render()
refresh()
