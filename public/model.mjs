export function number(raw) {
  let s=String(raw??'').replace(/[\s₽₸]|руб\.?|тг\.?|RUB|KZT/gi,'')
  if(!s)return null
  if(s.includes('.')&&s.includes(',')){
    const sep=s.lastIndexOf('.')>s.lastIndexOf(',')?',':'.'
    const parts=s.split(sep)
    if(!parts.slice(1).every(p=>/^\d{3}([.,]\d+)?$/.test(p)))throw Error('Проверьте разделители')
    s=parts.join('')
  }
  s=s.replace(',','.')
  if(!/^\d+(\.\d+)?$/.test(s)||+s>1e12)throw Error('Проверьте число «'+raw+'»')
  return +s
}
export const priceText=raw=>String(raw??'').replace(/[^\d,]/g,'')
const amount=raw=>number(typeof raw==='number'?raw:priceText(raw))
export const keys=['a','r','k','b','qr','qk','sr','sk','lr','lk','cat','dr','dk','off']
export const MAX_BYTES=1024*1024
export const MAX_ITEMS=500
export function checkCount(n){
  if(n>MAX_ITEMS)throw Error('В списке допускается до 500 товаров')
}
export function checkText(text){
  if(text.length>MAX_BYTES||new TextEncoder().encode(text).length>MAX_BYTES)throw Error('Лимит импорта 1 МиБ')
}
export async function readList(file){
  if(file.size>MAX_BYTES)throw Error('Лимит импорта 1 МиБ')
  const text=await file.text()
  if(!/\.json$/i.test(file.name))return paste(text)
  const rows=JSON.parse(text)
  if(!Array.isArray(rows))throw Error('В JSON ожидается массив товаров')
  checkCount(rows.length)
  return rows.map(product)
}
export function product(data){
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Неверный формат товара')
  const p={}
  for(const key of keys){
    const value=data[key]??''
    if(typeof value==='object')throw Error('Неверный формат поля')
    p[key]=String(value).trim()
    if(p[key].length>2048)throw Error('Слишком длинное поле (до 2048 символов)')
  }
  for(const c of ['r','k']){
    p[c]=amount(data[c])
    p['q'+c]=number(p['q'+c])??1
    p['d'+c]=amount(data['d'+c])??0
    if(p['q'+c]<=0)throw Error('Укажите количество больше нуля')
    const link=p['l'+c]
    if(link && (!/^https?:\/\//i.test(link)||!URL.canParse(link)))throw Error('Ссылка должна начинаться с http:// или https://')
    if(link){
      const url=new URL(link)
      if(url.username||url.password)throw Error('Уберите данные авторизации из ссылки')
    }
  }
  if(!p.a&&!p.b)throw Error('Введите название товара')
  if(p.r===null&&p.k===null)throw Error('Введите хотя бы одну цену')
  p.off=['true','1'].includes(p.off)
  return p
}
export function costs(p,v,fee=0,from='r'){
  const side=c=>p[c]===null?null:Math.round((p[c]*p['q'+c]+p['d'+c])*(from===c?1:1+fee/100)*100)/100
  return compare(side('r'),side('k'),v)
}
export function compare(r,k,v){
  const x=v&&r!=null?Math.round(r*v*100)/100:null
  const y=v&&k!=null?Math.round(k/v*100)/100:null
  if(x==null||k==null)return {r,k,x,y}
  const diff=Math.round((x-k)*100)/100
  const d=Math.abs(diff)
  return {r,k,x,y,d,pct:d?100*d/Math.max(x,k):0,win:diff>0?'k':diff<0?'r':'tie'}
}
export function basket(items,v,fee,from){
  const rows=items.filter(p=>!p.off&&p.r!=null&&p.k!=null).map(p=>costs(p,v,fee,from))
  const sum=f=>Math.round(rows.reduce((a,t)=>a+f(t),0)*100)/100
  return {...compare(sum(t=>t.r),sum(t=>t.k),v),n:rows.length,
    ru:rows.filter(t=>t.win==='r').length,kz:rows.filter(t=>t.win==='k').length,
    min:v?sum(t=>Math.min(t.x,t.k)):null}
}
function cell(s){
  s=String(s??'')
  if(/^[=+@'-]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
export const csv=items=>[keys.join(';'),...items.map(p=>keys.map(k=>cell(p[k])).join(';'))].join('\r\n')
export function paste(text){
  checkText(text)
  text=text.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'')
  const head=text.split(/\r?\n/)[0]
  const sep=head.includes('\t')?'\t':head.includes(';')?';':head.includes('|')?'|':head.split(',').length>=3&&!/\s\d+,\d+\s+\d+,\d+$/.test(head)?',':null
  const own=head===keys.join(';')
  const lines=[]
  if(sep){
    let row=[],s='',quoted=false
    for(let i=0;i<=text.length;i++){
      const c=text[i]??'\n'
      if(c==='"'&&(quoted||!s)){
        if(quoted&&text[i+1]==='"'){s+='"';i++}
        else quoted=!quoted
      }else if(!quoted&&(c===sep||c==='\n')){
        if(row.length>=keys.length)throw Error('Слишком много колонок')
        if(lines.length>MAX_ITEMS)checkCount(lines.length)
        row.push(own?s.replace(/^'(?=[=+@'-])/,''):s)
        s=''
        if(c==='\n'){lines.push(row);row=[]}
      }else if(c!=='\r')s+=c
    }
    if(quoted)throw Error('Незакрытые кавычки')
  }else for(const line of text.split(/\r?\n/)){
    if(lines.length>MAX_ITEMS)checkCount(lines.length)
    const m=line.trim().replace(/\s+/g,' ').match(/^(.+?) (\d+(?:[.,]\d+)?)(?: (\d+(?:[.,]\d+)?))?$/)
    lines.push(m?m.slice(1):[line])
  }
  if(own||/^(название|товар|name)$/i.test(lines[0]?.[0]))lines.shift()
  checkCount(lines.length)
  return lines.filter(a=>a.some(Boolean)).map((a,i)=>{
    try{
      if(a.length>keys.length)throw Error('Слишком много колонок')
      // Native exports store decimal numbers with a dot.
      if(own)for(const j of [1,2,11,12]){
        if(/^\d+\.\d+$/.test(a[j]))a[j]=Number(a[j])
      }
      return product(Object.fromEntries(keys.map((k,j)=>[k,a[j]])))
    }catch(e){throw Error('Строка '+(i+1)+'. '+e.message)}
  })
}
