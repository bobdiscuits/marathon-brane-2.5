// Render every projection from the original layout. No changes to the solver.
// Reverse this transform in pointerWorld for grabs, throws, taps and pinning.
function projectMap(x,y,co,si,out=[]){
 const u=x*co-y*si/.82,v=(y*co+x*si*.82)*(orbitAspect/.82);
 out[0]=origin[0]+(u*rollCos-v*rollSin)*scale;
 out[1]=origin[1]+(v*rollCos+u*rollSin)*scale;
 return out
}
const hubs=maps.pulse.map((p,i)=>i).sort((a,b)=>maps.pulse[b][2]-maps.pulse[a][2]);
const brightHubs=new Set(hubs.slice(0,64));
const hubLinks=edges.filter(([i,j])=>brightHubs.has(i)&&brightHubs.has(j));
const tau=Math.PI*2;
let cameraBlend=null;
function updateProjection(aspect,angle){
 orbitAspect=aspect;roll=angle;rollCos=Math.cos(roll);rollSin=Math.sin(roll)
}
function setProjection(animate){
 // 35° is the original Rust projection. Keep its exact ratio on reset.
 const aspect=mode!=='orbit'||look.tilt===35?.82:Math.cos(look.tilt*Math.PI/180);
 const angle=look.view==='inclined'?-.19:0;
 cameraBlend=null;
 if(animate&&mode==='orbit'&&live&&!scene?.sleep&&!reduced.matches&&(aspect!==orbitAspect||angle!==roll)){
  cameraBlend={start:time(),from:orbitAspect,to:aspect,angle,roll}
 }else updateProjection(aspect,angle)
}
function tiltFrame(now){
 const f=cameraBlend;
 if(drag&&!reduced.matches&&live){f.start+=Math.max(0,now-last);return}
 const t=live&&!scene.sleep&&!reduced.matches?Math.max(0,Math.min(1,(now-f.start)/460)):1;
 const eased=t*t*(3-2*t);
 if(t===1){cameraBlend=null;updateProjection(f.to,f.angle)}
 else updateProjection(f.from+(f.to-f.from)*eased,f.roll+(f.angle-f.roll)*eased);
 base(false)
}
function turnOrbits(count){
 if(reduced.matches||hover>=0||active||progress>0||pick||drag||returning||dlg.open||document.hidden||cameraBlend)return;
 rotation=(rotation+180+count/40)%360-180;
 const dial=$('special').querySelector('input'),degrees=Math.round(rotation);
 if(dial&&+dial.value!==degrees){
  dial.value=degrees;$('special').querySelector('.angle').textContent=degrees+'°'
 }
}
function arcInk(c,r,start,end,color,width){
 c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function bloom(c,x,y,r,color,strength){
 if(r<=0||strength<=0||x+r<0||x-r>w||y+r<0||y-r>h)return;
 const gradient=c.createRadialGradient(x,y,0,x,y,r);
 gradient.addColorStop(0,color+byteHex(255*strength));
 gradient.addColorStop(.44,color+byteHex(101*strength));
 gradient.addColorStop(1,color+'00');c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2)
}
function stars(rand,count){
 const {fg,r,sub}=scheme;
 for(let k=0;k<count;k++){
  const x=rand()*w,y=rand()*h,v=rand();
  dot(b,x,y,.19+v*v*.72,(k%5?sub:r)+byteHex(23+rand()*118));
  if(v>.988)bloom(b,x,y,3.8,fg,.16)
 }
}
function graphGrid(step,marks=false){
 if(!look.grid)return;
 b.beginPath();
 for(let x=origin[0]%step;x<w;x+=step)segment(b,x,0,x,h);
 for(let y=origin[1]%step;y<h;y+=step)segment(b,0,y,w,y);
 b.lineWidth=.65;b.strokeStyle=scheme.sub+(mode==='atlas'?'36':'1e');b.stroke();
 if(marks){
  b.beginPath();
  for(let x=origin[0]%step;x<w;x+=step)for(let y=origin[1]%step;y<h;y+=step){
   segment(b,x-3,y,x+3,y);segment(b,x,y-3,x,y+3)
  }
  b.strokeStyle=scheme.link+'a6';b.stroke()
 }
}
function pulseBackdrop(rand){
 if(look.grid)stars(rand,Math.min(2800,w*h/420));
 if(!look.effects)return;
 const {tint,r,a,m}=scheme,s=Math.min(3.5,scale);
 if(look.view==='nebula'){
  for(const [i,color,radius,amount] of [[805,r,43,.26],[18,m,76,.2],[78,tint,96,.42],[337,a,79,.19],[84,r,58,.1]]){
   const [x,y]=points[i];bloom(b,x,y,radius*s,color,amount)
  }
 }else if(look.view==='fireflies'){
  for(const i of hubs.slice(0,36))bloom(b,points[i][0],points[i][1],s*14,i%2?r:m,.2)
 }
}
function pulseLights(strength){
 if(!look.effects||look.view==='nebula'||!look.glow)return;
 const {a,r,shine}=scheme;
 ctx.save();ctx.globalAlpha=Math.min(1,scheme.halos)*(.85-.44*strength);
 if(look.view==='fireflies'){
  const q=scene.state;
  if(!reduced.matches&&!returning){
   ctx.beginPath();
   for(let i=0;i<points.length;i++){
    const [x,y]=points[i],vx=q[6*i+2],vy=q[6*i+3],speed=Math.hypot(vx,vy);
    if(speed<2)continue;
    const f=Math.min(.105,27/speed)*scale;segment(ctx,x,y,x-vx*f,y-vy*f)
   }
   ctx.strokeStyle=r+'a0';ctx.lineWidth=1.1;ctx.stroke()
  }
  for(let k=0;k<points.length;k+=9){
   const [x,y,radius]=points[k],pulse=.56+.38*Math.sin(k*11.8+(reduced.matches?0:scene.tick/91));
   bloom(ctx,x,y,Math.max(radius*3,8),k%2?a:r,pulse*.48)
  }
 }else{
  if(scheme.linkGain>0){
   // Use live coordinates so a dragged hub never leaves a stale connecting line.
   ctx.beginPath();
   for(const [i,j] of hubLinks)segment(ctx,points[i][0],points[i][1],points[j][0],points[j][1]);
   ctx.strokeStyle=scheme.link+byteHex(42*scheme.linkGain);ctx.lineWidth=1;ctx.stroke()
  }
  for(let i of hubs.slice(0,28)){
   const [x,y,radius]=points[i],d=radius*2.5;
   ctx.beginPath();segment(ctx,x-d,y,x+d,y);segment(ctx,x,y-d*1.55,x,y+d*1.55);
   ctx.strokeStyle=shine+'a0';ctx.lineWidth=.75;ctx.stroke();bloom(ctx,x,y,d,a,.37)
  }
 }
 ctx.restore()
}

// Light the same density surface as the contour lines. Its altitude is the
// local concentration of documents in the original Atlas, not a lore score.
const reliefSheet=document.createElement('canvas');
function relief(F,cols,rows,grid){
 const c=reliefSheet.getContext('2d');reliefSheet.width=cols;reliefSheet.height=rows;
 const image=c.createImageData(cols,rows),pixels=image.data;
 const tint=rgb(scheme.tint),sun=rgb(scheme.day?scheme.sub:scheme.r),depth=rgb(scheme.day?scheme.link:scheme.bg);
 for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++){
  const k=i+j*cols,z=F[k];if(z<.06)continue;
  const t=Math.min(1,Math.log1p(z)/3.6);
  const relief=(F[k+1]+F[k+cols]-F[k-1]-F[k-cols])/(1+z);
  const hill=Math.max(-1,Math.min(1,relief*.82)),other=hill>0?sun:depth;
  const amount=Math.abs(hill)*.78;
  for(let n=0;n<3;n++)pixels[4*k+n]=tint[n]*(1-amount)+other[n]*amount;
  pixels[4*k+3]=Math.min(1,z*1.55)*(Math.floor(t*7)/7*.74+Math.abs(hill)*.45+.19)*(scheme.day?51:104)
 }
 c.putImageData(image,0,0);
 b.drawImage(reliefSheet,-grid/2,-grid/2,cols*grid,rows*grid)
}
function atlasBackdrop(rand){
 const survey=look.view==='survey';
 graphGrid(survey?54:85,survey);
 if(survey){
  const [cx,cy]=origin;
  b.save();b.translate(cx,cy);b.setLineDash([1.4,5]);
  for(let rad=36;rad<208;rad+=36)arcInk(b,rad*scale,0,tau,scheme.r+'80',.9);
  b.restore();
  for(const [x,y] of labels.atlas){
   const [u,v]=projectMap(x,y,1,0);
   b.beginPath();segment(b,u-7,v+16,u+7,v+16);segment(b,u,v+12,u,v+20);
   b.strokeStyle=scheme.hot+'bf';b.lineWidth=.95;b.stroke()
  }
 }else paper();
 if(look.effects)for(let k=0;k<Math.min(8800,w*h/110);k++)dot(b,rand()*w,rand()*h,rand()*.77,scheme.fg+'19')
}
const orbitRings=[14,28,42,58,72,86,100,116,129,142,155,168];
function orbitalPlane(c){
 c.translate(...origin);c.rotate(roll);c.scale(1,orbitAspect)
}
function orbitBackdrop(rand){
 const {r,a,sub,tint,hot,m}=scheme;
 const radar=look.view==='radar',tilted=look.view==='inclined';
 const [cx,cy]=origin,s=scale,unit=176*s;
 stars(rand,Math.min(2200,w*h/550));
 graphGrid(radar?46:63,radar);
 bloom(b,cx,cy,unit*1.36,tint,.34);
 b.save();orbitalPlane(b);
 // Three bands correspond to the three sets of rings in the Rust layout.
 for(const [lo,hi,ink] of [[7,49,a],[51,108,m],[110,174,r]]){
  arcInk(b,(hi+lo)*s/2,0,tau,ink+'0b',(hi-lo)*s)
 }
 for(const radius of orbitRings){
  const ink=radius<50?a:radius<108?m:r;
  arcInk(b,radius*s,0,tau,ink+'0b',5.5);
  arcInk(b,radius*s,0,tau,ink+(radius<50?'80':'57'),.84)
 }
 b.setLineDash([1.5,4]);
 for(const k of [49,110,182])arcInk(b,k*s,0,tau,(k===49?a:r)+'73',.85);
 b.setLineDash([]);
 const ticks=radar?360:240;
 for(let j=0;j<3;j++){
  b.beginPath();
  for(let i=0;i<ticks;i++){
   if((i%(ticks/12)===0?2:i%5===0?1:0)!==j)continue;
   const theta=tau*i/ticks,cos=Math.cos(theta),sin=Math.sin(theta);
   const outer=unit+[3.5,6.5,11.5][j];
   segment(b,cos*unit,sin*unit,cos*outer,sin*outer);
   if(j===2&&radar)segment(b,cos*10*s,sin*10*s,cos*unit,sin*unit)
  }
  b.strokeStyle=[sub+'6a',r+'bd',hot+(radar?'58':'ff')][j];b.lineWidth=j===2&&!radar?1.6:.85;b.stroke()
 }
 arcInk(b,unit,0,tau,r+'66',.7);
 for(let i=0;i<12;i++){
  const angle=i*tau/12;
  arcInk(b,unit+10,angle+.043,angle+.16,i%3?r+'57':a+'d9',i%3?1.6:2.3)
 }
 b.restore();
 if(tilted){
  b.save();b.translate(cx,cy);b.rotate(roll-.015);b.scale(1,.045);
  const line=b.createRadialGradient(0,0,0,0,0,unit*1.48);
  line.addColorStop(0,a+'77');line.addColorStop(.42,r+'39');line.addColorStop(1,r+'00');
  b.fillStyle=line;b.fillRect(-unit*1.5,-unit*1.5,unit*3,unit*3);b.restore()
 }
 b.beginPath();
 for(const x of [7,w-7])for(const y of [7,h-7]){
  segment(b,x,y,x+(x>8?-13:13),y);segment(b,x,y,x,y+(y>8?-13:13))
 }
 b.strokeStyle=hot+'ad';b.lineWidth=1;b.stroke()
}
function scanAngle(){return -.94+scene.tick*tau/(120*(look?.view==='radar'?19:34))}
function scanEnabled(){return mode==='orbit'&&look.effects&&!reduced.matches&&look.terrain>0}
function orbitalLights(strength){
 if(!look.terrain)return;
 const {bg,a,r,shine}=scheme,[cx,cy]=origin;
 const radius=176*scale,core=Math.max(2.4,Math.min(34,scale*6.25));
 const intensity=Math.min(1,look.terrain/100)*(1-strength*.6);
 ctx.save();ctx.globalAlpha=intensity;
 const s=scale,m=scheme.m;
 ctx.save();orbitalPlane(ctx);
 ctx.rotate(rotation*Math.PI/180);
 for(const [x,y] of labels.orbit){
  const theta=Math.atan2(y/.82,x),outer=Math.hypot(x,y/.82)>125;
  const rad=(outer?174:106)*s;
  arcInk(ctx,rad,theta-.103,theta+.103,(outer?r:m)+'aa',1.65);
  arcInk(ctx,rad,theta-.014,theta+.014,outer?r:m,2.8)
 }
 ctx.restore();

 if(scanEnabled()){
  ctx.save();orbitalPlane(ctx);ctx.rotate(scanAngle());
  const ink=look.view==='radar'?a:r;
  const spread=.38;
  const wash=ctx.createConicGradient?ctx.createConicGradient(-spread,0,0):null;
  if(wash){
   wash.addColorStop(0,ink+'00');wash.addColorStop(spread/tau,ink+(look.view==='radar'?'48':'27'));
   ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,radius,-spread,0);ctx.closePath();ctx.fill()
  }
  ctx.beginPath();segment(ctx,0,0,radius,0);ctx.lineWidth=1.1;ctx.strokeStyle=ink+'b8';ctx.stroke();
  dot(ctx,radius,0,3,ink);dot(ctx,radius,0,1.25,shine);ctx.restore()
 }
 // Only the small aperture overlays the field. Keep the inner ring grabbable.
 const aperture=Math.min(core,10*scale*orbitAspect*.74);
 if(aperture>1.4){
  ctx.translate(cx,cy);
  const intr=aperture;
  const glow=ctx.createRadialGradient(0,0,0,0,0,intr*4);
  glow.addColorStop(0,shine);glow.addColorStop(.21,a+'e0');glow.addColorStop(.32,a+'70');glow.addColorStop(1,a+'00');
  ctx.fillStyle=glow;ctx.fillRect(-4*intr,-4*intr,intr*8,intr*8);
  dot(ctx,0,0,intr,bg);
  arcInk(ctx,intr,0,tau,a,1.15);arcInk(ctx,intr,-2.9,-.85,shine,1.45);
  ctx.rotate(roll);ctx.scale(1,.4);arcInk(ctx,intr*1.64,-.1,Math.PI+.1,a+'df',2)
 }
 ctx.restore()
}
function drawBackdrop(){
 let seed=244;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 b.save();b.globalAlpha=Math.min(1,look.terrain/100);
 if(look.terrain){
  if(mode==='pulse')pulseBackdrop(rand);
  else if(mode==='atlas')atlasBackdrop(rand);
  else orbitBackdrop(rand)
 }
 b.restore()
}
