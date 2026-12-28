import {choicesFor,cleanSetup,rankControl,prayerLevels} from './setup-controls.mjs?v=12';
import {itemStats,statNames} from './item-stats.mjs?v=12';
import {priceFor,refreshPrices} from './item-prices.mjs?v=12';
import {enemies,enemyFor,againstEnemy,attackRolls,incomingRolls} from './accuracy.mjs?v=12';
import {slotsFor,equipped,withGear,rankSlot,evaluateLoadout,previewSetBonuses,currentSetBonus} from './loadout.mjs?v=12';
import {MODES,SPELLS,sanitize} from './max-hit-model.mjs?v=12';
import {COMPARE_DEFAULTS,compareWeapon,requirementText,weaponEligible} from './weapon-comparison.mjs?v=12';
import {itemWikiUrl} from './item-links.mjs?v=12';
import {BUILTIN_PRESETS,defaultFilters,loadPresets,writePresets,makePreset,restorePreset} from './presets.mjs?v=12';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const storageKey='osrs-weapon-comparison-v2',names={melee:'Melee',ranged:'Ranged',magic:'Magic'};
let mode='melee',setups=Object.fromEntries(MODES.map(m=>[m,cleanSetup(m)]));
let filters=Object.fromEntries(MODES.map(m=>[m,defaultFilters()]));
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
 if(saved){
  if(MODES.includes(saved.mode))mode=saved.mode;
  for(const m of MODES){setups[m]=cleanSetup(m,saved.setups?.[m]);filters[m]=defaultFilters(saved.filters?.[m]);}
 }else{
  const prev=JSON.parse(localStorage.getItem('osrs-max-hit-calculator-v1')||'null');
  if(prev){if(MODES.includes(prev.mode))mode=prev.mode;for(const m of MODES){const old=sanitize(m,prev.setups?.[m]);setups[m]=cleanSetup(m,old);}}
 }
}catch{}
function save(){$('preset-status').textContent='';try{localStorage.setItem(storageKey,JSON.stringify({mode,setups,filters}));$('storage-status').textContent=''}catch{$('storage-status').textContent='Browser storage unavailable. Settings are temporary.'}}
const num=(key,label,min,max,help='',step=1)=>({key,label,min,max,step,help,type:'number'});
const sel=(key,label,options,help='',wide=false)=>({key,label,options,help,wide,type:'select'});
function fieldsFor(m,s){
 const stat=m==='melee'?'Strength':m==='ranged'?'Ranged':'Magic';
 const main=[num('level',stat,1,99),num('attack','Attack',1,99),num('defence','Defence',1,99)];
 if(m==='melee'&&/^dharok's greataxe/i.test(equipped(m,s).items.weapon.name))main.push(num('maxHp','Max HP',10,99),num('currentHp','Current HP',1,s.maxHp));
 if(m==='ranged')main.push(num('strength','Strength',1,99));
 main.push(sel('enemy','Enemy',Object.entries(enemies).map(([id,e])=>[id,e.name])));
 if(m==='magic')main.push(sel('spell','Spell',SPELLS.filter(x=>x.group!=='Powered staves').map(x=>[x.id,x.name+' · Lv '+x.level,x.group])));
 if(m==='magic'&&s.spell==='custom')main.push(num('customBase','Spell base hit',1,200));
 if(s.enemy==='custom')main.push(
  sel('enemyStyle','Enemy attack style',['Stab','Slash','Crush'].map(v=>[v,v])),
  num('enemyAttack','Enemy Attack',0,1000),num('enemyAttackBonus','Enemy attack bonus',-64,1000),
  m==='magic'?num('enemyMagic','Enemy Magic',0,1000):num('enemyDef','Enemy Defence',0,1000),
  num('enemyBonus','Enemy defence bonus',-64,1000),
  sel('size','Enemy size',[[1,'1×1'],[2,'2×2'],[3,'3×3 or larger']]));
 return main;
}
function drawFields(){
 const s=setups[mode],container=$('fields');
 container.replaceChildren();
 for(const field of fieldsFor(mode,s)){
  const wrap=make('div',null,'hit-field '+(field.type==='number'?'compact-number':'compact-select'));
  const label=make('label',field.label),input=make(field.type==='select'?'select':'input');input.id='field-'+field.key;label.htmlFor=input.id;input.dataset.key=field.key;
  if(field.type==='select'){
   const optgroups=new Map();
   for(const [value,name,group] of field.options){
    const o=make('option',name);o.value=String(value);
    if(group){if(!optgroups.has(group)){const og=make('optgroup');og.label=group;optgroups.set(group,og);input.append(og)}optgroups.get(group).append(o)}
    else input.append(o);
   }
  }else{input.type='number';input.inputMode='numeric';input.min=String(field.min);input.max=String(field.max);input.step=String(field.step);input.required=true;}
  input.value=String(s[field.key]??COMPARE_DEFAULTS[mode][field.key]??1);wrap.append(label,input);
  input.addEventListener(field.type==='number'?'input':'change',()=>{
   let value=input.value;
   if(field.type==='number'){const ok=value.trim()!==''&&input.validity.valid;input.setAttribute('aria-invalid',String(!ok));$('validation').hidden=ok;if(!ok)return;value=Number(value);}
   if(field.key==='size')value=Number(value);
   if(field.key==='maxHp'){
    const old=setups[mode],hp=old.currentHp===old.maxHp?value:Math.min(old.currentHp,value);
    setups[mode]={...old,maxHp:value,currentHp:hp,hpConfigured:true};
    const current=$('field-currentHp');if(current){current.max=String(value);current.value=String(hp);}
   }else setups[mode]={...setups[mode],[field.key]:value};
   if(['spell','enemy'].includes(field.key)){drawFields();$('field-'+field.key)?.focus()}
   save();render();
  });
  container.append(wrap);
 }
}
const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d});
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

const tone=(delta,invert=false)=>delta==null||delta===0?'muted':(invert?-delta:delta)>0?'gain':'loss';
const deltaText=(delta,precision=3)=>delta==null?'—':(delta>0?'+':'')+delta.toFixed(precision);
const evaluate=setup=>evaluateLoadout(mode,setup);
function swapButton(name,dps,delta,selected,action){
 const btn=make('button',null,'swap'+(selected?' current-swap':''));
 btn.type='button';
 btn.setAttribute('aria-pressed',String(selected));
 btn.append(make('span',name,'swap-name'),make('span',dps==null?'Unavailable':dps.toFixed(3)+' DPS','swap-dps'),
  make('span',selected?'Equipped':deltaText(delta),selected?'current-tag':tone(delta)));
 btn.onclick=action;
 return btn;
}
function drawControls(){
 const setup=setups[mode],current=evaluate(setup);
 function choose(key,id){
  setups[mode]={...setups[mode],[key]:id};
  save();render();
  document.querySelector('[data-control="'+key+'"][aria-pressed="true"]')?.focus({preventScroll:true});
 }
 for(const [key,containerId,title] of [['potion','potions','Potion / boost'],['prayer','prayers','Prayer']]){
  const el=$(containerId);
  const rows=rankControl(mode,setup,key,evaluate);
  const selected=rows.find(r=>r.id===setup[key]);
  const list=make('div',null,'control-options');
  el.replaceChildren(make('h3',title));
  for(const entry of [selected,...rows.filter(r=>r!==selected)].filter(Boolean)){
   const active=entry===selected;
   const btn=swapButton(entry.name,entry.dps,entry.delta,active,()=>choose(key,entry.id));
   btn.dataset.control=key;
   if(active)btn.lastChild.textContent='Active';
   if(key==='prayer'&&prayerLevels[entry.id]){
    btn.title='Requires Prayer '+prayerLevels[entry.id];
    btn.setAttribute('aria-label',entry.name+' · Requires Prayer '+prayerLevels[entry.id]+' · '+(entry.dps?.toFixed(3)??'Unavailable')+' DPS');
   }
   if(active)el.append(btn);else list.append(btn);
  }
  el.append(list);
 }
 const styles=$('styles');
 const heading=make('h3','Combat style');
 const group=make('div',null,'style-buttons');
 group.setAttribute('role','group');group.setAttribute('aria-label','Combat style');
 const available=choicesFor(mode,'style');
 for(const [id,name] of available){
  const btn=make('button',name);
  btn.type='button';btn.dataset.control='style';
  btn.setAttribute('aria-pressed',String(setup.style==='best'?id==='best':current.style===id));
  btn.onclick=()=>choose('style',id);
  if(id!=='best'&&id!=='cast'&&current.w.styles.length&&!current.w.styles.includes(id)){
   btn.disabled=true;btn.title='Unavailable for '+current.w.name;
  }
  group.append(btn);
 }
 styles.replaceChildren(heading,group);
 if(current.style&&current.style!==setup.style)styles.append(make('p','Using '+current.style+' with '+current.w.name,'note'));
}

const tooltip=$('item-tooltip');
let activeTooltip=null;
function hideTooltip(){
 if(activeTooltip?.anchor)activeTooltip.anchor.removeAttribute('aria-describedby');
 activeTooltip=null;tooltip.hidden=true;
}
function positionTooltip(anchor){
 const r=anchor.getBoundingClientRect(),box=tooltip.getBoundingClientRect();
 const left=r.right+8+box.width<=window.innerWidth?r.right+8:r.left-8-box.width>=0?r.left-8:Math.max(8,Math.min(r.left,window.innerWidth-box.width-8));
 const top=Math.max(8,Math.min(r.top,window.innerHeight-box.height-8));
 tooltip.style.left=left+'px';tooltip.style.top=top+'px';
}
function priceText(item){
 const p=priceFor(item.id);
 if(!p.value)return p.label;
 const date=Number.isFinite(p.time)?' · '+new Date(p.time*1000).toLocaleString():'';
 return fmt(p.value,0)+' GP ('+p.side.toLowerCase()+')'+date;
}
function showTooltip(anchor,row,selected,slot,current,items){
 if(!itemMenu.hidden)return;
 hideTooltip();
 const {item,result}=row;
 const label=make('strong',item.name,'tooltip-title');
 const price=make('div',priceText(item),'tooltip-price');
 const requirements=make('div',(item.id?(item.members?'Members · ':'F2P · '):'')+'Requirements: '+requirementText(item),'tooltip-requirements');
 if(!weaponEligible(item,mode,setups[mode]))requirements.classList.add('loss');
 const compared=make('p','Compared with '+selected.name,'note');
 const table=make('table',null,'tooltip-stats');
 const head=make('thead'),header=make('tr');
 for(const value of ['Stat','Item','Change'])header.append(make('th',value));
 head.append(header);table.append(head);
 const body=make('tbody');table.append(body);
 function stat(name,val,delta,precision=0,invert=false){
  const tr=make('tr');
  tr.append(make('td',name),make('td',val==null?'—':fmt(val,precision)),make('td',delta==null?'—':deltaText(delta,precision),tone(delta,invert)));
  body.append(tr);
 }
 const values=itemStats(item),previous=itemStats(selected);
 for(let i=0;i<statNames.length;i++)stat(statNames[i],values[i],Math.round((values[i]-previous[i])*10)/10,i===12?1:0);
 if(slot==='weapon')stat('Attack ticks',result.ticks,result.ticks-current.ticks,Number.isInteger(result.ticks)&&Number.isInteger(current.ticks)?0:2,true);
 const outcome=make('div',null,'tooltip-outcome');
 function metric(name,value,delta,precision,invert=false){
  const line=make('div');
  line.append(make('span',name),make('strong',value==null?'—':fmt(value,precision)),make('span',deltaText(delta,precision),tone(delta,invert)));
  outcome.append(line);
 }
 metric('Loadout DPS',row.dps,row.delta,3);
 metric('Max hit',result.max,result.max==null||current.max==null?null:result.max-current.max,0);
 metric('Hit chance (%)',result.chance==null?null:result.chance*100,result.chance==null||current.chance==null?null:(result.chance-current.chance)*100,2);
 const nextSetup={...setups[mode],items:{...setups[mode].items,[slot]:item.id}};
 const nextItems=equipped(mode,nextSetup).items;
 const oldIncoming=incomingRolls(items,withGear(mode,setups[mode],items),current.style);
 const newIncoming=incomingRolls(nextItems,withGear(mode,nextSetup,nextItems),result.style);
 metric('Enemy hit chance (%)',newIncoming.chance*100,(newIncoming.chance-oldIncoming.chance)*100,2,true);
 tooltip.replaceChildren(label,price,requirements,compared,table,outcome);
 for(const note of result.notes.slice(0,2))tooltip.append(make('p',note,'note'));
 activeTooltip={anchor};anchor.setAttribute('aria-describedby','item-tooltip');tooltip.hidden=false;
 positionTooltip(anchor);
 refreshPrices().then(()=>{if(activeTooltip?.anchor===anchor){price.textContent=priceText(item);positionTooltip(anchor)}});
}
function attachTooltip(btn,row,selected,slot,current,items){
 const show=()=>showTooltip(btn,row,selected,slot,current,items);
 btn.addEventListener('pointerenter',show);btn.addEventListener('focus',show);
 btn.addEventListener('pointerleave',()=>{if(document.activeElement!==btn)hideTooltip()});
 btn.addEventListener('blur',hideTooltip);
}

// A single shared menu serves equipped items and every alternative in the slot lists.
const itemMenu=$('item-context-menu'),wikiLink=$('item-wiki-link');
let menuAnchor=null;
function closeItemMenu(restoreFocus=false){
 const anchor=menuAnchor;
 itemMenu.hidden=true;menuAnchor=null;
 if(anchor){anchor.setAttribute('aria-expanded','false');if(restoreFocus)anchor.focus({preventScroll:true});}
}
function openItemMenu(anchor,item,url,event,keyboard=false){
 event.preventDefault();
 closeItemMenu();hideTooltip();closeSetBonuses();
 wikiLink.href=url;
 wikiLink.setAttribute('aria-label','Open OSRS Wiki for '+item.name);
 itemMenu.setAttribute('aria-label','Actions for '+item.name);
 menuAnchor=anchor;anchor.setAttribute('aria-expanded','true');itemMenu.hidden=false;
 const r=anchor.getBoundingClientRect(),box=itemMenu.getBoundingClientRect();
 const atPointer=!keyboard&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY)&&(event.clientX!==0||event.clientY!==0);
 const x=atPointer?event.clientX:r.left,y=atPointer?event.clientY:r.bottom;
 itemMenu.style.left=Math.max(8,Math.min(x,window.innerWidth-box.width-8))+'px';
 itemMenu.style.top=Math.max(8,Math.min(y,window.innerHeight-box.height-8))+'px';
 wikiLink.focus({preventScroll:true});
}
function attachItemMenu(btn,item){
 const url=itemWikiUrl(item);if(!url)return; // Empty slots and Unarmed are not items.
 btn.setAttribute('aria-haspopup','menu');btn.setAttribute('aria-expanded','false');
 btn.addEventListener('contextmenu',event=>openItemMenu(btn,item,url,event));
 btn.addEventListener('keydown',event=>{
  if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10'))openItemMenu(btn,item,url,event,true);
 });
}
wikiLink.onclick=()=>{closeItemMenu(true);hideTooltip()};
document.addEventListener('pointerdown',event=>{if(!itemMenu.hidden&&!itemMenu.contains(event.target))closeItemMenu()});

// Named presets are independent of the automatically remembered per-tab setups.
let presets=[];
const presetSelect=$('preset-select'),presetForm=$('preset-form'),deleteSelect=$('preset-delete-select');
const presetStatus=msg=>{$('preset-status').textContent=msg};
try{presets=loadPresets(localStorage)}catch{}
function drawPresets(){
 const option=(p,personal=false)=>{const o=make('option',p.name+(personal?' · '+names[p.mode]:''));o.value=p.id;return o};
 const placeholder=label=>{const o=make('option',label);o.value='';return o};
 const builtins=make('optgroup');builtins.label='Gemstone Crab · level 80';builtins.append(...BUILTIN_PRESETS.map(p=>option(p)));
 presetSelect.replaceChildren(placeholder('Load preset'),builtins);
 if(presets.length){const personal=make('optgroup');personal.label='My presets';personal.append(...presets.map(p=>option(p,true)));presetSelect.append(personal)}
 deleteSelect.replaceChildren(placeholder('Choose preset'),...presets.map(p=>option(p,true)));
 presetSelect.value='';deleteSelect.value='';
 presetSelect.disabled=false;
 presetSelect.title='Load a built-in or saved preset';
 $('preset-manage').hidden=!presets.length;
 $('delete-preset').disabled=true;
}
deleteSelect.onchange=()=>{$('delete-preset').disabled=!presets.some(p=>p.id===deleteSelect.value);};
function closePresetForm(){presetForm.hidden=true;$('save-preset').setAttribute('aria-expanded','false');}
$('save-preset').onclick=()=>{
 if(!presetForm.hidden){closePresetForm();return;}
 presetForm.hidden=false;$('save-preset').setAttribute('aria-expanded','true');
 $('preset-name').value='';presetStatus('');$('preset-name').focus();
};
$('cancel-preset').onclick=()=>{closePresetForm();$('save-preset').focus()};
presetForm.onsubmit=e=>{
 e.preventDefault();
 try{
  const p=makePreset(mode,$('preset-name').value,setups[mode],presets);
  const next=[...presets,p];writePresets(localStorage,next);presets=next;
  closePresetForm();drawPresets();presetStatus('Saved “'+p.name+'” to this browser.');$('save-preset').focus();
 }catch(error){presetStatus(error?.message||'Could not save this preset.');}
};
presetSelect.onchange=()=>{
 const p=[...BUILTIN_PRESETS,...presets].find(p=>p.id===presetSelect.value);presetSelect.value='';if(!p)return;
 try{setups[p.mode]=restorePreset(p);filters[p.mode]=defaultFilters();slotQueries[p.mode]={};closePresetForm();switchMode(p.mode);presetStatus('Loaded “'+p.name+'”.');}catch{presetStatus('Could not load this preset.');}
};
$('delete-preset').onclick=()=>{
 const p=presets.find(p=>p.id===deleteSelect.value);if(!p)return;
 try{const next=presets.filter(item=>item.id!==p.id);writePresets(localStorage,next);presets=next;drawPresets();presetStatus('Deleted “'+p.name+'”. The equipped loadout is unchanged.');}catch{presetStatus('Could not delete the preset.');}
};
drawPresets();

// The popup is hoverable and can be pinned with a click, including on touch screens.
const setAnchor=$('set-bonus-anchor'),setButton=$('set-bonus-button'),setPopup=$('set-bonus-popup');
let setPinned=false;
function drawSetBonuses(){
 const title=make('strong','Set bonuses','tooltip-title');
 const note=make('p','Bonus DPS isolates the passive on the full set. Full-set DPS includes the equipment swap; all other skills, gear and enemy settings stay the same.','note');
 const active=currentSetBonus(mode,setups[mode]);
 const summary=make('p',active.effects.length?'Current: '+active.effects.join(' · ')+' · '+(active.delta==null?'DPS unavailable':deltaText(active.delta)+' DPS'):'No modeled set bonus is active.','set-bonus-current');
 setPopup.replaceChildren(title,summary,note);
 for(const row of previewSetBonuses(mode,setups[mode])){
  const card=make('div',null,'set-bonus-row');
  card.append(make('strong',row.name),make('p',row.description));
  if(row.modeled){
   const metrics=make('div',null,'set-bonus-metrics');
   const passive=make('span','Bonus: '+(row.passiveDelta==null?'—':deltaText(row.passiveDelta)+' DPS'),tone(row.passiveDelta));
   const full=make('span',row.result.dps==null?'Full set: unavailable':'Full set: '+row.result.dps.toFixed(3)+' DPS ('+deltaText(row.loadoutDelta)+')',tone(row.loadoutDelta));
   metrics.append(passive,full);card.append(metrics,make('span','With '+row.weapon+(row.id==='dharok'?' · '+setups[mode].currentHp+'/'+setups[mode].maxHp+' HP':'')+(row.eligible?'':' · some skill requirements unmet'),'note'));
  }else card.append(make('span','Effect not simulated in DPS rankings.','note'));
  setPopup.append(card);
 }
}
function positionSetBonuses(){
 if(setPopup.hidden)return;
 const r=setButton.getBoundingClientRect();
 if(r.bottom<0||r.top>window.innerHeight){closeSetBonuses();return;}
 const below=window.innerHeight-r.bottom-8,above=r.top-8;
 const down=below>=250||below>=above;
 setPopup.style.maxHeight=Math.max(80,Math.min(480,window.innerHeight*.65,down?below:above))+'px';
 const box=setPopup.getBoundingClientRect();
 setPopup.style.left=Math.max(8,Math.min(r.right-box.width,window.innerWidth-box.width-8))+'px';
 setPopup.style.top=Math.max(8,down?r.bottom:r.top-box.height)+'px';
}
function openSetBonuses(){hideTooltip();if(setPopup.hidden)drawSetBonuses();setPopup.hidden=false;setButton.setAttribute('aria-expanded','true');positionSetBonuses();}
function closeSetBonuses(){setPinned=false;setPopup.hidden=true;setButton.setAttribute('aria-expanded','false');}
setAnchor.addEventListener('pointerenter',openSetBonuses);
setAnchor.addEventListener('pointerleave',()=>{if(!setPinned&&document.activeElement!==setButton)closeSetBonuses()});
setButton.addEventListener('focus',openSetBonuses);
setButton.addEventListener('blur',()=>{if(!setPinned&&!setAnchor.matches(':hover'))closeSetBonuses()});
setButton.onclick=()=>{if(setPinned)closeSetBonuses();else{setPinned=true;openSetBonuses()}};
document.addEventListener('pointerdown',e=>{if(setPinned&&!setAnchor.contains(e.target))closeSetBonuses()});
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
 const current=evaluate(setups[mode]);
 const pinned={item:selected,result:current,dps:current.dps,delta:current.dps==null?null:0};
 const alternatives=rows.filter(row=>row.item.id!==selected.id);
 function itemButton(row,active){
  const btn=swapButton(row.item.name+(row.item.two?' · 2H':''),row.dps,row.delta,active,()=>equip(row.item.id));
  attachTooltip(btn,row,selected,slot,current,items);
  attachItemMenu(btn,row.item);
  return btn;
 }
 const search=make('input'),options=make('div',null,'slot-options');
 search.type='search';search.placeholder='Search '+label.toLowerCase();
 search.setAttribute('aria-label',search.placeholder);
 search.value=slotQueries[mode][slot]||'';
 function equip(id){
  const setup=setups[mode];
  setup.items={...setup.items,[slot]:id};
  slotQueries[mode][slot]='';
  if(mode==='melee'&&slot==='weapon')drawFields();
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
 card.append(itemButton(pinned,true),search,options);
 function show(){
  const query=search.value.trim().toLowerCase();
  const list=query?alternatives.filter(r=>r.item.name.toLowerCase().includes(query)):alternatives;
  options.replaceChildren();options.scrollTop=0;
  if(!list.length)options.append(make('p','No other matching items','note'));
  let offset=0;
  function more(){
   const page=list.slice(offset,offset+20);
   for(const row of page)options.append(itemButton(row,false));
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
 $('slots').replaceChildren(...slotsFor(mode).map(([slot,label])=>slotList(slot,label,items)));
 if(!$('set-bonus-popup').hidden){drawSetBonuses();positionSetBonuses();}
}
function render(){
 closeItemMenu();hideTooltip();
 const {items}=equipped(mode,setups[mode]);
 const s=withGear(mode,setups[mode],items);
 $('setup-title').textContent=names[mode]+' setup';$('mage-preset').hidden=mode!=='magic';
 $('dps-note').textContent='Estimated DPS against '+enemyFor(s).name+' assumes uninterrupted attacks. Melee attack type is estimated from the weapon’s highest attack bonus. Some special effects are excluded.';
 drawControls();
 drawEquipment(s,items);
}
function switchMode(next){
 if(next!==mode)closePresetForm();
 mode=next;closeSetBonuses();$('validation').hidden=true;
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 for(const b of document.querySelectorAll('[data-world]'))b.setAttribute('aria-pressed',String(b.dataset.world===filters[mode].world));
 for(const [id,key] of [['usable-only','usable'],['restricted','restricted']])$(id).setAttribute('aria-pressed',String(!!filters[mode][key]));
 drawFields();save();render();
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>switchMode(b.dataset.mode);
for(const b of document.querySelectorAll('[data-world]'))b.onclick=()=>{filters[mode].world=b.dataset.world;switchMode(mode)};
for(const [id,key] of [['usable-only','usable'],['restricted','restricted']])$(id).onclick=()=>{filters[mode][key]=!filters[mode][key];switchMode(mode)};
$('reset').onclick=()=>{slotQueries[mode]={};setups[mode]=cleanSetup(mode);filters[mode]=defaultFilters();switchMode(mode)};
$('mage-preset').onclick=()=>{slotQueries.magic={};setups.magic=cleanSetup('magic');filters.magic=defaultFilters();switchMode('magic')};
$('import-levels').onclick=()=>{
 try{const saved=JSON.parse(localStorage.getItem('osrs-combat-calculator-v1')||'null')?.levels;if(!saved){$('storage-status').textContent='No saved Combat Calculator levels found.';return}
 for(const m of MODES){const key=m==='melee'?'strength':m;const s=setups[m];for(const k of ['attack','strength','ranged','magic','defence'])if(Number.isInteger(saved[k])&&saved[k]>=1&&saved[k]<=99)s[k]=saved[k];if(Number.isInteger(saved[key]))s.level=saved[key]}
 switchMode(mode);$('storage-status').textContent='Imported saved combat levels into all three styles.';
 }catch{$('storage-status').textContent='Could not read the saved Combat Calculator levels.'}
};
window.addEventListener('scroll',()=>{closeItemMenu();hideTooltip();positionSetBonuses()},true);
window.addEventListener('resize',()=>{closeItemMenu();hideTooltip();positionSetBonuses()});
document.addEventListener('keydown',e=>{
 if(!itemMenu.hidden&&(e.key==='Escape'||e.key==='Tab')){closeItemMenu(true);hideTooltip();if(e.key==='Escape')e.preventDefault();return;}
 if(e.key==='Escape'){hideTooltip();closeSetBonuses();closePresetForm()}
});
switchMode(mode);
