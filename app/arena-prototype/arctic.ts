import { strikeTime } from "./strikeTime";
import { drawIceFan, FAN_BURST, FAN_FLIGHT } from "@/lib/battleEngine/iceFan";

type Brush = CanvasRenderingContext2D;
const WINDUP = 360;
export const ARCTIC_CONTACT = WINDUP + FAN_FLIGHT;
const clamp = (v:number)=>Math.min(1,Math.max(0,v));
const ease = (v:number)=>1-(1-clamp(v))**3;
const tau = Math.PI*2;

function mist(c:Brush,r:number) {
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,"#deffffe0");
  g.addColorStop(.23,"#42f5ff98");
  g.addColorStop(.6,"#1973ff4d");
  g.addColorStop(1,"#5e44ff00");
  c.fillStyle=g;
  c.fillRect(-r,-r,2*r,2*r);
}

// A faceted petal, with the ridge catching the light independently of the base.
function petal(c:Brush,length:number,width:number) {
  c.beginPath();
  c.moveTo(0,0);
  c.quadraticCurveTo(width,-length*.37,0,-length);
  c.quadraticCurveTo(-width,-length*.37,0,0);
  c.fillStyle="#518bffaa";c.fill();
  c.strokeStyle="#a5ffff";c.lineWidth=1;c.stroke();
  c.beginPath();c.moveTo(0,0);c.lineTo(width*.46,-length*.48);c.lineTo(0,-length);
  c.fillStyle="#e3ffffdc";c.fill();
}

function lotus(c:Brush,h:number,ms:number) {
  c.save();
  c.scale(1,.23);
  const open=ease(ms/650);
  mist(c,h*.71);
  for(let row=0;row<2;row++){
    c.save();
    c.rotate((row?1:-1)*ms*.00062);
    for(let i=0;i<12;i++){
      c.rotate(tau/12);
      petal(c,h*open*(row?.34:.53),h*open*.13);
    }
    c.restore();
  }
  c.restore();
}

function iceShell(c:Brush,h:number,hit:number) {
  const reveal=ease((hit+770)/470), burst=ease(hit/590);
  c.save();
  c.globalAlpha=reveal*(1-clamp(hit/620));
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    c.save();
    c.translate(Math.cos(a)*h*(.23+burst*.64),Math.sin(a)*h*(.33+burst*.42));
    c.rotate(a+Math.PI*.5+burst*Math.sin(i*27)*2);
    petal(c,h*(.14+.04*Math.sin(i*7))*reveal,h*.1);
    c.restore();
  }
  c.restore();
}

function wake(c:Brush,ms:number,distance:number,size:number) {
  const p=clamp((ms-600)/600), end=p*p*(3-2*p);
  const start=ease((ms-FAN_FLIGHT)/320);
  if(!end || start===1)return;
  c.save();
  c.globalCompositeOperation="lighter";
  const g=c.createLinearGradient(0,0,distance,0);
  g.addColorStop(0,"#315dff00");g.addColorStop(.67,"#4cceff");g.addColorStop(1,"#ebffff");
  c.strokeStyle=g;
  for(let i=0;i<7;i++){
    c.beginPath();
    for(let j=0;j<=36;j++){
      const u=start+(end-start)*j/36;
      const y=Math.sin(Math.PI*u)*(-.23+.17*Math.sin(10*u+ms*.009+i));
      c.lineTo(u*distance,y*size);
    }
    c.lineWidth=i===0?size*.065:1.5;
    c.globalAlpha=(i===0?.28:.82)*(1-start);c.stroke();
  }
  c.restore();
}

export function playArctic(base:HTMLCanvasElement|null,pose:HTMLImageElement|undefined,
  actor:string,id:string,critical:boolean,shatters:boolean,repeat=false,windowMs?:number) {
  const field=base?.parentElement;
  if(!field || !pose?.naturalWidth || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const source=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  const target=field.querySelector<HTMLElement>('[data-fighter="'+id+'"]');
  if(!source || !target)return;
  const box=base.getBoundingClientRect(), a=source.getBoundingClientRect(), b=target.getBoundingClientRect();
  if(!box.width || !box.height || !a.height || !b.height)return;
  const canvas=document.createElement("canvas"), c=canvas.getContext("2d");
  if(!c)return;
  canvas.className=base.className;
  canvas.dataset.arctic=shatters?"shatter":"slash";
  const dpi=Math.min(2,devicePixelRatio);
  canvas.width=box.width*dpi;canvas.height=box.height*dpi;c.scale(dpi,dpi);
  field.appendChild(canvas);
  const caster=source.closest("button");
  const clone=repeat ? caster?.querySelector<HTMLElement>("[data-crystal-clone]") : null;
  const unit=clone ? null : caster;
  unit?.setAttribute("data-rushing","true");
  const dir=source.dataset.side==="rival"?-1:1;
  const anchor=clone?.getBoundingClientRect() ?? a;
  const x=anchor.left+anchor.width/2-box.left+Number(clone?.dataset.offset??0)*a.height;
  const y=a.bottom-box.top-(clone?.06:0)*a.height;
  const h=a.height*(clone?.86:1), w=h*pose.naturalWidth/pose.naturalHeight;
  // Anchor the flight to the gold fan in the attack artwork.
  const sx=x+dir*w*.31, sy=y-h*.85;
  const tx=b.left+b.width*.5-box.left, ty=b.top+b.height*.46-box.top;
  const distance=Math.hypot(tx-sx,ty-sy);
  const angle=Math.atan2(ty-sy,tx-sx);
  const size=Math.min(b.height*.87,box.width*.44,distance*.73);
  const start=performance.now();
  let frame=0, recoil:Animation|undefined;
  const stop=()=>{
    cancelAnimationFrame(frame);
    unit?.removeAttribute("data-rushing");
    recoil?.cancel();
    canvas.remove();
    window.removeEventListener("resize",stop);
  };
  window.addEventListener("resize",stop);
  const draw=(now:number)=>{
    const ms=strikeTime(now-start,ARCTIC_CONTACT,windowMs), hit=ms-ARCTIC_CONTACT;
    if(hit>=FAN_BURST || !canvas.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    c.save();
    c.globalAlpha=clamp(ms/300)*(1-clamp(hit/580));
    c.fillStyle="#040b31a8";c.fillRect(0,0,box.width,box.height);
    c.translate(x,y-h*.045);
    // Keep the front edge above the nameplate below the caster.
    c.beginPath();c.rect(-h,-h,h*2,h*1.07);c.clip();
    lotus(c,h,ms);
    c.restore();
    if(hit<0){
      c.save();
      c.translate(x,y);c.scale(dir,1);
      if(clone){
        c.filter="grayscale(1)";
        c.globalAlpha=.85*(1-ease((ms-WINDUP)/460));
      }
      c.drawImage(pose,-w*.47,-h,w,h);
      c.filter="none";
      c.translate(w*.31,-h*.85);
      c.globalCompositeOperation="lighter";
      c.globalAlpha=clamp(ms/460)*(1-clamp((ms-940)/530));
      mist(c,h*.31);
      for(let i=0;i<32;i++){
        const p=(i*.618+ms/790)%1;
        c.rotate(2.4);
        c.fillStyle=i%4?"#a8ffff":"#ffd787";
        c.fillRect(h*.37*(1-p),0,h*.037,1.6);
      }
      c.restore();
    }else if(!recoil){
      unit?.removeAttribute("data-rushing");
      const push=shatters?23:13;
      recoil=target.animate([{filter:"brightness(2.4)"},
        {transform:"translate("+Math.cos(angle)*push+"px,"+Math.sin(angle)*push+"px)",offset:.25},
        {transform:"none"}],{duration:390,easing:"ease-out"});
    }
    if(shatters){
      c.save();c.translate(tx,ty);iceShell(c,b.height,hit);c.restore();
    }
    if(ms<WINDUP)return;
    c.save();c.translate(sx,sy);c.rotate(angle);
    wake(c,ms-WINDUP,distance,size);
    drawIceFan(c,hit,distance,size,critical,shatters);
    c.restore();
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
