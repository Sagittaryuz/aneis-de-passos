const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const ts=require('typescript')
const directory=path.join(__dirname,'..')
const files=Object.fromEntries(['activity.ts','view.tsx','widget.tsx','index.tsx','background.ts','cache.ts'].map(n=>[n,fs.readFileSync(path.join(directory,n),'utf8')]))
function run(host={}){
 const events=[],modules={}
 const sdk={Canvas:'Canvas',Image:'Image',ZStack:'ZStack',Rectangle:'Rectangle',Text:'Text',Link:'Link',
  Widget:{family:'systemSmall',displaySize:{width:160,height:160},present:(node,update)=>events.push({node,update}),reloadAll(){}},
  Script:{name:'Anéis de Passos',createRunSingleURLScheme:n=>'scripting://'+n,exit(){}},...host.sdk}
 const context={Date,Intl,console,setTimeout,clearTimeout,Keychain:host.Keychain,UIImage:{fromBase64String(s){assert.equal(require('node:crypto').createHash('sha256').update(Buffer.from(s,'base64')).digest('hex'),'5d0fc7f05533af6534525cf8f86484028614a01587b717fa7d99836b9c00c094');return {type:'background'}}},Health:host.Health,HealthUnit:host.HealthUnit,DateComponents:host.DateComponents,Dialog:host.Dialog??{alert:async()=>{}},
  createElement:(type,props,...children)=>({type,props,children})}
 function load(name){
  if(name==='scripting')return sdk
  name=name.replace(/^\.\//,'');if(!/\.tsx?$/.test(name))name+=name==='view'?'.tsx':'.ts'
  if(modules[name])return modules[name].exports
  const module=modules[name]={exports:{}}
  const c={...context,exports:module.exports,module,require:load}
  const result=ts.transpileModule(files[name],{fileName:name,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'createElement'}})
  assert(!result.diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error),name)
  vm.runInNewContext(result.outputText,c,{filename:name})
  return module.exports
 }
 return {load,events}
}
(async()=>{
 const now=new Date(2026,10,21,18,42),queries=[]
 const samples={stepCount:['count',7542],activeEnergyBurned:['kcal',310]}
 const at=(d,h,m=0)=>new Date(2026,10,d,h,m)
 const segment=(value,startDate,endDate)=>({value,startDate,endDate})
 const nights=[
   segment(3,at(19,23),at(20,6)), // 7 h on Friday
   segment(0,at(20,21),at(21,8)), // time in bed does not count
   segment(3,at(20,23),at(21,3)),
   segment(4,at(21,3),at(21,5)),
   segment(5,at(21,5,15),at(21,6,45)),
   segment(1,at(20,23),at(21,6,45)), // overlapping source is not double-counted
   segment(2,at(21,5),at(21,5,15)), // wake gap, not counted even with generic overlap
   segment(3,at(21,13),at(21,13,30)), // nap does not replace longest session
   segment(4,at(21,19),at(21,22)), // future
   segment(5,at(21,10),at(21,9)), // invalid range
 ]
 const real=run({Health:{isHealthDataAvailable:true,queryStatistics:async(type,options)=>{
   queries.push({type,options});const [unit,full]=samples[type],value=+options.startDate===+at(21,8)?1542:full;return {sumQuantity(u){assert.equal(u,unit);return value}}
 },queryCategorySamples:async(type,{startDate,endDate})=>{
   assert.equal(type,'sleepAnalysis')
   if(+endDate===+now)assert.equal(+startDate,+new Date(2026,10,14))
   return nights
 },queryWorkouts:async({startDate,endDate,requestPermissions})=>{
   assert.equal(startDate.getDay(),0);assert.equal(String(requestPermissions),'activeEnergyBurned')
   if(+endDate!==+now)return []
   const w=(d,h,kcal)=>({startDate:at(d,h),endDate:at(d,h+1),allStatistics:{activeEnergyBurned:{sumQuantity:u=>(assert.equal(u,'kcal'),kcal)}}})
   return [w(20,8,150),w(21,8,160),w(22,8,500)]
 }},HealthUnit:{count:()=> 'count',kilocalorie:()=> 'kcal',minute:()=> 'min'},DateComponents:{fromDate:d=>d}})
 const model=real.load('activity.ts'),v=await model.readToday(now)
 assert.equal(v.week.length,7);assert.equal(v.week[0].date.getDate(),15);assert.equal(v.week[6].date.getDate(),21)
 assert.equal(v.steps,7542);assert.equal(String(v.today.values),'400,7542,450')
 assert.equal(String(v.week[5].values),'150,,420');assert(v.week[1].values.every(x=>x===null))
 assert.equal(queries.length,2)
 assert.deepEqual(queries.map(q=>[q.type,+q.options.startDate,+q.options.endDate,q.options.statisticsOptions]),[['stepCount',+at(21,0),+now,'cumulativeSum'],['stepCount',+at(21,8),+at(21,9),'cumulativeSum']])
 assert.equal(model.progress(7,6),1);assert.equal(model.progress(null,90),0)
 assert.equal(+model.nextRefresh(new Date(2026,11,7,23,55),false),+new Date(2026,11,8))
 const fallback=await model.assemble({stat:async type=>type==='stepCount'?0:type==='appleExerciseTime'?40:Promise.reject(Error('Permission')),summaries:async()=>{throw Error('Unavailable')}},new Date(2026,11,7,16))
 assert.equal(fallback.steps,0);assert.equal(String(fallback.today.values),'0,0,')
 assert(fallback.week[0].values.every(x=>x===null));assert(fallback.week[6].values.every(x=>x===null))
 const loss=run({Health:{isHealthDataAvailable:true,queryStatistics:async(type)=>({sumQuantity:()=>({stepCount:4704,activeEnergyBurned:289}[type])}),queryActivitySummaries:async()=>[],queryCategorySamples:async(type,{startDate,endDate})=>{
   assert.equal(type,'sleepAnalysis');throw Error('Sleep not authorized')
 }},HealthUnit:{count:()=>1,kilocalorie:()=>1,minute:()=>1},DateComponents:{fromDate:d=>d}})
 const recovered=await loss.load('activity.ts').readToday(now);assert.equal(recovered.steps,4704);assert.equal(String(recovered.today.values),'188.16,4704,');assert.equal(recovered.week[5].values[2],null);assert.equal(recovered.week[4].values[2],null)
 let prompt=0,reads=0,alerts=[]
 const ungranted=run({Health:{isHealthDataAvailable:true,queryStatistics:async()=>{reads++}},sdk:{Script:{requestAccess:async p=>{assert.equal(String(p),'health');prompt++;return []},exit(){}}},Dialog:{alert:async m=>alerts.push(m)}})
 ungranted.load('index.tsx');await new Promise(resolve=>setImmediate(resolve));assert.equal(prompt,1);assert.equal(reads,0);assert.match(alerts[0].message,/liberou/)
 class Components {constructor(fields){Object.assign(this,fields)} static fromDate(d){return d}}
 const buckets=[]
 const historical=run({DateComponents:Components,HealthUnit:{kilocalorie:()=>"kcal",minute:()=>"min",count:()=>"count"},Health:{isHealthDataAvailable:true,
   queryStatistics:async(type)=>({sumQuantity:()=>type==="stepCount"?100:33}),
   queryStatisticsCollection:async(type,opts)=>{
     buckets.push(type);assert.equal(opts.intervalComponents.day,1);assert.equal(+opts.anchorDate,+new Date(2026,10,15));assert.equal(+opts.endDate,+new Date(2026,10,19));
     return {statisticsFor(date){assert(date<opts.endDate);assert.equal(date.getHours(),12);return {sumQuantity(unit){
       assert.equal(unit,type==="stepCount"?"count":"kcal");
       return date.getDate()===15?(unit==="kcal"?101:0):date.getDate()===17?4:null
     }}}}
   }
 }})
 const history=await historical.load("activity.ts").readToday(new Date(2026,10,19,15))
 assert.equal(String(history.week[0].values),"0,0,");assert.equal(String(history.week[2].values),"0.16,4,");
 assert(history.week[1].values.every(x=>x===null));assert(history.week[5].values.every(x=>x===null));
 assert.equal(String(history.today.values),"4,100,");assert.equal(buckets.length,1);
 await historical.load("activity.ts").readToday(new Date(2026,10,15,15));assert.equal(buckets.length,1);
 const sunday=await model.assemble({stat:async()=>10,summaries:async()=>[],sleep:async(start,end)=>{
   assert.equal(+start,+at(21,0));assert.equal(+end,+at(22,10))
   return [{startDate:at(21,22),endDate:at(22,6),state:'asleep'}]
 }},at(22,10))
 assert.equal(sunday.week[0].values[2],480)
 assert.equal(sunday.week[1].values[2],null)
 const splitNight=[
   segment(3,at(21,22,30),at(22,0,10)),
   segment(2,at(22,0,10),at(22,2)),
   segment(5,at(22,2),at(22,4)),
   segment(3,at(22,4),at(22,9,46)),
   segment(3,at(22,11,30),at(22,12))
 ]
 const splitHost=run({Health:{isHealthDataAvailable:true,queryCategorySamples:async()=>splitNight}})
 const splitReport=await splitHost.load('activity.ts').readToday(at(22,13))
 assert.equal(splitReport.today.values[2],566,'a recorded long awakening keeps both sleep blocks in the same night')
 assert.equal(model.duration(splitReport.today.values[2]),'9h26')
 const untrackedHost=run({Health:{isHealthDataAvailable:true,queryCategorySamples:async()=>splitNight.filter(record=>record.value!==2)}})
 const untrackedReport=await untrackedHost.load('activity.ts').readToday(at(22,13))
 assert.equal(untrackedReport.today.values[2],466,'a long untracked gap still separates sessions')
 const onlyAwake=model.sleepByWakeDay([{startDate:at(21,4),endDate:at(21,5),state:'awake'}],now)
 assert.equal(onlyAwake.size,0)
 assert.equal(model.duration(479.6),'8h');assert.equal(model.duration(432),'7h12')
 assert.equal(model.pillValue(model.metrics[2],null),'\u2013 / 8h')
 const zero=await model.assemble({stat:async()=>0,summaries:async()=>[{date:new Date(2026,10,21),values:[0,0,0]}]},now)
 assert.equal(String(zero.today.values),'0,0,')
 // Cross-midnight clipping, duplicate duration/energy and no read access.
 const w=(startDate,endDate,kcal)=>({startDate,endDate,kcal})
 const seen=[]
 const spanRead={stat:async(type,start,end)=>{seen.push([type,+start,+end]);return type==="stepCount"?250:130}}
 assert.equal(await model.dayCalories(spanRead,1000,[w(at(20,23),at(21,1),120),w(at(21,0,30),at(21,1),90)],at(21,0),at(21,2)),160)
 assert.deepEqual(seen,[["activeEnergyBurned",+at(21,0),+at(21,1)],["stepCount",+at(21,0),+at(21,1)]])
 assert.equal(await model.dayCalories({stat:async()=>{throw Error('Denied')}},1000,[w(at(21,8),at(21,9),160)],at(21,0),now),40)
 assert.equal(await model.dayCalories({stat:async()=>null},1000,[w(at(21,8),at(21,9),null)],at(21,0),now),40)
 assert.equal(await model.dayCalories({stat:async()=>null},null,[w(at(21,8),at(21,9),160)],at(21,0),now),160)
 assert.equal(await model.dayCalories({stat:async()=>null},null,[w(at(21,8),at(21,9),null)],at(21,0),now),null)
 assert.equal(await model.dayCalories({stat:async()=>null},1000,[w(at(20,23),at(21,1),120)],at(21,0),now),100)
 const noHealth=run();assert((await noHealth.load('activity.ts').readToday(now)).today.values.every(x=>x===null))
 real.load('widget.tsx');await new Promise(resolve=>setImmediate(resolve));assert.equal(real.events.length,1)
 assert.equal(real.events[0].update.policy,'after');assert(real.events[0].node.props.link.includes('Anéis'))
 const painted=real.events[0].node.type(real.events[0].node.props);assert.equal(painted.props.widgetBackground,'#1E1E1E');assert.equal(painted.children[0].type,'Image');assert.equal(painted.children[1].props.opaque,false)
 const crossing=model.weekDates(new Date(2026,0,1));assert.equal(crossing[0].getDay(),0);assert.equal(crossing[0].getFullYear(),2025);assert.equal(crossing[6].getDay(),6);
 assert.equal(String(model.metrics.map(m=>m.type)),'stepCount,activeEnergyBurned,sleepAnalysis')
 assert.equal(String(model.metrics.map(m=>m.color)),'#F7114E,#A4FC00,#38E7E4')

 const {createCanvas}=require('@napi-rs/canvas')
 // Exercise the actual widget entry point with distinct Health slot fractions.
 for(const [family,width,height] of [['systemSmall',155,155],['systemSmall',164,164],['systemMedium',364,170],['systemLarge',364,379],['systemExtraLarge',720,340]]){
   const size={width,height},app=run({sdk:{Widget:{family,displaySize:size,present:node=>app.events.push(node)}}});
   const week=v.week.map(day=>({...day,values:[400,2500,360]}));
   app.load('cache.ts').readPersistent=async()=>({data:{...v,week,today:week[3]},missing:false});
   app.load('widget.tsx');await new Promise(resolve=>setImmediate(resolve));
   const node=app.events[0],root=node.type(node.props),small=family==='systemSmall';
   assert.match(root.props.accessibilityLabel,/Passos: 2.500, Calorias: 400 kcal, Sono: 6h/);
   const view=app.load('view'),g=small?view.compactLayout(width,height):view.cardLayout(width,height);
   const t=createCanvas(width,height).getContext('2d'),arcs=[],icons=[],stepGoals=[];
   const ctx=new Proxy(t,{get(target,k){
     if(k==='fillText')return (text,x,y)=>{if(text.endsWith(' PASSOS'))stepGoals.push(text);t.fillText(text,x,y)};
     if(k==='drawImage')return icon=>icons.push(icon.systemName);
     if(k==='arc')return (x,y,r,a,b)=>{arcs.push({x,y,r,a,b,color:t.strokeStyle.toUpperCase()});t.arc(x,y,r,a,b)};
     return typeof t[k]==='function'?t[k].bind(t):t[k];
   },set(target,k,value){t[k]=k==='font'?value+'px Arial':value;return true}});
   root.children[1].props.draw(ctx,size);
   assert.deepEqual(stepGoals,small?Array(5).fill('10.000 PASSOS'):[]);
   assert.deepEqual(icons,['figure.walk','flame.fill','moon.fill']);
   const dayRadius=small?g.dayRadius:5.7*g.scale;
   assert(g.letterY+dayRadius<g.miniY-g.miniDiameter*.487);
   assert(g.miniY+g.miniDiameter*.487<g.cy-g.diameter*(small?.474:.487));
   for(const mini of [false,true]){
     const y=mini?g.miniY:g.cy,diameter=mini?g.miniDiameter:g.diameter;
     const start=Math.PI*.75,sweep=Math.PI*1.5;
     for(const [i,color] of ['#F7114E','#A4FC00','#38E7E4'].entries()){
       const r=diameter*(.434-i*(small&&!mini?.10:.126));
       const track=['#451329','#263B13','#15393C'][i];
       assert.equal(arcs.filter(a=>a.y===y&&Math.abs(a.r-r)<1e-6&&a.color===track&&a.a===start&&Math.abs(a.b-start-sweep)<1e-6).length,mini?7:1);
       const matches=arcs.filter(a=>a.y===y&&Math.abs(a.r-r)<1e-6&&a.color===color&&a.a===start&&Math.abs(a.b-start-sweep*(i+1)/4)<1e-6);
       assert.equal(matches.length,mini?7:1);
     }
   }
 }
 // Separate host invocations model opening the app and subsequent widget refreshes.
 const records=new Map(), options=[]
 const keys={get:k=>records.get(k),set(k,v,o){records.set(k,v);options.push(o);return true}}
 const seed=run({Keychain:keys}).load('cache.ts')
 const day=await seed.readPersistent(now,100,async()=>v)
 assert.equal(String(day.data.today.values),'400,7542,450')
 assert.equal(day.missing,false)
 assert.equal(options[0].synchronizable,false)
 assert.equal(options[0].accessibility,'first_unlock_this_device')
 const second=run({Keychain:keys}).load('cache.ts')
 const offline=await second.readPersistent(new Date(+now+60000),100,async()=>{throw Error('temporarily unavailable')})
 assert.equal(String(offline.data.today.values),'400,7542,450')
 assert.equal(offline.missing,true)
 assert.equal(options.length,1)
 const partial={...v,week:v.week.map((d,i)=>i===6?{...d,values:[null,7999,null]}:d)}
 const late=await second.readPersistent(new Date(+now+120000),100,async()=>partial)
 assert.equal(String(late.data.today.values),'400,7999,450')
 assert.equal(late.missing,true)
 const hang=await second.readPersistent(new Date(+now+180000),5,async()=>new Promise(()=>{}))
 assert.equal(String(hang.data.today.values),'400,7999,450')
 assert.equal(hang.missing,true)
 const zeroReport={...v,week:v.week.map((d,i)=>i===6?{...d,values:[0,0,null]}:d)}
 const reset=await second.readPersistent(new Date(+now+240000),100,async()=>zeroReport)
 assert.equal(String(reset.data.today.values),'0,0,450')
 const noCarry=await second.readPersistent(new Date(2026,10,22,0,1),100,async()=>{throw Error('locked')})
 assert.equal(String(noCarry.data.today.values),',,')
 const expiry=await second.readPersistent(new Date(2026,10,30,12),100,async()=>{throw Error('locked')})
 assert.equal(String(expiry.data.today.values),',,')
 assert.equal(+model.nextRefresh(now,true),+now+10*60000)
 assert.equal(+model.nextRefresh(now,false),+now+15*60000)
 const view=real.load('view.tsx')
 for(const [diameter,icons,compact] of [[14,false,false],[108,false,true],[145,true,false]]){
  const start=icons||compact?.75*Math.PI:-Math.PI/2,sweep=icons||compact?1.5*Math.PI:2*Math.PI;
  for(const pct of [.99999,1,1.00001,493/480,1.25,2,2.25,3,3.6]){
   const values=[],symbols=[],strokes=[],tips=[];
   for(const m of model.metrics)values[m.slot]=m.goal*pct;
   let arcs,points;
   const ctx={save(){},restore(){},beginPath(){arcs=[];points=[]},closePath(){},
    drawImage(i){symbols.push(i.systemName)},arc(x,y,r,from,to){arcs.push({r,from,to})},
    moveTo(x,y){this.lineTo(x,y)},lineTo(x,y){points.push([x-100,y-100])},
    fill(){if(points.length)tips.push({points,color:this.fillStyle})},
    stroke(){strokes.push({r:arcs[0].r,from:arcs[0].from,to:arcs.at(-1).to,color:this.strokeStyle,width:this.lineWidth})}};
   view.drawRings(ctx,values,100,100,diameter,icons,false,compact);
   assert.equal(symbols.length,icons?3:0);
   assert.equal(tips.length>0,pct>1);
   model.metrics.forEach((m,i)=>{
    const r=diameter*(.434-i*(compact?.10:.126)),lines=strokes.filter(a=>a.r===r);
    assert.equal(lines.length,2);
    assert.equal(lines[1].color,m.color);
    lines.forEach((a,j)=>{
     assert.equal(a.from,start);assert(Math.abs(a.to-start-sweep*(j===1?Math.min(1,pct):1))<1e-10);
     assert.equal(a.width,diameter*(compact?.08:.106));
    });
    if(pct<=1)return;
    const half=lines[1].width/2,end=start+sweep*(pct%1||1);
    const shadows=tips.filter(({points})=>Math.abs(Math.hypot(...points[0])-r)<half);
    assert(shadows.length>1);
    for(const {points,color} of shadows){
     assert.match(color,/^rgba\((0,0,0|255,255,255),0\./);
     const edge=points.slice(0,points.length/2+1);
     const delta=edge.map(([x,y])=>Math.atan2(y*Math.cos(end)-x*Math.sin(end),x*Math.cos(end)+y*Math.sin(end)));
     assert(Math.abs(Math.max(...delta))<1e-9,'tip ends exactly at progress');
     assert(delta[0]<delta[(edge.length-1)/2]&&delta.at(-1)<0);
     for(const point of points)assert(Math.abs(Math.hypot(...point)-r)<half);
    }
   });
  }
  // Compare every changed pixel with the original full ring, including the open end.
  function pixels(fraction){
   const ctx=createCanvas(600,600).getContext('2d'),scale=600/diameter,values=[];
   ctx.scale(scale,scale);ctx.drawImage=()=>{};
   for(const m of model.metrics)values[m.slot]=fraction*m.goal;
   view.drawRings(ctx,values,diameter/2,diameter/2,diameter,icons,false,compact);
   return ctx.getImageData(0,0,600,600).data;
  }
  const base=pixels(1);
  for(const pct of [1.00001,493/480,1.125,1.75,1.999,2,2.25]){
   const data=pixels(pct),end=start+sweep*(pct%1||1),half=600*(compact?.04:.053);
   let changed=0;
   for(let k=0;k<data.length;k+=4){
    if(data[k]===base[k]&&data[k+1]===base[k+1]&&data[k+2]===base[k+2]&&data[k+3]===base[k+3])continue;
    changed++;
    assert(base[k+3]>0,'shadow outside ring');
    const x=(k/4)%600-299.5,y=Math.floor(k/2400)-299.5;
    assert(model.metrics.some((_,i)=>{
     const r=600*(.434-i*(compact?.10:.126));
     return Math.abs(Math.hypot(x,y)-r)<=half+1&&Math.hypot(x-r*Math.cos(end),y-r*Math.sin(end))<2*half;
    }),'only contact shadow changes');
   }
   assert(changed>0);
   model.metrics.forEach((m,i)=>{
    const r=600*(.434-i*(compact?.10:.126));
    const read=offset=>{
     const a=end+offset*half/r,k=4*(Math.floor(300+r*Math.cos(a))+600*Math.floor(300+r*Math.sin(a)));
     return Array.from(data.slice(k,k+3));
    };
    const rgb=m.color.slice(1).match(/../g).map(h=>parseInt(h,16));
    if(pct>=1.125)assert.deepEqual(read(-1.1),rgb,'original color behind tip');
    const sum=a=>a.reduce((x,y)=>x+y,0);
    if(pct>=493/480)assert(sum(read(-.12))>sum(rgb),'light on upper tip');
    const contact=sum(read(.1))/sum(rgb);
    assert(contact>.54&&contact<.68,'contact darkens by about 40%');
    assert(sum(read(.1))<sum(read(.35))&&sum(read(.35))<sum(rgb),'shadow fades away from tip');
    assert.deepEqual(read(.56),rgb,'base restored ahead of tip');
   });
  }
 }
 for(const [w,h] of [[155,155],[164,164],[171,171],[364,170],[364,379]])for(let day=0;day<7;day++){
  const ctx=createCanvas(w,h).getContext('2d'),fills=[],letters=[];
  const inkBounds=[];
  let arc;
  const spy=new Proxy(ctx,{get(t,k){
    if(k==='drawImage')return ()=>{};
    if(k==='arc')return (x,y,...a)=>{arc={x,y};return t.arc(x,y,...a)};
    if(k==='fill')return (...a)=>{fills.push({...arc,color:t.fillStyle.toUpperCase()});return t.fill(...a)};
    if(k==='fillText')return (text,x,y,...a)=>{
      if(/^[DSTQ]$/.test(text)){
        const m=t.getTransform(),px=m.a*x+m.e,py=m.d*y+m.f;
        // Bold glyphs are painted in several passes around one anchor.
        const {actualBoundingBoxLeft:l,actualBoundingBoxRight:r,actualBoundingBoxAscent:a,actualBoundingBoxDescent:d}=t.measureText(text);
        inkBounds.push([px-l*m.a,px+r*m.a,py-a*m.d,py+d*m.d]);
        const prev=letters.at(-1);
        if(!prev||Math.abs(prev.x-px)>w/35)letters.push({x:px,y:py,color:t.fillStyle.toUpperCase(),font:t.font});
        else assert.equal(t.fillStyle.toUpperCase(),prev.color);
      }
      return t.fillText(text,x,y,...a)
    };
    const value=t[k];return typeof value==='function'?value.bind(t):value
  },set(t,k,value){t[k]=k==='font'?value+'px Arial':value;return true}});
  view.drawCard(spy,w,h,{...v,today:v.week[day]},w>200);
  assert.equal(letters.length,7);
  assert.equal(new Set(letters.map(letter=>letter.font)).size,1);
  assert.deepEqual(letters.map(letter=>letter.color),Array(7).fill('#FFFFFF'));
  const circles=fills.filter(f=>Math.abs(f.y-letters[day].y)<3);
  assert.equal(circles.length,1);
  assert.equal(circles[0].color,'#F7114E');
  assert.equal(fills.filter(f=>Math.abs(f.y-letters[day].y)<3&&f.color==='#F7114E').length,1);
  const ink=inkBounds.slice(day*5,day*5+5);
  for(const [axis,j] of [['x',0],['y',2]]){
    const center=(Math.min(...ink.map(b=>b[j]))+Math.max(...ink.map(b=>b[j+1])))/2;
    assert(Math.abs(circles[0][axis]-center)<.01,[w,h,day,axis,center,circles[0][axis]].join(' '));
  }
 }
 for(const [w,h] of [[155,155],[164,164],[171,171],[364,170],[364,379]]){
  if(w<=200){
    const g=view.compactLayout(w,h),stroke=g.diameter*.08;
    const ativosScale=Math.min(1,(w-12)/146,(h-16)/146),ativosScaleY=(h-16)/146;
    assert.equal(g.pad,(w-146*ativosScale)/2);
    assert.equal(g.top,8+5*ativosScaleY);
    assert(g.miniY-g.letterY>=13*g.scale);
    assert.equal(g.bottom,8+141*ativosScaleY);
    assert(g.cy+g.diameter*(.434*Math.SQRT1_2+.04)<=g.bottom+1e-7);
    const extent=.434+.04,bottomExtent=.434*Math.SQRT1_2+.04;
    const before=Math.max(0,Math.min(g.contentW/(2*extent),(g.bottom-g.miniY-g.miniDiameter*.487-2.2*g.scale)/(extent+bottomExtent)));
    assert(Math.abs(g.diameter-before*.96)<1e-7);
    assert(Math.abs(g.cy-g.diameter*extent-g.miniY-g.miniDiameter*.487-2.2*g.scale)<1e-7);
    assert(Math.abs(g.letterY-g.dayRadius-g.top)<1e-7);
    const gap=g.cy-g.diameter*extent-(g.miniY+g.miniDiameter*.487);
    assert(Math.abs(gap-2.2*g.scale)<1e-7);
    const oldAvailable=g.bottom-(g.dayRadius+13.1*g.scale+g.miniDiameter*.487+2.2*g.scale)-g.top;
    assert(Math.abs(g.diameter-Math.max(0,Math.min(g.contentW/(2*extent),oldAvailable/(extent+bottomExtent)))*.96)<1e-7);
    // Measure actual bold ink, including the scale applied for long goals.
    for(const mode of ['middle','alphabetic','width'])for(const goals of [[10000,800,480],[1234567,12345,797]]){
      const size={width:w,height:h},app=run({sdk:{Widget:{family:'systemSmall',displaySize:size,present:node=>app.events.push(node)}}});
      const activity=app.load('activity');
      activity.metrics.forEach((m,i)=>m.goal=goals[i]);
      const ctx=createCanvas(w,h).getContext('2d'),bounds=[[],[],[]];
      const paint=new Proxy(ctx,{get(t,k){
        if(k==='drawImage')return ()=>{};
        if(k==='measureText'&&mode!=='middle')return text=>{
          if(mode==='width')return {width:t.measureText(text).width};
          t.save();t.textBaseline='alphabetic';const measured=t.measureText(text);t.restore();
          return measured;
        };
        if(k==='fillText')return (text,x,y)=>{
          const i=activity.metrics.findIndex(m=>activity.metricValue(m,m.goal).toUpperCase()+(m.type==='stepCount'?' PASSOS':'')===text);
          if(i>=0){
            const tr=t.getTransform(),ink=t.measureText(text);
            assert.equal(t.fillStyle.toUpperCase(),activity.metrics[i].color);
            assert.equal(tr.b,0);assert.equal(tr.c,0);
            bounds[i].push([tr.e+(x-ink.actualBoundingBoxLeft)*tr.a,tr.e+(x+ink.actualBoundingBoxRight)*tr.a,
              tr.f+(y-ink.actualBoundingBoxAscent)*tr.d,tr.f+(y+ink.actualBoundingBoxDescent)*tr.d]);
          }
          return t.fillText(text,x,y);
        };
        return typeof t[k]==='function'?t[k].bind(t):t[k];
      },set(t,k,value){t[k]=k==='font'?value+'px Arial':value;return true}});
      app.load('cache.ts').readPersistent=async()=>({data:v,missing:false});
      app.load('widget.tsx');await new Promise(resolve=>setImmediate(resolve));
      const node=app.events[0];
      node.type(node.props).children[1].props.draw(paint,size);

      let lastTop=h-5;
      bounds.forEach((passes,i)=>{
        assert.equal(passes.length,5);
        const [l,r,t,b]=[0,1,2,3].map(j=>(j%2?Math.max:Math.min)(...passes.map(p=>p[j])));
        const opening=g.diameter*((i===0?.434:.234)*Math.SQRT1_2-.04);
        assert(l>w/2-opening&&r<w/2+opening&&b<lastTop,'goals clear caps and adjacent rows');
        assert(Math.abs((l+r)/2-w/2)<(mode==="width"?.6:.1));
        const bottom=g.cy+g.diameter*(.434-i*.10)*Math.SQRT1_2+stroke/2;
        // 1.5.32, 164 pt at 3x. Project the locally measured shift onto
        // the reported iPhone ink edges, without assuming native text metrics.
        const observed=[724,699,669][i],target=[740,712,684][i];
        const scale=g.diameter/view.compactLayout(164,164).diameter;
        const projected=observed+3*(b-bottom)/scale;
        assert(Math.abs(projected-target)<(mode==='middle'?.05:2.5),
          [mode,w,goals[i],projected,target].join(' '));
        lastTop=t;
      });
    }
    const placement=[0,.05,.3,.5,.8,1].map(p=>view.arcLabelPlacement(40,11,p,31));
    assert(placement[5].angle-placement[2].angle>Math.PI*.9,"labels travel with progress");
    for(const [i,p] of [.3,.5,.8,1].entries()){
      const a=placement[i+2];
      assert(a.angle+31*a.fit/80<a.end-11*.5/40&&Math.abs(a.end-Math.PI*(.75+1.5*p))<1e-9);
    }
    assert(gap>0);
    assert(g.cy+g.diameter*(.434*Math.SQRT1_2+.04)<h-9);
    const small=view.ActivityView({data:v,width:w,height:h});
    assert.equal(small.children[2],null);assert.match(small.props.accessibilityLabel,/Passos.*Calorias.*Sono/);
    for(const [name,data] of [
      ["filled",[500,7450,420]],
      ["empty",[0,0,0]],
      ["partial",[400,5000,390]],
      ["tiny",[1,2,1]],
      ["missing",[null,null,null]],
      ["goal",[800,10000,480]],
      ["sleep-813",[46,1157,493]],
      ["sleep-926",[3,63,566]],
      ["just-over",[801,10001,493]],
      ["room",[1400,17500,840]],
      ["mixed",[801,17500,493]],
      ["mixed-reverse",[1400,10001,840]],
      ["next-short",[1601,20001,973]],
      ["two-laps",[1600,20000,960]],
      ["large-values",[150000,123456789,98765]],
    ]){
      const canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),glyphs=[[],[],[]],fills=[],icons=[],shadows=[],days=[],miniCenters=[];
      const firstInk=[Infinity,Infinity,Infinity],lastInk=[0,0,0];
      const paint=new Proxy(ctx,{get(t,k){
        if(k==="arc")return (x,y,r,from,to)=>{
          if(y===g.miniY&&from===Math.PI*.75&&Math.abs(to-from-Math.PI*1.5)<1e-7&&r===g.miniDiameter*.434)miniCenters.push(x);
          return t.arc(x,y,r,from,to);
        };
        if(k==="drawImage")return (icon,x,y,sw,sh)=>{
          assert(x>=0&&y>=0&&x+sw<=w&&y+sh<=h);
          const i=icons.length,m=model.metrics[i],r=g.diameter*(.434-i*.10);
          const extra=data[m.slot]>m.goal;
          const end=Math.PI*(.75+1.5*(extra?0:model.progress(data[m.slot],m.goal)));
          if(extra)assert.equal(icon.tintColor,'#FFFFFF');
          assert(Math.abs(sw-stroke*.60)<1e-6);
          assert(Math.abs(x+sw/2-(w/2+r*Math.cos(end)))<1e-6);
          assert(Math.abs(y+sh/2-(g.cy+r*Math.sin(end)))<1e-6);
          icons.push(icon.systemName);
        };
        if(k==="fillText")return (ch,x,y)=>{
          const m=t.getTransform(),xx=m.a*x+m.c*y+m.e,yy=m.b*x+m.d*y+m.f;
          const txt=t.measureText(ch),width=txt.width*Math.hypot(m.a,m.b);
          assert(xx-width/2>=0&&xx+width/2<=w&&yy>=0&&yy<=h, "glyph cropped");
          if(yy<=g.letterY+7.2*g.scale&&/^[DSTQ]$/.test(ch))days.push(ch);
          if(yy>g.letterY+7.2*g.scale&&m.e&&/^rgba\(/.test(t.fillStyle))shadows.push(Math.hypot(x,y));
          if(yy>g.letterY+7.2*g.scale&&ch.length===1&&m.e&&x===0&&y===0){
            const r=Math.hypot(xx-w/2,yy-g.cy),idx=Math.round((.434-r/g.diameter)/.10);
            assert(idx>=0&&idx<3&&Math.abs(r-g.diameter*(.434-idx*.10))<1e-5);
            const metric=model.metrics[idx],value=data[metric.slot];
            assert.equal(t.textAlign,'center');
            assert.equal(ch.length,1,'one curved glyph per anchor');
            if(value>metric.goal||(name==="sleep-813"&&metric.slot===0)){
              const start=Math.PI*.75;
              let a=Math.atan2(yy-g.cy,xx-w/2);
              if(a<start-.25)a+=2*Math.PI;
              const anchor=start+(value>metric.goal?0:1.5*Math.PI*value/metric.goal);
              firstInk[idx]=Math.min(firstInk[idx],(a-anchor)*r-width/2);
              lastInk[idx]=Math.max(lastInk[idx],a-start+width/(2*r));
              assert(Math.abs((xx-w/2)*m.a+(yy-g.cy)*m.b)<1e-4,'tangent to ring');
              assert.equal(t.fillStyle.toUpperCase(),"#FFFFFF");
            }
            glyphs[idx].push(ch);fills.push(t.fillStyle.toUpperCase());
          }
          return t.fillText(ch,x,y)
        };
        const val=t[k];return typeof val==="function"?val.bind(t):val;
      },set(t,k,value){t[k]=k==="font"?value+"px sans-serif":value;return true}});
      const actual={...v,today:{...v.today,values:data}};
      ctx.fillStyle="#1E1E1E";ctx.fillRect(0,0,w,h);
      view.drawCard(paint,w,h,actual,false);
      const wanted=model.metrics.map(m=>data[m.slot]===null?"–":model.metricValue(m,data[m.slot]).replace(/ /g,"").toUpperCase());
      assert.deepEqual(glyphs.map(z=>z.join("")),Array.from(wanted));
      for(const [i,metric] of model.metrics.entries()){
        const total=data[metric.slot];
        if(total<=metric.goal&&!(name==="sleep-813"&&metric.slot===0))continue;
        const radius=g.diameter*(.434-i*.10);
        const reference=view.arcLabelPlacement(radius,stroke,0,10);
        const gap=(reference.angle-reference.end)*radius-5;
        assert(Math.abs(firstInk[i]-gap)<.08*stroke,"same icon clearance as the first lap");
        assert(firstInk[i]>stroke*.30,"value clears icon");
        if(total<=metric.goal)continue;
        const span=((total%metric.goal)/metric.goal||1)*1.5*Math.PI;
        if(["sleep-813","just-over","next-short"].includes(name))assert(lastInk[i]>span);
        if(["room","two-laps"].includes(name))assert(lastInk[i]<span);
      }
      assert.deepEqual(icons,["figure.walk","flame.fill","moon.fill"]);
      assert.deepEqual(days,Array.from("DSTQQSS").flatMap(day=>Array(5).fill(day)));
      const weekX=[...new Set(miniCenters)];
      const side=Math.max(g.dayRadius,g.miniDiameter*.487)+4*g.scale;
      assert.equal(weekX.length,7);
      weekX.forEach((x,i)=>assert(Math.abs(x-(g.pad+side+i*(g.contentW-2*side)/6))<1e-6));
      assert(Math.abs((weekX[0]+weekX[6])/2-w/2)<1e-6);
      assert(shadows.length>0&&shadows.every(offset=>offset>0&&offset<.5));
      if(name==="empty"||name==="missing")assert(fills.every(f=>f==="#FFFFFF"));
      if(name==="filled")assert(fills.every(f=>f==="#101010"));
      if(process.env.ACTIVITY_PREVIEW&&w===164&&(name==="filled"||name==="empty")){
        fs.writeFileSync(process.env.ACTIVITY_PREVIEW.replace(/\\.png$/,"")+"-"+name+".png",canvas.toBuffer("image/png"));
      }
    }
    continue;
  }
  const canvas=createCanvas(w,h),ctx=canvas.getContext('2d');const drawn=[],valueColors=[],arcs=[]
  const paint=new Proxy(ctx,{get(t,k){if(k==='arc')return (x,y,r,from,to)=>{arcs.push({x,y,r,from,to});return t.arc(x,y,r,from,to)};
    if(k==='drawImage')return (m,x,y,width,height)=>{assert(x>=0&&x+width<=w&&y>=0&&y+height<=h);drawn.push(m.systemName)};
    if(k==='fillText')return (value,x,y)=>{
      assert.equal(value,value.toLocaleUpperCase("pt-BR"));
      if(value.includes("/"))valueColors.push(t.fillStyle);
      const a=t.getTransform(),xx=a.a*x+a.e,yy=a.d*y+a.f,ink=t.measureText(value),width=ink.width*a.a
      const left=t.textAlign==='center'?xx-width/2:xx
      assert(left>=-.05&&left+width<=w+.05,`text ${value} crops at ${w}x${h}`)
      if(/^[DSTQ]$/.test(value)){
        assert(width<=w*.79/7+.1||w>200,`weekday columns overlap: ${value}`)
      }
      assert(yy>=0&&yy<=h,`text ${value} outside height`)
      return t.fillText(value,x,y)
    }
    const v=t[k];return typeof v==='function'?v.bind(t):v},set(t,k,v){
      if(k==='font'){assert.equal(typeof v,'number','Scripting requires native numeric font size');t.font=v+'px sans-serif'}
      else t[k]=v;return true
    }})
  ctx.fillStyle="#1E1E1E";ctx.fillRect(0,0,w,h);
  const {Image}=require("@napi-rs/canvas");const bg=new Image();bg.src=Buffer.from(real.load("background.ts").assetsBackground,"base64");ctx.drawImage(bg,0,0,w,h);
  const geometry=view.cardLayout(w,h);
  const nominal=w<=200?146:304, heightBand=w>200&&h>240?201:146;
  const expectedWidth=nominal*Math.min(1,(w-12)/nominal,(h-16)/heightBand);
  assert.equal(geometry.contentW,expectedWidth);
  assert.equal(geometry.pad,(w-expectedWidth)/2);assert.equal(geometry.edgeY,12.5);assert.equal(geometry.edgeBottom,12);

  assert(Math.abs(geometry.pillY+23*geometry.scale-(h-12))<1e-7);
  assert(Math.abs(geometry.centers[0]-geometry.pillW/2-geometry.pad)<1e-7);
  assert(Math.abs(geometry.centers[2]+geometry.pillW/2-(w-geometry.pad))<1e-7);
  assert(geometry.diameter>Math.min(w*.39,59*h/160));
  const gapAbove=geometry.cy-geometry.diameter*geometry.ringTopExtent-geometry.weekBottom;
  const gapBelow=geometry.pillY-geometry.cy-geometry.diameter*geometry.ringBottomExtent;
  assert(gapAbove>=4*geometry.scale&&gapBelow>=4*geometry.scale);
  assert(Math.abs(gapAbove-gapBelow)<1e-7);
  const missingGeometry=view.cardLayout(w,h,w>200,w>200&&h>240,true);
  assert(Math.abs(missingGeometry.pillY+8*geometry.scale-geometry.pillY)<1e-7);
  assert.equal(missingGeometry.pad,geometry.pad);
  const textCalls=[];const record=new Proxy(paint,{get(target,key){if(key==="fillText")return (t,x,y)=>{textCalls.push(t);return target[key](t,x,y)};return target[key]},set(target,key,value){target[key]=value;return true}});
  view.drawCard(record,w,h,v,w>200);
  assert.deepEqual(textCalls.slice(0,35),Array.from("DSTQQSS").flatMap(day=>Array(5).fill(day)));
  assert.equal(textCalls.length,38);
  const mini=arcs.filter(a=>Math.abs(a.y-geometry.miniY)<1e-7);
  for(let i=0;i<7;i++){
    const x=geometry.pad+(i+.5)*geometry.contentW/7;
    assert.equal(mini.filter(a=>Math.abs(a.x-x)<1e-7&&a.from===Math.PI*.75&&Math.abs(a.to-a.from-Math.PI*1.5)<1e-7).length>=3,true);
  }
  assert.equal(arcs.filter(a=>a.y===geometry.letterY&&a.r===5.7*geometry.scale).length,1);
  assert.deepEqual(textCalls.filter(t=>t.includes("/")),["7.542/10.000","400 / 800 KCAL","7H30 / 8H"]);assert.deepEqual(drawn,['figure.walk','flame.fill','moon.fill'])
  assert.deepEqual(valueColors.map(c=>c.toUpperCase()),["#F7114E","#A4FC00","#38E7E4"])
  const overlays=view.ActivityView({data:v,width:w,height:h}).children[2]
  assert.deepEqual(Array.from(overlays,o=>o.children[0]),["PASSOS","CALORIAS","SONO"])
  for(const [i,o] of overlays.entries()){
    assert.equal(o.props.fontWeight,"bold");assert.equal(o.props.foregroundStyle,"#000000")
    const {x,y}=o.props.position
    assert.equal(x,geometry.centers[i]);assert.equal(y,geometry.pillY+geometry.pillH/2)
    assert.equal(o.props.frame.height,geometry.pillH)
    const pixel=Array.from(ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data)
    const hex="#"+pixel.slice(0,3).map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase()
    assert.equal(hex,model.metrics[i].color)
    ctx.font="bold "+o.props.font+"px sans-serif";ctx.fillStyle="#000000"
    ctx.textAlign="center";ctx.textBaseline="middle"
    assert(ctx.measureText(o.children[0]).width<=o.props.frame.width)
    ctx.fillText(o.children[0],x,y)
  }
  if(process.env.ACTIVITY_PREVIEW&&w===155&&h===155)fs.writeFileSync(process.env.ACTIVITY_PREVIEW,canvas.toBuffer('image/png'))
  ctx.clearRect(0,0,w,h);view.drawCard(paint,w,h,fallback,w>200)
 }
 console.log('PASS: weekly dates/history, sleep wake date, duplicate stages, awake exclusions, workout clipping and overlap, no step double-count, 3 metrics, real zero, privacy, midnight, and 5 Canvas sizes.')
})().catch(e=>{console.error(e);process.exitCode=1})
