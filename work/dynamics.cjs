const fs=require('fs'),assert=require('node:assert/strict');
const moduleWasm=new WebAssembly.Module(fs.readFileSync(__dirname+'/physics.wasm'));
const edge=fs.readFileSync(__dirname+'/edges','utf8').trim().split(/\s+/).map(Number);
const n=edge.shift(),m=edge.length/2;const adj=Array.from({length:n},()=>[]);
for(let i=0;i<edge.length;i+=2){adj[edge[i]].push(edge[i+1]);adj[edge[i+1]].push(edge[i])}
const modes=['pulse','atlas','orbit'];
function world(kind){
 const home=kind?require('./'+modes[kind]+'.json'):fs.readFileSync(__dirname+'/xy','utf8').trim().split('\n').map(line=>line.split(' ').map(Number));
 const a=new WebAssembly.Instance(moduleWasm).exports;
 const ptr=a.allocate(n,m,kind);let q=new Float32Array(a.memory.buffer,ptr,n*6);
 for(let i=0;i<n;i++)q.set(home[i].slice(0,2),i*6);
 new Uint32Array(a.memory.buffer,a.edges_ptr(),edge.length).set(edge);a.build();q=new Float32Array(a.memory.buffer,ptr,n*6);
 const dist=i=>Math.hypot(q[6*i]-home[i][0],q[6*i+1]-home[i][1]);
 const stats=id=>{
 let near=adj[id].map(dist).sort((a,b)=>b-a);
 let all=home.map((_,i)=>dist(i));assert(all.every(Number.isFinite));
 return {d:+dist(id).toFixed(1),nearMax:+near[0].toFixed(2),nearMed:+near[Math.floor(near.length/2)].toFixed(2),moved:all.filter(d=>d>1).length,big:all.filter(d=>d>10).length,far:all.filter((d,i)=>d>1&&i!==id&&!adj[id].includes(i)).length,peak:Math.round(Math.max(...all))}};
 const step=t=>{let v;for(let i=0;i<t;i+=10)v=a.advance(Math.min(t-i,10));return v};
 return {a,q,dist,home,stats,step};
}
module.exports={world,modes,n,adj};
if(require.main===module)for(let k=0;k<3;k++){
 const {a,q,home,dist,stats,step}=world(k);console.log(modes[k]);
 let t=performance.now();step(480);console.log('ms/tick',(performance.now()-t)/480,'ambient',stats(18));
 for(let id of [18,104,805,928]){
 a.reset();a.tune(1,1,0);
 for(let i=1;i<=36;i++){a.hold(id,home[id][0]+80*i/36,home[id][1]+40*i/36);a.advance(1)}
 step(36);let pulled=stats(id);
 a.release(id,260,130,0);step(5);let thrown=stats(id);
 let v=step(610);
 console.log(id,'drag',Object.values(pulled).join(' '),'throw',thrown.d,'rest',Object.values(stats(id)).join(' '),'vel',v.toFixed(3));
 }
}
