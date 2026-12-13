import {mergeMarket,selectMarket,validMapping} from './market.mjs';
import {loadMapping,loadLatest,cachedLatest,readCache,loadHourly,cachedHourly} from './api.mjs';
import {updateTrading} from './trading-ui.mjs?v=3';
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const pageSize=50;let items=[],page=0,busy=false,lastAttempt=0;
function age(t){if(!t)return '—';const m=Math.max(0,Math.floor((Date.now()/1000-t)/60));return m<1?'<1m':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d';}
function render(){
  const filtered=selectMarket(items,{query:$('search').value,membership:$('membership').value,sort:$('sort').value});
  const pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.min(page,pages-1);
  $('count').textContent=fmt(filtered.length)+' matching items';
  $('page').textContent=(page+1)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;
  const fragment=document.createDocumentFragment();
  for(const item of filtered.slice(page*pageSize,(page+1)*pageSize)){
    const tr=document.createElement('tr');const td=document.createElement('td');const link=document.createElement('a');
    link.href='https://oldschool.runescape.wiki/w/'+encodeURIComponent(item.name.replaceAll(' ','_'));link.target='_blank';link.rel='noopener noreferrer';link.textContent=item.name;td.append(link);tr.append(td);
    for(const value of [fmt(item.high),fmt(item.low),fmt(item.spread),fmt(item.highalch),fmt(item.limit),age(item.observed)]){const cell=document.createElement('td');cell.textContent=value;tr.append(cell);}fragment.append(tr);
  }
  $('rows').replaceChildren(fragment);
}
function apply(mapping,latest,hour=cachedHourly()){
  updateTrading(mapping,latest,hour);
  items=mergeMarket(mapping.data,latest.data.data);$('total').textContent=fmt(items.length);$('free').textContent=fmt(items.filter(i=>!i.members&&i.high!==null).length);
  $('bond').textContent=fmt(items.find(i=>i.id===13190)?.high);render();
}
function status(message){$('status').textContent=message;}
async function refresh(){
  if(busy||Date.now()-lastAttempt<60000)return;busy=true;lastAttempt=Date.now();$('refresh').disabled=true;status('Refreshing market data…');
  try{const [mapping,latest,hour]=await Promise.all([loadMapping(),loadLatest(),loadHourly()]);apply(mapping,latest,hour);status('Fetched '+new Date(latest.at).toLocaleTimeString()+' · '+(Date.now()-mapping.at>86400000?'cached item metadata':'live feed'));}
  catch(e){const mapping=readCache('mapping',validMapping),latest=cachedLatest();if(mapping&&latest){apply(mapping,latest);status('Live feed unavailable — cached snapshot from '+new Date(latest.at).toLocaleString());}else{status('Market feed unavailable: '+e.message+'. Check connectivity and retry in one minute.');}}
  finally{busy=false;setTimeout(()=>{$('refresh').disabled=false;},Math.max(0,60000-(Date.now()-lastAttempt)));}
}
for(const id of ['search','membership','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=0;render();});
$('prev').addEventListener('click',()=>{page--;render();});$('next').addEventListener('click',()=>{page++;render();});$('refresh').addEventListener('click',refresh);
const mapping=readCache('mapping',validMapping),latest=cachedLatest();if(mapping&&latest){apply(mapping,latest);status('Cached snapshot from '+new Date(latest.at).toLocaleString());}else render();
refresh();setInterval(()=>{if(!document.hidden)refresh();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});