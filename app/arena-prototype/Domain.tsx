import { useEffect, useRef, type CSSProperties } from "react";
import s from "./arena.module.css";
export type DomainName = "infinite_void" | "malevolent_shrine";
export function domainName(name?:string):DomainName|undefined {
  const key=name?.trim().toLowerCase();
  if(key==="infinite_void" || key==="malevolent_shrine") return key;
}
const tau=2*Math.PI;
const {sin,cos}=Math;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function Domain({name,actor,background}:{name:DomainName;actor?:string;background?:string}) {
  const sky=useRef<HTMLCanvasElement>(null);
  const front=useRef<HTMLCanvasElement>(null);
  const shrine=name==="malevolent_shrine";
  useEffect(()=>{
    const back=sky.current, top=front.current;
    const c=back?.getContext("2d"), f=top?.getContext("2d");
    if(!back || !top || !c || !f) return;
    const caster=back.parentElement?.parentElement?.querySelector('[data-fighter="'+actor+'"]');
    if(caster){
      const rect=caster.getBoundingClientRect(), stage=back.getBoundingClientRect();
      back.parentElement?.style.setProperty("--cx",rect.left+rect.width/2-stage.left+"px");
      back.parentElement?.style.setProperty("--cy",rect.top+rect.height/2-stage.top+"px");
    }
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    let frame=0, last=-100, w=0,h=0, foregroundDone=false;
    const start=performance.now();
    function resize(){
      const ratio=Math.min(1.4,devicePixelRatio);
      w=back!.clientWidth;h=back!.clientHeight;
      for(const layer of [back!,top!]){
        layer.width=Math.round(w*ratio);
        layer.height=Math.round(h*ratio);
        layer.getContext("2d")!.scale(ratio,ratio);
      }
    }
    const observer=new ResizeObserver(resize);
    observer.observe(back);
    resize();
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw);
      const t=(now-start)/1000;
      if(now-last<(t<2?15:32) || !w || !h)return;
      last=now;
      const size=Math.min(w,h);
      const burst=clamp((t-.22)/1.55);
      c.clearRect(0,0,w,h);
      c.save();
      c.globalCompositeOperation="lighter";
      // Concentric ripples in the reflected light, receding towards the horizon.
      for(let i=0;i<12;i++){
        const u=(t*.12+i/12)%1;
        c.strokeStyle=shrine?"#ff593b":"#80dcff";
        c.globalAlpha=.34*sin(u*Math.PI);
        c.lineWidth=.5+1.2*u;
        c.beginPath();
        c.ellipse(w*.5,h*(.44+.41*u*u),w*(.05+.6*u*u),h*(.005+.072*u*u),0,0,tau);
        c.stroke();
      }
      if(!shrine) {
        c.save();
        c.translate(w*.5,h*.172);
        // Keep the orbit registered to the painted event horizon at every crop.
        c.scale(Math.max(w,h*1.2)/510,h*.74/287);
        c.rotate(-.145);
        for(let i=0;i<60;i++){
          const a=t*(.34+(i%9)*.092)+i*2.4;
          const r=48+i*2.7;
          c.globalAlpha=.32+.23*sin(i+t*2);
          c.strokeStyle=i%3?"#8cdcff":"#bf86ff";
          c.lineWidth=.3+(i%4)*.13;
          c.beginPath();
          c.ellipse(0,0,r,i%5===0?48+i*.38:r*.124,0,a,a+.14+.52*(i%7)/7);
          c.stroke();
        }
        c.restore();
      }
      for(let i=0;i<155;i++){
        const u=(i*.618+t*(.041+.013*(i%7)))%1;
        const angle=i*1.738+t*.058;
        const x=shrine?w*((i*.381+.03*sin(i+t*1.1)+1)%1):w*(.5+cos(angle)*u*u);
        const y=shrine?h*(1-u):h*(.172+sin(angle)*u*u);
        const r=(i%4+1)*.42;
        c.globalAlpha=sin(Math.PI*u)*(.7+.28*sin(i+t*4));
        c.strokeStyle=shrine?(i%3?"#ff5822":"#ffcd6e"):(i%3?"#aaf6ff":"#c1a2ff");
        c.lineWidth=r;
        c.beginPath();c.moveTo(x,y);
        if(shrine)c.lineTo(x+r*sin(t+i),y+r*3);
        else c.lineTo(x+r*cos(angle)*3,y+r*sin(angle)*3);
        c.stroke();
      }
      c.restore();
      // Foreground is transient so it never obscures a move or target menu.
      if(foregroundDone)return;
      f.clearRect(0,0,w,h);
      if(burst===1){foregroundDone=true;return}
      if(burst===0)return;
      f.save();
      f.globalCompositeOperation="lighter";
      f.translate(w/2,h*(shrine ? .26 : .172));
      for(let i=0;i<(shrine?14:145);i++){
        const u=clamp((burst-(i%11)*.045)*2);
        if(u===0 || u===1)continue;
        f.save();
        f.globalAlpha=sin(Math.PI*u);
        if(shrine){
          f.translate(w*.46*sin(i*42),h*(.16+.45*cos(i*15)));
          f.rotate((i%2?1:-1)*(.38+(i%4)*.18));
          const length=Math.max(w,h)*Math.min(1,u*4);
          const g=f.createLinearGradient(-length,0,length,0);
          g.addColorStop(0,"#ff001100");g.addColorStop(.5,"#ff1616");g.addColorStop(1,"#ff001100");
          f.fillStyle=g;
          const edge=size*.014*(1-u);
          f.beginPath();f.moveTo(-length,0);f.lineTo(0,-edge);f.lineTo(length,0);f.lineTo(0,edge);f.fill();
          f.strokeStyle="#fff8e3";f.lineWidth=1.5;
          f.beginPath();f.moveTo(-length*.85,0);f.lineTo(length*.85,0);f.stroke();
        }else{
          f.rotate(i*2.4);
          const ray=size*.13+u*u*Math.hypot(w,h)*.72;
          f.strokeStyle=i%3?"#70dfff":"#ac87ff";
          f.lineWidth=.55+u*(i%4);
          f.beginPath();f.moveTo(ray,0);f.lineTo(ray*(1.13+u*.52),0);f.stroke();
        }
        f.restore();
      }
      f.restore();
    };
    function updateMotion(){
      cancelAnimationFrame(frame);
      if(!motion.matches)frame=requestAnimationFrame(draw);
      else resize();
    }
    updateMotion();
    motion.addEventListener("change",updateMotion);
    return ()=>{
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change",updateMotion);
    };
  },[shrine,actor]);
  return <>
    <div aria-hidden className={s.domain} style={{
      "--scenery":"url("+(background||"/arena-prototype/"+(shrine?"shrine":"void")+".webp")+")"
    } as CSSProperties}>
      <canvas ref={sky}/>
    </div>
    <canvas ref={front} aria-hidden className={s.domainBurst}/>
  </>;
}
