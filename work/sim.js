// Each map owns its own solver. The document index is read-only and separate.
const scenes={},physicsButton=$('physics'),physicsPanel=$('physicsPanel');
let scene=null,live=!reduced.matches,flow=!reduced.matches,holdDrop=false;
let springGain=1,dragGain=1,returning=null,frameTimer=0,simTime=0,carry=0;
let activityUntil=0,fieldDirty=true,renderField;
const resetButton=$('resetLayout');
const layoutNames=['pulse','atlas','orbit'];
const fixedStep=1000/120;
const time=()=>performance.now();
const pointerWorld=(x,y)=>{
  const [co,si]=orient(),dx=(x-origin[0])/scale,dy=(y-origin[1])/scale;
  const u=dx*rollCos+dy*rollSin,v=(dy*rollCos-dx*rollSin)*(.82/orbitAspect);
  return [u*co+v*si/.82,v*co-u*si*.82];
};
function initPhysics(mod) {
  const links=new Uint32Array(edges.flat());
  layoutNames.forEach((layout,k)=>{
    const data=maps[layout],api=new WebAssembly.Instance(mod,{}).exports;
    const ptr=api.allocate(data.length,edges.length,k);
    let state=new Float32Array(api.memory.buffer,ptr,6*data.length);
    data.forEach(([x,y],i)=>{state[6*i]=x;state[6*i+1]=y});
    new Uint32Array(api.memory.buffer,api.edges_ptr(),links.length).set(links);
    api.build();
    state=new Float32Array(api.memory.buffer,ptr,6*data.length);
    scenes[layout]={api,state,base:state.slice(),dirty:false,pins:new Set(),sleep:false,quiet:0,
      waves:[],ready:false,tick:0};
  });
  useScene();
}
function useScene(){
  if(!scenes[mode])return;
  scene=scenes[mode];simTime=0;carry=0;
  // One restrained arrival impulse. Subsequent view changes preserve state.
  if(!scene.ready&&live&&flow)scene.api.ripple(18,-6,.85);
  scene.ready=true;
  tune();projectAll();updateReset();wakeFrames(1850);
}
function tune(){
  if(scene)scene.api.tune(springGain,dragGain,flow?1:0);
}
function updateReset(){
  const count=scene?.pins.size||0;
  resetButton.disabled=!scene||!!returning||(!scene.dirty&&scene.sleep);
  resetButton.title='Restore the original '+mode+' map and clear pins, keeping Trace and camera';
  $('unpinned').disabled=!count;
  $('unpinned').textContent=count?'Release pins ('+count+')':'Release pins';
  const playing=live&&!scene?.sleep;
  $('playSim').setAttribute('aria-label',playing?'Pause physics':'Resume physics');
  $('playSim').title=playing?'Pause physics':'Resume physics';
  $('physicsBar').classList.toggle('stopped',!live);
  $('physicsBar').classList.toggle('resting',!!scene?.sleep);
}
function wakeFrames(ms=2700){
  activityUntil=time()+ms;
  if(frameTimer){clearTimeout(frameTimer);frameTimer=0}
  schedule();
}
function wakePhysics(){
  scene.sleep=false;scene.quiet=0;scene.dirty=true;
  updateReset();wakeFrames();
}
function projectAll(){
  if(!scene||!origin||!points.length)return;
  const [co,si]=orient();
  const s=scene.state,t=maps[mode],rest=scene.sleep&&!scene.dirty;
  for(let i=0;i<points.length;i++){
    const x=rest?t[i][0]:s[i*6], y=rest?t[i][1]:s[i*6+1];
    projectMap(x,y,co,si,points[i]);
  }
  fieldDirty=true;
}
function finishReset(){
  if(!returning)return;
  const a=returning.scene;
  a.api.reset();a.pins.clear();a.waves.length=0;a.sleep=true;a.dirty=false;a.quiet=0;
  returning=null;simTime=0;carry=0;
  projectAll();updateReset();
}
function restoreLayout(){
  if(!scene||returning)return;
  abortGesture();hidePanel();
  returning={start:time(),scene,coords:scene.state.slice()};
  scene.pins.clear();
  updateReset();
  if(reduced.matches||!live)finishReset();
  wakeFrames(700)
}
function tickPhysics(now){
  if(returning){
    const t=(now-returning.start)/620;
    if(t>=1||reduced.matches)finishReset();
    else {
      const blend=motion.ease(t),s=scene.state,initial=returning.coords,base=scene.base;
      for(let k=0;k<s.length;k+=6){
        s[k]=initial[k]+(base[k]-initial[k])*blend;
        s[k+1]=initial[k+1]+(base[k+1]-initial[k+1])*blend;
        s[k+5]=initial[k+5]*(1-blend);
      }
      projectAll();
    }
    return;
  }
  const dt=simTime?Math.max(0,Math.min(75,now-simTime)):0;
  simTime=now;
  if(!live||scene.sleep||$('dialog').open)return;
  carry+=dt;
  const count=Math.floor(carry/fixedStep);
  if(!count)return;
  carry-=count*fixedStep;
  const speed=scene.api.advance(count);
  scene.tick+=count;
  if(mode==='orbit'&&look.spin)turnOrbits(count);
  // A stationary solver can still be driving an explicitly rotating camera.
  const spinning=mode==='orbit'&&look.spin&&!reduced.matches;
  if(speed<.055&&!drag&&!flow&&!spinning){
    scene.quiet+=dt;if(scene.quiet>620){scene.sleep=true;updateReset()}
  }else scene.quiet=0;
  projectAll();
}
function kick(x,y,power=1.65){
  if(!scene)return;
  finishReset();
  live=true;scene.api.ripple(x,y,power);
  if(!reduced.matches){
    if(scene.waves.length>=8)scene.waves.shift();
    scene.waves.push({x,y,start:scene.tick});
  }
  wakePhysics();
}
// Match the actual pressure front in the solver, including map rotation.
function drawWaves(){
 const list=scene.waves;
 if(!list.length)return;
 const [co,si]=orient();
 ctx.save();ctx.lineWidth=1;ctx.strokeStyle=colors[mode][0];
 for(let k=list.length-1;k>=0;k--){
   const {x,y,start}=list[k],age=(scene.tick-start)/120;
   if(age>1.12){list.splice(k,1);continue}
   const [cx,cy]=projectMap(x,y,co,si);
   ctx.setTransform(dpr,0,0,dpr,cx*dpr,cy*dpr);
   ctx.rotate(roll);ctx.scale(1,orbitAspect/.82);ctx.transform(co,si*.82,-si/.82,co,0,0);
   ctx.globalAlpha=.36*(1-age/1.12)**2;
   ctx.beginPath();ctx.arc(0,0,305*age*scale,0,2*Math.PI);ctx.stroke()
 }
 ctx.restore();
}
function impulseAt(i) {
  if(!live||reduced.matches||returning||scene.sleep||drag||scene.pins.has(i))return;
  const k=steps.indexOf(i);
  const j=steps[k+1]??steps[k-1];
  if(j===undefined)return;
  const q=scene.state, x=q[6*j]-q[6*i],y=q[6*j+1]-q[6*i+1];
  const size=Math.max(1,Math.hypot(x,y));
  scene.api.pluck(i,-y/size*36,x/size*36);
  activityUntil=time()+1800;
}
function hidePanel(){
  physicsPanel.hidden=true;physicsButton.setAttribute('aria-expanded','false')
}
physicsButton.onclick=()=>{
  const open=physicsPanel.hidden;
  physicsPanel.hidden=!open;physicsButton.setAttribute('aria-expanded',String(open));
};
document.addEventListener('pointerdown',e=>{
  if(!physicsPanel.hidden&&!physicsPanel.contains(e.target)&&!physicsButton.contains(e.target))hidePanel()
},true);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!physicsPanel.hidden){hidePanel();physicsButton.focus();e.stopImmediatePropagation()}
},true);
function togglePhysics(){
  finishReset();live=scene.sleep||!live;simTime=0;
  if(live)wakePhysics();else {updateReset();wakeFrames()}
}
$('playSim').onclick=togglePhysics;
resetButton.onclick=restoreLayout;
$('wave').onclick=()=>{
  // Start on a real dot near the center even when zoomed or panned.
  let i=0,d=Infinity;
  points.forEach(([x,y],k)=>{let r=(x-w/2)**2+(y-h/2)**2;if(r<d){d=r;i=k}});
  kick(scene.state[6*i],scene.state[6*i+1],2.0);hidePanel();
};
$('unpinned').onclick=()=>{
  for(const i of scene.pins)scene.api.clear_pin(i);
  scene.pins.clear();wakePhysics();hidePanel()
};
$('flow').checked=flow;
$('flow').onchange=e=>{flow=e.target.checked;tune();if(flow)live=true;wakePhysics()};
$('stick').onchange=e=>holdDrop=e.target.checked;
function tuneSliders(){
  const a=$('elastic'),c=$('damping');
  springGain=Number(a.value)/100;dragGain=Number(c.value)/100;
  $('elasticOut').textContent=springGain.toFixed(2)+'×';
  $('dampingOut').textContent=dragGain.toFixed(2)+'×';
  tune();wakePhysics()
}
$('elastic').oninput=$('damping').oninput=tuneSliders;
$('defaults').onclick=()=>{
  $('elastic').value=$('damping').value=100;
  $('flow').checked=flow=live=!reduced.matches;
  $('stick').checked=holdDrop=false;
  tuneSliders()
};
function setPin(i,value){
  if(!scene||returning)return;
  if(value){scene.api.release(i,0,0,1);scene.pins.add(i)}
  else {scene.api.clear_pin(i);scene.pins.delete(i)}
  wakePhysics()
}
function drawPins(){
  ctx.save();ctx.lineWidth=1.3;
  for(let i of scene.pins){
    if(drag?.moving&&drag.id===i)continue;
    let [x,y,r]=points[i];let s=r+5;
    ctx.strokeStyle=scheme.fg;ctx.beginPath();
    ctx.moveTo(x,y-s);ctx.lineTo(x+s,y);ctx.lineTo(x,y+s);ctx.lineTo(x-s,y);ctx.closePath();ctx.stroke()
  }
  ctx.restore();
}
document.addEventListener('visibilitychange',()=>{simTime=0;if(!document.hidden)wakeFrames(500)});
$('dialog').addEventListener('close',()=>{simTime=0;wakeFrames(500)});
reduced.addEventListener('change',()=>{
  if(reduced.matches){live=flow=false;$('flow').checked=false;tune();updateReset();wakeFrames()}
});
