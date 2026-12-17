'use strict';
const $=id=>document.getElementById(id),canvas=$('sky'),ctx=canvas.getContext('2d'),bg=$('backdrop'),b=bg.getContext('2d'),maps={pulse:__XY__,orbit:__ORBIT__,atlas:__ATLAS__},labels=__LABELS__,edges=__EDGES__,bytes=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),wasm=async x=>(await WebAssembly.instantiate(bytes(x),{})).instance.exports;
const inflate=async x=>new Uint8Array(await new Response(new Blob([bytes(x)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
let api,motion,files,from=104,to=143,active=false,avoided,steps=[],progress=0,target=0,frame,last=0,hover=-1,w,h,z=1,dx=0,dy=0,points=[],dpr,ready=false,mode=document.body.className,story=0,old=[],cross=0,paused=false,tempo=1,brightness=.71,provenance,scale,origin,focus=-1,hops,neighbors=[],historyStack=[],current=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),decoder=new TextDecoder(),title=i=>({104:'Engineering • Doors',143:'Docking Bay One',337:'Pike III’s recording',1266:'Cryo Archive • Collectibles',937:'Staff Hazards',928:'Corrections and Additions',936:'Vehicle maintenance',938:'South relay',805:'UESC intercepts',463:'Dire Marsh'}[i]||files[i].path.split('/').pop().slice(0,-3));
const category=i=>provenance[files[i].path]?'Leela record':files[i].path.startsWith('Leela/')?'Directory':files[i].path.startsWith('Mirror/')?'Mirror volume':files[i].path.startsWith('Brane/')?'Fan analysis':'Archive guide';
function request(q){let a=q instanceof Uint8Array?q:new TextEncoder().encode(JSON.stringify(q)),ptr=api.prepare(a.length);new Uint8Array(api.memory.buffer,ptr,a.length).set(a);let out=api.dispatch(),r=JSON.parse(decoder.decode(new Uint8Array(api.memory.buffer,out,api.length())));if(r?.error)throw Error(r.error);return r}
const examples=[
[104,143,'What could Durandal control?','An engineering appendix assigns the ship’s doors to Durandal. Follow the link to a shuttle on final approach and read the order issued at the docking bay.',96,30,'The appendix distinguishes direct and indirect control. It doesn’t identify who authorized the assignment or explain Durandal’s motives.','The doors'],
[104,337,'Who protects the sleeping people?','Follow the name Durandal from a door specification to a recording of six-year-old Ulysses Pike III. Read the question Durandal asks him in return.',96,3740,'The recording belongs to Pike II. The speaker labels identify his son and Durandal. A link through the volume alone would not establish that.','Sleeping people'],
[937,928,'What happened to the pilot?','Worker 491221M complains about a hauler driving in circles. The same signature appears on a request to withdraw a complaint. Do the details line up?',98,130,'A likely match. The records share no case ID, and the request doesn’t tell us whether HR withdrew the complaint.','The retraction'],
[936,938,'What grew at Perimeter?','A worker reports mold in vehicle engines. At the south relay the same worker describes blooms and thick pollen. Compare the two accounts.',50,170,'The records don’t establish a common organism. In the second file, 491221M signs the grounds entry. C677T signs the final staffing entry.','Perimeter']];
function button(parent,text,fn,style='link'){let el=document.createElement('button');el.className=style;el.textContent=text;el.onclick=fn;parent.append(el);return el}
function block(parent,style,text=''){let e=document.createElement('div');e.className=style;e.textContent=text;parent.append(e);return e}
function link(parent,text,url){let a=document.createElement('a');a.href=url;a.textContent=text;a.rel='noopener noreferrer';a.target='_blank';a.className='mini';parent.append(a)}
function modal(text){document.querySelectorAll('.sticky .toplink').forEach(n=>n.remove());$('dialog').classList.remove('wide');hidePanel();let pane=$('content');pane.replaceChildren();$('path').textContent=text;if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0;return pane}
const number=n=>String(n).padStart(2,'0');
function choose(n){
 if(!ready)return;closeLooks(false);if(pick)endPick(false);story=n;document.body.classList.remove('full');document.querySelector('aside').scrollTop=0;
 if(progress){old=steps.slice();cross=progress;progress=0}active=false;paused=false;avoided=undefined;target=0;steps=[];focus=-1;
 let e=examples[story];if(e)[from,to]=e;
 $('chapter').textContent=e?number(n+1)+'   /   '+e[7]:'Custom Trace';$('total').textContent=e?number(n+1)+' / 04':'Custom';$('question').textContent=e?e[2]:'Where do the records meet?';$('lede').textContent=e?e[3]:'Follow the links between these notes. Each step opens in the archive.';
 Array.from($('stories').children).forEach((el,i)=>el.setAttribute('aria-pressed',i===n));route();if(e)fit()
}
$('go').onclick=()=>active?(hops?.length?readStep(0):beginPick(from)):activateTrace();
$('custom').onclick=editRoute;
$('prev').onclick=()=>choose((story+3)%4);$('next').onclick=()=>choose((story+1)%4);
$('close').onclick=()=>$('dialog').close();$('dialog').onclose=()=>{if(!dlg.open&&book){clearReaderURL();resetReader()}};$('find').onclick=()=>{if(ready)search()};
$('cases').onclick=()=>{let pane=modal('Choose a starting point');examples.forEach((e,n)=>button(pane,number(n+1)+'   '+e[2],()=>{$('dialog').close();choose(n)},'result'));button(pane,'Custom Trace',()=>beginPick(),'result')};
$('info').onclick=()=>{let el=modal('About   /   The Marathon Brane');for(let [a,t] of [
 ['One archive, three maps','Switch views with a Trace active to keep the same route. Pull a node to stretch the network, let go to watch it settle or flick it to throw. Drag empty space to pan. Tap open space to ripple through the network. Shift-drag to pin, or turn on Pin after every drag under Physics. Select a node to read it. Zoom with + and −. Reset layout clears pins, restores the original nodes and keeps your Trace, zoom and rotation. The map then rests until your next drag or wave. Each map holds its own arrangement until you reload. The map shows 1,298 notes and 5,346 distinct pairs linked in either direction. Tags and self-links are omitted.'],
 ['Appearance','Press A or open Appearance to change the view, colors and lighting. Each map remembers its own settings on this device. Copy look link shares a preview. Reset in Appearance restores the colors and view of this map. Reset layout still returns its nodes to their starting positions.'],
 ['How to Trace','Select Trace connection on a starter question, then Read Trace to move between passages. To build your own, open any note and select Trace from here. Pick a destination on the map or search for it. Select the words between stops to see the link in context.'],
 ['Sources first','The 954 individual records open on their captured Mirror text. Open Source for the Leela note, full Mirror and raw Markdown. Select Karnemir to visit the original page online. Analysis and theory are separate. The graph describes document links. It cannot establish causation.'],
 ['What the archive covers','The local Mirror was captured June 22, 2026. It contains 1,102 entries, including 140 without body text. This edition preserves those gaps. December 10 site snapshot. Game material © Bungie, Inc. Analysis © The Marathon Brane (Bob Discuits), CC BY 4.0. Marathon Brane 2.5 is an independent fan archive.']]){let h=document.createElement('h2');h.textContent=a;el.append(h);block(el,'',t)}
 let r=block(el,'row');r.style.marginTop='20px';link(r,'2.5 source & credits ↗','https://github.com/bobdiscuits/marathon-brane-2.5');link(r,'Original site ↗','https://bobdiscuits.github.io/marathon-brane/');link(r,'Rust engine · MPL 2.0 ↗','https://github.com/bobdiscuits/brane-engine/tree/2075cfbe63d45816789769d6a52688f2f71c3707');link(r,'Source rights ↗','https://github.com/bobdiscuits/marathon-brane/blob/main/CONTENT-LICENSE.md')};
$('tune').onclick=()=>openLooks('Trace');
document.onkeydown=e=>{if($('dialog').open)return;
 if(inspecting&&e.key==='Escape'&&!drag){e.preventDefault();closeLooks();return}
 if(!e.repeat&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&!e.target.matches('input[type=search]')&&e.key.toLowerCase()==='a'){e.preventDefault();$('looks').click();return}
 if(pick&&e.key==='Escape'){e.preventDefault();if(drag)abortGesture();else endPick(true);return}
 if(e.target.matches('input[type=search]'))return;
 if(drag){if(e.key==='Escape')abortGesture();return;}if(e.key==='/'){e.preventDefault();$('find').click()}if(e.key==='Escape'&&document.body.classList.contains('full'))$('expand').click()};
function switchTo(m){abortGesture();finishReset();hidePanel();mode=m;document.body.classList.remove('pulse','atlas','orbit');document.body.classList.add(m);applyLook(false);if(inspecting)drawControls();document.title='Marathon Brane · '+m[0].toUpperCase()+m.slice(1);document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',m===el.dataset.mode));unhover();if(ready){useScene();arrange();fit();if(pick)schedule()}}
for(let el of document.querySelectorAll('nav button'))el.onclick=()=>{
 switchTo(el.dataset.mode);
 if(!active&&!pick&&!inspecting)asidePane.scrollTop=0;
 if(location.protocol!=='file:'){
  const url=new URL(previewMode===mode?lookURL():mapURL());
  url.hash=location.hash;history.replaceState(history.state,'',url)
 }
}
$('expand').onclick=()=>{if(inspecting){inspecting.full=false;closeLooks(false)}document.body.classList.toggle('full');fit()};
