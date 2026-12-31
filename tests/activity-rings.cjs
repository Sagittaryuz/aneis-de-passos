const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const ts=require('typescript')
const directory=path.join(__dirname,'..')
const files=Object.fromEntries(['activity.ts','view.tsx','widget.tsx','index.tsx','background.ts','cache.ts'].map(n=>[n,fs.readFileSync(path.join(directory,n),'utf8')]))
function run(host={}){
 const events=[],modules={}
 const sdk={Canvas:'Canvas',Image:'Image',ZStack:'ZStack',Rectangle:'Rectangle',Text:'Text',Link:'Link',Button:'Button',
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
 const friday=(day,hour,minute=0)=>new Date(2026,11,day,hour,minute)
 const night={value:3,startDate:friday(24,23,30),endDate:friday(25,6,17)}
 const nap={value:1,startDate:friday(25,14),endDate:friday(25,18,12)}
 const sleepHost=run({Health:{isHealthDataAvailable:true,queryCategorySamples:async()=>[
   night,nap,
   {value:4,startDate:friday(25,14,30),endDate:friday(25,15)},
   {value:2,startDate:friday(25,16),endDate:friday(25,16,10)}
 ]}})
 const sleepModel=sleepHost.load('activity.ts')
 const morning=await sleepModel.readToday(friday(25,9))
 assert.equal(sleepModel.duration(morning.today.values[2]),'6h47')
 const evening=await sleepModel.readToday(friday(25,20,17))
 assert.equal(sleepModel.duration(evening.today.values[2]),'10h49')
 assert.equal(evening.week[4].values[2],null,'overnight session belongs to its wake date')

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
   segment(3,at(21,13),at(21,13,30)), // nap adds to the total for the day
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
 assert.equal(v.steps,7542);assert.equal(String(v.today.values),'400,7542,480')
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
   segment(3,at(22,4),at(22,9,46))
 ]
 const splitHost=run({Health:{isHealthDataAvailable:true,queryCategorySamples:async()=>splitNight}})
 const splitReport=await splitHost.load('activity.ts').readToday(at(22,13))
 assert.equal(splitReport.today.values[2],566,'a recorded long awakening keeps both sleep blocks in the same night')
 assert.equal(model.duration(splitReport.today.values[2]),'9h26')
 const untrackedHost=run({Health:{isHealthDataAvailable:true,queryCategorySamples:async()=>[segment(3,at(21,22),at(21,23,40)),...splitNight.slice(2)]}})
 const untrackedReport=await untrackedHost.load('activity.ts').readToday(at(22,13))
 assert.equal(untrackedReport.today.values[2],466,'a long untracked gap still separates sessions across dates')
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
   const node=app.events[0],root=node.type(node.props);
   assert.match(root.props.accessibilityLabel,/Passos: 2.500, Calorias: 400 kcal, Sono: 6h/);
   assert.equal(root.children[2].props.url,'scripting://Anéis de Passos');
   assert.deepEqual({...root.children[2].props.frame},size);
   const view=app.load('view'),g=view.compactLayout(width,height);
   const t=createCanvas(width,height).getContext('2d'),arcs=[],icons=[],stepGoals=[];
   const ctx=new Proxy(t,{get(target,k){
     if(k==='fillText')return (text,x,y)=>{if(text.endsWith(' PASSOS'))stepGoals.push(text);t.fillText(text,x,y)};
     if(k==='drawImage')return icon=>icons.push(icon.systemName);
     if(k==='arc')return (x,y,r,a,b)=>{arcs.push({x,y,r,a,b,color:t.strokeStyle.toUpperCase()});t.arc(x,y,r,a,b)};
     return typeof t[k]==='function'?t[k].bind(t):t[k];
   },set(target,k,value){t[k]=k==='font'?value+'px Arial':value;return true}});
   root.children[1].props.draw(ctx,size);
   assert.deepEqual(stepGoals,Array(5).fill('10.000 PASSOS'));
   assert.deepEqual(icons,['figure.walk','flame.fill','moon.fill']);
   for(const [i,color] of ['#F7114E','#A4FC00','#38E7E4'].entries()){
     const {start,sweep}=view.goalRingArc(g.diameter,i);
     const r=g.diameter*(.434-i*.10);
     assert.equal(arcs.filter(a=>a.x===width/2&&a.y===g.cy&&Math.abs(a.r-r)<1e-6&&
       a.a===start&&Math.abs(a.b-start-sweep)<1e-6).length,1);
     assert.equal(arcs.filter(a=>a.y===g.cy&&Math.abs(a.r-r)<1e-6&&a.color===color&&a.a===start&&Math.abs(a.b-start-sweep*(i+1)/4)<1e-6).length,1);
   }
 }
 let historyPage,dismissed=0,exited=0;
 const historyApp=run({sdk:{
   Navigation:{present:async({element})=>{historyPage=element},useDismiss:()=>()=>dismissed++},
   NavigationStack:'NavigationStack',List:'List',Section:'Section',Button:'Button',
   Script:{exit(){exited++}}
 }});
 historyApp.load('cache.ts').readPersistent=async()=>({data:{...v,today:v.week[5]},missing:false});
 historyApp.load('index.tsx');await new Promise(resolve=>setImmediate(resolve));
 const list=historyPage.type(historyPage.props).children[0];
 const sections=list.children[0];
 assert.equal(sections.length,6);
 assert.match(sections[0].props.header.children.join(''),/Hoje.*20/);
 assert.equal(sections[0].children[0][0].children.join(''),'Passos: sem leitura');
 assert.equal(sections[0].children[0][2].children.join(''),'Sono: 7h');
 assert.match(sections.at(-1).props.header.children.join(''),/15/);
 list.props.toolbar.cancellationAction.props.action();
 assert.equal(dismissed,1);assert.equal(exited,1);
 // Separate host invocations model opening the app and subsequent widget refreshes.
 const records=new Map(), options=[]
 const keys={get:k=>records.get(k),set(k,v,o){records.set(k,v);options.push(o);return true}}
 const seed=run({Keychain:keys}).load('cache.ts')
 const day=await seed.readPersistent(now,100,async()=>v)
 assert.equal(String(day.data.today.values),'400,7542,480')
 assert.equal(day.missing,false)
 assert.equal(options[0].synchronizable,false)
 assert.equal(options[0].accessibility,'first_unlock_this_device')
 const second=run({Keychain:keys}).load('cache.ts')
 const offline=await second.readPersistent(new Date(+now+60000),100,async()=>{throw Error('temporarily unavailable')})
 assert.equal(String(offline.data.today.values),'400,7542,480')
 assert.equal(offline.missing,true)
 assert.equal(options.length,1)
 const partial={...v,week:v.week.map((d,i)=>i===6?{...d,values:[null,7999,null]}:d)}
 const late=await second.readPersistent(new Date(+now+120000),100,async()=>partial)
 assert.equal(String(late.data.today.values),'400,7999,480')
 assert.equal(late.missing,true)
 const hang=await second.readPersistent(new Date(+now+180000),5,async()=>new Promise(()=>{}))
 assert.equal(String(hang.data.today.values),'400,7999,480')
 assert.equal(hang.missing,true)
 const zeroReport={...v,week:v.week.map((d,i)=>i===6?{...d,values:[0,0,null]}:d)}
 const reset=await second.readPersistent(new Date(+now+240000),100,async()=>zeroReport)
 assert.equal(String(reset.data.today.values),'0,0,480')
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
 for(const [w,h] of [[155,155],[164,164],[171,171],[364,170],[364,379],[720,340]]){
    const g=view.compactLayout(w,h),stroke=g.diameter*.08;
    const referenceScale=Math.min(w,h)/492;
    const sideInset=27*referenceScale,top=48*referenceScale,bottom=h-47*referenceScale;
    const horizontalGap=w/2-g.diameter*.474;
    const topGap=g.cy-g.diameter*.474-top;
    const bottomGap=bottom-g.goalCy-g.diameter*.396;
    assert(horizontalGap>=sideInset-1e-7&&topGap>=-1e-7&&bottomGap>=-1e-7);
    assert(Math.abs(topGap-bottomGap)<1e-7);
    assert(Math.abs(g.goalCy-g.cy-referenceScale)<1e-7,'the ring rises without moving the goal baseline');
    assert(Math.abs(horizontalGap-sideInset)<1e-7||Math.abs(topGap)<1e-7,'ring reaches a reference inset');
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
        const arc=view.goalRingArc(g.diameter,i),radius=g.diameter*(.434-i*.10);
        const opening=radius*Math.abs(Math.cos(arc.start))-stroke/2;
        assert(l>w/2-opening&&r<w/2+opening&&b<lastTop,'goals clear caps and adjacent rows');
        const capBottom=g.cy+Math.sin(arc.start)*radius+stroke/2;
        const capDrop=capBottom-(g.cy+radius*Math.SQRT1_2+stroke/2);
        assert(Math.abs(capDrop-[22,22,21][i]*g.diameter/(438/.948))<1e-7,
          'both caps reach the goal position measured on iPhone');
        assert(Math.abs(Math.sin(arc.start)-Math.sin(arc.start+arc.sweep))<1e-7);
        assert(Math.abs((l+r)/2-w/2)<(mode==="width"?.6:.1)*g.diameter/131,[w,h,mode,i,(l+r)/2-w/2].join(" "));
        const bottom=g.goalCy+g.diameter*(.434-i*.10)*Math.SQRT1_2+stroke/2;
        // 1.5.32, 164 pt at 3x. Project the locally measured shift onto
        // the reported iPhone ink edges, without assuming native text metrics.
        const observed=[724,699,669][i],target=[758,730,702][i];
        const scale=g.diameter/131;
        const projected=observed+3*(b-bottom)/scale;
        assert(Math.abs(projected-target)<(mode==='middle'?.05:2.5),
          [mode,w,goals[i],projected,target].join(' '));
        lastTop=t;
      });
    }
    for(const [index,radius] of [.434,.334,.234].entries())for(const width of [.01,.4,1,2,10]){
      const arc=view.goalRingArc(1,index),{start,sweep}=arc,finish=start+sweep;
      for(const extraLap of [false,true])for(let step=0;step<=100;step++){
        const fraction=step/100;
        const a=view.arcLabelPlacement(radius,.08,extraLap&&fraction>0?1:fraction,width,extraLap?fraction:0,arc);
        const half=width*a.fit/(2*radius);
        assert(a.angle-half>=start-1e-7&&a.angle+half<=finish+1e-7);
        assert(a.iconAngle>=start-1e-7&&a.iconAngle<=finish+1e-7);
        const gap=(Math.abs(a.angle-a.iconAngle)-half)*radius;
        assert(Math.abs(gap-.08*.74)<1e-7,'icon and value have the same gap on either side');
        const span=(finish-start)*fraction;
        const tip=start+span-(extraLap?Math.min(.08/(2*radius),span):0);
        const fitsInside=tip-2*half-.08*.74/radius>=start-1e-9;
        assert(Math.abs(a.iconAngle-tip)<1e-7,'the icon stays centered on the cap');
        assert.equal(a.angle<a.iconAngle,fitsInside,'the value stays behind the cap when it fits in the fill');
      }
    }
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
      ["screenshot",[49,1227,648]],
      ["ativos-margins",[279,6966,252]],
      ["sleep-1049",[49,1227,649]],
      ["just-over",[801,10001,493]],
      ["room",[1400,17500,840]],
      ["mixed",[801,17500,493]],
      ["mixed-reverse",[1400,10001,840]],
      ["next-short",[1601,20001,973]],
      ["two-laps",[1600,20000,960]],
      ["large-values",[150000,123456789,98765]],
    ]){
      const canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),glyphs=[[],[],[]],fills=[],icons=[],shadows=[];
      const reading=[[],[],[]],iconAngles=[];
      const ringArcs=model.metrics.map((_,i)=>view.goalRingArc(g.diameter,i));
      const unwrap=(y,x,start)=>(Math.atan2(y,x)-start+2*Math.PI+1e-8)%(2*Math.PI)+start-1e-8;
      const paint=new Proxy(ctx,{get(t,k){
        if(k==="drawImage")return (icon,x,y,sw,sh)=>{
          assert(x>=0&&y>=0&&x+sw<=w&&y+sh<=h);
          const i=icons.length,m=model.metrics[i],r=g.diameter*(.434-i*.10);
          if(data[m.slot]>0)assert.equal(icon.tintColor,'#101010','same cap contrast on every lap');
          assert(Math.abs(sw-stroke*.60)<1e-6);
          const dx=x+sw/2-w/2,dy=y+sh/2-g.cy;
          assert(Math.abs(Math.hypot(dx,dy)-r)<1e-6,'icon is on its own ring');
          iconAngles.push(unwrap(dy,dx,ringArcs[i].start));
          icons.push(icon.systemName);
          if(process.env.ACTIVITY_PREVIEW&&name==="ativos-margins"){
            const mark={"figure.walk":"•","flame.fill":"◆","moon.fill":"☾"}[icon.systemName];
            t.save();
            t.fillStyle=icon.tintColor;
            t.font=sw+"px sans-serif";
            t.textAlign="center";
            t.textBaseline="middle";
            t.fillText(mark,x+sw/2,y+sh/2);
            t.restore();
          }
        };
        if(k==="fillText")return (ch,x,y)=>{
          const m=t.getTransform(),xx=m.a*x+m.c*y+m.e,yy=m.b*x+m.d*y+m.f;
          const txt=t.measureText(ch),width=txt.width*Math.hypot(m.a,m.b);
          assert(xx-width/2>=0&&xx+width/2<=w&&yy>=0&&yy<=h, "glyph cropped");
          if(m.e&&/^rgba\(/.test(t.fillStyle))shadows.push(Math.hypot(x,y));
          if(ch.length===1&&m.e&&x===0&&y===0){
            const r=Math.hypot(xx-w/2,yy-g.cy),idx=Math.round((.434-r/g.diameter)/.10);
            assert(idx>=0&&idx<3&&Math.abs(r-g.diameter*(.434-idx*.10))<1e-4);
            const metric=model.metrics[idx],value=data[metric.slot];
            assert.equal(t.textAlign,'center');
            assert.equal(ch.length,1,'one curved glyph per anchor');
            const {start,sweep}=ringArcs[idx];
            const angle=unwrap(yy-g.cy,xx-w/2,start);
            const direction=Math.sign(-(yy-g.cy)*m.a+(xx-w/2)*m.b);
            assert(angle>=start-1e-6&&angle<=start+sweep+1e-6);
            assert(Math.abs((xx-w/2)*m.a+(yy-g.cy)*m.b)<1e-3,'tangent to ring');
            if(value>metric.goal)assert.equal(t.fillStyle.toUpperCase(),"#101010",'same label contrast over the colored track on every lap');
            reading[idx].push({angle,direction,half:width/(2*r)});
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
        const total=data[metric.slot],points=reading[i],iconAngle=iconAngles[i];
        const {start,sweep}=ringArcs[i];
        assert(iconAngle>=start-1e-7&&iconAngle<=start+sweep+1e-7);
        points.forEach(({angle,direction,half},j)=>{
          assert(Math.abs(angle-iconAngle)>half,'glyph clears the icon');
          if(j>0)assert((angle-points[j-1].angle)*direction>0,'glyphs follow the reading direction');
        });
        const radius=g.diameter*(.434-i*.10);
        const extra=total>metric.goal;
        const fraction=extra?((total%metric.goal)/metric.goal||1):model.progress(total,metric.goal);
        const span=sweep*fraction;
        const capCenter=start+span-(extra?Math.min(stroke/(2*radius),span):0);
        assert(Math.abs(iconAngle-capCenter)<1e-7,'all icons have the same cap alignment');
        assert(points.every(({direction})=>direction===1),'all glyphs follow the clockwise reading order');
        if(name==="filled"||(name==="screenshot"&&metric.type!=="activeEnergyBurned")){
          assert(points.every(({angle,half})=>angle-half>=start-1e-6&&angle+half<iconAngle),
            'the value stays in the fill and reads before the icon');
        }
        if(name==="tiny"||(name==="screenshot"&&metric.type==="activeEnergyBurned")){
          assert(points.every(({angle,half})=>angle-half>iconAngle),'a short fill places the value after the icon');
        }
      }
      assert.deepEqual(icons,["figure.walk","flame.fill","moon.fill"]);
      assert(shadows.length>0&&shadows.every(offset=>Math.abs(offset-stroke*.79*.046)<1e-7));
      if(name==="empty"||name==="missing")assert(fills.every(f=>f==="#FFFFFF"));
      if(process.env.ACTIVITY_PREVIEW&&name==="ativos-margins"){
        fs.writeFileSync(process.env.ACTIVITY_PREVIEW+"-"+w+"x"+h+".png",canvas.toBuffer("image/png"));
      }
    }
 }
 // R02: approved concave geometry, exact fill colors, mirrored locations,
 // independent native shortcut indices and body history without overlapping Link.
 const cornerView=run().load('view');
 const cornerPoints=Array.from(cornerView.cornerOutline());
 const axis=58.2;
 // The physical iPhone screenshot reported Ativos y=71..472 and Anéis
 // y=67..474. Project the calibrated geometric displacement onto that ink.
 const sizeRef=492,ref=cornerView.compactLayout(sizeRef,sizeRef),cornerRef=cornerView.cornerLayout(sizeRef,sizeRef);
 const oldDiameter=Math.min((492-54)/.948,(492-90)/.870);
 const oldGoalCy=(492+oldDiameter*(.474-.396))/2,oldCy=oldGoalCy-1;
 const oldScale=oldDiameter*.474/222.5;
 const minY=Math.min(...cornerPoints.map(p=>p.y));
 const oldTop=oldCy+(minY-250)*oldScale;
 const newTop=cornerRef.left.y-cornerRef.frame/2+minY*cornerRef.scale;
 const oldBottom=oldGoalCy+oldDiameter*(.434*Math.SQRT1_2+.04+34/(3*131));
 const newBottom=ref.goalCy+ref.diameter*(.434*Math.SQRT1_2+.04+34/(3*131));
 assert(Math.abs(67+newTop-oldTop-71)<.25,'projected top matches Ativos ink');
 assert(Math.abs(474+newBottom-oldBottom-472)<.35,'projected bottom matches Ativos ink');

 assert(cornerPoints.length>100);
 assert(cornerPoints.every(p=>Math.hypot(p.x-250,p.y-250)>244),'rounded tips and concave curve preserve the enlarged radial offset');
 for(const [w,h] of [[155,155],[164,164],[171,171],[364,170],[364,379],[720,340]]){
   const layout=cornerView.cornerLayout(w,h);assert(layout,'corner layout exists for every supported representative size');
   const g=cornerView.compactLayout(w,h);
   assert(Math.abs(layout.left.x+layout.right.x-w)<1e-9);
   assert.equal(layout.left.y,layout.right.y);
   assert(layout.left.x-layout.frame/2>=-.5&&layout.right.x+layout.frame/2<=w+.5);
   assert(layout.left.y-layout.frame/2>=-.5&&layout.left.y+layout.frame/2<h);
   assert(layout.frame>=44,'minimum target dimension at tested widget sizes');
   const mock=cornerView.ActivityView({data:v,width:w,height:h,link:'scripting://history',shortcutCount:2});
   assert.equal(mock.props.widgetURL,'scripting://history');
   assert.equal(mock.children[2],null,'avoid full-canvas Link over the buttons');
   for(const [i,color,symbol,label] of [[0,'#F7114E','heart.fill','Abrir Saúde'],[1,'#A4FC00','figure.run','Abrir Fitness']]){
     const node=mock.children[3+i];
     assert.equal(node.type,'Button');assert.equal(node.props.shortcutIndex,i);
     assert.equal(node.props.buttonStyle,'plain');assert.equal(node.props.accessibilityLabel,label);
     assert.equal(node.props.position.x,i?layout.right.x:layout.left.x);
     assert.equal(node.props.position.y,layout.left.y);
     const images=[],points=[],fills=[];
     const spy={save(){},restore(){},beginPath(){},moveTo(x,y){points.push({x,y})},lineTo(x,y){points.push({x,y})},closePath(){},fill(){fills.push(this.fillStyle)},drawImage(icon,x,y,w,h){images.push({icon,x,y,w,h})}};
     node.children[0].props.draw(spy,{width:layout.frame,height:layout.frame});
     assert.deepEqual(fills,[color]);assert.equal(images.length,1);assert.equal(images[0].icon.systemName,symbol);
     const s=layout.scale,img=images[0],xc=(i?160-axis:axis)*s,yc=axis*s;
     assert(Math.abs(img.x+img.w/2-xc)<1e-7&&Math.abs(img.y+img.h/2-yc)<1e-7);
     for(const p of points){
       const wx=node.props.position.x-layout.frame/2+p.x,wy=node.props.position.y-layout.frame/2+p.y;
       assert(Math.hypot(wx-w/2,wy-g.cy)>g.diameter*.474+20*s,'button does not overlap the ring and maintains offset');
     }
   }
   const unconfigured=cornerView.ActivityView({data:v,width:w,height:h,link:'scripting://history',shortcutCount:0});
   assert.equal(unconfigured.children[3].props.shortcutIndex,0);assert.equal(unconfigured.children[4].props.shortcutIndex,1);
   assert.match(unconfigured.children[3].props.accessibilityLabel,/Configurar/);
   const legacy=cornerView.ActivityView({data:v,width:w,height:h,link:'scripting://history'});
   assert.equal(legacy.children[2].type,'Link');
   assert.equal(legacy.children[3],null);assert.equal(legacy.children[4],null);
 }
 const modern=run({sdk:{Widget:{family:'systemSmall',displaySize:{width:164,height:164},shortcutCount:2,present:(node,update)=>modern.events.push({node,update})}}});
 modern.load('cache.ts').readPersistent=async()=>({data:v,missing:false});
 modern.load('widget.tsx');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(modern.events.length,1);
 const modernNode=modern.events[0].node.type(modern.events[0].node.props);
 assert.equal(modernNode.children[3].props.shortcutIndex,0);
 assert.equal(modernNode.children[4].props.shortcutIndex,1);
 assert.equal(modernNode.props.widgetURL,'scripting://Anéis de Passos');
 console.log('PASS: R02 corner shape, radial clearance, geometric icon centering, solid ring colors, 6 widget sizes, shortcut indices, legacy and history fallback.');
 console.log('PASS: weekly dates/history, sleep wake date, duplicate stages, awake exclusions, workout clipping and overlap, no step double-count, 3 metrics, real zero, privacy, midnight, history link and close action, and 6 Canvas sizes.')
})().catch(e=>{console.error(e);process.exitCode=1})
