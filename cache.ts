import {localStart,normalize,readToday,weekDates} from "./activity"
import type {Report,Values} from "./activity"

const cacheKey="activity-aggregates-v1"
type Reading={value:number,at:number}
type CachedDay=[Reading|null,Reading|null,Reading|null]
type State={days:Record<string,CachedDay>}
type Cache={get():unknown;set(value:string):void}
const blank=():CachedDay=>[null,null,null]
const dateKey=(date:Date)=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join("/")
const cacheAge=8*86400000
const liveCache:Cache={
  get:()=>typeof Keychain==="undefined"?null:Keychain.get(cacheKey),
  set:value=>{if(typeof Keychain!=="undefined")Keychain.set(cacheKey,value,{accessibility:"first_unlock_this_device",synchronizable:false})},
}

function load(cache:Cache,now:Date):State{
  const days:State["days"]={}
  try{
    const raw=cache.get()
    if(typeof raw!=="string"||raw.length>16000)return {days}
    const saved=JSON.parse(raw)
    if(saved?.version!==1||!saved.days||typeof saved.days!=="object")return {days}
    for(const [key,entry] of Object.entries(saved.days).slice(0,9)){
      if(!/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(key)||!Array.isArray(entry)||entry.length!==3)continue
      const values=entry.map((r:unknown)=>{
        if(!r||typeof r!=="object")return null
        const {value,at}=r as Reading
        return normalize(value)!==null&&Number.isFinite(at)&&at<=+now&&at>=+now-cacheAge?{value,at}:null
      }) as CachedDay
      if(values.some(v=>v!==null))days[key]=values
    }
  }catch{/* Cache corruption, lock, or older Scripting: preserve live readings. */}
  return {days}
}

async function boundedRead(read:()=>Promise<Report>,timeoutMs:number):Promise<Report|null>{
  let timer:ReturnType<typeof setTimeout>|undefined
  try{
    const result=Promise.resolve().then(read).catch(()=>null)
    if(timeoutMs<=0||typeof setTimeout!=="function")return await result
    return await Promise.race([result,new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),timeoutMs)})])
  }finally{if(timer!==undefined&&typeof clearTimeout==="function")clearTimeout(timer)}
}

export async function readPersistent(now=new Date(),timeoutMs=4500,read=readToday,cache:Cache=liveCache){
  // Fast snapshot before querying Health; retry the cache after the query in
  // case the foreground script wrote a more recent observation while we waited.
  const started=Date.now()
  const first=load(cache,now)
  const fetched=await boundedRead(()=>read(now),timeoutMs)
  const latest=load(cache,new Date(+now+Math.max(0,Date.now()-started)))
  const days={...first.days}
  for(const [key,day] of Object.entries(latest.days)){
    const prev=days[key]??blank()
    days[key]=day.map((v,i)=>v&&(!prev[i]||v.at>=prev[i]!.at)?v:prev[i]) as CachedDay
  }
  const start=localStart(now)
  const allowed=new Set(Array.from({length:8},(_,n)=>dateKey(new Date(start.getFullYear(),start.getMonth(),start.getDate()-n))))
  for(const k of Object.keys(days))if(!allowed.has(k))delete days[k]
  const fetchedByDay=new Map(fetched?.week.map(day=>[dateKey(day.date),day.values])??[])
  let changed=false
  const week=weekDates(now).map(date=>{
    const key=dateKey(date),record=days[key]??blank()
    const current=date<=start?fetchedByDay.get(key):undefined
    const values:Values=[null,null,null]
    if(date<=start){
      for(let i=0;i<3;i++){
        const value=normalize(current?.[i])
        if(value!==null&&(!record[i]||+now>=record[i]!.at)){
          record[i]={value,at:+now}
          changed=true
        }
        values[i]=record[i]?.value??null
      }
      if(record.some(v=>v!==null))days[key]=record
    }
    return {date,values}
  })
  if(changed)try{cache.set(JSON.stringify({version:1,days}))}catch{/* Keep the widget usable if persistence is unavailable. */}
  const today=week[now.getDay()]
  const freshToday=fetchedByDay.get(dateKey(now))
  return {data:{now,week,today,steps:today.values[1]} as Report,missing:!freshToday||freshToday.some(value=>normalize(value)===null)}
}
