import {Script,Widget} from "scripting"
import {metrics,metricValue,readToday} from "./activity"
async function main(){
  try{
    if(typeof Script.requestAccess==="function"){
      const access=await Script.requestAccess(["health"]).catch(()=>null)
      if(access&&!access.includes("health")){
        await Dialog.alert({title:"Anéis de Passos",message:"O Scripting não liberou Saúde para este script. Nos ajustes do script, permita Saúde e execute novamente."})
        return
      }
    }
    const data=await readToday()
    if(data.steps!==null||data.today.values.some(n=>n!==null))Widget.reloadAll()
    const rows=metrics.map((m,i)=>m.name+": "+(data.today.values[i]===null?"sem leitura":metricValue(i,data.today.values[i]!)+(i===2?" horas ativas":"")))
    await Dialog.alert({title:"Anéis de Passos",message:rows.join("\n")+
      (data.today.values.some(v=>v===null)?"\n\nSem leitura não significa zero. Se o iOS não pedir acesso, confira em Saúde → perfil → Apps e Serviços → Scripting: Sono, Passos, Horas em Pé e Resumo de Atividade. Os nomes podem variar conforme a versão do iOS.":"")})
  }finally{Script.exit()}
}
main()
