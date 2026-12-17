const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  try {
    const p=await browser.newPage({viewport:{width:1240,height:800},offline:true,reducedMotion:'reduce'});
    let errors=[];
    p.on('pageerror',error=>errors.push(error.message));
    p.setDefaultTimeout(8000);
    // Allow software GL just for this test. Normal builds prefer the faster CPU renderer on these devices.
    await p.addInitScript(()=>{
      const create=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,opts){
        return create.call(this,type,type==='webgl2'?{...opts,failIfMajorPerformanceCaveat:false}:opts);
      };
    });
    await p.goto(pathToFileURL(path.join(__dirname,'../outputs/Pulse.html')).href);
    await p.waitForFunction(()=>ready&&!fieldDirty);
    assert.equal(await p.evaluate(()=>backend),'WebGL 2');
    assert.equal(await p.evaluate(()=>live),false);
    await p.click('#go');
    await p.waitForFunction(()=>progress===1);
    for (const view of ['atlas','orbit','pulse']){
      await p.click('[data-mode='+view+']');
      await p.waitForFunction(modeWanted=>mode===modeWanted&&!fieldDirty,view);
      assert.equal(await p.evaluate(()=>layer.getContext('webgl2').getError()),0);
      assert.deepEqual(await p.evaluate(()=>steps),[104,18,143]);
    }
    const before=await p.evaluate(()=>points);
    await p.evaluate(()=>layer.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await p.waitForFunction(()=>backend==='Canvas 2D'&&!fieldDirty);
    assert.deepEqual(await p.evaluate(()=>points),before);
    assert.deepEqual(await p.evaluate(()=>steps),[104,18,143]);
    assert.equal(await p.evaluate(()=>$('network').getContext('2d').getImageData(0,0,$('network').width,$('network').height).data.some(x=>x)),true);
    await p.click('#playSim');
    await p.click('#physics');
    await p.click('#wave');
    await p.waitForFunction(()=>scene.tick>45);
    assert.notDeepEqual(await p.evaluate(()=>points),before);
    await p.click('#resetLayout');
    await p.waitForFunction(()=>scene.sleep&&!scene.dirty);
    assert.deepEqual(await p.evaluate(()=>steps),[104,18,143]);
    assert.deepEqual(errors,[]);
    console.log('All three WebGL views, lost-context recovery, reduced-motion play, wave, Trace and reset passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
