import { strikeTime } from "./strikeTime";
type Brush = CanvasRenderingContext2D;
const RELEASE = 1320;
export const FUGA_CONTACT = RELEASE+470;
const TAU = Math.PI*2;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const noise=(n:number)=>Math.sin(41.37*n+1)**2;

function glow(c:Brush,x:number,y:number,r:number,color:string) {
  if(r<=0)return;
  const fill=c.createRadialGradient(x,y,0,x,y,r);
  fill.addColorStop(0,color);
  fill.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=fill;
  c.fillRect(x-r,y-r,2*r,2*r);
}

// Stroke the same path from the red outer flame down to the white core.
function ember(c:Brush,width:number) {
  for(const [i,color] of ["#ff2e0050","#ff5500","#ffcb38","#fffbd9"].entries()){
    c.strokeStyle=color;
    c.lineWidth=width*[3,1,.55,.23][i];
    c.stroke();
  }
}

function bow(c:Brush,t:number) {
  const draw=clamp(t/940), snap=clamp((t-RELEASE)/110);
  c.save();
  c.globalAlpha=clamp(t/230)*(1-snap);
  glow(c,.29,0,.39,"#ff3400b0");
  c.beginPath();
  for(const side of [-1,1]){
    c.moveTo(.29,0);
    c.bezierCurveTo(.32,side*.14,.18,side*.18,.15,side*.32);
    c.lineTo(.20*(1-draw)+snap*.29,0);
  }
  ember(c,.009);
  for(let i=0;i<58;i++){
    const u=(noise(i)+t/630)%1, side=i%2?1:-1;
    const x=.29-.14*u*u, y=side*u*.32;
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x-.035,y+side*.016,x-.014-.085*noise(i+3),y+side*.065);
    c.lineTo(x-.012,y);
    c.fillStyle=i%3?"#ff5600ae":"#ffe383";
    c.fill();
  }
  c.restore();
}

function arrow(c:Brush,t:number) {
  c.save();
  const power=clamp(t/900);
  c.scale(.18+.82*power,.5+.5*power);
  glow(c,-.09,0,.18,"#ff6400ed");
  for(let j=0;j<8;j++){
    c.beginPath();c.moveTo(0,0);
    for(let i=1;i<=26;i++){
      const u=i/26;
      c.lineTo(-u*.47,Math.sin(u*13+t*.019+j*5)*(.018+.022*noise(i+j))*Math.sin(u*Math.PI));
    }
    c.lineWidth=.005;
    c.strokeStyle=j%2?"#ff4b00":"#ffbf4b";
    c.stroke();
  }
  c.beginPath();c.moveTo(-.45,0);c.lineTo(0,0);
  for(const side of [-1,1]){
    c.moveTo(0,0);c.lineTo(-.12,.044*side);c.lineTo(-.08,0);
    c.moveTo(-.36,0);c.lineTo(-.44,.026*side);
  }
  ember(c,.017);
  c.restore();
}

function detonate(c:Brush,u:number,ground:number,critical:boolean){
  const wave=1-(1-u)**4;
  c.save();
  c.globalAlpha=1-u*u;
  c.beginPath();
  c.ellipse(0,ground,wave*1.18,wave*.17,0,0,TAU);
  ember(c,.025*(1-u));
  glow(c,0,0,1.35,"#ff2d00ea");
  // Jets billow out from the point of contact and lift off the floor.
  for(let i=0;i<40;i++){
    const x=(noise(i)-.5)*wave, y=ground-(1.5*noise(i+2)+.08)*wave;
    const r=(.10+.23*noise(i+7))*(1-u);
    glow(c,x,y,r*1.7,"#cf1700da");
    glow(c,x,y,r,"#ff9100");
  }
  c.globalCompositeOperation="lighter";
  glow(c,0,-.25*u,.87*(1-u),"#ffce40");
  glow(c,0,0,.58*(1-u),"#fffce7");
  for(let i=0;i<78;i++){
    const angle=i*2.4, radius=(.25+noise(i)*1.02)*wave;
    const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius-.34*u+.42*u*u;
    c.beginPath();c.moveTo(x,y);
    c.lineTo(x*(.72+.27*wave),y*(.72+.27*wave)+.046*u);
    c.lineWidth=.004+.007*noise(i+6);
    c.strokeStyle=i%3?"#ff6a0b":"#fff4ae";
    c.stroke();
  }
  c.scale(1,.035);
  glow(c,0,0,(critical?3:1.9)*(1-u)**3,"#fff3c2");
  c.restore();
}

export function playFuga(base:HTMLCanvasElement|null,pose:HTMLImageElement|undefined,
  actor:string,id:string,critical:boolean,windowMs?:number) {
  const field=base?.parentElement;
  if(!field || !pose?.naturalWidth || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const source=field.querySelector<HTMLElement>('[data-fighter="'+actor+'"]');
  const target=field.querySelector<HTMLElement>('[data-fighter="'+id+'"]');
  if(!source || !target)return;
  const box=base.getBoundingClientRect(), a=source.getBoundingClientRect(), b=target.getBoundingClientRect();
  if(!box.width || !box.height || !a.height || !b.height)return;
  const overlay=document.createElement("canvas"), c=overlay.getContext("2d");
  if(!c)return;
  overlay.className=base.className;
  overlay.dataset.fuga="";
  const dpi=Math.min(devicePixelRatio,2);
  overlay.width=box.width*dpi; overlay.height=box.height*dpi;
  c.scale(dpi,dpi);
  field.appendChild(overlay);
  const unit=source.closest("button");
  unit?.setAttribute("data-rushing","true");
  const dir=b.left>a.left?1:-1, size=a.height;
  const x=a.left+a.width/2-box.left, y=a.top+.14*size-box.top;
  const dx=dir*(b.left+b.width/2-box.left-x)/size, dy=(b.top+.46*b.height-box.top-y)/size;
  // Start along the drawn shaft, then bend towards the target's torso.
  const bend=Math.min(.32,dx*.38);
  const point=(p:number)=>({
    x:.44*(1-p)**2+2*p*(1-p)*(.44+bend)+dx*p*p,
    y:dy*p*p,
  });
  const start=performance.now();
  let frame=0, recoil:Animation|undefined;
  function stop(){
    cancelAnimationFrame(frame);
    unit?.removeAttribute("data-rushing");
    recoil?.cancel();
    overlay.remove();
  }
  const draw=(now:number)=>{
    const t=strikeTime(now-start,FUGA_CONTACT,windowMs), hit=t-FUGA_CONTACT;
    if(hit>=810 || !overlay.isConnected)return stop();
    frame=requestAnimationFrame(draw);
    c.clearRect(0,0,box.width,box.height);
    c.save();
    c.fillStyle="rgba(18,3,7,"+.59*clamp(t/420)*(1-clamp(hit/480))+")";
    c.fillRect(0,0,box.width,box.height);
    c.translate(x,y);c.scale(dir*size,size);
    if(hit<0){
      glow(c,0,.24,.64,"#ff430079");
      c.drawImage(pose,-.17,-.14,pose.naturalWidth/pose.naturalHeight,1);
      bow(c,t);
      for(let i=0;i<48;i++){
        const v=(noise(i)+t/880)%1;
        const px=.2+Math.cos(i*2.4+v)*.56*(1-v),py=Math.sin(i*2.4+v)*.5*(1-v);
        glow(c,px,py,.012,"#ff9b21");
      }
    }else if(!recoil){
      unit?.removeAttribute("data-rushing");
      recoil=target.animate([{filter:"brightness(3)"},{transform:"translateX("+dir*18+"px)",offset:.24},
        {transform:"translateX("+(-dir*4)+"px)",offset:.55},{transform:"none"}],{duration:410});
    }
    const flight=clamp((t-RELEASE)/(FUGA_CONTACT-RELEASE)), tip=point(flight);
    if(flight>0 && hit<300){
      c.beginPath();
      for(let i=0;i<=40;i++){
        const p=point(flight*(1-(1-clamp(hit/300))*i/40));
        c.lineTo(p.x,p.y);
      }
      ember(c,.032*(1-clamp(hit/300)));
    }
    c.translate(tip.x,tip.y);
    if(hit<0){
      // Keep the tail on the flight path even for steep shots on portrait screens.
      const tail=point(Math.max(0,flight-.16));
      c.rotate(Math.atan2(tip.y-tail.y,tip.x-tail.x+.44*(1-clamp(flight/.16))));
      arrow(c,t);
    }else{
      const scale=b.height/size*(critical?1.15:1);
      c.scale(scale,scale);
      detonate(c,hit/810,.54*b.height/size/scale,critical);
    }
    c.restore();
  };
  frame=requestAnimationFrame(draw);
  return stop;
}
