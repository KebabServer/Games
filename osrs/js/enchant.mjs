import {geTax} from './trading.mjs';
const tier={
 1:{level:7,xp:17.5,runes:{Water:1}},
 2:{level:27,xp:37,runes:{Air:3}},
 3:{level:49,xp:59,runes:{Fire:5}},
 4:{level:57,xp:67,runes:{Earth:10}},
 5:{level:68,xp:78,runes:{Earth:15,Water:15}},
 6:{level:87,xp:97,runes:{Earth:20,Fire:20}},
 7:{level:93,xp:110,runes:{Blood:20,Soul:20}}
};
export const RECIPES=[
 ['Sapphire amulet','Amulet of magic',1,false],
 ['Emerald amulet','Amulet of defence',2,false],
 ['Ruby amulet','Amulet of strength',3,false],
 ['Diamond amulet','Amulet of power',4,false],
 ['Opal amulet','Amulet of bounty',1,true],
 ['Jade amulet','Amulet of chemistry',2,true],
 ['Topaz amulet','Burning amulet(5)',3,true],
 ['Dragonstone amulet','Amulet of glory',5,true],
 ['Onyx amulet','Amulet of fury',6,true],
 ['Zenyte amulet','Amulet of torture',7,true]
].map(([input,output,t,members])=>({name:input,input,output,tier:t,members,...tier[t]}));
const runeIds={Cosmic:564,Air:556,Water:555,Earth:557,Fire:554,Blood:565,Soul:566};
const elemental=new Set(['Air','Water','Earth','Fire']);
const norm=s=>s.toLowerCase().replace(/\s+/g,'');
const validPrice=n=>Number.isFinite(n)&&n>0;
export function calculateEnchant(mapping,latest,{membership='free',level=99,quantity=100,casts=1000,staff=true,buy='high',sell='low',now=Math.floor(Date.now()/1000),maxAge=60}={}){
 const byName=new Map(mapping.map(i=>[norm(i.name),i]));
 function quote(id,side){
  const p=latest[id]||{},value=validPrice(p[side])?p[side]:null,time=p[side+'Time'];
  const age=Number.isFinite(time)&&time>0&&time<=now?Math.floor((now-time)/60):null;
  return {value,age,fresh:value!==null&&age!==null&&now-time<=maxAge*60};
 }
 return RECIPES.filter(r=>r.level<=level&&(membership==='all'||(membership==='free'?!r.members:r.members))).map(r=>{
  const input=byName.get(norm(r.input)),output=byName.get(norm(r.output));
  const b=quote(input?.id,buy),s=quote(output?.id,sell);
  const required={Cosmic:1,...r.runes};
  const paid=Object.entries(required).filter(([name])=>!staff||!elemental.has(name));
  const quotes=paid.map(([name,count])=>({...quote(runeIds[name],'high'),name,count}));
  const runeCost=quotes.every(q=>q.value!==null)?quotes.reduce((sum,q)=>sum+q.value*q.count,0):null;
  const fresh=b.fresh&&s.fresh&&quotes.every(q=>q.fresh);
  const cost=b.value!==null&&runeCost!==null?b.value+runeCost:null;
  const tax=s.value!==null?geTax(s.value,r.output):null;
  const profit=fresh&&cost!==null&&s.value!==null?s.value-tax-cost:null;
  const limit=validPrice(input?.limit)?input.limit:null;
  const qty=Math.max(1,Math.floor(quantity));
  const rate=Math.max(1,Math.floor(casts));
  return {...r,inputId:input?.id,outputId:output?.id,buyPrice:b.value,sellPrice:s.value,inputHighAlch:validPrice(input?.highalch)?input.highalch:null,
    outputHighAlch:validPrice(output?.highalch)?output.highalch:null,runeCost,cost,tax,profit,
    roi:profit===null?null:profit/cost*100,capital:cost===null?null:cost*qty,batchProfit:profit===null?null:profit*qty,
    hourly:profit===null?null:profit*rate,xpHourly:r.xp*rate,xpBatch:r.xp*qty,limit,overLimit:limit!==null&&qty>limit,
    buyAge:b.age,sellAge:s.age,fresh,runeText:Object.entries(required).map(([n,c])=>c+' '+n.toLowerCase()+(staff&&elemental.has(n)?' (staff)':'')).join(', ')};
 });
}
