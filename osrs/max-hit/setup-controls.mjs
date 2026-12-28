import {BOOSTS,PRAYERS,STYLES} from './max-hit-model.mjs?v=12';
import {COMPARE_DEFAULTS} from './weapon-comparison.mjs?v=12';

const boost=(level,pct,flat)=>Math.sign(pct)*Math.floor(level*Math.abs(pct)/100)+flat;
// A single selected boost represents one potion/effect. Combined potions explicitly boost each applicable skill.
const potions={
 melee:[
  ['none','None','none'],
  ['attack','Attack potion','none',[10,3]],
  ['strength','Strength potion','strength'],
  ['combat','Combat potion','strength',[10,3]],
  ['super-attack','Super attack','none',[15,5]],
  ['super','Super strength','super'],
  ['super-combat','Super combat potion','super',[15,5],[15,5]],
  ['zamorak','Zamorak brew','zamorak',[20,2],[-10,-2]],
  ['super-defence','Super defence','none',null,[15,5]],
 ],
 ranged:[
  ['none','None','none'],
  ['ranging','Ranging potion','ranging'],
  ['bastion','Bastion potion','ranging',null,[15,5]],
  ['super-combat','Super combat potion','none',[15,5],[15,5],'super'],
  ['super-strength','Super strength','none',null,null,'super'],
  ['strength','Strength potion','none',null,null,'strength'],
  ['super-defence','Super defence','none',null,[15,5]],
 ],
 magic:[
  ['none','None','none'],
  ['magic','Magic potion','magic'],
  ['battlemage','Battlemage potion','magic',null,[15,5]],
  ...BOOSTS.magic.filter(([id])=>['ancient','forgotten','heart','saturated'].includes(id)).map(([id,name])=>[id,name,id,null,['ancient','forgotten'].includes(id)?[-10,-2]:null]),
  ['super-defence','Super defence','none',null,[15,5]],
 ]
};
export const prayerLevels={burst:4,superhuman:13,ultimate:31,chivalry:60,piety:70,sharp:8,hawk:26,eagle:44,deadeye:62,rigour:74,lore:9,might:27,vigour:63,augury:77};
export const choicesFor=(mode,key)=>{
 if(key==='potion')return potions[mode].map(([id,name])=>[id,name]);
 if(key==='prayer')return PRAYERS[mode].map(([id,name])=>[id,name]);
 if(key==='style')return mode==='melee'?[['best','Auto'],...STYLES.melee.map(([id])=>[id,id[0].toUpperCase()+id.slice(1)])]:mode==='ranged'?STYLES.ranged.map(([id])=>[id,id[0].toUpperCase()+id.slice(1)]):[['cast','Cast']];
 return [];
};
export function applyPotion(mode,setup){
 if(setup.potion==null)return setup;
 const [, ,id,attack,defence,meleeBoost]=potions[mode].find(p=>p[0]===setup.potion)||potions[mode][0];
 const change=(level,values)=>values?boost(level??1,...values):0;
 return {...setup,boost:id,attackBoost:change(setup.attack,attack),defenceBoost:change(setup.defence,defence),meleeBoost:meleeBoost||'none'};
}
// Migrate existing loadouts, retaining only controls a player can change on this screen.
export function cleanSetup(mode,raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const s={attack:1,...COMPARE_DEFAULTS[mode],potion:'none'};
 const allowed=['level','attack','strength','defence','ranged','magic','prayer','style','spell','customBase',
  'enemy','enemyDef','enemyMagic','enemyBonus','enemyAttack','enemyAttackBonus','enemyStyle','size','items'];
 for(const key of allowed)if(raw[key]!=null)s[key]=raw[key];
 const legacy=raw.potion??raw.boost;
 if(potions[mode].some(([id])=>id===legacy))s.potion=legacy;
 if(!choicesFor(mode,'prayer').some(([id])=>id===s.prayer))s.prayer='none';
 if(!choicesFor(mode,'style').some(([id])=>id===s.style))s.style=mode==='melee'?'best':mode==='ranged'?'rapid':'cast';
 if(mode==='melee'){
  const validHp=Number.isInteger(raw.maxHp)&&raw.maxHp>=10&&raw.maxHp<=99;
  s.maxHp=validHp?raw.maxHp:10;
  // Earlier versions stored hidden 99/1 defaults; don't silently activate low-HP combat.
  s.currentHp=raw.hpConfigured===true&&Number.isInteger(raw.currentHp)?Math.max(1,Math.min(s.maxHp,raw.currentHp)):s.maxHp;
  s.hpConfigured=true;
 }
 if(mode==='ranged'&&!Number.isInteger(s.strength))s.strength=1;
 return s;
}
export function rankControl(mode,setup,key,evaluate){
 const current=evaluate(setup);
 return choicesFor(mode,key).map(([id,name])=>{
  const result=evaluate({...setup,[key]:id});
  return {id,name,dps:result.dps,delta:result.dps==null||current.dps==null?null:result.dps-current.dps,result};
 }).sort((a,b)=>(b.dps??-1)-(a.dps??-1)||a.name.localeCompare(b.name));
}
