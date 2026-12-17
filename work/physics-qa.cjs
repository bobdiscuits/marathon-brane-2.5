const {chromium}=require('playwright');
const assert=require('node:assert/strict'), {pathToFileURL}=require('node:url');
const path=require('node:path'), root=__dirname;
const near=(a,b,n=2.5)=>assert.ok(Math.abs(a-b)<n,JSON.stringify({a,b,n}));
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
const snap=p=>p.evaluate(()=>({
 mode,points:points.map(pt=>pt.slice()),zoom:z,camera:[dx,dy],dial:rotation,disabled:$('resetLayout').disabled,live,sleep:scene.sleep,tick:scene.tick,
 reading:$('dialog').open,active,steps,progress,contacts:contacts.size,dragged:drag?.id,pins:Array.from(scene.pins),scale,origin,w,h
}));
const gpos=async(p,i)=>p.evaluate(i=>{const r=canvas.getBoundingClientRect();return [points[i][0]+r.left,points[i][1]+r.top]},i);
const empty=async(p,x=.24,y=.31)=>p.evaluate(([x,y])=>{
 const rect=canvas.getBoundingClientRect();
 const candidates=[];
 for(let a=25;a<w-25;a+=13)for(let b=65;b<h-66;b+=13){
  if(nearest(a,b,true)<0 && document.elementFromPoint(rect.left+a,rect.top+b)===canvas)candidates.push([a+rect.left,b+rect.top,Math.hypot(a-w*x,b-h*y)])
 }
 return candidates.sort((a,b)=>a[2]-b[2])[0].slice(0,2)
},[x,y]);
async function restore(p){
 const before=await snap(p);assert.equal(before.disabled,false);
 await p.click('#resetLayout');await p.waitForFunction(()=>!returning&&scene.sleep&&!scene.dirty);await frame(p);
 const s=await snap(p);
 assert.ok(s.disabled&&s.sleep);assert.deepEqual(s.pins,[]);assert.ok(!s.reading);assert.deepEqual(s.steps,before.steps);
 assert.equal(s.dial,before.dial);assert.equal(s.zoom,before.zoom);assert.deepEqual(s.camera,before.camera);
 assert.equal(await p.evaluate(()=>{const [co,si]=orient();return maps[mode].every(([x,y],i)=>
  points[i][0]===origin[0]+(x*co-y*si/.82)*scale&&points[i][1]===origin[1]+(y*co+x*si*.82)*scale
 )}),true,'every node exactly at rest');
 return s;
}
async function hold(p,src,dst,k=10){
 await p.mouse.move(...src);await p.mouse.down();await p.mouse.move(...dst,{steps:k});await frame(p);
}
const motion=(a,b,ids)=>ids.map(i=>Math.hypot(a.points[i][0]-b.points[i][0],a.points[i][1]-b.points[i][1]));
async function run(b,m,touch) {
 const errs=[];
 const width=touch?390:1390;
 const p=await b.newPage({viewport:{width,height:touch?844:855},offline:true,hasTouch:touch,isMobile:touch,reducedMotion:'no-preference',deviceScaleFactor:touch?2:1});
 p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.error(e);errs.push(e.message)});p.on('request',r=>{if(r.url().startsWith('http'))errs.push(r.url())});
 try {
 await p.goto(pathToFileURL(path.join(root,'../outputs',m+'.html')).href);
 await p.waitForFunction(()=>ready&&scene.tick>10);
 const expected=m.toLowerCase();assert.equal(await p.evaluate(()=>mode),expected);
 if(m==='Orbit')await p.locator('#special input').press('PageUp');
 await p.click('#go');await p.waitForFunction(()=>progress===1);
 const original=await restore(p);assert.deepEqual(original.steps,[104,18,143]);
 const id=18,start=await gpos(p,id),dst=await empty(p);
 const adj=await p.evaluate(()=>neighbors[18]);
 assert.equal(adj.length,138);
 if(touch){
   const cdp=await p.context().newCDPSession(p);
   const send=(type,...coords)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id,radiusX:2,radiusY:2}))});
   await send('touchStart',start);await send('touchMove',dst);await p.waitForTimeout(275);
   const pulled=await snap(p);assert.equal(pulled.dragged,id);assert.ok(!pulled.reading);assert.deepEqual(pulled.camera,[0,0]);
   assert.ok(motion(original,pulled,adj).filter(d=>d>1).length>35);
   const dest=await gpos(p,id);near(dest[0],dst[0]);near(dest[1],dst[1]);
   await p.screenshot({path:path.join(root,m+'-spring-touch.png')});
   await send('touchEnd');await p.waitForTimeout(240);const after=await snap(p);
   assert.ok(motion(pulled,after,[id])[0]>2,'release inertia');assert.deepEqual(after.steps,original.steps);
   await restore(p);
   await send('touchStart',start);await send('touchMove',dst);await send('touchCancel');await frame(p);assert.deepEqual((await snap(p)).points,original.points);
   await send('touchStart',start);const slight=[start[0]+10,start[1]+3];await send('touchMove',slight);
   const finger=[start[0]-70,start[1]+10];await send('touchStart',slight,finger);
   await send('touchMove',slight,[finger[0]-36,finger[1]+10]);await send('touchEnd');await frame(p);
   const pinched=await snap(p);assert.ok(pinched.sleep&&!pinched.reading);assert.ok(pinched.zoom>1);assert.equal(pinched.contacts,0);
   await p.click('#fit');await frame(p);await p.touchscreen.tap(...start);await p.waitForFunction(()=>$('dialog').open);
   await p.getByText('Pin node',{exact:true}).click();await p.click('#close');assert.deepEqual((await snap(p)).pins,[id]);
   await p.click('#physics');await p.screenshot({path:path.join(root,m+'-settings-touch.png')});
   await p.click('#unpinned');assert.deepEqual((await snap(p)).pins,[]);
   await restore(p);
   await p.click('#physics');await p.locator('#stick').check();await p.click('#physics');
   await send('touchStart',start);await send('touchMove',dst);await send('touchEnd');await frame(p);assert.deepEqual((await snap(p)).pins,[id]);await restore(p);
   for(const size of [320,360,365,390,430,800,824,1061]){
     await p.setViewportSize({width:size,height:844});await frame(p);
     const ok=await p.evaluate(()=>{
       const rect=s=>document.querySelector(s).getBoundingClientRect();
       const map=rect('#map'),controls=['#resetLayout','#plus','#minus','#fit','#expand','#special','#physicsBar'];
       return controls.every(s=>{const a=rect(s);
        if(a.x<map.x-1||a.right>map.right+1||a.bottom>map.bottom+1||a.y<map.y-1)return false;
        return controls.every(t=>{if(s===t)return true;let r=rect(t);return r.x>=a.right||r.right<=a.x||r.y>=a.bottom||r.bottom<=a.y})
       })
     });
     assert.ok(ok,m+' controls must not overlap at '+size)
   }
 }else{
   await hold(p,start,dst);await p.waitForTimeout(290);
   let pulled=await snap(p);assert.equal(pulled.dragged,id);assert.equal(pulled.reading,false);assert.deepEqual(pulled.camera,[0,0]);
   let at=await gpos(p,id);near(at[0],dst[0]);near(at[1],dst[1]);const followers=motion(original,pulled,adj).filter(x=>x>2).length;
   assert.ok(followers>55);assert.ok(motion(original,pulled,original.points.map((_,i)=>i)).filter(x=>x>2).length>followers);
   await p.screenshot({path:path.join(root,m+'-spring.png')});
   await p.mouse.up();await p.waitForTimeout(185);const after=await snap(p);
   assert.ok(motion(pulled,after,[id])[0]>3);assert.deepEqual(after.steps,original.steps);assert.equal(after.reading,false);
   await p.click('#playSim');await frame(p);const frozen=await snap(p);assert.equal(frozen.live,false);await p.waitForTimeout(200);assert.deepEqual((await snap(p)).points,frozen.points);
   await p.click('#playSim');await p.waitForTimeout(170);
   assert.notDeepEqual((await snap(p)).points,frozen.points);await restore(p);
   // The text on a Trace waypoint is itself a grip.
   const grip=await p.evaluate(()=>{const r=canvas.getBoundingClientRect(),l=labelHits.find(x=>x.id===18);return l?[r.x+l.left+l.width*.7,r.y+l.top+11]:null});
   assert.ok(grip,'Durandal has a visible label');await hold(p,grip,dst);assert.equal((await snap(p)).dragged,id);
   await p.keyboard.press('Escape');await p.mouse.up();await frame(p);assert.deepEqual((await snap(p)).points,original.points);
   const blank=await empty(p,.4,.85);
   await p.mouse.click(...blank);await p.waitForTimeout(300);
   assert.ok(motion(original,await snap(p),original.points.map((_,i)=>i)).filter(x=>x>1).length>10,'wave displaces body');
   await restore(p);await p.keyboard.down('Shift');await hold(p,start,dst);await p.mouse.up();await p.keyboard.up('Shift');await frame(p);
   const pinned=await gpos(p,id);assert.deepEqual((await snap(p)).pins,[id]);
   await p.waitForTimeout(200);assert.deepEqual(await gpos(p,id),pinned);
   await p.click('#physics');await p.screenshot({path:path.join(root,m+'-settings.png')});
   await p.locator('#elastic').press('End');await p.locator('#damping').press('Home');
   assert.deepEqual(await p.evaluate(()=>[springGain,dragGain]),[1.85,.5]);
   await p.click('#wave');await p.waitForTimeout(360);assert.deepEqual(await gpos(p,id),pinned);
   if(m==='Orbit'){
    let r1=await snap(p);await p.locator('#special input').press('PageUp');await frame(p);let r2=await snap(p);
    const radius=g=>Math.hypot(g.points[id][0]-g.origin[0],(g.points[id][1]-g.origin[1])/.82);
    assert.notEqual(r1.dial,r2.dial);near(radius(r1),radius(r2),.0001);
    await p.locator('#special input').press('PageDown');await frame(p);
   }
   await p.click('[data-mode='+(m==='Pulse'?'atlas':'pulse')+']');await frame(p);assert.deepEqual((await snap(p)).pins,[]);
   await p.click('[data-mode='+expected+']');await frame(p);assert.deepEqual((await snap(p)).pins,[id]);assert.deepEqual(await gpos(p,id),pinned);
   await p.click('#physics');await p.click('#defaults');await p.click('#unpinned');assert.deepEqual((await snap(p)).pins,[]);
   await restore(p);
   let empty2=await empty(p,.19,.54);
   await hold(p,empty2,[empty2[0]+51,empty2[1]-20]);await p.mouse.up();let pan=await snap(p);near(pan.camera[0],51);near(pan.camera[1],-20);assert.ok(pan.sleep);
   await p.click('#plus');await frame(p);await hold(p,await gpos(p,id),await empty(p,.52,.40));await p.mouse.up();await restore(p);
   await p.click('#fit');await p.click('#expand');await frame(p);await hold(p,await gpos(p,id),await empty(p,.19,.55));
   await p.mouse.up();await restore(p);await p.click('#expand');await frame(p);
   await p.locator('#scrub').press('Home');await p.locator('#scrub').press('PageUp');const scrub=await snap(p);
   await hold(p,await gpos(p,id),await empty(p,.27,.45));await p.mouse.up();const reset=await restore(p);
   assert.equal(reset.progress,scrub.progress,'scrubbed trace survives');assert.deepEqual(reset.steps,scrub.steps)
 }
 assert.deepEqual(errs,[]);console.log(m,touch?'touch':'mouse',await p.evaluate(()=>backend),'passed')
 }catch(error){await p.screenshot({path:path.join(root,m+'-physics-failure-'+touch+'.png')});throw error}
 finally{await p.close()}
}
(async()=>{let b=await chromium.launch({args:['--disable-background-networking']});try{
 const report=await Promise.allSettled([false,true].map(async t=>{for(let m of ['Pulse','Atlas','Orbit'])await run(b,m,t)}));
 for(let item of report)if(item.status==='rejected'){console.error(item.reason);process.exitCode=1}
}finally{await b.close()}})()
