const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
const opts=process.argv.slice(2);
let b=await chromium.launch({args:['--disable-background-networking',...(opts.includes('2d')?['--disable-webgl']:opts.includes('gl')?['--enable-unsafe-swiftshader']:[])]});
try{
 const p=await b.newPage({offline:true,viewport:{width:1400,height:880},deviceScaleFactor:opts.includes('retina')?2:1});
 p.on('pageerror',e=>console.log('ERR',e));p.on('console',m=>{if(m.text().includes('Using Canvas'))console.log(m.text().slice(0,600))});p.setDefaultTimeout(9000);
 await p.goto(pathToFileURL(__dirname+'/../outputs/Pulse.html').href);await p.waitForFunction(()=>ready);console.log(await p.evaluate(()=>[backend,mode,scene.tick,points.length,devicePixelRatio]));
 for(let n of opts.includes('all')?['pulse','atlas','orbit']:['pulse']){
 await p.click('[data-mode='+n+']');
 await p.waitForTimeout(330);
 const result=await p.evaluate(async()=>{
   let s=[],work=[],old=scene.tick,beg=performance.now(),end;
   let f=paint;paint=now=>{const t=performance.now();f(now);work.push(performance.now()-t);s.push(now)};
   kick(0,0,2);
   await new Promise(resolve=>{function loop(){end=performance.now();if(end-beg>1950)resolve();else requestAnimationFrame(loop)}loop()});
   paint=f;let dt=s.slice(1).map((t,i)=>t-s[i]);const stats=a=>{a.sort((x,y)=>x-y);return[a[Math.floor(a.length/2)],a[Math.floor(a.length*.95)],a.at(-1)].map(x=>+x.toFixed(2))};
   return {mode,backend,hz:+((scene.tick-old)*1000/(end-beg)).toFixed(1),fps:+(s.length*1000/(end-beg)).toFixed(1),frames:s.length,dt:stats(dt),work:stats(work)}
 });
 console.log(JSON.stringify(result));
 }
}finally{await b.close()}
})()
