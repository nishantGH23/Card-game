import { strikeTime } from "./strikeTime";
type Brush = CanvasRenderingContext2D;
const TAU = Math.PI*2;
const MERGE = 1110;
const FIRE = 1550;
export const PURPLE_CONTACT = 2010;
const clamp = (x:number)=>Math.max(0,Math.min(1,x));
const ease = (x:number)=>clamp(x)**2*(3-2*clamp(x));
function light(c:Brush,r:number,color:string) {
  const fill=c.createRadialGradient(0,0,0,0,0,r);
  fill.addColorStop(0,color);
  fill.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=fill;
  c.fillRect(-r,-r,2*r,2*r);
}
// The dark core keeps the edge visible against the bright sky and the stone floor.
function singularity(c:Brush,r:number,t:number,color:string,dir:number) {
  if(r<.1)return;
  c.save();
  c.scale(r,r);
  c.globalCompositeOperation="lighter";
  light(c,3.4,color+"af");
  c.globalCompositeOperation="source-over";
  const edge=c.createRadialGradient(0,0,0,0,0,1);
  edge.addColorStop(0,"#120322");
  edge.addColorStop(.55,"#270947");
  edge.addColorStop(.88,color);
  edge.addColorStop(1,"#fffaff");
  c.fillStyle=edge;
  c.beginPath();c.arc(0,0,1,0,TAU);c.fill();
  c.globalCompositeOperation="lighter";
  for(let i=0;i<6;i++) {
    c.save();
    c.rotate(dir*t*.002+i*1.05);
    c.beginPath();
    const phase=i+t*.009*dir;
    c.ellipse(0,0,1.15+i*.13,.34+i*.12,0,phase,phase+3.9);
    c.lineWidth=.035;
    c.strokeStyle=i%2?color:"#ffedffbe";
    c.stroke();
    c.restore();
  }
  for(let i=0;i<15;i++) {
    const u=(t*.0015+i*.617)%1;
    c.rotate(1.73);
    c.beginPath();
    c.arc(0,0,2.65-1.55*u,u*3,u*3+.08+u*.45);
    c.lineWidth=.048;
    c.strokeStyle=color;
    c.stroke();
  }
  c.restore();
}
function rupture(c:Brush,r:number,u:number,critical:boolean) {
  c.save();
  const wave=1-(1-u)**4;
  c.scale(r,r);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=1-u;
  light(c,6,"#9620ffde");
  light(c,3*(1-u)+.1,"#ffffff");
  for(let i=0;i<3;i++) {
    c.beginPath();
    c.ellipse(0,0,wave*(3+i),wave*(1.5+i),i*2,0,TAU);
    c.lineWidth=.04+.2*(1-u)**4;
    c.strokeStyle=i===1?"#fb78ff":"#c8aaff";
    c.stroke();
  }
  for(let i=0;i<64;i++){
    c.rotate(2.4);
    const length=wave*(1.4+4*Math.sin(i*37)**2);
    c.beginPath();
    c.moveTo(length*u,0);
    c.lineTo(length,.04);
    c.lineTo(length+.6*(1-u),0);
    c.lineTo(length,-.04);
    c.fillStyle=critical && i%6===0?"#ffe595":i%3?"#bc61ff":"#fff";
    c.fill();
  }
  c.restore();
}
export function playPurple(base:HTMLCanvasElement|null,actor:string,id:string,critical:boolean,windowMs?:number) {
  const field=base?.parentElement;
  if(!field || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const caster=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  const target=field.querySelector<HTMLElement>('[data-fighter="'+id+'"]');
  if(!caster || !target) return;
  const canvas=document.createElement("canvas");
  const c=canvas.getContext("2d");
  if(!c)return;
  const box=base.getBoundingClientRect(), a=caster.getBoundingClientRect(), b=target.getBoundingClientRect();
  const {width:w,height:h}=box;
  if(!a.height || !b.height || !w || !h)return;
  canvas.className=base.className;
  const dpi=Math.min(2,devicePixelRatio);
  canvas.width=w*dpi; canvas.height=h*dpi;
  c.scale(dpi,dpi);
  field.appendChild(canvas);
  const r=Math.min(a.height*.14,w*.088);
  const direction=b.left>a.left?1:-1;
  const handX=a.left-box.left+a.width*(direction===1?.73:.27), handY=a.top-box.top+a.height*.14;
  const sx=handX+direction*1.18*r, sy=Math.max(r*1.7,handY);
  const tx=b.left-box.left+b.width*.5, ty=b.top-box.top+b.height*.44;
  const angle=Math.atan2(ty-sy,tx-sx), length=Math.hypot(tx-sx,ty-sy);
  const start=performance.now();
  let frame=0, recoil:Animation|undefined;
  const cleanup=()=>{
    cancelAnimationFrame(frame);
    recoil?.cancel();
    canvas.remove();
  };
  const draw=(now:number)=>{
    const t=strikeTime(now-start,PURPLE_CONTACT,windowMs), hit=t-PURPLE_CONTACT;
    if(hit>=780 || !canvas.isConnected) {cleanup();return}
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,w,h);
    c.save();
    c.fillStyle="rgba(8,0,31,"+.57*ease(t/400)*(1-ease(hit/740))+")";
    c.fillRect(0,0,w,h);
    const merge=ease((t-520)/(MERGE-520));
    const flight=clamp((t-FIRE)/(PURPLE_CONTACT-FIRE))**1.55;
    const x=sx+(tx-sx)*flight,y=sy+(ty-sy)*flight;
    if(t<FIRE+160) {
      c.save();
      c.globalCompositeOperation="lighter";
      c.globalAlpha=ease(t/320)*(1-ease((t-FIRE)/160));
      for(const side of [-1,1]) {
        const reach=r*1.75*(1-merge)*side;
        const orbX=sx+reach*Math.cos(t*.0035),orbY=sy+reach*Math.sin(t*.0035)*.74;
        const color=t>MERGE?"#c958ff":side===1?"#ff236a":"#239cff";
        c.shadowColor=color;
        c.shadowBlur=8;
        c.strokeStyle=color;
        for(let i=0;i<3;i++){
          const curl=Math.sin(t*.012+i*2)*r*.5;
          c.beginPath();
          c.moveTo(handX,handY);
          c.bezierCurveTo(handX+direction*r*.35,handY+curl,orbX-direction*r*.5,orbY-curl,orbX,orbY);
          c.lineWidth=i===0?1.8:.7;
          c.stroke();
        }
      }
      c.translate(handX,handY);
      light(c,r*.54,"#ac57ff");
      light(c,r*.22,"#ffffff");
      c.restore();
    }
    if(t<MERGE) {
      const turn=t*.0035;
      const separation=r*1.75*(1-merge);
      for(const side of [-1,1]){
        c.save();
        c.translate(sx+side*separation*Math.cos(turn),sy+side*separation*Math.sin(turn)*.74);
        singularity(c,r*.52*ease(t/380)*(1-merge*.55),t,side===1?"#ff114d":"#008aff",side);
        c.restore();
      }
    }
    if(t>MERGE-160) {
      c.save();
      c.translate(x,y);
      c.globalCompositeOperation="lighter";
      const flare=1-clamp(Math.abs(t-MERGE)/270);
      if(flare>0) {
        c.save();c.scale(6,.11);light(c,r*flare,"#ffcaff");c.restore();
      }
      if(t>FIRE) {
        c.save();
        c.rotate(angle);
        const tail=length*flight*(1-ease(hit/380));
        if(tail>0){
          const stream=c.createLinearGradient(-tail,0,0,0);
          stream.addColorStop(0,"#5700ff00");
          stream.addColorStop(.65,"#881cffbb");
          stream.addColorStop(1,"#efaaff");
          c.fillStyle=stream;
          for(const width of [1,.5,.12]){
            c.beginPath();c.moveTo(-tail,0);c.lineTo(0,-r*width);
            c.lineTo(0,r*width);c.fill();
          }
          for(let i=0;i<9;i++){
            c.beginPath();
            for(let j=0;j<=30;j++){
              const u=j/30;
              c.lineTo(-tail*u,r*(1-u)*Math.sin(i*4+t*.017+u*11)*(1+.18*Math.sin(j*15+i+t*.02)));
            }
            c.strokeStyle=i%2?"#ae66ff":"#ffccff99";c.lineWidth=1.4;c.stroke();
          }
        }
        c.restore();
      }
      const size=r*ease((t-MERGE+160)/350)*(1+.28*flight)*(1-ease(hit/200));
      singularity(c,size,t,"#ab28ff",1);
      if(hit>=0){
        if(!recoil) recoil=target.animate([
          {filter:"brightness(2.4)"},
          {transform:"translate("+Math.cos(angle)*19+"px,"+Math.sin(angle)*19+"px)",offset:.23},
          {transform:"none"}
        ],{duration:430,easing:"ease-out"});
        rupture(c,r,hit/780,critical);
      }
      c.restore();
    }
    c.restore();
  };
  frame=requestAnimationFrame(draw);
  return cleanup;
}
