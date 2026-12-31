import {Canvas,ZStack,Link,Rectangle,Image,Button} from "scripting"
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
type RingArc = {start:number,sweep:number}
const openRing:RingArc={start:Math.PI*.75,sweep:Math.PI*1.5};
const closedRing:RingArc={start:-Math.PI/2,sweep:Math.PI*2};
export function drawRings(ctx:any,values:Values,cx:number,cy:number,diameter:number,showIcons:boolean,dim=false,arcLabels=false,openBottom=showIcons||arcLabels,arcs?:RingArc[]){
  // Both layouts keep the same top extent; the open version trims only below.
  ctx.save();ctx.globalAlpha=dim?.44:1
  metrics.forEach((m,i)=>{
    const {start:first,sweep}=arcs?.[i]??(openBottom?openRing:closedRing);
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
// Fit all four painted corner shapes and the full ring into the same
// vertical content bounds calibrated against the 492 px Ativos screenshot.
const cornerRingRadius=222.5,cornerMargin=25,cornerDesignSize=160;
const cornerExtent=compactExtent*(250-cornerMargin)/cornerRingRadius;
export function compactLayout(w:number,h:number){
  const referenceScale=Math.min(w,h)/492,verticalInset=45*referenceScale;
  const availableWidth=w-2*27*referenceScale;
  const availableHeight=h-2*verticalInset;
  const diameter=Math.max(0,Math.min(availableWidth/(2*cornerExtent),availableHeight/(2*cornerExtent)));
  return {diameter,cy:h/2,goalCy:h/2};
}
export function goalRingArc(_diameter:number,_index:number):RingArc{
  return {...closedRing};
}
export function arcLabelPlacement(r:number,stroke:number,ratio:number,width:number,extra=0,arc=openRing){
  const {start,sweep}=arc,end=start+ratio*sweep;
  const cap=ratio>0?2*Math.asin(Math.min(1,stroke/(4*r))):0;
  const fit=Math.min(1,r*1.48/width),half=width*fit/(2*r),margin=stroke*.16/r;
  const separation=half+stroke*.58/r+margin;
  const iconAngle=extra>0?lapCapAngle(start,sweep*extra,r,stroke):end;
  // Use the filled part when it can hold the label and the icon clearance.
  // A short fill keeps the same cap alignment and uses the adjoining track.
  const insideAngle=iconAngle-separation;
  const angle=insideAngle-half>=start-1e-9?insideAngle:iconAngle+separation;
  return {angle,iconAngle,end,fit,cap};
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
export function drawArcValue(ctx:any,text:string,cx:number,cy:number,r:number,stroke:number,ratio:number,excess=0,arc=openRing){
  const chars=Array.from(text.toLocaleUpperCase("pt-BR"));
  const size=stroke*.79;
  ctx.save();ctx.font=size;ctx.textAlign="center";ctx.textBaseline="middle";
  const widths=chars.map(ch=>Math.max(.35*size,ctx.measureText(ch).width));
  const width=widths.reduce((a,b)=>a+b,0);
  const {fit,cap,end,angle,iconAngle}=arcLabelPlacement(r,stroke,ratio,width,excess,arc);
  let offset=-width*fit/2;
  for(let i=0;i<chars.length;i++){
    const char=chars[i],advance=widths[i]*fit,a=angle+(offset+advance/2)/r;
    offset+=advance;
    if(char===" ")continue;
    const half=advance/(2*r),edge=end+cap;
    const onFill=excess>0||(ratio>0&&a+half<=edge);
    const crosses=ratio>0&&a-half<edge&&!onFill;
    ctx.save();ctx.translate(cx+r*Math.cos(a),cy+r*Math.sin(a));ctx.rotate(a+Math.PI/2);ctx.scale(fit,fit);
    // One low-opacity pass, less than half a point at typical 2x2 sizes.
    ctx.fillStyle=onFill?"rgba(0,0,0,0.23)":"rgba(0,0,0,0.39)";
    ctx.fillText(char,0,size*.046);
    if(crosses){
      ctx.fillStyle="#101010";
      const outline=size*.070;
      for(const [dx,dy] of [[-outline,0],[outline,0],[0,-outline],[0,outline]])ctx.fillText(char,dx,dy);
    }
    ctx.fillStyle=onFill?"#101010":"#FFFFFF";
    boldInk(ctx,char,0,0,size);
    ctx.restore();
  }
  ctx.restore();
  return iconAngle;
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
  const arcs=metrics.map((_,i)=>goalRingArc(diameter,i));
  drawRings(ctx,data.today.values,w/2,cy,diameter,false,false,true,false,arcs);
  const inner=diameter*(outerRadius-.20-.04),rowSpacing=diameter*.056;
  metrics.forEach((m,i)=>{
    const value=data.today.values[m.slot];
    const ratio=progress(value,m.goal),r=diameter*(outerRadius-i*.10),stroke=diameter*.08;
    const goal=metricValue(m,m.goal)+(m.type==="stepCount"?" PASSOS":"");
    const arc=arcs[i],goalY=cy+(i-1)*rowSpacing,fontSize=diameter*[.044,.047,.050][i];
    const safeY=Math.abs(goalY-cy)+fontSize*.65;
    const width=2*Math.sqrt(Math.max(0,inner*inner-safeY*safeY))-diameter*.018;
    label(ctx,goal,w/2,goalY,fontSize,m.color,"center",700,width,true);
    const excess=extraLap(value,m.goal);
    const iconAngle=drawArcValue(ctx,value===null?"–":metricValue(m,value),w/2,cy,r,stroke,ratio,excess,arc);
    const side=stroke*.60;
    const x=w/2+r*Math.cos(iconAngle),y=cy+r*Math.sin(iconAngle);
    // A genuine zero has a colored starting dot; missing data stays distinct.
    if(value===0){ctx.fillStyle=m.color;ctx.beginPath();ctx.arc(x,y,stroke/2,0,2*Math.PI);ctx.fill()}
    ctx.drawImage({systemName:m.symbol,tintColor:value===null?m.color:"#101010"},x-side/2,y-side/2,side,side);
  });
}
type CornerPoint={x:number,y:number};
const cornerInnerRadius=246,cornerIconCenter=59.7,cornerIconSize=25;
const cornerTipTrim=36,cornerTipAngle=10,cornerOuterRound=98;
const cornerActions=[
  {name:"Saúde",symbol:"heart.fill",color:metrics[0].color},
  {name:"Fitness",symbol:"figure.run",color:metrics[1].color},
  {name:"Sono",symbol:"moon.fill",color:metrics[2].color},
  {name:"Metas",symbol:"target",color:"#D3D5DA"},
] as const;
const radians=(degrees:number)=>degrees*Math.PI/180;
const cornerPolar=(degrees:number):CornerPoint=>({
  x:250+cornerInnerRadius*Math.cos(radians(degrees)),
  y:250+cornerInnerRadius*Math.sin(radians(degrees))
});
function cornerQuadratic(a:CornerPoint,b:CornerPoint,c:CornerPoint,steps=25):CornerPoint[]{
  return Array.from({length:steps},(_,i)=>{
    const t=(i+1)/steps,u=1-t;
    return {x:u*u*a.x+2*u*t*b.x+t*t*c.x,y:u*u*a.y+2*u*t*b.y+t*t*c.y};
  });
}
// R02 approved mockup: 23.5 design units clear of the outer ring,
// Larger rounded tips and outer corner; the ring clearance and symmetry stay fixed.
export function cornerOutline():CornerPoint[]{
  const x=250-Math.sqrt(cornerInnerRadius**2-(250-cornerMargin)**2);
  const alpha=Math.atan2(cornerMargin-250,x-250)*180/Math.PI;
  const beta=Math.atan2(x-250,cornerMargin-250)*180/Math.PI;
  const a={x:x-cornerTipTrim,y:cornerMargin},b=cornerPolar(alpha-cornerTipAngle),c=cornerPolar(beta+cornerTipAngle),e={x:cornerMargin,y:x-cornerTipTrim};
  const curve=Array.from({length:80},(_,i)=>cornerPolar(alpha-cornerTipAngle+(beta+cornerTipAngle-(alpha-cornerTipAngle))*(i+1)/80));
  return [{x:cornerOuterRound,y:cornerMargin},a,...cornerQuadratic(a,{x,y:cornerMargin},b),...curve,
    ...cornerQuadratic(c,{x:cornerMargin,y:x},e),{x:cornerMargin,y:cornerOuterRound},
    ...cornerQuadratic({x:cornerMargin,y:cornerOuterRound},{x:cornerMargin,y:cornerMargin},{x:cornerOuterRound,y:cornerMargin})];
}
const cornerPoints=cornerOutline();
export function cornerLayout(w:number,h:number){
  const {diameter,cy}=compactLayout(w,h);
  const scale=diameter*compactExtent/cornerRingRadius;
  if(!Number.isFinite(scale)||scale<=0)return null;
  // Anchor to the ring-centered square on every widget family; never expand
  // the corners across the unused side space of wide widgets.
  const frame=cornerDesignSize*scale;
  const x=w/2-250*scale+frame/2,y=cy-250*scale+frame/2;
  const left={x,y},right={x:w-x,y},bottomLeft={x,y:h-y},bottomRight={x:w-x,y:h-y};
  if(x-frame/2<-.5||y-frame/2<-.5||right.x+frame/2>w+.5||bottomLeft.y+frame/2>h+.5)return null;
  return {frame,left,right,bottomLeft,bottomRight,scale,positions:[left,right,bottomLeft,bottomRight]};
}
export function drawCornerButton(ctx:any,size:{width:number,height:number},index:number){
  const scale=Math.min(size.width,size.height)/cornerDesignSize;
  const right=index%2===1,bottom=index>=2,config=cornerActions[index];
  const transform=(p:CornerPoint)=>({x:(right?cornerDesignSize-p.x:p.x)*scale,y:(bottom?cornerDesignSize-p.y:p.y)*scale});
  ctx.save();
  ctx.fillStyle=config.color;
  ctx.beginPath();
  cornerPoints.forEach((point,i)=>{
    const {x,y}=transform(point);
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  });
  ctx.closePath();ctx.fill();
  const icon=transform({x:cornerIconCenter,y:cornerIconCenter}),side=cornerIconSize*scale;
  ctx.drawImage({systemName:config.symbol,tintColor:"#101010"},
    icon.x-side/2,icon.y-side/2,side,side);
  ctx.restore();
}
export function ActivityView({data,width,height,link,shortcutCount}:{data:Report;width:number;height:number;link?:string;shortcutCount?:number}){
  const frame={width,height},background=marketBackground()
  const corners=typeof shortcutCount==="number"?cornerLayout(width,height):null;
  const cornerFrame=corners?{width:corners.frame,height:corners.frame}:undefined;
  const description=metrics.map(m=>m.name+": "+(data.today.values[m.slot]===null?"sem leitura":metricValue(m,data.today.values[m.slot]!))).join(", ")
  return <ZStack frame={frame} clipped widgetBackground={backgroundColor} widgetURL={corners?link:undefined} accessibilityLabel={description}>
    {background?<Image image={background} resizable renderingMode="original" frame={frame}/>:null}
    <Canvas frame={frame} opaque={false} draw={(ctx,size)=>drawCard(ctx,size.width,size.height,data)}/>
    {link&&!corners?<Link url={link} accessibilityLabel={description+". Abrir histórico da semana"} frame={frame}>
      <Rectangle fill="black" opacity={.001} frame={frame}/>
    </Link>:null}
    {corners&&cornerFrame?<Button shortcutIndex={0} buttonStyle="plain" frame={cornerFrame} position={corners.left} accessibilityLabel={(shortcutCount??0)>=1?"Abrir Saúde":"Configurar atalho Saúde"}>
      <Canvas frame={cornerFrame} opaque={false} draw={(ctx,size)=>drawCornerButton(ctx,size,0)}/>
    </Button>:null}
    {corners&&cornerFrame?<Button shortcutIndex={1} buttonStyle="plain" frame={cornerFrame} position={corners.right} accessibilityLabel={(shortcutCount??0)>=2?"Abrir Fitness":"Configurar atalho Fitness"}>
      <Canvas frame={cornerFrame} opaque={false} draw={(ctx,size)=>drawCornerButton(ctx,size,1)}/>
    </Button>:null}
    {corners&&cornerFrame?<Button shortcutIndex={2} buttonStyle="plain" frame={cornerFrame} position={corners.bottomLeft} accessibilityLabel={(shortcutCount??0)>=3?"Abrir Sono":"Configurar atalho Sono"}>
      <Canvas frame={cornerFrame} opaque={false} draw={(ctx,size)=>drawCornerButton(ctx,size,2)}/>
    </Button>:null}
    {corners&&cornerFrame?<Button shortcutIndex={3} buttonStyle="plain" frame={cornerFrame} position={corners.bottomRight} accessibilityLabel={(shortcutCount??0)>=4?"Abrir Metas":"Configurar atalho Metas"}>
      <Canvas frame={cornerFrame} opaque={false} draw={(ctx,size)=>drawCornerButton(ctx,size,3)}/>
    </Button>:null}
  </ZStack>
}
