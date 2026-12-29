import {comparePotions} from './potion-making.mjs';
import {sortRows} from '../js/trading.mjs';
import {loadMapping,loadLatest,readCache,cachedLatest,loadHourly,cachedHourly} from '../js/api.mjs';
import {validMapping} from '../js/market.mjs';
import {autoDue,manualReady,bindRefreshPreference} from '../js/refresh.mjs?v=1';
import {createItemSelection} from '../js/item-copy.mjs?v=1';
import {createLimitTracker,LIMIT_KEY} from '../js/buy-limits.mjs?v=2';
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const numeric=(id,d,min,max)=>{const s=$(id).value,n=s===''?d:Number(s);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;};
const columns=[['Potion','name'],['Method','methodLabel'],['Lv','level'],['Ingredients','ingredients'],['Cost/mix','cost'],['Net sale/mix','net'],['GP/mix','profit'],['GP/hr','hourly'],['XP/mix','xp'],['Net GP/XP','gpXp'],['ROI','roi'],['Market/hr','marketQty'],['4h mixes','limitQty'],['Budget profit','planProfit']];
const tips={cost:'Cost per mix',net:'After-tax sale proceeds allocated per mix',profit:'Profit per mix, after ingredients and GE fee',hourly:'Theoretical mixing profit/hour, excluding trading and decanting time',gpXp:'Net GP earned per Herblore XP (negative = cost)',marketQty:'Observed trade-side capacity in mixes per hour',limitQty:'Mixes possible within input item limits, including active markers',planProfit:'Profit from whole batches affordable with your budget and buy limits'};
let mapping=[],latest={},hour=null,lastFetch=null,lastAttempt=0,busy=false,sort='hourly',direction='desc',page=0,lastMinute=-1,hasData=false,failed=false;
let storage=null;try{storage=localStorage;}catch{}
const tracker=createLimitTracker(storage),selection=createItemSelection($('rows'),$('copy-status')),VOLUME_KEY='kebabserver-ge:disable-hourly-volume',pageSize=40;
const state={methods:'all',target:'4',buy:'high',sell:'low'};
const isOn=id=>$(id).getAttribute('aria-pressed')==='true';
const setOn=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
function readVolumePreference(){try{return storage?.getItem(VOLUME_KEY)!=='true';}catch{return true;}}
setOn('show-volume',readVolumePreference());
const volumeEnabled=()=>isOn('show-volume');
const intervalSeconds=bindRefreshPreference($('refresh-interval'),$('refresh-description'),poll);
function cell(tr,value){const td=document.createElement('td');td.textContent=value;tr.append(td);return td;}
function addLine(parent,text,cls='muted'){const node=document.createElement('small');node.className=cls;node.textContent=text;parent.append(node);return node;}
function metric(td,value){if(Number.isFinite(value))td.className=value>0?'profit':value<0?'negative-profit':'';}
function render(){
 const now=Math.floor(Date.now()/1000),freshHour=volumeEnabled()&&hour&&Number.isFinite(hour.data?.timestamp)&&hour.data.timestamp<=now&&now-hour.data.timestamp<=10800;
 $('volume-status').textContent=!volumeEnabled()?'Hourly trade volume disabled':freshHour?'Hourly volume snapshot: '+new Date(hour.data.timestamp*1000).toLocaleString():'Hourly volume unavailable or stale';
 const opts={method:state.methods,target:state.target,buy:state.buy,sell:state.sell,query:$('search').value,level:numeric('level',99,1,99),budget:numeric('budget',1100000,1,1e12),maxAge:numeric('max-age',60,1,1440),finishRate:numeric('finish-rate',2500,1,3000),unfRate:numeric('unf-rate',4000,1,6000),now,isMarked:id=>tracker.expiry(id)!==null};
 const all=comparePotions(mapping,latest,freshHour?hour.data.data:{},opts),profitable=all.filter(r=>r.profit>0);
 const filtered=isOn('positive')?profitable:all,rows=sortRows(filtered,sort,direction);
 const best=sortRows(profitable,'hourly','desc')[0],bestPlan=sortRows(profitable.filter(r=>r.planProfit>0),'planProfit','desc')[0];
 $('best-profit').textContent=fmt(best?.hourly);$('best-name').textContent=best?best.name+' · '+best.methodLabel:'No profitable fresh quotes';
 $('profitable-count').textContent=hasData?fmt(profitable.length):'—';
 $('best-budget').textContent=fmt(bestPlan?.planProfit);$('best-budget-name').textContent=bestPlan?bestPlan.name+' · '+fmt(bestPlan.planMixes)+' mixes':'No profitable sized batch';
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,pages-1);
 $('count').textContent=hasData?fmt(rows.length)+' shown · '+fmt(profitable.length)+' profitable · '+fmt(all.filter(r=>r.profit===null).length)+' missing/stale': 'Waiting for price data…';
 $('ranking').textContent=columns.find(c=>c[1]===sort)[0]+(direction==='asc'?' ↑':' ↓');
 $('page').textContent='Page '+(page+1)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;
 for(const th of $('head').querySelectorAll('th[data-key]')){const active=th.dataset.key===sort;if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');th.querySelector('.sort-indicator').textContent=active?(direction==='asc'?' ↑':' ↓'):' ↕';}
 const open=new Set([...$('rows').querySelectorAll('details[open]')].map(d=>d.dataset.id)),fragment=document.createDocumentFragment();
 for(const r of rows.slice(page*pageSize,(page+1)*pageSize)){
  const tr=document.createElement('tr'),nameCell=cell(tr,'');
  nameCell.append(selection.button(tr,r.id,r.outputName));
  const wiki=document.createElement('a');wiki.href='https://oldschool.runescape.wiki/w/'+encodeURIComponent(r.name.replaceAll(' ','_'));wiki.target='_blank';wiki.rel='noopener';wiki.textContent='Wiki';wiki.className='muted';nameCell.append(wiki);
  const method=cell(tr,r.methodLabel);if(r.variant)addLine(method,r.variant);
  cell(tr,fmt(r.level));
  const ingredients=cell(tr,''),details=document.createElement('details'),summary=document.createElement('summary');details.dataset.id=r.id;details.open=open.has(r.id);summary.textContent=r.inputs.map(p=>p.name.replace(' potion (unf)',' unf')).join(' + ');details.append(summary);
  for(const p of r.inputs){
   const part=document.createElement('span');part.className='ingredient';part.append(p.count+' × ',selection.button(tr,r.id,p.item?.name||p.name),' @ '+fmt(p.price?.price));
   addLine(part,'Buy volume: '+fmt(p.volume)+' / '+fmt(p.totalVolume)+' · GE limit: '+fmt(p.limit)+(p.marked?' (marked)':''));
   details.append(part);
  }
  const batch=document.createElement('div');batch.className='batch-details';
  batch.textContent=r.crafts+' mix'+(r.crafts===1?'':'es')+' → '+r.outputCount+' × '+r.outputName+' · Sale '+fmt(r.sale?.price)+' · Tax '+fmt(r.tax)+' each';
  addLine(batch,'Sell volume: '+fmt(r.sellVolume)+' / '+fmt(r.sellTotalVolume)+' selected / total');
  addLine(batch,'Budget: '+fmt(r.planMixes)+' mixes · '+fmt(r.planOutput)+' output · '+fmt(r.planCost)+' GP capital');
  if(r.reason)addLine(batch,r.reason);details.append(batch);ingredients.append(details);
  for(const [,key] of columns.slice(4)){
   const value=r[key],td=cell(tr,fmt(value)+(key==='roi'&&value!==null?'%':''));
   if(['profit','hourly','roi','gpXp','planProfit'].includes(key))metric(td,value);
   if(value===null)td.title=r.reason||'Unknown or unavailable';
  }
  fragment.append(tr);
 }
 if(!rows.length){const tr=document.createElement('tr');cell(tr,!hasData?'No price snapshot yet.':isOn('positive')?'No profitable fresh recipes match these filters.':'No recipes match these filters.').colSpan=columns.length;fragment.append(tr);}
 $('rows').replaceChildren(fragment);
}
const hr=document.createElement('tr');
for(const [label,key] of columns){const th=document.createElement('th');th.scope='col';if(key==='ingredients'){th.textContent=label;hr.append(th);continue;}th.dataset.key=key;const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=label;if(tips[key])b.title=tips[key];const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);th.append(b);hr.append(th);b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):['name','methodLabel','level','cost'].includes(key)?'asc':'desc';sort=key;page=0;render();});}
$('head').append(hr);
for(const id of ['search','level','budget','max-age','finish-rate','unf-rate'])$(id).addEventListener('input',()=>{page=0;render();});
for(const id of Object.keys(state))$(id).addEventListener('click',e=>{const b=e.target.closest('button[data-value]');if(!b)return;state[id]=b.dataset.value;for(const x of $(id).querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));page=0;render();});
$('positive').addEventListener('click',()=>{setOn('positive',!isOn('positive'));page=0;render();});
$('prev').addEventListener('click',()=>{page--;render();});$('next').addEventListener('click',()=>{page++;render();});
async function refreshVolume(){hour=volumeEnabled()?cachedHourly():null;render();if(volumeEnabled()){try{const h=await loadHourly();if(volumeEnabled()&&h){hour=h;render();}}catch{}}}
$('show-volume').addEventListener('click',()=>{setOn('show-volume',!volumeEnabled());try{storage?.setItem(VOLUME_KEY,String(!volumeEnabled()));}catch{}refreshVolume();});
window.addEventListener('storage',e=>{if(e.key===LIMIT_KEY||e.key===null){tracker.sync();render();}if(e.key===VOLUME_KEY||e.key===null){setOn('show-volume',readVolumePreference());refreshVolume();}});
function apply(m,p,h){mapping=m.data;latest=p.data.data;hour=h;lastFetch=p.at;hasData=true;render();tick();}
function tick(){
 const sec=lastFetch===null?null:Math.max(0,Math.floor((Date.now()-lastFetch)/1000));
 $('refresh-age').textContent=sec===null?'Not refreshed yet':sec<60?sec+'s ago':Math.floor(sec/60)+'m '+sec%60+'s ago';
 $('refresh-age').classList.toggle('refresh-failed',failed);$('refresh').textContent=busy?'Refreshing…':'Refresh';$('refresh').disabled=!manualReady(lastAttempt,Date.now(),busy);
}
async function refresh(){
 if(!manualReady(lastAttempt,Date.now(),busy))return;busy=true;failed=false;lastAttempt=Date.now();tick();$('status').textContent='Refreshing…';
 try{const [m,p,h]=await Promise.all([loadMapping(),loadLatest(),volumeEnabled()?loadHourly().catch(()=>cachedHourly()):Promise.resolve(null)]);apply(m,p,h);$('status').textContent='Live price feed';}
 catch(e){failed=true;const m=readCache('mapping',validMapping),p=cachedLatest();if(m&&p){apply(m,p,volumeEnabled()?cachedHourly():null);$('status').textContent='Refresh failed — showing cached prices: '+e.message;}else $('status').textContent='Market feed unavailable: '+e.message;}
 finally{busy=false;tick();}
}
function poll(){tick();const minute=Math.floor(Date.now()/60000),expired=tracker.prune();if(expired||minute!==lastMinute){lastMinute=minute;if(hasData)render();}if(autoDue(intervalSeconds(),lastAttempt,Date.now(),busy,document.hidden))refresh();}
$('refresh').addEventListener('click',refresh);
const m=readCache('mapping',validMapping),p=cachedLatest();if(m&&p){apply(m,p,volumeEnabled()?cachedHourly():null);$('status').textContent='Cached snapshot';}else render();
refresh();setInterval(poll,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
