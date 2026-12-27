import {boostedLevel,spellById} from './max-hit-model.mjs?v=2';

// OSRS Wiki contributors (CC BY-SA 3.0), weirdgloop/osrs-dps-calc cdn/json/monsters.json.
// Defence bonuses follow the weapon catalogue order: stab, slash, crush, ranged, magic.
export const enemies = {
  crab:{name:'Gemstone Crab',def:1,magic:1,size:5,bonuses:[0,0,0,0,0]},
  cow:{name:'Cow',def:1,magic:1,size:2,bonuses:[-21,-21,-21,-21,-21]},
  sand:{name:'Sand Crab',def:1,magic:1,size:1,bonuses:[0,0,0,0,0],element:'earth',severity:20},
  hill:{name:'Hill Giant',def:26,magic:1,size:2,bonuses:[0,0,0,0,0],element:'earth',severity:25},
  moss:{name:'Moss giant (42)',def:30,magic:1,size:2,bonuses:[0,0,0,0,0],element:'fire',severity:50},
  ogress:{name:'Ogress Warrior',def:82,magic:60,size:2,bonuses:[10,12,12,16,14],element:'earth',severity:20},
  fire:{name:'Fire giant (104)',def:120,magic:1,size:2,bonuses:[20,10,10,-10,50],element:'water',severity:100},
  abyssal:{name:'Abyssal demon',def:135,magic:1,size:1,bonuses:[20,20,20,20,0]},
  custom:{name:'Custom enemy'}
};
export function enemyFor(s){
  if(s.enemy==='custom')return {...enemies.custom,def:s.enemyDef,magic:s.enemyMagic,size:s.size,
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
export function hitChance(w,mode,s,style){
  const enemy=enemyFor(s);
  // Approximate melee attack type from the weapon's strongest native stat.
  const melee=w.atk.slice(0,3);
  const index=mode==='ranged'?3:mode==='magic'?4:melee.indexOf(Math.max(...melee));
  let bonus=w.atk[index]+(s.gearAtk?.[index]??0)+(w.two?0:s.shieldAtk?.[index]??0);
  const level=mode==='melee'?s.attack+(s.attackBoost||0):boostedLevel(mode,s).level;
  const stance=style==='accurate'?3:style==='controlled'?1:0;
  let effective=scale(level,100+(prayerPct[s.prayer]||0))+stance+(mode==='magic'?9:8);
  if(s.set==='void'||s.set==='elite')effective=scale(effective,110);
  if(s.void)effective=scale(effective,145);
  if(mode==='magic'&&/tumeken's shadow/i.test(w.name))bonus*=s.toa?4:3;
  let attack=effective*Math.max(0,bonus+64);
  if(s.target==='slayer'||s.target==='salve')attack=mode==='magic'?scale(attack,115):Math.floor(attack*7/6);
  if(s.target==='salve-e')attack=scale(attack,120);
  if(mode==='magic'&&!w.type.startsWith('Powered')&&spellById(s.spell).element)attack=scale(attack,100+s.weakness);
  if(mode==='ranged'&&s.crystal&&/crystal bow|faerdhinen/i.test(w.name))attack=scale(attack,130);
  const defence=((mode==='magic'?enemy.magic:enemy.def)+9)*(64+enemy.bonuses[index]);
  return attack>defence?1-(defence+2)/(2*(attack+1)):attack/(2*(defence+1));
}
