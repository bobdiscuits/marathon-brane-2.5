// Remember the side of each label so adjacent moving labels do not flip
// between candidate slots on every small change in separation.
let labelHits=[],slotCache=new Map();
const colors={pulse:['#8bfbde','#91b5ff','#e79ffb','#fec889'],atlas:['#ac3f24','#256360','#795c86','#d83d15'],orbit:['#ff7d43','#eee0b5','#8bc5c6','#ff6828']};
function dot(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()}
function segment(c,x,y,u,v){c.moveTo(x,y);c.lineTo(u,v)}
function paper(){
 let grid=9,cols=Math.ceil(w/grid)+1,rows=Math.ceil(h/grid)+1,F=new Float32Array(cols*rows),rad=Math.max(15,Math.min(48,12*scale)),extent=Math.ceil(rad*2.5/grid);
 for(let [x,y] of points){let i=Math.round(x/grid),j=Math.round(y/grid);for(let a=Math.max(0,i-extent);a<=Math.min(cols-1,i+extent);a++)for(let k=Math.max(0,j-extent);k<=Math.min(rows-1,j+extent);k++){let d=((a*grid-x)**2+(k*grid-y)**2)/(rad*rad);F[a+k*cols]+=Math.exp(-d*.8)}}
 for(let level of [1.2,2.5,4.5,7.5,11,16,23,32,46]){
 b.beginPath();for(let i=0;i<cols-1;i++)for(let j=0;j<rows-1;j++){
 let k=i+j*cols,u=F[k],v=F[k+1],a=F[k+cols+1],d=F[k+cols];if(Math.min(u,v,a,d)>level||Math.max(u,v,a,d)<level)continue;
 let line=[];if((u<level)!=(v<level))line.push([(level-u)/(v-u),0]);if((v<level)!=(a<level))line.push([1,(level-v)/(a-v)]);if((a<level)!=(d<level))line.push([(level-d)/(a-d),1]);if((d<level)!=(u<level))line.push([0,(level-u)/(d-u)]);
 line.forEach(([x,y],k)=>b[k%2?'lineTo':'moveTo']((i+x)*grid,(j+y)*grid))}
 b.strokeStyle='#5f735a51';b.lineWidth=.8;b.stroke()}
}
function edgeOpacity(i) {
 return (mode==='pulse'?[.25,.16,.10]:mode==='atlas'?[.24,.105,.056]:[.19,.095,.042])[i];
}
function base(){
 if(!ready)return;labelHits=[];w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;dpr=Math.min(2,devicePixelRatio);
 for(let c of [canvas,bg]){
  if(c.width!==w*dpr||c.height!==h*dpr){c.width=w*dpr;c.height=h*dpr;c.getContext('2d').setTransform(dpr,0,0,dpr,0,0)}
 }
 b.clearRect(0,0,w,h);
 let orbit=mode==='orbit',atlas=mode==='atlas',pulse=mode==='pulse',C=colors[mode],compact=w<550;
 scale=Math.max(.04,Math.min((w-(compact?30:66))/(pulse?375:362),(h-(compact?77:113))/(pulse?312:300)))*z;
 let s=scale;origin=[w/2+dx-(pulse?18*s:0),h/2+dy+(pulse?17*s:0)-6];let [cx,cy]=origin;
 let [co,si]=orient();
 points=maps[mode].map(([x,y,d],i)=>[cx+(x*co-y*si/.82)*s,cy+(y*co+x*si*.82)*s,Math.min(8,(pulse?1.04:atlas?1.12:1.03)+(Math.sqrt(d)*.255))*Math.min(1.8,Math.pow(z,.25))*(compact?.78:1)]);
 let seed=244;let rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 if(pulse){
 for(let k=0;k<1700;k++){let x=rand()*w,y=rand()*h;dot(b,x,y,rand()*.76+.14,'rgba(190,210,255,'+(.1+rand()*.48)+')')}
 for(let [i,c,r] of [[805,'#2d5dff',70],[18,'#7b43f4',126],[78,'#13558e',160],[337,'#27a0a2',120]]){let [x,y]=points[i];let grad=b.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c+'35');grad.addColorStop(1,c+'00');b.fillStyle=grad;b.fillRect(x-r,y-r,r*2,r*2)}
 }else{
 b.beginPath();let step=atlas?85:45;for(let x=cx%step;x<w;x+=step)segment(b,x,0,x,h);for(let y=cy%step;y<h;y+=step)segment(b,0,y,w,y);
 b.strokeStyle=atlas?'#55543c26':'#dbdea415';b.lineWidth=.65;b.stroke();
 if(atlas){paper();for(let k=0;k<6100;k++)dot(b,rand()*w,rand()*h,rand()*.66,'#4a3a170e')}
 else{
 for(let r of [14,28,42,58,72,86,100,116,129,142,155,168,176]){b.beginPath();b.ellipse(cx,cy,r*s,r*s*.82,0,0,Math.PI*2);b.strokeStyle=r===176?'#f181448a':'#f1d5a54f';b.stroke()}
 b.strokeStyle='#fd8b53ae';b.lineWidth=1;b.beginPath();for(let k=0;k<180;k++){let a=k*Math.PI/90,x=Math.cos(a),y=.82*Math.sin(a),r=176*s;segment(b,cx+r*x,cy+r*y,cx+(r+(k%15?3:10))*x,cy+(r+(k%15?3:10))*y)}
 segment(b,cx-12,cy,cx+12,cy);segment(b,cx,cy-12,cx,cy+12);b.stroke();
 for(let a of [-1,1])for(let f of [-1,1]){let x=a<0?6:w-6,y=f<0?6:h-6;b.beginPath();segment(b,x,y,x-11*a,y);segment(b,x,y,x,y-11*f);b.stroke()}
 }}
 // The positional field is rendered separately from its map and labels.
 projectAll();
 updateReset();
 $('factor').textContent=z.toFixed(2);schedule()
}
function schedule(){
 if(!ready||document.hidden)return;
 if(frameTimer){clearTimeout(frameTimer);frameTimer=0}
 if(!frame){last=performance.now();frame=requestAnimationFrame(paint)}
}
function paint(now){
 frame=0;
 guardFrameRate(now);tickPhysics(now);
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
 drawWaves();drawPins();
 labelHits=[];
 let used=[];const protectedDots=pick?[pick.start??pick.end].filter(i=>i!=null):[from,to,...steps];
 if (drag?.moving && drag.id>=0)protectedDots.push(drag.id);
 let slotNext=new Map();
 function label(x,y,r,text,alpha,color,center=false,id=-1){
 if(alpha<.055||x<0||x>w||y<0||y>h)return;ctx.font=atlas?(center?'italic 15px Georgia':'bold 13px Georgia'):orbit?'11px Menlo':'550 12px system-ui';
 if(orbit)text=text.toUpperCase();let width=ctx.measureText(text).width+12;
 let slots=[[x+r+7,y-11],[x-width-r-7,y-11],[x-width/2,y-32],[x-width/2,y+12],[x-width/2,y+38]];if(center)slots.unshift([x-width/2,y-11]);
 const key=mode+'_'+(id===-1?text:id);
 const lastSlot=slotCache.get(key);
 const order=slots.map((s,k)=>k);
 if(lastSlot!==undefined&&lastSlot<slots.length)order.unshift(...order.splice(lastSlot,1));
 for(let k of order){
 const [left,top]=slots[k];
 if(protectedDots.some(j=>j!==id&&points[j][0]>left-5&&points[j][0]<left+width+5&&points[j][1]>top-5&&points[j][1]<top+27))continue;
 if((left<175&&top<50)||(left+width>w-158&&top<56)||left<2||left+width>w-2||top<25||top>h-45||used.some(([l,t,a])=>left<l+a+4&&left+width+4>l&&top<t+24&&top+24>t))continue;
 slotNext.set(key,k);
 if(id>=0&&alpha>.16)labelHits.push({left,top,width,id});
 used.push([left,top,width]);ctx.globalAlpha=alpha;ctx.fillStyle=atlas?'#faf6ebea':pulse?'#090f23db':'#11130fed';ctx.fillRect(left,top,width,22);ctx.fillStyle=color;ctx.fillText(text,left+6,top+15);ctx.globalAlpha=1;break}}
 function trail(path,t){if(t<=0||!path.length)return;ctx.save();ctx.lineCap='round';ctx.strokeStyle=accent;ctx.shadowColor=accent;ctx.shadowBlur=atlas?0:7;
 path.forEach((id,i)=>{let [x,y,r]=points[id],a=motion.reveal(t,i,path.length);if(i){
 let [u,v]=points[path[i-1]],p=motion.reveal(t,i-1,path.length-1);ctx.globalAlpha=motion.ease(t*3);ctx.lineWidth=atlas?2.6:2.4;
 let bend=atlas?.19:pulse?.065:0,mx=(u+x)*.5+(v-y)*bend,my=(v+y)*.5+(x-u)*bend,X=(1-p)**2*u+2*p*(1-p)*mx+p*p*x,Y=(1-p)**2*v+2*p*(1-p)*my+p*p*y;
 ctx.beginPath();ctx.moveTo(u,v);ctx.quadraticCurveTo(u+(mx-u)*p,v+(my-v)*p,X,Y);ctx.stroke();
 if(p>0&&p<1)dot(ctx,X,Y,3.8,atlas?accent:'#fffcda')}
 ctx.globalAlpha=a;dot(ctx,x,y,r+2,accent);ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,r+5,0,7);ctx.stroke();if(orbit){ctx.strokeRect(x-9,y-9,18,18)}
 });ctx.restore()}
 if(!pick){trail(old,cross);trail(steps,progress);}
 let ring=(id,c)=>{let [x,y,r]=points[id];ctx.beginPath();ctx.arc(x,y,r+7,0,7);ctx.strokeStyle=c;ctx.lineWidth=1.3;ctx.stroke()};
 const held=drag?.moving?drag.id:-1;
 if(held>=0){
  ring(held,atlas?'#28261b':'#fefefa');
  label(...points[held],title(held).slice(0,30),1,atlas?'#78200d':'#ffffff',false,held);
 }
 if(pick){
  const locked=pick.start??pick.end;
  if(locked!=null){ring(locked,C[0]);label(...points[locked],niceName(locked).slice(0,32),1,C[0],false,locked)}
 }
 if(!active&&!pick){ctx.globalAlpha=(1-strength)*.9;ring(from,accent);ring(to,accent);ctx.globalAlpha=1}
 if(hover>=0||(!pick&&focus>=0)){let id=hover>=0?hover:steps[focus];if(id!==undefined){let [x,y,r]=points[id];ctx.save();if(hover>=0){ctx.beginPath();for(let k of neighbors[id])segment(ctx,x,y,points[k][0],points[k][1]);ctx.strokeStyle=atlas?'#993c2288':'#ffffff66';ctx.lineWidth=1;ctx.stroke()}
 ring(id,atlas?'#161619':'#fff');label(x,y,r,title(id).slice(0,30),1,accent,false,id);ctx.restore()}}
 if(!pick&&progress>0)steps.forEach((id,k)=>{if(id!==hover&&id!==held&&k!==focus)label(...points[id],title(id).slice(0,29),motion.reveal(progress,k,steps.length),accent,false,id)});
 if(pulse||pick){for(let id of (w<550?[18,84,86,805,79,69]:[18,84,86,805,79,69,5,463,76,40,85,78,25,87]))if(id!==hover&&id!==held&&id!==(pick?.start??pick?.end))label(...points[id],title(id),.94*(1-strength*.58)*(!pick&&steps.includes(id)?1-motion.ease(progress*3):1),atlas?'#283e36':'#e2eaff',false,id)}
 else for(let [x,y,str] of labels[mode]){let [co,si]=orient();label(origin[0]+(x*co-y*si/.82)*scale,origin[1]+(y*co+x*si*.82)*scale,0,str,(atlas?1:.88)*(1-strength*.58),atlas?'#283e36':'#ebddbd',true);}
 slotCache=slotNext;
 if(!progress&&!active)steps=[];
 const dynamic=live&&!scene.sleep;
 if(document.hidden||$('dialog').open)return;
 if(returning||(progress!==target&&!paused)||cross>0||dynamic){
  if(dynamic&&now>activityUntil&&cross===0&&(progress===target||paused)&&!returning&&!drag){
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
