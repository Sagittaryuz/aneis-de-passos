import {Widget,Text,Script} from "scripting"
import {nextRefresh,readToday} from "./activity"
import {ActivityView} from "./view"

async function main(){
  const family=String(Widget.family)
  if(!["systemSmall","systemMedium"].includes(family)){
    Widget.present(<Text widgetBackground="#161719" foregroundStyle="white">Use o widget pequeno ou médio.</Text>)
    return
  }
  const now=new Date(), rows=await readToday(now)
  const link=Script.createRunSingleURLScheme(Script.name)
  Widget.present(<ActivityView rows={rows} wide={family==="systemMedium"} link={link}/>,
    {policy:"after",date:nextRefresh(now,rows.some(row=>row.value===null))})
}
main()
