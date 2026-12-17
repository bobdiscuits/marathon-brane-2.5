const {world,modes,n,adj}=require('./dynamics.cjs'),assert=require('node:assert/strict');
let seed=92;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const numbers=q=>assert.ok(q.every(Number.isFinite));
for(let k=0;k<3;k++){
 const {a,q,home,dist,step}=world(k);
 const original=q.slice();
 a.tune(1,1,0);
 let err=step(60);
 assert(err<.01,'map at rest stays at rest');
 let checks=[];
 for(let i of [18,104,805,928]){
  a.reset();a.snapshot();
  const [x,y]=home[i];
  for(let t=1;t<=36;t++){
   a.hold(i,x+80*t/36,y+40*t/36);a.advance(1);
  }
  step(36);
  let affected=adj[i].filter(j=>dist(j)>1).length;
  assert(affected>0);
  let remote=home.filter((_,j)=>i!==j&&!adj[i].includes(j)&&dist(j)>1).length;
  assert(remote>=1);
  let distance=dist(i);
  a.release(i,260,130,0);step(5);
  const extra=dist(i)-distance;
  assert(extra>3,'flick continues after release');
  let max=step(170);
  let rest=step(1100);
  assert(rest<Math.max(2,max*.18),'motion damps without ambient driving');
  numbers(q);
  checks.push([i,affected,remote,extra.toFixed(1),rest.toFixed(3)]);
 }
 console.log(modes[k],JSON.stringify(checks));
 a.reset();assert.deepEqual(q,original);
 // A canceled grab restores the pre-gesture state on all 1,298 nodes.
 a.snapshot();a.hold(18,-111,44);step(30);a.cancel();assert.deepEqual(q,original);
 // A pin resists both the springs and impulse waves.
 a.hold(104,-18,32);a.release(104,350,0,1);a.ripple(0,0,2);step(155);
 assert.equal(q[104*6],-18);assert.equal(q[104*6+1],32);
 a.clear_pin(104);step(90);assert.notEqual(q[104*6],-18);
 // Equivalent elapsed time in mixed frame sizes yields identical physics.
 a.reset();a.tune(1,1,1);a.ripple(0,0,1.5);step(120);const s=q.slice();
 a.reset();a.ripple(0,0,1.5);for(let t=0;t<120;t++)a.advance(1);assert.deepEqual(q,s);
 // Stress high stiffness and low damping, repeated flings, pins, collisions and waves.
 a.tune(1.85,.5,1);
 for(let t=0;t<110;t++){
  let i=t%7?Math.floor(rand()*n):18;
  a.hold(i,(rand()-.5)*375,(rand()-.5)*298);step(5);
  a.release(i,(rand()-.5)*2500,(rand()-.5)*2500,t%11===0?1:0);
  if(t%4===0)a.ripple(0,0,2);
  step(9);numbers(q);
  for(let u=0;u<q.length;u+=6){
   assert(Math.abs(q[u])<610&&Math.abs(q[u+1])<610);
   assert(Math.hypot(q[u+2],q[u+3])<476)
  }
 }
 a.reset();assert.deepEqual(q,original);
 console.log(modes[k],'stable, exact reset, fixed tick, pin, cancel, stress passed')
}
