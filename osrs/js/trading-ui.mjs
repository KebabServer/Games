import {createLimitTracker,cooldownText,applyLimitMarks,activeFirst,LIMIT_KEY,markedLimitSummary} from './buy-limits.mjs?v=2';
import {createFavorites,filterFavorites,FAVORITES_KEY} from './favorites.mjs?v=1';
import {smartFlipping} from './smart-flipping.mjs?v=1';
import {smartAlchemy} from './smart-alchemy.mjs?v=1';
import {createItemSelection} from './item-copy.mjs?v=1';
import {addHelp} from './help-v2.mjs?v=21';
import {opportunities,sortRows,priceCheck} from './trading.mjs?v=15';
const $=id=>document.getElementById(id);
const itemSelection=createItemSelection($('trade-rows'),$('copy-status'));
let storage=null;try{storage=localStorage;}catch{}
const limitTracker=createLimitTracker(storage);
const favorites=createFavorites(storage);
function favoriteControl(td,r){
 const marked=favorites.has(r.id),b=document.createElement('button');
 b.type='button';b.className='favorite-star';b.textContent=marked?'★':'☆';b.setAttribute('aria-pressed',String(marked));
 b.title=(marked?'Remove from':'Add to')+' favorites';b.setAttribute('aria-label',(marked?'Remove ':'Favorite ')+r.name+(marked?' from favorites':''));
 b.addEventListener('click',()=>{favorites.set(r.id,!favorites.has(r.id));render();});td.append(b);
}
function updateFavoriteSummary(){$('favorite-count').textContent=fmt(favorites.count())+' saved'+(favorites.persistent?'':' · session only');}

function limitControl(tr,td,r){
 const expiry=limitTracker.expiry(r.id);
 const wrap=document.createElement('span');wrap.className='limit-control';
 const mark=document.createElement('input');mark.type='checkbox';mark.className='limit-check';mark.checked=expiry!==null;
 mark.title='Mark GE buy limit reached';mark.setAttribute('aria-label','GE buy limit reached: '+r.name);
 mark.addEventListener('change',()=>{limitTracker.set(r.id,mark.checked,numeric('limit-minutes',240,1,240));render();});
 wrap.append(mark);td.append(wrap);
 if(expiry!==null){tr.classList.add('limit-reached');const time=document.createElement('span');time.className='limit-countdown';time.dataset.limitExpiry=String(expiry);time.textContent=cooldownText(expiry);time.title='Estimated reset: '+new Date(expiry).toLocaleString();td.append(time);}
}
function updateLimitSummary(){const {count,total,unknown}=markedLimitSummary(mapping,limitTracker);
 $('limit-total').textContent=fmt(total);
 $('limit-summary').textContent=fmt(count)+' marked'+(unknown?' · '+fmt(unknown)+' limits unknown':'')+(limitTracker.persistent?'':' · session only');}
function updateLimitTimers(){if(limitTracker.prune()){render();return;}for(const el of $('trade-rows').querySelectorAll('[data-limit-expiry]'))el.textContent=cooldownText(Number(el.dataset.limitExpiry));}

const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const numeric=(id,fallback,min,max)=>{const s=$(id).value;const n=s===''?fallback:Number(s);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):fallback;};
const headingHelp={"Flip qty":"smartFlipQty","Flip capital":"smartFlipCapital","Two-side volume":"smartFlipVolume","Flip plan profit":"smartFlipProfit","Offer":"targetBuy","Plan profit":"smartPlanProfit","Qty":"smartQty","Capital":"smartCapital","Side volume":"smartVolume","Max alc b/o":"maxAlcBuy","High alch value":"alchValue","Buy price age":"buyAge","Sell price age":"sellAge","Low alc profit (insta)":"lowInsta","Low alc profit (Slow buy)":"lowSlow","Low alch value":"lowValue","Low cost incl. runes":"lowCost","Low cast-rate GP/h":"lowHourly","Instant-buy":"buy","Instant-sell":"sell","Cost incl. runes":"cost","Target buy":"targetBuy","Target sell":"targetSell","Alch value":"alchValue","GE tax":"tax","Alc profit (insta)":"alcInsta","Alc profit (Slow buy)":"alcSlow","Flip profit (net)":"profit","ROI":"roi","4h limit":"limit","Profit / limit":"batch","Cast-rate GP/h":"hourly","1h volume":"volume","Age":"age"};
const sortKeys={"Target buy":"targetBuy","Target sell":"targetSell","Flip qty":"quantity","Flip capital":"capital","Two-side volume":"liquidity","Flip plan profit":"planProfit","Offer":"target","Profit / item":"profit","Plan profit":"planProfit","Qty":"quantity","Capital":"capital","Side volume":"sideVolume","Max alc b/o":"maxAlcBuy","High alch value":"highalch","Buy price age":"buyTime","Sell price age":"sellTime","Low alc profit (insta)":"alcInsta","Low alc profit (Slow buy)":"alcSlow","Low alch value":"output","Low cost incl. runes":"cost","Low cast-rate GP/h":"hourly","Item":"name","Flip profit (net)":"profit","Alc profit (insta)":"alcInsta","Alc profit (Slow buy)":"alcSlow","Instant-buy":"instantBuy","Instant-sell":"instantSell","Cost incl. runes":"cost","Alch value":"output","GE tax":"tax","ROI":"roi","4h limit":"limit","Profit / limit":"batch","Cast-rate GP/h":"hourly","1h volume":"volume","Age":"age"};
const sorting={smartflip:{label:'Flip plan profit',direction:'desc'},smart:{label:'Plan profit',direction:'desc'},price:{label:"Item",direction:"asc"},lowalchemy:{label:'Low alc profit (insta)',direction:'desc'},alchemy:{label:'Alc profit (insta)',direction:'desc'},flip:{label:'Flip profit (net)',direction:'desc'}};
let headingMode=null;
let mode='alchemy',marketMembership='all',tradeMembership='free',page=0,mapping=[],latest={},hour=null,latestAt=0;
function cell(tr,value,tag='td'){const td=document.createElement(tag);td.textContent=value;tr.append(td);return td;}
function metric(tr,value){const td=cell(tr,fmt(value));if(Number.isFinite(value))td.className=value>0?'profit':value<0?'negative-profit':'';return td;}
const visibilityKey='kebabserver-ge:show-low-alchemy';
function readVisibility(){try{return localStorage.getItem(visibilityKey)==='true';}catch{return false;}}
function setLowVisibility(show){$('low-alchemy-controls').hidden=!show;if(!show&&mode==='lowalchemy'){mode='alchemy';page=0;}}
$('show-low-alchemy').checked=readVisibility();setLowVisibility($('show-low-alchemy').checked);
$('show-low-alchemy').addEventListener('change',()=>{const show=$('show-low-alchemy').checked;try{localStorage.setItem(visibilityKey,String(show));}catch{}setLowVisibility(show);render();});
function switchMode(next){
 if(mode==='price')marketMembership=$('trade-membership').value;else tradeMembership=$('trade-membership').value;
 mode=next;$('trade-membership').value=mode==='price'?marketMembership:tradeMembership;page=0;render();
}
function ageText(t,now){if(!Number.isFinite(t))return '—';const m=Math.max(0,Math.floor((now-t)/60));return (m>=1440?Math.floor(m/1440)+'d '+Math.floor(m%1440/60)+'h':m>=60?Math.floor(m/60)+'h '+m%60+'m':m+'m');}
const disableVolumeKey='kebabserver-ge:disable-hourly-volume';
function readDisableVolume(){try{return localStorage.getItem(disableVolumeKey)==='true';}catch{return false;}}
$('disable-hourly-volume').checked=readDisableVolume();
export function hourlyVolumeEnabled(){return !$('disable-hourly-volume').checked;}
$('disable-hourly-volume').addEventListener('change',()=>{
 try{localStorage.setItem(disableVolumeKey,String(!hourlyVolumeEnabled()));}catch{}
 page=0;render();
});
function render(){
 const now=Math.floor(Date.now()/1000);
 const volumeEnabled=hourlyVolumeEnabled();
 const volumeUsable=volumeEnabled&&hour&&Number.isFinite(hour.data.timestamp)&&hour.data.timestamp<=now&&now-hour.data.timestamp<=10800;
 const priceMode=mode==='price',smart=mode==='smart',smartFlip=mode==='smartflip',lowMode=mode==='lowalchemy',alch=mode==='alchemy'||lowMode||smart;
 const maxCasts=lowMode?2000:1200;$('casts').max=String(maxCasts);if(Number($('casts').value)>maxCasts)$('casts').value=String(maxCasts);
 const options={mode,membership:$('trade-membership').value,query:$('trade-search').value,minProfit:numeric('trade-min-profit',1,0,1e9),minVolume:volumeEnabled?numeric('trade-volume',20,0,1e9):0,maxAge:numeric('trade-age',60,1,1440),fireStaff:$('fire-staff').checked,casts:numeric('casts',1000,1,maxCasts),now};
 const vol=volumeUsable?hour.data.data:{};
 const flipOptions={...options,volumeEnabled,budget:numeric('smart-budget',1000000,1,1e12),volumeShare:numeric('smart-share',10,1,100),minRoi:Math.max(0,Math.min(100,Number($('smart-flip-roi').value)||0)),conservative:$('smart-flip-average').checked};
 const result=smartFlip?{...smartFlipping(mapping,latest,vol,flipOptions),runeCost:opportunities([],latest,{},options).runeCost}:smart?smartAlchemy(mapping,latest,vol,{...options,volumeEnabled,budget:numeric('smart-budget',1000000,1,1e12),method:$('smart-method').value,volumeShare:numeric('smart-share',10,1,100)}):opportunities(mapping,latest,vol,{...options,mode:priceMode?'alchemy':mode});
 const {rows:opportunityRows,runeCost,spellCost}=result;
 limitTracker.prune();updateLimitSummary();updateFavoriteSummary();
 const filtered=applyLimitMarks(filterFavorites(priceMode?priceCheck(mapping,latest,vol,options):opportunityRows,favorites,$('favorites-only').checked),limitTracker,smart||smartFlip);
 $('nature-price').textContent=fmt(runeCost)+' GP';$('spell-cost').textContent='Spell cost: '+fmt(spellCost)+' GP';
 $('trade-status').textContent=(latestAt?'Price snapshot: '+new Date(latestAt).toLocaleTimeString() :'Waiting for market data')+(volumeEnabled?' · '+(volumeUsable?'Volume hour: '+new Date(hour.data.timestamp*1000).toLocaleString():'Hourly volume unavailable or stale'):' · Hourly volume disabled');
 $('smart-settings').hidden=!(smart||smartFlip);$('smart-method-label').hidden=!smart;$('smart-flip-roi-label').hidden=!smartFlip;$('smart-flip-average-label').hidden=!smartFlip||!volumeEnabled;$('smart-flip-tab').setAttribute('aria-pressed',String(smartFlip));$('smart-share-label').hidden=!volumeEnabled;$('smart-tab').setAttribute('aria-pressed',String(smart));
 $('volume-filter').hidden=!volumeEnabled;$('trade-volume').disabled=!volumeEnabled;
 $('alch-settings').hidden=!alch;$('opportunity-filters').hidden=priceMode;$('price-tab').setAttribute('aria-pressed',String(priceMode));$('alchemy-tab').setAttribute('aria-pressed',String(mode==='alchemy'));$('low-alchemy-tab').setAttribute('aria-pressed',String(lowMode));$('flip-tab').setAttribute('aria-pressed',String(mode==='flip'));
 $('trade-explanation').textContent=smartFlip?'Patient buy and resale plans, ranked by net batch profit. Each row independently uses your available budget; do not buy every row at once.':smart?'High Alchemy buy plans (55 Magic). Choose your budget and buy method. Each row is an independent one-hour plan, not a combined shopping list.':priceMode?'Browse every GE-listed item, including unprofitable and inactive items. Prices are last observed trades, not guaranteed offers.':lowMode?'21 Magic required. Compare instant-buy and slow-buy Low Alchemy profit, including rune costs.':alch?'55 Magic required. Compare instant-buy and slow-buy alchemy profit; estimates include rune costs.':'Patient flip: place a buy near the observed instant-sell price, then sell near the instant-buy price. Both sides must be fresh.';
 $('trade-note').textContent=smartFlip?(volumeEnabled?'Quantity is capped by budget, unused four-hour GE buy limit and your chosen share of the smaller hourly trade side. With conservative pricing enabled, hourly averages can narrow the observed spread when both averages are available.':'Hourly volume disabled: quantities are theoretical budget/limit ceilings; liquidity is unknown.')+' Both latest prices must be at most 10 minutes old (or your stricter age filter). Tax is deducted. No guaranteed fills or completion time; test a small trade first.':smart?(volumeEnabled?'Quantity is capped by budget including runes, casts/hour, the listed four-hour buy limit and your chosen share of the latest hourly side volume.':'Hourly volume is disabled: quantities are budget/cast/buy-limit upper bounds only; liquidity is unknown.')+' Prices and rune quotes must be no more than 10 minutes old (or your stricter age filter). Test a small offer first; no fill guarantee.':priceMode?'Price checking ignores profit, volume and freshness filters. Check each price age before trading. A dash means no observation is available.':lowMode?'Low Alchemy produces 31 Magic XP per cast. Cast-rate estimate ignores item and rune supply constraints.':alch?'High alchemy produces 65 Magic XP per cast. Cast-rate estimate ignores item and rune supply constraints.':'Net flip profit is the instant-buy price minus the instant-sell price and GE tax (2%, rounded down, capped at 5m per item). Known exempt items are untaxed; other items are conservatively taxed. Bonds excluded due to special resale rules.';
 const headings=smartFlip?['Age','Item','Flip plan profit','Target buy','Target sell','Flip qty','Flip capital','Profit / item','GE tax','ROI','4h limit','Instant-buy','Instant-sell',...(volumeEnabled?['Two-side volume']:[])]:smart?['Age','Item','Plan profit','Offer','Qty','Capital','Profit / item','Max alc b/o','Instant-buy','Instant-sell','ROI','4h limit',...(volumeEnabled?['Side volume']:[])]:priceMode?['Item','Instant-buy','Instant-sell','High alch value',...($('show-low-alchemy').checked?['Low alch value']:[]),'4h limit',...(volumeEnabled?['1h volume']:[]),'Buy price age','Sell price age']:['Age','Item',...(!alch?['Flip profit (net)']:[]),...(lowMode?['Low alc profit (insta)','Low alc profit (Slow buy)']:['Alc profit (insta)','Alc profit (Slow buy)']),...(alch?['Max alc b/o']:[]),'Instant-buy','Instant-sell',...(lowMode?['Low cost incl. runes','Low alch value']:alch?['Cost incl. runes','Alch value']:[]),...(!alch?['GE tax']:[]),'ROI','4h limit','Profit / limit',...(lowMode?['Low cast-rate GP/h']:alch?['Cast-rate GP/h']:[]),...(volumeEnabled?['1h volume']:[])];
 if(!headings.includes(sorting[mode].label))sorting[mode]={label:smartFlip?'Flip plan profit':smart?'Plan profit':priceMode?'Item':lowMode?'Low alc profit (insta)':alch?'Alc profit (insta)':'Flip profit (net)',direction:priceMode?'asc':'desc'};
 const selected=sorting[mode];
 const ranked=sortRows(filtered,priceMode&&selected.label==='Low alch value'?'lowalch':sortKeys[selected.label],selected.direction);
 const rows=smart||smartFlip?activeFirst(ranked):ranked;
 $('ranking-label').textContent=selected.label+(selected.direction==='asc'?' ↑':' ↓');
 const headingSignature=mode+'|'+headings.join('|');if(headingMode!==headingSignature){const hr=document.createElement('tr');for(const h of headings){const th=document.createElement('th');th.scope='col';th.dataset.sortLabel=h;if(h==='Item')th.classList.add('scanner-item');if(h==='Age')th.classList.add('scanner-age');const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=h;const indicator=document.createElement('span');indicator.className='sort-indicator';indicator.setAttribute('aria-hidden','true');b.append(indicator);th.append(b);hr.append(th);
 b.addEventListener('click',()=>{const current=sorting[mode];sorting[mode]={label:h,direction:current.label===h?(current.direction==='asc'?'desc':'asc'):(h==='Item'||h.toLowerCase().endsWith('age')?'asc':'desc')};page=0;render();});
 if(headingHelp[h])addHelp(th,headingHelp[h]);
 }$('trade-head').replaceChildren(hr);headingMode=headingSignature;}
 for(const th of $('trade-head').querySelectorAll('th[data-sort-label]')){const active=th.dataset.sortLabel===selected.label;const btn=th.querySelector('.sort-header');if(active)th.setAttribute('aria-sort',selected.direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');btn.querySelector('.sort-indicator').textContent=active?(selected.direction==='asc'?' ↑':' ↓'):' ↕';btn.setAttribute('aria-label',th.dataset.sortLabel+', sort '+(active?(selected.direction==='asc'?'descending':'ascending'):(th.dataset.sortLabel==='Item'||th.dataset.sortLabel.toLowerCase().endsWith('age')?'ascending':'descending')));}
 const pages=Math.max(1,Math.ceil(rows.length/50));page=Math.max(0,Math.min(page,pages-1));$('trade-count').textContent=fmt(rows.length)+(priceMode?' matching items':' matching opportunities');$('trade-page').textContent=(page+1)+' / '+pages;$('trade-prev').disabled=page===0;$('trade-next').disabled=page>=pages-1;
 const fragment=document.createDocumentFragment();
 for(const r of rows.slice(page*50,page*50+50)){const tr=document.createElement('tr');if(!priceMode)cell(tr,ageText(r.observed,now)).className='scanner-age';const td=document.createElement('td');td.className='scanner-item';limitControl(tr,td,r);favoriteControl(td,r);td.append(itemSelection.button(tr,r.id,r.name));tr.append(td);
 if(smartFlip){metric(tr,r.planProfit);cell(tr,fmt(r.targetBuy));cell(tr,fmt(r.targetSell));cell(tr,fmt(r.quantity));cell(tr,fmt(r.capital));metric(tr,r.profit);cell(tr,fmt(r.tax));cell(tr,r.roi.toFixed(2)+'%');cell(tr,fmt(r.limit));cell(tr,fmt(r.instantBuy));cell(tr,fmt(r.instantSell));if(volumeEnabled)cell(tr,fmt(r.liquidity));fragment.append(tr);continue;}
 if(smart){metric(tr,r.planProfit);cell(tr,fmt(r.target));cell(tr,fmt(r.quantity));cell(tr,fmt(r.capital));metric(tr,r.profit);cell(tr,fmt(r.maxAlcBuy));cell(tr,fmt(r.instantBuy));cell(tr,fmt(r.instantSell));cell(tr,r.roi.toFixed(2)+'%');cell(tr,fmt(r.limit));if(volumeEnabled)cell(tr,fmt(r.sideVolume));fragment.append(tr);continue;}
 if(priceMode){cell(tr,fmt(r.instantBuy));cell(tr,fmt(r.instantSell));cell(tr,fmt(r.highalch));if($('show-low-alchemy').checked)cell(tr,fmt(r.lowalch));cell(tr,fmt(r.limit));if(volumeEnabled)cell(tr,fmt(r.volume));cell(tr,ageText(r.buyTime,now));cell(tr,ageText(r.sellTime,now));fragment.append(tr);continue;}
 if(!alch)metric(tr,r.profit);metric(tr,r.alcInsta);metric(tr,r.alcSlow);if(alch)cell(tr,fmt(r.maxAlcBuy));cell(tr,fmt(r.instantBuy));cell(tr,fmt(r.instantSell));if(alch){cell(tr,fmt(r.cost));cell(tr,fmt(r.output));}if(!alch)cell(tr,fmt(r.tax));cell(tr,r.roi.toFixed(2)+'%');cell(tr,fmt(r.limit));cell(tr,fmt(r.batch));if(alch)cell(tr,fmt(r.hourly));if(volumeEnabled)cell(tr,fmt(r.volume));fragment.append(tr);}
 if(!rows.length){const tr=document.createElement('tr');const td=cell(tr,$('favorites-only').checked?'No favorites match this view. Try Price Check or adjust filters.':(smart||smartFlip)?(volumeEnabled&&!volumeUsable?'Hourly volume unavailable. Wait for fresh volume or disable it in options.':result.reason||'No qualifying purchase plans.'):priceMode?'No matching items. Check your search, membership filter or data connection.':'No matching opportunities. Check data availability or adjust filters.');td.colSpan=headings.length;fragment.append(tr);}
 $('trade-rows').replaceChildren(fragment);
}
export function updateTrading(m,p,h){mapping=m.data;latest=p.data.data;latestAt=p.at;hour=h;render();}
for(const id of ['trade-search','trade-membership','trade-min-profit','trade-volume','trade-age','fire-staff','casts','smart-budget','smart-method','smart-share','smart-flip-roi','smart-flip-average','favorites-only'])$(id).addEventListener('input',()=>{page=0;render();});
$('low-alchemy-tab').addEventListener('click',()=>{if($('show-low-alchemy').checked)switchMode('lowalchemy');});
$('smart-flip-tab').addEventListener('click',()=>switchMode('smartflip'));
$('smart-tab').addEventListener('click',()=>switchMode('smart'));
$('price-tab').addEventListener('click',()=>switchMode('price'));
$('alchemy-tab').addEventListener('click',()=>switchMode('alchemy'));$('flip-tab').addEventListener('click',()=>switchMode('flip'));$('trade-prev').addEventListener('click',()=>{page--;render();});$('trade-next').addEventListener('click',()=>{page++;render();});render();

setInterval(updateLimitTimers,1000);
window.addEventListener('storage',e=>{if(e.key===LIMIT_KEY||e.key===FAVORITES_KEY||e.key===null){limitTracker.sync();favorites.sync();render();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){limitTracker.sync();favorites.sync();render();}});
