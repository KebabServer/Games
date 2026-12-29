import {geTax} from '../js/trading.mjs';
import {RECIPES,METHODS} from './potion-recipes.mjs';
const norm=name=>name.toLowerCase().trim().replace(/\s+\(/g,'(');
const volume=(v,side)=>Number.isFinite(v?.[side+'PriceVolume'])&&v[side+'PriceVolume']>=0?v[side+'PriceVolume']:null;
const totalVolume=v=>volume(v,'low')===null||volume(v,'high')===null?null:volume(v,'low')+volume(v,'high');
const minKnown=values=>values.length&&values.every(Number.isFinite)?Math.min(...values):null;
function quote(item,latest,side,now,maxAge){
 const p=item&&latest[item.id],price=p?.[side],time=p?.[side+'Time'];
 return Number.isFinite(price)&&price>0&&Number.isFinite(time)&&time>0&&time<=now&&now-time<=maxAge*60?{price,time}:null;
}
export function comparePotions(mapping,latest,hourly,options={}){
 const {recipes=RECIPES,query='',method='all',level=99,target='4',buy='high',sell='low',budget=1100000,maxAge=60,now=Math.floor(Date.now()/1000),finishRate=2500,unfRate=4000,isMarked=()=>false}=options;
 const items=new Map(mapping.map(i=>[norm(i.name),i]));
 const find=name=>items.get(norm(name));
 const q=query.toLowerCase().trim();
 return recipes.filter(r=>r.level<=level&&(method==='all'||r.method===method)&&(!q||[r.name,...r.inputs.map(p=>p.name)].some(n=>n.toLowerCase().includes(q)))).map(recipe=>{
  const {name,doses,xp}=recipe;
  const crafts=doses===3&&target==='4'?4:1,outputCount=crafts===4?3:1;
  const outputName=doses?name+'('+(crafts===4?4:doses)+')':name;
  const output=find(outputName),sale=quote(output,latest,sell,now,maxAge);
  const aggregated=new Map();
  for(const p of recipe.inputs){const k=norm(p.name),prev=aggregated.get(k);aggregated.set(k,{name:p.name,count:p.count+(prev?.count||0)});}
  const inputs=[...aggregated.values()].map(p=>{
   const item=find(p.name),count=p.count*crafts,price=quote(item,latest,buy,now,maxAge),v=item&&hourly[item.id],marked=!!item&&isMarked(item.id);
   const limit=marked?0:Number.isFinite(item?.limit)&&item.limit>0?item.limit:null;
   return {...p,item,count,price,marked,limit,volume:volume(v,buy),totalVolume:totalVolume(v)};
  });
  const missingItem=!output||inputs.some(p=>!p.item);
  const costBatch=inputs.every(p=>p.price)?inputs.reduce((s,p)=>s+p.count*p.price.price,0):null;
  const tax=sale?geTax(sale.price,outputName):null,netBatch=sale?outputCount*(sale.price-tax):null;
  const profitBatch=costBatch!==null&&netBatch!==null?netBatch-costBatch:null;
  const profit=profitBatch===null?null:profitBatch/crafts,cost=costBatch===null?null:costBatch/crafts;
  const rate=recipe.method==='unfinished'?unfRate:recipe.method==='full'?1/(1/unfRate+1/finishRate):finishRate;
  const limitBatches=inputs.some(p=>p.marked)?0:minKnown(inputs.map(p=>p.limit===null?null:Math.floor(p.limit/p.count)));
  const sellVolume=volume(output&&hourly[output.id],sell);
  const marketBatches=minKnown([...inputs.map(p=>p.volume===null?null:Math.floor(p.volume/p.count)),sellVolume===null?null:Math.floor(sellVolume/outputCount)]);
  const planBatches=limitBatches===0?0:limitBatches!==null&&costBatch>0?Math.min(limitBatches,Math.floor(budget/costBatch)):null;
  return {...recipe,methodLabel:METHODS[recipe.method],outputName,output,inputs,sale,tax,crafts,outputCount,costBatch,netBatch,profitBatch,cost,
   net:netBatch===null?null:netBatch/crafts,profit,rate,hourly:profit===null?null:profit*rate,roi:profit!==null&&cost>0?100*profit/cost:null,
   gpXp:profit!==null&&xp>0?profit/xp:null, xpHour:xp*rate,limitQty:limitBatches===null?null:limitBatches*crafts,
   sellVolume,sellTotalVolume:totalVolume(output&&hourly[output.id]),marketQty:marketBatches===null?null:marketBatches*crafts,
   planMixes:planBatches===null?null:planBatches*crafts,planOutput:planBatches===null?null:planBatches*outputCount,
   planCost:planBatches===null||costBatch===null?null:planBatches*costBatch,planProfit:planBatches===null||profitBatch===null?null:planBatches*profitBatch,
   reason:missingItem?'Required item not in GE mapping':profit===null?'Missing or stale required price':null};
 });
}
