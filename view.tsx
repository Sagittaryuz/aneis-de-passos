import {Canvas,ZStack,Link,Rectangle} from "scripting"
import {metrics,num,progress,type Report,type Values} from "./activity"

const first=Math.PI*.75,sweep=Math.PI*1.5
export function drawRings(ctx:any,values:Values,cx:number,cy:number,diameter:number,showIcons:boolean,dim=false){
  ctx.save();ctx.globalAlpha=dim?.44:1
  metrics.forEach((m,i)=>{
    const radius=diameter*(.434-i*.126),stroke=diameter*.106
    const ratio=progress(values[i],m.goal)
    ctx.lineWidth=stroke;ctx.lineCap="round";ctx.strokeStyle=m.track
    ctx.beginPath();ctx.arc(cx,cy,radius,first,first+sweep);ctx.stroke()
    if(values[i]===null||(!showIcons&&ratio<=0))return
    const end=first+ratio*sweep
    const gradient=ctx.createLinearGradient(cx-radius,cy+radius,cx+radius,cy-radius)
    gradient.addColorStop(0,m.from);gradient.addColorStop(1,m.to)
    ctx.strokeStyle=gradient
    if(ratio>0){ctx.beginPath();ctx.arc(cx,cy,radius,first,end);ctx.stroke()}
    const x=cx+radius*Math.cos(first),y=cy+radius*Math.sin(first)
    ctx.fillStyle=m.from;ctx.beginPath();ctx.arc(x,y,stroke/2,0,2*Math.PI);ctx.fill()
    if(showIcons){
      const side=stroke*.65
      ctx.drawImage({systemName:m.symbol,tintColor:"white"},x-side/2,y-side/2,side,side)
    }
  })
  ctx.restore()
}
const weekLabels=["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"]
function label(ctx:any,t:string,x:number,y:number,size:number,color:string,align="left",weight=400,maxWidth?:number){
  ctx.font=weight+" "+size+"px sans-serif"
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle"
  if(maxWidth===undefined)ctx.fillText(t,x,y)
  else ctx.fillText(t,x,y,maxWidth)
}
export function drawCard(ctx:any,w:number,h:number,data:Report,wide:boolean){
  ctx.fillStyle="#000000";ctx.fillRect(0,0,w,h)
  const s=h/160, left=w*.065, usable=w-left*2, column=usable/7
  data.week.forEach((day,i)=>{
    const x=left+(i+.5)*column,active=day.date.getDate()===data.today.date.getDate()
    const future=day.date>data.today.date
    label(ctx,weekLabels[i],x,11*s,(wide?10:8.4)*s,"#96969D","center")
    if(active){ctx.fillStyle="#FF8037";ctx.beginPath();ctx.arc(x,27*s,8.5*s,0,Math.PI*2);ctx.fill()}
    label(ctx,String(day.date.getDate()),x,27*s,(wide?12:10.5)*s,active?"#FFFFFF":future?"#696970":"#C8C8CD","center",active?600:400)
    drawRings(ctx,day.values,x,44*s,Math.min(column*.66,18*s),false,future)
  })
  const ring=Math.min(w*(wide?.36:.44),(wide?89:68)*s)
  const cx=wide?w*.28:w*.27,cy=wide?109*s:105*s
  drawRings(ctx,data.today.values,cx,cy,ring,true)
  const lx=wide?w*.58:w*.53,maxWidth=w-lx-8*s
  metrics.forEach((m,i)=>{
    const y=(wide?72:72)*s+i*(wide?25:23)*s
    ctx.fillStyle=m.from;ctx.beginPath();ctx.arc(lx,y,2.2*s,0,Math.PI*2);ctx.fill()
    label(ctx,m.name,lx+6.5*s,y,(wide?10.5:8)*s,"#A3A3AA","left",400,maxWidth-6.5*s)
    const n=data.today.values[i],value=n===null?"—":num.format(n)
    const font=(wide?20:14)*s,base=y+(wide?11.8:10)*s
    label(ctx,value,lx,base,font,"#F1F1F3","left",500,maxWidth*.54)
    const advance=Math.min(ctx.measureText(value).width,maxWidth*.54)
    label(ctx,"/"+num.format(m.goal)+" "+m.unit,lx+advance+1.5*s,base+(wide?1.8:1)*s,(wide?10.8:7.9)*s,
      "#A0A0A7","left",400,maxWidth-advance-1.5*s)
  })
  label(ctx,(data.steps===null?"—":num.format(data.steps))+" passos",lx,wide?148*s:145*s,
    (wide?10.5:9)*s,"#C8CDD4","left",500,maxWidth)
}
export function ActivityView({data,width,height,wide=false,link}:{data:Report;width:number;height:number;wide?:boolean;link?:string}){
  const frame={width,height}
  const description=metrics.map((m,i)=>m.name+": "+(data.today.values[i]===null?"sem leitura":num.format(data.today.values[i]!))+" "+m.unit).join(", ")+", passos: "+(data.steps===null?"sem leitura":num.format(data.steps))
  return <ZStack frame={frame} clipped widgetBackground="#000000" accessibilityLabel={description}>
    <Canvas frame={frame} opaque draw={(ctx,size)=>drawCard(ctx,size.width,size.height,data,wide)}/>
    {link?<Link url={link} accessibilityLabel={description+". Abrir Anéis de Passos"} frame={frame}>
      <Rectangle fill="black" opacity={.001} frame={frame}/>
    </Link>:null}
  </ZStack>
}
