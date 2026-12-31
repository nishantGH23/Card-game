import { strikeTime } from "./strikeTime";
type Brush=CanvasRenderingContext2D;
const LAUNCH=460;
export const KICK_CONTACT=1030;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const out=(x:number)=>1-(1-clamp(x))**3;

function glow(c:Brush,r:number) {
  if(r<=0)return;
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,"#fff9d6");
  g.addColorStop(.14,"#ff9767");
  g.addColorStop(.45,"#ff206488");
  g.addColorStop(1,"#e0005800");
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);
}

function petals(c:Brush,r:number,u:number,count:number){
  c.save();
  c.globalAlpha=1-u;
  for(let i=0;i<count;i++){
    c.rotate(2.4);
    c.save();
    c.translate(r*out(u)*(.32+.7*Math.sin(i*19)**2),0);
    c.rotate(i+u*6);
    c.scale(r*.056,r*.056);
    c.fillStyle=["#ff5186","#ffd9e2","#ffa15b"][i%3];
    c.beginPath();c.moveTo(-1,0);
    c.quadraticCurveTo(-.12,-.86,1,-.26);c.lineTo(.62,0);c.lineTo(1,.32);
    c.quadraticCurveTo(0,.69,-1,0);c.fill();
    c.restore();
  }
  c.restore();
}

// A tapered crescent traces the heel, leaving the extended leg unobscured.
function crescent(c:Brush,r:number,p:number){
  c.save();
  c.globalCompositeOperation="lighter";
  for(let i=0;i<3;i++){
    const a=r*(1+i*.075);
    c.beginPath();
    c.moveTo(-a*.6,a*.82);
    c.bezierCurveTo(a*.16,a*.42,a*.22,-a*.32,-a*.54,-a*.74);
    c.bezierCurveTo(a*(.08+i*.05),-a*.27,a*(.04+i*.055),a*.29,-a*.6,a*.82);
    c.fillStyle=["#ff375c","#ff9277","#fff6db"][i];c.fill();
  }
  glow(c,r*(.35+.57*p));
  c.restore();
}

function impact(c:Brush,r:number,u:number) {
  petals(c,r*1.65,u,32);
  c.save();
  c.globalCompositeOperation="lighter";c.globalAlpha=1-u;
  const wave=out(u);
  c.beginPath();c.ellipse(0,0,r*wave*.45,r*wave,0,0,Math.PI*2);
  c.strokeStyle="#ff608f";c.lineWidth=1+r*.075*(1-u)**4;c.stroke();
  for(let i=0;i<38;i++){
    c.rotate(2.4);
    const d=wave*r*(.38+Math.sin(i*8)**2);
    c.beginPath();c.moveTo(u*d,0);c.lineTo(d,.018*r);
    c.lineTo(d+r*.15,0);c.lineTo(d,-.018*r);
    c.fillStyle=i%3?"#ff3b70":"#ffda8a";c.fill();
  }
  c.restore();
}

export function playDemonKick(base:HTMLCanvasElement|null,poses:HTMLImageElement[]|undefined,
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
  canvas.className=base.className;canvas.dataset.demonKick="";
  const dpi=Math.min(devicePixelRatio,2);
  canvas.width=box.width*dpi;canvas.height=box.height*dpi;c.scale(dpi,dpi);
  field.appendChild(canvas);
  const [crouch,kick]=poses;
  const unit=source.closest("button");
  unit?.setAttribute("data-rushing","true");
  const sx=a.left+a.width/2-box.left, floor=a.bottom-box.top;
  const tx=b.left+b.width*.5-box.left, ty=b.top+b.height*.47-box.top;
  const dx=tx-sx, dy=ty-floor+a.height*.35;
  const dir=Math.sign(dx) || (source.dataset.side==="ally"?1:-1);
  const angle=Math.atan2(dy,Math.abs(dx))*.52;
  const launchWidth=Math.min(.93*a.height,box.width*.42);
  const center=Math.max(launchWidth/2,Math.min(box.width-launchWidth/2,sx));
  const reach=Math.min(b.height*1.04,(dir>0?tx:box.width-tx)*.94);
  const start=performance.now();
  let frame=0,recoil:Animation|undefined;
  const stop=()=>{
    cancelAnimationFrame(frame);canvas.remove();recoil?.cancel();
    unit?.removeAttribute("data-rushing");
    window.removeEventListener("resize",stop);
  };
  window.addEventListener("resize",stop);
  const draw=(now:number)=>{
    const t=strikeTime(now-start,KICK_CONTACT,windowMs),hit=t-KICK_CONTACT;
    if(hit>=810 || !canvas.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    c.fillStyle="rgba(30,2,22,"+.55*clamp(t/300)*(1-clamp(hit/660))+")";
    c.fillRect(0,0,box.width,box.height);
    if(t<LAUNCH || hit>470){
      if(hit>680)unit?.removeAttribute("data-rushing");
      else{
        c.save();c.translate(center,floor);c.scale(dir,1);
        const height=launchWidth*crouch.height/crouch.width;
        c.save();c.scale(1,.23);glow(c,launchWidth*.81);c.restore();
        c.drawImage(crouch,-launchWidth/2,-height,launchWidth,height);
        petals(c,launchWidth*.76,hit>0?(hit-470)/270:t/600,20);
        c.restore();
      }
    }else{
      const flight=clamp((t-LAUNCH)/(KICK_CONTACT-LAUNCH));
      const recovering=hit>175;
      const p=flight**1.55*(1-out((hit-175)/295));
      const arc=Math.sin(p*Math.PI);
      const w=launchWidth+(reach-launchWidth)*p;
      const sprite=recovering?crouch:kick;
      const h=w*sprite.height/sprite.width;
      // Interpolate the hip along an arc. At full extension the heel is at (tx,ty).
      const x=center+(tx-center)*p, y=floor-a.height*.35+dy*p-arc*a.height*.29;
      c.save();
      c.translate(x,y);c.scale(dir,1);
      if(recovering){
        c.translate(-.36*w*p,0);
        c.drawImage(crouch,-w/2,-h*.5,w,h);
      }else{
        c.rotate(angle*p);
        c.translate(.52*w*(1-p),0);
        const tail=w*(.3+arc*1.35);
        const gradient=c.createLinearGradient(-tail,0,0,0);
        gradient.addColorStop(0,"#ff006600");gradient.addColorStop(.8,"#ff2858bf");gradient.addColorStop(1,"#ffd199");
        for(let i=0;i<9;i++){
          const offset=h*(i-4)*.095;
          c.beginPath();c.moveTo(-tail,offset+h*.18);
          c.quadraticCurveTo(-tail*.42,offset-h*.28,0,0);
          c.lineWidth=i%3?1.6:5;c.strokeStyle=gradient;c.stroke();
        }
        c.drawImage(kick,-w*.99,-h*.414,w,h);
        c.globalAlpha=clamp((t-LAUNCH)/180)*(1-clamp(hit/240));
        crescent(c,w*.4,clamp(hit/65));
      }
      c.restore();
    }
    if(hit>=0){
      const push=dir*(critical?24:16);
      recoil??=target.animate([{filter:"brightness(2.5)"},
        {transform:"translate("+push+"px,-6px)",offset:.23},
        {transform:"translateX("+(-push*.22)+"px)",offset:.56},{transform:"none"}],
        {duration:400,easing:"ease-out"});
      c.save();c.translate(tx,ty);c.scale(dir,1);c.rotate(angle);
      impact(c,b.height*(critical?.69:.53),hit/810);c.restore();
    }
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
