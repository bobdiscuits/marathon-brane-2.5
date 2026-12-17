let rotation=0;
function manualDial(){
 if(mode==='orbit'&&look.spin)changeLook({spin:false})
}
function arrange(){
 let slot=$('special');slot.replaceChildren();
 if(mode==='pulse'){
 button(slot,'✧  Surprise me',()=>{let ids=files.map((f,i)=>provenance[f.path]?i:-1).filter(i=>i>=0);const rand=()=>ids[Math.floor(Math.random()*ids.length)];let best=0;
 for(let k=0;k<22;k++){let id=rand(),end=rand(),r=request({op:'trace',id,end});if(r?.length>best){from=id;to=end;best=r.length}if(best>=6)break}
 if(best){choose(4);fit();activateTrace();$('question').textContent='Follow the unexpected.';$('lede').textContent='Two randomly selected records from the archive. Look for a shared detail, or see if the path simply passes through an index.'}},'special')
 }else if(mode==='atlas'){
 button(slot,'Compare passages  ↗',compare,'special')
 }else{
 let r=document.createElement('input');r.type='range';r.min=-180;r.max=180;r.value=Math.round(rotation);r.setAttribute('aria-label','Rotate orbits');let out=button(slot,Math.round(rotation)+'°',()=>{manualDial();rotation=0;r.value=0;out.textContent='0°';base()},'angle');out.title='Reset rotation';r.oninput=()=>{manualDial();rotation=Number(r.value);out.textContent=rotation+'°';base()};slot.prepend(r)
 }}
function compare(){
 let pane=modal('Parallel reading   /   '+(examples[story]?'Mirror · June 22, 2026':'Selected records'));$('dialog').classList.add('wide');let spread=block(pane,'spread');
 for(let [k,i] of [from,to].entries()){let el=block(spread,'column'),f=files[i],p=provenance[f.path],l=examples[story]?.[k+4];block(el,'micro',p?'Mirror   /   '+(l?'L'+l:'L'+p.start+'–'+p.end):category(i));let h=document.createElement('h2');h.textContent=title(i);el.append(h);let lines=(p?files.find(j=>j.path===p.mirror):f).text.split('\n');
 let view=block(el,'fragment',l?lines[l-1]:lines.slice(p?p.start-1:0,p?p.end:undefined).join('\n'));let r=block(el,'row');button(r,'Read in context',()=>read(i,l||0),'mini');if(p)link(r,'Karnemir ↗',p.url)}
}
