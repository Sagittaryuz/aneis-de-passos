export const metrics = [
  {type:"sleepAnalysis",name:"Sono",unit:"",goal:480,from:"#8764F7",to:"#B89AFF",track:"#33274B",symbol:"moon.fill"},
  {type:"stepCount",name:"Passos",unit:"",goal:10000,from:"#FFAE08",to:"#FFDE51",track:"#403710",symbol:"figure.walk"},
  {type:"appleStandHour",name:"Em pé",unit:"h",goal:6,from:"#247CFC",to:"#58D0FA",track:"#12334A",symbol:"figure.stand"},
] as const
export const num = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0})
export type Values = [number|null,number|null,number|null]
export type Day = {date:Date,values:Values}
export type Report = {now:Date,week:Day[],today:Day,steps:number|null}
type DailySummary = {date:Date,values:Values}
const empty=():Values=>[null,null,null]
export const normalize=(n:unknown):number|null=>typeof n==="number"&&Number.isFinite(n)&&n>=0?n:null
export function localStart(d:Date){return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function dayPlus(d:Date,n:number){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
export function weekDates(now:Date){
  const sunday=dayPlus(localStart(now),-now.getDay())
  return Array.from({length:7},(_,i)=>dayPlus(sunday,i))
}
export function nextRefresh(now:Date,missing:boolean){return new Date(Math.min(+dayPlus(now,1),+now+(missing?15:20)*60000))}
export function progress(value:number|null,goal:number){return value===null||goal<=0?0:Math.min(1,Math.max(0,value/goal))}
const key=(d:Date)=>[d.getFullYear(),d.getMonth(),d.getDate()].join("/")
type RingQuantity = "stepCount"
type SleepSample = {startDate:Date,endDate:Date,state:"asleep"|"awake"}
type Span = {start:number,end:number}
const minute=60000
export function duration(minutes:number){
  const n=Math.round(minutes),h=Math.floor(n/60),m=n%60
  return h+"h"+(m?String(m).padStart(2,"0"):"")
}
export function metricValue(i:number,n:number){
  return i===0?duration(n):num.format(n)
}
export function pillValue(i:number,n:number|null){
  const m=metrics[i]
  if(i===0)return (n===null?"\u2013":duration(n))+" / "+duration(m.goal)
  if(i===2)return (n===null?"\u2013":num.format(n))+" / "+m.goal+" h"
  return (n===null?"\u2013":num.format(n))+"/"+num.format(m.goal)
}
function union(spans:Span[]){
  const merged:Span[]=[]
  for(const span of spans.sort((a,b)=>a.start-b.start||a.end-b.end)){
    const last=merged[merged.length-1]
    if(last&&span.start<=last.end)last.end=Math.max(last.end,span.end)
    else merged.push({...span})
  }
  return merged
}
export function sleepByWakeDay(samples:SleepSample[],now:Date){
  const asleep:Span[]=[],awake:Span[]=[]
  for(const s of samples){
    const start=+s.startDate,end=+s.endDate
    if(!(s.startDate instanceof Date&&s.endDate instanceof Date)||
       !Number.isFinite(start)||!Number.isFinite(end)||start>=end||end>+now)continue
    ;(s.state==="asleep"?asleep:awake).push({start,end})
  }
  const wake=union(awake), segments:Span[]=[]
  // Join overlapping sleep stages/sources, then exclude recorded awake time.
  for(const span of union(asleep)){
    let cursor=span.start
    for(const hole of wake){
      if(hole.end<=cursor)continue
      if(hole.start>=span.end)break
      if(hole.start>cursor)segments.push({start:cursor,end:hole.start})
      cursor=Math.max(cursor,hole.end)
      if(cursor>=span.end)break
    }
    if(cursor<span.end)segments.push({start:cursor,end:span.end})
  }
  const byDay=new Map<string,number>()
  let end=0,total=0
  const save=()=>{
    if(!total)return
    const day=key(new Date(end))
    byDay.set(day,Math.max(byDay.get(day)??0,total/minute))
  }
  for(const span of segments){
    // Brief awakenings keep the night together, without counting the gap.
    if(total&&span.start-end>90*minute){save();total=0}
    total+=span.end-span.start
    end=span.end
  }
  save()
  return byDay
}
type Readers = {
  stat:(type:RingQuantity,start:Date,end:Date)=>Promise<unknown>
  summaries:(start:Date,end:Date)=>Promise<DailySummary[]>
  history?:(type:RingQuantity,dates:Date[],start:Date,end:Date)=>Promise<Map<string,number>>
  standing?:(start:Date,end:Date)=>Promise<Array<{date:Date,stood:boolean}>>
  sleep?:(start:Date,end:Date)=>Promise<SleepSample[]>
}
export async function assemble(read:Readers,now:Date):Promise<Report>{
  const dates=weekDates(now),start=localStart(now)
  const stat=(type:Parameters<Readers["stat"]>[0])=>Promise.resolve().then(()=>read.stat(type,start,now)).then(normalize).catch(()=>null)
  const [steps,summaries,standing,sleep]=await Promise.all([
    stat("stepCount"),
    Promise.resolve().then(()=>read.summaries(dates[0],start)).catch(()=>[] as DailySummary[]),
    Promise.resolve().then(()=>read.standing?.(dates[0],now)??[]).catch(()=>[]),
    Promise.resolve().then(()=>read.sleep?.(dayPlus(dates[0],-1),now)??[]).catch(()=>[])
  ])
  const mapped=new Map(summaries.filter(s=>s.date instanceof Date&&Number.isFinite(+s.date)&&s.date<=now).map(s=>[key(s.date),s.values.map(normalize) as Values]))
  const hours=new Map<string,Set<number>>()
  for(const sample of standing){
    if(!(sample.date instanceof Date)||!Number.isFinite(+sample.date)||sample.date<dates[0]||sample.date>now)continue
    const k=key(sample.date),set=hours.get(k)??new Set<number>()
    if(sample.stood)set.add(Math.floor(+sample.date/3600000))
    hours.set(k,set)
  }
  const sleepMinutes=sleepByWakeDay(sleep,now)
  const week=dates.map(date=>{
    const values=mapped.get(key(date))??empty()
    values[0]=date<=start?sleepMinutes.get(key(date))??null:null
    values[2]=values[2]??hours.get(key(date))?.size??null
    return {date,values}
  })
  const previous=week.filter(d=>d.date<start)
  const missing=previous.filter(d=>d.values[1]===null)
  if(read.history&&missing.length){
    try{
      const found=await read.history("stepCount",missing.map(d=>d.date),dates[0],start)
      for(const d of missing)d.values[1]=normalize(found.get(key(d.date)))
    }catch{/* No historical reading; leave the cell empty. */}
  }
  const today=week.find(d=>key(d.date)===key(now))!
  today.values[1]=steps
  return {now,week,today,steps}
}
export function readToday(now=new Date()):Promise<Report>{
  return assemble({
    async stat(type,startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable)return null
      const raw=await Health.queryStatistics(type,{startDate,endDate,statisticsOptions:"cumulativeSum"})
      const unit=HealthUnit.count()
      return raw?.sumQuantity(unit)??null
    },
    async history(type,dates,startDate,endDate){
      const found=new Map<string,number>()
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryStatisticsCollection!=="function"||typeof DateComponents!=="function")return found
      const collection=await Health.queryStatisticsCollection(type,{startDate,endDate,anchorDate:startDate,
        intervalComponents:new DateComponents({day:1}),statisticsOptions:"cumulativeSum"})
      const unit=HealthUnit.count()
      for(const date of dates){
        // Use civil noon to reliably select the daily interval at DST boundaries.
        const noon=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12)
        const value=normalize(collection?.statisticsFor(noon)?.sumQuantity(unit))
        if(value!==null)found.set(key(date),value)
      }
      return found
    },
    async sleep(startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryCategorySamples!=="function")return []
      const v=typeof HealthCategoryValueSleepAnalysis==="undefined"?null:HealthCategoryValueSleepAnalysis
      const asleep=new Set([v?.asleepUnspecified??1,v?.asleepCore??3,v?.asleepDeep??4,v?.asleepREM??5])
      const awake=v?.awake??2
      const records=await Health.queryCategorySamples("sleepAnalysis",{startDate,endDate})
      return records.flatMap((r):SleepSample[]=>asleep.has(r.value)
        ?[{startDate:r.startDate,endDate:r.endDate,state:"asleep"}]
        :r.value===awake?[{startDate:r.startDate,endDate:r.endDate,state:"awake"}]:[])
    },
    async standing(startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryCategorySamples!=="function")return []
      const records=await Health.queryCategorySamples("appleStandHour",{startDate,endDate})
      const stood=typeof HealthCategoryValueAppleStandHour==="undefined"?0:HealthCategoryValueAppleStandHour.stood
      const idle=typeof HealthCategoryValueAppleStandHour==="undefined"?1:HealthCategoryValueAppleStandHour.idle
      return records.flatMap(r=>r.value===stood||r.value===idle?[{date:r.startDate,stood:r.value===stood}]:[])
    },
    async summaries(start,end){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||
         typeof Health.queryActivitySummaries!=="function"||typeof DateComponents==="undefined")return []
      const records=await Health.queryActivitySummaries({start:DateComponents.fromDate(start),end:DateComponents.fromDate(end)})
      const safe=(read:()=>number)=>{try{return normalize(read())}catch{return null}}
      return records.flatMap(r=>{
        const dc=r.dateComponents
        // Prefer the civil components so timezone offsets cannot move data to yesterday.
        const y=dc?.year,m=dc?.month,d=dc?.day
        const local=typeof y==="number"&&typeof m==="number"&&typeof d==="number"?new Date(y,m-1,d):null
        const date=local&&local.getFullYear()===y&&local.getMonth()+1===m&&local.getDate()===d?local:dc?.date
        if(!(date instanceof Date)||!Number.isFinite(+date))return []
        const values:Values=[null,null,safe(()=>r.appleStandHours(HealthUnit.count()))]
        return [{date,values}]
      })
    }
  },now)
}
