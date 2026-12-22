import {MODES,BOOSTS,PRAYERS,STYLES,SETS,TARGETS,EFFECTS,SPELLS,DEFAULTS,sanitize,calculate,nextUpgrades,spellById} from './max-hit-model.mjs?v=1';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const storageKey='osrs-max-hit-calculator-v1';
const names={melee:'Melee',ranged:'Ranged',magic:'Magic'},colors={melee:'#e4a36f',ranged:'#a1d89b',magic:'#b9a2ff'};
let mode='melee',setups=Object.fromEntries(MODES.map(m=>[m,{...DEFAULTS[m]}]));
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved){if(MODES.includes(saved.mode))mode=saved.mode;for(const m of MODES)setups[m]=sanitize(m,saved.setups?.[m]);}}catch{}
function save(){try{localStorage.setItem(storageKey,JSON.stringify({mode,setups}));$('storage-status').textContent='Each style is saved separately in this browser.'}catch{$('storage-status').textContent='Browser storage is unavailable; your settings are temporary.'}}
const num=(key,label,min,max,help='',wide=false,step=1)=>({key,label,min,max,step,help,wide,type:'number'});
const select=(key,label,options,help='',wide=false)=>({key,label,options,help,wide,type:'select'});
const check=(key,label)=>({key,label,type:'check'});
function fieldsFor(m,s){
 const stat=m==='melee'?'Strength':m==='ranged'?'Ranged':'Magic';
 const groups=[['Skill and boosts',[num('level',stat+' level',1,99),select('boost','Potion / boost',BOOSTS[m],'Divine variants use the same level boost.'),...(s.boost==='custom'?[num('customBoost','Custom level change',-99,50,'Enter negative values for drained stats.')]:[]),select('prayer','Prayer',PRAYERS[m],m==='magic'?'Magic damage bonus, not accuracy.':'Select the active damage prayer.',true)]]];
 if(m!=='magic'){
  groups.push(['Equipment and style',[num('bonus',m==='melee'?'Total strength bonus':'Total ranged strength',-64,500,'Equipment Stats → Other bonuses. Include weapon and ammo.',true),select('style','Combat style',STYLES[m]),select('set','Armour set',SETS[m]),select('target','Target / Slayer bonus',TARGETS[m],'Slayer and Salve bonuses do not stack.',true)]]);
  const effects=[select('effect','Weapon effect / special attack',EFFECTS[m],'Select an effect only when the weapon and target permit it.',true)];
  if(s.effect==='custom')effects.push(num('multiplier','Final damage multiplier (%)',0,500,'100% = normal damage; 150% = 1.5×.',true,0.1));
  if(s.effect==='dharok')effects.push(num('maxHp','Maximum Hitpoints',10,99),num('currentHp','Current Hitpoints',1,s.maxHp));
  groups.push(['Attack modifiers',effects]);return groups;
 }
 const spell=spellById(s.spell),g=[select('spell','Spell / powered staff',SPELLS.map(x=>[x.id,x.name+' · Lv '+x.level,x.group]),'Elemental spell base damage scales within its tier.',true)];
 if(spell.id==='custom')g.push(num('customBase','Custom base max hit',1,200,'Before magic damage bonuses.',true));
 g.push(num('bonus','Equipment magic damage (%)',0,100,'Enter the unmultiplied total from Equipment Stats. Exclude elite Void’s 5%; select it below.',true,0.1));
 if(spell.id==='shadow')g.push(check('toa','Inside Tombs of Amascut (4× gear)'));
 g.push(select('target','Target / Slayer bonus',TARGETS.magic,'Select one applicable bonus.',true));
 groups.push(['Spell and equipment',g]);
 const extras=[check('void','Elite Void mage (+5%)')];
 if(spell.element){extras.push(num('weakness','Matching elemental weakness (%)',0,200,'Enter the target’s weakness for this spell element.',true));extras.push(check('amulet','Matching elemental amulet (+2 base)'));}
 if(spell.tier==='Bolt')extras.push(check('chaos','Chaos gauntlets (+3 base)'));
 if(spell.god)extras.push(check('charge','Charge + matching cape (+10 base)'));
 if(spell.group==='Standard spellbook')extras.push(check('smoke','Smoke / Twinflame staff (+10% base spell damage)'));
 if(spell.group==='Ancient Magicks')extras.push(select('virtus','Virtus pieces worn',[[0,'None'],[1,'1 piece (+3%)'],[2,'2 pieces (+6%)'],[3,'3 pieces (+9%)']],'Ancient Magicks bonus in addition to normal gear damage.',true));
 if(spell.demonbane){extras.push(select('mark','Mark of Darkness',[[0,'Inactive'],[25,'Active (+25%)'],[50,'Active with Purging staff (+50%)']]),num('demonEff','Target demonbane effectiveness (%)',0,200,'100% for normal demons.'));}
 if(['fire','water','earth'].includes(spell.element))extras.push(select('tome','Charged matching tome',[['none','None'],['pvm','PvM (+10%)'],['pvp','PvP (element-specific)']],'Use only with the matching spell element.',true));
 extras.push(num('multiplier','Custom final multiplier (%)',0,500,'100% = no extra effect. Only for modifiers applied after standard damage.',true,0.1));
 groups.push(['Damage modifiers',extras]);return groups;
}
const switching=new Set(['boost','effect','spell']);
function drawFields(){
 const s=setups[mode],container=$('fields');container.replaceChildren();
 for(const [heading,fields] of fieldsFor(mode,s)){
  const section=make('section',null,'field-group'),h=make('h3',heading),grid=make('div',null,'hit-fields');section.append(h,grid);
  for(const field of fields){
   const wrap=make('div',null,'hit-field'+(field.wide?' wide':'')+(field.type==='check'?' check':''));
   const label=make('label',field.label),input=make(field.type==='select'?'select':'input');input.id='field-'+field.key;label.htmlFor=input.id;input.dataset.key=field.key;
   if(field.type==='check'){input.type='checkbox';input.checked=s[field.key];label.prepend(input);wrap.append(label)}
   else{
    if(field.type==='select'){
     const optgroups=new Map();
     for(const [value,name,group] of field.options){
      const o=make('option',name);o.value=String(value);
      if(field.key==='spell'){if(!optgroups.has(group)){const og=make('optgroup');og.label=group;optgroups.set(group,og);input.append(og)}optgroups.get(group).append(o)}
      else input.append(o);
     }
    }else{input.type='number';input.inputMode=field.step===1?'numeric':'decimal';input.min=String(field.min);input.max=String(field.max);input.step=String(field.step);input.required=true;}
    input.value=String(s[field.key]);wrap.append(label,input);
   }
   if(field.help){const hint=make('small',field.help);hint.id=input.id+'-help';input.setAttribute('aria-describedby',hint.id);wrap.append(hint)}
   input.addEventListener(field.type==='number'?'input':'change',()=>{
    if(!readFields())return;
    if(switching.has(field.key)){drawFields();$('field-'+field.key)?.focus()}
    else if(field.key==='maxHp'){setups[mode].currentHp=Math.min(setups[mode].maxHp,setups[mode].currentHp);drawFields();$('field-maxHp')?.focus()}
    save();render();
   });
   grid.append(wrap);
  }
  container.append(section);
 }
}
function readFields(){
 const s={...setups[mode]};let valid=true;
 for(const input of $('fields').querySelectorAll('[data-key]')){
  let value=input.type==='checkbox'?input.checked:input.value;
  if(input.type==='number'){
   value=Number(value);const ok=input.value.trim()!==''&&Number.isFinite(value)&&input.validity.valid;
   input.setAttribute('aria-invalid',String(!ok));if(!ok)valid=false;
  }
  if(['virtus','mark'].includes(input.dataset.key))value=Number(value);
  s[input.dataset.key]=value;
 }
 $('validation').hidden=valid;
 if(valid){setups[mode]=sanitize(mode,s);return true}
 render(false);return false;
}
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
function render(valid=true){
 const s=setups[mode],r=valid?calculate(mode,s):null,stat=mode==='melee'?'Strength':mode==='ranged'?'Ranged':'Magic';
 $('setup-title').textContent=names[mode]+' setup';$('attack-label').textContent=mode==='magic'?spellById(s.spell).name:names[mode];$('attack-label').style.setProperty('--accent',colors[mode]);
 $('mage-preset').hidden=mode!=='magic';
 $('max-hit').textContent=r?.max==null?'—':fmt(r.max);
 $('result-subtitle').textContent=r?.conditional?'Conditional maximum · per hit':'Per successful hit';
 $('normal-label').textContent=r?.conditional?'Normal max hit':'Attack';
 $('normal-hit').textContent=!r||r.max===null?'—':r.conditional?fmt(r.normal):mode==='magic'?spellById(s.spell).name:'Normal / selected weapon';
 $('multi-hit').hidden=!(r?.hits>1);$('multi-hit').textContent=r?.hits>1?'Up to '+r.hits+' hits · '+fmt(r.max*r.hits)+' total':'';
 $('level-label').textContent=stat+' level';$('bonus-label').textContent=mode==='magic'?'Magic damage bonus':mode==='ranged'?'Ranged strength bonus':'Strength bonus';
 $('wiki-link').href='https://oldschool.runescape.wiki/w/Maximum_'+mode+'_hit';
 const next=r?.max==null?{level:null,bonus:null}:nextUpgrades(mode,s);
 const suffix=mode==='magic'?'%':'';
 $('next-level').textContent=next.level?fmt(next.level.value):'—';
 $('next-level-detail').textContent=next.level?'+'+(next.level.value-s.level)+' levels → '+next.level.max+' hit':r?.max==null?'Enter valid setup':s.level===99?'Level cap reached':'No increase through 99';
 $('next-bonus').textContent=next.bonus?fmt(next.bonus.value)+suffix:'—';
 $('next-bonus-detail').textContent=next.bonus?'+'+fmt(next.bonus.value-s.bonus)+suffix+' → '+next.bonus.max+' hit':r?.max==null?'Enter valid setup':'No increase in allowed range';
 const notes=$('result-notes');notes.replaceChildren();notes.hidden=!r?.notes?.length;
 for(const n of r?.notes||[])notes.append(make('p',n));
 const breakdown=$('breakdown');breakdown.replaceChildren();
 for(const [label,value] of r?.rows||[]){const d=make('div');d.append(make('dt',label),make('dd',value));breakdown.append(d)}
}
function switchMode(next){mode=next;for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));$('validation').hidden=true;drawFields();save();render()}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>switchMode(b.dataset.mode);
$('reset').onclick=()=>{setups[mode]={...DEFAULTS[mode]};switchMode(mode)};
$('mage-preset').onclick=()=>{setups.magic={...DEFAULTS.magic};switchMode('magic')};
$('import-levels').onclick=()=>{
 try{
  const saved=JSON.parse(localStorage.getItem('osrs-combat-calculator-v1')||'null');
  const keys={melee:'strength',ranged:'ranged',magic:'magic'};
  let count=0;
  for(const m of MODES){const l=saved?.levels?.[keys[m]];if(Number.isInteger(l)&&l>=1&&l<=99){setups[m].level=l;count++}}
  if(!count){$('storage-status').textContent='No saved Combat Calculator levels found. Enter your levels there first.';return}
  switchMode(mode);$('storage-status').textContent='Imported saved combat levels into all three styles.';
 }catch{$('storage-status').textContent='Could not read the saved Combat Calculator levels.'}
};
switchMode(mode);
