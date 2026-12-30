import { useEffect, useRef } from "react";

type Phase = "summon" | "waiting" | "repeat";
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const tau=Math.PI*2;

// Preserve the fighter's silhouette and lighting under a translucent ice glaze.
function freeze(image:HTMLImageElement){
  const ice=document.createElement("canvas");
  ice.height=Math.min(720,image.naturalHeight);
  ice.width=Math.round(ice.height*image.naturalWidth/image.naturalHeight);
  const c=ice.getContext("2d")!;
  c.drawImage(image,0,0,ice.width,ice.height);
  c.globalCompositeOperation="source-atop";
  const glaze=c.createLinearGradient(0,0,ice.width,ice.height);
  glaze.addColorStop(0,"#acffff65");
  glaze.addColorStop(.4,"#34c8ff99");
  glaze.addColorStop(.8,"#594aff66");
  glaze.addColorStop(1,"#92ffffbf");
  c.fillStyle=glaze;c.fillRect(0,0,ice.width,ice.height);
  for(let i=0;i<22;i++){
    const x=i*.618%1*ice.width,y=i*.373%1*ice.height;
    c.fillStyle=i%2?"#e1ffff45":"#55eeff40";
    c.beginPath();c.moveTo(x,y);c.lineTo(x-85,y+152);c.lineTo(x+60,y+75);c.fill();
  }
  return ice;
}

export function CrystalClone({phase,side,inner,facing}:{
  phase:Phase;side:number;inner:boolean;facing?:"left"|"right"
}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const layer=ref.current;
    const image=layer?.parentElement?.querySelector<HTMLImageElement>("[data-body] img");
    const c=layer?.getContext("2d");
    if(!layer || !image || !c)return;
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    let frame=0,last=-100;
    const start=performance.now();
    let ice:HTMLCanvasElement|undefined;
    const draw=(now:number)=>{
      const reduced=motion.matches;
      const ms=now-start;
      const forming=phase==="summon" && !reduced;
      const t=forming?clamp(ms/1650):1;
      const burst=phase==="repeat"?(reduced?1:clamp(ms/820)):0;
      if(burst===1){c.clearRect(0,0,layer.width,layer.height);return}
      if(!reduced)frame=requestAnimationFrame(draw);
      if(now-last<(t===1 && !burst?42:15) || !image.naturalHeight)return;
      last=now;
      ice??=freeze(image);
      const h=layer.clientHeight/1.6;
      if(!h)return;
      const scale=Math.min(600,h*devicePixelRatio);
      const width=Math.round(scale*2),height=Math.round(scale*1.6);
      if(layer.width!==width || layer.height!==height){
        layer.width=width;layer.height=height;
      }
      c.setTransform(scale,0,0,scale,width/2,scale*1.27);
      c.clearRect(-1,-1.28,2,1.61);
      const spread=1-(1-clamp(t*1.9))**3;
      const direction=(inner && layer.clientWidth/2>window.innerWidth*.24?-1:1)*side;
      if(!burst)layer.dataset.offset=String(direction*.34);
      const x=direction*.34*spread;
      const rise=1-(1-clamp((t-.14)*1.45))**2;
      const flash=Math.sin(Math.PI*t);
      c.save();c.translate(x,-.06);
      c.globalAlpha=1-burst;
      // Two counter-rotating tiers of faceted lotus petals on the ground.
      c.save();c.scale(1,.24);
      const radius=(.20+.25*flash+.36*burst)*spread;
      for(const row of [-1,1]){
        c.save();c.rotate(row*ms*.00048);
        for(let i=0;i<12;i++){
          c.rotate(tau/12);
          c.fillStyle=row===1?"#98fcff75":"#717bff99";
          c.strokeStyle="#bbffff";c.lineWidth=.004;
          c.beginPath();c.moveTo(0,0);c.lineTo(-radius*.14,-radius*.53);
          c.lineTo(0,-radius);c.lineTo(radius*.14,-radius*.53);c.closePath();c.fill();c.stroke();
        }
        c.restore();
      }
      c.restore();
      const size=.86,half=size*ice.width/ice.height/2;
      c.save();
      if((side===1 && facing==="left") || (side===-1 && facing==="right"))c.scale(-1,1);
      c.translate(0,-.016*(1+Math.sin(ms*.0025)));
      c.beginPath();c.rect(-half,-size*rise,half*2,size*rise);c.clip();
      c.globalAlpha=.88*(1-burst);
      c.drawImage(ice,-half,-size,half*2,size);
      c.restore();
      c.globalCompositeOperation="lighter";
      // Snowflake halo and rising frost line.
      c.save();c.translate(0,-.68);c.rotate(ms*.00052);
      c.globalAlpha=(.18+.65*flash)*(1-burst)*spread;
      c.strokeStyle="#83edff";c.lineWidth=.004;
      const r=.22+.16*flash;
      for(let i=0;i<6;i++){
        c.rotate(tau/6);
        c.beginPath();c.moveTo(0,-.14);c.lineTo(0,-r);
        for(const sign of [-1,1]){
          c.moveTo(0,-r*.72);c.lineTo(sign*r*.21,-r*.89);
          c.moveTo(0,-r);c.lineTo(sign*r*.34,-r*.60);
        }
        c.stroke();
      }
      c.restore();
      c.save();c.translate(0,-rise*size);c.scale(1,.27);
      c.globalAlpha=flash;
      const light=c.createRadialGradient(0,0,0,0,0,.42);
      light.addColorStop(0,"#ffffff");light.addColorStop(.35,"#67eeff");light.addColorStop(1,"#1876ff00");
      c.fillStyle=light;c.fillRect(-.42,-.42,.84,.84);c.restore();
      const count=t<1 || burst?62:13;
      for(let i=0;i<count;i++){
        const a=i*2.4, u=(ms*.00058+i*.618)%1;
        const distance=burst?burst*(.38+i%7*.07):(.13+.17*flash);
        c.save();
        c.translate(Math.sin(a)*distance+side*burst*burst*.32,
          burst?-.43+Math.cos(a)*distance+burst*burst*.26:-u);
        c.rotate(a+ms*.002);
        c.globalAlpha=burst?1-burst:Math.sin(Math.PI*u)*(.48+.48*flash);
        const l=(.012+.036*flash+.055*burst)*(1+i%4*.25);
        c.fillStyle=i%3?"#8fedff":"#9683ff";
        c.beginPath();c.moveTo(0,-l);c.lineTo(l*.24,0);c.lineTo(0,l*.64);
        c.lineTo(-l*.24,0);c.closePath();c.fill();
        c.fillStyle="white";c.beginPath();c.moveTo(0,-l);c.lineTo(l*.2,0);c.lineTo(0,l*.64);c.fill();
        c.restore();
      }
      c.restore();
    };
    const refresh=()=>{cancelAnimationFrame(frame);last=-100;frame=requestAnimationFrame(draw)};
    refresh();
    image.addEventListener("load",refresh);
    motion.addEventListener("change",refresh);
    return ()=>{
      cancelAnimationFrame(frame);
      image.removeEventListener("load",refresh);
      motion.removeEventListener("change",refresh);
    };
  },[phase,side,inner,facing]);
  return <canvas ref={ref} data-crystal-clone={phase} aria-hidden
    style={{position:"absolute",pointerEvents:"none",height:"160%",width:"auto",aspectRatio:"5/4",maxWidth:"none",left:"50%",top:"-27%",translate:"-50% 0"}}/>;
}
