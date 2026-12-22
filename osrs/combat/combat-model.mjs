export const SKILLS = [
  {id:'attack',name:'Attack',icon:'⚔️',min:1,color:'#e6a16c'},
  {id:'strength',name:'Strength',icon:'💪',min:1,color:'#e6a16c'},
  {id:'defence',name:'Defence',icon:'🛡️',min:1,color:'#91bbdd'},
  {id:'hitpoints',name:'Hitpoints',icon:'❤️',min:10,color:'#e58b91'},
  {id:'ranged',name:'Ranged',icon:'🏹',min:1,color:'#9bd184'},
  {id:'magic',name:'Magic',icon:'✨',min:1,color:'#b9a2ff'},
  {id:'prayer',name:'Prayer',icon:'☀️',min:1,color:'#edce88'}
];
export const FRESH = Object.freeze(Object.fromEntries(SKILLS.map(s=>[s.id,s.min])));
export const MAGE_EXAMPLE=Object.freeze({...FRESH,magic:60,hitpoints:40});
export const MAXED=Object.freeze(Object.fromEntries(SKILLS.map(s=>[s.id,99])));

export function validLevels(raw) {
  const result={};
  for(const s of SKILLS) {
    const value=raw?.[s.id];
    if(value===undefined||value===null||String(value).trim()==='')return null;
    const n=Number(value);
    if(!Number.isInteger(n)||n<s.min||n>99)return null;
    result[s.id]=n;
  }
  return result;
}

// Exact integer arithmetic, with every contribution expressed in fortieths.
export function calculateCombat(raw) {
  const l=validLevels(raw);
  if(!l)return null;
  const base=10*(l.defence+l.hitpoints+Math.floor(l.prayer/2));
  const styleUnits={
    Melee:13*(l.attack+l.strength),
    Ranged:13*Math.floor(3*l.ranged/2),
    Magic:13*Math.floor(3*l.magic/2)
  };
  const strongest=Math.max(...Object.values(styleUnits));
  const styles=Object.keys(styleUnits).filter(key=>styleUnits[key]===strongest);
  const total=base+strongest;
  const level=Math.floor(total/40);
  return {
    level,raw:total/40,base:base/40,
    melee:styleUnits.Melee/40,ranged:styleUnits.Ranged/40,magic:styleUnits.Magic/40,
    styles,progress:(total%40)/40,
    remainder:level>=126?0:(40-(total%40))/40,
    max:level>=126
  };
}

const XP=[0,0];
let points=0;
for(let level=1;level<99;level++){
  points+=Math.floor(level+300*2**(level/7));
  XP[level+1]=Math.floor(points/4);
}
export function xpForLevel(level){return XP[level]??null}
export function levelForXP(xp){
  if(!Number.isFinite(xp)||xp<0)return null;
  for(let i=99;i>=1;i--)if(xp>=XP[i])return i;
  return 1;
}
// Rough estimate from level-start XP and an assumed 3 offensive XP per HP XP.
// Magic spell XP, quests, cannon, and alternate training can break this assumption.
export function estimateHitpoints(levels,{excludeMagic=false,excludeRanged=false}={}){
  const ids=['attack','strength','defence',...(excludeRanged?[]:['ranged']),...(excludeMagic?[]:['magic'])];
  const xp=xpForLevel(10)+ids.reduce((sum,id)=>sum+xpForLevel(levels[id]),0)/3;
  return Math.max(10,levelForXP(Math.floor(xp)));
}
export function effectiveLevels(levels,options={}){
  return options.estimateHp?{...levels,hitpoints:estimateHitpoints(levels,options)}:{...levels};
}
export function evaluate(levels,options={}) {
  return calculateCombat(effectiveLevels(levels,options));
}
// Change one entered skill at a time; HP estimate is recalculated when enabled.
export function nextTraining(levels,options={},target=null){
  const effective=effectiveLevels(levels,options),current=calculateCombat(effective);
  if(!current)return [];
  const desired=target===null?current.level+1:target;
  return SKILLS.map(skill=>{
    const id=skill.id,level=effective[id];
    if(options.estimateHp&&id==='hitpoints')return {id,name:skill.name,current:level,estimated:true,maxSafe:null,targetLevel:null,delta:null};
    let maxSafe=level,targetLevel=null;
    for(let n=level+1;n<=99;n++){
      const combat=evaluate({...levels,[id]:n},options).level;
      if(combat===current.level)maxSafe=n;
      if(desired>current.level&&desired<=126&&combat>=desired&&targetLevel===null)targetLevel=n;
    }
    return {id,name:skill.name,current:level,maxSafe,targetLevel,delta:targetLevel===null?null:targetLevel-level,estimated:false};
  });
}
