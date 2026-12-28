import {geTax} from '../js/trading.mjs';

export const LECTERNS = [
 ['oak','Oak',40],['eagle','Eagle',47],['teak-eagle','Teak eagle',57],['mahogany-eagle','Mahogany eagle',67],
 ['demon','Demon',47],['teak-demon','Teak demon',57],['mahogany-demon','Mahogany demon',67],['marble','Marble',77]
];
const all=LECTERNS.map(([id])=>id);
const eagle=['eagle','teak-eagle','mahogany-eagle','marble'];
const demon=['demon','teak-demon','mahogany-demon','marble'];
const materials={clay:'Soft clay',air:'Air rune',water:'Water rune',earth:'Earth rune',fire:'Fire rune',law:'Law rune',cosmic:'Cosmic rune',nature:'Nature rune'};
const staffs={none:[],air:['air'],water:['water'],earth:['earth'],fire:['fire'],dust:['air','earth'],mist:['air','water'],smoke:['air','fire'],mud:['water','earth'],steam:['water','fire'],lava:['earth','fire']};
export const UNLOCKS={ardougne:'Plague City',kourend:'Client of Kourend',civitas:"Twilight’s Promise",watchtower:'Watchtower',peaches:'Bones to Peaches (Mage Training Arena)'};
function recipe(id,name,level,xp,lecterns,runes,kind='Teleport',unlock=null,exempt=false){
 return {id,name,level,xp,lecterns,runes:{clay:1,...runes},kind,unlock,exempt};
}
// POH lecterns only. Non-POH Lunar, Ancient and Arceuus lecterns are excluded.
// Sources: OSRS Wiki Magic tablet, Soft clay products, and individual item pages.
export const TABLETS=[
 recipe(8007,'Varrock teleport',25,35,all,{law:1,air:3,fire:1},'Teleport',null,true),
 recipe(8008,'Lumbridge teleport',31,41,eagle,{law:1,air:3,earth:1},'Teleport',null,true),
 recipe(8009,'Falador teleport',37,48,eagle,{law:1,air:3,water:1},'Teleport',null,true),
 recipe(8013,'Teleport to house',40,30,eagle.slice(2),{law:1,air:1,earth:1},'Teleport',null,true),
 recipe(8010,'Camelot teleport',45,55.5,eagle.slice(1),{law:1,air:5},'Teleport',null,true),
 recipe(null,'Kourend castle teleport',48,58,eagle.slice(1),{law:2,water:1,fire:1},'Teleport','kourend',true),
 recipe(8011,'Ardougne teleport',51,61,eagle.slice(1),{law:2,water:2},'Teleport','ardougne',true),
 recipe(28824,'Civitas illa fortis teleport',54,64,eagle.slice(2),{law:2,fire:1,earth:1},'Teleport','civitas',true),
 recipe(31441,'Summon boat',56,66,eagle.slice(2),{law:2,earth:1,water:1}),
 recipe(8012,'Watchtower teleport',58,68,eagle.slice(2),{law:2,earth:2},'Teleport','watchtower',true),
 recipe(31443,'Teleport to boat',67,77,eagle.slice(2),{law:2,earth:2,water:2}),
 recipe(8016,'Enchant sapphire or opal',7,13.2,all,{cosmic:1,water:1},'Enchant'),
 recipe(8017,'Enchant emerald or jade',27,27.8,demon,{cosmic:1,air:3},'Enchant'),
 recipe(8018,'Enchant ruby or topaz',49,44.3,demon.slice(1),{cosmic:1,fire:5},'Enchant'),
 recipe(8019,'Enchant diamond',57,50.3,demon.slice(1),{cosmic:1,earth:10},'Enchant'),
 recipe(8020,'Enchant dragonstone',68,58.5,demon.slice(2),{cosmic:1,earth:15,water:15},'Enchant'),
 recipe(8021,'Enchant onyx',87,72.8,demon.slice(2),{cosmic:1,earth:20,fire:20},'Enchant'),
 recipe(8014,'Bones to bananas',15,25,demon,{nature:1,earth:2,water:2},'Bones'),
 recipe(8015,'Bones to peaches',60,35.5,demon.slice(2),{nature:2,earth:4,water:4},'Bones','peaches')
];
const positive=n=>Number.isSafeInteger(n)&&n>0;
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
const normalize=name=>name.toLowerCase().replace(/\s*\(tablet\)$/,'');
function quote(item,latest,side,now,maxAge){
 const p=item&&latest[item.id],price=p?.[side],time=p?.[side+'Time'];
 return positive(price)&&Number.isFinite(time)&&time>0&&time<=now&&now-time<=maxAge*60?{price,time}:null;
}
function volume(hourly,item,side){
 const v=item&&hourly[item.id]?.[side+'PriceVolume'];
 return nonnegative(v)?v:null;
}
export function calculateTablets(mapping,latest,hourly={},options={}){
 const {lectern='marble',level=99,unlocks=[],staff='matching',buy='high',sell='low',
 now=Math.floor(Date.now()/1000),maxAge=60,isMarked=()=>false}=options;
 const rate=positive(options.rate)?Math.min(1500,options.rate):1000;
 const budget=nonnegative(options.budget)?options.budget:1000000;
 const extra=nonnegative(options.extra)?options.extra:5;
 const byName=new Map(mapping.map(i=>[normalize(i.name),i])),byId=new Map(mapping.map(i=>[i.id,i]));
 return TABLETS.map(r=>{
  const output=(r.id===null?null:byId.get(r.id))||byName.get(normalize(r.name));
  const supplied=staff==='matching'?Object.keys(r.runes).filter(k=>['air','water','earth','fire'].includes(k)):staffs[staff]||[];
  const inputs=Object.entries(r.runes).filter(([k])=>!supplied.includes(k)).map(([k,qty])=>{
   const name=materials[k],item=byName.get(normalize(name)),q=quote(item,latest,buy,now,maxAge);
   const v=volume(hourly,item,buy);
   return {name,qty,item,quote:q,volume:v};
  });
  const sellQuote=quote(output,latest,sell,now,maxAge);
  const clay=inputs.find(i=>i.name==='Soft clay'),clayPrice=clay.quote?.price??null;
  const runeCost=inputs.filter(i=>i!==clay).every(i=>i.quote)?inputs.filter(i=>i!==clay).reduce((sum,i)=>sum+i.qty*i.quote.price,0):null;
  const cost=clayPrice===null||runeCost===null?null:clayPrice+runeCost+extra;
  const sellPrice=sellQuote?.price??null,tax=sellPrice===null?null:r.exempt?0:geTax(sellPrice,r.name);
  const profit=cost===null||sellPrice===null?null:sellPrice-tax-cost;
  const sellVolume=volume(hourly,output,sell),otherVolume=volume(hourly,output,sell==='low'?'high':'low');
  const totalVolume=sellVolume===null||otherVolume===null?null:sellVolume+otherVolume;
  const marked=inputs.filter(i=>i.item&&isMarked(i.item.id));
  const knownLimits=inputs.filter(i=>positive(i.item?.limit));
  const limit=knownLimits.length===inputs.length?Math.min(...knownLimits.map(i=>Math.floor(i.item.limit/i.qty))):null;
  const quantity=marked.length?0:cost===null||limit===null?null:Math.min(limit,Math.floor(budget/cost));
  const issues=[];
  if(!r.lecterns.includes(lectern))issues.push('Different lectern');
  if(level<r.level)issues.push('Magic '+r.level);
  if(r.unlock&&!unlocks.includes(r.unlock))issues.push(UNLOCKS[r.unlock]);
  const allQuotes=[sellQuote,...inputs.map(i=>i.quote)];
  const inputVolume=inputs.every(i=>i.volume!==null)?Math.min(...inputs.map(i=>Math.floor(i.volume/i.qty))):null;
  const marketQty=sellVolume===null||inputVolume===null?null:Math.min(rate,inputVolume,sellVolume);
  return {...r,output,name:output?.name||r.name,inputs,supplied,issues,eligible:issues.length===0,
   clayPrice,runeCost,cost,sellPrice,tax,profit,roi:profit===null?null:profit/cost*100,
   sellVolume,totalVolume,marketQty,marketHourly:profit===null||marketQty===null?null:profit*marketQty,
   limit,marked,quantity,capital:quantity===null||cost===null?null:quantity*cost,
   batchProfit:quantity===null||profit===null?null:quantity*profit,
   hourly:profit===null?null:profit*rate,xpHourly:r.xp*rate,
   priceAge:allQuotes.every(Boolean)?Math.floor((now-Math.min(...allQuotes.map(q=>q.time)))/60):null};
 });
}
