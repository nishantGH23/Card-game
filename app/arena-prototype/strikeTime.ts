// Fit the windup and flight to a server hit, keeping recoil at its natural speed.
export function strikeTime(elapsed:number,contact:number,windowMs=contact){
  const t=Math.max(0,elapsed);
  return t>=windowMs ? contact+t-windowMs : t*contact/windowMs;
}
