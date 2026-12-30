import type { DomainName } from "./Domain";

export const REVEAL_MS=1150;
const unit=(v:number)=>Math.min(1,Math.max(0,v));
const tau=Math.PI*2;

export function playSeal(base:HTMLCanvasElement|null, art:HTMLImageElement|undefined, name:DomainName){
  const scene=base?.closest("section");
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  if(!scene || !art?.naturalWidth || motion.matches)return;
  const layer=document.createElement("canvas");
  const c=layer.getContext("2d");
  if(!c)return;
  layer.dataset.seal=name;
  layer.setAttribute("aria-hidden","true");
  layer.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5";
  scene.append(layer);
  const red=name==="malevolent_shrine";
  const color=red?"#ff3216":"#43ceff";
  const start=performance.now();
  let frame=0;
  const stop=()=>{cancelAnimationFrame(frame);layer.remove()};
  const draw=(now:number)=>{
    const t=unit((now-start)/REVEAL_MS);
    const exit=unit((now-start-REVEAL_MS)/460);
    if(exit===1 || motion.matches)return stop();
    const w=layer.clientWidth,h=layer.clientHeight;
    const ratio=Math.min(devicePixelRatio,1.5);
    if(layer.width!==Math.round(w*ratio)||layer.height!==Math.round(h*ratio)){
      layer.width=Math.round(w*ratio);layer.height=Math.round(h*ratio);
      c.setTransform(ratio,0,0,ratio,0,0);
    }
    frame=requestAnimationFrame(draw);
    if(!w || !h)return;
    const d=Math.hypot(w,h);
    const zoom=1+.12*t+.34*exit;
    const size=Math.min(h*1.17,w*1.62)*zoom;
    const x=w/2,y=h*.44;
    const top=y-size*.37;
    const flare=(cx:number,cy:number,r:number,tint:string)=>{
      const halo=c.createRadialGradient(cx,cy,0,cx,cy,r);
      halo.addColorStop(0,"white");halo.addColorStop(.18,tint);halo.addColorStop(1,tint+"00");
      c.fillStyle=halo;c.fillRect(cx-r,cy-r,r*2,r*2);
    };
    c.clearRect(0,0,w,h);
    layer.style.opacity=String(unit(t*7)*(1-exit**2));
    c.save();
    // Open a diagonal panel, then let the field break through the seal.
    c.translate(x,y);
    c.rotate(red?.09:-.09);
    const gap=h*(.04+.72*(1-(1-unit(t*3))**3));
    c.beginPath();c.rect(-d,-gap,d*2,2*gap);c.clip();
    c.rotate(red?-.09:.09);
    c.fillStyle=red?"#100006":"#020419";c.fillRect(-w,-h,w*2,h*2);
    flare(0,0,size*.75,color);
    c.save();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<135;i++){
      const a=i*2.4+t*.24;
      const u=(i*.618+2-t*(.6+i%4*.11))%1;
      c.strokeStyle=i%3?color:red?"#ffc581":"#bb91ff";
      c.globalAlpha=Math.sin(u*Math.PI);
      c.lineWidth=.6+i%3;
      c.beginPath();
      if(red){
        const px=w*(Math.sin(i*73)*.54);
        c.moveTo(px,h*(u-.48));c.lineTo(px-4,h*(u-.48)+i%16);
      }else{
        const r=d*u*u;
        c.arc(0,0,r,a,a+.035+t*t*.21);
      }
      c.stroke();
    }
    c.restore();
    c.translate(-x,-y);
    c.drawImage(art,x-size/2,top,size,size);
    // Fade the cutout into the deep shadow below the hands on tall screens.
    const shade=c.createLinearGradient(0,top+size*.71,0,top+size);
    shade.addColorStop(0,"#05010c00");shade.addColorStop(1,"#05010c");
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    c.globalCompositeOperation="lighter";
    const eyeY=top+size*(red?.191:.26);
    for(const side of [-1,1]){
      const eyeX=x+side*size*(red?.058:.072);
      c.globalAlpha=unit((t-.21)*5)*(.65+.3*Math.sin(t*9));
      flare(eyeX,eyeY,size*.047,color);
      c.save();c.translate(eyeX,eyeY);c.scale(1,.013);flare(0,0,size*.26,color);c.restore();
    }
    for(let i=0;i<6;i++){
      const u=unit((t-.4-i*.075)*5);
      c.save();
      c.translate(x,y);
      c.rotate((i%2?1:-1)*(.38+i*.09));
      c.globalAlpha=Math.sin(u*Math.PI);
      c.strokeStyle=color;c.lineWidth=3;
      c.beginPath();
      if(red){c.moveTo(-d,0);c.lineTo(d*(2*u-1),0)}
      else c.ellipse(0,0,size*(.85-.8*u),size*(.27-.25*u),0,0,tau);
      c.stroke();c.restore();
    }
    c.globalAlpha=unit((t-.65)*3);
    flare(x,y,size*(.012+.12*t**9)+exit*d,color);
    c.restore();
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
