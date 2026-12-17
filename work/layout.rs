use std::{io::{self,Read},f64::consts::TAU};
fn main(){
 let mut buf=String::new();io::stdin().read_to_string(&mut buf).unwrap();
 let mut it=buf.split_whitespace().map(|v|v.parse::<usize>().unwrap());
 let n=it.next().unwrap();let mut e=vec![];let mut degree=vec![0;n];
 while let Some(a)=it.next(){let b=it.next().unwrap();degree[a]+=1;degree[b]+=1;e.push((a,b));}
 let mut nodes:Vec<_>=(0..n).map(|i|{let a=i as f64*TAU*0.618033989;let r=(i as f64).sqrt()*4.;[r*a.cos(),r*a.sin()]}).collect();
 let mut vel=vec![[0.,0.];n];
 for step in 0..470{
  let mut forces=vec![[0.,0.];n];
  for i in 0..n{for j in 0..i{
   let x=nodes[i][0]-nodes[j][0];let y=nodes[i][1]-nodes[j][1];let d=x*x+y*y+0.01;
   let f=0.22/d+if d<25. {0.7*(5./d.sqrt()-1.)}else{0.};
   forces[i][0]+=x*f;forces[i][1]+=y*f;forces[j][0]-=x*f;forces[j][1]-=y*f;
  }}
  for &(i,j) in &e{
   let f=0.043/(degree[i].min(degree[j]) as f64).sqrt();
   for a in 0..2{let k=(nodes[i][a]-nodes[j][a])*f;forces[i][a]-=k;forces[j][a]+=k;}
  }
  let cap=5.*(1.-step as f64/470.).powi(2)+0.025;
  for i in 0..n{for a in 0..2{
   let k=(forces[i][a]-nodes[i][a]*0.005)/(1.+degree[i] as f64*0.025);
   vel[i][a]=(vel[i][a]*0.73+k).clamp(-cap,cap);nodes[i][a]+=vel[i][a];
  }}
 }
 for i in 0..n{println!("{:.3} {:.3} {}",nodes[i][0],nodes[i][1],degree[i]);}
}
