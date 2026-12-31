import {Button,List,Navigation,NavigationStack,Script,Section,Text,Widget} from "scripting"
import {metrics,metricValue,type Report} from "./activity"
import {readPersistent} from "./cache"

const dateLabel=new Intl.DateTimeFormat("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"})
function WeeklyHistory({data,missing}:{data:Report;missing:boolean}){
  const dismiss=Navigation.useDismiss()
  const days=data.week.filter(day=>day.date<=data.today.date).reverse()
  return <NavigationStack>
    <List navigationTitle="Histórico da semana" toolbar={{cancellationAction:<Button title="Fechar" action={dismiss}/>}}>
      {days.map(day=><Section key={+day.date} header={<Text>{+day.date===+data.today.date?"Hoje · ":""}{dateLabel.format(day.date)}</Text>}>
        {metrics.map(metric=>{
          const value=day.values[metric.slot]
          return <Text key={metric.type}>{metric.name}: {value===null?"sem leitura":metricValue(metric,value)}</Text>
        })}
      </Section>)}
      {data.today.values.some(value=>value===null)
        ?<Text>Se faltarem dados, confira as permissões do Scripting no app Saúde.</Text>
        :missing?<Text>Exibindo a última leitura disponível.</Text>:null}
    </List>
  </NavigationStack>
}

// The two lower native shortcuts may open these explicit pages through
// Scripting run_single URLs with ?page=sleep or ?page=goals.
function DetailPage({data,page}:{data:Report;page:"sleep"|"goals"}){
  const dismiss=Navigation.useDismiss();
  const title=page==="sleep"?"Sono":"Metas de hoje";
  const sleep=metrics[2];
  return <NavigationStack>
    <List navigationTitle={title} toolbar={{cancellationAction:<Button title="Fechar" action={dismiss}/>}}>
      {page==="sleep"?<Section header={<Text>Histórico da semana</Text>}>
        {data.week.filter(day=>day.date<=data.today.date).reverse().map(day=><Text key={+day.date}>{dateLabel.format(day.date)}: {day.values[sleep.slot]===null?"sem leitura":metricValue(sleep,day.values[sleep.slot]!)}</Text>)}
      </Section>:<Section header={<Text>Progresso / objetivo</Text>}>
        {metrics.map(m=><Text key={m.type}>{m.name}: {data.today.values[m.slot]===null?"sem leitura":metricValue(m,data.today.values[m.slot]!)} / {metricValue(m,m.goal)}</Text>)}
      </Section>}
    </List>
  </NavigationStack>
}

async function main(){
  try{
    if(typeof Script.requestAccess==="function"){
      const access=await Script.requestAccess(["health"]).catch(()=>null)
      if(access&&!access.includes("health")){
        await Dialog.alert({title:"Anéis de Passos",message:"O Scripting não liberou Saúde para este script. Nos ajustes do script, permita Saúde e execute novamente."})
        return
      }
    }
    const {data,missing}=await readPersistent(new Date(),10000)
    if(data.steps!==null||data.today.values.some(n=>n!==null))Widget.reloadAll()
    const page=Script.queryParameters?.page;
    await Navigation.present({element:page==="sleep"||page==="goals"?<DetailPage data={data} page={page}/>:<WeeklyHistory data={data} missing={missing}/>})
  }finally{Script.exit()}
}
main()
