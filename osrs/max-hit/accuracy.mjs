import {crystalBow} from './set-bonuses.mjs?v=12';
import {defenceBonuses} from './defence-bonuses.mjs?v=12';
import {boostedLevel,spellById} from './max-hit-model.mjs?v=12';

// OSRS Wiki contributors (CC BY-SA 3.0), weirdgloop/osrs-dps-calc cdn/json/monsters.json.
// Defence bonuses follow the weapon catalogue order: stab, slash, crush, ranged, magic.
export const enemies = {
  crab:{style:'Crush',attack:1,attackBonus:0,name:'Gemstone Crab',def:1,magic:1,size:5,bonuses:[0,0,0,0,0]},
  rat:{style:'Stab',attack:22,attackBonus:0,name:'Giant rat (26)',def:22,magic:1,size:2,bonuses:[0,0,0,0,0],rat:true},
  cow:{style:'Crush',attack:1,attackBonus:-15,name:'Cow',def:1,magic:1,size:2,bonuses:[-21,-21,-21,-21,-21]},
  sand:{style:'Crush',attack:1,attackBonus:0,name:'Sand Crab',def:1,magic:1,size:1,bonuses:[0,0,0,0,0],element:'earth',severity:20},
  hill:{style:'Crush',attack:18,attackBonus:18,name:'Hill Giant',def:26,magic:1,size:2,bonuses:[0,0,0,0,0],element:'earth',severity:25},
  moss:{style:'Crush',attack:30,attackBonus:33,name:'Moss giant (42)',def:30,magic:1,size:2,bonuses:[0,0,0,0,0],element:'fire',severity:50},
  ogress:{style:'Crush',attack:68,attackBonus:0,name:'Ogress Warrior',def:82,magic:60,size:2,bonuses:[10,12,12,16,14],element:'earth',severity:20},
  fire:{style:'Slash',attack:65,attackBonus:50,name:'Fire giant (104)',def:120,magic:1,size:2,bonuses:[20,10,10,-10,50],element:'water',severity:100},
  abyssal:{style:'Stab',attack:97,attackBonus:0,name:'Abyssal demon',def:135,magic:1,size:1,bonuses:[20,20,20,20,0]},
  custom:{name:'Custom enemy'}
};
export function enemyFor(s){
  if(s.enemy==='custom')return {...enemies.custom,style:s.enemyStyle??'Crush',attack:s.enemyAttack??1,attackBonus:s.enemyAttackBonus??0,def:s.enemyDef,magic:s.enemyMagic,size:s.size,
    bonuses:Array(5).fill(s.enemyBonus)};
  return enemies[s.enemy]??enemies.crab;
}
export function againstEnemy(mode,s){
  if(s.enemy==='custom')return s;
  const e=enemyFor(s);
  const weakness=mode==='magic' && e.element && spellById(s.spell).element===e.element ? e.severity : 0;
  return {...s,size:e.size,weakness,dragons:false,wilderness:false,toa:false,
    target:['abyssal','hill','moss','fire'].includes(s.enemy)&&s.target==='slayer'?'slayer':'none'};
}

const prayerPct={chivalry:15,piety:20,sharp:5,hawk:10,eagle:15,deadeye:18,rigour:20,
  lore:10,might:15,vigour:18,augury:25};
const scale=(value,pct)=>Math.floor(value*pct/100);
const types=['Stab','Slash','Crush','Ranged','Magic'];
function rollChance(attack,defence){
  return attack>defence?1-(defence+2)/(2*(attack+1)):attack/(2*(defence+1));
}
export function attackRolls(w,mode,s,style){
  const enemy=enemyFor(s);
  // Approximate melee attack type from the weapon's strongest native stat.
  const melee=w.atk.slice(0,3);
  const index=mode==='ranged'?3:mode==='magic'?4:(melee.every(v=>v===0)&&['Blunt','Unarmed'].includes(w.type)?2:melee.indexOf(Math.max(...melee)));
  let bonus=w.atk[index]+(s.gearAtk?.[index]??0)+(w.two?0:s.shieldAtk?.[index]??0);
  const level=mode==='melee'?s.attack+(s.attackBoost||0):boostedLevel(mode,s).level;
  const stance=style==='accurate'?3:style==='controlled'?1:0;
  let effective=scale(level,100+(prayerPct[s.prayer]||0))+stance+(mode==='magic'?9:8);
  if(s.set==='void'||s.set==='elite')effective=scale(effective,110);
  if(mode==='magic'&&(s.voidAccuracy||s.void))effective=scale(effective,145);
  if(mode==='magic'&&/tumeken's shadow/i.test(w.name))bonus*=s.toa?4:3;
  let attack=effective*Math.max(0,bonus+64);
  const baseAttack=attack;
  if(s.target==='slayer'||s.target==='salve')attack=mode==='magic'?scale(attack,115):Math.floor(attack*7/6);
  if(s.target==='salve-e')attack=scale(attack,120);
  if(mode==='magic'&&!w.type.startsWith('Powered')&&spellById(s.spell).element)attack=scale(attack,100+s.weakness);
  if(mode==='ranged'&&crystalBow(w))attack=scale(attack,100+(s.crystalAccuracy??(s.crystal?30:0)));
  if(mode==='melee'&&s.obsidian)attack+=Math.floor(baseAttack/10);
  const defence=((mode==='magic'?enemy.magic:enemy.def)+9)*(64+enemy.bonuses[index]);
  return {type:types[index],level,bonus,attack,defence,chance:rollChance(attack,defence),
    defenceLevel:mode==='magic'?enemy.magic:enemy.def,defenceBonus:enemy.bonuses[index]};
}
export function hitChance(w,mode,s,style){
  return attackRolls(w,mode,s,style).chance;
}

// Every preset attacks with melee. Use the matching defensive stat for each item.
export function incomingRolls(items,s,style){
  const enemy=enemyFor(s);
  const index=types.indexOf(enemy.style);
  const defenceBonus=Object.entries(items).reduce((sum,[slot,item])=>{
    if(slot==='shield' && items.weapon.two)return sum;
    return sum+(defenceBonuses[item.id]?.[index]??0);
  },0);
  const stance=style==='controlled'?1:['defensive','longrange'].includes(style)?3:0;
  const prayer=({chivalry:20,piety:25,rigour:25,augury:25,deadeye:5,vigour:5})[s.prayer]??0;
  const defence=(scale(Math.max(0,s.defence+(s.defenceBoost||0)),100+prayer)+stance+8)*Math.max(0,64+defenceBonus);
  const attack=(enemy.attack+9)*(64+enemy.attackBonus);
  return {type:enemy.style,level:enemy.attack,bonus:enemy.attackBonus,attack,defence,
    defenceLevel:Math.max(0,s.defence+(s.defenceBoost||0)),defenceBonus,chance:rollChance(attack,defence)};
}
