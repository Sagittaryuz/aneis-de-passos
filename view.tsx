import {Canvas,HStack,VStack,Text,Link} from "scripting"
import {num,progress,type Row} from "./activity"

export function Rings({rows,diameter}:{rows:Row[];diameter:number}){
  return <Canvas opaque={false} frame={{width:diameter,height:diameter}} draw={(ctx,size)=>{
    const s=Math.min(size.width,size.height), c=s/2, stroke=s*0.093
    rows.forEach((row,index)=>{
      const radius=s*(.425-index*.118)
      const completion=progress(row.value,row.goal)
      ctx.lineWidth=stroke;ctx.strokeStyle=row.track
      const start=-Math.PI/2,turn=2*Math.PI
      ctx.beginPath();ctx.arc(c,c,radius,start,start+turn);ctx.stroke()
      if(row.value===null)return
      const end=start+completion*turn
      ctx.strokeStyle=row.color
      if(completion>0){
        ctx.beginPath();ctx.arc(c,c,radius,start,end);ctx.stroke()
      }
      ctx.fillStyle=row.color
      for(const angle of completion>0&&completion<1?[start,end]:[end]){
        ctx.beginPath();ctx.arc(c+radius*Math.cos(angle),c+radius*Math.sin(angle),stroke/2,0,turn);ctx.fill()
      }
    })
  }}/>
}

export function ActivityView({rows,wide=false,link}:{rows:Row[];wide?:boolean;link?:string}){
  const noData=rows.every(row=>row.value===null)
  const sizes=wide?{ring:108,label:11,value:23}:{ring:55,label:8,value:12}
  const rings=<Rings rows={rows} diameter={sizes.ring}/>
  const stats=<VStack alignment="leading" spacing={wide?5:4}>
    {rows.map(row=><HStack key={row.type} alignment="firstTextBaseline" spacing={5}>
      <Text foregroundStyle={row.value===null?"#AAB0BC":row.color} font={{size:sizes.value,weight:"bold",design:"rounded"}} lineLimit={1} minimumScaleFactor={0.65}>
        {row.value===null?"—":num.format(row.value)+"/"+num.format(row.goal)}
      </Text>
      <Text foregroundStyle={row.color} font={{size:sizes.label,weight:"semibold",design:"rounded"}} lineLimit={1} minimumScaleFactor={0.65}>{row.name}</Text>
    </HStack>)}
    {noData?<Text foregroundStyle="#B6BAC4" font={{size:8}} lineLimit={1}>Abra para autorizar o Saúde</Text>:null}
  </VStack>
  const content=wide?<HStack alignment="center" spacing={16}>{rings}{stats}</HStack>:<VStack alignment="leading" spacing={4}>{rings}{stats}</VStack>
  return link?<Link url={link} accessibilityLabel="Abrir Anéis de Passos" widgetBackground="#161719">{content}</Link>:content
}
