import { strikeTime } from "./strikeTime";
type Brush=CanvasRenderingContext2D;
const DASH=930;
export const SERIOUS_CONTACT=1330;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const out=(x:number)=>1-(1-clamp(x))**3;
const tau=Math.PI*2;

function flare(c:Brush,r:number){
  if(r<=0)return;
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,"#ffffef");
  g.addColorStop(.14,"#ffcf60");
  g.addColorStop(.42,"#ff3818aa");
  g.addColorStop(1,"#c3000000");
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);
}

// Tapered ink strokes close in on the glove during the windup.
function focus(c:Brush,r:number,t:number){
  c.save();
  const charge=clamp(t/DASH);
  c.globalAlpha=charge;
  for(let i=0;i<100;i++){
    c.rotate(2.4);
    const near=r*(.42+Math.sin(i*73)**2+.4*(1-charge));
    const width=r*(i%5?.016:.047);
    c.beginPath();c.moveTo(near,0);c.lineTo(5*r,width);c.lineTo(5*r,-width);
    c.fillStyle=i%8?"#08040ac9":"#ff704744";c.fill();
  }
  c.restore();
}

function pressure(c:Brush,r:number,u:number,critical:boolean){
  c.save();
  const wave=out(u);
  c.globalAlpha=1-u;
  for(let i=0;i<4;i++){
    const p=out((u-i*.065)*1.42);
    if(!p)continue;
    c.beginPath();
    c.ellipse(r*(p*1.55-i*.29),0,r*p*.35,r*p*(1.52-i*.18),0,0,tau);
    c.lineWidth=r*(.009+.07*(1-p));
    c.strokeStyle=i%2?"#ffbc63":"#fffdf1";c.stroke();
  }
  for(let i=0;i<68;i++){
    const angle=i*2.4, length=r*(.54+Math.sin(i*53)**2*1.7)*wave;
    c.save();
    c.rotate(angle);
    c.beginPath();c.moveTo(length*u,0);c.lineTo(length*.87,r*.015);
    c.lineTo(length,0);c.lineTo(length*.87,-r*.015);
    c.fillStyle=i%3?"#fff4cb":"#ff4425";c.fill();
    c.restore();
  }
  c.globalCompositeOperation="lighter";
  flare(c,r*(critical?1.25:.9)*(1-u)**3);
  c.scale(1,.038);flare(c,r*3*(1-u)**2);
  c.restore();
}

export function playSeriousPunch(base:HTMLCanvasElement|null,poses:HTMLImageElement[]|undefined,
  actor:string,id:string,critical:boolean,windowMs?:number){
  const field=base?.parentElement;
  if(!field || !poses?.[0]?.naturalWidth || !poses[1]?.naturalWidth ||
    matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const source=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  const target=field.querySelector<HTMLElement>('[data-fighter="'+id+'"]');
  if(!source || !target)return;
  const box=base.getBoundingClientRect(),a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
  if(!box.width || !box.height || !a.height || !b.height)return;
  const canvas=document.createElement("canvas"),c=canvas.getContext("2d");
  if(!c)return;
  canvas.className=base.className;canvas.dataset.seriousPunch="";
  const dpi=Math.min(devicePixelRatio,2);
  canvas.width=box.width*dpi;canvas.height=box.height*dpi;c.scale(dpi,dpi);
  field.appendChild(canvas);
  const unit=source.closest("button");
  unit?.setAttribute("data-rushing","true");
  const [stance,strike]=poses;
  const sx=a.left+a.width/2-box.left, floor=a.bottom-box.top;
  const tx=b.left+b.width/2-box.left,ty=b.top+b.height*.43-box.top;
  const facing=source.dataset.side==="ally"?1:-1;
  const dir=Math.sign(tx-sx)||facing;
  const w=Math.min(a.height*.94,box.width*.43),h=w*stance.naturalHeight/stance.naturalWidth;
  const center=Math.max(w*.51,Math.min(box.width-w*.51,sx));
  const angle=Math.atan2(ty-floor+h*.5,Math.abs(tx-sx))*.46;
  const reach=Math.min(b.height*1.39,(dir>0?tx:box.width-tx)*.98);
  const start=performance.now();
  let frame=0,recoil:Animation|undefined;
  const stop=()=>{
    cancelAnimationFrame(frame);canvas.remove();recoil?.cancel();
    unit?.removeAttribute("data-rushing");
    window.removeEventListener("resize",stop);
  };
  window.addEventListener("resize",stop);
  const draw=(now:number)=>{
    const t=strikeTime(now-start,SERIOUS_CONTACT,windowMs),hit=t-SERIOUS_CONTACT;
    if(hit>=820 || !canvas.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    const shade=clamp(t/460)*(1-clamp(hit/610));
    c.fillStyle="rgba(19,2,7,"+.7*shade+")";c.fillRect(0,0,box.width,box.height);
    c.save();
    if(t<DASH){
      c.translate(center,floor);c.scale(facing,1);
      c.save();c.translate(-w*.12,-h*.46);
      focus(c,w,t);flare(c,w*.68*clamp(t/820));c.restore();
      c.drawImage(stance,-w/2,-h,w,h);
      c.translate(-w*.12,-h*.46);
      c.globalCompositeOperation="lighter";
      const charge=clamp(t/840)**3;
      flare(c,w*.175*charge);c.scale(1,.045);flare(c,w*.89*charge);
    }else if(hit<480){
      // Close most of the distance, hold just short, then snap the glove into contact.
      const p=.85*out((t-DASH)/265)+.15*clamp((hit+74)/74);
      const back=out((hit-235)/245);
      const size=w+(reach-w)*p;
      const x=center+(tx-center)*p, y=floor-h*.48+(ty-floor+h*.48)*p;
      c.translate(x,y);c.scale(dir,1);c.rotate(angle*p);
      c.translate(.47*w*(1-p),0);
      c.globalAlpha=1-back;
      const trail=c.createLinearGradient(-size*2,0,0,0);
      trail.addColorStop(0,"#ff191900");trail.addColorStop(.74,"#ff4a19b8");trail.addColorStop(1,"#fff2a1");
      for(let i=0;i<30;i++){
        const offset=size*Math.sin(i*19)*.26;
        c.fillStyle=trail;
        c.fillRect(-size*2,offset,size*(1.2+.78*Math.sin(i)**2),i%3?1.3:3);
      }
      c.drawImage(strike,-size*.994,-size*.145,size,size*strike.naturalHeight/strike.naturalWidth);
      if(hit<0)flare(c,size*.075);
    }else unit?.removeAttribute("data-rushing");
    c.restore();
    if(hit>=0){
      const push=dir*Math.min(32,b.height*.12);
      recoil??=target.animate([{filter:"brightness(3)"},{transform:"translate("+push+"px,-7px)",offset:.23},
        {transform:"translateX("+(-push*.15)+"px)",offset:.65},{transform:"none"}],{duration:455,easing:"ease-out"});
      c.save();c.translate(tx,ty);c.scale(dir,1);c.rotate(angle);
      pressure(c,b.height*.56,hit/820,critical);c.restore();
    }
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
