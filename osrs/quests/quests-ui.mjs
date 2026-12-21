import {SEED} from './quest-seed.mjs?v=1';
import {wikiLink,normalizeQuest,selectQuests,norm} from './quest-model.mjs?v=1';
import {buildCatalogue,fetchGuide,fetchXP,fetchExact,getJSON,saveJSON,CACHE_KEY,EXACT_KEY,MAX_AGE} from './quest-wiki.mjs?v=3';
import {createCompletionTracker,COMPLETION_KEY} from './quest-progress.mjs?v=3';
const $=id=>document.getElementById(id),KEY='kebabserver-osrs:quest-cache-v1';
let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error('Storage unavailable');}};}
const progress=createCompletionTracker(storage);
const cached=getJSON(storage,KEY,[]);
let records=Array.isArray(cached)?cached.filter(q=>q&&typeof q.name==='string'&&typeof q.members==='boolean'):[],
 wiki=getJSON(storage,CACHE_KEY,{})||{},exact=getJSON(storage,EXACT_KEY,{})||{},catalogue,
 sort='order',direction='asc',page=0,busy=false,requirementsBusy=false,guideError=false,xpError=false;
if(typeof wiki!=='object'||Array.isArray(wiki))wiki={};
if(typeof exact!=='object'||Array.isArray(exact))exact={};
const loading=new Set(),errors=new Map();
const rewardDialog=$('quest-reward-dialog');
let activeRewardId=null;
const columns=[['Order','order'],['Quest','name'],['Membership','members'],['QP','qp'],['Difficulty','difficulty'],['Length','length'],['Requirements',null],['Rewards',null]];
function cell(tr,value){const td=document.createElement('td');if(value!==undefined)td.textContent=value;tr.append(td);return td;}
function link(text,href){const a=document.createElement('a');a.textContent=text;a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;}
function questURL(name){return name.includes('/')?'https://oldschool.runescape.wiki/w/'+name.split('/').map(x=>encodeURIComponent(x.replaceAll(' ','_'))).join('/'):wikiLink(name);}
function details(td,items,kind){
 if(!Array.isArray(items)){td.textContent=kind==='rewards'?'Reward data unavailable':'Requirements unavailable — open Wiki';return;}
 if(!items.length){td.textContent=kind==='requirements'?'No requirements listed':'No reward details in summary';return;}
 const ul=document.createElement('ul');for(const item of items){const li=document.createElement('li');li.textContent=item;ul.append(li);}td.append(ul);
}
const header=document.createElement('tr');
for(const [title,key] of columns){
 const th=document.createElement('th');th.scope='col';
 if(key){const b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=title;
 b.addEventListener('click',()=>{direction=sort===key?(direction==='asc'?'desc':'asc'):key==='qp'?'desc':'asc';sort=key;page=0;render();});th.dataset.key=key;th.append(b);}else th.textContent=title;
 header.append(th);
}
$('quest-head').append(header);
function updateStatus(){
 const guide=wiki.orderTime?'Wiki guide cached '+new Date(wiki.orderTime).toLocaleDateString():'October 2026 Wiki guide snapshot';
 const xp=wiki.xpTime?'Wiki XP table cached '+new Date(wiki.xpTime).toLocaleDateString():'Wiki XP/reward snapshot + November updates';
 const message=[guide,xp];
 if(busy)message.push('refreshing Wiki…');
 else if(guideError||xpError)message.push('some live data unavailable; using saved/snapshot data');
 if(requirementsBusy)message.push('loading requirements…');
 $('quest-status').textContent=message.join(' · ');
 $('quest-retry').disabled=busy;
}
function filterValue(id){return $(id).querySelector('button[aria-pressed="true"]')?.dataset.value||'all';}
function render(){
 catalogue=buildCatalogue(SEED,records,wiki,exact);
 const filter=filterValue('quest-progress-filter');
 const source=filter==='all'?catalogue:catalogue.filter(q=>progress.has(q.name)===(filter==='completed'));
 const rows=selectQuests(source,{membership:filterValue('quest-membership'),query:$('quest-search').value,sort,direction});
 for(const th of header.querySelectorAll('th[data-key]')){
   const active=th.dataset.key===sort,title=columns.find(c=>c[1]===th.dataset.key)[0];
   th.firstChild.textContent=title+(active?(direction==='asc'?' ↑':' ↓'):' ↕');
   if(active)th.setAttribute('aria-sort',direction==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');
 }
 const completed=progress.count(catalogue),total=catalogue.length,percent=total?Math.round(completed/total*100):0;
 $('quest-progress-count').textContent=completed+' / '+total+' completed';
 $('quest-progress-percent').textContent=percent+'%';
 $('quest-progress-bar').max=total||1;$('quest-progress-bar').value=completed;
 const pages=Math.max(1,Math.ceil(rows.length/30));page=Math.min(page,pages-1);
 $('quest-count').textContent=rows.length+' matching · '+catalogue.filter(q=>!q.members).length+' F2P / '+catalogue.filter(q=>q.members).length+' members · '+catalogue.filter(q=>q.order==null).length+' unranked';
 $('quest-page').textContent=(page+1)+' / '+pages;$('quest-prev').disabled=page===0;$('quest-next').disabled=page>=pages-1;
 const fragment=document.createDocumentFragment();
 for(const q of rows.slice(page*30,page*30+30)){
   const tr=document.createElement('tr'),id=norm(q.name),done=progress.has(q.name);
   if(done)tr.classList.add('quest-completed');
   const rank=cell(tr,q.order??'—');rank.className='quest-rank';if(q.order==null)rank.title='Not in available guide snapshot';
   const td=cell(tr),wrap=document.createElement('div');wrap.className='quest-name-wrap';
   const cb=document.createElement('input');cb.type='checkbox';cb.checked=done;cb.className='quest-checkbox';cb.setAttribute('aria-label','Mark '+q.name+' completed');
   cb.addEventListener('change',()=>{const saved=progress.set(q.name,cb.checked);$('quest-save-status').textContent=saved?'Completion saved in this browser.':'Could not save completion to browser storage.';render();const next=document.querySelector('[data-quest-id="'+id+'"]');if(next)next.focus({preventScroll:true});});
   cb.dataset.questId=id;
   const a=link(q.name,questURL(q.name));a.className='quest-name';wrap.append(cb,a);td.append(wrap);
   cell(tr,q.members?'Members':'F2P').className=q.members?'quest-members':'quest-free';
   cell(tr,q.qp??'—');cell(tr,q.difficulty||'—');cell(tr,q.length||'—');details(cell(tr),q.requirements,'requirements');
   const rewardCell=cell(tr);rewardCell.className='quest-reward-cell';
   const actions=document.createElement('div');actions.className='quest-reward-actions';
   const button=document.createElement('button');button.type='button';button.className='quest-reward-button';button.textContent='Load Wiki rewards';button.dataset.rewardId=id;button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','quest-reward-dialog');button.setAttribute('aria-label','Load Wiki rewards for '+q.name);
   button.addEventListener('click',()=>openReward(q));actions.append(button,link('Wiki',questURL(q.name)+'#Rewards'));rewardCell.append(actions);
   fragment.append(tr);
 }
 if(!rows.length){const tr=document.createElement('tr');cell(tr,'No matching quests.').colSpan=columns.length;fragment.append(tr);}
 $('quest-rows').replaceChildren(fragment);updateStatus();updateRewardDialog();
}
function updateRewardDialog(){
 if(!activeRewardId)return;
 const q=catalogue.find(x=>norm(x.name)===activeRewardId);
 if(!q)return;
 $('quest-reward-title').textContent=q.name+' — rewards';
 $('quest-reward-wiki').href=questURL(q.name)+'#Rewards';
 const body=$('quest-reward-details');body.replaceChildren();
 details(body,q.rewards,'rewards');
 let status=q.exact?'Wiki rewards · '+new Date(exact[activeRewardId].time).toLocaleDateString():'Saved reward summary · check Wiki for full details';
 if(loading.has(activeRewardId))status+=' · Loading Wiki rewards…';
 else if(errors.has(activeRewardId))status+=' · Could not refresh from Wiki; use the link below.';
 $('quest-reward-status').textContent=status;
}
function openReward(q){
 activeRewardId=norm(q.name);
 updateRewardDialog();
 if(!rewardDialog.open)rewardDialog.showModal();
 loadReward(q);
}
async function loadReward(q){
 const id=norm(q.name);if(loading.has(id))return;loading.add(id);errors.delete(id);updateRewardDialog();
 try{exact[id]=await fetchExact(q.name);saveJSON(storage,EXACT_KEY,exact);}
 catch{errors.set(id,true);}finally{loading.delete(id);render();}
}
$('quest-reward-close').addEventListener('click',()=>rewardDialog.close());
rewardDialog.addEventListener('click',e=>{
 if(e.target!==rewardDialog)return;
 const r=rewardDialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)rewardDialog.close();
});
rewardDialog.addEventListener('close',()=>{
 if(rewardDialog.open)return;
 const id=activeRewardId;activeRewardId=null;
 if(id){const trigger=document.querySelector('[data-reward-id="'+id+'"]');if(trigger)trigger.focus({preventScroll:true});}
});
$('quest-search').addEventListener('input',()=>{page=0;render();});
for(const id of ['quest-membership','quest-progress-filter']){
 const buttons=[...$(id).querySelectorAll('button[data-value]')];
 for(const button of buttons)button.addEventListener('click',()=>{
   if(button.getAttribute('aria-pressed')==='true')return;
   for(const option of buttons)option.setAttribute('aria-pressed',String(option===button));
   page=0;render();
 });
}
$('quest-prev').addEventListener('click',()=>{page--;render();});$('quest-next').addEventListener('click',()=>{page++;render();});
window.addEventListener('storage',e=>{if(e.key===COMPLETION_KEY||e.key===null){progress.reload();render();}});
async function refreshWiki(force=false){
 if(busy)return;
 const needGuide=force||!wiki.orderTime||Date.now()-wiki.orderTime>MAX_AGE,needXP=force||!wiki.xpTime||Date.now()-wiki.xpTime>MAX_AGE;
 if(!needGuide&&!needXP)return;
 busy=true;guideError=xpError=false;updateStatus();
 const names=catalogue.map(q=>q.name),jobs=[];
 if(needGuide)jobs.push(fetchGuide(names).then(order=>{wiki.order=order;wiki.orderTime=Date.now();}).catch(()=>{guideError=true;}));
 if(needXP)jobs.push(fetchXP(names).then(xp=>{wiki.xp=xp;wiki.xpTime=Date.now();}).catch(()=>{xpError=true;}));
 await Promise.all(jobs);saveJSON(storage,CACHE_KEY,wiki);busy=false;render();
}
function withTimeout(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Data load timed out')),ms);})]).finally(()=>clearTimeout(timer));}
async function loadRequirements(){
 if(requirementsBusy||records.length>=100)return;requirementsBusy=true;updateStatus();
 for(const version of ['3.2.0','3.1.0','2.9.3'])try{
   const mod=await withTimeout(import('https://esm.sh/osrs-tools@'+version+'/quest?bundle'),12000);
   const next=mod.QuestTool.getAllQuests().map(normalizeQuest).filter(Boolean);if(next.length<100)continue;
   records=next;saveJSON(storage,KEY,records);break;
 }catch{}
 requirementsBusy=false;render();
}
$('quest-retry').addEventListener('click',()=>{refreshWiki(true);loadRequirements();});
render();refreshWiki();loadRequirements();
