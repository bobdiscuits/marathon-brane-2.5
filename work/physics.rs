// Elastic graph dynamics in layout space. No document content or browser APIs.
// The three layouts run separate instances, each with a fixed 1/120 s step.
use std::cell::RefCell;
use std::ops::{Add, AddAssign, Mul, Sub, SubAssign};

#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
struct V {
    x: f32,
    y: f32,
}
impl V {
    const ZERO: V = V { x: 0., y: 0. };
    fn new(x: f32, y: f32) -> Self {
        Self { x, y }
    }
    fn dot(self, p: Self) -> f32 {
        self.x * p.x + self.y * p.y
    }
    fn len2(self) -> f32 {
        self.dot(self)
    }
    fn clamp(self, r: f32) -> Self {
        let l = self.len2();
        if l > r * r {
            self * (r / l.sqrt())
        } else {
            self
        }
    }
    fn perp(self) -> Self {
        V::new(-self.y, self.x)
    }
}
impl Add for V {
    type Output = V;
    fn add(self, p: V) -> V {
        V::new(self.x + p.x, self.y + p.y)
    }
}
impl Sub for V {
    type Output = V;
    fn sub(self, p: V) -> V {
        V::new(self.x - p.x, self.y - p.y)
    }
}
impl Mul<f32> for V {
    type Output = V;
    fn mul(self, s: f32) -> V {
        V::new(self.x * s, self.y * s)
    }
}
impl AddAssign for V {
    fn add_assign(&mut self, p: V) {
        *self = *self + p
    }
}
impl SubAssign for V {
    fn sub_assign(&mut self, p: V) {
        *self = *self - p
    }
}

// 6 contiguous floats per particle are shared with the renderer.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Particle {
    p: V,
    v: V,
    lock: f32,
    heat: f32,
}
#[derive(Clone, Copy, Default)]
struct Body {
    home: V,
    anchor: V,
    inv_mass: f32,
    radius: f32,
    k: f32,
    pull: f32,
    radial: V,
    ambient: V,
    inertia: f32,
}
#[derive(Clone, Copy)]
struct Spring {
    a: usize,
    b: usize,
    rest: V,
    len: f32,
    w: f32,
}
#[derive(Clone, Copy, Default)]
struct Wave {
    center: V,
    age: f32,
    power: f32,
}
#[derive(Default)]
struct World {
    saved: Vec<Particle>,
    particles: Vec<Particle>,
    bodies: Vec<Body>,
    springs: Vec<Spring>,
    indices: Vec<u32>,
    force: Vec<V>,
    heads: Vec<i32>,
    next: Vec<i32>,
    waves: Vec<Wave>,
    held: Option<usize>,
    kind: u32,
    time: f32,
    counter: u32,
    tightness: f32,
    damping: f32,
    current: f32,
    energy: f32,
}
const DT: f32 = 1. / 120.;
const GRID: i32 = 128;
const CELL: f32 = 9.0;
impl World {
    fn allocate(&mut self, n: usize, m: usize, kind: u32) {
        self.kind = kind;
        self.saved = vec![Particle::default(); n];
        self.particles = vec![Particle::default(); n];
        self.bodies = vec![Body::default(); n];
        self.force = vec![V::ZERO; n];
        self.indices = vec![0; 2 * m];
        self.springs = Vec::with_capacity(m);
        self.waves = Vec::with_capacity(12);
        self.next = vec![-1; n];
        self.heads = vec![-1; (GRID * GRID) as usize];
        self.tightness = 1.;
        self.damping = 1.;
        self.current = 1.;
    }
    fn build(&mut self) {
        let mut degree = vec![0f32; self.particles.len()];
        for ab in self.indices.chunks_exact(2) {
            let (a, b) = (ab[0] as usize, ab[1] as usize);
            let rest = self.particles[b].p - self.particles[a].p;
            let len = rest.len2().sqrt().max(0.001);
            let reach = if self.kind == 0 { 46. } else { 74. };
            let w = 0.32 + 0.8 / (1. + (len / reach) * (len / reach));
            degree[a] += w;
            degree[b] += w;
            self.springs.push(Spring { a, b, rest, len, w });
        }
        for (i, b) in self.bodies.iter_mut().enumerate() {
            let p = self.particles[i].p;
            let radial = V::new(p.x, p.y / (0.82 * 0.82));
            let d = degree[i].max(1.);
            *b = Body {
                home: p,
                anchor: p,
                inv_mass: 1. / (1. + 0.69 * d.powf(0.79)),
                radius: (1.88 + d.sqrt() * 0.15).min(4.1),
                k: 0.,
                pull: 1. + 0.49 * d.powf(0.68),
                radial: radial * (1. / radial.len2().sqrt().max(0.01)),
                ambient: V::ZERO,
                inertia: 0.,
            };
        }
        self.reset();
    }
    fn reset(&mut self) {
        self.held = None;
        self.waves.clear();
        self.time = 0.;
        self.counter = 0;
        self.energy = 0.;
        for (p, b) in self.particles.iter_mut().zip(&mut self.bodies) {
            *p = Particle {
                p: b.home,
                ..Default::default()
            };
            b.anchor = b.home;
            b.k = 0.;
            b.ambient = V::ZERO;
            b.inertia = 0.;
        }
    }
    fn ripple(&mut self, center: V, power: f32) {
        if self.waves.len() == 12 {
            self.waves.remove(0);
        }
        self.waves.push(Wave {
            center,
            age: 0.,
            power,
        });
    }
    fn hold(&mut self, i: usize, to: V) {
        self.held = Some(i);
        let p = &mut self.particles[i];
        p.p = to;
        p.v = V::ZERO;
        p.lock = 0.;
        p.heat = 1.;
    }
    fn drop_node(&mut self, i: usize, v: V, pin: bool) {
        self.held = None;
        let b = &mut self.bodies[i];
        let p = &mut self.particles[i];
        p.lock = if pin { 1. } else { 0. };
        p.v = if pin { V::ZERO } else { v.clamp(365.) };
        // A dragged particle has a compliant new rest site, not a hard pin.
        // A short flick carries a little of its momentum into that site.
        b.anchor = p.p + p.v * 0.070;
        // The release impulse has high effective mass for a few substeps.
        // This gives a fast throw travel before the network takes the load.
        b.inertia = if pin { 0. } else { 0.985 };
        b.k = if pin {
            0.
        } else {
            75. + (1. / b.inv_mass).sqrt() * 9.
        };
        p.heat = 1.;
    }
    fn step(&mut self) {
        self.time += DT;
        self.counter = self.counter.wrapping_add(1);
        self.force.fill(V::ZERO);
        let kind = self.kind;
        let strength = [56., 43., 52.][kind as usize] * self.tightness;
        let drag = [4.8, 6.35, 4.85][kind as usize] * self.damping;
        let home = [8.6, 13.2, 9.5][kind as usize];
        // Force springs are bidirectional. The longitudinal term changes
        // length; a weaker shear term preserves orientation of the drawn map.
        for s in &self.springs {
            let (a, b) = (s.a, s.b);
            let pa = self.particles[a];
            let pb = self.particles[b];
            let r = pb.p - pa.p;
            let len = r.len2().sqrt().max(0.001);
            let n = r * (1. / len);
            let mut boost = 1.;
            if self.held == Some(a) || pa.lock != 0. {
                boost = self.bodies[b].pull
            } else if self.held == Some(b) || pb.lock != 0. {
                boost = self.bodies[a].pull
            } else if self.bodies[a].k > 0. || self.bodies[b].k > 0. {
                let pa = if self.bodies[b].k > 0. {
                    self.bodies[a].pull
                } else {
                    1.
                };
                let pb = if self.bodies[a].k > 0. {
                    self.bodies[b].pull
                } else {
                    1.
                };
                boost = 1. + 0.23 * (pa.max(pb) - 1.);
            }
            let stretch = n * (len - s.len);
            let shear = (r - s.rest) * 0.34;
            let f = ((stretch * 0.66 + shear).clamp(128.) * (strength * boost)
                + n * ((pb.v - pa.v).dot(n) * 0.64))
                * s.w;
            self.force[a] += f;
            self.force[b] -= f;
        }
        // Broad phase with a fixed uniform grid. One pair visit per step.
        self.heads.fill(-1);
        for (i, p) in self.particles.iter().enumerate() {
            let x = ((p.p.x / CELL).floor() as i32 + GRID / 2).clamp(1, GRID - 2);
            let y = ((p.p.y / CELL).floor() as i32 + GRID / 2).clamp(1, GRID - 2);
            let cell = y * GRID + x;
            for dy in [-GRID, 0, GRID] {
                for dx in -1..=1 {
                    let mut j = self.heads[(cell + dx + dy) as usize];
                    while j >= 0 {
                        let k = j as usize;
                        j = self.next[k];
                        let other = self.particles[k];
                        let d = p.p - other.p;
                        let r = self.bodies[i].radius + self.bodies[k].radius;
                        let d2 = d.len2();
                        if d2 >= r * r {
                            continue;
                        }
                        let dist = d2.sqrt();
                        let n = if dist > 0.0001 {
                            d * (1. / dist)
                        } else {
                            V::new(0.6, 0.8)
                        };
                        // An original close pair must not explode at reset.
                        let home_d2 = (self.bodies[i].home - self.bodies[k].home).len2();
                        let gap = r.min(home_d2.sqrt() * 0.96);
                        if dist >= gap {
                            continue;
                        }
                        let vn = (p.v - other.v).dot(n).min(0.);
                        let inv = (self.bodies[i].inv_mass + self.bodies[k].inv_mass).max(0.02);
                        let f = n * ((1150. * (gap - dist) - vn * 16.) / inv);
                        self.force[i] += f;
                        self.force[k] -= f;
                    }
                }
            }
            self.next[i] = self.heads[cell as usize];
            self.heads[cell as usize] = i as i32;
        }
        let held = self.held.map(|i| self.particles[i].p);
        let mut energy = 0f32;
        for (i, p) in self.particles.iter_mut().enumerate() {
            if self.held == Some(i) || p.lock > 0. {
                p.heat *= 0.94;
                continue;
            }
            let b = &mut self.bodies[i];
            let offset = p.p - b.home;
            let mut acc = self.force[i] * b.inv_mass - offset * home + (b.anchor - p.p) * b.k;
            if kind == 2 {
                // A radial spring keeps Orbit on its tracks. Tangential
                // velocity is free to travel around the instrument.
                acc -= b.radial * (offset.dot(b.radial) * 23.);
                acc += p.v.perp() * 1.7;
            }
            // Slowly varying, spatially correlated currents drive the masses,
            // never directly rewrite a rendered position.
            if self.current > 0. {
                if self.counter % 6 == 1 {
                    let x = b.home.x;
                    let y = b.home.y;
                    let t = self.time;
                    let a = (0.046 * x + 0.033 * y + 1.16 * t).sin();
                    let c = (0.031 * x - 0.052 * y - 0.87 * t).cos();
                    let f = (0.057 * x + 0.015 * y - 1.44 * t).sin();
                    b.ambient = match kind {
                        0 => V::new(a + 0.37 * f, c - 0.4 * a) * 23.,
                        1 => V::new(a - 0.4 * f, c + 0.5 * a) * 17.,
                        _ => {
                            b.radial.perp()
                                * ((0.044 * b.home.len2().sqrt() + t).sin() * 32. + f * 12.)
                        }
                    }
                }
                acc += b.ambient * self.current;
            }
            if let Some(q) = held {
                let d = p.p - q;
                let dd = d.len2();
                if dd < 256. && dd > 0.0001 {
                    let l = dd.sqrt();
                    acc += d * ((16. - l) * (16. - l) * 8. / l);
                }
            }
            for w in &self.waves {
                let d = p.p - w.center;
                let l = d.len2().sqrt().max(0.01);
                let phase = (l - 305. * w.age) / 25.;
                if phase.abs() < 1. {
                    let envelope = (1. - phase * phase).powi(2) / (1. + l * 0.006);
                    let v = w.power * envelope * 920. / l;
                    acc += if kind == 2 {
                        (d * 0.55 + d.perp() * 0.86) * v
                    } else {
                        d * v
                    };
                }
            }
            let v = (p.v + acc * (DT * (1. - b.inertia))) * (1. / (1. + drag * DT));
            b.inertia *= 0.924;
            p.v = v.clamp(475.);
            p.p += p.v * DT;
            let v2 = p.v.len2();
            energy = energy.max(v2);
            p.heat = (p.heat * 0.955).max((v2.sqrt() * 0.0065).min(1.));
        }
        for w in &mut self.waves {
            w.age += DT
        }
        self.waves.retain(|w| w.age < 1.65);
        self.energy = energy.sqrt();
    }
}
thread_local! {static WORLD:RefCell<World>=RefCell::new(World::default());}
fn world<T>(f: impl FnOnce(&mut World) -> T) -> T {
    WORLD.with(|w| f(&mut w.borrow_mut()))
}
#[no_mangle]
pub extern "C" fn allocate(n: usize, m: usize, k: u32) -> *mut Particle {
    world(|w| {
        w.allocate(n, m, k);
        w.particles.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn edges_ptr() -> *mut u32 {
    world(|w| w.indices.as_mut_ptr())
}
#[no_mangle]
pub extern "C" fn build() {
    world(World::build)
}
#[no_mangle]
pub extern "C" fn reset() {
    world(World::reset)
}
#[no_mangle]
pub extern "C" fn hold(i: usize, x: f32, y: f32) {
    world(|w| w.hold(i, V::new(x, y)))
}
#[no_mangle]
pub extern "C" fn release(i: usize, vx: f32, vy: f32, pin: u32) {
    world(|w| w.drop_node(i, V::new(vx, vy), pin != 0))
}
#[no_mangle]
pub extern "C" fn clear_pin(i: usize) {
    world(|w| {
        w.particles[i].lock = 0.;
        w.bodies[i].anchor = w.bodies[i].home;
        w.bodies[i].k = 0.;
    })
}
#[no_mangle]
pub extern "C" fn ripple(x: f32, y: f32, power: f32) {
    world(|w| w.ripple(V::new(x, y), power))
}
#[no_mangle]
pub extern "C" fn tune(t: f32, d: f32, c: f32) {
    world(|w| {
        w.tightness = t.clamp(0.45, 1.95);
        w.damping = d.clamp(0.5, 2.0);
        w.current = c.clamp(0., 2.);
    })
}
#[no_mangle]
pub extern "C" fn advance(ticks: u32) -> f32 {
    world(|w| {
        for _ in 0..ticks.min(12) {
            w.step()
        }
        w.energy
    })
}

#[no_mangle]
pub extern "C" fn snapshot() {
    world(|w| w.saved.copy_from_slice(&w.particles))
}
#[no_mangle]
pub extern "C" fn cancel() {
    world(|w| {
        w.particles.copy_from_slice(&w.saved);
        w.held = None
    })
}
#[no_mangle]
pub extern "C" fn pluck(i: usize, vx: f32, vy: f32) {
    world(|w| {
        let p = &mut w.particles[i];
        if p.lock == 0. && w.held != Some(i) {
            p.v += V::new(vx, vy).clamp(105.);
            p.heat = 0.45
        }
    })
}
