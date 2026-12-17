// Pointer coordinates, velocities and camera gestures are converted to
// solver units before touching any node. Links and source texts never change.
const contacts=new Map();
let drag=null;
function orient() {
  const angle = mode==='orbit' ? rotation*Math.PI/180 : 0;
  return [Math.cos(angle),Math.sin(angle)];
}
function nearest(x,y,touch=false) {
  // Trace waypoints and visible labels remain grabbable in dense areas.
  for (const i of pick ? [] : active ? steps : [from,to]) {
    const [a,b,r]=points[i];
    if(Math.hypot(a-x,b-y)<=r+1.5)return i;
  }
  for(const box of labelHits){
    if(x>=box.left&&x<=box.left+box.width&&y>=box.top&&y<=box.top+22)return box.id;
  }
  let best=Infinity,id=-1;
  points.forEach(([a,b,r],i)=>{
    const d=Math.hypot(x-a,y-b);
    const radius=Math.max(touch?12:6,r+3,!pick && active && steps.includes(i)?r+4:0);
    if (d<=radius && (d<best || (d===best && scene.pins.has(i)))) {best=d;id=i}
  });
  return id;
}
function unhover() {
  hover=-1;
  $('tip').hidden=true;
  canvas.classList.remove('overNode');
  schedule();
}
function showHover(x,y) {
  hover=nearest(x,y);
  canvas.classList.toggle('overNode',hover>=0);
  const tip=$('tip');
  tip.hidden=hover<0;
  if (hover>=0) {
    tip.textContent=pick?(pick.start==null?'Start at ':'Trace to ')+niceName(hover):entries[hover].type+' · Click to read · '+(scene.pins.has(hover)?'Drag to release':'Drag to move');
    tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth-5,x+14))+'px';
    tip.style.top=(y>tip.offsetHeight+42 ? y-tip.offsetHeight-18 : y+22)+'px';
  }
  schedule();
}
function cancelDrag() {
  const d=drag;
  drag=null;
  canvas.classList.remove('movingNode');
  if (!d?.moving) return;
  if (d.id>=0) {
    scene.api.cancel();scene.sleep=d.sleep;scene.dirty=d.dirty;
    projectAll();updateReset();schedule();
  }else{dx=d.panX;dy=d.panY;base()}
}
function abortGesture() {
  cancelDrag();
  for (const key of contacts.keys()) {
    if (canvas.hasPointerCapture(key)) canvas.releasePointerCapture(key);
  }
  contacts.clear();
  unhover();
}
function pinchState() {
  const [[a,b],[x,y]]=contacts.values();
  return [(a+x)/2,(b+y)/2,Math.hypot(x-a,y-b)];
}
// Keep dropped nodes reachable even if the pointer leaves the canvas or
// crosses an overlay. Cache interactive rectangles only once per gesture.
function protectedAreas() {
  const c=canvas.getBoundingClientRect();
  return [$('special'),canvas.parentNode.querySelector('.tools'),resetButton,$('physicsBar')].map(control=>{
    const r=control.getBoundingClientRect();
    return [r.left-c.left,r.top-c.top,r.right-c.left,r.bottom-c.top];
  });
}
function reachable(d,x,y) {
  const p=d.pad;
  x=Math.max(p,Math.min(w-p,x));
  y=Math.max(p,Math.min(h-p,y));
  for (const [l,t,r,b] of d.areas) {
    if (x<l-p || x>r+p || y<t-p || y>b+p) continue;
    // These tools are anchored to the top and bottom screen margins.
    y=t<h/2?b+p:t-p;
  }
  return [x,y];
}
// Keep a small velocity history instead of trusting the last input event.
// A quick release carries momentum; slowing down or dwelling removes it.
function sample(d,x,y,t) {
  if (!Number.isFinite(t))return;
  const a=d.samples, tail=a[a.length-1];
  if(tail && t<=tail[0])a.pop();
  a.push([t,x,y]);
  while(a.length>2 && a[1][0]<t-88)a.shift();
}
function throwSpeed(d) {
  const a=d.samples;
  if(a.length<2)return [0,0];
  const [end,x,y]=a.at(-1);
  let vx=0,vy=0,total=0;
  for(let j=a.length-2;j>=0;j--){
    const [t,u,v]=a[j],ms=end-t;
    if(ms>122)break;
    const weight=Math.exp(-ms/48)*Math.min(ms/12,1);
    const factor=1000*weight/Math.max(12,ms);
    vx+=(x-u)*factor;vy+=(y-v)*factor;total+=weight;
  }
  if(!total)return [0,0];
  vx/=total;vy/=total;
  const speed=Math.hypot(vx,vy);
  if(speed*scale<40)return [0,0];
  const gain=365*Math.tanh(speed/450)/speed;
  return [vx*gain,vy*gain];
}
function movePointer(x,y,t) {
  const d=drag;
  const mx=x-d.x, my=y-d.y;
  if (!d.moving && Math.hypot(mx,my)<d.threshold) return;
  if (d.id<0) {
    d.moving=true;
    dx=d.panX+mx;dy=d.panY+my;
    base();
    return;
  }
  if(!d.moving){
    scene.api.snapshot();
    d.moving=true;
    canvas.classList.add('movingNode');
    wakePhysics();
  }
  const [px,py]=reachable(d,d.screenX+mx,d.screenY+my);
  const [u,v]=pointerWorld(px,py);
  sample(d,u,v,t);
  scene.api.hold(d.id,u,v);
  projectAll();wakeFrames();
}
canvas.onpointerleave=()=>{if (!drag) unhover()};
canvas.onpointerdown=e=>{
  if (!ready || e.button!==0 || !points.length) return;
  if (returning) {finishReset();base()}
  const x=e.offsetX,y=e.offsetY;
  canvas.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId,[x,y]);
  unhover();
  // If a second finger arrives, roll back any incipient node drag. Pinching
  // never leaves a node behind, even if the first finger started on a dot.
  if (contacts.size!==1) {cancelDrag();return}
  const touch=e.pointerType==='touch';
  const id=nearest(x,y,touch), [screenX,screenY,r]=points[id]||[0,0,0];
  drag={key:e.pointerId,mode,id,x,y,screenX,screenY,pad:r+5,sleep:scene.sleep,dirty:scene.dirty,
        samples:[[e.timeStamp,...pointerWorld(screenX,screenY)]],shift:e.shiftKey,
        threshold:touch?7:4,areas:id<0?[]:protectedAreas(),panX:dx,panY:dy,moving:false};
};
canvas.onpointermove=e=>{
  const x=e.offsetX,y=e.offsetY;
  if (!contacts.has(e.pointerId)) {
    if (!contacts.size && !returning && ready && e.pointerType!=='touch') showHover(x,y);
    return;
  }
  const before=contacts.size===2?pinchState():null;
  contacts.set(e.pointerId,[x,y]);
  if (before) {
    const [a,b,d]=pinchState();
    dx+=a-before[0];dy+=b-before[1];
    zoom(d>0&&before[2]>0?d/before[2]:1,a,b);
  } else if (drag?.key===e.pointerId) movePointer(x,y,e.timeStamp);
};
function losePointer(e) {
  if (!contacts.delete(e.pointerId)) return;
  if (drag?.key===e.pointerId) cancelDrag();
  unhover();
}
canvas.onpointercancel=losePointer;
canvas.onlostpointercapture=losePointer;
canvas.onpointerup=e=>{
  if (!contacts.delete(e.pointerId) || drag?.key!==e.pointerId) return;
  const d=drag;
  const [x,y]=[e.offsetX,e.offsetY];
  // Some stylus/touch clients coalesce the final move with pointerup.
  movePointer(x,y,e.timeStamp);
  drag=null;
  canvas.classList.remove('movingNode');
  unhover();
  if (!d.moving) {
    if (d.id>=0) {
      if(d.shift || e.shiftKey)setPin(d.id,!scene.pins.has(d.id));
      else mapSelection(d.id);
    } else if(!pick && live && !reduced.matches) kick(...pointerWorld(x,y));
    return;
  }
  if (d.id>=0) {
    const pin=d.shift || e.shiftKey || holdDrop;
    const [vx,vy]=live?throwSpeed(d):[0,0];
    scene.api.release(d.id,vx,vy,pin?1:0);
    if(pin)scene.pins.add(d.id);else scene.pins.delete(d.id);
    wakePhysics();
  }
};
window.addEventListener('blur',abortGesture);
canvas.onwheel=e=>{
  e.preventDefault();
  if (!contacts.size) {unhover();zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)}
};
