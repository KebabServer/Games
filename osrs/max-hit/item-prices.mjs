import {loadMapping,loadLatest,cachedLatest,readCache} from '../js/api.mjs?v=6';
import {validMapping} from '../js/market.mjs?v=6';
let mapping=readCache('mapping',validMapping)?.data??null;
let latest=cachedLatest();
let pending=null,lastAttempt=0;
export function refreshPrices(){
 if(pending)return pending;
 if(Date.now()-lastAttempt<60000)return Promise.resolve();
 lastAttempt=Date.now();
 pending=Promise.allSettled([loadMapping().then(r=>{mapping=r.data}),loadLatest().then(r=>{latest=r})])
  .finally(()=>{pending=null});
 return pending;
}
export function priceFor(id){
 if(!id)return {label:'—'};
 const quote=latest?.data?.data?.[id];
 const buy=quote?.high,sell=quote?.low;
 if(Number.isFinite(buy)&&buy>0)return {value:buy,side:'Instant buy',time:quote.highTime};
 if(Number.isFinite(sell)&&sell>0)return {value:sell,side:'Instant sell',time:quote.lowTime};
 return {label:mapping&&!mapping.some(i=>i.id===id)?'No GE listing':latest?'No recent trade':'Price unavailable'};
}
