import {createItemSelection} from '../js/item-copy.mjs?v=1';
import {autoDue,manualReady,bindRefreshPreference} from '../js/refresh.mjs?v=1';
import {loadMapping,loadLatest,cachedLatest,readCache} from '../js/api.mjs';
import {validMapping} from '../js/market.mjs';
import {addHelp} from '../js/help-v2.mjs?v=11';
import {sortRows} from '../js/trading.mjs';
import {calculateEnchant} from '../js/enchant.mjs?v=2';
const $=id=>document.getElementById(id);
const itemSelection=createItemSelection($('rows'),$('copy-status'));
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const numeric=(id,d,min,max)=>{const s=$(id).value,n=s===''?d:Number(s);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;};
const columns=[
 ['Input amulet','name'],['Enchanted amulet','output'],['Magic lvl','level'],['Net profit','profit','profit'],['Buy price','buyPrice'],['Sell price','sellPrice'],['Input high alch (gp)','inputHighAlch'],['Enchanted high alch (gp)','outputHighAlch'],['Runes / cast','runeCost'],['GE tax','tax','tax'],['ROI','roi','roi'],['4h limit','limit','limit'],['Batch capital','capital'],['Batch profit','batchProfit'],['GP/h','hourly'],['XP/h','xpHourly'],['XP / cast','xp'],['Buy age (min)','buyAge'],['Sell age (min)','sellAge']
];
let mapping=[],latest={},lastFetch=null,lastAttempt=0,busy=false,sort='profit',direction='desc';
const intervalSeconds=bindRefreshPreference($('refresh-interval'),$('refresh-description'),poll);
function cell(tr,value){const td=document.createElement('td');td.textContent=value;tr.append(td);return td;}
function itemLink(tr,key,name){const td=cell(tr,'');td.append(itemSelection.button(tr,key,name));}
function render(){
 const opts={membership:$('membership').value,level:numeric('level',99,1,99),quantity:numeric('quantity',100,1,1000000),casts:numeric('casts',1000,1,6000),buy:$('buy').value,sell:$('sell').value,staff:$('staff').checked,maxAge:numeric('max-age',60,1,1440)};
 const rows=sortRows(calculateEnchant(mapping,latest,opts),sort,direction);
 $('count').textContent=rows.length+' recipes';$('ranking').textContent=columns.find(c=>c[1]===sort)[0]+(direction==='asc'?' ↑':' ↓');
 for(const th of $('head').querySelectorAll('th')){const active=th.dataset.key===sort;if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');th.querySelector('.sort-indicator').textContent=active?(direction==='asc'?' ↑':' ↓'):' ↕';}
 const fragment=document.createDocumentFragment();
 for(const r of rows){const tr=document.createElement('tr');itemLink(tr,r.input,r.input);itemLink(tr,r.input,r.output);
 for(const [,key] of columns.slice(2)){const value=r[key];const td=cell(tr,fmt(value)+(key==='roi'&&value!==null?'%':''));if(['profit','batchProfit','hourly'].includes(key)&&Number.isFinite(value))td.className=value>0?'profit':value<0?'negative-profit':'';if(key==='runeCost')td.title=r.runeText;if(key==='capital'&&r.overLimit){td.textContent+=' ⚠';td.title='Requested quantity exceeds the item’s four-hour buy limit.';}if(key==='profit'&&!r.fresh)td.title='Missing or stale trade or rune price; adjust max price age if appropriate.';}
 fragment.append(tr);}
 if(!rows.length){const tr=document.createElement('tr');cell(tr,'No recipes match the selected Magic level and membership.').colSpan=columns.length;fragment.append(tr);}
 $('rows').replaceChildren(fragment);
}
const hr=document.createElement('tr');for(const [label,key,help] of columns){const th=document.createElement('th');th.scope='col';th.dataset.key=key;const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=label;const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);th.append(b);hr.append(th);b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):['name','output','level','buyAge','sellAge'].includes(key)?'asc':'desc';sort=key;render();});if(help)addHelp(th,help);}
$('head').append(hr);
for(const id of ['membership','level','quantity','casts','buy','sell','staff','max-age'])$(id).addEventListener('input',render);
function apply(m,p){mapping=m.data;latest=p.data.data;lastFetch=p.at;render();tick();}
function tick(){const sec=lastFetch===null?null:Math.max(0,Math.floor((Date.now()-lastFetch)/1000));$('refresh-age').textContent=sec===null?'Not refreshed yet':sec<60?sec+'s ago':Math.floor(sec/60)+'m '+sec%60+'s ago';$('refresh').disabled=!manualReady(lastAttempt,Date.now(),busy);}
async function refresh(){if(!manualReady(lastAttempt,Date.now(),busy))return;busy=true;lastAttempt=Date.now();tick();$('status').textContent='Refreshing…';
 try{const [m,p]=await Promise.all([loadMapping(),loadLatest()]);apply(m,p);$('status').textContent='Live price feed';}
 catch(e){const m=readCache('mapping',validMapping),p=cachedLatest();if(m&&p){apply(m,p);$('status').textContent='Live feed unavailable — showing cached prices';}else $('status').textContent='Market feed unavailable: '+e.message;}
 finally{busy=false;tick();}
}
$('refresh').addEventListener('click',refresh);const m=readCache('mapping',validMapping),p=cachedLatest();if(m&&p){apply(m,p);$('status').textContent='Cached snapshot';}else render();refresh();setInterval(poll,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
function poll(){tick();if(autoDue(intervalSeconds(),lastAttempt,Date.now(),busy,document.hidden))refresh();}
