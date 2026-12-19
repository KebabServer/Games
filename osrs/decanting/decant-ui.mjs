import {calculateDecants} from './decant.mjs?v=3';
import {sortRows} from '../js/trading.mjs';
import {loadMapping,loadLatest,readCache,cachedLatest,loadHourly,cachedHourly} from '../js/api.mjs';
import {validMapping} from '../js/market.mjs';
import {autoDue,manualReady,bindRefreshPreference} from '../js/refresh.mjs?v=1';
import {createItemSelection} from '../js/item-copy.mjs?v=1';
import {createLimitTracker,LIMIT_KEY} from '../js/buy-limits.mjs?v=2';

const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const numeric=(id,d,min,max)=>{const s=$(id).value,n=s===''?d:Number(s);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;};
const columns=[['Buy lower doses','name'],['Sell higher doses','to'],['Buy 1h volume','inputVolume'],['Sell 1h volume','sellVolume'],['Recipe cost','buyCost'],['Sell / potion','sellPrice'],['Tax / potion','tax'],['Net / output','profit'],['ROI','roi'],['4h output limit','limitQty'],['1h market qty','marketQty'],['Plan output qty','quantity'],['Plan capital','capital'],['Plan profit','planProfit'],['Price age (min)','age']];
const sortTips={to:'Output dose count',inputVolume:'Observed one-hour volume for each required input dose, selected trade side / both sides total. Sorts by the smallest selected-side count among inputs.',sellVolume:'Observed one-hour output volume, selected trade side / both sides total.',buyCost:'Total purchase cost for all inputs in the recipe',profit:'Net profit per output potion after tax and allocated input cost',limitQty:'Output count possible from full listed input buy limits',marketQty:'Output equivalent of the smaller observed trade-side capacity; not a fill prediction',quantity:'Budget- and limit-capped output quantity; excludes marked inputs',age:'Oldest required price observation'};
let mapping=[],latest={},hour=null,lastFetch=null,lastAttempt=0,busy=false,sort='profit',direction='desc',page=0,lastMinute=-1,hasData=false,failed=false;
let storage=null;try{storage=localStorage;}catch{}
const tracker=createLimitTracker(storage),selection=createItemSelection($('rows'),$('copy-status'));
const VOLUME_KEY='kebabserver-ge:disable-hourly-volume';
function readVolumePreference(){try{return storage?.getItem(VOLUME_KEY)!=='true';}catch{return true;}}
$('show-volume').checked=readVolumePreference();
const volumeEnabled=()=>$('show-volume').checked;
const intervalSeconds=bindRefreshPreference($('refresh-interval'),$('refresh-description'),poll);
const pageSize=50;
function cell(tr,value){const td=document.createElement('td');td.textContent=value;tr.append(td);return td;}
function volumeText(selected,total){return fmt(selected)+' / '+fmt(total);}
function metric(td,value){if(Number.isFinite(value))td.className=value>0?'profit':value<0?'negative-profit':'';}
function render(){
 const now=Math.floor(Date.now()/1000);
 const freshHour=volumeEnabled()&&hour&&Number.isFinite(hour.data.timestamp)&&hour.data.timestamp<=now&&now-hour.data.timestamp<=10800;
 $('volume-status').textContent=!volumeEnabled()?'Hourly trade volume disabled':freshHour?'Hourly volume snapshot: '+new Date(hour.data.timestamp*1000).toLocaleString():'Hourly volume unavailable or stale';
 const opts={membership:$('membership').value,query:$('search').value,target:$('target').value,buy:$('buy').value,sell:$('sell').value,budget:numeric('budget',1100000,1,1e12),maxAge:numeric('max-age',60,1,1440),now,isMarked:id=>tracker.expiry(id)!==null};
 const all=calculateDecants(mapping,latest,freshHour?hour.data.data:{},opts),positive=$('positive').checked;
 const filtered=positive?all.filter(r=>r.profit!==null&&r.profit>0):all;
 // This page uses numeric age in minutes, so avoid the timestamp transform of shared sortRows.
 const rows=sort==='age'?[...filtered].sort((a,b)=>a.age===null?(b.age===null?0:1):b.age===null?-1:(direction==='asc'?1:-1)*(a.age-b.age)||a.name.localeCompare(b.name)):sortRows(filtered,sort,direction);
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,pages-1);
 const profitable=all.filter(r=>r.profit!==null&&r.profit>0).length;
 $('count').textContent=hasData?fmt(rows.length)+' shown · '+fmt(profitable)+' profitable · '+fmt(all.filter(r=>r.profit===null).length)+' missing/stale': 'Waiting for price data…';
 $('ranking').textContent=columns.find(c=>c[1]===sort)[0]+(direction==='asc'?' ↑':' ↓');
 $('page').textContent='Page '+(page+1)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;
 for(const th of $('head').querySelectorAll('th')){const active=th.dataset.key===sort;if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');th.querySelector('.sort-indicator').textContent=active?(direction==='asc'?' ↑':' ↓'):' ↕';}
 const fragment=document.createDocumentFragment();
 for(const r of rows.slice(page*pageSize,(page+1)*pageSize)){
  const tr=document.createElement('tr'),inputCell=cell(tr,''),outputCell=cell(tr,'');
  for(const p of r.inputs){const part=document.createElement('span');part.className='recipe-part';part.append(p.count+' × ',selection.button(tr,r.id,p.item.name),' @ '+fmt(p.quote?.price));if(tracker.expiry(p.item.id)!==null){const mark=document.createElement('span');mark.className='limit-countdown';mark.textContent=' limit reached';mark.title='Resets '+new Date(tracker.expiry(p.item.id)).toLocaleString();part.append(mark);}inputCell.append(part);}
  outputCell.append(r.outputCount+' × ',selection.button(tr,r.id,r.output.name));
  const membership=document.createElement('span');membership.className='membership-chip';membership.textContent=r.members?'P2P':'F2P';outputCell.append(membership);
  for(const [,key] of columns.slice(2)){
   if(key==='inputVolume'){
    const td=cell(tr,'');
    for(const p of r.inputs){const part=document.createElement('span');part.className='recipe-part';part.textContent=(r.inputs.length>1?p.dose+'-dose: ':'')+volumeText(p.volume,p.totalVolume);part.title=p.item.name+': '+fmt(p.volume)+' selected-side trades; '+fmt(p.totalVolume)+' total units traded in the hour';td.append(part);}
    continue;
   }
   if(key==='sellVolume'){const td=cell(tr,volumeText(r.sellVolume,r.sellTotalVolume));td.title=r.output.name+': selected-side / total hourly units';continue;}
   const value=r[key],td=cell(tr,fmt(value)+(key==='roi'&&value!==null?'%':''));if(['profit','roi','planProfit'].includes(key))metric(td,value);if(key==='profit'&&value===null)td.title='Missing or stale required trade observation';if(key==='quantity'&&r.marked)td.title='At least one input item has an active GE buy-limit marker';if(key==='marketQty'&&!freshHour)td.title='Hourly volume disabled or unavailable';}
  fragment.append(tr);
 }
 if(!rows.length){const tr=document.createElement('tr');cell(tr,!hasData?'No price snapshot yet.':positive?'No profitable fresh conversions match these filters. Try slow offers, a different membership filter or uncheck Profitable only.':'No potion conversions match these filters.').colSpan=columns.length;fragment.append(tr);}
 $('rows').replaceChildren(fragment);
}
const hr=document.createElement('tr');
for(const [label,key] of columns){const th=document.createElement('th');th.scope='col';th.dataset.key=key;const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=label;if(sortTips[key])b.title=sortTips[key];const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);th.append(b);hr.append(th);b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):['name','to','age'].includes(key)?'asc':'desc';sort=key;page=0;render();});}
$('head').append(hr);
for(const id of ['search','membership','target','budget','buy','sell','max-age','positive'])$(id).addEventListener('input',()=>{page=0;render();});
$('prev').addEventListener('click',()=>{page--;render();});$('next').addEventListener('click',()=>{page++;render();});
async function refreshVolume(){
 hour=volumeEnabled()?cachedHourly():null;render();
 if(volumeEnabled()){const latestHour=await loadHourly();if(volumeEnabled()){if(latestHour)hour=latestHour;render();}}
}
$('show-volume').addEventListener('change',()=>{try{storage?.setItem(VOLUME_KEY,String(!volumeEnabled()));}catch{}refreshVolume();});
window.addEventListener('storage',e=>{if(e.key===LIMIT_KEY||e.key===null){tracker.sync();render();}if(e.key===VOLUME_KEY||e.key===null){$('show-volume').checked=readVolumePreference();refreshVolume();}});
function apply(m,p,h){mapping=m.data;latest=p.data.data;hour=h;lastFetch=p.at;hasData=true;render();tick();}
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
