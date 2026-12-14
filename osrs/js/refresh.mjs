// Shared browser-local preference for both calculators.
export const REFRESH_KEY='kebabserver-ge:refresh-seconds';
export const INTERVALS=[15,30,60,120,300,0];
export const DEFAULT_INTERVAL=30;
export const MANUAL_COOLDOWN_MS=15000;
export function normalizeInterval(value){
 if(value===null||value===undefined||value==='')return DEFAULT_INTERVAL;
 const n=Number(value);return INTERVALS.includes(n)?n:DEFAULT_INTERVAL;
}
export function autoDue(seconds,lastAttempt,now,busy,hidden){
 return !busy&&!hidden&&seconds>0&&now-lastAttempt>=seconds*1000;
}
export function manualReady(lastAttempt,now,busy){
 return !busy&&now-lastAttempt>=MANUAL_COOLDOWN_MS;
}
export function bindRefreshPreference(select,description,onChange){
 let seconds=DEFAULT_INTERVAL;
 try{seconds=normalizeInterval(localStorage.getItem(REFRESH_KEY));}catch{}
 function sync(){select.value=String(seconds);description.textContent=seconds===0?'Manual refresh only after initial load':'Refreshes every '+seconds+' seconds while visible';}
 sync();
 select.addEventListener('change',()=>{seconds=normalizeInterval(select.value);try{localStorage.setItem(REFRESH_KEY,String(seconds));}catch{}sync();onChange();});
 window.addEventListener('storage',e=>{if(e.key===REFRESH_KEY||e.key===null){seconds=normalizeInterval(e.key===null?null:e.newValue);sync();onChange();}});
 return ()=>seconds;
}
