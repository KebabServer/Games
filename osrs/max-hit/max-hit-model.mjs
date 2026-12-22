// OSRS Wiki: Maximum_melee_hit, Maximum_ranged_hit, Maximum_magic_hit.
// Multipliers are integer ratios; flooring happens at each in-game stage.
const f=(n,a,b=100)=>Math.floor(n*a/b);
const pct=(n,p)=>f(n,100+p);
const bps=(v)=>Math.round(v*100);
export const MODES=['melee','ranged','magic'];
export const BOOSTS={
 melee:[['none','None',0,0],['strength','Strength potion',10,3],['super','Super strength / super combat',15,5],['zamorak','Zamorak brew',12,2],['warlock','Black warlock',15,4],['overload','Overload (CoX strong)',16,6],['salts','Smelling salts',16,11],['custom','Custom boost']],
 ranged:[['none','None',0,0],['ranging','Ranging / bastion potion',10,4],['overload','Overload (CoX strong)',16,6],['salts','Smelling salts',16,11],['nmz','Overload (NMZ)',15,5],['custom','Custom boost']],
 magic:[['none','None',0,0],['magic','Magic potion',0,4],['ancient','Ancient brew',5,2],['forgotten','Forgotten brew',8,3],['heart','Imbued heart',10,1],['saturated','Saturated heart',10,4],['overload','Overload (CoX strong)',16,6],['salts','Smelling salts',16,11],['custom','Custom boost']]
};
export const PRAYERS={
 melee:[['none','None',0],['burst','Burst of Strength (+5%)',5],['superhuman','Superhuman Strength (+10%)',10],['ultimate','Ultimate Strength (+15%)',15],['chivalry','Chivalry (+18%)',18],['piety','Piety (+23%)',23]],
 ranged:[['none','None',0],['sharp','Sharp Eye (+5%)',5],['hawk','Hawk Eye (+10%)',10],['eagle','Eagle Eye (+15%)',15],['deadeye','Deadeye (+18%)',18],['rigour','Rigour (+23%)',23]],
 magic:[['none','None',0],['lore','Mystic Lore (+1% damage)',1],['might','Mystic Might (+2% damage)',2],['vigour','Mystic Vigour (+3% damage)',3],['augury','Augury (+4% damage)',4]]
};
export const STYLES={melee:[['aggressive','Aggressive (+3)',3],['controlled','Controlled (+1)',1],['accurate','Accurate (+0)',0],['defensive','Defensive (+0)',0]],ranged:[['rapid','Rapid (+0)',0],['accurate','Accurate (+3)',3],['longrange','Longrange (+0)',0]]};
export const SETS={melee:[['none','None',100],['void','Full melee Void',110]],ranged:[['none','None',1000],['void','Full ranged Void',1100],['elite','Full elite ranged Void',1125]]};
export const TARGETS={
 melee:[['none','None',1,1],['slayer','Black mask / Slayer helmet on task',7,6],['salve','Salve amulet vs undead',7,6],['salve-e','Salve amulet (e) vs undead',6,5]],
 ranged:[['none','None',1,1],['slayer','Imbued Slayer helmet / mask on task',115,100],['salve','Salve amulet (i) vs undead',7,6],['salve-e','Salve amulet (ei) vs undead',6,5]],
 magic:[['none','None'],['slayer','Imbued Slayer helmet / mask on task'],['salve','Salve amulet (i) vs undead'],['salve-e','Salve amulet (ei) vs undead'],['avarice','Amulet of avarice vs revenants'],['avarice-surge','Avarice + Forinthry Surge vs revenants']]
};
export const EFFECTS={
 melee:[['none','Normal attack',1000,1],['ags','Armadyl godsword special',1375,1],['bgs','Bandos godsword special',1210,1],['godsword','Ancient / Saradomin / Zamorak godsword special',1100,1],['dds','Dragon dagger special (2 hits)',1150,2],['dwh','Dragon warhammer / dragon mace special',1500,1],['dlong','Dragon longsword special',1250,1],['halberd','Dragon / crystal halberd special (per hit)',1100,1],['abyssal','Abyssal dagger special (2 hits)',850,2],['fang','Osmumten’s fang (normal attack)',850,1],['dhl','Dragon hunter lance vs dragons',1200,1],['chainmace','Charged wilderness chainmace',1500,1],['dharok','Dharok’s full set',1000,1],['custom','Custom final multiplier',1000,1]],
 ranged:[['none','Normal attack',1000,1],['dark-dragon','Dark bow special (dragon arrows, 2 hits)',1500,2],['dark-other','Dark bow special (other arrows, 2 hits)',1300,2],['diamond','Diamond bolts (e) proc',1150,1],['dragonstone','Dragonstone bolts (e) proc',1450,1],['onyx','Onyx bolts (e) proc',1150,1],['opal','Opal bolts (e) proc',1250,1],['wildbow','Charged Craw’s / Webweaver bow in Wilderness (PvM)',1000,1],['custom','Custom final multiplier',1000,1]]
};
const elements=['wind','water','earth','fire'];
const title=s=>s[0].toUpperCase()+s.slice(1);
const tierData=[['Strike',[1,5,9,13],[2,4,6,8]],['Bolt',[17,23,29,35],[9,10,11,12]],['Blast',[41,47,53,59],[13,14,15,16]],['Wave',[62,65,70,75],[17,18,19,20]],['Surge',[81,85,90,95],[21,22,23,24]]];
const elemental=tierData.flatMap(([tier,levels,damages])=>elements.map((element,i)=>({id:element+'-'+tier.toLowerCase(),name:title(element)+' '+tier,group:'Standard spellbook',level:levels[i],element,tier,levels,damages})));
const fixed=(id,name,level,base,group='Standard spellbook',more={})=>({id,name,level,base,group,...more});
const ancient=[['Rush',[50,52,56,58],[13,14,15,16]],['Burst',[62,64,68,70],[17,18,21,22]],['Blitz',[74,76,80,82],[23,24,25,26]],['Barrage',[86,88,92,94],[27,28,29,30]]].flatMap(([tier,levels,damages])=>['Smoke','Shadow','Blood','Ice'].map((type,i)=>fixed(type.toLowerCase()+'-'+tier.toLowerCase(),type+' '+tier,levels[i],damages[i],'Ancient Magicks')));
const powered=(id,name,level,offset)=>({id,name,level,offset,group:'Powered staves'});
export const SPELLS=[...elemental,
 fixed('crumble-undead','Crumble Undead',39,15),fixed('iban','Iban Blast',50,25),fixed('dart','Magic Dart',50,null),fixed('dart-e','Magic Dart (enchanted staff, on task)',50,null),
 ...['Saradomin Strike','Claws of Guthix','Flames of Zamorak'].map((name,i)=>fixed(['saradomin','guthix','zamorak'][i],name,60,20,'Standard spellbook',{god:true})),
 ...ancient,
 ...[['ghostly','Ghostly Grasp',35,12],['skeletal','Skeletal Grasp',56,17],['undead-grasp','Undead Grasp',79,24],['inferior-demonbane','Inferior Demonbane',44,16],['superior-demonbane','Superior Demonbane',62,23],['dark-demonbane','Dark Demonbane',82,30]].map(([id,name,level,base])=>fixed(id,name,level,base,'Arceuus spellbook',{demonbane:id.includes('demonbane')})),
 powered('trident-seas','Trident of the seas',75,-5),powered('trident-swamp','Trident of the swamp',78,-2),powered('sang','Sanguinesti staff',82,0),powered('shadow','Tumeken’s shadow',85,1),powered('eye','Eye of Ayak',83,-6),powered('thammaron','Thammaron’s sceptre',60,-8),powered('accursed','Accursed sceptre',70,-6),powered('zorya','Zorya’s tome',80,-10),{id:'warped',name:'Warped sceptre',level:62,group:'Powered staves',formula:'warped'}, {id:'bone',name:'Bone staff',level:50,group:'Powered staves',formula:'bone'},
 {id:'custom',name:'Custom spell / weapon base max',level:1,group:'Other'}];
export const DEFAULTS={
 melee:{level:1,boost:'none',customBoost:0,prayer:'none',style:'aggressive',bonus:0,set:'none',target:'none',effect:'none',multiplier:100,maxHp:99,currentHp:1},
 ranged:{level:1,boost:'none',customBoost:0,prayer:'none',style:'rapid',bonus:0,set:'none',target:'none',effect:'none',multiplier:100},
 magic:{level:60,boost:'none',customBoost:0,prayer:'none',bonus:0,spell:'fire-blast',customBase:20,target:'none',weakness:0,chaos:false,amulet:false,charge:false,smoke:false,void:false,virtus:0,tome:'none',toa:false,mark:0,demonEff:100,multiplier:100}
};
export const spellById=id=>SPELLS.find(s=>s.id===id)||SPELLS[0];
const row=(list,id)=>list.find(x=>x[0]===id)||list[0];
const validNumber=(val,min,max,integer=true)=>typeof val==='number'&&Number.isFinite(val)&&val>=min&&val<=max&&(!integer||Number.isInteger(val));
export function sanitize(mode,raw){
 const d=DEFAULTS[mode],s={...d};
 if(!raw||typeof raw!=='object')return s;
 const lists={boost:BOOSTS[mode],prayer:PRAYERS[mode],style:STYLES[mode],set:SETS[mode],target:TARGETS[mode],effect:EFFECTS[mode],spell:SPELLS.map(x=>[x.id]),tome:[['none'],['pvm'],['pvp']]};
 const bounds={level:[1,99],customBoost:[-99,50],bonus:mode==='magic'?[0,100,false]:[-64,500],multiplier:[0,500,false],maxHp:[10,99],currentHp:[1,99],customBase:[1,200],weakness:[0,200],virtus:[0,3],mark:[0,50],demonEff:[0,200]};
 for(const k of Object.keys(d)){
  if(typeof d[k]==='boolean'){if(typeof raw[k]==='boolean')s[k]=raw[k]}
  else if(lists[k]){if(lists[k].some(x=>x[0]===raw[k]))s[k]=raw[k]}
  else if(bounds[k]&&validNumber(raw[k],...bounds[k]))s[k]=raw[k];
 }
 return s;
}
export function boostedLevel(mode,s){
 const [, ,p,c]=row(BOOSTS[mode],s.boost);
 const boost=s.boost==='custom'?s.customBoost:f(s.level,p)+c;
 return {boost:Math.max(-s.level,boost),level:Math.max(0,s.level+boost)};
}
const result=(max,normal,rows,extra={})=>({max,normal,rows,notes:[],hits:1,...extra});
function physical(mode,s){
 const {level,boost}=boostedLevel(mode,s);
 const [, ,prayer]=row(PRAYERS[mode],s.prayer);
 const [,,style]=row(STYLES[mode],s.style);
 let prayed=pct(level,prayer);
 if(mode==='melee'&&s.prayer==='burst'&&level>0)prayed=Math.max(level+1,prayed);
 const [,,voidBonus]=row(SETS[mode],s.set);
 const effective=f(prayed+style+8,voidBonus,mode==='melee'?100:1000);
 const base=Math.floor((320+effective*(s.bonus+64))/640);
 const [,,a,b]=row(TARGETS[mode],s.target);
 const targetMax=f(base,a,b);
 const effect=row(EFFECTS[mode],s.effect);
 let max=targetMax,normal=targetMax,hits=effect[3],notes=[];
 const passive=['fang','dhl','chainmace','dharok','wildbow'].includes(s.effect);
 if(s.effect==='wildbow'){
  max=s.target==='slayer'?f(base,165):f(base,a*3,b*2);
 } else if(s.effect==='dharok'){
  const hp=Math.min(s.currentHp,s.maxHp);
  max=f(targetMax,10000+(s.maxHp-hp)*s.maxHp,10000);
  if(s.set!=='none'||s.target==='slayer')notes.push('Dharok’s full set cannot be combined with Void or a Slayer helmet. Change that selection.');
 } else if(s.effect==='custom'){
  max=f(targetMax,bps(s.multiplier),10000);
  notes.push('Custom multiplier is applied to the rounded target-adjusted max hit. Some effects use a different rounding stage.');
 } else{
  max=f(targetMax,effect[2],1000);
  if(s.effect==='dark-dragon')max=Math.max(8,max);
  if(s.effect==='dark-other')max=Math.max(5,max);
 }
 if(passive)normal=max;
 if(s.set!=='none'&&s.target==='slayer')notes.push('Full Void and a Slayer helmet / Black mask cannot be worn together.');
 if(['dragonstone','onyx','diamond','opal'].includes(s.effect))notes.push('Shows the max only when the bolt effect activates against an eligible target; does not include Zaryte crossbow’s enhanced effects.');
 if(s.effect==='fang')notes.push('The normal fang hit uses the 15–85% damage range; this is its upper bound.');
 if(s.effect==='halberd')notes.push('Per hit only. Additional hits against large targets depend on the special attack.');
 const rows=[['Boosted '+(mode==='melee'?'Strength':'Ranged'),level+' ('+(boost>=0?'+':'')+boost+')'],['After prayer',prayed],['Style bonus','+'+style],['Effective level (with set)',effective],['Base max hit',base],['With target bonus',targetMax]];
 if(s.effect!=='none')rows.push([effect[1],max]);
 return result(max,normal,rows,{hits,notes,conditional:!passive&&s.effect!=='none'});
}
function magic(s){
 const spell=spellById(s.spell),{level,boost}=boostedLevel('magic',s);
 let base=spell.base,notes=[];
 if(spell.element){
  let i=spell.levels.findLastIndex(l=>level>=l);
  base=spell.damages[Math.max(0,i)];
 }else if(spell.offset!==undefined)base=Math.max(1,Math.floor(level/3)+spell.offset);
 else if(spell.formula==='warped')base=Math.max(1,Math.floor((8*level+96)/37));
 else if(spell.formula==='bone')base=Math.max(1,Math.floor(level/3)-5)+10;
 else if(spell.id==='dart')base=Math.floor(level/10)+10;
 else if(spell.id==='dart-e')base=Math.floor(level/6)+13;
 else if(spell.id==='custom')base=s.customBase;
 const powered=spell.group==='Powered staves';
 if(!powered&&level<spell.level)return {max:null,normal:null,rows:[['Boosted Magic',level],['Required Magic',spell.level]],notes:['You need '+spell.level+' Magic to cast '+spell.name+'.'],hits:1};
 if(powered&&s.level<spell.level)notes.push('This staff requires '+spell.level+' base Magic to equip. Displayed damage is theoretical below that level.');
 if(spell.id==='dart'||spell.id==='dart-e')notes.push('Magic Dart also requires 55 Slayer and an eligible staff.');
 const flat=(s.chaos&&spell.tier==='Bolt'?3:0)+(s.amulet&&spell.element?2:0)+(s.charge&&spell.god?10:0);
 const modified=base+flat;
 const shadow=spell.id==='shadow'?(s.toa?4:3):1;
 const gear=Math.min(10000,bps(s.bonus)*shadow);
 const [, ,prayer]=row(PRAYERS.magic,s.prayer);
 const targetPct=({salve:15,'salve-e':20,avarice:20,'avarice-surge':35})[s.target]||0;
 const setPct=(s.void?5:0)+(s.smoke&&spell.group==='Standard spellbook'?10:0)+(spell.group==='Ancient Magicks'?3*s.virtus:0);
 const withBonuses=f(modified,10000+gear+100*(prayer+targetPct+setPct),10000);
 const weakness=spell.element?f(modified,s.weakness):0;
 const primary=withBonuses+weakness;
 const slayer=s.target==='slayer'?pct(primary,15):primary;
 let tomePct=0;
 if(s.tome!=='none'&&['fire','water','earth'].includes(spell.element))tomePct=s.tome==='pvp'?(spell.element==='fire'?50:spell.element==='water'?20:10):10;
 const tomeMax=pct(slayer,tomePct);
 const markBonus=spell.demonbane?f(f(tomeMax,s.mark),s.demonEff):0;
 const normal=tomeMax+markBonus;
 const max=f(normal,bps(s.multiplier),10000);
 if(s.void&&(s.target==='slayer'||s.virtus>0&&spell.group==='Ancient Magicks'))notes.push('Elite Void cannot be combined with a Slayer helmet or Virtus robes.');
 if(s.void&&s.chaos&&spell.tier==='Bolt')notes.push('Elite Void gloves and Chaos gauntlets cannot be worn together.');
 if(s.amulet&&spell.element&&['salve','salve-e','avarice','avarice-surge'].includes(s.target))notes.push('Elemental amulet and the chosen target amulet cannot be worn together.');
 if(s.tome==='pvp'&&s.weakness>0)notes.push('NPC elemental weakness does not apply to PvP.');
 if(s.multiplier!==100)notes.push('Custom multiplier is applied after the standard maximum. Special weapons may require a different stage.');
 if(spell.demonbane)notes.push('Demonbane spells require a demonic target. Match demonbane effectiveness to the target’s Wiki entry.');
 if(spell.element)notes.push('Elemental spell damage scales with the highest unlocked spell of the same tier.');
 const rows=[['Boosted Magic',level+' ('+(boost>=0?'+':'')+boost+')'],['Spell / staff base damage',base],['Flat spell bonuses','+'+flat],['Equipment damage',gear/100+'%'+(shadow>1?' (Shadow ×'+shadow+', capped at 100%)':'')],['Other additive damage','+'+(prayer+targetPct+setPct)+'%'],['Damage after additive bonuses',withBonuses],['Elemental weakness damage','+'+weakness],['After Slayer modifier',slayer],['After matching tome',tomeMax]];
 if(spell.demonbane)rows.push(['Mark of Darkness damage','+'+markBonus]);
 if(s.multiplier!==100)rows.push(['After custom multiplier',max]);
 return result(max,normal,rows,{notes,conditional:s.multiplier!==100});
}
export function calculate(mode,raw){
 const s=sanitize(mode,raw);
 return mode==='magic'?magic(s):physical(mode,s);
}
export function nextUpgrades(mode,raw){
 const s=sanitize(mode,raw),r=calculate(mode,s),current=r.max;
 if(current===null)return {level:null,bonus:null};
 let level=null,bonus=null;
 for(let l=s.level+1;l<=99;l++){const n=calculate(mode,{...s,level:l}).max;if(n>current){level={value:l,max:n};break}}
 const step=mode==='magic'?10:100,cap=mode==='magic'?10000:50000;
 for(let b=Math.floor(s.bonus*100/step)*step+step;b<=cap;b+=step){const n=calculate(mode,{...s,bonus:b/100}).max;if(n>current){bonus={value:b/100,max:n};break}}
 return {level,bonus};
}
