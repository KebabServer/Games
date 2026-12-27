import {attackBonuses} from './attack-bonuses.mjs';
import {equipment} from './gear-catalog.mjs';
import {CATALOG, ammoChoices, compareWeapon, weaponEligible} from './weapon-comparison.mjs?v=5';

export const slots = {
  weapon:'Weapon', shield:'Offhand', ammo:'Ammo', head:'Head', cape:'Cape',
  neck:'Neck', body:'Body', legs:'Legs', hands:'Hands', feet:'Feet', ring:'Ring'
};
const defaults = {melee:1321, ranged:841, magic:1387};
const gear = Object.fromEntries(Object.entries(equipment).map(([slot,rows]) =>
  [slot, rows.map(([id,name,s,r,m,members,req={}])=>({id,name,s,r,m,members,req}))]));
const empty = {id:0,name:'Empty',s:0,r:0,m:0,req:{}};

export function equipped(mode, setup) {
  const ids = setup.items || {};
  const weapons = CATALOG.filter(w=>w.modes.includes(mode));
  const weapon = weapons.find(w=>w.id===ids.weapon) || weapons.find(w=>w.id===defaults[mode]);
  const ammo = mode==='ranged' ? ammoChoices(weapon,setup.ammoTier) : [];
  const choices = {...gear,weapon:weapons};
  if (ammo?.length) choices.ammo = ammo.map(a=>({...a,req:{},s:0,r:0,m:0}));
  const items = {weapon};
  for (const slot of Object.keys(gear)) {
    items[slot] = choices[slot].find(i=>i.id===ids[slot]) ||
      (slot==='ammo' && ammo?.length ? choices.ammo[0] : empty);
  }
  return {items,choices,requiresAmmo:!!ammo?.length};
}

// Keep manual adjustments separate so repeated swaps never accumulate bonuses.
export function withGear(mode, setup, items) {
  const key = {melee:'s',ranged:'r',magic:'m'}[mode];
  const other = Object.entries(items).filter(([slot])=>slot!=='weapon' && slot!=='shield');
  const sum = stat => other.reduce((total,[,item])=>total+item[stat],0);
  const {head,body,legs,hands,shield} = items;
  const s = {...setup,bonus:setup.bonus+sum(key),offhand:setup.offhand+shield[key],
    meleeGear:(setup.meleeGear||0)+sum('s'),meleeShield:shield.s,ammoId:setup.items?.ammo};
  s.gearAtk = [0,1,2,3,4].map(k=>other.reduce((sum,[,i])=>sum+(attackBonuses[i.id]?.[k]??0),0));
  s.shieldAtk = attackBonuses[shield.id];
  const armour = [head,body,legs];
  const elite = body.name==='Elite void top' && legs.name==='Elite void robe';
  const helm = {melee:'melee',ranged:'ranger',magic:'mage'}[mode];
  if (head.name==='Void '+helm+' helm' && hands.name==='Void knight gloves' &&
      /^(Elite void|Void knight) top$/.test(body.name) && /^(Elite void|Void knight) robe$/.test(legs.name)) {
    if (mode==='magic') s.void ||= elite;
    else s.set = elite && mode==='ranged' ? 'elite' : 'void';
  }
  if (mode==='magic') {
    s.chaos ||= hands.name==='Chaos gauntlets';
    s.virtus = Math.max(s.virtus,armour.filter(i=>/virtus /i.test(i.name)).length);
  }
  if (mode==='ranged') s.crystal ||= armour.every(i=>i.name.startsWith('Crystal '));
  return s;
}

export function rankSlot(mode, setup, slot, filters={}) {
  const {items,choices,requiresAmmo} = equipped(mode,setup);
  const evaluate = next=>compareWeapon(next.weapon,mode,withGear(mode,setup,next));
  const current = evaluate(items);
  if (slot==='shield' && items.weapon.two) return [];
  const candidates = choices[slot].filter(i=>
    (filters.restricted || !i.restricted) &&
    (filters.world==='f2p' ? !i.members : filters.world!=='members' || i.members) &&
    (!filters.usable || weaponEligible(i,mode,setup)));
  if (slot!=='weapon' && !(slot==='ammo' && requiresAmmo)) candidates.push(empty);
  return candidates.map(item=>{
    const result = slot==='ammo' ? compareWeapon(items.weapon,mode,{...withGear(mode,setup,items),ammoId:item.id}) : evaluate({...items,[slot]:item});
    const dps = result.dps;
    const delta = current.dps==null || dps==null ? null : dps-current.dps;
    return {item,dps,delta,bonus:result.bonus};
  }).sort((a,b)=>(b.dps??-1)-(a.dps??-1) || b.bonus-a.bonus || a.item.name.localeCompare(b.item.name));
}
