import { strikeTime } from "./strikeTime";
type Brush=CanvasRenderingContext2D;
export const BAJRANG_CONTACT=1830;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>1-(1-clamp(x))**3;
const tau=Math.PI*2;
const noise=(n:number)=>Math.sin(n*73.71)*Math.cos(n*17.23);

function glare(c:Brush,r:number){
  if(r<=0)return;
  const fill=c.createRadialGradient(0,0,0,0,0,r);
  fill.addColorStop(0,"#fffadd");
  fill.addColorStop(.18,"#ffbf39");
  fill.addColorStop(.42,"#ff4515ba");
  fill.addColorStop(1,"#dc002600");
  c.fillStyle=fill;c.fillRect(-r,-r,r*2,r*2);
}

// Black cores with incandescent edges. Hold each branch for a few frames.
function arcs(c:Brush,r:number,t:number,count:number){
  c.save();
  c.lineJoin="round";
  const seed=Math.floor(t/86);
  for(let i=0;i<count;i++){
    c.rotate(tau/count+noise(i+seed)*.28);
    c.beginPath();c.moveTo(r*.22,0);
    for(let j=1;j<=9;j++){
      const x=r*(.22+j*.097),y=r*.16*noise(seed+i*7+j);
      c.lineTo(x,y);
      if(j===5){
        c.lineTo(x+r*.06,y-r*.14);c.lineTo(x+r*.27,y-r*.25);
        c.moveTo(x,y);
      }
    }
    for(const [j,color] of ["#ff002c46","#ff132c","#ffab71","#170516"].entries()){
      c.strokeStyle=color;c.lineWidth=Math.max(1,r*[.079,.038,.021,.014][j]);c.stroke();
    }
  }
  c.restore();
}

function shock(c:Brush,r:number,u:number){
  const wave=ease(u);
  c.save();
  c.globalAlpha=1-u;
  c.scale(1,.33);
  glare(c,r*(1.4-u));
  for(let i=0;i<3;i++){
    const radius=r*(.24+ease((u-i*.08)*1.35)*(1.42-i*.18));
    c.beginPath();c.arc(0,0,radius,0,tau);
    c.strokeStyle=["#ff3652","#ffac39","#fffde3"][i];
    c.lineWidth=r*(.012+.11*(1-u)**4);c.stroke();
  }
  c.restore();
  c.save();
  c.globalAlpha=1-u*u;
  for(let i=0;i<56;i++){
    const angle=i*2.4, speed=.55+Math.abs(noise(i));
    const x=Math.cos(angle)*speed*wave*r;
    const y=(Math.sin(angle)*wave*.27-speed*u*(1-u)*2.1+u*u*.34)*r;
    c.save();c.translate(x,y);c.rotate(angle+u*8);
    const size=r*(i%4?.018:.057);
    c.beginPath();c.moveTo(-size,0);c.lineTo(0,-size*.62);c.lineTo(size,0);c.lineTo(size*.33,size);
    c.closePath();c.fillStyle=i%4?"#ffbc48":"#311522";c.fill();
    c.strokeStyle="#ff7950";c.lineWidth=1;c.stroke();c.restore();
  }
  c.restore();
}

function slam(c:Brush,fist:HTMLImageElement,size:number,hit:number){
  const appear=ease((hit+1270)/620);
  if(!appear || hit>465)return;
  const drop=clamp((hit+495)/495)**3;
  const pull=ease((hit-145)/320);
  const h=size*(.89+.11*drop);
  const w=h*fist.naturalWidth/fist.naturalHeight;
  c.save();
  c.globalAlpha=appear*(1-pull);
  c.translate(0,-size*((1-drop)*(.34+.92*(1-appear))+pull*.63));
  c.save();c.translate(0,-h*.41);
  glare(c,w*1.02);
  arcs(c,w*.83,hit,9);
  c.restore();
  // Continue the cuff beyond the viewport during the downward strike.
  c.drawImage(fist,0,3,fist.naturalWidth,1,-w*.5,-h*7,w,h*6.006);
  c.drawImage(fist,-w*.5,-h,w,h);
  for(let i=0;i<26;i++){
    const p=(i*.618+drop)%1;
    const x=(i%2?1:-1)*w*(.38+.34*Math.abs(noise(i)));
    c.fillStyle=i%3?"#ff425caa":"#ffe289";
    c.fillRect(x,-h*(1.55-p),1+w*.004,h*(.09+drop*.48));
  }
  c.restore();
}

export function playBajrang(base:HTMLCanvasElement|null,poses:HTMLImageElement[]|undefined,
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
  canvas.className=base.className;canvas.dataset.bajrang="";
  const dpi=Math.min(devicePixelRatio,2);
  canvas.width=box.width*dpi;canvas.height=box.height*dpi;c.scale(dpi,dpi);
  field.appendChild(canvas);
  const [rise,fist]=poses;
  const unit=source.closest("button");
  unit?.setAttribute("data-rushing","true");
  const sx=a.left+a.width/2-box.left, sy=a.bottom-box.top;
  const tx=b.left+b.width/2-box.left,ty=b.top+b.height*.45-box.top;
  const dir=source.dataset.side==="rival"?-1:1;
  const height=Math.min(a.height*1.09,sy*.83,box.width*.56);
  const width=height*rise.naturalWidth/rise.naturalHeight;
  // On wide stages, swing in from midfield to give the fist more room above the back row.
  const side=tx/box.width-.5;
  const tilt=side*1.23+Math.sign(side)*.68*clamp(box.width/box.height-1)*clamp(1.4-ty/box.height*2);
  const size=Math.min(b.height*1.32,box.width*.52,ty*(.99+.22*Math.abs(tilt)));
  const start=performance.now();
  let frame=0,recoil:Animation|undefined;
  const stop=()=>{
    cancelAnimationFrame(frame);canvas.remove();recoil?.cancel();
    unit?.removeAttribute("data-rushing");
    window.removeEventListener("resize",stop);
  };
  window.addEventListener("resize",stop);
  const draw=(now:number)=>{
    const t=strikeTime(now-start,BAJRANG_CONTACT,windowMs),hit=t-BAJRANG_CONTACT;
    if(hit>=820 || !canvas.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    const lift=ease(t/790)*(1-clamp((hit-60)/490)**2);
    const x=Math.max(width*.52,Math.min(box.width-width*.52,sx+dir*lift*height*.14));
    const y=sy-height-Math.min(sy-height-6,height*.4)*lift;
    c.save();
    c.globalAlpha=clamp(t/320)*(1-clamp(hit/610));
    const sky=c.createLinearGradient(0,0,0,box.height);
    sky.addColorStop(0,"#190212e3");sky.addColorStop(.55,"#5608129c");sky.addColorStop(1,"#120611b5");
    c.fillStyle=sky;c.fillRect(0,0,box.width,box.height);c.restore();
    if(hit<550){
      c.save();c.translate(x,y);c.scale(dir,1);
      c.save();c.translate(0,height*.48);glare(c,height*.75);c.restore();
      c.drawImage(rise,-width/2,0,width,height);
      c.translate(-width*.17,height*.054);
      arcs(c,height*.21,t,6);
      c.globalCompositeOperation="lighter";glare(c,height*.09);c.restore();
    }else unit?.removeAttribute("data-rushing");
    c.save();c.translate(tx,ty);c.rotate(-tilt);
    slam(c,fist,size,hit);
    if(hit>=0){
      recoil??=target.animate([{filter:"brightness(2.8)"},{transform:"translateY(18px)",offset:.2},
        {transform:"translateY(-5px)",offset:.61},{transform:"none"}],{duration:440});
      const u=hit/820;
      c.globalAlpha=1-clamp(u*2);
      arcs(c,size*(critical?1.1:.87),t,12);
      c.globalCompositeOperation="lighter";glare(c,size*(1-u)*.65);
      c.scale(1,.055);glare(c,size*2*(1-u));
    }
    c.restore();
    if(hit>=0){
      c.save();c.translate(tx,b.bottom-box.top);
      shock(c,size*(critical?1.15:1),hit/820);c.restore();
    }
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
