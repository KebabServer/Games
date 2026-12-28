import {calculateTablets,LECTERNS,UNLOCKS} from './tablets.mjs?v=1';
import {sortRows} from '../js/trading.mjs';
import {loadMapping,loadLatest,readCache,cachedLatest,loadHourly,cachedHourly} from '../js/api.mjs';
import {validMapping} from '../js/market.mjs';
import {autoDue,manualReady,bindRefreshPreference} from '../js/refresh.mjs?v=1';
import {createItemSelection} from '../js/item-copy.mjs?v=1';
import {createLimitTracker,LIMIT_KEY} from '../js/buy-limits.mjs?v=2';

const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const numeric=(id,d,min,max)=>{const s=$(id).value,n=s===''?d:Number(s);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;};
const columns=[['Tablet','name'],['Requirements','level'],['Paid materials','recipe'],['Clay','clayPrice'],['Runes','runeCost'],['Total cost','cost'],['Sell price','sellPrice'],['GE tax','tax'],['Net / tablet','profit'],['ROI','roi'],['Sell 1h volume','sellVolume'],['GP/h (rate)','hourly'],['GP/h (volume cap)','marketHourly'],['XP/h','xpHourly'],['4h input limit','limit'],['Batch qty','quantity'],['Batch profit','batchProfit'],['Age (min)','priceAge']];
const volumeKeys=['sellVolume','marketHourly'];
const tips={sellVolume:'Selected sell-side / total hourly trade units',marketHourly:'Profit at rate capped by hourly material and output trade volumes; not a fill prediction',limit:'Maximum tablets from one listed four-hour buy limit per paid ingredient',quantity:'Budget and input buy limits; active manual limit markers reduce this to zero',priceAge:'Oldest required current trade quote'};
for(const [id,name,level] of LECTERNS){const option=document.createElement('option');option.value=id;option.textContent=name+' ('+level+' Con.)';$('lectern').append(option);}
$('lectern').value='marble';
for(const [id,name] of Object.entries(UNLOCKS)){const label=document.createElement('label'),input=document.createElement('input');label.className='inline-label';input.type='checkbox';input.value=id;label.append(input,' '+name);$('unlocks').append(label);}
let mapping=[],latest={},hour=null,lastFetch=null,lastAttempt=0,busy=false,sort='profit',direction='desc',lastMinute=-1,hasData=false,failed=false;
let storage=null;try{storage=localStorage;}catch{}
const tracker=createLimitTracker(storage),selection=createItemSelection($('rows'),$('copy-status'));
const VOLUME_KEY='kebabserver-ge:disable-hourly-volume',SETTINGS_KEY='kebabserver-ge:tablet-settings';
const settingsIds=['lectern','level','staff','kind','buy','sell','rate','budget','extra','max-age','min-volume','positive','available'];
function readVolumePreference(){try{return storage?.getItem(VOLUME_KEY)!=='true';}catch{return true;}}
$('show-volume').checked=readVolumePreference();
try{const saved=JSON.parse(storage?.getItem(SETTINGS_KEY));if(saved){for(const id of settingsIds){if(!Object.hasOwn(saved,id))continue;const el=$(id);if(el.type==='checkbox')el.checked=!!saved[id];else if(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===saved[id]))el.value=saved[id];}for(const el of $('unlocks').querySelectorAll('input'))el.checked=Array.isArray(saved.unlocks)&&saved.unlocks.includes(el.value);}}catch{}
const unlocked=()=>[...$('unlocks').querySelectorAll('input:checked')].map(el=>el.value);
function saveSettings(){try{storage?.setItem(SETTINGS_KEY,JSON.stringify({...Object.fromEntries(settingsIds.map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value])),unlocks:unlocked()}));}catch{}}
const volumeEnabled=()=>$('show-volume').checked;
const intervalSeconds=bindRefreshPreference($('refresh-interval'),$('refresh-description'),poll);
function cell(tr,value){const td=document.createElement('td');td.textContent=value;tr.append(td);return td;}
function metric(td,value){if(Number.isFinite(value))td.className=value>0?'profit':value<0?'negative-profit':'';}
function best(id,list,key,unit){
 const top=sortRows(list.filter(r=>Number.isFinite(r[key])&&(key==='xpHourly'||r[key]>0)),key,'desc')[0];
 $(id).textContent=top?.name||'—';
 $(id+'-detail').textContent=top?fmt(top[key])+' '+unit:'No matching result';
}
function render(){
 const now=Math.floor(Date.now()/1000);
 const freshHour=volumeEnabled()&&hour&&Number.isFinite(hour.data.timestamp)&&hour.data.timestamp<=now&&now-hour.data.timestamp<=10800;
 $('volume-status').textContent=!volumeEnabled()?'Hourly trade volume disabled':freshHour?'Hourly volume snapshot: '+new Date(hour.data.timestamp*1000).toLocaleString():'Hourly volume unavailable or stale';
 $('min-volume').disabled=!volumeEnabled();
 const opts={lectern:$('lectern').value,level:numeric('level',99,1,99),unlocks:unlocked(),staff:$('staff').value,buy:$('buy').value,sell:$('sell').value,budget:numeric('budget',1000000,0,1e12),rate:numeric('rate',1000,1,1500),extra:numeric('extra',5,0,1000000),maxAge:numeric('max-age',60,1,1440),now,isMarked:id=>tracker.expiry(id)!==null};
 const all=calculateTablets(mapping,latest,freshHour?hour.data.data:{},opts),kind=$('kind').value,min=volumeEnabled()?numeric('min-volume',0,0,1e9):0;
 const filtered=all.filter(r=>(kind==='all'||r.kind===kind)&&(!$('available').checked||r.eligible)&&(!$('positive').checked||r.profit>0)&&(!min||(r.sellVolume!==null&&r.sellVolume>=min)));
 const eligible=filtered.filter(r=>r.eligible&&!r.marked.length);
 if(!volumeEnabled()&&volumeKeys.includes(sort)){sort='profit';direction='desc';}
 best('best-profit',eligible,'profit','GP / tablet');
 best('best-market',eligible,'marketHourly','GP/h (volume cap)');
 best('best-xp',eligible,'xpHourly','XP/h');
 const rows=sortRows(filtered,sort,direction);
 $('count').textContent=hasData?fmt(rows.length)+' shown · '+fmt(eligible.filter(r=>r.profit>0).length)+' craftable profitable · '+fmt(filtered.filter(r=>r.profit===null).length)+' missing/stale':'Waiting for market data…';
 $('ranking').textContent=columns.find(c=>c[1]===sort)[0]+(direction==='asc'?' ↑':' ↓');
 for(const th of $('head').querySelectorAll('th')){th.hidden=!volumeEnabled()&&volumeKeys.includes(th.dataset.key);const active=th.dataset.key===sort;if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');if(th.dataset.key!=='recipe')th.querySelector('.sort-indicator').textContent=active?(direction==='asc'?' ↑':' ↓'):' ↕';}
 const fragment=document.createDocumentFragment();
 for(const r of rows){
  const tr=document.createElement('tr');if(!r.eligible)tr.className='locked';
  const name=cell(tr,'');name.append(selection.button(tr,r.output?.id??r.name,r.name));
  const req=cell(tr,'Magic '+r.level);const reqNote=document.createElement('span');reqNote.className='requirement';const minLectern=LECTERNS.find(([id])=>r.lecterns.includes(id));reqNote.textContent=(minLectern?minLectern[1]+'+ · ':'')+(r.eligible?'Ready':r.issues.join(' · '));req.append(reqNote);
  req.title='Minimum lectern(s): '+LECTERNS.filter(([id])=>r.lecterns.includes(id)).map(([,label])=>label).join(', ');
  const recipe=cell(tr,r.inputs.map(i=>i.qty+' × '+i.name).join(', '));recipe.className='recipe-cell';
  if(r.supplied.length){const s=document.createElement('span');s.className='requirement';s.textContent='Staff: '+r.supplied.join(' + ');recipe.append(s);}
  if(r.marked.length){const s=document.createElement('span');s.className='limit-countdown';s.textContent=' GE limit marked: '+r.marked.map(i=>i.name).join(', ');recipe.append(s);}
  for(const [,key] of columns.slice(3)){
   if(!volumeEnabled()&&volumeKeys.includes(key))continue;
   const value=r[key],td=cell(tr,key==='sellVolume'?fmt(value)+' / '+fmt(r.totalVolume):fmt(value)+(key==='roi'&&value!==null?'%':''));
   if(['profit','roi','hourly','marketHourly','batchProfit'].includes(key)&&r.eligible)metric(td,value);
   if(key==='profit'&&value===null)td.title='Missing or stale required trade quotation';
   if(tips[key])td.title=tips[key];
  }
  fragment.append(tr);
 }
 if(!rows.length){const tr=document.createElement('tr');cell(tr,'No tablets match these filters. Try another lectern or clear a filter.').colSpan=columns.filter(([,key])=>volumeEnabled()||!volumeKeys.includes(key)).length;fragment.append(tr);}
 $('rows').replaceChildren(fragment);
}
const hr=document.createElement('tr');
for(const [label,key] of columns){const th=document.createElement('th');th.scope='col';th.dataset.key=key;
 if(key==='recipe'){th.textContent=label;const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.hidden=true;th.append(indicator);}
 else{const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=label;if(tips[key])b.title=tips[key];const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);th.append(b);b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):['name','level','priceAge','cost'].includes(key)?'asc':'desc';sort=key;render();});}
 hr.append(th);}
$('head').append(hr);
for(const id of settingsIds)$(id).addEventListener('input',()=>{saveSettings();render();});
$('unlocks').addEventListener('change',()=>{saveSettings();render();});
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
