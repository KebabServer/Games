import {crystalBow} from './set-bonuses.mjs?v=12';
import {againstEnemy,hitChance,enemyFor} from './accuracy.mjs?v=12';
import {CATALOG,AMMO,AMMO_GROUPS} from './weapon-catalog.mjs?v=12';
import {DEFAULTS,calculate,spellById,boostedLevel} from './max-hit-model.mjs?v=12';
export {CATALOG};
const low=/^(bronze|iron|steel|black|white|mithril|adamant|blurite|oak|willow|maple|training|wooden|ironwood|camphor)\b/i;
const maxreq=w=>Math.max(0,...Object.values(w.req).filter(Number.isFinite));
export function isLowerTier(w,mode){
 const n=w.name.toLowerCase();
 if(/^rune\b|^runite\b/.test(n))return false;
 if(low.test(n))return true;
 if(mode==='melee')return Math.max(w.req.attack||0,w.req.strength||0)<40;
 if(mode==='ranged')return (w.req.ranged||0)<40;
 return (w.req.magic||0)<40;
}
function ammoIDs(w){
 const n=w.name.toLowerCase(),t=w.type,g=AMMO_GROUPS;
 if(n.includes('blowpipe')){
  const max=n.startsWith('camphor')?3:n.startsWith('ironwood')?4:n.startsWith('rosewood')?5:7;
  return g.darts.filter(id=>AMMO[id].tier<=max);
 }
 if(n.includes('ballista'))return g.javelin;
 if(n.includes('karil')&&t==='Crossbow')return g.karil;
 if(n.includes('dorgeshuun'))return g.dorgeshuun;
 if(n.includes('sunlight crossbow'))return g.sunlight;
 if(n.includes("hunters' crossbow"))return g.hunter;
 if(n.includes('ascension crossbow'))return g.ascension;
 if(n.includes('ogre bow'))return n.includes('comp')?g.comp_ogre:g.ogre;
 if(n.includes('atlatl'))return g.atlatl;
 if(t==='Salamander')return n.includes('swamp')?g.swamp:n.includes('orange')?g.orange:n.includes('red')?g.red:n.includes('black')?g.black:n.includes('tecu')?g.tecu:null;
 if(t==='Bow'){
  if(/crystal bow|corrupted bow|faerdhinen|craw's bow|webweaver|starter bow/.test(n))return [];
  if(n.includes('training shortbow'))return g.training;
  if(/^(shortbow|longbow)|rain bow|cursed goblin|painted shortbow/.test(n))return g.bow_t1;
  if(/oak/.test(n))return g.bow_t5;
  if(/willow/.test(n))return g.bow_t20;
  if(/maple/.test(n))return g.bow_t30;
  if(/yew/.test(n))return g.bow_t40;
  if(/magic (shortbow|longbow|comp bow)|seercull|bone shortbow/.test(n))return g.bow_t50;
  if(/dark bow|twisted bow|3rd age bow|venator bow|scorching bow|nature's recurve/.test(n))return g.bow_t60;
  return null;
 }
 if(t==='Crossbow'){
  if(/^(crossbow|phoenix crossbow|bronze)/.test(n))return g.cb_t1;
  if(/blurite/.test(n))return g.cb_t16;
  if(/^iron /.test(n))return g.cb_t26;
  if(/^steel /.test(n))return g.cb_t31;
  if(/^mithril /.test(n))return g.cb_t36;
  if(/^adamant /.test(n))return g.cb_t46;
  if(/^rune /.test(n))return g.cb_t61;
  if(/dragon|armadyl|zaryte|king's barrage/.test(n))return g.cb_t64;
  return null;
 }
 if(t==='Gun')return null;
 return [];
}
const ammoFamilyCap={best:Infinity,rune:5,adamant:4};
export function ammoChoices(w,mode='best'){
 const ids=ammoIDs(w);if(ids===null)return null;if(!ids.length)return [];
 const eligible=ids.filter(id=>AMMO[id]&&AMMO[id].tier<=(ammoFamilyCap[mode]??Infinity));
 // Keep fixed-ammo weapons usable if the tier cap excludes their only ammunition.
 return (eligible.length?eligible:ids.filter(id=>AMMO[id])).sort((a,b)=>AMMO[b].str-AMMO[a].str||Number(AMMO[a].members)-Number(AMMO[b].members)).map(id=>({id,...AMMO[id]}));
}
export function compatibleAmmo(w,mode='best',selected){
 const choices=ammoChoices(w,mode);
 if(!choices)return null;
 if(!choices.length)return {name:'—',str:0};
 return AMMO[choices.find(a=>a.id===selected)?.id??choices[0].id];
}
const names={'trident of the seas':'trident-seas','trident of the swamp':'trident-swamp','sanguinesti staff':'sang','tumeken\'s shadow':'shadow','warped sceptre':'warped','eye of ayak':'eye','thammaron\'s sceptre':'thammaron','accursed sceptre':'accursed',"zorya's tome":"zorya",'bone staff':'bone'};
function poweredId(w){
 const n=w.name.toLowerCase().replace(/^holy /,'');
 return Object.entries(names).find(([k])=>n.startsWith(k))?.[1]||null;
}
function styleFor(w,s){
 const possible=w.styles.filter(x=>['aggressive','controlled','accurate','defensive'].includes(x));
 if(s==='best'||!possible.includes(s))return ['aggressive','controlled','accurate','defensive'].find(x=>possible.includes(x))||'accurate';
 return s;
}
function average(max,min=0){
 if(max<=0)return 0;
 if(min>0)return (max+min)/2;
 return max/2+1/(max+1);
}
// Damage rolls are uniform, and successful zero rolls become one damage.
function scaledAverage(max,numerator,denominator){
 if(max<=0)return 0;
 let total=0;
 for(let hit=0;hit<=max;hit++)total+=Math.max(1,Math.floor(hit*numerator/denominator));
 return total/(max+1);
}
function powerSpecific(w,spell){
 const n=w.name.toLowerCase();
 if(spell.id==='iban')return /^iban's staff/.test(n);
 if(spell.id==='dart'||spell.id==='dart-e')return spell.id==='dart-e'?n==="slayer's staff (e)":/slayer's staff|staff of (the dead|light|balance)/.test(n);
 if(spell.god)return spell.id==='saradomin'?n==='saradomin staff'||n==='staff of light':spell.id==='guthix'?n==='guthix staff'||n==='void knight mace'||n==='staff of balance':n==='zamorak staff'||/staff of the dead/.test(n);
 return true;
}
export function weaponEligible(w,mode,s){
 const r=w.req;
 const lv={attack:s.attack??1,strength:mode==='melee'?s.level:s.strength??1,ranged:mode==='ranged'?s.level:s.ranged??1,magic:mode==='magic'?s.level:s.magic??1,defence:s.defence??1};
 return Object.entries(r).every(([k,v])=>lv[k]===undefined||lv[k]>=v);
}
export function requirementText(w){
 const entries=Object.entries(w.req).filter(([,v])=>Number.isFinite(v));
 return entries.length?entries.map(([key,v])=>key[0].toUpperCase()+key.slice(1)+' '+v).join(' · '):'—';
}
const enemyDefaults={enemy:'crab',enemyStyle:'Crush',enemyAttack:1,enemyAttackBonus:0,enemyDef:1,enemyMagic:1,enemyBonus:0};
export const COMPARE_DEFAULTS={
 melee:{...DEFAULTS.melee,attack:1,defence:1,style:'best',attackBoost:0,...enemyDefaults,offhand:0,size:1,dragons:false,wilderness:false},
 ranged:{...DEFAULTS.ranged,...enemyDefaults,offhand:0,ammoTier:'best',strength:1,meleeGear:0,meleeBoost:'none',defence:1,wilderness:false,crystal:false,dragons:false},
 magic:{...DEFAULTS.magic,...enemyDefaults,offhand:0,defence:1,attack:1,wilderness:false,spell:'fire-blast'}
};
export function compareWeapon(w,mode,s){
 s=againstEnemy(mode,s);
 const n=w.name.toLowerCase(),notes=[];
 let chance;
 let ticks=w.ticks,baseResult=null,ammo=null,parts=[],avg=0,max=null,style='',bonus=0;
 const conditional=(msg)=>notes.push(msg);
 const unavailable=(msg)=>({w,ticks,max:null,dps:null,parts:[],bonus,style,ammo,notes:[...notes,msg],eligible:weaponEligible(w,mode,s),baseResult:null});
 if(w.restricted)conditional('Restricted encounter / activity weapon; verify availability and target.');
 const bone=/^bone (mace|shortbow|staff)$/.test(n);
 if(bone&&!enemyFor(s).rat)return unavailable('This weapon can only damage rats. Select a rat as the enemy.');
 const gear=(s.bonus||0)+(w.two?0:s.offhand||0);
 if(mode==='melee'){
  style=styleFor(w,s.style);
  chance=hitChance(w,mode,s,style);
  ticks=n==='obligator'&&style==='aggressive'?3:w.ticks;
  bonus=gear+w.s;
  const effect=s.dharok?'dharok':n.includes("osmumten's fang")?'fang':s.dragons&&n.includes('dragon hunter lance')?'dhl':s.wilderness&&/chainmace/.test(n)?'chainmace':'none';
  const cfg={...s,bonus:Math.max(-64,Math.min(500,bonus)),style,effect};
  baseResult=calculate(mode,cfg);max=baseResult.max+(bone?10:0);parts=[max];avg=average(max);
  if(s.dharok){
   const raw=calculate(mode,{...cfg,effect:'none'}).max;
   const maxHp=s.maxHp??99,hp=Math.min(s.currentHp??maxHp,maxHp);
   avg=scaledAverage(raw,10000+(maxHp-hp)*maxHp,10000);
   conditional('Dharok’s damage scales with missing Hitpoints ('+hp+'/'+maxHp+' HP).');
  }
  if(s.obsidian){
   const base=baseResult.rows.find(r=>r[0]==='Base max hit')?.[1]??max;
   max+=Math.floor(base/10);parts=[max];avg=average(max);
  }
  if(s.berserkerNecklace){
   avg=scaledAverage(max,6,5);max=Math.floor(max*6/5);parts=[max];
   conditional('Berserker necklace adds 20% to obsidian weapon damage rolls.');
  }
  if(effect==='fang'){
   const raw=calculate(mode,{...cfg,effect:'none'}).max;
   avg=average(max,Math.floor(raw*.15));conditional('Fang damage range; accuracy advantage not included in this estimate.');
  }
  if(/scythe of vitur/.test(n)){parts=[max,...(s.size>=2?[Math.floor(max/2)]:[]),...(s.size>=3?[Math.floor(max/4)]:[])];avg=parts.reduce((a,x)=>a+average(x),0);conditional('Scythe hit count based on target size.')}
  if(/dual macuahuitl|sulphur blades|glacial temotli|earthbound tecpatl|torag's hammers/.test(n)){parts=[Math.floor(max/2),Math.ceil(max/2)];avg=parts.reduce((a,x)=>a+average(x),0);if(n.includes('dual macuahuitl'))conditional('Second hit requires first hit to land; estimated accordingly.');if(n.includes('dual macuahuitl'))avg=average(parts[0])+chance*average(parts[1]);}
  if(s.bloodMoon){
   // The second hitsplat requires the first to land. Either successful hit can proc Bloodrager.
   ticks-=chance*.33+chance*chance*.33*.67;
   conditional('Bloodrager: average '+ticks.toFixed(2)+' ticks per attack.');
  }
  if(/soulreaper|keris|bulwark|arclight|emberlight|darklight|silverlight|blisterwood|colossal blade|leaf-bladed battleaxe|inquisitor/.test(n))conditional('Base stats; conditional weapon / full-set effects not included.');
 }else if(mode==='ranged'){
  style=s.style==='rapid'&&(!w.styles.length||w.styles.includes('rapid'))?'rapid':s.style==='accurate'?'accurate':s.style==='longrange'?'longrange':'accurate';
  ticks=Math.max(1,w.ticks-(style==='rapid'?1:0));
  ammo=compatibleAmmo(w,s.ammoTier,s.ammoId);
  if(ammo===null)return unavailable('Special ammo or damage formula not available.');
  bonus=gear+w.r+ammo.str;
  const hybrid=/eclipse atlatl|hunter's spear/.test(n);
  const effect=s.wilderness&&/craw's bow|webweaver/.test(n)?'wildbow':'none';
  let cfg={...s,style,bonus:Math.max(-64,Math.min(500,bonus)),effect};
  if(hybrid){
   const b=boostedLevel('melee',{level:s.strength,boost:s.meleeBoost||'none',customBoost:0});
   cfg={...cfg,level:s.strength,boost:'custom',customBoost:b.boost,bonus:Math.max(-64,Math.min(500,(s.meleeGear||0)+(w.two?0:s.meleeShield||0)+w.s))};bonus=cfg.bonus;
   // Atlatl/spear use melee Strength and gear, but Ranged prayer and style. Slayer and Salve use melee target multipliers.
   baseResult=calculate(mode,{...cfg,target:s.target==='slayer'?'none':s.target});
   if(s.target==='slayer')baseResult={...baseResult,max:Math.floor(baseResult.max*7/6)};
   conditional('Damage uses melee Strength and melee gear bonus; Ranged skill is required to equip.');
  }else baseResult=calculate(mode,cfg);
  max=baseResult.max+(bone?10:0);
  if(crystalBow(w))max=Math.floor(max*(100+(s.crystalDamage??(s.crystal?15:0)))/100);
  if(s.dragons&&/dragon hunter crossbow/.test(n))max=Math.floor(max*1.25);
  parts=[max];avg=average(max);
  if(/dark bow/.test(n)){parts=[max,max];avg=2*average(max);}
  if(n.includes('tonalztics')){max-=Math.floor(max/4);parts=[max,max];avg=2*average(max);}
  if(/twisted bow|venator bow|scorching bow/.test(n))conditional('Base damage only; enemy-specific scaling, ricochets and burn effects excluded.');
  if(n.includes('chinchompa'))conditional('One target, no area-of-effect damage.');
 }else{
  style='cast';
  bonus=gear+w.m;
  let spell=spellById(s.spell),pid=poweredId(w);
  if(['Powered Staff','Powered Book'].includes(w.type)){
   if(!pid){
    if(/crystal staff|corrupted staff/.test(n)){const dmg=/perfected/.test(n)?39:/attuned/.test(n)?31:23;baseResult=calculate(mode,{...s,spell:'custom',customBase:dmg,bonus:Math.min(100,bonus),weakness:0,smoke:false});}
    else if(n==='dawnbringer'){pid='trident-swamp';}
    else return unavailable('No verified powered-weapon damage formula.');
   }
   if(pid){baseResult=calculate(mode,{...s,spell:pid,bonus:Math.min(100,bonus),weakness:0,smoke:false,amulet:false,chaos:false,charge:false,tome:'none',multiplier:s.wilderness&&['accursed','thammaron'].includes(pid)?150:100});}
   
  }else if(w.type==='Salamander')return unavailable('Magic salamander damage formula is not yet included.');
  else{
   if(!powerSpecific(w,spell))return unavailable('Selected spell requires a different weapon.');
   ticks=n==='harmonised nightmare staff'&&spell.group==='Standard spellbook'?4:n==='twinflame staff'&&spell.group==='Standard spellbook'?6:5;
   baseResult=calculate(mode,{...s,bonus:Math.min(100,bonus),smoke:/smoke battlestaff|mystic smoke staff|twinflame staff/.test(n),tome:w.two?'none':s.tome,mark:spell.demonbane&&s.mark>0?(n==='purging staff'?50:25):0});
   if(n.includes('harmonised')&&ticks===4)conditional('Standard spell autocast.');
   else if(!['Standard spellbook'].includes(spell.group))conditional('5-tick manual cast where autocast is unavailable.');
  }
  max=baseResult?.max??null;
  if(max===null)return unavailable(baseResult?.notes?.[0]||'Spell unavailable at current level.');
  parts=[max];avg=average(max);
  if(n==='twinflame staff'&&['Bolt','Blast','Wave'].includes(spell.tier)){
   parts=[max,Math.floor(max*.4)];
   let total=0;for(let i=0;i<=max;i++){const hit=Math.max(1,i);total+=hit+Math.floor(hit*.4);}
   avg=max>0?total/(max+1):0;conditional('Second hit deals 40% of the first hit, rounded down.');
  }
 }
 if(bone)conditional('Rat-only weapon: rat damage bonus included; ordinary attack speed shown.');
 if(parts.length>1)max=parts.reduce((a,b)=>a+b,0);
 chance??=hitChance(w,mode,s,style);
 const dps=avg*chance/(ticks*.6);
 return {w,ticks,max,dps,chance,parts,bonus,style,ammo,notes,eligible:weaponEligible(w,mode,s),baseResult};
}
export function compareAll(mode,s,filters={}){
 return CATALOG.filter(w=>w.modes.includes(mode))
 .filter(w=>filters.lower||!isLowerTier(w,mode))
 .filter(w=>filters.restricted||!w.restricted)
 .filter(w=>filters.world==='f2p'?w.members===false:filters.world==='members'?w.members===true:true)
 .filter(w=>!filters.query||[w.name,w.type,w.version].some(x=>String(x).toLowerCase().includes(filters.query.toLowerCase())))
 .filter(w=>!filters.usable||weaponEligible(w,mode,s))
 .map(w=>compareWeapon(w,mode,s));
}
