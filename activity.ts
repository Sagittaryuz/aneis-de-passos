export const metrics = [
  {type:"activeEnergyBurned",name:"Movimento",unit:"kcal",goal:530,from:"#FF3325",to:"#FF792D",track:"#402311",symbol:"flame.fill"},
  {type:"appleExerciseTime",name:"Exercício",unit:"min",goal:90,from:"#FFAE08",to:"#FFDE51",track:"#403710",symbol:"figure.run"},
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
  const monday=dayPlus(localStart(now),-((now.getDay()+6)%7))
  return Array.from({length:7},(_,i)=>dayPlus(monday,i))
}
export function nextRefresh(now:Date,missing:boolean){return new Date(Math.min(+dayPlus(now,1),+now+(missing?15:20)*60000))}
export function progress(value:number|null,goal:number){return value===null||goal<=0?0:Math.min(1,Math.max(0,value/goal))}
const key=(d:Date)=>[d.getFullYear(),d.getMonth(),d.getDate()].join("/")
type RingQuantity = "activeEnergyBurned"|"appleExerciseTime"
type Readers = {
  stat:(type:"stepCount"|"activeEnergyBurned"|"appleExerciseTime",start:Date,end:Date)=>Promise<unknown>
  summaries:(start:Date,end:Date)=>Promise<DailySummary[]>
  history?:(type:RingQuantity,dates:Date[],start:Date,end:Date)=>Promise<Map<string,number>>
  standing?:(start:Date,end:Date)=>Promise<Array<{date:Date,stood:boolean}>>
}
export async function assemble(read:Readers,now:Date):Promise<Report>{
  const dates=weekDates(now),start=localStart(now)
  const stat=(type:Parameters<Readers["stat"]>[0])=>Promise.resolve().then(()=>read.stat(type,start,now)).then(normalize).catch(()=>null)
  const [steps,kcal,minutes,summaries,standing]=await Promise.all([
    stat("stepCount"),stat("activeEnergyBurned"),stat("appleExerciseTime"),
    Promise.resolve().then(()=>read.summaries(dates[0],start)).catch(()=>[] as DailySummary[]),
    Promise.resolve().then(()=>read.standing?.(dates[0],now)??[]).catch(()=>[])
  ])
  const mapped=new Map(summaries.filter(s=>s.date instanceof Date&&Number.isFinite(+s.date)&&s.date<=now).map(s=>[key(s.date),s.values.map(normalize) as Values]))
  const hours=new Map<string,Set<number>>()
  for(const sample of standing){
    if(!(sample.date instanceof Date)||!Number.isFinite(+sample.date)||sample.date<dates[0]||sample.date>now)continue
    const k=key(sample.date),set=hours.get(k)??new Set<number>()
    if(sample.stood)set.add(Math.floor(+sample.date/3600000))
    hours.set(k,set)
  }
  const week=dates.map(date=>{
    const values=mapped.get(key(date))??empty()
    values[2]=values[2]??hours.get(key(date))?.size??null
    return {date,values}
  })
  const previous=week.filter(d=>d.date<start)
  await Promise.all((["activeEnergyBurned","appleExerciseTime"] as const).map(async(type,i)=>{
    const missing=previous.filter(d=>d.values[i]===null)
    if(!read.history||!missing.length)return
    try{
      const found=await read.history(type,missing.map(d=>d.date),dates[0],start)
      for(const d of missing)d.values[i]=normalize(found.get(key(d.date)))
    }catch{/* No historical reading; leave the cell empty. */}
  }))
  const today=week.find(d=>key(d.date)===key(now))!
  today.values=[today.values[0]??kcal,today.values[1]??minutes,today.values[2]]
  return {now,week,today,steps}
}
export function readToday(now=new Date()):Promise<Report>{
  return assemble({
    async stat(type,startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable)return null
      const raw=await Health.queryStatistics(type,{startDate,endDate,statisticsOptions:"cumulativeSum"})
      const unit=type==="stepCount"?HealthUnit.count():type==="appleExerciseTime"?HealthUnit.minute():HealthUnit.kilocalorie()
      return raw?.sumQuantity(unit)??null
    },
    async history(type,dates,startDate,endDate){
      const found=new Map<string,number>()
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryStatisticsCollection!=="function"||typeof DateComponents!=="function")return found
      const collection=await Health.queryStatisticsCollection(type,{startDate,endDate,anchorDate:startDate,
        intervalComponents:new DateComponents({day:1}),statisticsOptions:"cumulativeSum"})
      const unit=type==="appleExerciseTime"?HealthUnit.minute():HealthUnit.kilocalorie()
      for(const date of dates){
        // Use civil noon to reliably select the daily interval at DST boundaries.
        const noon=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12)
        const value=normalize(collection?.statisticsFor(noon)?.sumQuantity(unit))
        if(value!==null)found.set(key(date),value)
      }
      return found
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
        const values:Values=[safe(()=>r.activeEnergyBurned(HealthUnit.kilocalorie())),
          safe(()=>r.appleExerciseTime(HealthUnit.minute())),safe(()=>r.appleStandHours(HealthUnit.count()))]
        return [{date,values}]
      })
    }
  },now)
}
