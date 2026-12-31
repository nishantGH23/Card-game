type Brush = CanvasRenderingContext2D;
type Spell = "zoltraak" | "judradjim";
type Hit = { x:number; y:number; radius:number; at:number; critical:boolean; target:HTMLElement; recoil?:Animation };
export type SpellCast = {
  aim:(target:string,critical:boolean,more:boolean,windowMs?:number)=>number|undefined;
  stop:()=>void;
};
const tau=Math.PI*2;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>1-(1-clamp(x))**3;
const mint="#60ffdf", gold="#ffdf89", lilac="#bb86ff", sky="#64ecff";

function glow(c:Brush,r:number,color:string) {
  if(r<=0)return;
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,"white");
  g.addColorStop(.16,color);
  g.addColorStop(.46,color+"73");
  g.addColorStop(1,color+"00");
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);
}

// Radial ticks, interlocked triangles and counter-rotating diamond inlays.
function seal(c:Brush,r:number,spin:number,storm:boolean) {
  if(r<1)return;
  c.save();
  c.scale(r,r);c.rotate(spin);
  c.fillStyle=storm?"#1e0d5088":"#00363394";
  c.beginPath();c.arc(0,0,1,0,tau);c.fill();
  c.strokeStyle=storm?sky:mint;
  c.lineWidth=.018;
  for(const size of [1,.94,.76,.38]){
    c.beginPath();c.arc(0,0,size,0,tau);c.stroke();
  }
  c.beginPath();
  for(let i=0;i<72;i++){
    c.rotate(tau/72);
    c.moveTo(0,-.91);c.lineTo(0,i%3?-.865:-.79);
  }
  c.strokeStyle="white";c.stroke();
  c.rotate(-2.4*spin);
  c.beginPath();
  for(let j=0;j<2;j++){
    c.moveTo(0,-.76);
    for(let k=0;k<3;k++){c.rotate(tau/3);c.lineTo(0,-.76)}
    c.rotate(tau/6);
  }
  c.strokeStyle=storm?lilac:gold;c.lineWidth=.029;c.stroke();
  c.fillStyle=c.strokeStyle;
  for(let i=0;i<6;i++){
    c.rotate(tau/6);c.beginPath();
    c.moveTo(0,-1.17);c.lineTo(.055,-1);c.lineTo(0,-.84);c.lineTo(-.055,-1);c.fill();
  }
  c.restore();
}

function stroke(c:Brush,w:number,color:string) {
  for(const [i,tint] of [color+"36",color+"85",color,"white"].entries()){
    c.lineWidth=w*[3.6,1.8,1,.42][i];c.strokeStyle=tint;c.stroke();
  }
}

function beam(c:Brush,h:Hit,x:number,y:number,t:number) {
  const ms=t-h.at, r=h.radius, length=Math.hypot(h.x-x,h.y-y);
  c.save();
  const angle=Math.atan2(h.y-y,h.x-x);
  c.translate(x,y);c.rotate(angle);
  c.globalAlpha=1-clamp(ms/390);
  for(let i=0;i<3;i++){
    c.save();
    const open=ease((t-130-i*170)/600);
    c.translate(Math.min(r*.43,length*.12)*(i+1+Math.abs(Math.sin(angle)))*open,0);
    c.scale(.38,1);
    seal(c,r*(.99-.21*i)*open,t*.002*(i%2?1:-1),false);
    c.restore();
  }
  c.globalCompositeOperation="lighter";
  glow(c,r*.95*ease(t/950),mint);
  const tip=length*clamp((ms+265)/265)**2;
  if(tip>0){
    c.beginPath();c.moveTo(0,0);c.lineTo(tip,0);stroke(c,r*.18,mint);
    for(let j=0;j<3;j++){
      c.beginPath();
      for(let k=0;k<=60;k++){
        const p=k/60;
        c.lineTo(p*tip,Math.sin(p*17-t*.021+j*tau/3)*r*.24*Math.sin(p*Math.PI));
      }
      c.strokeStyle=j===0?gold:mint;c.lineWidth=1.6;c.stroke();
    }
    c.translate(tip,0);glow(c,r*.74,gold);
  }
  c.restore();
}

// Quantize the noise so the branches hold their shape for several frames.
function bolt(c:Brush,height:number,r:number,seed:number,width:number) {
  const jitter=(n:number)=>Math.sin(n*12.71+seed*9.13)*Math.cos(n*1.35+seed);
  const span=Math.min(r,Math.abs(height)*.42);
  const steps=Math.max(7,Math.ceil(Math.abs(height)/17));
  const offset=(i:number,u:number)=>span*(jitter(i)*.29+Math.sin(u*9+seed)*.26)*Math.sin(u*Math.PI);
  c.save();
  c.lineJoin="round";
  c.beginPath();
  for(let i=0;i<=steps;i++){
    const u=i/steps;
    const x=offset(i,u);
    const y=height*u;
    c.lineTo(x,y);
  }
  stroke(c,width,lilac);
  for(let i=2;i<steps-1;i+=4){
    const u=i/steps;
    const x=offset(i,u);
    const dx=span*(i%8===2?1:-1);
    c.beginPath();c.moveTo(x,height*u);
    for(let k=1;k<=7;k++)c.lineTo(x+dx*(k*.12+.12*jitter(i+k)),height*(u+.022*k+.03*jitter(i-k)));
    stroke(c,width*.23,sky);
  }
  c.restore();
}

function thunder(c:Brush,h:Hit,t:number) {
  const ms=t-h.at, r=h.radius, seed=Math.floor(t/68);
  const altitude=Math.min(h.y*.82,r*2.12);
  c.save();
  c.translate(h.x,h.y-altitude);
  c.globalAlpha=ease((ms+710)/520)*(1-clamp(ms/520));
  c.save();c.scale(1,.27);
  seal(c,r*1.18*ease((ms+710)/490),t*.0016,true);c.restore();
  c.globalCompositeOperation="lighter";
  glow(c,r*.82,lilac);
  const reach=clamp((ms+175)/175);
  if(reach>0){
    bolt(c,altitude*reach,r,seed,r*(.06+.12*(1-clamp(Math.abs(ms)/210))));
    c.translate(0,altitude*reach);
    glow(c,r*.84,sky);
  }
  c.restore();
}

function burst(c:Brush,h:Hit,t:number,storm:boolean) {
  const u=clamp((t-h.at)/760), wave=ease(u);
  const r=h.radius*(h.critical?1.18:1);
  c.save();
  c.translate(h.x,h.y);c.globalAlpha=1-u;
  c.globalCompositeOperation="lighter";
  glow(c,r*1.85*(1-u),storm?lilac:mint);
  c.strokeStyle=storm?sky:gold;
  c.beginPath();c.ellipse(0,0,r*wave*1.7,r*wave*.66,-.26,0,tau);
  c.lineWidth=1+r*.08*(1-u)**3;c.stroke();
  for(let i=0;i<56;i++){
    c.rotate(2.4);
    const d=r*(.62+1.48*Math.sin(i*17)**2)*wave;
    c.beginPath();c.moveTo(d*u,0);c.lineTo(d,r*.018);c.lineTo(d+.13*r,0);c.lineTo(d,-r*.018);
    c.fillStyle=i%3?(storm?sky:mint):gold;c.fill();
  }
  c.scale(1,.036);glow(c,r*3*(1-u),gold);
  c.restore();
}

export function playSpell(base:HTMLCanvasElement|null,pose:HTMLImageElement|undefined,
  actor:string,spell:Spell):SpellCast|undefined {
  const field=base?.parentElement;
  if(!field || !pose?.naturalWidth || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const source=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  if(!source)return;
  const box=base.getBoundingClientRect(),a=source.getBoundingClientRect();
  if(!a.height || !box.width || !box.height)return;
  const canvas=document.createElement("canvas"), c=canvas.getContext("2d");
  if(!c)return;
  canvas.className=base.className;canvas.dataset.spell=spell;
  const dpi=Math.min(devicePixelRatio,2);
  canvas.width=box.width*dpi;canvas.height=box.height*dpi;c.scale(dpi,dpi);
  const unit=source.closest("button");
  const storm=spell==="judradjim", dir=source.dataset.side==="rival"?-1:1;
  const floor=a.bottom-box.top, x=a.left+a.width/2-box.left;
  const height=Math.min(a.height*(storm?1.26:.93),floor*(storm?.82:.98));
  const width=height*pose.naturalWidth/pose.naturalHeight;
  const left=Math.max(0,Math.min(box.width-width,x-width*(storm?.5:dir===1?.42:.58)));
  const start=performance.now(), hits:Hit[]=[];
  let frame=0, end=Infinity, stopped=false;
  const stop=()=>{
    if(stopped)return;
    stopped=true;
    cancelAnimationFrame(frame);canvas.remove();
    unit?.removeAttribute("data-rushing");
    hits.forEach(h=>h.recoil?.cancel());
    window.removeEventListener("resize",stop);
  };
  const draw=(now:number)=>{
    const t=Math.max(0,now-start);
    if(t>=end || !canvas.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    const opacity=clamp((end-t)/550);
    const lift=storm?height*.13*ease(t/750)*opacity:0;
    const top=floor-height-lift;
    const sx=left+width*(dir===1?0:1)+dir*width*(storm?.79:.92);
    const sy=top+height*(storm?.045:.21);
    c.save();
    c.globalAlpha=clamp(t/280)*opacity;
    c.fillStyle=storm?"#10062cba":"#021e29a8";c.fillRect(0,0,box.width,box.height);
    c.translate(x,floor);c.scale(1,.24);
    seal(c,a.height*.49*ease(t/650),t*.001,storm);c.restore();
    c.save();
    c.translate(left+(dir===1?0:width),top);c.scale(dir,1);
    c.drawImage(pose,0,0,width,height);c.restore();
    c.save();c.translate(sx,sy);c.globalCompositeOperation="lighter";
    c.globalAlpha=opacity*ease(t/500);
    if(storm){
      glow(c,height*.27,lilac);
      bolt(c,-sy,height*.26,Math.floor(t/94),height*.008);
    }
    for(let i=0;i<44;i++){
      const u=(i*.618+t/1050)%1;
      c.rotate(2.4);
      c.fillStyle=i%4?(storm?sky:mint):gold;
      c.fillRect(height*.48*(1-u),0,height*.026,1.5);
    }
    c.restore();
    for(const h of hits){
      if(t-h.at>760)continue;
      if(storm)thunder(c,h,t);
      else beam(c,h,sx,sy,t);
      if(t<h.at)continue;
      h.recoil??=h.target.animate([{filter:"brightness(2.6)"},
        {transform:storm?"translateY(9px)":"translateX("+dir*16+"px)",offset:.26},
        {transform:"none"}],{duration:360,easing:"ease-out"});
      burst(c,h,t,storm);
    }
  };
  return {stop,aim(id,critical,more,windowMs){
    const target=field.querySelector<HTMLElement>('[data-fighter="'+id+'"]');
    if(stopped || !target)return;
    const b=target.getBoundingClientRect();
    if(!b.height)return;
    const delay=windowMs??(hits.length?850:storm?1510:1370);
    const at=performance.now()-start+delay;
    hits.push({target,critical,at,x:b.left+b.width/2-box.left,y:b.top+b.height*.44-box.top,
      radius:Math.min(b.height*.43,box.width*.19)});
    if(!more)end=at+760;
    if(hits.length===1){
      field.appendChild(canvas);unit?.setAttribute("data-rushing","true");
      window.addEventListener("resize",stop);
      frame=requestAnimationFrame(draw);
    }
    return delay;
  }};
}
