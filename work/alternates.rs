// Build the two alternate coordinate tables using only the frozen public
// archive, the shared degree vector and the undirected link list.
// Run from the project root. Python reads the gzipped path list; placement,
// topology, grouping, collision resolution and output are handled in Rust.
use std::{f64::consts::TAU,fs,process::Command};
type P=[f64;2];
type Map=Vec<P>;
type Links=Vec<Vec<usize>>;
const N:usize=14;
const LABELS:[&str;N]=["Brane","Marathon","Marathon 2","Infinity","Cryo Archive","Perimeter","Dire Marsh","Outpost","Factions","Runners & gear","UESC intercepts","Other intercepts","World","Career"];
fn group(p:&str)->usize{
 if !(p.starts_with("Leela/")||p.starts_with("Mirror/")) {return 0}
 // Only use directories; an entry title may mention a different region.
 let l=p.rsplit_once('/').unwrap().0.to_lowercase()+"/";
 if l.contains("intercept"){return if l.contains("uesc"){10}else{11}}
 for (n,x) in ["marathon 1/","marathon 2 -","marathon infinity/","cryo-archive","perimeter","dire-marsh","outpost","faction","/runner"].iter().enumerate(){
   if l.contains(x) {return n+1}
 }
 if l.contains("loot"){return 9}
 if l.contains("world")||l.contains("threats"){return 12}
 if l.contains("career"){return 13}
 for (n,x) in ["marathon-1/","marathon-2/","marathon-infinity/"].iter().enumerate(){if l.contains(x){return n+1}}
 0
}
fn read(path:&str)->String{fs::read_to_string(path).unwrap()}
fn main(){
 let cmd=Command::new("python3").args(["-c","import json,gzip;print('\\n'.join(f['path'] for f in json.load(gzip.open('work/vault.gz'))['files']))"]).output().unwrap();
 assert!(cmd.status.success());
 let text=String::from_utf8(cmd.stdout).unwrap();
 let names:Vec<&str>=text.lines().collect();
 let n=names.len();
 let mut g:Links=vec![vec![];n];
 let edges=read("work/edges");let mut ints=edges.split_whitespace().map(|s|s.parse::<usize>().unwrap());assert_eq!(ints.next(),Some(n));
 while let Some(i)=ints.next(){let j=ints.next().unwrap();g[i].push(j);g[j].push(i)}
 let mut groups:Vec<Vec<usize>>=vec![vec![];N];
 let mut initial=Vec::new();
 for (i,l) in read("work/xy").lines().enumerate(){let q:Vec<f64>=l.split_whitespace().map(|s|s.parse().unwrap()).collect();assert_eq!(q[2],g[i].len() as f64);
   initial.push([q[0],q[1]]);groups[group(names[i])].push(i)
 }
 assert_eq!(initial.len(),n);
 for (i,ids) in groups.iter().enumerate(){println!("{} {} {}",i,LABELS[i],ids.len())}
 let (o,ol)=orbit(&g,&groups,&initial);
 let (a,al)=atlas(&g,&groups,&initial);
 write("orbit",&o,&g);
 write("atlas",&a,&g);
 fs::write("work/labels.json",format!("{{\"atlas\":{al},\"orbit\":{ol}}}\n")).unwrap();
}
fn write(name:&str,xy:&Map,g:&Links){
 let mut nearest=vec![999.;xy.len()];
 let mut ext=[0_f64;2];
 let s=xy.iter().enumerate().map(|(i,&[x,y])|{
  assert!(x.is_finite()&&y.is_finite());
  for j in 0..i{let d=dist(xy[i],xy[j]);if nearest[i]>d{nearest[i]=d};if nearest[j]>d{nearest[j]=d};}
  ext[0]=ext[0].max(x.abs());ext[1]=ext[1].max(y.abs());
  format!("[{x:.3},{y:.3},{}]",g[i].len())
 }).collect::<Vec<_>>().join(",\n");
 nearest.sort_by(f64::total_cmp);
 println!("{name}: bounds {ext:?}, min distance {:.3}, median {:.3}",nearest[0],nearest[xy.len()/2]);
 assert!(nearest[0]>2.8);
 fs::write(format!("work/{name}.json"),format!("[{s}]\n")).unwrap();
}
fn dist(p:P,q:P)->f64{(p[0]-q[0]).hypot(p[1]-q[1])}
fn polar(r:f64,a:f64)->P{[r*a.cos(),r*a.sin()*0.82]}
fn label(x:f64,y:f64,s:&str)->String{format!("[{x:.2},{y:.2},\"{s}\"]")}
fn orbit(g:&Links,groups:&Links,xy:&Map)->(Map,String){
 let mut map=vec![[f64::NAN;2];g.len()];
 let mut labels=vec![];
 for (zones,rings,a0) in [
  (vec![0],vec![14.,28.,42.],-1.3),
  (vec![1,2,3],vec![58.,72.,86.,100.],-0.72),
  (vec![5,6,7,12,13,9,8,11,10,4],vec![116.,129.,142.,155.,168.],0.1)
 ]{
 let mut a=a0;
 let total:usize=zones.iter().map(|&k|groups[k].len()).sum();
 let gap=if zones.len()>3{0.062}else{0.123};
 let available=TAU-zones.len() as f64*gap;
 for id in zones{
   let mut nodes=groups[id].clone();
   let span=available*nodes.len() as f64/total as f64;
   let sum:f64=rings.iter().sum();
   let mut run=0.;let mut first=0;
   let mut slots=vec![];
   for (k,&r) in rings.iter().enumerate(){
     run+=r;
     let end=(nodes.len() as f64*run/sum).round() as usize;
     let num=end-first;
     for u in 0..num{
      let frac=(u as f64+if k%2==0{0.34}else{0.66})/num as f64;
      slots.push((frac,polar(r,a+span*frac)));
     }
     first=end;
   }
   slots.sort_by(|x,y|x.0.total_cmp(&y.0));
   // Keep related records on nearby bearings. Preserve the angular
   // neighborhoods in the canonical force layout within thematic sectors.
   if id==0{nodes.sort_by(|&i,&j|xy[i][1].atan2(xy[i][0]).total_cmp(&xy[j][1].atan2(xy[j][0])))}
   for (idx,&i) in nodes.iter().enumerate(){map[i]=slots[idx].1}
   if id!=0&&nodes.len()>=44{let [x,y]=polar(if id<4{107.8}else{177.},a+span*0.5);labels.push(label(x,y,LABELS[id]))}
   a+=span+gap;
 }
 }
 // Local exchanges retain every orbital slot and semantic sector while
 // bringing link-heavy directories in toward the adjacent arc.
 for _ in 0..4{
  for v in groups{
   for (z,&i) in v.iter().enumerate(){for &j in v.iter().skip(z+1).take(13){
    let cost=|k:usize,p:usize|g[k].iter().filter(|&&t|t!=i&&t!=j).map(|&t|dist(map[p],map[t])).sum::<f64>();
    if cost(i,j)+cost(j,i)+0.1<cost(i,i)+cost(j,j){map.swap(i,j)}
   }}
  }
 }
 (map,format!("[{}]",labels.join(",")))
}
fn atlas(g:&Links,groups:&Links,xy:&Map)->(Map,String){
 let specs:[(f64,f64,f64,f64,f64);N]=[
 (-23.,-4.,32.,35.,-0.5),(-104.,-90.,46.,27.,0.21),(-125.,-4.,35.,47.,-0.47),
 (-94.,91.,51.,33.,-0.29),(18.,-81.,22.,31.,0.7),(46.,-14.,22.,20.,-0.4),
 (115.,-87.,36.,36.,-0.55),(125.,-8.,27.,21.,-0.4),(41.,48.,28.,28.,0.),
 (5.,110.,37.,21.,0.35),(120.,80.,46.,50.,-0.52),(1.,47.,19.,26.,-0.61),
 (-38.,-95.,17.,24.,-0.33),(76.,-34.,9.,9.,-0.4)];
 let mut map=vec![[0.;2];g.len()];
 let mut labels=vec![];
 let mut kinds=vec![0;g.len()];
 let mut radii=vec![0.;g.len()];
 for (k,ids) in groups.iter().enumerate(){
  let (x,y,w,h,r)=specs[k];
  for (j,&i) in ids.iter().enumerate(){
   let a=j as f64*TAU*0.618033988;
   let d=((j+1) as f64/ids.len() as f64).sqrt();
   map[i]=[x+d*w*a.cos()+0.015*xy[i][0],y+d*h*a.sin()+0.015*xy[i][1]];
   kinds[i]=k;radii[i]=1.99+(g[i].len() as f64).sqrt()*0.17;
  }
  if ids.len()>=43{
   let v=((w*r.sin()).powi(2)+(h*r.cos()).powi(2)).sqrt();
   labels.push(label(x,y-v-4.,LABELS[k]));
  }
 }
 let mut vel=vec![[0.,0.];g.len()];
 for pass in 0..370{
  let mut force=vec![[0.,0.];g.len()];
  for nodes in groups{
   for (z,&i) in nodes.iter().enumerate(){
    let (x,y,w,h,r)=specs[kinds[i]];
    let (s,c)=r.sin_cos();
    let u=(map[i][0]-x)*c+(map[i][1]-y)*s;
    let v=(map[i][1]-y)*c-(map[i][0]-x)*s;
    let u0=u/w;let v0=v/h;
    let f=(u0*u0+v0*v0).sqrt();
    let fx=-u0*(0.052+1.7*(f-0.78).max(0.));
    let fy=-v0*(0.052+1.7*(f-0.78).max(0.));
    force[i]=[fx*c-fy*s,fx*s+fy*c];
    for &j in &nodes[..z]{
     let a=map[i][0]-map[j][0];let b=map[i][1]-map[j][1];
     let d=(a*a+b*b+0.0001).sqrt();
     let f=0.122/(d*d);
     for (k,t) in [a*f,b*f].iter().copied().enumerate(){force[i][k]+=t;force[j][k]-=t}
    }
    for &j in &g[i]{
     if kinds[i]!=kinds[j]{continue}
     let f=0.014/(g[i].len() as f64).sqrt();
     for k in 0..2{force[i][k]+=f*(map[j][k]-map[i][k]);}
    }
   }
  }
  let gain=(1.-pass as f64/370.).powi(2)+0.03;
  for i in 0..g.len(){for a in 0..2{
    vel[i][a]=(vel[i][a]*0.70+force[i][a]*gain).clamp(-1.5,1.5);map[i][a]+=vel[i][a]
  }}
  // Suppress center-of-mass drift from high degree reference volumes.
  for (k,ids) in groups.iter().enumerate(){
   let m=ids.len() as f64;
   let x=(specs[k].0-ids.iter().map(|&i|map[i][0]).sum::<f64>()/m)*0.1;
   let y=(specs[k].1-ids.iter().map(|&i|map[i][1]).sum::<f64>()/m)*0.1;
   for &i in ids{map[i][0]+=x;map[i][1]+=y;}
  }
  // Keep all nodes selectable, even in the denser cores.
  for i in 0..g.len(){for j in 0..i{
   let a=map[i][0]-map[j][0];if a.abs()>13.{continue}
   let b=map[i][1]-map[j][1];let d=a.hypot(b);
   let margin=radii[i]+radii[j]+if kinds[i]!=kinds[j]{3.}else{0.};
   if d<margin{
    let f=(margin-d)*0.5/d.max(0.0001);
    map[i][0]+=a*f;map[i][1]+=b*f;map[j][0]-=a*f;map[j][1]-=b*f
   }
  }}
 }
 (map,format!("[{}]",labels.join(",")))
}
