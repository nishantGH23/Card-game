import { strikeTime } from "./strikeTime";
type Brush = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp = (v:number) => Math.max(0, Math.min(1,v));
const smooth = (v:number) => clamp(v)**2 * (3 - 2*clamp(v));
const lerp = (a:number,b:number,t:number) => a+(b-a)*t;
export const CONTACT_MS = 1520;
const WINDUP = 1020;
const END = CONTACT_MS + 810;
export function loadPoses(paths:string[]) {
  return paths.map(path=>{
    const image = new Image();
    image.src = path;
    return image;
  });
}
function glow(c:Brush, radius:number, colors:string[]) {
  const gradient = c.createRadialGradient(0,0,0,0,0,radius);
  colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
  c.fillStyle=gradient;
  c.fillRect(-radius,-radius,radius*2,radius*2);
}
// Project spinning meridians tilted around three different axes.
function sphere(c:Brush, radius:number, time:number, power:number) {
  c.save();
  c.scale(radius,radius);
  c.globalCompositeOperation="lighter";
  glow(c,3.8,["#89faff","#008dff8a","#003cff29","#001cff00"]);
  c.globalCompositeOperation="source-over";
  glow(c,1.03,["#fff","#a5ffff","#0daaf1","#0054dc","#74ffff","#00aaff00"]);
  c.globalCompositeOperation="lighter";
  for(let i=0;i<20;i++) {
    c.save();
    c.rotate(i*2.4+time*.004*(i%2?1:-1));
    const phase = time*.014+i*1.7;
    c.beginPath();
    c.ellipse(0,0,.74+(i%5)*.08,.18+.56*Math.abs(Math.sin(i+time*.005)),0,phase,phase+4);
    c.lineWidth=.018+(i%3)*.016;
    c.strokeStyle=i%3?"#91faff9a":"#ffffffea";
    c.stroke();
    c.restore();
  }
  glow(c,.68,["#ffffff","#b7ffff99","#43dfff00"]);
  c.lineWidth=.032;
  for(let i=0;i<36;i++) {
    const u=(time*.0019+i*.618)%1;
    const r=1+(1-u)**2*(2.5-power);
    c.rotate(1.73);
    c.beginPath();
    c.arc(0,0,r,u*5,u*5+.03+u*u*.9);
    c.strokeStyle="rgba(110,235,255,"+Math.sin(u*Math.PI)+")";
    c.stroke();
  }
  c.restore();
}
function impact(c:Brush,r:number,t:number,critical:boolean) {
  c.save();
  c.scale(r,r);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=1-t;
  const wave=1-(1-t)**4;
  glow(c,3+wave*4,["#ffffff","#39deffbc","#004fff55","#001aff00"]);
  for(let i=0;i<3;i++){
    c.beginPath();
    c.ellipse(0,0,.5+wave*(3+i),.6+wave*(1+i),i*1.9,0,TAU);
    c.strokeStyle=i===1?"#54bfff":"#baffff";
    c.lineWidth=.025+.15*(1-t)**4;
    c.stroke();
  }
  for(let i=0;i<80;i++) {
    c.rotate(2.4);
    const tip=(1+wave*(2+4*Math.sin(57*i)**2));
    const tail=tip-(.4+(i%9)*.45)*(1-t)**2;
    c.fillStyle=critical && i%4===0?"#ffcb63":i%3?"#7ef4ff":"#fff";
    c.beginPath();
    c.moveTo(tail,0);
    c.lineTo(tip,.035);
    c.lineTo(tip+.3*(1-t),0);
    c.lineTo(tip,-.035);
    c.fill();
  }
  c.restore();
}
export function playRasengan(base:HTMLCanvasElement|null, poses:HTMLImageElement[], actor:string, id:string, critical:boolean,windowMs?:number) {
  const field=base?.parentElement;
  if(!field || matchMedia("(prefers-reduced-motion: reduce)").matches ||
     poses.length!==4 || poses.some(img=>!img.naturalWidth)) return;
  const source=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  const target=field.querySelector<HTMLElement>('[data-fighter="'+id+'"]');
  if(!source || !target) return;
  const overlay=document.createElement("canvas");
  const c=overlay.getContext("2d");
  if(!c) return;
  overlay.className=base.className;
  const bounds=base.getBoundingClientRect();
  const {width:w,height:h}=bounds;
  const a=source.getBoundingClientRect(), b=target.getBoundingClientRect();
  if(!w || !h || !a.height || !b.height) return;
  const dpi=Math.min(devicePixelRatio,2);
  overlay.width=w*dpi;
  overlay.height=h*dpi;
  c.scale(dpi,dpi);
  field.appendChild(overlay);
  const unit=source.closest("button");
  unit?.setAttribute("data-rushing","true");
  const startX=a.left-bounds.left+a.width/2, floor=a.bottom-bounds.top;
  const endX=b.left-bounds.left+b.width/2, endY=b.top-bounds.top+b.height*.44;
  const side=startX>endX?1:-1;
  const chargeH=Math.min(a.height*.86,Math.min(startX,w-startX)*2.14);
  const strikeH=Math.min(b.height*.84,w*.46);
  const originY=floor-chargeH*.69;
  // Interpolate the runner's centre, then offset to the leading hand.

  function handX(u:number) {
    const centre=lerp(startX,endX+side*strikeH*.74,u);
    const reach=side*lerp(chargeH*.33,strikeH*.74,smooth(u*2));
    return centre-reach-side*Math.sin(Math.PI*u)*Math.min(w*.08,65);
  }
  const radius=Math.max(12,chargeH*.103);
  const start=performance.now();
  let frame=0;
  let recoil:Animation|undefined;
  function clear() {
    cancelAnimationFrame(frame);
    overlay.remove();
    unit?.removeAttribute("data-rushing");
    recoil?.cancel();
  }
  const draw = (time:number) => {
    const ms=strikeTime(time-start,CONTACT_MS,windowMs);
    if(ms>=END || !overlay.isConnected) { clear(); return; }
    frame=requestAnimationFrame(draw);
    const hit=ms-CONTACT_MS;
    const charge=smooth(ms/900), dash=smooth((ms-WINDUP)/500);
    const back=smooth((hit-210)/600);
    const arc=Math.sin(Math.PI*dash);
    const power=charge*(1-smooth(hit/290));
    const x=handX(dash);
    const y=lerp(originY,endY,dash) - h*.055*arc;
    const r=radius*(.16+.84*charge)*(1+.035*Math.sin(ms*.04)+.8*smooth(hit/100));
    c.clearRect(0,0,w,h);
    c.save();
    c.fillStyle="rgba(0,9,37,"+(.44*charge*(1-smooth(hit/530)))+")";
    c.fillRect(0,0,w,h);
    const pose=back>0?3:dash>.94?2:dash>0?1:0;
    const img=poses[pose];
    const dir=side;
    const space=dir===1?w-x:x;
    const size=pose===3?lerp(strikeH,chargeH,back)*.77:
      Math.min(lerp(chargeH,strikeH,dash),space/[.78,1.25,1.41][pose]);
    const width=size*img.naturalWidth/img.naturalHeight;
    // Each drawing has its own palm socket. The recovery pose pivots at the feet.
    const px=pose===3?lerp(endX+side*strikeH*.52,startX,back):x+dir*(width*.5-size*[.11,.08,-.08][pose]);
    const py=pose===3?lerp(endY+strikeH*.74,floor,back)-Math.sin(back*Math.PI)*h*.2:
      y+size*[.69,.77,.71][pose];
    c.save();
    c.translate(px,lerp(floor,endY+strikeH*.74,dash*(1-back)));
    c.scale(size*.6,size*.085);
    glow(c,1,["#060615d9","#04204499","#009aff00"]);
    c.restore();
    if(dash>0 && hit<300) {
      c.save();
      c.globalCompositeOperation="lighter";
      c.globalAlpha=1-smooth(hit/300);
      for(let i=0;i<22;i++) {
        const offset=Math.sin(i*9)*radius*1.3;
        c.beginPath();
        for(let j=0;j<=20;j++) {
          const u=lerp(Math.max(0,dash-.7),dash,j/20);
          const bend=Math.sin(Math.PI*u);
          const spread=offset*(1-u);
          c.lineTo(handX(u)+spread,
            lerp(originY,endY,u)-h*.055*bend+spread*Math.cos(i+u*12));
        }
        c.strokeStyle=i%3?"#057cff35":"#75eeff70";
        c.lineWidth=i%4+1;
        c.stroke();
      }
      c.restore();
    }
    c.save();
    c.translate(px,py);
    c.scale(dir,1);
    c.drawImage(img,-width/2,-size,width,size);
    c.restore();
    c.translate(x,y);
    if(power>0) {
      c.globalAlpha=power;
      sphere(c,r,ms,power);
      c.globalAlpha=1;
    }
    if(hit>=0 && hit<660) {
      if(!recoil) recoil=target.animate([
        {transform:"none",filter:"brightness(3)"},
        {transform:"translate("+(-side*18)+"px,-9px) rotate("+(-side*6)+"deg)",offset:.23},
        {transform:"none"}
      ],{duration:390,easing:"ease-out"});
      impact(c,radius,hit/660,critical);
    }
    c.restore();
  }
  frame=requestAnimationFrame(draw);
  return clear;
}
