import {Canvas,ZStack,Link,Rectangle,Image} from "scripting"
import {metrics,metricValue,progress,type Report,type Values} from "./activity"

import {assetsBackground} from "./background"

const backgroundColor="#1E1E1E"
let backgroundImage:UIImage|null|undefined
function marketBackground(){
  if(backgroundImage===undefined){try{backgroundImage=UIImage.fromBase64String(assetsBackground)||null}catch{backgroundImage=null}}
  return backgroundImage
}
// Two connected halves keep a closed mini ring when Canvas normalizes 2π to zero.
function strokeRing(ctx:any,x:number,y:number,r:number,start:number,span:number){
  ctx.beginPath()
  if(span===2*Math.PI){
    ctx.arc(x,y,r,start,start+Math.PI)
    ctx.arc(x,y,r,start+Math.PI,start+span)
  }else ctx.arc(x,y,r,start,start+span)
  ctx.stroke()
}
function extraLap(value:number|null,goal:number){
  if(value===null||value<=goal)return 0
  return (value%goal)/goal||1
}
function lapCapAngle(start:number,span:number,r:number,stroke:number){
  return start+span-Math.min(stroke/(2*r),span)
}
function drawLapContact(ctx:any,cx:number,cy:number,r:number,stroke:number,start:number,span:number){
  // The complete ring already supplies the exact lap color. Trace only
  // the contact shadow, starting at the measured rounded tip.
  const half=stroke/2,base=lapCapAngle(start,span,r,stroke),cap=start+span-base
  const layers=stroke<4?4:9,steps=stroke<4?8:16
  const edge=Array.from({length:steps+1},(_,i)=>{
    const t=Math.PI*i/steps,bulge=Math.sin(t)
    return {radius:r+half*.98*Math.cos(t),angle:base+cap*bulge,bulge}
  })
  // Light stays behind the tip. The base darkens ~40% at contact
  // and returns to the base color a quarter stroke ahead.
  const lights=layers===4?1:3
  for(let layer=-lights;layer<=layers;layer++){
    if(layer===0)continue
    const reach=layer<0 ? cap*layer/lights : .5*half/r*(.25+.75*layer/layers)
    ctx.fillStyle=layer<0
      ? (lights===1?"rgba(255,255,255,0.12)":"rgba(255,255,255,0.043)")
      : (layers===4?"rgba(0,0,0,0.12)":"rgba(0,0,0,0.056)")
    ctx.beginPath()
    for(let i=0;i<=steps;i++){
      const {radius,angle}=edge[i]
      const x=cx+radius*Math.cos(angle),y=cy+radius*Math.sin(angle)
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)
    }
    for(let i=steps-1;i>0;i--){
      const {radius,angle,bulge}=edge[i],a=angle+reach*bulge
      ctx.lineTo(cx+radius*Math.cos(a),cy+radius*Math.sin(a))
    }
    ctx.closePath();ctx.fill()
  }
}
export function drawRings(ctx:any,values:Values,cx:number,cy:number,diameter:number,showIcons:boolean,dim=false,arcLabels=false,openBottom=showIcons||arcLabels){
  // Both layouts keep the same top extent; the open version trims only below.
  const first=openBottom?Math.PI*.75:-Math.PI/2,sweep=openBottom?Math.PI*1.5:Math.PI*2;
  ctx.save();ctx.globalAlpha=dim?.44:1
  metrics.forEach((m,i)=>{
    const radius=diameter*(outerRadius-i*(arcLabels?.10:.126)),stroke=diameter*(arcLabels?.08:ringHalfStroke*2)
    const ratio=progress(values[m.slot],m.goal)
    ctx.lineWidth=stroke;ctx.lineCap="round";ctx.strokeStyle=m.track
    strokeRing(ctx,cx,cy,radius,first,sweep)
    if(values[m.slot]===null||(!showIcons&&ratio<=0))return
    ctx.strokeStyle=m.color
    if(ratio>0)strokeRing(ctx,cx,cy,radius,first,ratio*sweep)
    const x=cx+radius*Math.cos(first),y=cy+radius*Math.sin(first)
    ctx.fillStyle=m.color;ctx.beginPath();ctx.arc(x,y,stroke/2,0,2*Math.PI);ctx.fill()
    const extra=extraLap(values[m.slot],m.goal)
    if(extra>0)drawLapContact(ctx,cx,cy,radius,stroke,first,sweep*extra)
    if(showIcons){
      const side=stroke*.65
      ctx.drawImage({systemName:m.symbol,tintColor:"white"},x-side/2,y-side/2,side,side)
    }
  })
  ctx.restore()
}
const outerRadius=.434, ringHalfStroke=.053;
const compactExtent=outerRadius+.04;
const bottomExtent=.396; // Outer cap plus room for the steps goal below it.
export function compactLayout(w:number,h:number){
  const sideInset=6;
  const verticalScale=Math.max(0,(h-16)/146);
  const top=w<=200?8+5*verticalScale:12.5;
  const bottom=w<=200?8+141*verticalScale:h-12;
  const diameter=Math.max(0,Math.min((w-2*sideInset)/(2*compactExtent),(bottom-top)/(compactExtent+bottomExtent)));
  const cy=(top+bottom+diameter*(compactExtent-bottomExtent))/2;
  return {diameter,cy};
}
// Scale the tested goal offsets from the previous 164-point layout.
const goalDropPixels={stepCount:16,activeEnergyBurned:13,sleepAnalysis:15} as const;
const referenceDiameter=131;
export function arcLabelPlacement(r:number,stroke:number,ratio:number,width:number,extra=0){
  const start=Math.PI*.75,sweep=Math.PI*1.5,finish=start+sweep,end=start+ratio*sweep;
  const cap=ratio>0?2*Math.asin(Math.min(1,stroke/(4*r))):0;
  const fit=Math.min(1,r*1.48/width),half=width*fit/(2*r),margin=stroke*.16/r;
  const separation=half+stroke*.58/r+margin;
  if(extra>0){
    const iconAngle=lapCapAngle(start,sweep*extra,r,stroke);
    const before=iconAngle-separation,after=iconAngle+separation;
    // Keep the icon on the cap. Use the adjoining track when the new lap
    // is too short to fit the value on the side toward the start.
    const beforeFits=before-half>=start,afterFits=after+half<=finish;
    const direction=beforeFits&&(!afterFits||Math.sin(before)>0)?-1:1;
    return {angle:iconAngle+direction*separation,iconAngle,direction,end,fit,cap};
  }
  // The baseline reads in opposite directions above and below the center.
  // Place the icon at the leading edge of that baseline in each region.
  const regions=[
    {from:start,to:Math.PI,direction:-1},
    {from:Math.PI,to:2*Math.PI,direction:1},
    {from:2*Math.PI,to:finish,direction:-1}
  ];
  const candidates=regions.flatMap(({from,to,direction})=>{
    const min=Math.max(from,start+(direction===1?separation:half));
    const max=Math.min(to,finish-(direction===1?half:separation));
    if(min>max)return [];
    const angle=Math.min(max,Math.max(min,end+direction*separation));
    return [{angle,iconAngle:angle-direction*separation,direction}];
  });
  const placement=candidates.reduce((best,next)=>
    Math.abs(next.iconAngle-end)<Math.abs(best.iconAngle-end)?next:best);
  return {...placement,end,fit,cap};
}
// Scripting's Canvas takes a numeric system font. A very short
// same-color pass adds visual weight without moving the measured glyph.
const boldOffset=.039;
function boldInk(ctx:any,t:string,x:number,y:number,size:number){
  const d=size*boldOffset;
  ctx.fillText(t,x-d,y);ctx.fillText(t,x+d,y);
  ctx.fillText(t,x,y-d);ctx.fillText(t,x,y+d);
  ctx.fillText(t,x,y);
}
export function drawArcValue(ctx:any,text:string,cx:number,cy:number,r:number,stroke:number,ratio:number,excess=0){
  const chars=Array.from(text.toLocaleUpperCase("pt-BR"));
  const size=stroke*.79;
  ctx.save();ctx.font=size;ctx.textAlign="center";ctx.textBaseline="middle";
  const widths=chars.map(ch=>Math.max(.35*size,ctx.measureText(ch).width));
  const width=widths.reduce((a,b)=>a+b,0);
  const {fit,cap,end,angle,iconAngle,direction}=arcLabelPlacement(r,stroke,ratio,width,excess);
  let offset=-width*fit/2;
  for(let i=0;i<chars.length;i++){
    const char=chars[i],advance=widths[i]*fit,a=angle+direction*(offset+advance/2)/r;
    offset+=advance;
    if(char===" ")continue;
    const half=advance/(2*r),edge=end+cap;
    const onFill=excess>0||(ratio>0&&a+half<=edge);
    const crosses=ratio>0&&a-half<edge&&!onFill;
    ctx.save();ctx.translate(cx+r*Math.cos(a),cy+r*Math.sin(a));ctx.rotate(a+direction*Math.PI/2);ctx.scale(fit,fit);
    // One low-opacity pass, less than half a point at typical 2x2 sizes.
    ctx.fillStyle=onFill?"rgba(0,0,0,0.23)":"rgba(0,0,0,0.39)";
    ctx.fillText(char,0,size*.046);
    const dark=excess>0;
    if(crosses||dark){
      ctx.fillStyle="#101010";
      const outline=size*(dark?.10:.070);
      for(const [dx,dy] of [[-outline,0],[outline,0],[0,-outline],[0,outline]])ctx.fillText(char,dx,dy);
    }
    ctx.fillStyle=onFill&&!dark?"#101010":"#FFFFFF";
    boldInk(ctx,char,0,0,size);
    ctx.restore();
  }
  ctx.restore();
  return {iconAngle,iconOnFill:ratio>0&&iconAngle<=end};
}
// The iOS bridge accepts a number for system font size. A CSS font
// shorthand silently fell back to the same font size on the iPhone.
function label(ctx:any,t:string,x:number,y:number,size:number,color:string,align="left",weight=400,maxWidth=Infinity,centerInk:boolean|"bottom"=false){
  t=t.toLocaleUpperCase("pt-BR")
  ctx.save()
  ctx.font=size
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle"
  const measured=ctx.measureText(t)
  const width=Number.isFinite(measured.width)&&measured.width>0?measured.width:size*.60*t.length
  const height=measured.actualBoundingBoxAscent+measured.actualBoundingBoxDescent
  const fit=Math.min(1,maxWidth/width,Number.isFinite(height)&&height>size?size/height:1)
  if(centerInk){
    const dx=(measured.actualBoundingBoxLeft-measured.actualBoundingBoxRight)/2
    const dy=(measured.actualBoundingBoxAscent-measured.actualBoundingBoxDescent)/2
    // Some Canvas hosts report only advance or alphabetic bounds for middle.
    x+=fit*(Number.isFinite(dx)&&Math.abs(dx)<size*.2?dx:t==="D"?size*.023:0)
    const middle=Number.isFinite(dy)&&height>0&&Math.abs(dy)<size*.2;
    if(centerInk==="bottom"){
      // UIKit can return alphabetic bounds even when SwiftUI draws at the middle anchor.
      const baseline=(measured.fontBoundingBoxAscent-measured.fontBoundingBoxDescent)/2;
      const descent=measured.actualBoundingBoxDescent;
      // Width-only hosts: approximate the lower ink of uppercase goals.
      const lower=middle?descent:height>0&&Number.isFinite(baseline)?baseline+descent:size*.30;
      y-=fit*(lower+(weight>=700?size*boldOffset:0));
    }else y+=fit*(middle?dy:-size*.046)
  }
  if(fit<1){
    ctx.translate(x,y)
    ctx.scale(fit,fit)
    if(weight>=700)boldInk(ctx,t,0,0,size);else ctx.fillText(t,0,0)
  }else if(weight>=700)boldInk(ctx,t,x,y,size);else ctx.fillText(t,x,y)
  ctx.restore()
  return width*fit
}
export function drawCard(ctx:any,w:number,h:number,data:Report){
  const {diameter,cy}=compactLayout(w,h);
  if(diameter<=0)return;
  const s=diameter/referenceDiameter;
  drawRings(ctx,data.today.values,w/2,cy,diameter,false,false,true);
  // The three pairs of round caps share the same 45-degree diagonal.
  const goalWidth=2*diameter*((outerRadius-.20)*Math.SQRT1_2-.04)-3*s;
  metrics.forEach((m,i)=>{
    const value=data.today.values[m.slot];
    const ratio=progress(value,m.goal),r=diameter*(outerRadius-i*.10),stroke=diameter*.08;
    const steps=m.type==="stepCount";
    const goal=metricValue(m,m.goal)+(steps?" PASSOS":"");
    const width=steps?2*r*Math.SQRT1_2-stroke-3*s:goalWidth;
    const drop=goalDropPixels[m.type]*diameter/(3*referenceDiameter);
    label(ctx,goal,w/2,cy+r*Math.SQRT1_2+stroke/2+drop,diameter*.055,m.color,"center",700,width,"bottom");
    const excess=extraLap(value,m.goal);
    const {iconAngle,iconOnFill}=drawArcValue(ctx,value===null?"–":metricValue(m,value),w/2,cy,r,stroke,ratio,excess);
    const side=stroke*.60;
    const x=w/2+r*Math.cos(iconAngle),y=cy+r*Math.sin(iconAngle);
    ctx.drawImage({systemName:m.symbol,tintColor:excess>0?"#FFFFFF":iconOnFill?"#101010":m.color},x-side/2,y-side/2,side,side);
  });
}
export function ActivityView({data,width,height,link}:{data:Report;width:number;height:number;link?:string}){
  const frame={width,height},background=marketBackground()
  const description=metrics.map(m=>m.name+": "+(data.today.values[m.slot]===null?"sem leitura":metricValue(m,data.today.values[m.slot]!))).join(", ")
  return <ZStack frame={frame} clipped widgetBackground={backgroundColor} accessibilityLabel={description}>
    {background?<Image image={background} resizable renderingMode="original" frame={frame}/>:null}
    <Canvas frame={frame} opaque={false} draw={(ctx,size)=>drawCard(ctx,size.width,size.height,data)}/>
    {link?<Link url={link} accessibilityLabel={description+". Abrir histórico da semana"} frame={frame}>
      <Rectangle fill="black" opacity={.001} frame={frame}/>
    </Link>:null}
  </ZStack>
}
