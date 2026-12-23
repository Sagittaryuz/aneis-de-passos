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
    await Navigation.present({element:<WeeklyHistory data={data} missing={missing}/>})
  }finally{Script.exit()}
}
main()
