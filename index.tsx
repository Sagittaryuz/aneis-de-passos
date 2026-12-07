import {Script,Widget} from "scripting"
import {metrics,num,readToday} from "./activity"
async function main(){
  try{
    const data=await readToday()
    if(data.steps!==null||data.today.values.some(n=>n!==null))Widget.reloadAll()
    const rows=metrics.map((m,i)=>m.name+": "+(data.today.values[i]===null?"sem leitura":num.format(data.today.values[i]!)+" "+m.unit))
    rows.push("Passos: "+(data.steps===null?"sem leitura":num.format(data.steps)))
    await Dialog.alert({title:"Anéis de Passos",message:rows.join("\n")+
      (data.today.values.some(v=>v===null)?"\n\nSe houver traços, confira em Saúde → perfil → Apps → Scripting as permissões de resumo de atividade, energia ativa e exercício. Horas em pé dependem do resumo sincronizado.":"")})
  }finally{Script.exit()}
}
main()
