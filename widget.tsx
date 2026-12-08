import {Widget,Text,Script} from "scripting"
import {nextRefresh} from "./activity"
import {readPersistent} from "./cache"
import {ActivityView} from "./view"
async function main(){
  const family=String(Widget.family)
  if(!["systemSmall","systemMedium","systemLarge","systemExtraLarge"].includes(family)){
    Widget.present(<Text widgetBackground="#000000" foregroundStyle="white">USE UM WIDGET DA TELA INICIAL.</Text>)
    return
  }
  const now=new Date(),{data,missing}=await readPersistent(now),{width,height}=Widget.displaySize
  const link=Script.createRunSingleURLScheme(Script.name)
  Widget.present(<ActivityView data={data} width={width} height={height} wide={family!=="systemSmall"} large={family==="systemLarge"||family==="systemExtraLarge"} link={link}/>,
    {policy:"after",date:nextRefresh(now,missing)})
}
main()
