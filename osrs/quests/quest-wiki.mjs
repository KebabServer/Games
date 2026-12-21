import {norm} from './quest-model.mjs?v=1';
import {SNAPSHOT_ORDER,SNAPSHOT_REWARDS,NEW_QP,NEW_REQUIREMENTS} from './quest-wiki-snapshot.mjs?v=3';
import {NOVEMBER_UPDATES,REVIEWED} from './quest-reward-review.mjs?v=1';
export const GUIDE='https://oldschool.runescape.wiki/w/Optimal_quest_guide';
export const CACHE_KEY='kebabserver-osrs:wiki-quests-v3';
export const EXACT_KEY='kebabserver-osrs:wiki-exact-rewards-v3';
export const MAX_AGE=24*60*60*1000;
const aliases={
 "Daddy's Home (miniquest)":"Daddy's Home",
 "Recipe for Disaster (Mountain Dwarf subquest)":"Recipe for Disaster/Freeing the Mountain Dwarf",
 "Recipe for Disaster (Goblin generals subquest)":"Recipe for Disaster/Freeing the Goblin generals",
 "Recipe for Disaster (Pirate Pete subquest)":"Recipe for Disaster/Freeing Pirate Pete",
 "Recipe for Disaster (Skrach Uglogwee subquest)":"Recipe for Disaster/Freeing Skrach Uglogwee",
 "Recipe for Disaster (Sir Amik Varze subquest)":"Recipe for Disaster/Freeing Sir Amik Varze",
 "Recipe for Disaster (Evil Dave subquest)":"Recipe for Disaster/Freeing Evil Dave",
 "Recipe for Disaster (Lumbridge Guide subquest)":"Recipe for Disaster/Freeing the Lumbridge Guide",
 "Recipe for Disaster (Awowogei subquest)":"Recipe for Disaster/Freeing King Awowogei",
 "Recipe for Disaster (Defeating the Culinaromancer subquest)":"Recipe for Disaster/Defeating the Culinaromancer",
 "Recipe for Disaster (Another Cook's Quest subquest)":"Recipe for Disaster/Another Cook's Quest"
};
export const canonical=name=>aliases[name]||name;
export function getJSON(storage,key,fallback){try{const x=JSON.parse(storage.getItem(key));return x??fallback;}catch{return fallback;}}
export function saveJSON(storage,key,value){try{storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
const blank=name=>({name,members:true,qp:null,difficulty:'',length:'',requirements:null});
function mergeRewards(name,live){
 // Use the current XP table when available instead of mixing outdated fixed XP amounts.
 const fixed=/^[\d,]+(?:\.\d+)? [A-Za-z]+ XP$/;
 const offline=[...(SNAPSHOT_REWARDS[name]||[]),...(REVIEWED[name]?.rewards||[])];
 const updated=NOVEMBER_UPDATES[name]||[];
 const rewards=live?[...offline.filter(x=>!fixed.test(x)&&!x.includes(' XP choice')), ...live,...updated]:[...offline,...updated];
 return [...new Set(rewards)];
}
export function buildCatalogue(seed,records=[],wiki={},exact={}){
 const byName=new Map(seed.map(q=>[norm(q.name),q]));
 const recordMap=new Map(records.map(q=>[norm(q.name),q]));
 const snapshot=new Map(SNAPSHOT_ORDER.map(([name,qp],i)=>[norm(name),{name,qp,order:i+1}]));
 const allNames=new Map([...snapshot.values()].map(q=>[norm(q.name),q.name]));
 for(const q of seed)if(!['atheatreofblood','recipefordisaster'].includes(norm(q.name)))allNames.set(norm(q.name),q.name);
 const freshRanks=Array.isArray(wiki.order)&&wiki.order.length>=100;
 const ranks=new Map((freshRanks?wiki.order:SNAPSHOT_ORDER).map(([name,qp],i)=>[norm(canonical(name)),{qp,order:i+1}]));
 return [...allNames.entries()].map(([key,name])=>{
   const basic=byName.get(key)||blank(name), record=recordMap.get(key), rank=ranks.get(key), baseRank=snapshot.get(key);
   const live=wiki.xp?.[name], specific=exact[key];
   const rewards=specific?.rewards?.length?specific.rewards:mergeRewards(name,live);
   return {...basic,...record,name,members:basic.members,
     qp:specific?.qp??rank?.qp??NEW_QP[name]??baseRank?.qp??REVIEWED[name]?.qp??basic.qp??record?.qp??null,
     order:rank?.order??null,requirements:NEW_REQUIREMENTS[name]??record?.requirements??basic.requirements??null,
     rewards,partial:!specific?.rewards?.length,exact:!!specific?.rewards?.length};
 });
}
const clean=x=>(x||'').replace(/\s+/g,' ').trim();
function content(el){if(!el)return '';const copy=el.cloneNode(true);copy.querySelectorAll('sup.reference,.mw-editsection,.sortkey,style,script').forEach(x=>x.remove());return clean(copy.textContent);}
function parseDoc(html){return new DOMParser().parseFromString(html,'text/html');}
const knownMap=names=>new Map(names.map(name=>[norm(name),name]));
function rowName(td,known){
 const titles=[...td.querySelectorAll('a[href]')].map(a=>{let href=a.getAttribute('href')||'';try{href=decodeURIComponent(href.split('/w/').pop().split('#')[0]).replaceAll('_',' ');}catch{}return [a.getAttribute('title'),href,content(a)];}).flat();
 for(const x of [content(td),...titles])if(x){const name=known.get(norm(canonical(x)));if(name)return name;}
 return null;
}
export function parseGuide(html,names){
 const known=knownMap(names),doc=parseDoc(html);let best=[];
 for(const table of doc.querySelectorAll('table')){
   const result=[],seen=new Set();let qpIndex=-1;
   for(const tr of table.rows){
     const cells=[...tr.cells];
     if(cells.some(x=>x.tagName==='TH')){
       const i=cells.findIndex(x=>/^(quest points?|qp)$/i.test(content(x)));if(i!==-1)qpIndex=i;
       if(qpIndex===-1){const j=cells.findIndex(x=>/quest points? (?:gained|awarded|reward)/i.test(content(x)));if(j!==-1)qpIndex=j;}
     }
     if(!cells.length||cells.every(c=>c.tagName==='TH'))continue;
     // Quest/activity is normally the first cell; permit a leading number column.
     const name=rowName(cells[0],known)||(cells[1]&&rowName(cells[1],known));
     if(!name||seen.has(name))continue;
     seen.add(name);
     const text=qpIndex>=0?content(cells[qpIndex]):'';
     const points=/^\+?\d+$/.test(text)?Number(text):null;
     result.push([name,points!==null&&points<=10?points:null]);
   }
   if(result.length>best.length)best=result;
 }
 if(best.length<Math.floor(names.length*0.8))throw Error('Wiki guide structure changed or incomplete');
 return best;
}
const skills=['Agility','Attack','Construction','Cooking','Crafting','Defence','Farming','Firemaking','Fishing','Fletching','Herblore','Hitpoints','Hunter','Magic','Mining','Prayer','Ranged','Runecraft','Sailing','Slayer','Smithing','Strength','Thieving','Woodcutting'];
export function parseXP(html,names){
 const doc=parseDoc(html),known=knownMap(names),result={};let count=0;
 for(const table of doc.querySelectorAll('table')){
   let skill=null,questIndex=-1,xpIndex=-1;
   for(const tr of table.rows){
     const cells=[...tr.cells];
     if(cells.some(x=>x.tagName==='TH')){
       const headers=cells.map(content);
       const q=headers.findIndex(x=>/^Quest$/i.test(x)),xp=headers.findIndex(x=>/experience reward/i.test(x));
       const skillName=skills.find(s=>headers.some(h=>new RegExp('^'+s+'\\s+requirement','i').test(h)));
       if(q>=0&&xp>=0&&skillName){skill=skillName;questIndex=q;xpIndex=xp;}
       continue;
     }
     if(!skill||!cells[questIndex]||!cells[xpIndex])continue;
     const name=rowName(cells[questIndex],known),amount=content(cells[xpIndex]);
     if(!name||!/^\d[\d,]*(?:\.\d+)?$/.test(amount))continue;
     const value=Number(amount.replaceAll(',','')).toLocaleString('en-US')+' '+skill+' XP';
     (result[name]??=[]).push(value);count++;
   }
 }
 if(count<200||Object.keys(result).length<100)throw Error('Wiki XP tables incomplete');
 for(const name of Object.keys(result))result[name]=[...new Set(result[name])];
 return result;
}
export function parseExactRewards(html){
 const doc=parseDoc(html);
 const anchor=doc.getElementById('Rewards')||[...doc.querySelectorAll('h2,h3')].find(x=>content(x)==='Rewards');
 if(!anchor)throw Error('Rewards section not found');
 const heading=anchor.closest('h2,h3,h4')||anchor;
 const wrapper=heading.closest('.mw-heading')||heading;
 const level=Number(heading.tagName.slice(1))||2,rewards=[];
 for(let el=wrapper.nextElementSibling;el;el=el.nextElementSibling){
   const h=el.matches('h1,h2,h3,h4,h5,h6')?el:el.matches('.mw-heading')?el.querySelector('h1,h2,h3,h4,h5,h6'):null;
   if(h&&Number(h.tagName.slice(1))<=level)break;
   if(el.matches('ul,ol'))for(const li of el.children){const s=content(li);if(s)rewards.push(s);}
   else if(el.matches('p,dl,table')){const s=content(el);if(s)rewards.push(s);}
 }
 if(!rewards.length)throw Error('No readable rewards');
 const qpMatch=rewards.map(x=>x.match(/^(\d+)\s+Quest points?\b/i)).find(Boolean);
 return {rewards:[...new Set(rewards)],qp:qpMatch?Number(qpMatch[1]):null,time:Date.now()};
}
async function fetchWiki(page){
 const url=new URL('https://oldschool.runescape.wiki/api.php');
 url.search=new URLSearchParams({action:'parse',page,prop:'text',format:'json',origin:'*',disableeditsection:'1'});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),13000);
 try{const response=await fetch(url,{signal:controller.signal,credentials:'omit'});
 if(!response.ok)throw Error('Wiki HTTP '+response.status);
 const data=await response.json(),html=data?.parse?.text?.['*'];
 if(!html)throw Error('Wiki response missing page text');return html;
 }finally{clearTimeout(timer);}
}
export async function fetchGuide(names){return parseGuide(await fetchWiki('Optimal_quest_guide'),names);}
export async function fetchXP(names){return parseXP(await fetchWiki('Quest_experience_rewards'),names);}
export async function fetchExact(name){return parseExactRewards(await fetchWiki(name));}
