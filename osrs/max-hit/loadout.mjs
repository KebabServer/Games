import {applyPotion} from './setup-controls.mjs?v=12';
import {ammoRequirements} from './item-stats.mjs?v=12';
import {spellById} from './max-hit-model.mjs?v=12';
import {attackBonuses} from './attack-bonuses.mjs?v=12';
import {equipment} from './gear-catalog.mjs?v=12';
import {SET_BONUSES,baseName,crystalBow,crystalBonuses,meleeSetEffects} from './set-bonuses.mjs?v=12';
import {CATALOG, ammoChoices, compareWeapon, weaponEligible} from './weapon-comparison.mjs?v=12';

export const slots = {
  weapon:'Weapon', shield:'Offhand', ammo:'Ammo', head:'Head', cape:'Cape',
  neck:'Neck', body:'Body', legs:'Legs', hands:'Hands', feet:'Feet', ring:'Ring'
};
export const slotsFor=mode=>Object.entries(slots).filter(([slot])=>mode!=='melee'||slot!=='ammo');
const defaults = {melee:1321, ranged:841, magic:1387};
const gear = Object.fromEntries(Object.entries(equipment).map(([slot,rows]) =>
  [slot, rows.map(([id,name,s,r,m,members,req={},restricted=false,version='',baseName=name])=>({id,name,s,r,m,members,req,restricted,version,baseName}))]));
const empty = {id:0,name:'Empty',s:0,r:0,m:0,req:{}};

export function equipped(mode, setup) {
  const ids = setup.items || {};
  const weapons = CATALOG.filter(w=>w.modes.includes(mode));
  const weapon = weapons.find(w=>w.id===ids.weapon) || weapons.find(w=>w.id===defaults[mode]);
  const ammo = mode==='ranged' || weapon.type==='Salamander' ? ammoChoices(weapon,setup.ammoTier) : [];
  const choices = {...gear,weapon:weapons};
  if (ammo?.length) choices.ammo = ammo.map(a=>({...a,req:a.req??ammoRequirements[a.id]??{},s:0,r:0,m:0}));
  const items = {weapon};
  for (const slot of Object.keys(gear)) {
    items[slot] = slot==='ammo'&&mode==='melee' ? (ammo?.length?choices.ammo[0]:empty) : choices[slot].find(i=>i.id===ids[slot]) ||
      (slot==='ammo' && ammo?.length ? choices.ammo[0] : empty);
  }
  return {items,choices,requiresAmmo:!!ammo?.length};
}

// Keep manual adjustments separate so repeated swaps never accumulate bonuses.
export function withGear(mode, setup, items, {withoutSetBonuses=false}={}) {
  setup=applyPotion(mode,setup);
  const key = {melee:'s',ranged:'r',magic:'m'}[mode];
  const other = Object.entries(items).filter(([slot])=>slot!=='weapon' && slot!=='shield');
  const sum = stat => other.reduce((total,[,item])=>total+item[stat],0);
  const {head,body,legs,hands,shield} = items;
  const s = {...setup,bonus:setup.bonus+sum(key),offhand:setup.offhand+shield[key],
    meleeGear:(setup.meleeGear||0)+sum('s'),meleeShield:shield.s,ammoId:items.ammo.id};
  s.gearAtk = [0,1,2,3,4].map(k=>other.reduce((sum,[,i])=>sum+(attackBonuses[i.id]?.[k]??0),0));
  s.shieldAtk = attackBonuses[shield.id];
  const armour = [head,body,legs];
  const base = baseName;
  const elite = base(body)==='elite void top' && base(legs)==='elite void robe';
  const helm = {melee:'melee',ranged:'ranger',magic:'mage'}[mode];
  if (!withoutSetBonuses && base(head)==='void '+helm+' helm' && base(hands)==='void knight gloves' &&
      /^(elite void|void knight) top$/.test(base(body)) && /^(elite void|void knight) robe$/.test(base(legs))) {
    if (mode==='magic') {s.voidAccuracy=true;s.void ||= elite;}
    else s.set = elite && mode==='ranged' ? 'elite' : 'void';
  }
  if (mode==='magic') {
    const element=spellById(s.spell).element;
    s.amulet ||= !!element && (base(items.neck).toLowerCase()==='amulet of '+(element==='wind'?'air':element)||base(items.neck)==='elemental amulet');
    s.tome = element && base(shield).toLowerCase()==='tome of '+element?'pvm':s.tome;
    s.chaos ||= base(hands)==='chaos gauntlets';
    if(!withoutSetBonuses)s.virtus = Math.max(s.virtus,armour.filter(i=>/virtus /i.test(i.name)).length);
  }
  if (mode==='ranged'&&!withoutSetBonuses) {const c=crystalBonuses(items);s.crystalAccuracy=c.accuracy;s.crystalDamage=c.damage;s.crystal=c.accuracy===30;}
  if(mode==='melee'&&!withoutSetBonuses)Object.assign(s,meleeSetEffects(items));
  if(withoutSetBonuses){s.obsidian=s.berserkerNecklace=s.dharok=s.bloodMoon=false;s.set='none';s.void=false;s.voidAccuracy=false;s.virtus=0;s.crystal=false;s.crystalAccuracy=0;s.crystalDamage=0;}
  return s;
}

export function evaluateLoadout(mode,setup){
  const {items}=equipped(mode,setup);
  return compareWeapon(items.weapon,mode,withGear(mode,setup,items));
}
export function rankSlot(mode, setup, slot, filters={}) {
  const {items,choices,requiresAmmo} = equipped(mode,setup);
  const current = evaluateLoadout(mode,setup);
  if ((slot==='shield' && items.weapon.two)||(mode==='melee'&&slot==='ammo')) return [];
  const candidates = choices[slot].filter(i=>
    (filters.restricted || !i.restricted) &&
    (filters.world==='f2p' ? !i.members : filters.world!=='members' || i.members) &&
    (!filters.usable || weaponEligible(i,mode,setup)));
  if (slot!=='weapon' && !(slot==='ammo' && requiresAmmo)) candidates.push(empty);
  return candidates.map(item=>{
    const result = evaluateLoadout(mode,{...setup,items:{...setup.items,[slot]:item.id}});
    const dps = result.dps;
    const delta = current.dps==null || dps==null ? null : dps-current.dps;
    return {item,dps,delta,bonus:result.bonus,result};
  }).sort((a,b)=>(b.dps??-1)-(a.dps??-1) || b.bonus-a.bonus || a.item.name.localeCompare(b.item.name));
}

// Compare the full set with its effect disabled on the exact same gear. The difference
// is the passive itself, not the change in ordinary item bonuses.
export function previewSetBonuses(mode,setup){
 const current=evaluateLoadout(mode,setup);
 return SET_BONUSES[mode].map(entry=>{
  if(!entry.modeled)return {...entry,passiveDelta:null,loadoutDelta:null};
  const gearIds={...entry.gear};
  if(entry.fallbackWeapon&&!crystalBow(current.w))gearIds.weapon=entry.fallbackWeapon;
  const next={...setup,items:{...setup.items,...gearIds}};
  const {items}=equipped(mode,next),enabled=compareWeapon(items.weapon,mode,withGear(mode,next,items));
  const disabled=compareWeapon(items.weapon,mode,withGear(mode,next,items,{withoutSetBonuses:true}));
  const delta=(a,b)=>a==null||b==null?null:a-b;
  return {...entry,weapon:items.weapon.name,result:enabled,passiveDelta:delta(enabled.dps,disabled.dps),loadoutDelta:delta(enabled.dps,current.dps),
    eligible:Object.keys(gearIds).every(slot=>weaponEligible(items[slot],mode,next))};
 });
}

export function currentSetBonus(mode,setup){
 const {items}=equipped(mode,setup),s=withGear(mode,setup,items),effects=[];
 if(mode==='melee'){
  if(s.set==='void')effects.push('Void melee');
  if(s.obsidian)effects.push('Obsidian: +10% accuracy / base damage');
  if(s.berserkerNecklace)effects.push('Berserker necklace: +20% damage');
  if(s.dharok)effects.push('Dharok’s: '+s.currentHp+'/'+s.maxHp+' HP');
  if(s.bloodMoon)effects.push('Blood Moon: faster attack cycle');
 }
 if(mode==='ranged'){
  if(s.set==='void'||s.set==='elite')effects.push(s.set==='elite'?'Elite Void ranged':'Void ranged');
  if(s.crystalAccuracy&&crystalBow(items.weapon))effects.push('Crystal: +'+s.crystalAccuracy+'% accuracy / +'+s.crystalDamage+'% damage');
 }
 if(mode==='magic'){
  if(s.voidAccuracy||s.void)effects.push(s.void?'Elite Void mage':'Void mage');
  if(s.virtus&&!items.weapon.type.startsWith('Powered')&&spellById(s.spell).group==='Ancient Magicks')effects.push('Virtus: +'+(3*s.virtus)+'% Ancient Magicks damage');
 }
 const on=compareWeapon(items.weapon,mode,s),off=compareWeapon(items.weapon,mode,withGear(mode,setup,items,{withoutSetBonuses:true}));
 return {effects,delta:on.dps==null||off.dps==null?null:on.dps-off.dps};
}
