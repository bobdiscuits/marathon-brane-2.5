// The simulation produces a position/velocity array once per frame. Both
// renderers consume this same array. Only the line and dot layers are dynamic.
const layer=$('network');
let backend='pending',deviceTick=null,slowFrames=0,netScale=2;
function guardFrameRate(now){
 // A software GL driver can be far slower than batching line paths on Canvas.
 // Only measure consecutive animation frames, never inactivity or modal time.
 if(deviceTick===null||document.hidden||$('dialog').open){deviceTick=now;return}
 const interval=now-deviceTick;deviceTick=now;
 if(now>activityUntil||interval>250||interval<3||!live||scene.sleep){slowFrames=0;return}
 slowFrames=Math.max(0,slowFrames+(interval>35?1:-2));
 if(slowFrames>=8){
  slowFrames=0;
  if(backend==='WebGL 2'&&canvasFallback)canvasFallback();
  else if(netScale>1){netScale=1;fieldDirty=true}
 }
}
let canvasFallback;
function initRenderer(){
 const groups=Uint8Array.from(files,f=>f.path.startsWith('Leela/')?1:f.path.startsWith('Mirror/')?2:0);
 const frameData=new Float32Array(files.length*4);
 const flat=new Uint16Array(edges.flat());
 function update(){
  const q=scene.state;
  for(let i=0,j=0;i<points.length;i++,j+=4){
    const a=points[i];frameData[j]=a[0];frameData[j+1]=a[1];frameData[j+2]=a[2];
    frameData[j+3]=(drag?.moving&&drag.id===i)?1:q[6*i+5];
  }
 }
 function fallback(surface){
  backend='Canvas 2D';
  const c=surface.getContext('2d'),sprites=new Map();
  netScale=1.5;
  function sprite(g,r){
   const k=mode+':'+g+':'+Math.round(r*3)+':'+dpr;
   if(sprites.has(k))return sprites.get(k);
   const el=document.createElement('canvas');const side=Math.ceil(8*r+6);
   el.width=el.height=Math.ceil(side*dpr);
   const b=el.getContext('2d');b.scale(dpr,dpr);
   const color=colors[mode][g],o=side*.5;
   if(mode==='pulse'){
     const light=b.createRadialGradient(o,o,0,o,o,side/2);light.addColorStop(0,color+'95');light.addColorStop(.4,color+'1e');light.addColorStop(1,color+'00');
     b.fillStyle=light;b.fillRect(0,0,side,side)
   }
   if(mode==='orbit'){b.fillStyle=color;b.fillRect(o-r*.83,o-r*.83,r*1.66,r*1.66)}
   else {
     if(mode==='atlas'&&r>2.2)dot(b,o,o,r+1,'#f6f2e7');
     dot(b,o,o,r,color);if(mode==='pulse'&&r>2.3)dot(b,o,o,r*.54,'#eaffff')
   }
   const result={el,side};sprites.set(k,result);return result
  }
  return ()=>{
   // Limit the transient network bitmap on software displays; labels and
   // the Trace still use the full display scale. Avoid resampling static paper.
   const ratio=Math.max(.8,Math.min(dpr,netScale,Math.sqrt(1100000/(w*h))));
   const sw=Math.round(w*ratio),sh=Math.round(h*ratio);
   if(surface.width!==sw||surface.height!==sh){surface.width=sw;surface.height=sh;sprites.clear()}
   c.setTransform(sw/w,0,0,sh/h,0,0);c.clearRect(0,0,w,h);
   const batches=[new Path2D(),new Path2D(),new Path2D(),new Path2D()];
   let i,j;
   for(let k=0;k<flat.length;k+=2){
     i=4*flat[k];j=4*flat[k+1];
     const x=frameData[i],y=frameData[i+1],u=frameData[j],v=frameData[j+1];
     if((x<0&&u<0)||(y<0&&v<0)||(x>w&&u>w)||(y>h&&v>h))continue;
     const d=(x-u)**2+(y-v)**2;
     const bucket=frameData[i+3]+frameData[j+3]>0.94?3:d<1156*scale*scale?0:d<6724*scale*scale?1:2;
     segment(batches[bucket],x,y,u,v)
   }
   c.strokeStyle=mode==='pulse'?'#93afff':mode==='atlas'?'#285752':'#e9c493';c.lineWidth=mode==='pulse'?.78:.68;
   for(let k=0;k<4;k++){
    c.globalAlpha=k===3?.34:edgeOpacity(k);
    if(k===3)c.strokeStyle=mode==='atlas'?'#a0391f':colors[mode][0];
    c.stroke(batches[k])
   }
   c.globalAlpha=1;
   for(let j=0;j<frameData.length;j+=4){
     const x=frameData[j],y=frameData[j+1];if(x< -22||y< -22||x>w+22||y>h+22)continue;
     const r=frameData[j+2],heat=frameData[j+3];
     const {el,side}=sprite(groups[j>>2],r);
     c.drawImage(el,x-side*.5,y-side*.5,side,side);
     if(heat>.14){c.globalAlpha=heat*.7;dot(c,x,y,r+.55,mode==='atlas'?'#b9391d':'#fff6d6');c.globalAlpha=1}
   }
  }
 }
 function gpu(gl){
   const shared=`#version 300 es
    precision highp float;
    precision highp int;
    uniform highp sampler2D state;
    uniform vec2 view;
    uniform float px,zoom;
    uniform highp int style;
    vec2 clip(vec2 p){return (p/view*2.0-1.0)*vec2(1.,-1.);}
    vec4 at(int i){return texelFetch(state,ivec2(i,0),0);}
   `;
   const edgeVS=shared+`
    layout(location=0) in uvec2 ends;
    out float side;flat out vec4 hue;
    void main(){
      vec4 a=at(int(ends.x)),b=at(int(ends.y));
      vec2 delta=b.xy-a.xy;
      float len=max(.001,length(delta)),d=len/zoom;
      vec2 normal=vec2(delta.y,-delta.x)/len;
      float moving=max(a.w,b.w);
      side=float((gl_VertexID&1)*2-1);
      vec2 p=(gl_VertexID<2?a.xy:b.xy)+normal*side*(.5+.65/px+.2*moving);
      gl_Position=vec4(clip(p),0.,1.);
      vec3 line=style==0?vec3(.57,.69,1.):style==1?vec3(.12,.30,.27):vec3(.91,.78,.57);
      vec3 litColor=style==0?vec3(.55,1.,.91):style==1?vec3(.64,.22,.1):vec3(1.,.42,.16);
      float opacity=(style==0?.076:style==1?.019:.025)+(style==0?.138:style==1?.132:.09)*exp(-.019*d);
      hue=vec4(mix(line,litColor,moving*.8),opacity+moving*.135);
    }`;
   const edgeFS=`#version 300 es
    precision highp float;
    in float side;flat in vec4 hue;out vec4 pixel;
    void main(){pixel=vec4(hue.rgb,hue.a*(1.-smoothstep(.04,1.,abs(side))));}`;
   const vs=shared+`
    layout(location=0) in uint groupId;
    flat out vec4 paint;flat out vec2 size;
    void main(){
      vec4 p=at(gl_VertexID);
      vec3 a=style==0?vec3(.53,.98,.86):style==1?vec3(.64,.21,.12):vec3(1.,.47,.24);
      vec3 r=style==0?vec3(.56,.70,1.):style==1?vec3(.10,.36,.35):vec3(.91,.88,.72);
      vec3 m=style==0?vec3(.90,.59,1.):style==1?vec3(.43,.31,.5):vec3(.52,.78,.79);
      paint=vec4(groupId==0u?a:groupId==1u?r:m,p.w);
      gl_Position=vec4(clip(p.xy),0.,1.);
      float radius=p.z*(1.+p.w*.25)*px;
      gl_PointSize=ceil(max(4.,style==0?radius*8.+2.:radius*2.6+3.*px));
      size=vec2(radius,gl_PointSize);
    }`;
   const fs=`#version 300 es
    precision highp float;
    flat in vec4 paint;flat in vec2 size;
    uniform highp int style;uniform float px;
    out vec4 pixel;
    void main(){
      vec2 d=abs(gl_PointCoord-.5)*size.y;
      float r=size.x,t=style==2?max(d.x,d.y)*1.19:length(d);
      float body=1.-smoothstep(max(.0,r-.57),r+.57,t);
      vec3 c=mix(paint.rgb,style==1?vec3(.8,.18,.06):vec3(1.,.98,.8),paint.w*.7);
      float alpha=body;
      if(style==0){
        float fall=t/r;
        float glow=exp(-.33*fall*fall)*(.29+.12*paint.w);
        alpha=max(body,glow);
        c=mix(c,vec3(.91,1.,1.),(1.-smoothstep(.35,.74,fall))*smoothstep(1.5,3.2,r/px));
      }else if(style==1&&r>2.15*px){
        alpha=max(alpha,1.-smoothstep(r+.6*px,r+1.15*px,t));c=mix(vec3(.965,.949,.906),c,body);
      }
      pixel=vec4(c,alpha);
    }`;
   function pipeline(vertex,fragment,data,columns,kind,divisor){
    const program=gl.createProgram();
    for(let [src,type] of [[vertex,gl.VERTEX_SHADER],[fragment,gl.FRAGMENT_SHADER]]){
      let shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader)
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribIPointer(0,columns,kind,0,0);gl.vertexAttribDivisor(0,divisor);
    const [v,p,z,t]=['view','px','zoom','style'].map(name=>gl.getUniformLocation(program,name));
    return ()=>{gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform2f(v,w,h);gl.uniform1f(p,dpr);gl.uniform1f(z,scale);gl.uniform1i(t,layoutNames.indexOf(mode))}
   }
   const lines=pipeline(edgeVS,edgeFS,flat,2,gl.UNSIGNED_SHORT,1);
   const dots=pipeline(vs,fs,groups,1,gl.UNSIGNED_BYTE,0);
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,files.length,1);
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   backend='WebGL 2';
   return ()=>{
    if(layer.width!==canvas.width||layer.height!==canvas.height){layer.width=canvas.width;layer.height=canvas.height}
    gl.viewport(0,0,layer.width,layer.height);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,files.length,1,gl.RGBA,gl.FLOAT,frameData);
    lines();gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,edges.length);
    dots();gl.drawArrays(gl.POINTS,0,files.length);
   }
 }
 let draw;
 function recover(){
   if(backend==='Canvas 2D')return;
   canvasFallback=null;
   const substitute=layer.cloneNode(false);
   layer.replaceWith(substitute);draw=fallback(substitute);fieldDirty=true;
   $('stat').textContent='Rust · '+backend+' · 1,298 nodes · 5,346 links'

 }
 try {
  let gl=layer.getContext('webgl2',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true,failIfMajorPerformanceCaveat:true});
  if(gl){draw=gpu(gl);canvasFallback=recover;
    layer.addEventListener('webglcontextlost',()=>{recover();schedule()},{once:true})}
  else draw=fallback(layer)
 }catch(e){console.warn('Using Canvas 2D for this display.',e);recover()}
 renderField=()=>{update();draw();fieldDirty=false}
}
