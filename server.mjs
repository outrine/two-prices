import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

async function get(url) {
  const r = await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},redirect:'error',signal:AbortSignal.timeout(8500)})
  if(!r.ok){await r.body?.cancel();throw Error(String(r.status))}
  let size=0
  const chunks=[]
  for await(const chunk of r.body){
    size+=chunk.length
    if(size>2*1024*1024)throw Error('Response too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}
function positive(n) {
  n = Number(String(n).replace(',','.'))
  if(!Number.isFinite(n)||n<=0) throw Error('Invalid quote')
  return n
}
async function fx(code) {
  const data = JSON.parse(await get('https://query1.finance.yahoo.com/v8/finance/chart/'+code+'=X?range=5d&interval=1d'))
  const m = data.chart.result[0].meta
  if(m.currency!==code) throw Error('Currency')
  return [positive(m.regularMarketPrice),positive(m.regularMarketTime)*1000]
}
const providers = [
  async ()=>{
    const [[r,t],[k,u]]=await Promise.all([fx('RUB'),fx('KZT')])
    return {market:{v:k/r,time:Math.min(t,u)}}
  },
  async ()=>{
    const xml=await get('https://nationalbank.kz/rss/rates_all.xml')
    const row=xml.split('<item>').find(s=>s.includes('<title>RUB</title>')).split('</item>')[0]
    return {nb:{v:positive(row.match(/<description>([^<]+)/)[1])/positive(row.match(/<quant>([^<]+)/)[1]),date:row.match(/<pubDate>([\d.]+)/)[1]}}
  },
  async ()=>{
    const xml=await get('https://www.cbr.ru/scripts/XML_daily.asp')
    const row=xml.split('</Valute>').find(s=>s.includes('<CharCode>KZT</CharCode>'))
    return {cb:{v:positive(row.match(/<Nominal>([^<]+)/)[1])/positive(row.match(/<Value>([^<]+)/)[1]),date:xml.match(/ValCurs Date="([\d.]+)/)[1]}}
  },
  async ()=>{
    const html=await get('https://mig.kz/')
    const row=html.split('</tr>').find(s=>s.includes('>RUB</td>'))
    const [,day,month,year,h,m]=html.match(/(\d{1,2}) ([а-я]+) (\d{4}) (\d\d):(\d\d)/)
    const i='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ').indexOf(month)
    if(i<0) throw Error('Date')
    const time=Date.UTC(+year,i,+day,h-5,+m)
    const quote=side=>({time,v:positive(row.match(new RegExp('class="'+side+'[^"]*">\\s*([\\d.,]+)'))[1])})
    return {buy:quote('buy'),sell:quote('sell')}
  }
]
let pending,cache={},last=0
async function rates(force){
  if(!pending && Date.now()-last>(force?3000:60000)){
    pending=Promise.allSettled(providers.map(fn=>fn())).then(results=>{
      for(const q of Object.values(cache)) q.failed=true
      last=Date.now()
      for(const r of results) for(const [k,q] of Object.entries(r.value||{})){
        if(Number.isFinite(q.v)&&q.v>0) cache[k]={...q,checked:last}
      }
    }).finally(()=>pending=null)
  }
  await pending
  return JSON.stringify(cache)
}
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/model.mjs':'model.mjs'}
files['/dns-oled-2026-12-16.json']='dns-oled-2026-12-16.json'
export const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{Allow:'GET, HEAD'}).end()
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  try{
    const url=new URL(req.url,'http://localhost')
    if(url.pathname==='/rates'){
      res.setHeader('Content-Type','application/json')
      return res.end(await rates(url.searchParams.has('refresh')))
    }
    if(!Object.hasOwn(files,url.pathname)) return res.writeHead(404).end()
    const file=files[url.pathname]
    const type=file.endsWith('html')?'html':file.endsWith('css')?'css':'javascript'
    res.setHeader('Content-Type',file.endsWith('.json')?'application/json; charset=utf-8':'text/'+type+'; charset=utf-8')
    res.end(await readFile(new URL('./public/'+file,import.meta.url)))
  }catch{res.writeHead(500).end()}
})
if(import.meta.main)server.listen(Number(process.env.PORT||3080),process.env.HOST||'127.0.0.1')
