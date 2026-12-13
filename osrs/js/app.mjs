import {mergeMarket,validMapping} from './market.mjs';
import {loadMapping,loadLatest,cachedLatest,readCache,loadHourly,cachedHourly} from './api.mjs';
import {updateTrading} from './trading-ui.mjs?v=11';
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const REFRESH_MS=30000;
let busy=false,lastAttempt=0;
function apply(mapping,latest,hour=cachedHourly()){
  const items=mergeMarket(mapping.data,latest.data.data);
  $('total').textContent=fmt(items.length);
  $('free').textContent=fmt(items.filter(i=>!i.members&&i.high!==null).length);
  $('bond').textContent=fmt(items.find(i=>i.id===13190)?.high);
  updateTrading(mapping,latest,hour);
}
function status(message){$('status').textContent=message;}
async function refresh(){
  if(busy||Date.now()-lastAttempt<REFRESH_MS)return;busy=true;lastAttempt=Date.now();$('refresh').disabled=true;status('Refreshing…');
  try{const [mapping,latest,hour]=await Promise.all([loadMapping(),loadLatest(),loadHourly()]);apply(mapping,latest,hour);status(Date.now()-mapping.at>86400000?'Cached item metadata':'Live feed');}
  catch(e){const mapping=readCache('mapping',validMapping),latest=cachedLatest();if(mapping&&latest){apply(mapping,latest);status('Live feed unavailable — showing cached prices');}else{status('Market feed unavailable: '+e.message+'. Retry in 30 seconds.');}}
  finally{busy=false;setTimeout(()=>{$('refresh').disabled=false;},Math.max(0,REFRESH_MS-(Date.now()-lastAttempt)));}
}
$('refresh').addEventListener('click',refresh);
const mapping=readCache('mapping',validMapping),latest=cachedLatest();if(mapping&&latest){apply(mapping,latest);status('Cached snapshot');}
refresh();setInterval(()=>{if(!document.hidden)refresh();},REFRESH_MS);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
