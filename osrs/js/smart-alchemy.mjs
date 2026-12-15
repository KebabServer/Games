// Per-item high-alchemy purchase plans, not a simultaneous shopping basket.
// Volume share is a planning cap, not a forecast of executable liquidity.
const positive=n=>Number.isFinite(n)&&n>0;
const fresh=(t,now,age)=>Number.isFinite(t)&&t>0&&t<=now&&now-t<=age*60;
export function smartAlchemy(mapping,latest,hourly,options={}){
 const {membership='free',query='',minProfit=1,minVolume=20,maxAge=60,now=Math.floor(Date.now()/1000),fireStaff=true,casts=1000,budget=1000000,method='instant',volumeEnabled=true,volumeShare=10}=options;
 const age=Math.min(10,maxAge),side=method==='patient'?'low':'high';
 const price=(id,key)=>{const p=latest[id]||{};return positive(p[key])&&fresh(p[key+'Time'],now,age)?p[key]:null;};
 const runeCost=price(561,'high'),fire=fireStaff?0:price(554,'high');
 const spellCost=runeCost===null||fire===null?null:runeCost+5*fire;
 if(spellCost===null)return {rows:[],runeCost,spellCost,reason:'Fresh rune prices are required (maximum 10 minutes old).'};
 const q=query.trim().toLowerCase(),rows=[];
 for(const item of mapping){
  if((membership==='free'&&item.members)||(membership==='members'&&!item.members)||!item.name.toLowerCase().includes(q)||item.id===561||item.id===13190||(!fireStaff&&item.id===554)||!positive(item.highalch)||!positive(item.limit))continue;
  const target=price(item.id,side);
  if(target===null)continue;
  const maxAlcBuy=Math.floor(item.highalch-spellCost),profit=item.highalch-spellCost-target;
  if(profit<Math.max(1,minProfit))continue;
  const cost=target+spellCost,v=hourly[item.id]||{},sideVolume=v[side+'PriceVolume'];
  if(volumeEnabled&&(!Number.isFinite(sideVolume)||sideVolume<Math.max(0,minVolume)))continue;
  const volumeCap=volumeEnabled?Math.floor(sideVolume*Math.max(1,Math.min(100,volumeShare))/100):Infinity;
  const quantity=Math.floor(Math.min(item.limit,Math.min(1200,casts),Math.floor(budget/cost),volumeCap));
  if(quantity<1)continue;
  const observed=latest[item.id][side+'Time'];
  rows.push({...item,observed,target,maxAlcBuy,profit,quantity,capital:quantity*cost,planProfit:quantity*profit,roi:profit/cost*100,limit:item.limit,
   sideVolume:volumeEnabled?sideVolume:null,instantBuy:price(item.id,'high'),instantSell:price(item.id,'low')});
 }
 rows.sort((a,b)=>b.planProfit-a.planProfit||b.profit-a.profit||b.observed-a.observed||a.name.localeCompare(b.name));
 return {rows,runeCost,spellCost,reason:rows.length?'':'No qualifying purchase plans. Try a larger budget, lower minimum profit, or the other buying method.'};
}
