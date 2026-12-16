import {applyRewardReview,UPDATE_SOURCE,UPDATE_SOURCE_2} from './quest-reward-review.mjs?v=1';
import {SEED} from './quest-seed.mjs?v=1';
import {wikiLink,normalizeQuest,mergeCatalogue,selectQuests} from './quest-model.mjs?v=1';
const $=id=>document.getElementById(id),KEY='kebabserver-osrs:quest-cache-v1';
let catalogue=SEED,sort='name',direction='asc',page=0,busy=false;
const columns=[['Quest','name'],['Membership','members'],['QP','qp'],['Difficulty','difficulty'],['Length','length'],['Requirements',null],['Rewards',null]];
function cell(tr,value){const td=document.createElement('td');if(value!==undefined)td.textContent=value;tr.append(td);return td;}
function details(td,items,kind,partial){
 if(items===null){td.textContent=kind==='rewards'?'Not verified — open Wiki rewards':'Requirements unavailable — open Wiki';return;}
 if(!items.length){td.textContent=kind==='requirements'?'No requirements listed':'No verified reward data';}
 else{const ul=document.createElement('ul');for(const item of items){const li=document.createElement('li');li.textContent=item;ul.append(li);}td.append(ul);}
 if(partial){const p=document.createElement('small');p.textContent='Partial summary — check Wiki';td.append(p);}
}
const header=document.createElement('tr');for(const [title,key] of columns){const th=document.createElement('th');th.scope='col';if(key){const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=title;b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):key==='qp'?'desc':'asc';sort=key;page=0;render();});th.dataset.key=key;th.append(b);}else th.textContent=title;header.append(th);}$('quest-head').append(header);
function render(){const reviewedCatalogue=applyRewardReview(catalogue);const rows=selectQuests(reviewedCatalogue,{membership:$('quest-membership').value,query:$('quest-search').value,sort,direction});
 for(const th of header.querySelectorAll('th[data-key]')){const active=th.dataset.key===sort;const title=columns.find(c=>c[1]===th.dataset.key)[0];th.firstChild.textContent=title+(active?(direction==='asc'?' ↑':' ↓'):' ↕');if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');}
 const pages=Math.max(1,Math.ceil(rows.length/30));page=Math.min(page,pages-1);$('quest-count').textContent=rows.length+' matching · '+catalogue.filter(q=>!q.members).length+' F2P / '+catalogue.filter(q=>q.members).length+' members in catalogue · '+reviewedCatalogue.filter(q=>q.reviewed).length+' with reviewed reward details';$('quest-page').textContent=(page+1)+' / '+pages;$('quest-prev').disabled=page===0;$('quest-next').disabled=page>=pages-1;
 const fragment=document.createDocumentFragment();for(const q of rows.slice(page*30,page*30+30)){const tr=document.createElement('tr');const td=cell(tr);const a=document.createElement('a');a.textContent=q.name;a.href=wikiLink(q.name);a.target='_blank';a.rel='noopener noreferrer';td.append(a);cell(tr,q.members?'Members':'F2P').className=q.members?'quest-members':'quest-free';cell(tr,q.qp??'—');cell(tr,q.difficulty||'—');cell(tr,q.length||'—');details(cell(tr),q.requirements,'requirements',q.partial);const rewardCell=cell(tr);details(rewardCell,q.rewards,'rewards',q.partial);const link=document.createElement('a');link.textContent='Full Wiki rewards';link.href=wikiLink(q.name)+'#Rewards';link.target='_blank';link.rel='noopener noreferrer';rewardCell.append(link);if(q.updateAdded){const note=document.createElement('small');const source=document.createElement('a');source.textContent='3 Nov 2026 XP update';source.href=UPDATE_SOURCE;source.target='_blank';source.rel='noopener noreferrer';note.append(source);rewardCell.append(note);}if($('show-legacy-rewards').checked&&q.legacyRewards.length){const d=document.createElement('details'),s=document.createElement('summary');s.textContent='Unchecked older data (may overlap)';d.append(s);details(d,q.legacyRewards,'rewards',true);rewardCell.append(d);}fragment.append(tr);}
 if(!rows.length){const tr=document.createElement('tr');cell(tr,'No matching quests.').colSpan=columns.length;fragment.append(tr);}$('quest-rows').replaceChildren(fragment);
}
for(const id of ['quest-search','quest-membership','show-legacy-rewards'])$(id).addEventListener('input',()=>{page=0;render();});$('quest-prev').addEventListener('click',()=>{page--;render();});$('quest-next').addEventListener('click',()=>{page++;render();});
function cached(){try{const x=JSON.parse(localStorage.getItem(KEY));return Array.isArray(x)&&x.length>100?x.filter(q=>q&&typeof q.name==='string'&&typeof q.members==='boolean'&&Array.isArray(q.requirements)&&Array.isArray(q.rewards)):[];}catch{return [];}}
const cache=cached();if(cache.length){catalogue=mergeCatalogue(SEED,cache);$('quest-status').textContent='Saved requirements · partial reward review';}else $('quest-status').textContent='Quest index loaded; loading older requirement data…';render();
function withTimeout(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Data load timed out')),ms);})]).finally(()=>clearTimeout(timer));}
async function load(){if(busy)return;busy=true;$('quest-retry').hidden=true;let error;
 // Pinned versions: use the newest source version if published; older package as fallback.
 for(const version of ['3.2.0','3.1.0','2.9.3']){try{const mod=await withTimeout(import('https://esm.sh/osrs-tools@'+version+'/quest?bundle'),15000);
 const records=mod.QuestTool.getAllQuests().map(normalizeQuest).filter(Boolean);if(records.length<100)throw Error('Incomplete package catalogue');
 catalogue=mergeCatalogue(SEED,records);try{localStorage.setItem(KEY,JSON.stringify(records));}catch{}
 $('quest-status').textContent='Requirements loaded (osrs-tools '+version+'); reward review is partial. Unverified old rewards are hidden.';render();busy=false;return;
 }catch(e){error=e;}}
 $('quest-status').textContent=cache.length?'Could not update requirements; showing saved data and reviewed rewards.':'Requirements source unavailable; reviewed rewards and Wiki links still available.';$('quest-retry').hidden=false;busy=false;
}
$('quest-retry').addEventListener('click',load);load();
