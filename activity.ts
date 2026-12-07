export const metrics = [
  {type:"stepCount",name:"PASSOS",goal:8000,unit:"count",color:"#72E3E6",track:"#1D393D"},
  {type:"activeEnergyBurned",name:"KCAL ATIVAS",goal:360,unit:"kilocalorie",color:"#FF3B62",track:"#48212C"},
  {type:"appleExerciseTime",name:"MIN EXERCÍCIO",goal:30,unit:"minute",color:"#B7F95C",track:"#33451E"},
] as const
type Metric = typeof metrics[number]
export type Row = Metric & {value:number|null}
export const num = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0})

export function localStart(now:Date){
  return new Date(now.getFullYear(),now.getMonth(),now.getDate())
}
export function nextRefresh(now:Date, missing:boolean){
  const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
  return new Date(Math.min(+midnight,+now+(missing?15:20)*60000))
}
export function progress(value:number|null,goal:number) {
  return value===null||!(goal>0)?0:Math.min(1,Math.max(0,value/goal))
}
export async function aggregate(read:(m:Metric,from:Date,to:Date)=>Promise<unknown>,now:Date):Promise<Row[]> {
  const from=localStart(now)
  const rows=await Promise.allSettled(metrics.map(m=>Promise.resolve().then(()=>read(m,from,now))))
  return metrics.map((m,i)=>{
    const row=rows[i]
    return {...m,value:row.status==="fulfilled"&&typeof row.value==="number"&&Number.isFinite(row.value)&&row.value>=0?row.value:null}
  })
}
export async function readToday(now = new Date()):Promise<Row[]> {
  return aggregate(async (metric,startDate,endDate)=>{
    if (typeof Health==="undefined"||!Health.isHealthDataAvailable) return null
    const stats=await Health.queryStatistics(metric.type,{startDate,endDate,statisticsOptions:"cumulativeSum"})
    if (!stats) return null
    const unit=metric.unit==="count" ? HealthUnit.count() : metric.unit==="minute" ? HealthUnit.minute() : HealthUnit.kilocalorie()
    return stats.sumQuantity(unit)
  },now)
}
