import {autoDue,manualReady,bindRefreshPreference} from './refresh.mjs?v=1';
import {mergeMarket,validMapping} from './market.mjs';
import {loadMapping,loadLatest,cachedLatest,readCache,loadHourly,cachedHourly} from './api.mjs';
import {updateTrading,hourlyVolumeEnabled} from './trading-ui.mjs?v=20';
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const intervalSeconds=bindRefreshPreference($('refresh-interval'),$('refresh-description'),poll);
let busy=false,lastAttempt=0,lastPriceFetch=null,refreshError=null;
function updateRefreshAge(){
  const elapsed=lastPriceFetch===null?null:Math.max(0,Math.floor((Date.now()-lastPriceFetch)/1000));
  const label=elapsed===null?'Not refreshed yet':elapsed<60?elapsed+'s ago':elapsed<3600?Math.floor(elapsed/60)+'m '+elapsed%60+'s ago':elapsed<86400?Math.floor(elapsed/3600)+'h '+Math.floor(elapsed%3600/60)+'m ago':Math.floor(elapsed/86400)+'d '+Math.floor(elapsed%86400/3600)+'h ago';
  const el=$('refresh-age');el.textContent=label;el.title=(lastPriceFetch===null?'No successful price fetch yet':'Last successful price fetch: '+new Date(lastPriceFetch).toLocaleString())+(refreshError?' — Last attempt failed: '+refreshError:'');el.classList.toggle('refresh-failed',Boolean(refreshError));
  $('refresh').textContent=busy?'Refreshing…':'Refresh';
  $('refresh').disabled=!manualReady(lastAttempt,Date.now(),busy);
}

function apply(mapping,latest,hour=hourlyVolumeEnabled()?cachedHourly():null){
  const items=mergeMarket(mapping.data,latest.data.data);
  $('total').textContent=fmt(items.length);
  $('free').textContent=fmt(items.filter(i=>!i.members&&i.high!==null).length);
  $('bond').textContent=fmt(items.find(i=>i.id===13190)?.high);
  updateTrading(mapping,latest,hourlyVolumeEnabled()?hour:null);
  if(Number.isFinite(latest.at)){lastPriceFetch=latest.at;updateRefreshAge();}
}
function status(message){$('status').textContent=message;}
async function refresh(){
  if(!manualReady(lastAttempt,Date.now(),busy))return;busy=true;lastAttempt=Date.now();refreshError=null;updateRefreshAge();status('Refreshing…');
  try{const [mapping,latest,hour]=await Promise.all([loadMapping(),loadLatest(),hourlyVolumeEnabled()?loadHourly():Promise.resolve(null)]);apply(mapping,latest,hour);status(Date.now()-mapping.at>86400000?'Cached item metadata':'Live feed');}
  catch(e){refreshError=e instanceof Error?e.message:String(e);const mapping=readCache('mapping',validMapping),latest=cachedLatest();if(mapping&&latest){apply(mapping,latest);status('Refresh failed: '+refreshError+' — showing cached prices');}else{status('Market feed unavailable: '+refreshError+'. Use Refresh to retry, or wait for the next automatic update.');}}
  finally{busy=false;updateRefreshAge();}
}
$('refresh').addEventListener('click',refresh);
const mapping=readCache('mapping',validMapping),latest=cachedLatest();if(mapping&&latest){apply(mapping,latest);status('Cached snapshot');}
function poll(){updateRefreshAge();if(autoDue(intervalSeconds(),lastAttempt,Date.now(),busy,document.hidden))refresh();}
updateRefreshAge();refresh();setInterval(poll,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
