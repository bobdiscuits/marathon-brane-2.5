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
function read(i,line=0,raw=false,back=false){
 if(!back&&current&&$('dialog').open)historyStack.push(current);current=[i,line,raw];
 const file=files[i],p=provenance[file.path],capture=p&&!raw,src=capture?files.find(x=>x.path===p.mirror):file,offset=capture?p.start:1;
 let pane=modal(capture?'Mirror   /   22 June 2026   /   L'+p.start+'–'+p.end:category(i)+'   /   '+(line?'L'+line:file.path));
 let bar=block(pane,'row');
 let top=button($('path').parentNode,'↑ Top',()=>{$('dialog').scrollTop=0},'mini toplink');$('close').before(top);
 if(p){let anchor=document.createElement('a');anchor.className='mini toplink';anchor.textContent='Karnemir ↗';anchor.href=p.url;anchor.target='_blank';anchor.rel='noopener noreferrer';$('close').before(anchor)}if(historyStack.length)button(bar,'← Back',()=>read(...historyStack.pop(),true),'mini');
 if(p){button(bar,capture?'Leela note':'Captured passage',()=>read(i,0,!raw,true),'mini');button(bar,'Full Mirror',()=>read(files.indexOf(files.find(f=>f.path===p.mirror)),capture&&line?line:p.start,true),'mini')}
 button(bar,scene.pins.has(i)?'Unpin node':'Pin node',e=>{setPin(i,!scene.pins.has(i));e.currentTarget.textContent=scene.pins.has(i)?'Unpin node':'Pin node'},'mini');
 for(let start of [true,false])button(bar,start?'Trace from here':'Trace to here',()=>{if(start)from=i;else to=i;$('dialog').close();choose(4)},'mini')
 const heading=document.createElement('h2');heading.textContent=capture?src.text.split('\n')[p.titleLine-1].replace(/^#+\s*/,'').replace(/\s*\[.*?\]\(.*$/,''):title(i);pane.append(heading);
 block(pane,'ref',capture?p.mirror+' · Captured text, including original markup':file.path);
 let n=block(pane,'');n.id='note';let lines=src.text.split('\n').slice(offset-1,capture?p.end:undefined),ix=line-offset;
 if(ix>=0&&lines[ix]){let m=document.createElement('mark');m.textContent=lines[ix];n.append(lines.slice(0,ix).join('\n')+'\n',m,'\n'+lines.slice(ix+1).join('\n'))}else n.textContent=lines.join('\n');
 let more=block(pane,'micro','Explore connected notes · '+neighbors[i].length);let list=block(pane,'');let start=0;function page(){neighbors[i].slice(start,start+15).forEach(j=>button(list,title(j)+'  ↗  ·  '+category(j),()=>read(j),'result'));start+=15;if(start<neighbors[i].length)button(list,'More',e=>{e.target.remove();page()},'mini')}page();
 $('dialog').scrollTop=0;if(n.querySelector('mark'))n.querySelector('mark').scrollIntoView({block:'center'})
}
function search(endpoint){
 let pane=modal(endpoint?'Choose · '+endpoint:'Search the archive');let q=document.createElement('input');q.type='search';q.placeholder='Try a name or path:Leela "491221M"';q.setAttribute('aria-label','Search all records');pane.append(q);let list=block(pane,'');
 q.oninput=()=>{let term=q.value.trim(),ids=term?request({op:'search',query:term}):files.map((_,i)=>i);list.replaceChildren();let offset=0;function page(){for(let i of ids.slice(offset,offset+35)){let e=button(list,title(i),()=>{if(!endpoint)return read(i);if(endpoint==='From')from=i;else to=i;$('dialog').close();choose(4)},'result');let s=document.createElement('span');s.textContent=category(i)+'  ·  '+files[i].path;e.append(s)}offset+=35;if(ids.length>offset)button(list,'More results',e=>{e.target.remove();page()},'mini')}block(list,'ref',ids.length+' records');page()};q.oninput();q.focus()
}
const number=n=>String(n).padStart(2,'0');
function choose(n){
 if(!ready)return;story=n;document.body.classList.remove('full');document.querySelector('aside').scrollTop=0;
 if(progress){old=steps.slice();cross=progress;progress=0}active=false;paused=false;avoided=undefined;target=0;steps=[];focus=-1;
 let e=examples[story];if(e)[from,to]=e;
 $('chapter').textContent=e?number(n+1)+'   /   '+e[7]:'Custom route';$('total').textContent=e?number(n+1)+' / 04':'Custom';$('question').textContent=e?e[2]:'Where do the records meet?';$('lede').textContent=e?e[3]:'Change an endpoint or open a point on the map. Trace follows resolved links in either direction.';
 Array.from($('stories').children).forEach((el,i)=>el.setAttribute('aria-pressed',i===n));route();if(e)fit()
}
function route(){
 hops=request({op:'trace',id:from,end:to,avoid:avoided});let valid=hops?.length>0;
 document.body.classList.toggle('tracing',!!active);if(active&&valid)steps=[from,...hops.map(r=>r.to)];
 let chain=$('chain');chain.replaceChildren();let ids=active&&valid?steps:[from,to];
 ids.forEach((id,k)=>{let r=block(chain,'stop'),e=examples[story],line=e&&id===from?e[4]:e&&id===to?e[5]:0;
 block(r,'index',number(k+1));let open=button(r,title(id),()=>read(id,line));open.title=category(id)+' · '+files[id].path;
 if(k===0||k===ids.length-1){if(!e)button(r,'Change',()=>search(k?'To':'From'),'mini');else button(r,'↗',()=>read(id,line),'jump').setAttribute('aria-label','Open '+title(id))}
 else button(r,avoided===undefined?'Try without':'Exclude',()=>{avoided=id;reroute()},'mini');
 if(active&&hops?.[k]){let h=hops[k];button(block(chain,'ref'),'↳ '+category(h.source)+' · '+title(h.source)+' · L'+h.line,()=>read(h.source,h.line,true))}});
 $('status').textContent=active&&valid?hops.length+' links':'';$('routeLabel').textContent=active?'Trace':examples[story]?'Mirror passages':'Endpoints';
 $('go').disabled=!valid;$('goLabel').textContent=!valid?from===to?'Choose different notes':'No other path':active?'Clear Trace':'Trace connection';
 let actions=$('routeAction');actions.replaceChildren();if(avoided!==undefined)button(actions,'Restore '+title(avoided),()=>{avoided=undefined;reroute()},'mini');
 if(active&&valid){
 button(actions,'Replay',()=>{progress=0;paused=false;schedule()},'mini');button(actions,'Fit route',fitRoute,'mini');
 button(actions,'Step ›',()=>{focus=(focus+1)%steps.length;paused=true;progress=.55+focus/steps.length*.45;$('scrub').value=progress*100;schedule()},'mini');
 let range=document.createElement('input');range.type='range';range.id='scrub';range.min=0;range.max=100;range.setAttribute('aria-label','Trace progress');range.value=0;range.oninput=()=>{paused=true;progress=Number(range.value)/100;focus=-1;schedule()};actions.append(range)}
 $('outcome').textContent=active?(avoided!==undefined?(valid?'Alternate route. The middle pages show how the records are filed and cited.':'No other path in this snapshot.'):(examples[story]?.[6]||'A path shows document links. Inspect the passages before drawing a conclusion.')):'';
 target=active&&valid?1:0;paused=false;focus=-1;schedule()
}
function reroute(){old=steps.slice();cross=progress;progress=0;route()}
$('go').onclick=()=>{active=!active;if(!active)avoided=undefined;route()};
$('custom').onclick=()=>{let pane=modal('Choose endpoints');for(let [i,text] of [[from,'From'],[to,'To']])button(pane,text+'   /   '+title(i),()=>search(text),'result');button(pane,'Reverse direction',()=>{[from,to]=[to,from];$('dialog').close();choose(4)},'result')};
$('prev').onclick=()=>choose((story+3)%4);$('next').onclick=()=>choose((story+1)%4);
$('close').onclick=()=>$('dialog').close();$('dialog').onclose=()=>{historyStack=[];current=null};$('find').onclick=()=>{if(ready)search()};
$('cases').onclick=()=>{let pane=modal('Choose a starting point');examples.forEach((e,n)=>button(pane,number(n+1)+'   '+e[2],()=>{$('dialog').close();choose(n)},'result'));button(pane,'Custom route',()=>{$('dialog').close();choose(4)},'result')};
$('info').onclick=()=>{let el=modal('About   /   The Marathon Brane');for(let [a,t] of [
 ['One archive, three maps','Switch views with a Trace active to keep the same route. Pull a node to stretch the network, let go to watch it settle or flick it to throw. Drag empty space to pan. Tap open space to ripple through the network. Shift-drag to pin, or turn on Pin after every drag under Physics. Select a node to read it. Zoom with + and −. Reset layout clears pins, restores the original nodes and keeps your Trace, zoom and rotation. The map then rests until your next drag or wave. Each map holds its own arrangement until you reload. The map shows 1,298 notes and 5,346 distinct pairs linked in either direction. Tags and self-links are omitted.'],
 ['Sources first','The 954 individual records open on their captured Mirror text. Select Leela note for the vault’s display copy or Karnemir to visit the original page online. Analysis and theory are separate. The graph describes document links. It cannot establish causation.'],
 ['What the archive covers','The local Mirror was captured June 22, 2026. It contains 1,102 entries, including 140 without body text. This edition preserves those gaps. December 10 site snapshot. Game material © Bungie, Inc. Analysis © The Marathon Brane (Bob Discuits), CC BY 4.0. Marathon Brane 2.5 is an independent fan archive.']]){let h=document.createElement('h2');h.textContent=a;el.append(h);block(el,'',t)}
 let r=block(el,'row');r.style.marginTop='20px';link(r,'2.5 source & credits ↗','https://github.com/bobdiscuits/marathon-brane-2.5');link(r,'Original site ↗','https://bobdiscuits.github.io/marathon-brane/');link(r,'Rust engine · MPL 2.0 ↗','https://github.com/bobdiscuits/brane-engine/tree/2075cfbe63d45816789769d6a52688f2f71c3707');link(r,'Source rights ↗','https://github.com/bobdiscuits/marathon-brane/blob/main/CONTENT-LICENSE.md')};
$('tune').onclick=()=>{let pane=modal('Trace controls');for(let [name,low,high,value,cb] of [['Background brightness',35,100,brightness,x=>brightness=x],['Playback speed',35,200,tempo,x=>tempo=x]]){let l=block(pane,'',name+' · '+Math.round(value*100)+'%');let r=document.createElement('input');r.type='range';r.min=low;r.max=high;r.value=Math.round(value*100);r.setAttribute('aria-label',name);r.oninput=()=>{l.textContent=name+' · '+r.value+'%';cb(r.value/100);schedule()};pane.append(r)}block(pane,'ref',reduced.matches?'System reduced motion is on.':'Use the playback slider below an active Trace to pause it at any point.')};
document.onkeydown=e=>{if($('dialog').open)return;if(drag){if(e.key==='Escape')abortGesture();return;}if(e.key==='/'){e.preventDefault();$('find').click()}if(e.key==='Escape'&&document.body.classList.contains('full'))$('expand').click()};
function switchTo(m){abortGesture();finishReset();hidePanel();mode=m;document.body.classList.remove('pulse','atlas','orbit');document.body.classList.add(m);document.title='Marathon Brane · '+m[0].toUpperCase()+m.slice(1);document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',m===el.dataset.mode));unhover();if(ready){useScene();fit();arrange()}}
for(let el of document.querySelectorAll('nav button'))el.onclick=()=>switchTo(el.dataset.mode)
$('expand').onclick=()=>{document.body.classList.toggle('full');fit()};
