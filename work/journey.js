// Choosing endpoints is a draft. Until the second selection succeeds the
// original route, reading position, pins and physics are left alone.
let pick=null;
const picker=elem(document.querySelector('aside'),'section','pickPanel');
picker.id='picker';picker.hidden=true;
function results(container,term,select,defaults,exclude){
 const q=term.trim(),qt=q.toLowerCase();
 let ids;
 if(q){
  const found=request({op:'search',query:q});
  const names=entries.filter(e=>[e.name,niceName(e.id),e.stem].some(v=>v.toLowerCase().includes(qt)));
  const rank=e=>[e.name,niceName(e.id),e.stem].some(v=>v.toLowerCase()===qt)?0:
    e.name.toLowerCase().startsWith(qt)?1:2;
  names.sort((a,b)=>rank(a)-rank(b)||a.name.length-b.name.length);
  ids=[...new Set([...names.map(e=>e.id),...found])];
 }else ids=defaults;
 ids=ids.filter(i=>i!==exclude);
 container.replaceChildren();
 if(!ids.length){block(container,'emptyList','No matches. Try another name or a shorter phrase.');return}
 if(q)block(container,'listCaption',ids.length+' '+(ids.length===1?'match':'matches'));
 let offset=0;
 function page(){
  for(const i of ids.slice(offset,offset+30)){
   const e=entries[i],a=button(container,'',()=>select(i),'result');
   a.dataset.id=i;
   elem(a,'strong','',niceName(i));
   const sub=[e.type,e.section,e.name===niceName(i)?'':e.name].filter(Boolean);
   if(e.source&&e.name===niceName(i))sub.push(files[i].path.split('/').at(-2).replaceAll('-',' '));
   elem(a,'span','',sub.join(' · '));
   if(q&&e.summary&&!pick)elem(a,'small','',e.summary.slice(0,165)+(e.summary.length>165?'…':''));
   if(pick){
    const over=()=>{hover=i;schedule()};
    a.onpointerenter=over;a.onfocus=over;a.onpointerleave=unhover;a.onblur=unhover;
   }
  }
  offset+=30;
  if(ids.length>offset)button(container,'More results',e=>{e.target.remove();page()},'mini');
 }
 page();
}
function findInput(parent,label,onchange){
 const field=block(parent,'findField');field.append(document.querySelector('#find svg').cloneNode(true));
 const q=elem(field,'input');q.type='search';q.placeholder=label;q.setAttribute('aria-label',label);
 q.autocomplete='off';q.spellcheck=false;
 q.oninput=()=>onchange(q.value);
 q.onkeydown=e=>{
  if(e.isComposing)return;
  const first=parent.querySelector('.result');
  if(e.key==='Enter'){e.preventDefault();first?.click()}
  if(e.key==='ArrowDown'){e.preventDefault();first?.focus()}
 };
 return q;
}
function search(term='',top=0){
 if(pick){closeLooks(false);picker.querySelector('input').focus();return}
 const pane=modal('Search the archive');
 const q=findInput(pane,'Search names, records or phrases',show);
 const list=block(pane,'searchResults');
 function show(term){
  const initial=[...new Set([...visited,18,104,143,337,84,86,805,5,...entries.map(e=>e.id)])];
  results(list,term,i=>{openArticle({id:i,results:{term,top:dlg.scrollTop}})},initial);
 }
 q.value=term;show(term);q.focus({preventScroll:true});dlg.scrollTop=top
}
function startFromReader(id){
 rememberPage();const back=pageKey;
 clearReaderURL();resetReader();dlg.close();
 beginPick(id,null,back);
}
function beginPick(start=null,end=null,back=0){
 closeLooks(false);
 hidePanel();unhover();
 if(dlg.open)dlg.close();
 pick={start,end,back,full:document.body.classList.contains('full'),position:picker.parentNode.scrollTop};
 document.body.classList.remove('full');document.body.classList.add('choosing');
 picker.hidden=false;drawPicker();schedule();
}
function drawPicker(){
 const {start,end}=pick,first=start==null,locked=first?end:start;
 unhover();
 picker.replaceChildren();
 const top=block(picker,'pickTop');
 block(top,'micro',first?'New Trace  /  01':'New Trace  /  02');
 button(top,'Cancel',()=>endPick(true),'quiet');
 if(locked!=null){
  const lock=block(picker,'picked');
  elem(lock,'span','',first?'To':'From');
  elem(lock,'strong','',niceName(locked));
  button(lock,'Change',()=>{pick.start=pick.end=null;drawPicker();schedule()},'quiet');
 }
 elem(picker,'h2','',first?'Choose a start':'Choose a destination');
 elem(picker,'p','','Select a node on the map or search the archive.');
 const q=findInput(picker,first?'Search for a starting note':'Search for a destination',show);
 const warning=block(picker,'pickError');warning.setAttribute('role','status');
 const group=block(picker,'listCaption');
 const list=block(picker,'pickResults');
 function show(term){
  warning.textContent='';
  group.textContent=term?'':locked==null?'Start exploring':first?'Suggested starting notes':'Suggested destinations';
  const suggestions=[...new Set([...visited,...(locked==null?[]:recommended(locked).slice(0,4)),18,143,337,104,84,86,805,78,91,937,928,5])];
  results(list,term,selectEndpoint,suggestions,locked);
 }
 show('');picker.parentNode.scrollTop=0;
 if(matchMedia('(pointer:fine)').matches)q.focus({preventScroll:true});
}
function endPick(cancel){
 if(!pick)return;
 const last=pick;pick=null;
 unhover();picker.hidden=true;picker.replaceChildren();
 document.body.classList.remove('choosing');
 if(cancel){
  document.body.classList.toggle('full',last.full);
  picker.parentNode.scrollTop=last.position;
  if(last.back){
   history.replaceState({article:last.back},'',readerURL(pages.get(last.back).item));resumePage(last.back);
  }else $('custom').focus({preventScroll:true});
 }
 schedule();
}
function selectEndpoint(id){
 if(pick)closeLooks(false);
 if(!pick)return;
 if(pick.start==null&&pick.end==null){
  pick.start=id;drawPicker();schedule();return;
 }
 const a=pick.start??id,b=pick.end??id;
 const problem=picker.querySelector('.pickError');
 if(a===b||!request({op:'trace',id:a,end:b})?.length){
  problem.textContent=a===b?'Choose a different note to connect.':'No link path joins these notes. Try another destination.';
  problem.scrollIntoView({block:'nearest'});return;
 }
 endPick(false);
 from=a;to=b;choose(4);activateTrace();
}
function activateTrace(){
 active=true;progress=0;route();
 // Bring a previously panned-away path back into sight without disturbing a visible one.
 if(steps.some(i=>points[i][0]<12||points[i][0]>w-12||points[i][1]<22||points[i][1]>h-24))fitRoute();
}
function editRoute(){
 if(!active){beginPick();return}
 const pane=modal('Build a Trace');
 button(pane,'New Trace',()=>beginPick(),'result');
 button(pane,'Change start · '+niceName(from),()=>beginPick(null,to),'result');
 button(pane,'Change destination · '+niceName(to),()=>beginPick(from),'result');
 button(pane,'Reverse direction',()=>{[from,to]=[to,from];dlg.close();choose(4);activateTrace()},'result');
}
function readStep(k){
 if(!active||steps[k]==null)return;
 const id=steps[k],pair=examples[story];
 let line=pair?(id===from?pair[4]:id===to?pair[5]:0):0;
 // When a large volume connects two stops, open it at the neighboring passage.
 const alongside=[steps[k+1],steps[k-1]].find(j=>j!=null&&entries[j].source?.mirror===files[id].path);
 if(alongside!=null)line=entries[alongside].source.start;
 const related=entries[id].type==='Directory'?[steps[k+1],steps[k-1]].find(j=>j!=null&&entries[j].source):undefined;
 if(related!=null)line=hops.find(h=>h.source===id&&(h.from===related||h.to===related))?.line||0;
 openArticle({id,line,related});
}
function explainHop(h){
 const e=entries[h.source],out=h.source===h.from;
 const line=files[h.source].text.split('\n')[h.line-1]||'';
 if(e.type==='Directory')return out?'Lists this record':'Listed in';
 if(e.type==='Record'&&entries[out?h.to:h.from].type==='Mirror')return out?'Captured in':'Contains this record';
 if(e.type==='Record'&&files[h.source].text.slice(0,files[h.source].text.indexOf(line)).includes('### Cited by')&&entries[out?h.to:h.from].type==='Fan analysis')return out?'Cited by':'Cites this record';
 if(e.type==='Fan analysis'&&/^\s*\[\^.+?\]:/.test(line)&&entries[out?h.to:h.from].type==='Record')return out?'Cites this record':'Cited by';
 return out?'Links to':'Linked from';
}
function openHop(h){
 const id=h.source,related=h.source===h.from?h.to:h.from;
 openArticle({id,line:h.line,variant:entries[id].source?'note':'',related});
}
function route(){
 hops=request({op:'trace',id:from,end:to,avoid:avoided});
 const valid=!!hops?.length,e=examples[story];
 document.body.classList.toggle('tracing',!!active);
 if(active)steps=valid?[from,...hops.map(r=>r.to)]:[];
 const chain=$('chain');chain.replaceChildren();
 const ids=active&&valid?steps:[from,to];
 ids.forEach((id,k)=>{
  const r=block(chain,'stop'),line=e&&id===from?e[4]:e&&id===to?e[5]:0;
  block(r,'index',number(k+1));
  const open=button(r,niceName(id),()=>active&&valid?readStep(k):read(id,line));
  open.title=entries[id].type+' · '+entries[id].name;
  if(active){
   elem(open,'small','stopKind',entries[id].type);
   open.onpointerenter=()=>{hover=id;schedule()};open.onpointerleave=unhover;
  }
  if(k===0||k===ids.length-1){
   if(!e)button(r,'Change',()=>k?beginPick(from):beginPick(null,to),'mini');
   else button(r,'↗',()=>open.click(),'jump').setAttribute('aria-label','Open '+title(id))
  }else button(r,avoided===undefined?'Try without':'Exclude',()=>{avoided=id;reroute()},'mini').title='Find a different path without '+niceName(id);
  if(active&&hops?.[k]){
   const h=hops[k],ref=block(chain,'ref');
   const link=button(ref,explainHop(h)+'  ↗',()=>openHop(h));
   link.title='See the link in '+niceName(h.source)+' · Line '+h.line;
   link.setAttribute('aria-label',explainHop(h)+' · Show link in '+niceName(h.source));
   if(entries[h.source].type==='Directory')ref.classList.add('folder');
  }
 });
 const status=$('status');status.replaceChildren();
 if(active&&valid){
  status.textContent=hops.length+(hops.length===1?' link':' links');
  const share=button(status,'Copy Trace',async()=>{
   const url=withTrace(new URLSearchParams());
   try{await navigator.clipboard.writeText(url);share.textContent='Copied ✓';setTimeout(()=>share.textContent='Copy Trace',1600)}
   catch{const pane=modal('Copy this Trace');const copy=elem(pane,'input');copy.readOnly=true;copy.value=url;copy.select()}
  },'shareTrace');
 }
 $('routeLabel').textContent=active?'Trace':e?'Mirror passages':'Endpoints';
 $('custom').textContent=active?'Edit route':'Build a Trace';
 $('go').disabled=!valid&&!active;
 $('goLabel').textContent=active?(valid?'Read Trace':'Choose another destination'):'Trace connection';
 const actions=$('routeAction');actions.replaceChildren();
 if(avoided!==undefined)button(actions,'Restore '+niceName(avoided),()=>{avoided=undefined;reroute()},'mini');
 if(active&&valid){
  button(actions,'Replay',()=>{progress=0;paused=false;focus=-1;schedule()},'mini');
  button(actions,'Fit route',fitRoute,'mini');
  button(actions,'Step ›',()=>{
   focus=(focus+1)%steps.length;paused=true;progress=(focus+1)/steps.length;
   $('scrub').value=progress*100;schedule()
  },'mini');
 }
 if(active)button(actions,'Clear Trace',()=>{active=false;avoided=undefined;route()},'mini clearTrace');
 if(active&&valid){
  const range=elem(actions,'input');range.type='range';range.id='scrub';range.min=0;range.max=100;
  range.setAttribute('aria-label','Trace progress');range.value=progress*100;
  range.oninput=()=>{paused=true;progress=Number(range.value)/100;focus=-1;schedule()};
 }
 $('outcome').textContent=active?(avoided!==undefined?(valid?'Alternate route. Select a link between stops to see its source.':'There’s no other route without this note. Restore it or choose a different destination.'):(e?.[6]||'Select a stop to read it, or a link between stops to see where the connection comes from.')):'';
 target=active&&valid?1:0;paused=false;focus=-1;unhover();schedule();
}
function reroute(){old=steps.slice();cross=progress;progress=0;route()}
function mapSelection(i){
 if(pick)selectEndpoint(i);
 else if(active&&steps.includes(i))readStep(steps.indexOf(i));
 else read(i);
}
