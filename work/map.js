// Remember the side of each label so adjacent moving labels do not flip
// between candidate slots on every small change in separation.
let labelHits=[],slotCache=new Map(),reservedSpace=[];
function measureMapControls(){
 const frame=canvas.getBoundingClientRect();
 reservedSpace=[];
 for(const node of document.querySelectorAll('#special,#physicsBar,#legend,.tools,#resetLayout,.reticle,.compass')){
  const box=node.getBoundingClientRect();
  if(box.width&&box.height)reservedSpace.push([box.left-frame.left-4,box.top-frame.top-3,box.right-frame.left+4,box.bottom-frame.top+3])
 }
}
const colors={};
function dot(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()}
function segment(c,x,y,u,v){c.moveTo(x,y);c.lineTo(u,v)}
function paper(){
 let grid=9,cols=Math.ceil(w/grid)+1,rows=Math.ceil(h/grid)+1,F=new Float32Array(cols*rows),rad=Math.max(15,Math.min(48,12*scale)),extent=Math.ceil(rad*2.5/grid);
 for(let [x,y] of points){let i=Math.round(x/grid),j=Math.round(y/grid);for(let a=Math.max(0,i-extent);a<=Math.min(cols-1,i+extent);a++)for(let k=Math.max(0,j-extent);k<=Math.min(rows-1,j+extent);k++){let d=((a*grid-x)**2+(k*grid-y)**2)/(rad*rad);F[a+k*cols]+=Math.exp(-d*.8)}}
 if(look.view==='relief')relief(F,cols,rows,grid);
 for(let level of [1.2,2.5,4.5,7.5,11,16,23,32,46]){
 b.beginPath();for(let i=0;i<cols-1;i++)for(let j=0;j<rows-1;j++){
 let k=i+j*cols,u=F[k],v=F[k+1],a=F[k+cols+1],d=F[k+cols];if(Math.min(u,v,a,d)>level||Math.max(u,v,a,d)<level)continue;
 let line=[];if((u<level)!=(v<level))line.push([(level-u)/(v-u),0]);if((v<level)!=(a<level))line.push([1,(level-v)/(a-v)]);if((a<level)!=(d<level))line.push([(level-d)/(a-d),1]);if((d<level)!=(u<level))line.push([0,(level-u)/(d-u)]);
 line.forEach(([x,y],k)=>b[k%2?'lineTo':'moveTo']((i+x)*grid,(j+y)*grid))}
 b.strokeStyle=scheme.tint+(look.view==='etching'?'7a':scheme.day?'4a':'78');b.lineWidth=level===1.2?1.05:.76;b.stroke()}
}
function edgeOpacity(i) {
 return (mode==='pulse'?[.25,.16,.10]:mode==='atlas'?[.24,.105,.056]:[.19,.095,.042])[i];
}
function base(repaint=true){
 if(!ready)return;labelHits=[];w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;dpr=Math.min(2,devicePixelRatio);
 for(let c of [canvas,bg]){
  if(c.width!==w*dpr||c.height!==h*dpr){c.width=w*dpr;c.height=h*dpr;c.getContext('2d').setTransform(dpr,0,0,dpr,0,0)}
 }
 b.clearRect(0,0,w,h);
 let orbit=mode==='orbit',atlas=mode==='atlas',pulse=mode==='pulse',compact=w<550;
 scale=Math.max(.04,Math.min((w-(compact?30:66))/(pulse?375:362),(h-(compact?77:113))/(pulse?312:orbit?Math.max(212,orbitAspect*366):300)))*z;
 measureMapControls();
 let s=scale;origin=[w/2+dx-(pulse?18*s:0),h/2+dy+(pulse?17*s:0)-6];
 let [co,si]=orient();
 points=maps[mode].map(([x,y,d])=>{
  const point=projectMap(x,y,co,si);
  point.push(Math.min(8,(pulse?1.04:atlas?1.12:1.12)+(Math.sqrt(d)*.255))*Math.min(1.8,Math.pow(z,.25))*(compact?Math.max(.58,Math.min(.85,.51+scale*.24)):1)*look.size/100);
  return point
 });
 drawBackdrop();
 // The positional field is rendered separately from its map and labels.
 projectAll();
 updateReset();
 $('factor').textContent=z.toFixed(2);if(repaint)schedule()
}
function schedule(){
 if(!ready||document.hidden)return;
 if(frameTimer){clearTimeout(frameTimer);frameTimer=0}
 if(!frame){last=performance.now();frame=requestAnimationFrame(paint)}
}
function paint(now){
 frame=0;
 guardFrameRate(now);if(cameraBlend)tiltFrame(now);tickPhysics(now);
 const previous=progress;
 let dt=Math.min(48,Math.max(0,now-last))*tempo;last=now;
 if(!paused)progress=reduced.matches?target:target?Math.min(1,progress+dt/(mode==='atlas'?1620:mode==='orbit'?1420:1240)):Math.max(0,progress-dt/770);
 cross=reduced.matches?0:Math.max(0,cross-dt/930);let strength=pick?0:Math.min(1,progress+cross*1.35);
 if($('scrub')&&!paused)$('scrub').value=progress*100;
 let atlas=mode==='atlas',pulse=mode==='pulse',orbit=mode==='orbit',C=colors[mode],accent=C[3];
 ctx.clearRect(0,0,w,h);
 const opacity=motion.context(strength,brightness).toFixed(3);
 const bodyLayer=$('network');
 if(bodyLayer.style.opacity!==String(+opacity)){bodyLayer.style.opacity=opacity;bg.style.opacity=opacity}
 if(fieldDirty)renderField();
 if(progress>previous&&!paused&&active&&steps.length>1){
  for(let k=0;k<steps.length;k++){
   const hit=.09+.82*k/(steps.length-1);
   if(previous<hit&&progress>=hit)impulseAt(steps[k]);
  }
 }
 if(orbit)orbitalLights(strength);
 if(pulse)pulseLights(strength);
 drawWaves();drawPins();
 labelHits=[];
 let used=[];const protectedDots=pick?[pick.start??pick.end].filter(i=>i!=null):[from,to,...steps];
 if (drag?.moving && drag.id>=0)protectedDots.push(drag.id);
 let slotNext=new Map();
 function label(x,y,r,text,alpha,color,center=false,id=-1){
 if(alpha<.055||x<0||x>w||y<0||y>h)return;const small=w<490;
 ctx.font=atlas?(center?(small?'italic 12px Georgia':'italic 15px Georgia'):'bold 13px Georgia'):orbit?(small?'10px Menlo':'11px Menlo'):(small?'550 11px system-ui':'550 12px system-ui');
 if(orbit)text=text.toUpperCase();let width=ctx.measureText(text).width+12;
 let slots=[[x+r+7,y-11],[x-width-r-7,y-11],[x-width/2,y-32],[x-width/2,y+12],[x-width/2,y+38]];if(center)slots.unshift([x-width/2,y-11]);
 const key=mode+'_'+(id===-1?text:id);
 const lastSlot=slotCache.get(key);
 const order=slots.map((s,k)=>k);
 if(lastSlot!==undefined&&lastSlot<slots.length)order.unshift(...order.splice(lastSlot,1));
 for(let k of order){
 const [left,top]=slots[k];
 if(protectedDots.some(j=>j!==id&&points[j][0]>left-5&&points[j][0]<left+width+5&&points[j][1]>top-5&&points[j][1]<top+27))continue;
 if(left<2||left+width>w-2||top<4||top>h-27||reservedSpace.some(([l,t,r,b])=>left<r&&left+width>l&&top<b&&top+22>t)||used.some(([l,t,a])=>left<l+a+4&&left+width+4>l&&top<t+24&&top+24>t))continue;
 slotNext.set(key,k);
 if(id>=0&&alpha>.16)labelHits.push({left,top,width,id});
 used.push([left,top,width]);ctx.globalAlpha=alpha;ctx.fillStyle=scheme.bg+(atlas?'ed':'e2');ctx.fillRect(left,top,width,22);ctx.fillStyle=color;ctx.fillText(text,left+6,top+15);ctx.globalAlpha=1;break}}
 function trail(path,t){if(t<=0||!path.length)return;ctx.save();ctx.lineCap='round';ctx.strokeStyle=accent;ctx.shadowColor=accent;ctx.shadowBlur=look.traceGlow*.085;
 path.forEach((id,i)=>{let [x,y,r]=points[id],a=motion.reveal(t,i,path.length);if(i){
 let [u,v]=points[path[i-1]],p=motion.reveal(t,i-1,path.length-1);ctx.globalAlpha=motion.ease(t*3);ctx.lineWidth=(atlas?2.6:2.4)*look.stroke/100;
 let bend=atlas?.19:pulse?.065:0,mx=(u+x)*.5+(v-y)*bend,my=(v+y)*.5+(x-u)*bend,X=(1-p)**2*u+2*p*(1-p)*mx+p*p*x,Y=(1-p)**2*v+2*p*(1-p)*my+p*p*y;
 ctx.beginPath();ctx.moveTo(u,v);ctx.quadraticCurveTo(u+(mx-u)*p,v+(my-v)*p,X,Y);ctx.stroke();
 if(p>0&&p<1)dot(ctx,X,Y,3.8,scheme.shine)}
 ctx.globalAlpha=a;dot(ctx,x,y,r+2,accent);ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,r+5,0,7);ctx.stroke();if(orbit){ctx.strokeRect(x-9,y-9,18,18)}
 });ctx.restore()}
 if(!pick){trail(old,cross);trail(steps,progress);}
 let ring=(id,c)=>{let [x,y,r]=points[id];ctx.beginPath();ctx.arc(x,y,r+7,0,7);ctx.strokeStyle=c;ctx.lineWidth=1.3;ctx.stroke()};
 const held=drag?.moving?drag.id:-1;
 if(held>=0){
  ring(held,scheme.fg);
  label(...points[held],title(held).slice(0,30),1,scheme.fg,false,held);
 }
 if(pick){
  const locked=pick.start??pick.end;
  if(locked!=null){ring(locked,C[0]);label(...points[locked],niceName(locked).slice(0,32),1,scheme.startText,false,locked)}
 }
 if(!active&&!pick){ctx.globalAlpha=(1-strength)*.9;ring(from,accent);ring(to,accent);ctx.globalAlpha=1}
 if(hover>=0||(!pick&&focus>=0)){let id=hover>=0?hover:steps[focus];if(id!==undefined){let [x,y,r]=points[id];ctx.save();if(hover>=0){ctx.beginPath();for(let k of neighbors[id])segment(ctx,x,y,points[k][0],points[k][1]);ctx.strokeStyle=scheme.fg+'66';ctx.lineWidth=1;ctx.stroke()}
 ring(id,scheme.fg);label(x,y,r,title(id).slice(0,30),1,scheme.traceText,false,id);ctx.restore()}}
 if(!pick&&progress>0)steps.forEach((id,k)=>{if(id!==hover&&id!==held&&k!==focus)label(...points[id],title(id).slice(0,29),motion.reveal(progress,k,steps.length),scheme.traceText,false,id)});
 if(look.labels!=='off'||pick){
 if(pulse||pick){for(let id of (w<550?[18,84,86,805,79,69]:[18,84,86,805,79,69,5,463,76,40,85,78,25,87]))if(id!==hover&&id!==held&&id!==(pick?.start??pick?.end))label(...points[id],title(id),.94*(1-strength*.58)*(!pick&&steps.includes(id)?1-motion.ease(progress*3):1),scheme.label,false,id)}
 else {
  const [co,si]=orient();
  for(const [x,y,str] of labels[mode]){
   if(look.labels==='regions'&&scale<1&&used.length>=Math.max(4,Math.round(w*h/17600)))break;
   label(...projectMap(x,y,co,si),0,str,(atlas?1:.94)*(1-strength*.58),scheme.label,true)
  }
 }
 if(look.labels==='more'&&!pick){
  const count=Math.min(160,Math.ceil((w<550?16:48)*Math.max(1,z)));
  const seen=new Set(labelHits.map(hit=>hit.id));
  for(const id of hubs.slice(0,count)){
   if(seen.has(id)||steps.includes(id)||id===hover||id===held)continue;
   label(...points[id],niceName(id).slice(0,25),.9*(1-strength*.7),scheme.fg,false,id)
  }
 }
 }
 slotCache=slotNext;
 if(!progress&&!active)steps=[];
 const dynamic=live&&!scene.sleep;
 if(document.hidden||$('dialog').open)return;
 if(cameraBlend||returning||(progress!==target&&!paused)||cross>0||dynamic){
  if(!cameraBlend&&dynamic&&now>activityUntil&&cross===0&&(progress===target||paused)&&!returning&&!drag){
   // Coherent low-frequency idle motion. Run full rate whenever an interaction starts.
   frameTimer=setTimeout(()=>{frameTimer=0;schedule()},22)
  }else frame=requestAnimationFrame(paint)
 }
}
function fit(){z=1;dx=dy=0;base()}
function fitRoute(){if(!steps.length)return;let a=steps.map(i=>points[i][0]),b=steps.map(i=>points[i][1]),x=(Math.max(...a)+Math.min(...a))/2,y=(Math.max(...b)+Math.min(...b))/2,f=Math.min((w*.61)/(Math.max(...a)-Math.min(...a)||1),(h*.55)/(Math.max(...b)-Math.min(...b)||1),10/z);dx=(dx+w/2-x)*f;dy=(dy+h/2-6-y)*f+6;z*=f;base()}
function zoom(r,x=w/2,y=h/2){if(!ready)return;let next=Math.max(.55,Math.min(14,z*r));dx=x-w/2-(x-w/2-dx)*next/z;dy=y-h/2+6-(y-h/2+6-dy)*next/z;z=next;base()}
$('fit').onclick=fit;$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(1/1.4);
new ResizeObserver(()=>{
 if (drag && (w!==canvas.clientWidth || h!==canvas.clientHeight)) abortGesture();
 base();
}).observe(canvas);
async function init(){
 const requested = new URLSearchParams(location.search).get('map');
 switchTo(layoutNames.includes(requested) ? requested : mode);
 let physicsModule;
 [api,motion,physicsModule]=await Promise.all([wasm('__ENGINE__'),wasm('__MOTION__'),WebAssembly.compile(bytes('__PHYSICS__'))]);
 let buf=await inflate('__VAULT__');request(buf);files=JSON.parse(decoder.decode(buf)).files;
 let originals=JSON.parse(decoder.decode(await inflate('__RAW__')));for(let i in originals)files[i].text=originals[i];provenance=JSON.parse(decoder.decode(await inflate('__PROV__')));
 neighbors=files.map(()=>[]);for(let [i,j] of edges){neighbors[i].push(j);neighbors[j].push(i)}
 examples.forEach((e,n)=>{let el=button($('stories'),e[7],()=>choose(n));el.dataset.number=number(n+1);el.title=e[7]});
 indexArticles();initRenderer();initPhysics(physicsModule);
 ready=true;arrange();$('stat').textContent='Rust · '+backend+' · 1,298 nodes · 5,346 links';choose(0);restoreInitialPage()
}
init().catch(e=>{$('goLabel').textContent='Could not load graph';$('stat').textContent=e.message;physicsPanel.hidden=false;console.error(e)})
