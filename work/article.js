// Vault content is text, including angle-bracketed terminal commands.
const byPath=new Map(), stems=new Map(), entries=[], captures=new Map();
function elem(parent,tag,cls='',text=''){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 parent.append(el);
 return el;
}
const tidy=s=>s.replace(/\\([*~_#.\-=>\[\]|\\])/g,'$1').replace(/\u00a0/g,' ');
const shortText=s=>tidy(s).replace(/\[\[([^|\]]+?)(?:\|([^\]]+))?\]\]/g,(_,a,b)=>b||a.split('/').pop())
 .replace(/\[\^[^\]]+\]/g,'').replace(/\*{1,2}|^>\s*/g,'').trim();
function indexArticles(){
 files.forEach(({path,text},id)=>{
  byPath.set(path,id);
  const stem=path.split('/').pop().slice(0,-3);
  if(!stems.has(stem))stems.set(stem,[]);
  stems.get(stem).push(id);
  const fm=text.match(/^---\n([\s\S]*?)\n---\n/);
  const field=k=>(fm?.[1].match(new RegExp('^'+k+': *(.*)$','m'))?.[1]||'').replace(/^"|"$/g,'');
  const name=shortText(text.match(/^# (.*)$/m)?.[1]||title(id));
  const kind=field('type'),source=provenance[path];
  const type=source?'Record':kind==='mirror'?'Mirror':kind==='leela-landing'?'Directory':path.startsWith('Brane/')?'Fan analysis':'Guide';
  const game=shortText(field('game')),section=game||({mirror:'Karnemir',landing:'Index'}[kind]||kind||'Archive');
  const intro=field('summary')||text.match(/^> \[!tip\].*\n> (.+)$/m)?.[1]||text.match(/^SUMMARY: *(.*)$/m)?.[1]||'';
  entries[id]={id,name,stem,kind,section,type,source,author:field('source_url'),start:fm?fm[0].split('\n').length:1,
   summary:shortText(intro),size:Math.max(1,Math.ceil(shortText(text.slice(fm?.[0].length||0).split('\n## Sources')[0]).split(/\s+/).length/230))};
  if(source)captures.set(source.mirror+'@'+source.titleLine,id);
 });
}
function resolveNote(target,i){
 let path=target.trim().replace(/^\/|\.md$/ig,'');
 try{path=decodeURIComponent(path)}catch{}
 if(!path)return i;
 if(path.startsWith('../')||path.startsWith('./')){
  const parts=files[i].path.split('/');parts.pop();
  for(const segment of path.split('/')) {
   if(segment==='..')parts.pop();
   else if(segment!=='.')parts.push(segment);
  }
  path=parts.join('/');
 }
 const full=byPath.get(path+'.md');
 if(full!=null)return full;
 const ids=stems.get(path)||[];
 if(ids.length===1)return ids[0];
 const linked=ids.filter(id=>neighbors[i].includes(id));
 return linked.length===1?linked[0]:undefined;
}
function niceName(i){
 const e=entries[i];
 return title(i)!==e.stem?title(i):e.name;
}
const anchorKey=s=>shortText(s).toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu,'');
function outbound(parent,name,url){
 if(!/^(https?:\/\/|mailto:)/i.test(url))return parent.append(name);
 const a=elem(parent,'a','outside',name||'Original page ↗');
 a.href=url;a.target='_blank';a.rel='noopener noreferrer';
 return a;
}
function noteLink(parent,id,label,section=''){
 if(id==null){parent.append(label);return}
 const a=elem(parent,'a','wikilink',label);
 a.href=readerURL({id,section});a.dataset.preview=id;
 a.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  if(id===current?.id&&section){jumpSection(section);return}
  openArticle({id,section});
 };
 return a;
}
// A narrow grammar for wikilinks, notes, emphasis and citations.
// Never interpolate an archive string into HTML or request an archived image.
function inline(parent,s,id,depth=0){
 if(depth>4){parent.append(tidy(s));return}
 const tokens=/\\[*~_\-#\.=>\[\]|\\]|\[\[([^\]\n]+)\]\]|\[\^([^\]\n]+)\]|(!?)\[((?:\\[^\n]|\[[^\]\n]*\]|[^\[\]\\\n])*)\]\((<[^>\n]+>|(?:[^()\n]|\([^()\n]*\))+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\x60([^\x60\n]+)\x60/g;
 let n=0;
 for(const m of s.matchAll(tokens)){
  parent.append(s.slice(n,m.index));n=m.index+m[0].length;
  const [,wiki,foot,img,caption,dest,bold,italic,code]=m;
  if(wiki){
   const [ref,alias]=wiki.replace(/\\\|/g,'|').split('|');
   const [file,...fragments]=ref.split('#'),section=fragments.join('#');
   noteLink(parent,resolveNote(file,id),alias||section||file.split('/').pop(),section);
  }else if(foot){
   const sup=elem(parent,'sup');
   const cite=button(sup,foot,()=>followFootnote(foot),'cite');
   cite.dataset.cite=foot;cite.setAttribute('aria-label','Source '+foot);
  }else if(dest){
   const url=dest.replace(/^<|>$/g,''),label=tidy(caption).replace(/^\x60|\x60$/g,'');
   if(/^(https?:\/\/|mailto:)/i.test(url))outbound(parent,img?'View archived image ↗':label,url);
   else{
    const [file,fragment]=url.split('#');
    noteLink(parent,resolveNote(file.replace(/^\.\//,''),id),label||file,fragment);
   }
  }else if(bold||italic)inline(elem(parent,bold?'strong':'em'),bold||italic,id,depth+1);
  else if(code)elem(parent,'code','',code);
  else parent.append(tidy(m[0]));
 }
 parent.append(s.slice(n));
}
function articleSource(item){
 const {id,variant}=item,e=entries[id],p=e.source;
 const mirrored=p&&variant!=='note',file=mirrored?files[byPath.get(p.mirror)]:files[id];
 const lines=file.text.split('\n');
 const start=mirrored?p.start:variant==='raw'?1:e.start;
 const end=mirrored?p.end:lines.length;
 return {e,p,file,lines,start,end,mirrored};
}
function renderDirectory(body,src,item){
 const ids=[];
 for(const m of src.file.text.matchAll(/<a [^>]*data-p="([^"]+)"[^>]*>(.*?)<\/a>/g)){
  const path=m[1].replace(/&amp;/g,'&').replace(/&#(?:x27|39);/g,"'").replace(/&quot;/g,'"');
  const id=byPath.get(path);
  if(id!=null)ids.push(id);
 }
 for(const i of neighbors[item.id])if(entries[i].source&&!ids.includes(i))ids.push(i);
 const head=block(body,'directoryHead');
 const q=elem(head,'input');q.placeholder='Find a record in this collection';q.type='search';q.setAttribute('aria-label',q.placeholder);
 const list=block(body,'directoryList');
 const rows=ids.map((i,k)=>{
  const a=noteLink(list,i,niceName(i));a.dataset.entry=i;
  const tag=entries[i].stem.match(/\(([a-z0-9]{6})\)$/i);
  if(tag)elem(a,'small','recordCode',tag[1]);
  a.prepend(elem(document.createDocumentFragment(),'span','itemNo',number(k+1)));
  if(item.related===i){a.dataset.line=item.line;a.classList.add('citedRow');elem(a,'mark','','Linked record')}
  return a;
 });
 const empty=block(list,'emptyList','No matching records');empty.hidden=true;
 q.oninput=()=>{const term=q.value.trim().toLowerCase();let found=0;
  rows.forEach((a,k)=>{a.hidden=!(entries[ids[k]].name+' '+entries[ids[k]].stem+' '+files[ids[k]].text).toLowerCase().includes(term);if(!a.hidden)found++});
  empty.hidden=!!found;
 };
}
function typeset(body,src,item){
 const {lines,e,start,end,mirrored,file}=src,id=item.id,original=mirrored||e.type==='Mirror';
 const refs=new Map(),sections=[];
 const markLine=(node,k)=>{
  node.dataset.line=k;
  if(item.line===k){
   const mark=document.createElement('mark');mark.append(...node.childNodes);node.append(mark);
  }
 };
 const record=(parent,tag,cls,text,k)=>{
  const el=elem(parent,tag,cls);inline(el,text,id);markLine(el,k);return el;
 };
 if(item.variant==='raw'){
  const pre=elem(body,'pre','rawText');
  for(let k=start;k<=end;k++){
   let row=elem(pre,'span','rawLine',lines[k-1]||' ');markLine(row,k);
  }
 }else if(e.type==='Directory')renderDirectory(body,src,item);
 else{
  let quote=null,list=null,table=null,code=null,first=true,comment=false;
  for(let k=start;k<=end;k++){
   let s=lines[k-1].trim(),m;
   if(!original&&s.startsWith('<!--'))comment=true;
   if(comment){if(s.includes('-->'))comment=false;continue}
   if(/^~~~|^\x60\x60\x60/.test(s)&&!original){code=code?null:elem(body,'pre','codeBlock');continue}
   if(code){code.append(s+'\n');continue}
   if(!s){quote=list=table=null;continue}
   if(!mirrored&&first&&s.startsWith('# ')){first=false;continue}
   first=false;
   if(s==='['){
    let close=k;
    while(close<Math.min(k+8,end)&&!lines[close].startsWith(']('))close++;
    if(close<end&&lines[close].startsWith('](')){
     const caption=lines.slice(k,close).join(' ').trim();
     if(caption)record(body,'p','sourceNav','['+(caption.startsWith('![')?'Open linked media ↗':caption)+lines[close],k);
     k=close+1;continue;
    }
   }
   s=s.replace(/^\[!\[([^\]]*)\]\(https?:\/\/[^)]+\)\]\((https?:\/\/[^)]+)\)$/,(_,name,url)=>'['+(name||'Open linked media')+' ↗]('+url+')');
   if(/^#+$/.test(s))continue;
   if(/^\[\s*\]\(https?:/.test(s))continue;
   if(!s.startsWith('>'))quote=null;
   if(!/^[-*+] |^\d+[.)] /.test(s))list=null;
   if(!s.startsWith('|'))table=null;
   if((m=s.match(/^(#{1,5})\s+(.+)$/))){
    const heading=record(body,m[1].length<3||e.type==='Mirror'?'h2':'h3','sectionName',m[2],k);
    sections.push({text:heading.textContent,node:heading,major:heading.tagName==='H2'});
    const capture=captures.get(file.path+'@'+k);
    if(capture!=null)noteLink(heading,capture,'Open record →').classList.add('openCapture');
   }else if(!original&&(m=s.match(/^\[\^([^\]]+)\]:\s*(.*)$/))){
    const row=block(body,'footRow');elem(row,'span','footNumber',m[1]);const val=block(row,'footValue');
    inline(val,m[2],id);markLine(val,k);refs.set(m[1],row);
   }else if(!original&&s.startsWith('>')){
    s=s.replace(/^>\s?/,'');
    if(!quote)quote=elem(body,'blockquote','quote');
    if((m=s.match(/^\[!\w+\][+-]?\s*(.*)$/))){quote.classList.add('brief');record(quote,'h3','',m[1],k)}
    else if(s)record(quote,'p','',s,k);
   }else if(!original&&(m=s.match(/^([-*+]|\d+[.)]) (.+)$/))){
    if(!list)list=elem(body,/^\d/.test(m[1])?'ol':'ul');
    record(list,'li','',m[2],k);
   }else if(s.startsWith('|')&&(table||/^\s*\|[\s:|\-]+$/.test(lines[k]||''))){
    if(/^\|[\s:|\-]+$/.test(s))continue;
    let tag=table?'td':'th';
    if(!table)table=elem(block(body,'tableScroll'),'table');
    let tr=elem(table,'tr');for(const cell of s.replace(/^\||\|$/g,'').split(/(?<!\\)\|/))record(tr,tag,'',cell.trim(),k);
   }else if(/^\\?={6,}$|^-{3,}$|^\*{3,}$/.test(s))elem(body,'hr');
   else if(original&&(m=tidy(s).match(/^(\[[^\]]{1,24}\]\s*:|[A-Z][A-Z \-]{1,25}:)\s*(.+)$/))){
    const row=elem(body,'p',m[1][0]==='['?'dialogue':'field');
    elem(row,'b','fieldName',m[1]);row.append(' ');inline(row,m[2],id);markLine(row,k);
   }else {
    const row=record(body,'p',/^(<.*>|ANALYZING.*)$/.test(s)?'machine':'',s,k);
    if(s.startsWith('[[')&&s.endsWith('↓]]'))row.classList.add('nextReads');
   }
  }
 }
 for(const cite of body.querySelectorAll('[data-cite]')){
  const links=refs.get(cite.dataset.cite)?.querySelectorAll('[data-preview]');
  if(links?.length===1){cite.dataset.preview=links[0].dataset.preview;cite.title=niceName(+cite.dataset.preview)}
 }
 return {refs,sections};
}
