const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.join(__dirname,'../docs/index.html')).href;
async function run(browser,small){
 const errors=[];
 const p=await browser.newPage({offline:true,reducedMotion:'reduce',hasTouch:small,isMobile:small,
   viewport:small?{width:390,height:844}:{width:1380,height:866}});
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
 const click=async sel=>small?p.tap(sel):p.click(sel);
 const close=async()=>{await click('#close');await p.waitForFunction(()=>!book&&!dlg.open)};
 const at=async i=>p.waitForFunction(i=>book&&dlg.open&&current.id===i,i);
 const graphPoint=i=>p.evaluate(i=>{let r=canvas.getBoundingClientRect();return [r.left+points[i][0],r.top+points[i][1]]},i);
 const tap=async i=>{let xy=await graphPoint(i);if(small)await p.touchscreen.tap(...xy);else await p.mouse.click(...xy)};
 const search=async term=>{await click('#find');await p.fill('#content .findField input',term);await click('.searchResults .result')};
 try{
  await p.goto(url);await p.waitForFunction(()=>ready);
  if(!small){
   const report=await p.evaluate(()=>{
    const report={pages:0,cites:0,links:0,records:0,unformatted:[],errors:[]};
    for(const {id,type} of entries){
     const body=document.createElement('article'),item={id};
     const {refs}=typeset(body,articleSource(item),item);
     if(!body.textContent.trim()||body.querySelector('script,iframe,form,img,[onclick],[onerror],object'))report.errors.push(id);
     if(/<!--|<div style=|\[!tip\]|^\s*---\ntype:|data-href=/.test(body.textContent))report.unformatted.push(id);
     for(const n of body.querySelectorAll('[data-cite]')){
      if(!refs.has(n.dataset.cite))report.errors.push(id);
      report.cites++;
     }
     for(const n of body.querySelectorAll('a[data-preview]')){
      if(!entries[+n.dataset.preview]||!n.hash.startsWith('#note='))report.errors.push(id);
      report.links++;
     }
     if(type==='Directory')report.records+=body.querySelectorAll('[data-entry]').length;
     report.pages++;
    }
    return report
   });
   console.log('article coverage',report);
   assert.deepEqual(report.errors,[]);assert.deepEqual(report.unformatted,[]);assert.equal(report.records,954);assert.equal(report.pages,1298);
  }
  await click('#custom');
  await p.fill('#picker input','Durandal');await click('#picker [data-id="18"]');
  await p.waitForFunction(()=>pick?.start===18);await click('#picker .pickTop button');
  assert.deepEqual(await p.evaluate(()=>[from,to,story]),[104,143,0]);
  await click('#go');await p.waitForFunction(()=>progress===1);
  const baseline=await p.evaluate(()=>[points,steps,z,dx,dy]);
  await tap(18);await at(18);
  assert.ok(await p.locator('.brief').count());
  const firstNote=p.url();
  assert.ok(firstNote.includes('note=Brane')&&firstNote.includes('trace=104.143.0'));
  await click('.brief [data-cite="1"]');await at(104);
  assert.equal(await p.locator('.kindStamp').textContent(),'Original record');
  await click('.goBack');await at(18);
  if(small)await click('.railOpener');
  await click('.tocLink:last-child');
  const offset=await p.evaluate(()=>book.scroll.scrollTop);
  assert.ok(offset>1200);
  await click('.footValue a[data-preview="104"]');await at(104);
  await p.goBack();await at(18);
  assert.ok(Math.abs(await p.evaluate(()=>book.scroll.scrollTop)-offset)<2,'scroll restored');
  await click('.traceHere:visible');await p.waitForFunction(()=>pick?.start===18);
  await click('#picker .pickTop button');await at(18);
  assert.ok(Math.abs(await p.evaluate(()=>book.scroll.scrollTop)-offset)<2,'cancel retains reader');
  await close();
  assert.deepEqual(await p.evaluate(()=>[points,steps,z,dx,dy]),baseline);
  await click('#go');await at(104);
  assert.ok((await p.locator('#note mark').innerText()).includes('Durandal'));
  await click('.journeyNext');await at(18);
  await click('.journeyNext');await at(143);
  await click('.journeyPrev');await at(18);
  await click('.traceHere:visible');await p.waitForFunction(()=>pick?.start===18);
  await tap(18);await p.waitForFunction(()=>!!document.querySelector('.pickError').textContent);
  if(!small){
   const [x,y]=await graphPoint(18);
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-70,y-50,{steps:6});await p.mouse.up();
   assert.equal(await p.evaluate(()=>pick.start),18);
   await click('#resetLayout');
  }
  await tap(805);await p.waitForFunction(()=>active&&from===18&&to===805&&!pick);
  await click('.stop:last-child .link');await at(805);
  assert.equal(await p.locator('[data-entry]').count(),237);
  await p.fill('.directoryHead input','goliath');
  const visible=await p.locator('[data-entry]:visible').count();
  assert.ok(visible>0&&visible<237);
  await close();
  await search('Durandal');await at(18);await click('.goBack');
  assert.equal(await p.locator('#content .findField input').inputValue(),'Durandal');
  await click('.searchResults .result[data-id="18"]');await at(18);
  await click('.traceHere:visible');
  await p.fill('#picker input','Pike III');await click('#picker [data-id="337"]');
  await p.waitForFunction(()=>active&&from===18&&to===337&&!pick);
  await click('.stop:last-child .link');await at(337);
  assert.ok(await p.locator('.dialogue').count());
  if(small)await click('.railOpener');
  await click('[data-tab="source"]');await p.getByText('Raw Markdown',{exact:true}).click();
  await p.waitForFunction(()=>current?.variant==='raw');
  assert.ok((await p.locator('pre').innerText()).includes('DRND'));
  await close();
  await p.goto(firstNote);await p.reload();await at(18);
  assert.deepEqual(await p.evaluate(()=>steps),[104,18,143]);
  for(const w of (small?[320,375,430,768]:[861,1024,1366])){
   await p.setViewportSize({width:w,height:794});
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   assert.ok(await p.evaluate(()=>[dlg,book.scroll,$('note'),document.querySelector('.sticky')].every(x=>x.scrollWidth<=x.clientWidth+1)),'width '+w);
  }
  assert.deepEqual(errors,[]);console.log(small?'Touch':'Mouse','reader, history, sources, direct links, Trace and cancellation passed');
 }catch(error){
  await p.screenshot({path:path.join(__dirname,'reader-failure-'+small+'.png')});
  console.error('Failure',await p.evaluate(()=>[mode,current?.id,book?.tab,steps,pick?.start,location.hash]));throw error;
 }finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({args:['--disable-background-networking']});
 try{const report=await Promise.allSettled([false,true].map(small=>run(b,small)));
  for(const r of report)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
 }finally{await b.close()}
})();
