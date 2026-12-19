import {calculateTanning} from './tanning.mjs?v=1';
import {sortRows} from '../js/trading.mjs';
import {loadMapping,loadLatest,readCache,cachedLatest,loadHourly,cachedHourly} from '../js/api.mjs';
import {validMapping} from '../js/market.mjs';
import {autoDue,manualReady,bindRefreshPreference} from '../js/refresh.mjs?v=1';
import {createItemSelection} from '../js/item-copy.mjs?v=1';
import {createLimitTracker,LIMIT_KEY,cooldownText} from '../js/buy-limits.mjs?v=2';

const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const numeric=(id,d,min,max)=>{const s=$(id).value,n=s===''?d:Number(s);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;};
const columns=[['Buy hide','name'],['Sell leather','leatherName'],['Buy price','buyPrice'],['Sell price','sellPrice'],['Tanning fee','fee'],['GE tax','tax'],['Cost / hide','cost'],['Net / hide','profit'],['ROI','roi'],['Buy 1h volume','buyVolume'],['Sell 1h volume','sellVolume'],['1h market qty','marketQty'],['4h buy limit','limit'],['Plan qty','quantity'],['Plan capital','capital'],['Plan profit','planProfit'],['GP/h (rate)','hourly'],['Price age (min)','priceAge']];
const tips={cost:'Raw hide, tanning fee and optional extra cost per hide',profit:'Net profit per hide after all modeled costs and selling tax',buyVolume:'Selected buy-side hourly volume / all trade-side units',sellVolume:'Selected sell-side hourly volume / all trade-side units',marketQty:'Smaller observed buy and sell side volume; not a fill prediction',limit:'Listed four-hour GE buy limit of the raw hide',quantity:'Budget and GE limit ceiling for a profitable batch; not liquidity-capped',hourly:'Theoretical profit at the selected tanning rate; assumes all items trade',priceAge:'Oldest required price observation'};
let mapping=[],latest={},hour=null,lastFetch=null,lastAttempt=0,busy=false,sort='profit',direction='desc',lastMinute=-1,hasData=false,failed=false;
let storage=null;try{storage=localStorage;}catch{}
const tracker=createLimitTracker(storage),selection=createItemSelection($('rows'),$('copy-status'));
const VOLUME_KEY='kebabserver-ge:disable-hourly-volume';
function readVolumePreference(){try{return storage?.getItem(VOLUME_KEY)!=='true';}catch{return true;}}
$('show-volume').checked=readVolumePreference();
const volumeEnabled=()=>$('show-volume').checked;
const intervalSeconds=bindRefreshPreference($('refresh-interval'),$('refresh-description'),poll);
function cell(tr,value){const td=document.createElement('td');td.textContent=value;tr.append(td);return td;}
function metric(td,value){if(Number.isFinite(value))td.className=value>0?'profit':value<0?'negative-profit':'';}
function render(){
 const now=Math.floor(Date.now()/1000);
 const freshHour=volumeEnabled()&&hour&&Number.isFinite(hour.data.timestamp)&&hour.data.timestamp<=now&&now-hour.data.timestamp<=10800;
 $('volume-status').textContent=!volumeEnabled()?'Hourly trade volume disabled':freshHour?'Hourly volume snapshot: '+new Date(hour.data.timestamp*1000).toLocaleString():'Hourly volume unavailable or stale';
 const opts={location:$('location').value,buy:$('buy').value,sell:$('sell').value,budget:numeric('budget',1100000,1,1e12),rate:numeric('rate',3500,1,10000),extra:numeric('extra',0,0,1000000),maxAge:numeric('max-age',60,1,1440),now,isMarked:id=>tracker.expiry(id)!==null};
 const all=calculateTanning(mapping,latest,freshHour?hour.data.data:{},opts),positive=$('positive').checked;
 const rows=sortRows(positive?all.filter(r=>r.profit!==null&&r.profit>0):all,sort,direction);
 $('count').textContent=hasData?fmt(rows.length)+' shown · '+fmt(all.filter(r=>r.profit!==null&&r.profit>0).length)+' profitable · '+fmt(all.filter(r=>r.profit===null).length)+' missing/stale':'Waiting for market data…';
 $('ranking').textContent=columns.find(c=>c[1]===sort)[0]+(direction==='asc'?' ↑':' ↓');
 for(const th of $('head').querySelectorAll('th')){const active=th.dataset.key===sort;if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');th.querySelector('.sort-indicator').textContent=active?(direction==='asc'?' ↑':' ↓'):' ↕';}
 const fragment=document.createDocumentFragment();
 for(const r of rows){
  const tr=document.createElement('tr'),inputCell=cell(tr,''),outputCell=cell(tr,'');
  inputCell.append(selection.button(tr,r.id,r.rawName));
  if(r.marked){const mark=document.createElement('span');mark.className='limit-countdown';mark.textContent=' '+cooldownText(tracker.expiry(r.raw.id));mark.title='Manual GE limit reached; estimated reset '+new Date(tracker.expiry(r.raw.id)).toLocaleString();inputCell.append(mark);}
  outputCell.append(selection.button(tr,r.id,r.leatherName));
  for(const [,key] of columns.slice(2)){
   const value=r[key];
   if(key==='buyVolume'||key==='sellVolume'){const total=key==='buyVolume'?r.buyTotalVolume:r.sellTotalVolume;const td=cell(tr,fmt(value)+' / '+fmt(total));td.title='Selected trade-side / total hourly units';continue;}
   const td=cell(tr,fmt(value)+(key==='roi'&&value!==null?'%':''));
   if(['profit','roi','planProfit','hourly'].includes(key))metric(td,value);
   if(key==='profit'&&value===null)td.title='Missing or stale required trade quotation';
   if(key==='quantity'&&r.marked)td.title='Raw hide buy limit marked reached';
  }
  fragment.append(tr);
 }
 if(!rows.length){const tr=document.createElement('tr');cell(tr,hasData?'No profitable fresh hides match these filters. Uncheck Profitable only or adjust offers.':'Waiting for a price snapshot.').colSpan=columns.length;fragment.append(tr);}
 $('rows').replaceChildren(fragment);
}
const hr=document.createElement('tr');
for(const [label,key] of columns){const th=document.createElement('th');th.scope='col';th.dataset.key=key;const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=label;if(tips[key])b.title=tips[key];const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);th.append(b);hr.append(th);b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):['name','leatherName','priceAge'].includes(key)?'asc':'desc';sort=key;render();});}
$('head').append(hr);
for(const id of ['location','budget','buy','sell','rate','extra','max-age','positive'])$(id).addEventListener('input',render);
async function refreshVolume(){
 hour=volumeEnabled()?cachedHourly():null;render();
 if(volumeEnabled()){const latestHour=await loadHourly();if(volumeEnabled()){if(latestHour)hour=latestHour;render();}}
}
$('show-volume').addEventListener('change',()=>{try{storage?.setItem(VOLUME_KEY,String(!volumeEnabled()));}catch{}refreshVolume();});
window.addEventListener('storage',e=>{if(e.key===LIMIT_KEY||e.key===null){tracker.sync();render();}if(e.key===VOLUME_KEY||e.key===null){$('show-volume').checked=readVolumePreference();refreshVolume();}});
function apply(m,p,h){mapping=m.data;latest=p.data.data;hour=volumeEnabled()?(h??cachedHourly()):null;lastFetch=p.at;hasData=true;render();tick();}
function tick(){
 const sec=lastFetch===null?null:Math.max(0,Math.floor((Date.now()-lastFetch)/1000));
 $('refresh-age').textContent=sec===null?'Not refreshed yet':sec<60?sec+'s ago':Math.floor(sec/60)+'m '+sec%60+'s ago';
 $('refresh-age').classList.toggle('refresh-failed',failed);
 $('refresh').textContent=busy?'Refreshing…':'Refresh';$('refresh').disabled=!manualReady(lastAttempt,Date.now(),busy);
}
async function refresh(){
 if(!manualReady(lastAttempt,Date.now(),busy))return;busy=true;failed=false;lastAttempt=Date.now();tick();$('status').textContent='Refreshing…';
 try{const [m,p,h]=await Promise.all([loadMapping(),loadLatest(),volumeEnabled()?loadHourly():Promise.resolve(null)]);apply(m,p,h);$('status').textContent='Live price feed';}
 catch(e){failed=true;const m=readCache('mapping',validMapping),p=cachedLatest();if(m&&p){apply(m,p,volumeEnabled()?cachedHourly():null);$('status').textContent='Refresh failed — showing cached prices: '+e.message;}else $('status').textContent='Market feed unavailable: '+e.message;}
 finally{busy=false;tick();}
}
function poll(){tick();const minute=Math.floor(Date.now()/60000),expired=tracker.prune();if(expired||minute!==lastMinute){lastMinute=minute;if(hasData)render();}if(autoDue(intervalSeconds(),lastAttempt,Date.now(),busy,document.hidden))refresh();}
$('refresh').addEventListener('click',refresh);
const m=readCache('mapping',validMapping),p=cachedLatest();if(m&&p){apply(m,p,volumeEnabled()?cachedHourly():null);$('status').textContent='Cached snapshot';}else render();
refresh();setInterval(poll,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
