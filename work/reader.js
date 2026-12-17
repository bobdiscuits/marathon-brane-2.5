// The reader has its own history and scroll positions. The large map stays mounted.
const dlg=$('dialog'),visited=[],pages=new Map();
let book=null,pageKey=0,serial=0,peekTimer=0,pageZoom=1;
const keyOf=item=>item.id+'|'+(item.line||0)+'|'+(item.variant||'')+'|'+(item.section||'');
function mapURL(){
 const url=new URL(location.href);url.hash='';
 if(previewMode!==mode)clearPresetQuery(url);
 if(url.protocol!=='file:')url.searchParams.set('map',mode);
 return url.href;
}
function withTrace(hash){
 if(active&&hops?.length){
  hash.set('trace',[from,to,story,avoided].filter(n=>n!=null).join('.'));
 }
 return mapURL()+'#'+hash;
}
function readerURL(item){
 const hash=new URLSearchParams({note:files[item.id].path.replace(/\.md$/,'')});
 for(const k of ['line','section','variant','related'])if(item[k]!=null&&item[k]!=='')hash.set(k,item[k]);
 return withTrace(hash);
}
function fromURL(){
 const p=new URLSearchParams(location.hash.slice(1)),id=byPath.get(p.get('note')+'.md');
 if(id==null)return null;
 const variant=['note','raw'].includes(p.get('variant'))?p.get('variant'):'';
 const line=Number(p.get('line'));
 const item={id,variant,section:p.get('section')||'',line:Number.isSafeInteger(line)&&line>0?line:0};
 if(p.has('related')&&neighbors[id].includes(+p.get('related')))item.related=+p.get('related');
 return item;
}
function rememberPage(){
 if(!book||!current)return;
 current.scroll=book.scroll.scrollTop;
 current.tab=book.tab;
 current.railScroll=book.list.scrollTop;
}
function resetReader(){
 $('content').replaceChildren();$('close').removeAttribute('title');
 clearTimeout(peekTimer);
 dlg.classList.remove('reading','showRail','hasJourney');
 dlg.querySelectorAll('.readerTools,.readingMeter,.mobileBar,.peek,.journeyBar,.coverRail').forEach(n=>n.remove());
 $('path').replaceChildren();
 book=null;current=null;pageKey=0;historyStack=[];
 document.title='Marathon Brane · '+mode[0].toUpperCase()+mode.slice(1);
}
function clearReaderURL(){
 if(location.hash.startsWith('#note='))history.replaceState(null,'',location.href.split('#')[0]);
}
function read(i,line=0,raw=false){
 openArticle({id:i,line,variant:raw?'note':''});
}
function openArticle(item,restoring=false){
 if(!entries[item.id])return;
 if(!restoring){
  rememberPage();
  if(current&&keyOf(current)===keyOf(item)){book.scroll.scrollTop=0;return}
  if(current)historyStack.push(pageKey);
  pageKey=++serial;
  pages.set(pageKey,{item,trail:historyStack.slice()});
  history.pushState({article:pageKey},'',readerURL(item));
 }
 if(pick)endPick(false);
 current=item;
 const {id}=item,src=articleSource(item),{e,p,mirrored}=src;
 const idx=visited.indexOf(id);if(idx>=0)visited.splice(idx,1);
 visited.unshift(id);visited.splice(16);
 clearTimeout(peekTimer);
 dlg.className='reading';dlg.querySelectorAll('.readerTools,.readingMeter,.mobileBar,.peek,.journeyBar,.coverRail').forEach(n=>n.remove());
 hidePanel();unhover();
 const slot=$('content'),top=$('path'),bar=top.parentNode;
 slot.replaceChildren();top.replaceChildren();$('close').title='Close reader and return to map';
 $('close').setAttribute('aria-label','Close');
 const back=()=>{
  if(historyStack.length)return history.back();
  if(item.results){const {term,top}=item.results;clearReaderURL();resetReader();search(term,top);return}
  dlg.close();
 };
 const prev=button(top,historyStack.length?'← Back':item.results?'← Results':'← Map',back,'goBack');
 prev.title=historyStack.length?'Previous article':'Return to map';
 const headerTitle=elem(top,'span','liveTitle',niceName(id));
 headerTitle.prepend(elem(document.createDocumentFragment(),'span','topType',e.type));
 const tools=block(bar,'readerTools');$('close').before(tools);
 if(mode==='atlas')addDayButton(tools);
 const size=button(tools,'Aa',()=>{
  pageZoom=pageZoom===1?1.16:pageZoom>1?.91:1;
  book.scroll.style.setProperty('--textZoom',pageZoom);updateReading();
 },'fontSwitch');size.title='Change text size';size.setAttribute('aria-label',size.title);
 const copy=button(tools,'Copy link',async()=>{
  try{await navigator.clipboard.writeText(readerURL(item));copy.textContent='Copied ✓';setTimeout(()=>copy.textContent='Copy link',1600)}
  catch{const input=elem(tools,'input','urlFallback');input.readOnly=true;input.value=readerURL(item);input.select();input.onblur=()=>input.remove()}
 },'copyLink');
 const pin=button(tools,'',()=>{setPin(id,!scene.pins.has(id));pinLabel()},'pinAction');
 function pinLabel(){pin.textContent=scene.pins.has(id)?'Unpin node':'Pin node';pin.setAttribute('aria-pressed',scene.pins.has(id))}
 pinLabel();
 const meter=block(bar,'readingMeter');
 const center=block(slot,'readerSpread'),scroll=elem(center,'section','pageScroll');scroll.tabIndex=0;scroll.setAttribute('aria-label','Article');
 scroll.style.setProperty('--textZoom',pageZoom);
 const paper=elem(scroll,'article','paper'),intro=block(paper,'kicker');
 const kind=mirrored?'Original record':p?'Leela note':e.type;
 const stamp=elem(intro,'span','kindStamp',kind);stamp.dataset.kind=e.type;
 elem(intro,'span','contextName',e.section);
 if(item.variant==='raw')elem(intro,'span','','Raw source');
 const heading=elem(paper,'h1','readerTitle',e.name);
 heading.tabIndex=-1;
 document.title=e.name+' · Marathon Brane';
 const details=block(paper,'byline');
 if(mirrored||e.type==='Mirror'){
  outbound(details,'Karnemir ↗',p?.url||e.author);
  elem(details,'span','','Captured 22 June 2026');
 }else if(e.type==='Directory'){
  elem(details,'span','',neighbors[id].filter(k=>entries[k].source).length+' records');
 }else{
  elem(details,'span','',e.type==='Fan analysis'?'The Marathon Brane':'Archive notes');
  elem(details,'span','',e.size+' min read');
 }
 button(details,neighbors[id].length+' connections',()=>showRail('links'),'viewLinks');
 const body=block(paper,'prose');body.id='note';body.classList.toggle('recordText',!!mirrored||e.type==='Mirror');
 const {refs,sections}=typeset(body,src,item);
 const rail=elem(center,'section','readerRail');rail.setAttribute('aria-label','Explore this note');
 const railHead=block(rail,'railHead');
 const traceBtn=parent=>{
  const t=button(parent,'Trace from here',()=>startFromReader(id),'traceHere');
  t.prepend(document.querySelector('#go svg').cloneNode(true));return t;
 };
 traceBtn(railHead);
 const graph=block(rail,'miniMap');
 neighborhood(graph,id);
 const tabs=block(rail,'readerTabs'),list=block(rail,'readerList');
 const mobile=block(dlg,'mobileBar');
 button(mobile,'Map',()=>dlg.close(),'mapBack');
 button(mobile,'Explore',()=>dlg.classList.contains('showRail')?hideRail():showRail(book.tab),'railOpener');
 traceBtn(mobile);
 button(dlg,'',hideRail,'coverRail').setAttribute('aria-label','Close article tools');
 const peek=block(dlg,'peek');peek.hidden=true;
 const topLevel=sections.filter(s=>s.major);
 book={src,scroll,paper,body,rail,list,tabs,meter,refs,sections,outline:topLevel.length>=2?topLevel:sections,peek,headerTitle};
 const end=block(paper,'articleEnd');
 button(end,'↑ Top',()=>{scroll.scrollTop=0},'');
 button(end,'View source',()=>showRail('source'),'');
 if(neighbors[id].length){
  const more=block(paper,'further');
  elem(more,'h3','','Continue exploring');
  for(const j of recommended(id).slice(0,4))linkRow(more,j);
  button(more,'All '+neighbors[id].length+' connections →',()=>showRail('links'),'moreLinks');
 }
 for(const [key,label] of [['contents','Contents'],['links','Links'],['source','Source']]){
  if(key==='contents'&&!sections.length)continue;
  const tab=button(tabs,label,()=>switchRail(key),'railTab');tab.dataset.tab=key;
 }
 switchRail(item.tab||(sections.length?'contents':'links'));
 if(item.railScroll)list.scrollTop=item.railScroll;
 const pos=active?steps.indexOf(id):-1;
 if(pos>=0&&steps.length>1)readingJourney(pos);
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
 heading.focus({preventScroll:true});
 if(item.scroll!=null)scroll.scrollTop=item.scroll;
 else if(item.section)jumpSection(item.section);
 else if(item.line){
  const target=body.querySelector('mark');
  if(target)scrollToPart(target,true);
 }
 scroll.onscroll=updateReading;
 updateReading();
}
function resumePage(key){
 const page=pages.get(key);if(!page)return;
 pageKey=key;historyStack=page.trail.slice();
 openArticle(page.item,true);
}
window.addEventListener('popstate',ev=>{
 if(!ready)return;
 rememberPage();
 if(pick)endPick(false);
 if(!ev.state?.article)restoreTrace();
 if(ev.state?.article&&pages.has(ev.state.article))resumePage(ev.state.article);
 else if(fromURL()){
  const item=fromURL();historyStack=[];pageKey=++serial;
  pages.set(pageKey,{item,trail:[]});history.replaceState({article:pageKey},'',location.href);openArticle(item,true);
 }else if(dlg.open)dlg.close();
});
function restoreTrace(){
 const params=new URLSearchParams(location.hash.slice(1));
 const trace=params.get('trace');
 if(trace&&/^\d+\.\d+\.[0-4](?:\.\d+)?$/.test(trace)){
  const [a,b,s,skip]=trace.split('.').map(v=>v===''?undefined:Number(v));
  if(entries[a]&&entries[b]&&a!==b&&(skip==null||entries[skip])&&request({op:'trace',id:a,end:b,avoid:skip})?.length){
   from=a;to=b;choose(examples[s]?.[0]===a&&examples[s][1]===b?s:4);avoided=skip;activateTrace();
  }
  if(!fromURL())history.replaceState(null,'',mapURL());
 }
}
function restoreInitialPage(){
 restoreTrace();
 const item=fromURL();if(!item)return;
 history.replaceState(null,'',location.href.split('#')[0]);openArticle(item);
}
function updateReading(){
 if(!book)return;
 const {meter,scroll,list,tab,headerTitle}=book;
 const top=scroll.scrollTop;
 meter.style.transform='scaleX('+Math.min(1,top/Math.max(1,scroll.scrollHeight-scroll.clientHeight))+')';
 headerTitle.classList.toggle('inView',top>80||!!current.line);
 if(tab==='contents'){
  let activeSection=0;
  for(const [i,s] of book.outline.entries())if(s.node.offsetTop<=top+100)activeSection=i+1;
  if(book.section!==activeSection){
   book.section=activeSection;
   list.querySelector('.here')?.classList.remove('here');
   list.children[activeSection]?.classList.add('here');
  }
 }
 book.peek.hidden=true;
}
function scrollToPart(el,center=false){
 if(!el||!book)return;
 hideRail();
 const s=book.scroll,rect=el.getBoundingClientRect();
 const gap=dlg.classList.contains('hasJourney')?72:28;
 s.scrollTop+=rect.top-s.getBoundingClientRect().top-(center?Math.max(gap,(s.clientHeight-rect.height)*.38):gap);
}
function jumpSection(name){
 const found=book.sections.find(s=>anchorKey(s.text)===anchorKey(name));
 if(found)scrollToPart(found.node);
 else if(anchorKey(name)===anchorKey(entries[current.id].name))book.scroll.scrollTop=0;
}
function followFootnote(key){
 const row=book.refs.get(key),links=row?.querySelectorAll('[data-preview]');
 if(links?.length===1){links[0].click();return}
 if(row){scrollToPart(row,true);row.classList.add('lit');setTimeout(()=>row.classList.remove('lit'),2200)}
}
function showRail(tab){
 dlg.classList.add('showRail');switchRail(tab);
}
function hideRail(){dlg.classList.remove('showRail')}
function recommended(id){
 const group=k=>entries[k].type===entries[id].type?1:0;
 const list=neighbors[id].slice().sort((a,b)=>group(a)-group(b)||neighbors[b].length-neighbors[a].length||a-b);
 const core=neighbors[id].filter(k=>entries[k].type==='Fan analysis').sort((a,b)=>neighbors[b].length-neighbors[a].length);
 const records=neighbors[id].filter(k=>entries[k].source).sort((a,b)=>a-b);
 return [...new Set([...(active?steps.filter(k=>list.includes(k)):[]),...core.slice(0,3),...records.slice(0,3),...list])];
}
function linkRow(parent,id){
 const a=noteLink(parent,id,'');a.classList.add('relatedRow');
 elem(a,'span','',niceName(id));elem(a,'small','',entries[id].type+' · '+entries[id].section);
 return a;
}
function switchRail(key){
 if(!book)return;
 const {list,tabs,src,outline}=book,{e,p}=src,id=e.id;
 book.tab=key;book.section=-1;
 for(const t of tabs.children)t.setAttribute('aria-pressed',t.dataset.tab===key);
 list.replaceChildren();list.scrollTop=0;
 if(key==='contents'){
  button(list,'Overview',()=>{hideRail();book.scroll.scrollTop=0},'tocLink');
  for(const s of outline)button(list,s.text,()=>scrollToPart(s.node),'tocLink');
  updateReading();
 }else if(key==='links'){
  const ids=recommended(id);
  if(!ids.length)block(list,'explain','No other notes link to this record yet.');
  const filter=ids.length>8?elem(list,'input','filterLinks'):null;
  if(filter){filter.type='search';filter.placeholder='Filter '+ids.length+' connections';filter.setAttribute('aria-label',filter.placeholder)}
  const links=ids.map(j=>linkRow(list,j));
  if(filter)filter.oninput=()=>{const q=filter.value.trim().toLowerCase();links.forEach((a,k)=>a.hidden=!(a.textContent+' '+entries[ids[k]].name).toLowerCase().includes(q))};
 }else{
  block(list,'micro','Source details');
  block(list,'sourceFile',src.file.path+(p&&src.mirrored?' · lines '+p.start+'–'+p.end:''));
  if(p){
   button(list,src.mirrored?'Leela note':'Captured passage',()=>openArticle({id,variant:src.mirrored?'note':''}),'sourceEntry');
   button(list,'Full Mirror',()=>openArticle({id:byPath.get(p.mirror),line:src.mirrored&&current.line||p.start}),'sourceEntry');
  }
  if(p||e.author)outbound(list,'Open on Karnemir ↗',p?.url||e.author);
  button(list,current.variant==='raw'?'Reading view':'Raw Markdown',()=>openArticle({id,variant:current.variant==='raw'?'':'raw',line:current.variant==='note'?0:current.line}),'sourceEntry');
  block(list,'explain',p||e.type==='Mirror'?'Game text © Bungie, Inc. Captured via Karnemir on June 22, 2026.':'Archive commentary by Bob Discuits. The linked records contain the original passages.');
 }
}
function readingJourney(pos){
 dlg.classList.add('hasJourney');
 const strip=block(book.scroll,'journeyBar');book.paper.before(strip);
 const prev=button(strip,'←',()=>readStep(pos-1),'journeyPrev');
 prev.setAttribute('aria-label','Previous stop');prev.disabled=!pos;
 const stepLabel=button(strip,'Trace  '+(pos+1)+' / '+steps.length,()=>dlg.close(),'journeyIndex');
 stepLabel.title='Return to route';
 if(pos<steps.length-1){
  const next=button(strip,'Next · '+niceName(steps[pos+1])+' →',()=>readStep(pos+1),'journeyNext');
  next.title='Next stop · '+niceName(steps[pos+1]);
 }else button(strip,'Finish Trace ✓',()=>dlg.close(),'journeyNext');
}
function neighborhood(root,id){
 const ids=recommended(id);if(!ids.length){root.hidden=true;return}
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 320 198');svg.setAttribute('aria-hidden','true');root.append(svg);
 function shape(tag,attr){
  const s=document.createElementNS(svg.namespaceURI,tag);
  for(const [k,v] of Object.entries(attr))s.setAttribute(k,v);
  svg.append(s);return s;
 }
 const layout=[[76,54],[245,48],[251,145],[60,139],[155,168],[160,23]];
 if(ids.length===1)layout[0]=[235,48];
 for(let r of [35,66,96])shape('circle',{cx:160,cy:94,r,class:'orbitLine'});
 const positions=ids.map((j,k)=>{
  const a=k*2.39996+j*.07,dist=50+(j*47%101);
  return layout[k]||[160+Math.cos(a)*dist,94+Math.sin(a)*dist*.56];
 });
 const rgb=j=>entries[j].source?'var(--r)':entries[j].type==='Mirror'?'var(--m)':'var(--a)';
 positions.forEach(([x,y],k)=>{
  shape('line',{x1:160,y1:94,x2:x,y2:y,stroke:rgb(ids[k]),opacity:k<6?.53:.095,'stroke-width':k<6?1.1:.6});
  if(k>=6)shape('circle',{cx:x,cy:y,r:1.4,fill:rgb(ids[k]),opacity:.6,stroke:'none'});
 });
 for(const [k,j] of ids.slice(0,6).entries()){
  const small=niceName(j).replace(/^Public Access Terminal/,'Terminal').replace(/^Marathon \(2026\)/,'Marathon ’26').replace(/^Engineering • Doors/,'Doors').replace(/^The Marathon Incident/,'The Incident').replace(/^Docking Bay One/,'Bay One');
  const [x,y]=positions[k],a=noteLink(root,j,small);
  a.className='miniStar';a.style.left=x/3.2+'%';a.style.top=y/1.98+'%';a.style.setProperty('--star',rgb(j));a.title=niceName(j);
 }
 const label=block(root,'starCenter',niceName(id));label.title=niceName(id);
}
function dismissPreview(){clearTimeout(peekTimer);if(book)book.peek.hidden=true}
function showPreview(e){
 if(!book||!matchMedia('(hover:hover)').matches)return;
 const a=e.target.closest('[data-preview]');if(!a)return;
 dismissPreview();
 peekTimer=setTimeout(()=>{
  if(!book||!a.isConnected)return;
  const id=+a.dataset.preview,e=entries[id],peek=book.peek;
  peek.replaceChildren();block(peek,'micro',e.type+' · '+e.section);
  elem(peek,'strong','',e.name);
  const text=e.summary||articleSource({id}).lines.slice(e.source?e.source.start-1:e.start,e.source?e.source.end:e.start+15).map(shortText).filter(s=>s.length>45&&!s.startsWith('<')&&!s.startsWith('!['))[0];
  if(text)block(peek,'',text.length>195?text.slice(0,192)+'…':text);
  peek.hidden=false;
  const pos=a.getBoundingClientRect();
  peek.style.left=Math.max(9,Math.min(innerWidth-peek.offsetWidth-12,pos.left))+'px';
  peek.style.top=(pos.top<peek.offsetHeight+16?pos.bottom+9:pos.top-peek.offsetHeight-9)+'px';
 },275);
}
dlg.addEventListener('pointerover',showPreview);
dlg.addEventListener('pointerout',dismissPreview);
dlg.addEventListener('cancel',e=>{
 if(dlg.classList.contains('showRail')){e.preventDefault();hideRail()}
});
