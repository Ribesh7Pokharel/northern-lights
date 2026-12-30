import {D2R} from './astro.js';

// The sky: one WebGL fragment shader. x is east, y is up, z is north. Heights are in units of 100 km.
const FRAG=`
precision highp float;
uniform vec2 uRes; uniform float uT; uniform vec3 uCam; uniform float uOff,uMag,uPow,uSnow,uMoonLit,uLight,uCloud;
uniform vec3 uSun,uMoon,uLow,uMid,uTop; uniform vec4 uPhase,uShape; uniform mat3 uRot; uniform sampler2D uNoise;
#define LAYERS 34
vec4 N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uNoise,(i+f+.5)/256.);}
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}

vec3 aurora(vec3 rd,float jit){
  float up=max(rd.y,.004); if(uPow<.003)return vec3(0.);
  vec2 along=vec2(cos(uMag),-sin(uMag)),pole=vec2(sin(uMag),cos(uMag));
  vec2 dir=vec2(dot(rd.xz,along),dot(rd.xz,pole));
  vec3 col=vec3(0.); float t=uT;
  for(int i=0;i<LAYERS;i++){
    float s=(float(i)+jit)/float(LAYERS), h=1.+2.3*s*s+.35*s, dh=(4.6*s+.35)/float(LAYERS);
    float R=63.7,b=R*up,dist=sqrt(b*b+2.*R*h+h*h)-b;           // curved Earth
    float slope=dist/h, spread=dh*slope*.9;                     // how far this layer smears sideways
    vec2 P=dir*dist; P.y-=uOff; P.y+=(h-1.)*.16;
    vec4 n=N(P*vec2(.42,.55)+uPhase.xy+vec2(t*.012,-t*.017));
    P+=(n.xy-.5)*uShape.x;
    vec4 m=N(P*1.35+uPhase.zw+vec2(-t*.03,t*.021));
    P+=(m.zw-.5)*uShape.w;
    float dens=0.;
    for(int k=0;k<3;k++){
      float q=float(k), on=clamp(uShape.z-q,0.,1.);
      float c=(q==0.?0.:q==1.?1.9:-1.7)+.55*sin(P.x*(.42+.13*q)+uPhase.x*3.+q*2.1+t*.02)+.22*sin(P.x*1.3+uPhase.y*2.+q-t*.05);
      float d=P.y-c, w=.085+.05*q, ww=sqrt(w*w+spread*spread);
      float gate=smoothstep(.14,.52,N(vec2(P.x*.23+q*17.+uPhase.z,t*.02+q*5.)).x);
      dens+=on*gate*(w/ww*exp(-d*d/(ww*ww))+.045*exp(-abs(d)*1.6));
    }
    float r=N(vec2(P.x*7.,uPhase.w*9.+t*.22)).y*.72+N(vec2(P.x*21.,uPhase.w*5.-t*.35)).w*.28, r2=N(vec2(P.x*2.1+t*.06,uPhase.x*7.)).z;
    float ray=mix(1.,.25+2.1*r*r+.7*r2*r2,uShape.y/(1.+spread*2.5));
    float tall=mix(5.2,2.1,r2*r2*1.3);
    float body=smoothstep(0.,.06,s)*exp(-s*tall), crown=.16*exp(-pow((s-.62)/.27,2.))*(.4+r2);
    vec3 e=mix(uLow,uMid,smoothstep(.06,.42,s))*body+uTop*crown;
    col+=dens*ray*e*dh*min(slope,5.);
  }
  return col*uPow*smoothstep(-.02,.16,rd.y);
}

vec3 stars(vec3 rd){
  vec3 q=uRot*rd,c=vec3(0.);
  for(int l=0;l<2;l++){
    float sc=l==0?48.:105.; vec3 p=q*sc,id=floor(p); float r=hash(id+float(l)*71.);
    if(r>.955){ vec3 o=vec3(hash(id+1.),hash(id+2.),hash(id+3.))*.6+.2; vec3 dv=normalize(id+o)-q;
      float d=length(dv)*uRes.y*.5/uCam.z, b=pow((r-.955)/.045,5.)*(l==0?1.6:.4)+.045;
      float tw=.8+.2*sin(uT*(1.5+r*3.)+r*900.);
      c+=mix(vec3(.72,.82,1.),vec3(1.,.88,.74),hash(id+9.))*b*tw*exp(-d*d/((l==0?.55+1.1*pow((r-.955)/.045,5.):.4)*max(1.,uRes.y/900.))); } }
  float band=exp(-pow(dot(q,normalize(vec3(.45,.35,.82)))/.2,2.));
  float dust=N(q.xy*7.+q.z*5.).x*.6+N(q.zy*17.+q.x*11.).y*.4;
  return c+vec3(.010,.012,.019)*band*dust;
}

vec3 heaven(vec3 rd){
  float s=uSun.y,day=smoothstep(-.12,.12,s),dusk=exp(-pow((s+.07)/.1,2.));
  float y=max(rd.y,0.),low=exp(-y*5.);
  vec3 c=mix(vec3(.0016,.0038,.0088),vec3(.0045,.011,.019),low);
  c=mix(c,mix(vec3(.12,.27,.50),vec3(.50,.66,.76),low),day);
  float toSun=.5+.5*dot(normalize(rd.xz),normalize(uSun.xz+1e-4));
  c+=dusk*(vec3(.022,.05,.12)*(.4+low)+vec3(.62,.24,.10)*exp(-y*9.)*pow(toSun,3.));
  c+=vec3(1.,.8,.55)*pow(max(dot(rd,uSun),0.),220.)*day*1.5;
  return c;
}
vec3 moon(vec3 rd){
  float a=dot(rd,uMoon); if(uMoon.y<-.03||a<.6)return vec3(0.);
  vec3 glow=vec3(.10,.125,.16)*uMoonLit*(exp((a-1.)*900.)*.8+exp((a-1.)*60.)*.16);
  vec3 off=(rd-uMoon*a)/.0165; float r2=dot(off,off),px=2.*uCam.z/uRes.y/.0165;
  float disc=smoothstep(1.+px,1.-px,sqrt(r2));
  if(disc>0.){ vec3 n=off-uMoon*sqrt(max(0.,1.-r2)); float lit=smoothstep(-.04,.22,dot(n,uSun));
    float sea=N(off.xy*2.3+off.z*2.+4.).x*.6+N(off.zy*5.+9.).y*.4;
    return mix(glow,vec3(.95,.93,.86)*(lit*mix(.62,1.15,sea)+.012),disc); }
  return glow;
}

float fbm(vec2 p){return N(p).x*.55+N(p*2.1+7.).y*.28+N(p*4.3+3.).z*.17;}
float spruce(vec2 u,float s,float aa){
  if(u.y<-.05||u.y>1.)return 0.;
  float saw=fract(u.y*(8.+4.*s)+s*3.+u.x*sign(u.x)*.9), w=(1.-u.y)*.19*(.5+.62*(1.-saw))+.006;
  return smoothstep(w+aa,w-aa,abs(u.x));
}
// Returns colour in rgb and coverage in a. e is the tangent of elevation.
vec4 land(float az,float e,vec3 light,vec3 air,float px){
  vec2 ring=vec2(cos(az),sin(az)); vec4 o=vec4(0.);
  float far=.025+.19*pow(fbm(ring*2.4+20.),1.8)+.045*(1.-abs(2.*N(ring*7.).x-1.))*N(ring*3.).w+.012*N(ring*24.).x+.005*N(ring*61.).y;
  float c=smoothstep(px,-px,e-far);
  if(c>0.){ float ridge=N(ring*vec2(34.,31.)+vec2(e*26.,e*14.)).x, snow=uSnow*smoothstep(.01,.10,e)*smoothstep(.12,.75,ridge+.25*N(ring*90.+e*60.).y);
    o=vec4(mix(air*.5+light*.02,light*.30+air*.4,snow),c); }
  float hill=.012+.05*pow(N(ring*3.1+50.).y,1.5)+.004*N(ring*40.).y;
  c=smoothstep(px,-px,e-hill); o=mix(o,vec4(air*.16+light*(.012+.05*uSnow),1.),c);
  float tr=0.;
  for(int l=0;l<2;l++){ float n=l==0?210.:290.,x=az/6.2831853*n+float(l)*.5,id=floor(x),r=N(vec2(id*.731,float(l)*9.+3.)).x;
    float hh=.016+.040*r*r+.018*N(ring*5.).z; float wd=6.2831853/n;
    tr=max(tr,spruce(vec2((fract(x)-.5)*wd/hh,(e+.002)/hh),r,px/hh)); }
  tr=max(tr,smoothstep(px,-px,e-.007));
  return mix(o,vec4(air*.035+light*.004,1.),tr);
}
// The big trees and the bank they stand on, close to the viewer.
vec4 near(float az,float e,vec3 light,vec3 air,float px){
  vec2 ring=vec2(cos(az),sin(az)); float gn=N(ring*2.6+31.).x,grove=smoothstep(.30,.72,gn);
  float bank=-.50+.10*N(ring*4.).x+.36*grove+.012*N(ring*30.).y, a=0.; vec3 col=vec3(0.);
  float g=smoothstep(px*2.,-px*2.,e-bank);
  if(g>0.){ float t=N(vec2(az*40.,e*60.)).x; col=mix(air*.03,light*.16*(.75+.35*t)+air*.25,uSnow*.9+.05); a=g; }
  for(int k=-1;k<=1;k++){ float n=74.,x=az/6.2831853*n,id=floor(x)+float(k); float id2=mod(id,n);
    vec4 r=N(vec2(id2*.917+.5,77.3)); float ca=(id2+.5)/n*6.2831853; float cn=N(vec2(cos(ca),sin(ca))*2.6+31.).x,gr=smoothstep(.46,.68,cn);
    if(gr>.05){ float hh=(.16+.42*r.x)*(.35+.65*gr), wd=6.2831853/n, base=-.47+.36*smoothstep(.30,.72,cn);
      float tt=spruce(vec2((x-id-.5-(r.y-.5)*.7)*wd/hh,(e-base)/hh),r.z,px/hh);
      vec3 tc=mix(air*.025+light*.003,light*.05,uSnow*.45*smoothstep(.35,.8,N(vec2(x*9.,e*70.)).y));
      col=mix(col,tc,tt); a=max(a,tt); } }
  return vec4(col,a);
}

// Broken cloud at low cover, a closed grey layer near 1. Colour in rgb, thickness in a.
vec4 clouds(vec3 rd,vec3 light,vec3 air){
  if(uCloud<.02)return vec4(0.);
  vec2 p=rd.xz/(max(rd.y,0.)+.16)*.85+uT*vec2(.011,.006);
  float n=fbm(p+fbm(p*.6+9.)*.7),a=smoothstep(0.,.26,n-(.80-.72*uCloud))*smoothstep(.02,.12,uCloud);
  a=max(a,smoothstep(.82,1.,uCloud)*.96);
  return vec4((air*1.15+light*.14)*(.55+.9*n),a*.96);
}

void main(){
  vec2 u=(gl_FragCoord.xy-.5*uRes)/(.5*uRes.y)*uCam.z;
  float cp=cos(uCam.y),sp=sin(uCam.y),cy=cos(uCam.x),sy=sin(uCam.x);
  vec3 f=vec3(sy*cp,sp,cy*cp),r=vec3(cy,0.,-sy),up=vec3(-sy*sp,cp,-cy*sp);
  vec3 rd=normalize(f+u.x*r+u.y*up);
  float px=1.1*uCam.z/uRes.y*2.,jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float az=atan(rd.x,rd.z),e=rd.y/max(length(rd.xz),.001);
  float s=uSun.y,day=smoothstep(-.12,.12,s),dusk=exp(-pow((s+.07)/.1,2.));
  vec3 air=mix(vec3(.004,.011,.019),vec3(.42,.55,.64),day)+dusk*vec3(.06,.07,.13);
  vec3 light=mix(vec3(.010,.017,.03),vec3(.8,.85,.9),day)+(uLow*.8+uMid*.2)*uPow*uLight*.11*(1.-.8*uCloud)+vec3(.10,.125,.16)*uMoonLit*smoothstep(-.05,.3,uMoon.y)*(1.-.5*uCloud)+dusk*vec3(.12,.11,.17);
  bool water=e<-.004; vec3 q=rd; float dim=1.;
  if(water){ float dist=1./max(-e,.006); vec2 w=rd.xz/length(rd.xz)*dist;
    float a1=N(w*vec2(2.1,2.1)+uT*vec2(.10,.23)).x-.5,a2=N(w*6.3-uT*vec2(.2,.31)).y-.5, k=1./(1.+dist*.09);
    q.y=-rd.y; q.y+=abs(a1*.055+a2*.03)*k+.004; q.x+=(a2*.02+a1*.012)*k; q=normalize(q);
    dim=mix(.72,.34,smoothstep(0.,.55,-e)); }
  float qe=q.y/max(length(q.xz),.001), qa=atan(q.x,q.z);
  vec3 c=heaven(q); float night=1.-smoothstep(-.21,-.07,s);
  c+=stars(q)*night*(water?.35:1.)*smoothstep(0.,.2,q.y);
  c+=moon(q)*mix(1.,.35,day);
  c+=aurora(q,jit)*mix(1.,.05,smoothstep(-.2,-.04,s));
  vec4 k=clouds(q,light,air); c=mix(c,k.rgb,k.a);
  vec4 l=land(qa,qe,light,air,water?px*3.:px); c=mix(c,l.rgb,l.a);
  if(water)c=c*dim+air*.05;
  float mist=exp(-pow(e/.022,2.)); c=mix(c,air*.55+light*.05,mist*.35);
  vec4 n=near(az,e,light,air,px); c=mix(c,n.rgb,n.a);
  c=c*(2.51*c*1.25+.03)/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  gl_FragColor=vec4(c+(jit-.5)/255.,1.);
}`;

export class Sky{
  constructor(canvas){
    this.cv=canvas; this.time=40; this.scale=.7; this.fps=[]; this.paused=false; this.visible=true; this.dirty=2;
    this.yaw=0; this.pitch=.33; this.fov=66; this.vYaw=0;
    this.now={}; this.want=null; this.onview=()=>{};
    const gl=this.gl=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'high-performance'});
    this.ok=!!gl&&this.setup();
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.ok=false});
    canvas.addEventListener('webglcontextrestored',()=>{if(this.ended)return;this.ok=this.setup();this.dirty=2});
    this.watch=[new ResizeObserver(()=>{this.dirty=2}),new IntersectionObserver(e=>{this.visible=e[0].isIntersecting;this.dirty=2})];
    this.watch.forEach(o=>o.observe(canvas));
    this.last=performance.now(); this.raf=requestAnimationFrame(t=>this.frame(t));
  }
  stop(){ this.ended=true; cancelAnimationFrame(this.raf); this.watch.forEach(o=>o.disconnect()); }
  setup(){
    const gl=this.gl, mk=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(s));return s};
    const p=gl.createProgram();
    gl.attachShader(p,mk(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p,mk(gl.FRAGMENT_SHADER,FRAG)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.error(gl.getProgramInfoLog(p));return false}
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(p,'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    let x=12345; const d=new Uint8Array(256*256*4); for(let i=0;i<d.length;i++){x=(x*1664525+1013904223)>>>0;d[i]=x>>>24}
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.u={}; for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const n=gl.getActiveUniform(p,i).name;this.u[n]=gl.getUniformLocation(p,n)}
    return true;
  }
  // scene: plain numbers and arrays; the drawn values glide towards it.
  set(scene,instant){ this.want=scene; if(instant||!this.now.phase)this.now=JSON.parse(JSON.stringify(scene)); this.dirty=2; }
  glide(k){
    let moving=false; const n=this.now,w=this.want;
    const step=(a,b)=>{const d=b-a;if(Math.abs(d)>1e-4){moving=true;return a+d*k}return b};
    for(const key in w){ if(Array.isArray(w[key]))w[key].forEach((v,i)=>{n[key][i]=step(n[key][i],v)}); else n[key]=step(n[key],w[key]); }
    return moving;
  }
  frame(t){
    if(this.ended)return;
    this.raf=requestAnimationFrame(t=>this.frame(t));
    const dt=Math.min(.1,(t-this.last)/1000); this.last=t;
    if(!this.ok||!this.want||!this.visible||document.hidden)return;
    const run=!this.paused;
    if(run)this.time+=dt;
    if(Math.abs(this.vYaw)>1e-4){this.yaw+=this.vYaw*dt;this.vYaw*=Math.exp(-dt*3.2);this.onview();this.dirty=Math.max(this.dirty,1)}
    const moving=this.glide(run?1-Math.exp(-dt*2.6):1);
    if(!run&&!moving&&this.dirty<=0)return;
    this.dirty--; this.draw();
    if(run){ this.fps.push(dt); if(this.fps.length>=40){ const m=this.fps.sort((a,b)=>a-b)[20]; this.fps=[];
      if(m>.03&&this.scale>.3)this.scale=Math.max(.3,this.scale*.82); else if(m<.0175&&this.scale<1)this.scale=Math.min(1,this.scale*1.08); } }
  }
  // Finds the direction, near the one given, where the aurora fills the frame best.
  frameBest(yaw,pitch,x0){
    if(!this.ok||!this.now.phase)return yaw;
    const gl=this.gl,keep=[this.yaw,this.pitch],a=this.cv.clientWidth/Math.max(1,this.cv.clientHeight),h=36,w=Math.max(16,Math.round(h*a)),px=new Uint8Array(w*h*4); let best=-1,at=yaw;
    for(let i=-6;i<=6;i++){ this.yaw=yaw+i*.26; this.pitch=pitch; this.draw(w,h); gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
      let s=0; for(let y=h*.42|0;y<h;y++)for(let x=w*x0|0;x<w;x++){const k=(y*w+x)*4;s+=Math.min(170,Math.max(px[k+1],px[k+2]))}
      s*=1-.022*Math.abs(i); if(s>best){best=s;at=this.yaw} }
    [this.yaw,this.pitch]=keep; this.dirty=2; return at;
  }
  // One sharp frame of what is on screen, copied to a 2D canvas. The copy must happen before the browser clears the frame.
  photo(ctx,w,h){ this.draw(w,h); ctx.drawImage(this.cv,0,0,w,h); this.dirty=2; }
  draw(W,H){
    const gl=this.gl,u=this.u,n=this.now,cv=this.cv,d=Math.min(devicePixelRatio||1,2)*(this.paused?1:this.scale);
    const w=W||Math.max(2,Math.round(cv.clientWidth*d)),h=H||Math.max(2,Math.round(cv.clientHeight*d));
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    gl.viewport(0,0,w,h);
    const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
    gl.uniform2f(u.uRes,w,h); gl.uniform1f(u.uT,this.time); gl.uniform3f(u.uCam,this.yaw,this.pitch,Math.tan(this.fov*D2R/2));
    gl.uniform1f(u.uOff,n.off); gl.uniform1f(u.uMag,Math.atan2(n.mag[1],n.mag[0])); gl.uniform1f(u.uPow,n.pow); gl.uniform1f(u.uSnow,n.snow);
    gl.uniform1f(u.uMoonLit,n.moonLit); gl.uniform1f(u.uLight,1); gl.uniform1f(u.uCloud,n.cloud||0);
    gl.uniform3fv(u.uSun,unit(n.sun)); gl.uniform3fv(u.uMoon,unit(n.moon));
    gl.uniform3fv(u.uLow,n.low); gl.uniform3fv(u.uMid,n.mid); gl.uniform3fv(u.uTop,n.top);
    gl.uniform4fv(u.uPhase,n.phase); gl.uniform4fv(u.uShape,n.shape);
    // turn the stars about the celestial pole
    const a=(n.sky||0)*D2R,L=(n.lat||0)*D2R,ax=[0,Math.sin(L),Math.cos(L)],c=Math.cos(a),s=Math.sin(a),k=1-c,[x,y,z]=ax;
    gl.uniformMatrix3fv(u.uRot,false,[x*x*k+c,y*x*k+z*s,z*x*k-y*s,x*y*k-z*s,y*y*k+c,z*y*k+x*s,x*z*k+y*s,y*z*k-x*s,z*z*k+c]);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
