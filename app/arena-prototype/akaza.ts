import { strikeTime } from "./strikeTime";
import { drawCompass } from "@/lib/battleEngine/compassArt";

type Brush = CanvasRenderingContext2D;
export const COMPASS_CAST = 1750;
export const PUNCH_CONTACT = 1330;
const LAUNCH = 860;
const tau = Math.PI*2;
const clamp = (x:number)=>Math.min(1,Math.max(0,x));
const out = (x:number)=>1-(1-clamp(x))**3;
const blue = "#5bfaff", rose = "#ff76c4";

function bloom(c:Brush,r:number,color:string){
  if(r<=0)return;
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=g;
  c.fillRect(-r,-r,r*2,r*2);
}

// Twelve cut-glass points lock into place around the caster, then break apart on impact.
function crown(c:Brush,r:number,spin:number,breakup:number){
  c.save();
  c.rotate(spin);
  c.scale(r,r);
  for(let i=0;i<12;i++){
    c.rotate(tau/12);
    c.save();
    c.translate(0,-1-breakup*(.5+Math.sin(i*13)**2));
    c.rotate(breakup*(i%2?5:-4));
    c.beginPath();
    c.moveTo(0,-.14);c.lineTo(.049,0);c.lineTo(0,.22);c.lineTo(-.049,0);c.closePath();
    c.fillStyle=i%3?"#0685edba":"#ed419fbb";c.fill();
    c.strokeStyle=i%3?blue:rose;c.lineWidth=.013;c.stroke();
    c.beginPath();c.moveTo(0,-.11);c.lineTo(0,.17);
    c.strokeStyle="white";c.stroke();
    c.restore();
  }
  c.restore();
}

function stance(c:Brush,image:HTMLImageElement,h:number,t:number,casting:boolean){
  const open=out(t/600);
  const radius=h*(casting?.68:.48)*open;
  c.save();
  c.scale(1,.29);
  drawCompass(c,casting?t*.92:t,radius*1.68);
  c.restore();
  c.save();
  c.translate(0,-.44*h);
  bloom(c,radius*1.24,"#1767ffab");
  if(casting){
    c.save();
    c.globalAlpha=clamp((t-220)/350);
    crown(c,.49*h*open,out(t/1250)*2.7,0);
    c.restore();
  }
  c.restore();
  const w=h*image.naturalWidth/image.naturalHeight;
  c.drawImage(image,-w*.47,-h,w,h);
  c.save();
  c.globalCompositeOperation="lighter";
  for(let i=0;i<54;i++){
    const u=(i*.618+t*.00095)%1, angle=i*2.4+t*.002;
    const x=Math.cos(angle)*radius*(.55+.45*(1-u));
    const y=Math.sin(angle)*radius*.25-u*h;
    c.globalAlpha=Math.sin(Math.PI*u)*open;
    c.strokeStyle=i%4?blue:rose;
    c.lineWidth=h*.006;
    c.beginPath();c.moveTo(x,y);c.lineTo(x,y+h*(i%3?.035:.12));c.stroke();
  }
  c.globalAlpha=open;
  c.translate(casting?w*.49:-w*.06,casting?-h*.77:-h*.52);
  bloom(c,h*.24,"#0e96ff");
  bloom(c,h*(.055+.018*Math.sin(t*.02)),"#ffffff");
  c.scale(1,.048);
  bloom(c,h*.36,blue);
  c.restore();
}

function impact(c:Brush,u:number,critical:boolean){
  const wave=out(u);
  c.save();
  c.globalAlpha=1-u;
  c.globalCompositeOperation="lighter";
  bloom(c,1.24,"#125bff");
  bloom(c,.52*(1-u),"#52faff");
  bloom(c,.32*(1-u),"#ffffff");
  crown(c,.37,.3+u,wave);
  for(let j=0;j<3;j++){
    c.beginPath();
    c.ellipse(0,0,wave*(.9+j*.24),wave*.37,j*1.05,0,tau);
    c.strokeStyle=j===1?rose:blue;c.lineWidth=.05*(1-u)**3+.004;c.stroke();
  }
  for(let i=0;i<64;i++){
    c.rotate(2.4);
    const r=wave*(.48+.94*Math.sin(31*i)**2);
    c.beginPath();c.moveTo(r*u,0);c.lineTo(r,.009);c.lineTo(r+.14*(1-u),0);c.lineTo(r,-.009);
    c.fillStyle=i%4?blue:critical?"#ffda71":rose;c.fill();
  }
  c.restore();
}

export function playAkaza(base:HTMLCanvasElement|null,poses:HTMLImageElement[]|undefined,
  actor:string,id?:string,critical=false,windowMs?:number){
  const field=base?.parentElement;
  if(!field || !poses?.[0]?.naturalWidth || (id && !poses[1]?.naturalWidth) ||
    matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const source=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  const target=id?field.querySelector<HTMLElement>('[data-fighter="'+id+'"]'):null;
  if(!source || (id && !target))return;
  const box=base.getBoundingClientRect(), a=source.getBoundingClientRect(), b=target?.getBoundingClientRect();
  if(!box.width || !box.height || !a.height || (b && !b.height))return;
  const canvas=document.createElement("canvas"), c=canvas.getContext("2d");
  if(!c)return;
  canvas.className=base.className;
  canvas.dataset.akaza=id?"strike":"compass";
  const dpi=Math.min(2,devicePixelRatio);
  canvas.width=box.width*dpi;canvas.height=box.height*dpi;c.scale(dpi,dpi);
  field.appendChild(canvas);
  const unit=source.closest("button");
  unit?.setAttribute("data-rushing","true");
  const sx=a.left+a.width/2-box.left, sy=a.bottom-box.top;
  const tx=b?b.left+b.width/2-box.left:0, ty=b?b.top+b.height*.43-box.top:0;
  const facing=source.dataset.side==="rival"?-1:1;
  const dir=b?Math.sign(tx-sx)||facing:facing;
  const h=Math.min(a.height*.9,Math.min(sx,box.width-sx)*2.68);
  const start=performance.now(), duration=b?PUNCH_CONTACT+800:COMPASS_CAST;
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
    const t=strikeTime(now-start,PUNCH_CONTACT,windowMs);
    if(t>=duration || !canvas.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    c.save();
    const fade=clamp((duration-t)/300);
    c.fillStyle="rgba(3,6,35,"+.64*clamp(t/260)*fade+")";
    c.fillRect(0,0,box.width,box.height);
    const hit=t-PUNCH_CONTACT;
    if(b && hit>410){
      unit?.removeAttribute("data-rushing");
    }else if(!b || t<LAUNCH){
      c.translate(sx,sy);c.scale(facing,1);
      stance(c,poses[0],h,t,!b);
    }else{
      // Interpolate depth between rows. The knuckles, not the sprite center, land on the target.
      const pose=poses[1];
      const flight=clamp((t-LAUNCH)/(PUNCH_CONTACT-LAUNCH));
      const returnToStart=out((hit-165)/245);
      const dx=tx-sx,dy=ty-(sy-h*.57);
      const angle=Math.atan2(dy,Math.abs(dx)+.24*h)*.74;
      const rush=(p:number,alpha:number)=>{
        const size=(h+(b.height-h)*p)*1.09;
        const height=size*pose.naturalHeight/pose.naturalWidth;
        const x=sx+dx*p+dir*(1-p)*h*.24, y=sy-h*.57+dy*p-Math.sin(p*Math.PI)*h*.2;
        c.save();
        c.translate(x,y);c.scale(dir,1);c.rotate(angle);
        c.globalAlpha=alpha;
        c.drawImage(pose,-size*.985,-height*.31,size,height);
        c.globalCompositeOperation="lighter";
        bloom(c,size*.22,"#00aaff");
        bloom(c,size*.08,"#ffffff");
        c.restore();
      };
      const progress=flight**2*(1-returnToStart);
      for(let i=4;i>0;i--)rush(clamp(progress-.068*i),.28*(1-i/5)*clamp(1-hit/160));
      rush(progress,1);
      if(hit>=0){
        if(!recoil)recoil=target!.animate([
          {filter:"brightness(3)"},{transform:"translate("+dir*17+"px,-6px)",offset:.24},
          {transform:"translateX("+(-dir*4)+"px)",offset:.55},{transform:"none"}
        ],{duration:380});
      }
    }
    c.restore();
    if(b && hit>=0){
      c.save();c.translate(tx,ty);c.scale(b.height,b.height);
      impact(c,hit/800,critical);c.restore();
    }
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
