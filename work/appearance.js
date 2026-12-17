// The archive, simulation and camera never own display preferences.
// Theme colors are six-digit sRGB so the CSS, canvas and GL paths agree.
const palettes={pulse:[
 ['Aurora','080c1a f4f6ff aab7d1 131a30 84f6d7 8bfbde 91b5ff e79ffb fec889 7896e8 383f9a'],
 ['Ultraviolet','100922 f4ebff bdaadd 211436 e0a2ff bda4ff ee8ddf 75e1fe ffe593 a28ceb 6418aa'],
 ['Ember','150c11 fff4e8 ddbfae 2a1519 ffad77 ff9d81 ffd080 eb8faf 8bfee3 e88262 942c1d'],
 ['Lagoon','041719 e2fff6 9bc8c0 0b282b 6dfee5 87ffde 65bfce d6ed9e ffb790 62b4ad 136d71'],
 ['Glacier','060f20 e6f5ff adccdc 12233c 92e6ff dcffff 74bdff b7b2ff ffda8f 83bbdf 005dbd'],
 ['Quartz','0d0f13 f1f4fa b0b9c9 1c1f26 e3efff f5fbff 94a6bd bcb4cf ffb384 8692a4 404957']
],atlas:[
 ['Parchment','f6f2e7 262821 5f6256 f6f2e7 a33920 ac3f24 256360 795c86 c93512 285752 517764',true],
 ['Midnight','09171e e9e5d8 a5b9bd 10252c f4c689 f6b973 86c8ca c3abdb ffe282 629ea9 4b9ca2'],
 ['Pine','0b1916 e9ebd7 a6bbab 162a23 d3d992 e0b473 83c59e babab0 ffb491 6b9781 54996e'],
 ['Graphite','121418 e8e6e3 b6b5bb 1e2026 cec9be e4ded4 989eaa c8b8c7 f8ac73 92969e 7d808d'],
 ['Cobalt','0b1a32 e3efff a6c0dd 102948 9bdcfa f6d595 83c9ff c6b5f6 ffd660 76ace1 2c86d5'],
 ['Sandstone','ded2ba 30281e 584b3b e5dac6 863322 882a1b 2c544a 634b74 a22a0e 485643 82593b',true]
],orbit:[
 ['Eclipse','050b12 f0f6fa 9cadbd 0d1924 ff9455 ff8440 85daf8 f9deb1 ffe38c 5698bf 125b83'],
 ['Phosphor','03110e dcffdf 96bcab 0b241e 89f9a7 b8ff82 6ce2ad 94e4fc ffd058 4bb688 0c6b41'],
 ['Ion','050b1f e2f3ff 9fbad9 121d33 6ad7ff c5faff 699ffe cf9dff fff0a6 598bd3 1456bc'],
 ['Redshift','14070d ffeee6 d3a8ad 260e15 ff7165 ff6751 ffb291 f8e1c3 70fffa c45a55 aa2825'],
 ['Solar','120f08 fff6de c5bda7 241e13 ffc258 ffaa23 eadcab 8dd4cd 62f9fb cba05b 996519'],
 ['Pulsar','100b19 fdf3ff b9abc5 1e142c e6a2ff fa96b6 b3a7ff 5fefdd ffe698 9a82dc 7a3aae']
]};
const projections={
 pulse:[['Nebula','Colored clouds gather around the clusters.'],['Filaments','Follow the brightest hubs and their links.'],['Fireflies','Pull a node or send a wave to leave light trails.']],
 atlas:[['Relief','Shaded contours rise where notes gather.'],['Etching','Fine contour lines on a quiet field.'],['Survey','A measured grid with marks at the regional centers.']],
 orbit:[['Orrery','Twelve tracks surround the core. Drag the dial to rotate.'],['Radar','A circular scan seen from directly above.'],['Inclined','A low, tilted view across the orbital plane.']]
};
const tiltFor=view=>({orrery:35,inclined:62,radar:0}[view]??35);
const preferenceRanges={tilt:[0,72],tone:[0,100],spread:[55,155],glow:[0,200],size:[60,185],links:[0,200],saturation:[0,140],terrain:[0,100],traceGlow:[0,200],stroke:[50,240],context:[35,100],speed:[35,200]};
const colorKeys=['analysis','records','mirror','trace','link'];
const keyFor=m=>'marathon-brane.appearance.v1.'+m;
const paletteId=p=>p[0].toLowerCase();
const presetFor=(m,name)=>palettes[m].find(p=>paletteId(p)===name)||palettes[m][0];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const byteHex=x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0');
const hexRGB=v=>'#'+v.map(byteHex).join('');
function luminance(hex){
 const a=rgb(hex).map(n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return .2126*a[0]+.7152*a[1]+.0722*a[2]
}
function contrast(a,b){
 const l=luminance(a)+.05,r=luminance(b)+.05;
 return Math.max(l,r)/Math.min(l,r)
}
function mixInk(a,b,t){
 const other=rgb(b);return hexRGB(rgb(a).map((v,i)=>v+(other[i]-v)*t));
}
function chroma(hex,amount){
 if(amount===100)return hex;
 const v=rgb(hex),y=v[0]*.2126+v[1]*.7152+v[2]*.0722;
 return hexRGB(v.map(n=>y+(n-y)*amount/100))
}
function defaultsFor(m,name){
 const p=presetFor(m,name),atlas=m==='atlas',pulse=m==='pulse';
 return {palette:paletteId(p),view:projections[m][0][0].toLowerCase(),
  tilt:35,tone:p[2]?95:50,spread:100,glow:atlas?(p[2]?0:46):pulse?105:92,terrain:88,saturation:100,links:100,size:100,
  labels:'regions',shape:m==='orbit'?'squares':'dots',grid:true,effects:true,spin:false,
  stroke:100,traceGlow:atlas&&p[2]?0:100,context:71,speed:100,
  analysis:'',records:'',mirror:'',trace:'',link:''}
}
function safeLook(m,value){
 const src=value&&typeof value==='object'?value:{};
 const v=defaultsFor(m,src.palette);
 for(const [k,[min,max]] of Object.entries(preferenceRanges))
  if(Number.isFinite(src[k]))v[k]=Math.round(Math.max(min,Math.min(max,src[k])));
 for(const k of colorKeys)if(typeof src[k]==='string'&&/^#[0-9a-f]{6}$/i.test(src[k]))v[k]=src[k];
 const allowed={labels:['off','regions','more'],shape:['dots','squares','diamonds'],view:projections[m].map(p=>p[0].toLowerCase())};
 for(const [k,values] of Object.entries(allowed))if(values.includes(src[k]))v[k]=src[k];
 if(!Number.isFinite(src.tilt))v.tilt=tiltFor(v.view);
 for(const k of ['grid','effects','spin'])if(typeof src[k]==='boolean')v[k]=src[k];
 return v
}
let canRemember=true;
function loadLook(m){
 try{return safeLook(m,JSON.parse(localStorage.getItem(keyFor(m))))}
 catch{canRemember=false;return defaultsFor(m)}
}
const looks=Object.fromEntries(layoutNames.map(m=>[m,loadLook(m)]));
let look,scheme,styleRevision=0,styleSection='Looks',inspecting=null,previewMode='';
let orbitAspect=.82,roll=0,rollCos=1,rollSin=0;
const atlasMemory={day:defaultsFor('atlas','parchment'),night:defaultsFor('atlas','midnight')};
try{
 for(const slot of ['day','night']){
  const value=JSON.parse(localStorage.getItem(keyFor('atlas')+'.'+slot));
  if(value&&!!presetFor('atlas',value.palette)[2]===(slot==='day'))atlasMemory[slot]=safeLook('atlas',value)
 }
}catch{}
function rememberAtlas(){
 const k=looks.atlas.palette;
 atlasMemory[presetFor('atlas',k)[2]?'day':'night']={...looks.atlas}
}
rememberAtlas();
// A shared preset opens as a preview until the recipient changes or saves it.
function loadPreview(){
 const query=new URLSearchParams(location.search),m=query.get('map');
 if(!layoutNames.includes(m))return;
 const palette=query.get('palette'),view=query.get('view');
 const hasPalette=palettes[m].some(p=>paletteId(p)===palette);
 const hasView=projections[m].some(p=>p[0].toLowerCase()===view);
 if(!hasPalette&&!hasView)return;
 const input=hasPalette?defaultsFor(m,palette):{...looks[m]};
 if(hasView){input.view=view;input.tilt=tiltFor(view)}
 const extra=query.get('style');
 if(extra&&extra.length<700){
  try{const overrides=JSON.parse(extra);for(const k of Object.keys(input))
    if(k!=='palette'&&k!=='view'&&Object.hasOwn(overrides,k))input[k]=overrides[k]}catch{}
 }
 looks[m]=safeLook(m,input);previewMode=m;rememberAtlas()
}
loadPreview();
function clearPresetQuery(url){
 for(const key of ['palette','view','style'])url.searchParams.delete(key);
 return url
}
function saveLook(){
 try{localStorage.setItem(keyFor(mode),JSON.stringify(look));canRemember=true}catch{canRemember=false}
 if(previewMode===mode){
  previewMode='';
  const url=clearPresetQuery(new URL(location.href));
  try{history.replaceState(history.state,'',url)}catch{}
 }
 if(mode==='atlas'){
  rememberAtlas();
  const slot=presetFor('atlas',look.palette)[2]?'day':'night';
  try{localStorage.setItem(keyFor('atlas')+'.'+slot,JSON.stringify(look))}catch{}
 }
}
function lookURL(){
 const url=new URL(location.protocol==='file:'?'https://bobdiscuits.github.io/marathon-brane-2.5/':location.origin+location.pathname);
 url.searchParams.set('map',mode);url.searchParams.set('palette',look.palette);url.searchParams.set('view',look.view);
 const base=defaultsFor(mode,look.palette),extra={};base.tilt=tiltFor(look.view);
 for(const k of Object.keys(look))if(k!=='view'&&look[k]!==base[k])extra[k]=look[k];
 if(Object.keys(extra).length)url.searchParams.set('style',JSON.stringify(extra));
 else url.searchParams.delete('style');
 return url.href
}
function linkStrength(){
 return look.links/100*(look.view==='filaments'?1.45:look.view==='fireflies'?.32:1)
}
function applyLook(rebuild=true,animate=false){
 look=looks[mode];
 const [,values,day]=presetFor(mode,look.palette),inks=values.split(' ').map(s=>'#'+s);
 colorKeys.forEach((k,i)=>{if(look[k])inks[5+i]=look[k]});
 if(mode==='atlas'){
  const amount=(look.tone-(day?95:50))/(day?95:50);
  const target=day?(amount>0?'#ffffff':'#c4bca7'):(amount>0?'#394754':'#010205');
  inks[0]=mixInk(inks[0],target,Math.abs(amount));
  inks[3]=mixInk(inks[3],target,Math.abs(amount)*.83);
  if(amount<0&&day){
   for(const k of [2,4])inks[k]=mixInk(inks[k],'#100f0e',-.34*amount)
  }
 }
 const [bg,fg,sub,surface,hot,a,r,m,trace,link,tint]=inks.map(v=>chroma(v,look.saturation));
 const ink=day?'#fffdf7':'#071014',line=mixInk(bg,fg,day?.27:.16);
 scheme={bg,fg,sub,surface,hot,a,r,m,trace,link,tint,day:!!day,ink,line,
  traceText:contrast(bg,trace)>=4.5?trace:fg,startText:contrast(bg,a)>=4.5?a:fg,
  shine:day?hot:mixInk(fg,'#ffffff',.65),label:mixInk(fg,day?r:sub,.16),halos:look.glow/100,
  linkGain:linkStrength(),
  nodeInks:inks.slice(5,10)};
 colors[mode]=[a,r,m,trace];
 const el=document.body;
 el.style.setProperty('--headline',contrast(bg,r)>=4.5?r:sub);
 for(const [k,v] of Object.entries({bg,fg,sub,surface,hot,a,r,m,ink,line,tint,trace}))el.style.setProperty('--'+k,v);
 el.style.colorScheme=day?'light':'dark';
 el.dataset.light=day?'day':'night';el.dataset.view=look.view;el.dataset.palette=look.palette;
 el.style.setProperty('--ambient',Math.round(look.terrain*.34)+'%');
 document.querySelector('meta[name="theme-color"]').content=bg;
 brightness=look.context/100;tempo=look.speed/100;
 setProjection(animate);
 if(mode==='orbit')$('orbitView').textContent=projections.orbit.find(([name])=>name.toLowerCase()===look.view)[0];
 styleRevision++;fieldDirty=true;
 document.querySelectorAll('.daySwitch').forEach(updateDayButton);
 if(ready&&rebuild)base()
}
function changeLook(changes){
 if(mode==='orbit'&&changes.view!==undefined&&changes.tilt===undefined)changes.tilt=tiltFor(changes.view);
 Object.assign(look,changes);saveLook();
 if(mode==='orbit'&&changes.spin&&scene.sleep&&live&&!reduced.matches)wakePhysics();
 const keys=Object.keys(changes);
 if(keys.every(k=>['traceGlow','stroke','context','speed'].includes(k))){
  brightness=look.context/100;tempo=look.speed/100;schedule()
 }else if(keys.every(k=>['glow','spread','shape','labels','links','spin'].includes(k))){
  scheme.halos=look.glow/100;
  scheme.linkGain=linkStrength();
  fieldDirty=true;styleRevision++;schedule()
 }else applyLook(true,'view' in changes);
 refreshControls()
}
function setPalette(key){
 const p=defaultsFor(mode,key);
 const changes={palette:key,glow:p.glow,traceGlow:p.traceGlow,tone:p.tone};
 for(const k of colorKeys)changes[k]='';
 changeLook(changes)
}
function daySwitch(){
 if(mode!=='atlas')return;
 const saved=scheme.day?atlasMemory.night:atlasMemory.day;
 const changes={};
 for(const key of [...colorKeys,'palette','tone','saturation','glow','traceGlow','spread'])changes[key]=saved[key];
 changeLook(changes)
}
function updateDayButton(btn){
 const next=scheme.day?'Night':'Day';
 btn.title='Switch Atlas to '+next.toLowerCase();btn.setAttribute('aria-label',btn.title);
 btn.querySelector('use').setAttribute('href',scheme.day?'#moonIcon':'#sunIcon');
 btn.querySelector('span').textContent=next;
}
function addDayButton(parent){
 const btn=button(parent,'',daySwitch,'daySwitch');
 btn.append($('night').querySelector('svg').cloneNode(true));elem(btn,'span');updateDayButton(btn)
}
$('night').onclick=daySwitch;
$('cycleOrbit').onclick=()=>{
 if(!ready||mode!=='orbit'||drag)return;
 const next=(projections.orbit.findIndex(p=>p[0].toLowerCase()===look.view)+1)%3;
 changeLook({view:projections.orbit[next][0].toLowerCase()})
};


// Small previews use the coordinates of the archive itself.
function swatch(parent,p){
 const tile=elem(parent,'canvas','paletteArt');
 tile.width=300;tile.height=114;tile.setAttribute('aria-hidden','true');
 const c=tile.getContext('2d'),[,str]=p,[bg,fg,sub,,hot,a,r,m,,line,tint]=str.split(' ').map(k=>'#'+k);
 c.fillStyle=bg;c.fillRect(0,0,300,114);
 const atlas=mode==='atlas',orbit=mode==='orbit';
 const gradient=c.createRadialGradient(157,62,0,157,62,147);
 gradient.addColorStop(0,tint+(atlas?'59':'bd'));gradient.addColorStop(1,tint+'00');
 c.fillStyle=gradient;c.fillRect(0,0,300,114);
 c.translate(150,57);
 if(orbit){
  c.rotate(-.28);c.scale(1,.45);
  for(let i=1;i<13;i++){
   c.strokeStyle=(i%4?r:a)+'90';c.lineWidth=i%4?1.3:2;
   c.beginPath();c.arc(0,0,i*10,0,Math.PI*2);c.stroke()
  }
  dot(c,0,0,11,hot);dot(c,0,0,8,bg);
 }else if(atlas){
  for(let [x,y,rad] of [[-92,-18,17],[-14,8,32],[74,-44,28],[101,60,39]]){
   for(let j=0;j<5;j++){
    c.beginPath();
    for(let t=0;t<6.4;t+=.09){
     const d=(1+Math.cos(3*t)*.13+Math.sin(5*t)*.05)*(rad+5*j);
     c.lineTo(x+d*Math.cos(t),y+d*Math.sin(t));
    }
    c.strokeStyle=line+'a0';c.lineWidth=1.4;c.stroke()
   }
  }
 }
 const pos=([x,y])=>orbit?[x*.72,y*.86]:atlas?[x*.91+7,y*.87+6]:[x*.8-22,y*.78+25];
 c.beginPath();
 for(let k=0;k<edges.length;k+=8){
  const [i,j]=edges[k];segment(c,...pos(maps[mode][i]),...pos(maps[mode][j]))
 }
 c.strokeStyle=line+'4a';c.lineWidth=1.3;c.stroke();
 for(let i=0;i<maps[mode].length;i+=3){
  const [x,y]=pos(maps[mode][i]),ink=files[i].path.startsWith('Leela/')?r:files[i].path.startsWith('Mirror/')?m:a;
  if(!atlas)dot(c,x,y,5.2,ink+'2b');
  dot(c,x,y,1.5+Math.min(2,Math.sqrt(maps[mode][i][2])*.16),ink);
 }
}
const appearance=elem(document.querySelector('aside'),'section','appearance');
appearance.id='appearance';appearance.hidden=true;appearance.setAttribute('aria-label','Appearance');
const asidePane=appearance.parentElement;
const sectionNames=['Looks','Map','Trace'];
const modeName=()=>mode[0].toUpperCase()+mode.slice(1);
function openLooks(tab='Looks'){
 if(!ready||drag||dlg.open)return;
 hidePanel();unhover();
 if(!inspecting)inspecting={top:asidePane.scrollTop,full:document.body.classList.contains('full'),opener:document.activeElement};
 document.body.classList.remove('full');document.body.classList.add('styling');
 appearance.hidden=false;$('looks').setAttribute('aria-expanded','true');
 styleSection=tab;drawControls();$('doneLooks').focus({preventScroll:true});
}
function closeLooks(focusBack=true){
 if(!inspecting)return;
 const last=inspecting;inspecting=null;
 document.body.classList.remove('styling');
 document.body.classList.toggle('full',last.full);
 appearance.hidden=true;appearance.replaceChildren();$('looks').setAttribute('aria-expanded','false');
 asidePane.scrollTop=last.top;
 if(focusBack)(last.opener?.isConnected&&last.opener!==document.body?last.opener:$('looks')).focus({preventScroll:true})
}
$('looks').onclick=()=>inspecting?closeLooks():openLooks();
function groupLabel(parent,text){return elem(parent,'h3','styleLegend',text)}
function selector(parent,key,name,choices){
 groupLabel(parent,name);
 const row=block(parent,'selectLook');row.setAttribute('role','group');row.setAttribute('aria-label',name);
 for(const [label,detail] of choices){
  const value=label.toLowerCase(),opt=button(row,label,()=>changeLook({[key]:value}),'choice');
  opt.dataset.opt=key;opt.dataset.value=value;if(detail)opt.title=detail
 }
}
function slider(parent,key,title){
 const group=elem(parent,'label','tuneSlider');
 elem(group,'span','',title);const value=elem(group,'output');
 const range=elem(group,'input');range.type='range';range.id='look-'+key;
 range.setAttribute('aria-label',title);
 [range.min,range.max]=preferenceRanges[key];range.step=1;range.dataset.key=key;
 range.oninput=()=>changeLook({[key]:+range.value});
 value.htmlFor=range.id
}
function flag(parent,key,title){
 const label=elem(parent,'label','tuneCheck');
 const input=elem(label,'input');input.type='checkbox';input.dataset.key=key;input.id='look-'+key;
 elem(label,'span','',title);input.onchange=()=>changeLook({[key]:input.checked})
}
function inkControls(parent,keys){
 const group=block(parent,'inkControls');
 for(const key of keys){
  const label=elem(group,'label');
  const input=elem(label,'input');input.type='color';input.dataset.key=key;input.id='look-'+key;
  const text=key==='link'?'Links':key[0].toUpperCase()+key.slice(1);
  input.setAttribute('aria-label',text+' color');elem(label,'span','',text);
  input.oninput=()=>changeLook({[key]:input.value})
 }
}
function drawControls(){
 if(!inspecting)return;
 appearance.replaceChildren();
 const head=block(appearance,'appearanceHead'),heading=block(head,'appearanceTitle');
 elem(heading,'h2','','Appearance');
 const type=elem(heading,'span','micro',modeName());
 button(heading,'Done',()=>closeLooks(),'doneLooks').id='doneLooks';
 const tabs=block(head,'sectionSwitch');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Appearance sections');
 for(const title of sectionNames){
  const tab=button(tabs,title,()=>{
   styleSection=title;drawControls();$('tab'+title).focus({preventScroll:true})
  },'styleTab');tab.id='tab'+title;tab.setAttribute('aria-pressed',title===styleSection)
 }
 const body=block(appearance,'styleBody');
 if(styleSection==='Looks'){
  const title=groupLabel(body,'Palette');
  elem(title,'span','currentLook').id='currentLook';
  const grid=block(body,'looksGrid');
  for(const p of palettes[mode]){
   const id=paletteId(p);
   const sample=button(grid,'',()=>setPalette(id),'lookTile');sample.dataset.opt='palette';sample.dataset.value=id;
   swatch(sample,p);elem(sample,'span','',p[0]);
   const check=elem(sample,'i','','✓');check.setAttribute('aria-hidden','true')
  }
  selector(body,'view','View',projections[mode]);block(body,'lookHint').id='viewHint';
  if(mode==='atlas')slider(body,'tone','Paper brightness');
  if(mode==='orbit')slider(body,'tilt','Inclination');
  slider(body,'glow','Node glow');slider(body,'saturation','Color intensity');
  slider(body,'terrain',mode==='atlas'?'Contour strength':mode==='orbit'?'Instrument light':'Starlight')
 }else if(styleSection==='Map'){
  const label=groupLabel(body,'Colors');
  button(label,'Use palette',()=>changeLook({analysis:'',records:'',mirror:'',link:''}),'plainStyle');
  inkControls(body,['analysis','records','mirror','link']);
  slider(body,'size','Node size');slider(body,'spread','Glow spread');slider(body,'links','Link visibility');
  selector(body,'shape','Node shape',[['Dots'],['Squares'],['Diamonds']]);
  selector(body,'labels','Labels',[['Off'],['Regions'],['More']]);
  block(body,'lookHint','Selected notes and Trace stops always show their names.');
  const layers=block(body,'layerFlags');
  flag(layers,'grid',mode==='pulse'?'Star field':'Grid');
  flag(layers,'effects',mode==='orbit'?'Scanner sweep':mode==='atlas'?'Paper grain':'Light effects');
  if(mode==='orbit'){
   flag(layers,'spin','Auto-rotate');
   block(body,'lookHint',reduced.matches?'Reduced motion is on. Use the dial to turn the map manually.':'Auto-rotation pauses on a node or during a Trace. Turn the dial to take over. Both effects follow the physics clock.')
  }
 }else{
  const heading=groupLabel(body,'Trace color');
  button(heading,'Use palette',()=>changeLook({trace:''}),'plainStyle');
  const top=block(body,'traceSample');
  inkControls(top,['trace']);const mini=elem(top,'canvas');mini.width=420;mini.height=86;mini.id='traceSample';
  slider(body,'traceGlow','Trace glow');slider(body,'stroke','Line width');
  slider(body,'context','Background brightness');slider(body,'speed','Playback speed');
  const play=button(body,'',()=>{
   if(!active)activateTrace();
   else {progress=0;paused=false;focus=-1;schedule()}
   refreshControls()
  },'tryTrace');play.id='tryTrace';
  block(body,'lookHint',pick?'Finish choosing your route to play it.':reduced.matches?'Reduced motion is on. Trace appears immediately.':'Use the progress bar on the story panel to pause at any stop.')
 }
 const foot=block(appearance,'lookFoot');
 const saved=block(foot,'rememberLook');saved.id='rememberLook';saved.setAttribute('role','status');
 const save=button(foot,'Keep this look',()=>{saveLook();refreshControls()},'keepLook');save.id='keepLook';
 const row=block(foot,'lookActions');
 button(row,'Reset '+modeName(),()=>{
  if(mode==='atlas'){
   atlasMemory.night=defaultsFor('atlas','midnight');
   try{localStorage.removeItem(keyFor('atlas')+'.night')}catch{}
  }
  looks[mode]=defaultsFor(mode);look=looks[mode];saveLook();applyLook();refreshControls()
 },'resetLook').id='resetLook';
 const share=button(row,'Copy look link',async()=>{
  const url=lookURL();
  try{await navigator.clipboard.writeText(url);share.textContent='Copied ✓';setTimeout(()=>share.textContent='Copy look link',1500)}
  catch{const pane=modal('Copy this look');const box=elem(pane,'input');box.readOnly=true;box.value=url;box.select()}
 },'copyLook');share.id='copyLook';
 refreshControls();asidePane.scrollTop=0
}
function refreshControls(){
 if(!inspecting)return;
 for(const el of appearance.querySelectorAll('[data-opt]'))el.setAttribute('aria-pressed',look[el.dataset.opt]===el.dataset.value);
 for(const el of appearance.querySelectorAll('input')){
  const k=el.dataset.key;
  if(el.type==='checkbox')el.checked=look[k];
  if(el.type==='color'){
   const ink=scheme.nodeInks[colorKeys.indexOf(k)];
   if(el.value!==ink)el.value=ink
  }
  if(el.type==='range'){
   if(+el.value!==look[k])el.value=look[k];
   const amount=look[k]+(k==='tilt'?'°':'%');el.previousElementSibling.textContent=amount;
   el.style.setProperty('--fill',((+el.value-el.min)/(el.max-el.min))*100+'%');
   el.setAttribute('aria-valuetext',amount);
  }
 }
 if($('currentLook'))$('currentLook').textContent=presetFor(mode,look.palette)[0];
 if($('viewHint'))$('viewHint').textContent=mode==='orbit'&&look.tilt!==tiltFor(look.view)?
  'Custom angle. Choose a view to restore its inclination.':projections[mode].find(p=>p[0].toLowerCase()===look.view)[1];
 if($('tryTrace')){
  $('tryTrace').textContent=active?'Replay Trace':'Play current Trace';
  $('tryTrace').disabled=!!pick||!hops?.length;
  const c=$('traceSample').getContext('2d');c.clearRect(0,0,420,86);c.save();
  c.lineWidth=look.stroke*.05;c.strokeStyle=scheme.trace;c.shadowBlur=look.traceGlow*.18;c.shadowColor=scheme.trace;c.beginPath();
  c.moveTo(26,55);c.lineTo(194,22);c.lineTo(394,59);c.stroke();
  for(const [x,y] of [[26,55],[194,22],[394,59]]){
   dot(c,x,y,8,scheme.trace);c.beginPath();c.arc(x,y,15,0,Math.PI*2);c.lineWidth=2;c.stroke()
  }
  c.restore()
 }
 const preview=previewMode===mode;
 $('keepLook').hidden=!preview;
 const notice=preview?'Preview · '+modeName():canRemember?'Saved on this device for '+modeName():'For this session only';
 if($('rememberLook').textContent!==notice)$('rememberLook').textContent=notice
}
