// Exercise the actual offline build. No live requests, auth or clipboard required.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const file=pathToFileURL(path.join(__dirname,'../docs/index.html')).href;
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
const errors=[];
async function open(browser,suffix='',storage=true){
 const p=await browser.newPage({viewport:{width:1440,height:920},offline:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(8500);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
 if(!storage)await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('storage disabled')}}));
 await p.goto(file+suffix);await p.waitForFunction(()=>ready&&!fieldDirty);
 return p
}
const value=(p,key)=>p.evaluate(k=>look[k],key);
const choose=(p,name)=>p.click('[data-value="'+name+'"]');
const switchMap=(p,m)=>p.click('nav [data-mode='+m+']');
async function change(p,key,v){
 await p.locator('#look-'+key).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},v);
 assert.equal(await value(p,key),v,key)
}
async function testLooks(browser){
 const p=await open(browser,'?map=atlas&palette=midnight&view=relief');
 await p.keyboard.press('a');assert(await p.isVisible('#appearance'));
 assert.equal(await p.evaluate(()=>localStorage.getItem(keyFor('atlas'))),null,'Preview is temporary');
 assert(await p.isVisible('#keepLook'));
 await p.click('#keepLook');
 await change(p,'tone',29);await change(p,'saturation',72);await change(p,'glow',81);
 const dark=await p.evaluate(()=>[scheme.bg,scheme.r,scheme.halos]);
 await p.click('#night');assert.equal(await value(p,'palette'),'parchment');
 await change(p,'tone',74);await choose(p,'survey');
 await p.click('#night');assert.deepEqual(await p.evaluate(()=>[scheme.bg,scheme.r,scheme.halos]),dark);
 assert.equal(await value(p,'view'),'survey');
 await p.click('#tabMap');
 for(const [k,v] of Object.entries({analysis:'#00cc45',records:'#9696ef',mirror:'#ee56da',link:'#7a8654',size:157,links:24,spread:144}))await change(p,k,v);
 await choose(p,'diamonds');await choose(p,'off');await p.click('#look-grid');await p.click('#look-effects');
 await frame(p);assert.equal(await p.evaluate(()=>slotCache.size),0);
 await p.click('#tabTrace');
 for(const [k,v] of Object.entries({trace:'#eccc65',traceGlow:41,stroke:155,speed:151,context:92}))await change(p,k,v);
 await p.click('#tryTrace');await p.waitForFunction(()=>progress===1);
 assert.deepEqual(await p.evaluate(()=>[steps,tempo,brightness,slotCache.size]),[[104,18,143],1.51,.92,3]);
 const saved=await p.evaluate(()=>({look,link:lookURL()}));
 await p.keyboard.press('Escape');assert(!(await p.isVisible('#appearance')));
 await p.click('#chain .link');await p.waitForFunction(()=>book);
 await p.click('.readerTools .daySwitch');assert.equal(await value(p,'tone'),74);
 await p.click('.readerTools .daySwitch');assert.deepEqual(await p.evaluate(()=>look),saved.look);
 await p.click('.readerTools .pinAction');await p.click('#close');await p.waitForFunction(()=>!book);
 await p.click('#tune');assert(await p.isVisible('#tryTrace'));
 await p.click('#tabLooks');await choose(p,'etching');await choose(p,'graphite');await frame(p);
 assert.deepEqual(await p.evaluate(()=>[[...scene.pins],steps,active]),[[104],[104,18,143],true]);
 await switchMap(p,'pulse');await choose(p,'ember');await choose(p,'fireflies');
 assert.equal(await value(p,'glow'),105);
 await switchMap(p,'atlas');assert.equal(await value(p,'palette'),'graphite');
 await p.reload();await p.waitForFunction(()=>ready);
 assert.equal(await value(p,'palette'),'graphite','remembered across reload');
 await switchMap(p,'pulse');assert.equal(await value(p,'palette'),'ember');
 await p.goto(file+new URL(saved.link).search);await p.waitForFunction(()=>ready);
 assert.deepEqual(await p.evaluate(()=>look),saved.look,'shared color, view, toggles and lighting');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(keyFor('atlas'))).palette),'graphite');
 await p.click('#looks');await p.click('#resetLook');
 assert.deepEqual(await p.evaluate(()=>look),await p.evaluate(()=>defaultsFor('atlas')));
 await p.click('#doneLooks');await p.click('#expand');await p.click('#looks');await p.click('#doneLooks');
 assert(await p.evaluate(()=>document.body.classList.contains('full')));
 await p.click('#expand');
 await p.click('#custom');await p.click('#looks');await p.click('#doneLooks');
 assert(await p.isVisible('#picker input'));await p.keyboard.press('Escape');
 await p.close();
 console.log('Day/night and reader, sliders, colors, Trace, pins, per-map preferences, links, reset and focus passed')
}
async function verifyViews(browser){
 const p=await open(browser);
 await p.click('#go');await p.waitForFunction(()=>progress===1);
 await p.click('#looks');
 for(const m of ['pulse','atlas','orbit']){
  await switchMap(p,m);
  const paletteIds=await p.locator('.lookTile').evaluateAll(els=>els.map(e=>e.dataset.value));
  assert.equal(paletteIds.length,6);
  const backgrounds=new Set();
  for(const name of paletteIds){
   await choose(p,name);
   const [ink,ratio,accent,fg,button]=await p.evaluate(()=>[scheme.bg,contrast(scheme.bg,scheme.fg),contrast(scheme.bg,scheme.hot),contrast(scheme.bg,scheme.sub),contrast(scheme.ink,scheme.hot)]);
   backgrounds.add(ink);
   assert.ok(Math.min(ratio,accent,fg,button)>4.49,name+' '+[ratio,accent,fg,button]);
   assert.equal(await value(p,'palette'),name)
  }
  assert.equal(backgrounds.size,6);
  const views=await p.locator('[data-opt=view]').evaluateAll(els=>els.map(e=>e.dataset.value));
  assert.equal(views.length,3);
  for(const v of views){
   await choose(p,v);await frame(p);assert.equal(await value(p,'view'),v);
   assert.deepEqual(await p.evaluate(()=>steps),[104,18,143]);
   assert(await p.evaluate(()=>points.every(([x,y])=>x>=0&&x<=w&&y>=0&&y<=h)),v+' is fitted');
   if(m!=='orbit')continue;
   await p.locator('#special input').press('PageUp');await frame(p);
   const max=await p.evaluate(()=>Math.max(...points.map(([x,y],i)=>{
    const [u,v]=pointerWorld(x,y);
    // After a reset the original layout has greater precision than solver f32s.
    const [a,b]=scene.sleep&&!scene.dirty?maps[mode][i]:[scene.state[i*6],scene.state[i*6+1]];
    return Math.hypot(u-a,v-b)
   })));
   assert(max<1e-6,v+' projection mismatch '+max);
   const [x,y]=await p.evaluate(()=>{const {left,top}=canvas.getBoundingClientRect();return [points[18][0]+left,points[18][1]+top]});
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+37,y-52,{steps:6});await frame(p);
   assert.equal(await p.evaluate(()=>drag?.id),18,v+' drag target');
   const delta=await p.evaluate(([x,y])=>{const r=canvas.getBoundingClientRect();return Math.hypot(points[18][0]+r.left-x,points[18][1]+r.top-y)},[x+37,y-52]);
   assert.ok(delta<2,v+' drag '+delta);await p.mouse.up();await p.click('#resetLayout');await frame(p)
  }
 }
 await p.click('#cycleOrbit');assert.equal(await value(p,'view'),'orrery');
 await change(p,'tilt',72);await frame(p);assert.ok(await p.evaluate(()=>orbitAspect<.31));
 await p.click('#cycleOrbit');assert.equal(await value(p,'tilt'),0);
 await p.close();
 console.log('18 palettes, text contrast, 9 views, camera fit, rotation, inverse projection and drag passed')
}
async function orbitMotion(browser){
 const p=await open(browser,'?map=orbit&palette=phosphor&view=radar');
 await p.click('#looks');await p.click('#tabMap');await p.click('#look-spin');
 assert.equal(await value(p,'spin'),true);
 assert.deepEqual(await p.evaluate(()=>[scanEnabled(),rotation]),[false,0]);
 await p.emulateMedia({reducedMotion:'no-preference'});
 if(!await p.evaluate(()=>live))await p.click('#playSim');
 await p.waitForFunction(()=>rotation>.6);
 assert.equal(await p.evaluate(()=>flow),false,'rotation works while idle movement is off');
 await p.click('#cycleOrbit');await p.waitForFunction(()=>!cameraBlend&&look.view==='inclined');
 assert.ok(await p.evaluate(()=>orbitAspect<.48&&roll<0&&scanEnabled()));
 await p.click('#look-effects');assert.equal(await p.evaluate(()=>scanEnabled()),false);
 await p.click('#doneLooks');await p.click('#go');await p.waitForFunction(()=>progress===1);
 const angle=await p.evaluate(()=>rotation);
 await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>rotation),angle);
 await p.click('.clearTrace');await p.waitForFunction(old=>rotation>old,angle);
 await p.click('#playSim');const paused=await p.evaluate(()=>rotation);
 await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>rotation),paused);
 await p.click('#playSim');await p.locator('#special input').press('PageUp');
 assert.equal(await value(p,'spin'),false);
 await p.close();console.log('Orbit inclination easing, scan toggle, auto-rotation, reduced motion, Trace, pause and manual dial passed')
}
async function responsive(browser){
 const p=await open(browser,'?map=atlas&palette=midnight&view=bad&style=%7B%22glow%22%3A900%2C%22trace%22%3A%22red%22%7D',false);
 assert.deepEqual(await p.evaluate(()=>[look.view,look.glow,look.trace,canRemember]),['relief',200,'',false]);
 await p.click('#looks');await choose(p,'pine');assert.equal(await value(p,'palette'),'pine');
 for(const width of [320,355,361,390,425,426,480,600,768,800,801,900,946,1000,1061,1231,1440]){
  await p.setViewportSize({width,height:width<420?715:846});
  for(const m of ['pulse','atlas','orbit']){
   const issues=await p.evaluate(m=>{
    document.querySelector('[data-mode='+m+']').click();
    const nodes=Array.from(document.querySelectorAll('header .brand,header nav,header .actions button')).filter(n=>n.offsetWidth);
    const bad=[];
    for(const [i,n] of nodes.entries()){
     const r=n.getBoundingClientRect();
     if(r.left<0||r.right>innerWidth)bad.push(n.id||n.className||n.tagName);
     for(const other of nodes.slice(i+1)){
      const t=other.getBoundingClientRect();
      if(r.left<t.right-1&&r.right>t.left+1&&r.top<t.bottom&&r.bottom>t.top)bad.push([n.className||n.tagName,other.id||other.tagName])
     }
    }
    for(const t of ['Looks','Map','Trace']){
     $('tab'+t).click();
     if(asidePane.scrollWidth>asidePane.clientWidth+1)bad.push(t+' overflow');
     if(appearance.querySelectorAll('button').length===0)bad.push(t+' empty')
    }
    $('tabLooks').click();
    return bad
   },m);
   assert.deepEqual(issues,[],m+' '+width+': '+JSON.stringify(issues))
  }
 }
 await p.close();console.log('Mobile through desktop, fallback settings and invalid preview inputs passed')
}
(async()=>{
 const browser=await chromium.launch({args:['--disable-background-networking','--disable-webgl']});
 const tests=await Promise.allSettled([testLooks(browser),verifyViews(browser),responsive(browser),orbitMotion(browser)]);
 await browser.close();for(const test of tests)if(test.status==='rejected'){console.error(test.reason);process.exitCode=1}
 assert.deepEqual(errors,[])
})().catch(e=>{console.error(e);process.exitCode=1})
