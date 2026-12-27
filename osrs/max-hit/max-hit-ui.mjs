import {enemies,enemyFor,againstEnemy,attackRolls,incomingRolls} from './accuracy.mjs?v=5';
import {slots,equipped,withGear,rankSlot} from './loadout.mjs?v=5';
import {MODES,BOOSTS,PRAYERS,STYLES,SETS,TARGETS,SPELLS,sanitize} from './max-hit-model.mjs?v=2';
import {COMPARE_DEFAULTS,compareAll,compareWeapon,requirementText,CATALOG} from './weapon-comparison.mjs?v=5';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const storageKey='osrs-weapon-comparison-v2',names={melee:'Melee',ranged:'Ranged',magic:'Magic'};
let mode='melee',setups=Object.fromEntries(MODES.map(m=>[m,{...COMPARE_DEFAULTS[m]}]));
const defaultFilters=()=>({world:'all',lower:false,usable:false,restricted:false,query:'',sort:'dps',dir:-1});
let filters=Object.fromEntries(MODES.map(m=>[m,defaultFilters()])),openId=null;
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
 if(saved){
  if(MODES.includes(saved.mode))mode=saved.mode;
  for(const m of MODES){setups[m]={...COMPARE_DEFAULTS[m],...saved.setups?.[m]};delete setups[m].chance;filters[m]={...defaultFilters(),...saved.filters?.[m],query:''};}
 }else{
  const prev=JSON.parse(localStorage.getItem('osrs-max-hit-calculator-v1')||'null');
  if(prev){if(MODES.includes(prev.mode))mode=prev.mode;for(const m of MODES){const old=sanitize(m,prev.setups?.[m]);setups[m]={...COMPARE_DEFAULTS[m],...old,bonus:0,style:m==='melee'?'best':old.style,spell:m==='magic'&&SPELLS.find(x=>x.id===old.spell)?.group==='Powered staves'?'fire-blast':old.spell};}}
 }
}catch{}
function save(){try{localStorage.setItem(storageKey,JSON.stringify({mode,setups,filters}));$('storage-status').textContent='Each style and its filters are saved in this browser.'}catch{$('storage-status').textContent='Browser storage unavailable. Settings are temporary.'}}
const num=(key,label,min,max,help='',step=1)=>({key,label,min,max,step,help,type:'number'});
const sel=(key,label,options,help='',wide=false)=>({key,label,options,help,wide,type:'select'});
const chk=(key,label)=>({key,label,type:'check'});
function fieldsFor(m,s){
 const stat=m==='melee'?'Strength':m==='ranged'?'Ranged':'Magic';
 const main=[num('level',stat+' level',1,99),num('defence','Defence level',1,99)];
 if(m==='melee')main.push(num('attack','Attack level',1,99,'Used for accuracy and weapon requirements.'));
 main.push(sel('boost','Potion / boost',BOOSTS[m]));
 if(s.boost==='custom')main.push(num('customBoost','Custom level change',-99,50));
 main.push(sel('prayer','Prayer',PRAYERS[m]));
 main.push(num('bonus',m==='magic'?'Extra gear damage (%)':m==='ranged'?'Extra ranged strength':'Extra strength bonus',m==='magic'?0:-64,m==='magic'?100:400,'Extra bonus beyond selected equipment.',m==='magic'?.1:1));
 const enemy=enemyFor(s);
 main.push(sel('enemy','Enemy',Object.entries(enemies).map(([id,e])=>[id,e.name]),
  s.enemy==='custom'?'Set the stats for this combat style.':('Defence '+enemy.def+' · Magic '+enemy.magic+(m==='magic'&&enemy.element?' · '+enemy.element+' weakness '+enemy.severity+'%':''))));
 if(s.enemy==='custom')main.push(
  sel('enemyStyle','Enemy attack style',['Stab','Slash','Crush'].map(v=>[v,v])),
  num('enemyAttack','Enemy Attack level',0,1000),num('enemyAttackBonus','Enemy attack bonus',-64,1000),
  m==='magic'?num('enemyMagic','Enemy Magic level',0,1000):num('enemyDef','Enemy Defence level',0,1000),num('enemyBonus','Enemy defence bonus',-64,1000,'Against the selected combat style.'));
 if(m==='melee')main.push(sel('style','Combat style',[['best','Best strength style'],...STYLES.melee],'Falls back to a weapon’s available style.'));
 if(m==='ranged')main.push(sel('style','Combat style',STYLES.ranged),sel('ammoTier','Ammo limit',[['best','Best compatible'],['rune','Rune or lower'],['adamant','Adamant or lower']],'Normal ammo; no enchanted bolt procs.'));
 if(m==='magic')main.push(sel('spell','Spell for non-powered staves',SPELLS.filter(x=>x.group!=='Powered staves').map(x=>[x.id,x.name+' · Lv '+x.level,x.group]),'Powered staves use their own spell.',true));
 const extra=[num('offhand',m==='magic'?'Offhand magic damage (%)':m==='melee'?'Offhand strength':'Offhand ranged strength',m==='magic'?0:-64,m==='magic'?100:100,'Extra bonus for one-handed weapons.',m==='magic'?.1:1),sel('target','Target / Slayer bonus',TARGETS[m],'Target bonuses must be applicable.',true),chk('wilderness','Wilderness NPC weapon bonuses')];
 if(m!=='magic')extra.push(sel('set','Armour set',SETS[m]),chk('dragons','Dragon target (hunter weapons)'));
 if(m==='melee')extra.push(sel('size','Scythe target size',[[1,'1×1'],[2,'2×2'],[3,'3×3 or larger']]));
 if(m==='ranged')extra.push(chk('crystal','Full crystal armour (Crystal bow/Bowfa)'),num('strength','Strength level (Atlatl / Hunter’s spear)',1,99),num('meleeGear','Extra melee strength (Atlatl / spear)',-64,400),sel('meleeBoost','Strength potion (Atlatl / spear)',BOOSTS.melee.filter(x=>x[0]!=='custom')));
 if(m==='magic'){
  extra.push(num('attack','Attack level',1,99,'For staff requirements.'),num('weakness','Matching elemental weakness (%)',0,200),chk('void','Elite Void mage (+5%)'),chk('chaos','Chaos gauntlets (+3 bolt base)'),chk('amulet','Matching elemental amulet'),chk('charge','Charge + matching cape'),sel('virtus','Virtus pieces',[[0,'None'],[1,'1'],[2,'2'],[3,'3']]),sel('tome','Matching charged tome',[['none','None'],['pvm','PvM'],['pvp','PvP']]),chk('toa','Shadow inside ToA (4× gear)'),sel('mark','Mark of Darkness',[[0,'Inactive'],[25,'Active']]),num('demonEff','Demonbane effectiveness (%)',0,200));
  if(s.spell==='custom')extra.push(num('customBase','Custom base max hit',1,200));
 }
 if(m==='melee')extra.push(num('attackBoost','Attack level boost',0,50,'Add any Attack boost separately from Strength.'));
 const customOnly=['size','wilderness','dragons','weakness','toa'];
 if(!['hill','moss','fire','abyssal'].includes(s.enemy))customOnly.push('target');
 if(s.enemy!=='custom'){
  const target=extra.find(f=>f.key==='target');
  target.options=target.options.filter(([id])=>id==='none'||id==='slayer');
 }
 return [main,s.enemy==='custom'?extra:extra.filter(f=>!customOnly.includes(f.key))];
}
function drawFields(){
 const s=setups[mode],containers=[$('fields'),$('extra-fields')],groups=fieldsFor(mode,s);
 for(let i=0;i<groups.length;i++){
  const container=containers[i];container.replaceChildren();
  for(const field of groups[i]){
   const wrap=make('div',null,'hit-field'+(field.wide?' wide':'')+(field.type==='check'?' check':''));
   const label=make('label',field.label),input=make(field.type==='select'?'select':'input');input.id='field-'+field.key;label.htmlFor=input.id;input.dataset.key=field.key;
   if(field.type==='check'){input.type='checkbox';input.checked=!!s[field.key];label.prepend(input);wrap.append(label)}
   else{
    if(field.type==='select'){
     const optgroups=new Map();
     for(const [value,name,group] of field.options){
      const o=make('option',name);o.value=String(value);
      if(field.key==='spell'){if(!optgroups.has(group)){const og=make('optgroup');og.label=group;optgroups.set(group,og);input.append(og)}optgroups.get(group).append(o)}
      else input.append(o);
     }
    }else{input.type='number';input.inputMode=field.step===1?'numeric':'decimal';input.min=String(field.min);input.max=String(field.max);input.step=String(field.step);input.required=true;}
    input.value=String(s[field.key]??COMPARE_DEFAULTS[mode][field.key]??'');wrap.append(label,input);
   }
   if(field.help){const hint=make('small',field.help);hint.id=input.id+'-help';input.setAttribute('aria-describedby',hint.id);wrap.append(hint)}
   input.addEventListener(field.type==='number'?'input':'change',()=>{
    if(!readFields())return;
    if(['boost','spell','enemy'].includes(field.key)){drawFields();$('field-'+field.key)?.focus()}
    save();render();
   });
   container.append(wrap);
  }
 }
}
function readFields(){
 const s={...setups[mode]};let valid=true;
 for(const input of document.querySelectorAll('#fields [data-key],#extra-fields [data-key]')){
  let value=input.type==='checkbox'?input.checked:input.value;
  if(input.type==='number'){value=Number(value);const ok=input.value.trim()!==''&&Number.isFinite(value)&&input.validity.valid;input.setAttribute('aria-invalid',String(!ok));if(!ok)valid=false;}
  if(['virtus','mark','size'].includes(input.dataset.key))value=Number(value);
  s[input.dataset.key]=value;
 }
 $('validation').hidden=valid;if(!valid)return false;setups[mode]=s;return true;
}
const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d});
const nameOf=r=>r.w.name;
function updateSummary(list){
 const ranked=[...list].filter(x=>x.dps!=null),best=ranked.sort((a,b)=>b.dps-a.dps)[0],max=[...ranked].sort((a,b)=>b.max-a.max)[0],speed=[...ranked].sort((a,b)=>a.ticks-b.ticks)[0];
 for(const [key,r,v] of [['dps',best,best&&best.dps.toFixed(2)],['max',max,max&&fmt(max.max)],['speed',speed,speed&&speed.ticks+' ticks']]){
  $('best-'+key).textContent=r?v:'—';$('best-'+key+'-name').textContent=r?nameOf(r):'—';
 }
}
function sorted(list,f){
 const vals={name:r=>r.w.name,req:r=>Math.max(0,...Object.values(r.w.req).filter(Number.isFinite)),ticks:r=>r.ticks,bonus:r=>r.bonus,max:r=>r.max,dps:r=>r.dps};
 const get=vals[f.sort]||vals.dps;
 return list.sort((a,b)=>{const av=get(a),bv=get(b);if(av==null||bv==null)return av==null?(bv==null?a.w.name.localeCompare(b.w.name):1):-1;let cmp=typeof av==='string'?av.localeCompare(bv):av-bv;return cmp*f.dir||a.w.name.localeCompare(b.w.name)});
}
function detail(r){
 const row=make('tr',null,'detail-row'),cell=make('td');cell.colSpan=7;const grid=make('div',null,'weapon-details'),left=make('div'),right=make('div');
 left.append(make('h3','Damage breakdown'));
 if(r.baseResult?.rows){const dl=make('dl');for(const [k,v] of r.baseResult.rows){const d=make('div');d.append(make('dt',k),make('dd',v));dl.append(d)}left.append(dl);}
 else left.append(make('p','No supported damage formula for this selection.'));
 right.append(make('h3','Attack details'),make('p',r.ticks+' ticks · '+fmt(r.ticks*.6)+' seconds · '+(r.style||'weapon attack')));
 if(r.ammo?.name&&r.ammo.name!=='—')right.append(make('p','Ammunition: '+r.ammo.name+' (+'+r.ammo.str+' strength)'));
 if(r.parts.length)right.append(make('p','Maximum damage per attack: '+r.parts.join(' + ')+' = '+r.max));
 if(r.dps!=null){
  right.append(make('p','Estimated average damage/second at '+(r.chance*100).toFixed(2)+'% hit chance: '+r.dps.toFixed(2)));
  let level=null,bonus=null;const s=withGear(mode,setups[mode],equipped(mode,setups[mode]).items),step=mode==='magic'?.1:1;
  for(let l=s.level+1;l<=99;l++){const n=compareWeapon(r.w,mode,{...s,level:l});if(n.max>r.max){level=l;break}}
  for(let i=1;i<=200;i++){const value=Math.round((s.bonus+i*step)*10)/10;if(value>(mode==='magic'?100:400))break;const n=compareWeapon(r.w,mode,{...s,bonus:value});if(n.max>r.max){bonus=value;break}}
  right.append(make('p','Next hit: '+(level!=null?'level '+level:'no level increase through 99')+' · '+(bonus!=null?'other gear bonus '+fmt(bonus)+(mode==='magic'?'%':''):'no nearby gear breakpoint')));
 }
 for(const n of [...r.notes,...(r.baseResult?.notes||[])])right.append(make('p',n));
 grid.append(left,right);cell.append(grid);row.append(cell);return row;
}
function buildRow(r){
 const w=r.w,row=make('tr'),name=make('td'),nameLine=make('span',null,'weapon-name'),link=make('a',w.name);
 link.href='https://oldschool.runescape.wiki/w/'+encodeURIComponent(w.name.replaceAll(' ','_'));link.target='_blank';link.rel='noopener';nameLine.append(link,make('span',w.members?'P2P':'F2P','weapon-tag'+(w.members?' member':'')));name.append(nameLine);
 const tags=[w.type,w.two?'2-handed':null,r.ammo?.name&&r.ammo.name!=='—'?r.ammo.name:null,r.notes.length?'See details':null].filter(Boolean).join(' · ');
 name.append(make('small',tags,'weapon-sub'));
 const req=make('td',requirementText(w),'weapon-stat');if(!r.eligible)req.append(make('small','Above your entered levels','weapon-lock'));
 const bonus=make('td',fmt(r.bonus)+(mode==='magic'?'%':''),'weapon-stat');
 if(mode==='ranged'&&r.ammo?.str)bonus.append(make('small','+'+r.ammo.str+' ammo','weapon-sub'));
 const speed=make('td',String(r.ticks),'weapon-stat weapon-tick');speed.append(make('small',fmt(r.ticks*.6)+'s','weapon-sub'));
 const max=make('td',r.max==null?'—':fmt(r.max),'weapon-stat weapon-max');
 if(r.parts.length>1)max.append(make('small',r.parts.join(' + '),'weapon-sub'));
 const dps=make('td',r.dps==null?'—':r.dps.toFixed(2),'weapon-stat weapon-dps');
 const buttonCell=make('td'),btn=make('button',openId===w.id?'Hide':'Details','row-detail');btn.type='button';btn.setAttribute('aria-expanded',String(openId===w.id));btn.setAttribute('aria-label',(openId===w.id?'Hide':'Show')+' details for '+w.name);
 btn.onclick=()=>{openId=openId===w.id?null:w.id;render(false);};buttonCell.append(btn);
 row.append(name,req,bonus,speed,max,dps,buttonCell);return row;
}
const signed=n=>n>0?'+'+n:String(n);
function combatSide(title,outgoing,incoming){
 const card=make('section',null,'combat-side');
 const header=make('div',null,'combat-heading');
 header.append(make('strong',title),make('span',outgoing.chance==null?'Hit chance unavailable':(100*outgoing.chance).toFixed(2)+'% to hit'));
 card.append(header);
 for(const [label,type,roll,level,bonus] of [
  ['Attack',outgoing.type,outgoing.attack,outgoing.level,outgoing.bonus],
  ['Defence',incoming.type,incoming.defence,incoming.defenceLevel,incoming.defenceBonus]
 ]){
  const line=make('div',null,'combat-line');
  line.append(make('span',label+' roll'),make('strong',fmt(roll,0)),
   make('span',type+' · Lv '+level+' · '+signed(bonus)+' bonus','muted'));
  card.append(line);
 }
 return card;
}

const slotQueries=Object.fromEntries(MODES.map(m=>[m,{}]));
function slotList(slot,label,items){
 const card=make('section',null,'slot-list');
 card.dataset.slot=slot;
 const heading=make('h3',label);
 heading.tabIndex=-1;
 card.append(heading);
 if(slot==='shield'&&items.weapon.two){
  card.append(make('p','Unavailable with a two-handed weapon.','note'));
  return card;
 }
 const selected=items[slot];
 const rows=rankSlot(mode,setups[mode],slot,filters[mode]);
 const search=make('input'),options=make('div',null,'slot-options');
 search.type='search';search.placeholder='Search '+label.toLowerCase();
 search.setAttribute('aria-label',search.placeholder);
 search.value=slotQueries[mode][slot]||'';
 function equip(id){
  const setup=setups[mode];
  setup.items={...setup.items,[slot]:id};
  slotQueries[mode][slot]='';
  save();render();
  document.querySelector('[data-slot="'+slot+'"] h3')?.focus({preventScroll:true});
 }
 if(selected.id && rows.some(r=>r.item.id===0)){
  const clear=make('button','×','clear-slot');
  clear.type='button';
  clear.setAttribute('aria-label','Remove '+selected.name);
  clear.onclick=()=>equip(0);
  heading.append(clear);
 }
 card.append(make('div',selected.name,'equipped-name'),search,options);
 function show(){
  const query=search.value.trim().toLowerCase();
  const list=query?rows.filter(r=>r.item.name.toLowerCase().includes(query)):rows;
  options.replaceChildren();options.scrollTop=0;
  if(!list.length)options.append(make('p','No matches','note'));
  let offset=0;
  function more(){
   const page=list.slice(offset,offset+20);
   for(const {item,dps,delta} of page){
    const btn=make('button',null,'swap');
    btn.type='button';
    btn.setAttribute('aria-pressed',String(item.id===selected.id));
    const change=delta==null?'—':(delta>0?'+':'')+delta.toFixed(3);
    const total=dps==null?'Unavailable':dps.toFixed(3)+' DPS';
    btn.append(make('span',item.name+(item.two?' · 2H':''),'swap-name'),make('span',total),
     make('span',change,delta>0?'gain':delta<0?'loss':'muted'));
    btn.onclick=()=>equip(item.id);
    options.append(btn);
   }
   offset+=page.length;
   if(offset<list.length){
    const next=make('button','Show more ('+(list.length-offset)+')','more-swaps');
    next.type='button';
    next.onclick=()=>{const first=offset;next.remove();more();options.children[first]?.focus()};
    options.append(next);
   }
  }
  more();
 }
 search.oninput=()=>{slotQueries[mode][slot]=search.value;show()};
 show();
 return card;
}
function drawEquipment(s,items){
 const current=compareWeapon(items.weapon,mode,s);
 $('loadout-result').textContent=current.dps==null?'DPS unavailable':current.dps.toFixed(3)+' DPS · '+current.max+' max hit';
 const outgoing=attackRolls(items.weapon,mode,againstEnemy(mode,s),current.style);
 if(current.dps==null)outgoing.chance=null;
 const incoming=incomingRolls(items,s,current.style);
 $('matchup').replaceChildren(combatSide('Player',outgoing,incoming),combatSide(enemyFor(s).name,incoming,outgoing));
 $('slots').replaceChildren(...Object.entries(slots).map(([slot,label])=>slotList(slot,label,items)));
}
function render(updateEquipment=true){
 const {items}=equipped(mode,setups[mode]);
 const s=withGear(mode,setups[mode],items);
 if(updateEquipment)drawEquipment(s,items);
 const f=filters[mode];$('setup-title').textContent=names[mode]+' setup';$('mage-preset').hidden=mode!=='magic';
 $('wiki-link').href='https://oldschool.runescape.wiki/w/Maximum_'+mode+'_hit';
 $('dps-note').textContent='Estimated DPS against '+enemyFor(s).name+' assumes uninterrupted attacks. Melee uses each weapon’s highest attack bonus to estimate its attack type. Some weapon passives are excluded.';
 const list=sorted(compareAll(mode,s,f),f),tbody=$('weapon-rows'),fragment=document.createDocumentFragment();
 for(const r of list){fragment.append(buildRow(r));if(openId===r.w.id)fragment.append(detail(r))}
 tbody.replaceChildren(fragment);
 $('table-count').textContent=list.length+' weapon'+(list.length===1?'':'s')+' shown · '+CATALOG.filter(w=>w.modes.includes(mode)).length+' catalogue entries';
 $('empty-results').hidden=list.length>0;
 $('bonus-sort').firstChild.textContent=mode==='magic'?'Total magic damage ':mode==='ranged'?'Total range strength ':'Total strength ';
 updateSummary(list);
 for(const th of document.querySelectorAll('[data-sort]')){const active=th.dataset.sort===f.sort;th.setAttribute('aria-sort',active?(f.dir===1?'ascending':'descending'):'none');th.querySelector('span').textContent=active?(f.dir===1?'↑':'↓'):''}
}
function switchMode(next){
 mode=next;openId=null;$('validation').hidden=true;
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 for(const b of document.querySelectorAll('[data-world]'))b.setAttribute('aria-pressed',String(b.dataset.world===filters[mode].world));
 for(const [id,key] of [['show-lower','lower'],['usable-only','usable'],['restricted','restricted']])$(id).setAttribute('aria-pressed',String(!!filters[mode][key]));
 $('weapon-search').value=filters[mode].query||'';drawFields();save();render();
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>switchMode(b.dataset.mode);
for(const b of document.querySelectorAll('[data-world]'))b.onclick=()=>{filters[mode].world=b.dataset.world;switchMode(mode)};
for(const [id,key] of [['show-lower','lower'],['usable-only','usable'],['restricted','restricted']])$(id).onclick=()=>{filters[mode][key]=!filters[mode][key];switchMode(mode)};
$('weapon-search').addEventListener('input',e=>{filters[mode].query=e.target.value.trim();openId=null;render(false)});
for(const b of document.querySelectorAll('[data-sort-key]'))b.onclick=()=>{const f=filters[mode],key=b.dataset.sortKey;f.dir=f.sort===key?-f.dir: ['name','req','ticks'].includes(key)?1:-1;f.sort=key;save();render(false)};
$('reset').onclick=()=>{slotQueries[mode]={};setups[mode]={...COMPARE_DEFAULTS[mode]};filters[mode]=defaultFilters();switchMode(mode)};
$('mage-preset').onclick=()=>{slotQueries.magic={};setups.magic={...COMPARE_DEFAULTS.magic};filters.magic={...defaultFilters(),world:'f2p',lower:true};switchMode('magic')};
$('import-levels').onclick=()=>{
 try{const saved=JSON.parse(localStorage.getItem('osrs-combat-calculator-v1')||'null')?.levels;if(!saved){$('storage-status').textContent='No saved Combat Calculator levels found.';return}
 for(const m of MODES){const key=m==='melee'?'strength':m;const s=setups[m];for(const k of ['attack','strength','ranged','magic','defence'])if(Number.isInteger(saved[k])&&saved[k]>=1&&saved[k]<=99)s[k]=saved[k];if(Number.isInteger(saved[key]))s.level=saved[key]}
 switchMode(mode);$('storage-status').textContent='Imported saved combat levels into all three styles.';
 }catch{$('storage-status').textContent='Could not read the saved Combat Calculator levels.'}
};
switchMode(mode);
