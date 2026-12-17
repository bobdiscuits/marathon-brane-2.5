// Fraction of a reversible Trace reveal. Both ends settle with zero velocity.
#[no_mangle]
pub extern "C" fn ease(t:f64)->f64{
 let x=t.clamp(0.,1.);x*x*x*(10.+x*(-15.+6.*x))
}
#[no_mangle]
pub extern "C" fn context(t:f64,floor:f64)->f64{1.-(1.-floor)*ease((t-0.10)/0.90)}
#[no_mangle]
pub extern "C" fn reveal(t:f64,i:f64,n:f64)->f64{
 let span=0.55;
 ease((t-i/n.max(1.)*(1.-span))/span)
}
