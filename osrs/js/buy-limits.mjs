// Personal, manually recorded GE cooldowns. No connection to the player's game account.
export const LIMIT_KEY='kebabserver-ge:buy-limit-expiries-v1';
export const FOUR_HOURS=240*60*1000;
export function decodeLimits(raw,now=Date.now()){
 const result=new Map();
 try{const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){
 for(const [id,expiry] of Object.entries(parsed))if(/^\d+$/.test(id)&&Number.isFinite(expiry)&&expiry>now)result.set(id,expiry);
 }}catch{}
 return result;
}
export function cooldownText(expiry,now=Date.now()){
 const s=Math.max(0,Math.ceil((expiry-now)/1000));
 const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;
 return h>0?h+'h '+String(m).padStart(2,'0')+'m':m+'m '+String(sec).padStart(2,'0')+'s';
}
export function createLimitTracker(storage,clock=Date.now){
 let entries=new Map(),persistent=Boolean(storage);
 function reload(){if(!persistent)return;try{entries=decodeLimits(storage.getItem(LIMIT_KEY),clock());}catch{persistent=false;}}
 function save(){if(!persistent)return;try{storage.setItem(LIMIT_KEY,JSON.stringify(Object.fromEntries(entries)));}catch{persistent=false;}}
 function prune(){let changed=false;for(const [id,expiry] of entries)if(expiry<=clock()){entries.delete(id);changed=true;}return changed;}
 reload();
 return {
  get persistent(){return persistent;},
  expiry(id){const expiry=entries.get(String(id));return expiry>clock()?expiry:null;},
  count(){return [...entries.values()].filter(t=>t>clock()).length;},
  set(id,marked,minutes=240){reload();prune();if(marked){const n=Number(minutes),duration=Number.isFinite(n)?Math.min(240,Math.max(1,n)):240;entries.set(String(id),clock()+duration*60000);}else entries.delete(String(id));save();},
  sync(){reload();prune();},
  // Expired entries may remain in storage until the next edit; they are ignored on reload.
  prune
 };
}
// Smart plans with reached limits are informational only, not purchase recommendations.
export function applyLimitMarks(rows,tracker,smart=false){
 const marked=rows.map(r=>{const limitExpiry=tracker.expiry(r.id);return limitExpiry===null?r:{...r,limitExpiry,...(smart?{quantity:0,capital:0,planProfit:0}:{})};});
 return marked;
}
export function activeFirst(rows){return [...rows.filter(r=>!r.limitExpiry),...rows.filter(r=>r.limitExpiry)];}

// Sum each active marked item once, independently of the visible table and its filters.
export function markedLimitSummary(mapping,tracker){
 const seen=new Set();let total=0,known=0;
 for(const item of mapping){
  const key=String(item.id);
  if(seen.has(key)||tracker.expiry(key)===null||!Number.isFinite(item.limit)||item.limit<=0)continue;
  seen.add(key);total+=item.limit;known++;
 }
 const count=tracker.count();
 return {count,total,unknown:Math.max(0,count-known)};
}
