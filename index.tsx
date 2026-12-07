import {Script,Widget} from "scripting"
import {num,readToday} from "./activity"
async function main(){
  try {
    const rows=await readToday()
    if(rows.some(row=>row.value!==null)) Widget.reloadAll()
    await Dialog.alert({
      title:"Anéis de Passos",
      message:rows.map(r=>r.name+": "+(r.value===null?"sem leitura":num.format(r.value))).join("\n")
        +(rows.some(r=>r.value===null)?"\n\nSem leitura pode indicar falta de dados, permissão ou disponibilidade no Scripting Pro.":""),
    })
  } finally { Script.exit() }
}
main()
