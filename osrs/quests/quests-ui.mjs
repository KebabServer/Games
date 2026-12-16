import {SEED} from './quest-seed.mjs?v=1';
import {wikiLink,normalizeQuest,mergeCatalogue,selectQuests} from './quest-model.mjs?v=1';
const $=id=>document.getElementById(id),KEY='kebabserver-osrs:quest-cache-v1';
let catalogue=SEED,sort='name',direction='asc',page=0,busy=false;
const columns=[['Quest','name'],['Membership','members'],['QP','qp'],['Difficulty','difficulty'],['Length','length'],['Requirements',null],['Rewards',null]];
function cell(tr,value){const td=document.createElement('td');if(value!==undefined)td.textContent=value;tr.append(td);return td;}
function details(td,items,kind,partial){
 if(items===null){td.textContent='Data not loaded — see Wiki';return;}
 if(!items.length){td.textContent=kind==='requirements'?'No requirements listed':'No additional rewards listed';}
 else{const ul=document.createElement('ul');for(const item of items){const li=document.createElement('li');li.textContent=item;ul.append(li);}td.append(ul);}
 if(partial){const p=document.createElement('small');p.textContent='Partial summary — check Wiki';td.append(p);}
}
const header=document.createElement('tr');for(const [title,key] of columns){const th=document.createElement('th');th.scope='col';if(key){const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=title;b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):key==='qp'?'desc':'asc';sort=key;page=0;render();});th.dataset.key=key;th.append(b);}else th.textContent=title;header.append(th);}$('quest-head').append(header);
function render(){const rows=selectQuests(catalogue,{membership:$('quest-membership').value,query:$('quest-search').value,sort,direction});
 for(const th of header.querySelectorAll('th[data-key]')){const active=th.dataset.key===sort;const title=columns.find(c=>c[1]===th.dataset.key)[0];th.firstChild.textContent=title+(active?(direction==='asc'?' ↑':' ↓'):' ↕');if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');}
 const pages=Math.max(1,Math.ceil(rows.length/30));page=Math.min(page,pages-1);$('quest-count').textContent=rows.length+' matching · '+catalogue.filter(q=>!q.members).length+' F2P / '+catalogue.filter(q=>q.members).length+' members in catalogue';$('quest-page').textContent=(page+1)+' / '+pages;$('quest-prev').disabled=page===0;$('quest-next').disabled=page>=pages-1;
 const fragment=document.createDocumentFragment();for(const q of rows.slice(page*30,page*30+30)){const tr=document.createElement('tr');const td=cell(tr);const a=document.createElement('a');a.textContent=q.name;a.href=wikiLink(q.name);a.target='_blank';a.rel='noopener noreferrer';td.append(a);cell(tr,q.members?'Members':'F2P').className=q.members?'quest-members':'quest-free';cell(tr,q.qp??'—');cell(tr,q.difficulty||'—');cell(tr,q.length||'—');details(cell(tr),q.requirements,'requirements',q.partial);details(cell(tr),q.rewards,'rewards',q.partial);fragment.append(tr);}
 if(!rows.length){const tr=document.createElement('tr');cell(tr,'No matching quests.').colSpan=columns.length;fragment.append(tr);}$('quest-rows').replaceChildren(fragment);
}
for(const id of ['quest-search','quest-membership'])$(id).addEventListener('input',()=>{page=0;render();});$('quest-prev').addEventListener('click',()=>{page--;render();});$('quest-next').addEventListener('click',()=>{page++;render();});
function cached(){try{const x=JSON.parse(localStorage.getItem(KEY));return Array.isArray(x)&&x.length>100?x.filter(q=>q&&typeof q.name==='string'&&typeof q.members==='boolean'&&Array.isArray(q.requirements)&&Array.isArray(q.rewards)):[];}catch{return [];}}
const cache=cached();if(cache.length){catalogue=mergeCatalogue(SEED,cache);$('quest-status').textContent='Saved quest summaries';}else $('quest-status').textContent='Quest index loaded; loading reward and requirement summaries…';render();
function withTimeout(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Data load timed out')),ms);})]).finally(()=>clearTimeout(timer));}
async function load(){if(busy)return;busy=true;$('quest-retry').hidden=true;let error;
 // Pinned versions: use the newest source version if published; older package as fallback.
 for(const version of ['3.2.0','3.1.0','2.9.3']){try{const mod=await withTimeout(import('https://esm.sh/osrs-tools@'+version+'/quest?bundle'),15000);
 const records=mod.QuestTool.getAllQuests().map(normalizeQuest).filter(Boolean);if(records.length<100)throw Error('Incomplete package catalogue');
 catalogue=mergeCatalogue(SEED,records);try{localStorage.setItem(KEY,JSON.stringify(records));}catch{}
 $('quest-status').textContent='Quest summaries loaded (osrs-tools '+version+'); verify recent changes on the Wiki.';render();busy=false;return;
 }catch(e){error=e;}}
 $('quest-status').textContent=cache.length?'Could not update quest data; showing saved summaries.':'Detailed data unavailable; showing quest index and available summaries. Use Wiki links for missing details.';$('quest-retry').hidden=false;busy=false;
}
$('quest-retry').addEventListener('click',load);load();
