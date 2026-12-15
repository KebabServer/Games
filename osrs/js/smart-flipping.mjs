import {geTax} from './trading.mjs?v=15';
const positive=n=>Number.isFinite(n)&&n>0;
const fresh=(t,now,age)=>Number.isFinite(t)&&t>0&&t<=now&&now-t<=age*60;
// Each row is an independent single-cycle plan. Volume is a ceiling, not a fill forecast.
export function smartFlipping(mapping,latest,hourly,options={}){
 const {membership='free',query='',minProfit=1,minVolume=20,maxAge=60,now=Math.floor(Date.now()/1000),budget=1000000,volumeEnabled=true,volumeShare=10,minRoi=0.5,conservative=true}=options;
 const age=Math.min(10,maxAge),q=query.trim().toLowerCase(),rows=[];
 for(const item of mapping){
  if((membership==='free'&&item.members)||(membership==='members'&&!item.members)||!item.name.toLowerCase().includes(q)||item.id===13190||!positive(item.limit))continue;
  const p=latest[item.id]||{},v=hourly[item.id]||{};
  if(!positive(p.high)||!positive(p.low)||!fresh(p.highTime,now,age)||!fresh(p.lowTime,now,age))continue;
  const liquidity=Number.isFinite(v.highPriceVolume)&&Number.isFinite(v.lowPriceVolume)?Math.min(v.highPriceVolume,v.lowPriceVolume):null;
  if(volumeEnabled&&(liquidity===null||liquidity<Math.max(0,minVolume)))continue;
  const useAverage=volumeEnabled&&conservative&&positive(v.avgLowPrice)&&positive(v.avgHighPrice);
  const targetBuy=Math.ceil(useAverage?Math.max(p.low,v.avgLowPrice):p.low);
  const targetSell=Math.floor(useAverage?Math.min(p.high,v.avgHighPrice):p.high);
  const tax=geTax(targetSell,item.name),profit=targetSell-targetBuy-tax;
  if(profit<Math.max(1,minProfit)||profit/targetBuy*100<minRoi)continue;
  const volumeCap=volumeEnabled?Math.floor(liquidity*Math.max(1,Math.min(100,volumeShare))/100):Infinity;
  const quantity=Math.floor(Math.min(item.limit,Math.floor(budget/targetBuy),volumeCap));
  if(quantity<1)continue;
  rows.push({...item,targetBuy,targetSell,tax,profit,quantity,capital:targetBuy*quantity,planProfit:profit*quantity,roi:profit/targetBuy*100,observed:Math.min(p.highTime,p.lowTime),instantBuy:p.high,instantSell:p.low,liquidity:volumeEnabled?liquidity:null,limit:item.limit,useAverage});
 }
 rows.sort((a,b)=>b.planProfit-a.planProfit||b.roi-a.roi||b.observed-a.observed||a.name.localeCompare(b.name));
 return {rows,reason:rows.length?'':'No qualifying flips. Try a larger budget, lower minimum profit or ROI, or check your freshness and volume filters.'};
}
