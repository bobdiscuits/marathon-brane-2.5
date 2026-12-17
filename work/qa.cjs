const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),crypto=require('crypto'),dir=__dirname;
const orig=new Map(require('./docs.json').map(x=>[x.path,x.text])),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
(async()=>{let b=await chromium.launch({args:['--disable-background-networking']});try{
for(let width of [1420,390]){let errs=[];
for(let mode of ['Pulse','Atlas','Orbit']){
let p=await b.newPage({viewport:{width,height:width===390?852:900},offline:true,reducedMotion:width===390?'reduce':'no-preference'});p.setDefaultTimeout(3700);p.on('pageerror',e=>{errs.push(e.message);console.error(e)});p.on('request',r=>{if(r.url().startsWith('http'))errs.push(r.url())});
await p.goto(require('url').pathToFileURL(dir+'/../outputs/'+mode+'.html').href);await p.waitForFunction(()=>ready);await p.waitForTimeout(100);
await p.screenshot({path:dir+'/'+mode+width+'.png'});
if(width>500){
const docs=await p.evaluate(()=>files);assert.equal(docs.length,1298);for(let {path,text} of docs)assert.equal(hash(text),hash(orig.get(path)),path);
let receipts=await p.evaluate(()=>{let map=new Map(files.map(x=>[x.path,x.text]));return Object.values(provenance).map(p=>[p.sha256,map.get(p.mirror).split('\n').slice(p.start-1,p.end).join('\n')])});assert.equal(receipts.length,954);for(let [sha,text] of receipts)assert.equal(hash(text),sha)
}
await p.click('#go');await p.waitForFunction(()=>progress===1);await p.screenshot({path:dir+'/'+mode+width+'-on.png'});
assert.deepEqual(await p.evaluate(()=>steps),[104,18,143]);await p.locator('.ref button').first().click();assert(await p.locator('mark').count());await p.click('#close');
await p.getByText('Try without').first().click();await p.waitForFunction(()=>progress===1);assert.deepEqual(await p.evaluate(()=>steps),[104,91,143]);await p.click('.clearTrace');
await p.click('#next');assert.equal(await p.evaluate(()=>story),1);
await p.locator('.stop .link').last().click();assert((await p.locator('mark').innerText()).includes('protect'));if(width===1420)await p.screenshot({path:dir+'/reader.png'});await p.click('#close');
await p.click('#find');await p.fill('input[type=search]','path:Leela "hauler" "491221M" "pilot"');assert.equal(await p.locator('.result').count(),2);await p.locator('.result').first().click();await p.click('.traceHere:visible');await p.fill('#picker input','Durandal');await p.click('#picker .result[data-id="18"]');await p.waitForFunction(()=>active&&steps.length>1);
let before=await p.evaluate(()=>steps);for(let n of ['orbit','atlas','pulse']){await p.click('[data-mode='+n+']');assert.deepEqual(await p.evaluate(()=>steps),before)}
await p.click('[data-mode=atlas]');await p.click('#special button');assert.equal(await p.locator('.fragment').count(),2);await p.click('#close');
await p.click('[data-mode=orbit]');await p.locator('#special input').press('ArrowRight');assert.equal(await p.evaluate(()=>rotation),1);
await p.click('[data-mode=pulse]');await p.click('#special button');assert(await p.evaluate(()=>active&&steps.length>1));
await p.click('#expand');await p.click('#fit');await p.click('#expand');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log(mode,width,'OK');await p.close()
}assert.deepEqual(errs,[])}
}finally{await b.close()}})()
