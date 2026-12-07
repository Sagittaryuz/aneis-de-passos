const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const ts=require('typescript');
const directory=path.join(__dirname,'..');
const files=Object.fromEntries(['activity.ts','view.tsx','widget.tsx','index.tsx'].map(n=>[n,fs.readFileSync(path.join(directory,n),'utf8')]));
function run(host={}){
 const ops=[],events=[],modules={};
 const sdk={Canvas:'Canvas',VStack:'VStack',HStack:'HStack',Text:'Text',Link:'Link',
  Widget:{family:'systemSmall',present:(node,update)=>events.push({node,update}),reloadAll(){}},
  Script:{name:'Anéis de Passos',createRunSingleURLScheme:n=>'scripting://'+n,exit(){}},...host.sdk};
 const context={Date,Intl,console,Health:host.Health,HealthUnit:host.HealthUnit,Dialog:{alert:async()=>{}},
  createElement:(type,props,...children)=>({type,props,children})};
 function load(name){
  if(name==='scripting')return sdk;
  name=name.replace(/^\.\//,'');if(!/\.tsx?$/.test(name))name+=name==='view'?'.tsx':'.ts';
  if(modules[name])return modules[name].exports;
  const module=modules[name]={exports:{}};
  const c={...context,exports:module.exports,module,require:load};
  const result=ts.transpileModule(files[name],{fileName:name,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'createElement'}});
  assert(!result.diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error),name);
  vm.runInNewContext(result.outputText,c,{filename:name});
  return module.exports;
 }
 return {load,events,ops};
}
(async()=>{
 const sample=local=>new Date(2026,11,7,local,42);
 const now=sample(18);
 const queries=[];
 const real=run({Health:{isHealthDataAvailable:true,queryStatistics:async(type,options)=>{
   queries.push({type,options});if(type==='appleExerciseTime')return null;
   return {sumQuantity(unit){assert.equal(unit,type==='stepCount'?'count':'kcal');return type==='stepCount'?7542:286}}
 }},HealthUnit:{count:()=> 'count',kilocalorie:()=> 'kcal',minute:()=> 'min'}});
 const model=real.load('activity.ts');const values=await model.readToday(now);
 assert.equal(values.length,3);assert.equal(values[0].value,7542);assert.equal(values[1].value,286);assert.equal(values[2].value,null);
 assert.equal(queries.length,3);for(const q of queries){assert.equal(+q.options.startDate,+new Date(2026,11,7));assert.equal(+q.options.endDate,+now);assert.equal(q.options.statisticsOptions,'cumulativeSum')}
 assert.equal(model.progress(9999,8000),1);assert.equal(model.progress(null,8000),0);
 assert.equal(+model.nextRefresh(new Date(2026,11,7,23,55),false),+new Date(2026,11,8));
 const partial=await model.aggregate(async(m)=>{if(m.type==='activeEnergyBurned')throw Error('permission');return m.type==='stepCount'?0:NaN},now);
 assert.equal(partial[0].value,0);assert.equal(partial[1].value,null);assert.equal(partial[2].value,null);
 const noHealth=run();assert((await noHealth.load('activity.ts').readToday(now)).every(row=>row.value===null));
 // The deployed widget entry requests a timeline and renders three rings.
 real.load('widget.tsx');await new Promise(resolve=>setImmediate(resolve));assert.equal(real.events.length,1);
 const entry=real.events[0];assert.equal(entry.update.policy,'after');assert(entry.node.props.link.includes('Anéis'));
 const canvas=real.load('view.tsx').Rings({rows:values,diameter:55});
 const ops=[];canvas.props.draw({beginPath(){},arc(...v){ops.push(v)},stroke(){},fill(){}},{width:55,height:55});
 assert.equal(ops.filter(o=>Math.abs(o[4]-o[3]-Math.PI*2)<1e-7).length,7);
 console.log('PASS: real entry, 3 rings, valid units, local midnight, no data vs zero, errors isolated, and progress capped.');
})().catch(e=>{console.error(e);process.exitCode=1});
