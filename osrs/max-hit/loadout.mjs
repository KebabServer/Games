import {applyPotion} from './setup-controls.mjs?v=8';
import {ammoRequirements} from './item-stats.mjs?v=8';
import {spellById} from './max-hit-model.mjs?v=8';
import {attackBonuses} from './attack-bonuses.mjs?v=8';
import {equipment} from './gear-catalog.mjs?v=8';
import {CATALOG, ammoChoices, compareWeapon, weaponEligible} from './weapon-comparison.mjs?v=8';

export const slots = {
  weapon:'Weapon', shield:'Offhand', ammo:'Ammo', head:'Head', cape:'Cape',
  neck:'Neck', body:'Body', legs:'Legs', hands:'Hands', feet:'Feet', ring:'Ring'
};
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
    items[slot] = choices[slot].find(i=>i.id===ids[slot]) ||
      (slot==='ammo' && ammo?.length ? choices.ammo[0] : empty);
  }
  return {items,choices,requiresAmmo:!!ammo?.length};
}

// Keep manual adjustments separate so repeated swaps never accumulate bonuses.
export function withGear(mode, setup, items) {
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
  const base = item => (item.baseName??item.name).replace(/ \(or\)$/i,'');
  const elite = base(body)==='Elite void top' && base(legs)==='Elite void robe';
  const helm = {melee:'melee',ranged:'ranger',magic:'mage'}[mode];
  if (base(head)==='Void '+helm+' helm' && base(hands)==='Void knight gloves' &&
      /^(Elite void|Void knight) top$/.test(base(body)) && /^(Elite void|Void knight) robe$/.test(base(legs))) {
    if (mode==='magic') s.void ||= elite;
    else s.set = elite && mode==='ranged' ? 'elite' : 'void';
  }
  if (mode==='magic') {
    const element=spellById(s.spell).element;
    s.amulet ||= !!element && (base(items.neck).toLowerCase()==='amulet of '+(element==='wind'?'air':element)||base(items.neck)==='Elemental amulet');
    s.tome = element && base(shield).toLowerCase()==='tome of '+element?'pvm':s.tome;
    s.chaos ||= base(hands)==='Chaos gauntlets';
    s.virtus = Math.max(s.virtus,armour.filter(i=>/virtus /i.test(i.name)).length);
  }
  if (mode==='ranged') s.crystal ||= armour.every(i=>base(i).startsWith('Crystal '));
  return s;
}

export function evaluateLoadout(mode,setup){
  const {items}=equipped(mode,setup);
  return compareWeapon(items.weapon,mode,withGear(mode,setup,items));
}
export function rankSlot(mode, setup, slot, filters={}) {
  const {items,choices,requiresAmmo} = equipped(mode,setup);
  const current = evaluateLoadout(mode,setup);
  if (slot==='shield' && items.weapon.two) return [];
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
