import {geTax} from '../js/trading.mjs';

export const DRAGONHIDES=['Green','Blue','Red','Black'].map(color=>({
 color,rawName:color+' dragonhide',leatherName:color+' dragon leather'
}));
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>integer(n)&&n>0;
const nonnegative=(n,fallback)=>integer(n)?n:fallback;
function quote(item,latest,side,now,maxAge){
 if(!item)return null;
 const p=latest[item.id]||{},price=p[side],time=p[side+'Time'];
 return positive(price)&&Number.isFinite(time)&&time>0&&time<=now&&now-time<=maxAge*60?{price,time}:null;
}
function volume(hourly,item,side){
 const v=item?hourly[item.id]?.[side+'PriceVolume']:null;
 return integer(v)?v:null;
}
function volumes(hourly,item,side){
 const high=volume(hourly,item,'high'),low=volume(hourly,item,'low');
 return {selected:side==='high'?high:low,total:high===null||low===null?null:high+low};
}
export function calculateTanning(mapping,latest,hourly={},options={}){
 const {buy='high',sell='low',now=Math.floor(Date.now()/1000),maxAge=60,isMarked=()=>false}=options;
 const fee=options.location==='canifis'?45:20;
 const extra=nonnegative(options.extra,0),budget=nonnegative(options.budget,1100000),rate=nonnegative(options.rate,3500);
 const index=new Map(mapping.map(i=>[i.name.toLowerCase(),i]));
 return DRAGONHIDES.map(r=>{
  const raw=index.get(r.rawName.toLowerCase()),leather=index.get(r.leatherName.toLowerCase());
  const buyQuote=quote(raw,latest,buy,now,maxAge),sellQuote=quote(leather,latest,sell,now,maxAge);
  const buyPrice=buyQuote?.price??null,sellPrice=sellQuote?.price??null;
  const tax=sellPrice===null?null:geTax(sellPrice,r.leatherName);
  const cost=buyPrice===null?null:buyPrice+fee+extra;
  const profit=cost===null||sellPrice===null?null:sellPrice-tax-cost;
  const roi=profit===null?null:100*profit/cost;
  const limit=positive(raw?.limit)?raw.limit:null,marked=!!raw&&isMarked(raw.id);
  const quantity=marked?0:profit===null||limit===null?null:profit<=0?0:Math.min(limit,Math.floor(budget/cost));
  const bv=volumes(hourly,raw,buy),sv=volumes(hourly,leather,sell);
  return {...r,name:r.rawName,id:raw?.id??r.color,raw,leather,fee,extra,buyPrice,sellPrice,tax,cost,profit,roi,limit,marked,quantity,
   capital:quantity===null||cost===null?null:quantity*cost,planProfit:quantity===null||profit===null?null:quantity*profit,
   hourly:profit===null?null:profit*rate,marketQty:bv.selected===null||sv.selected===null?null:Math.min(bv.selected,sv.selected),
   buyVolume:bv.selected,buyTotalVolume:bv.total,sellVolume:sv.selected,sellTotalVolume:sv.total,
   priceAge:buyQuote&&sellQuote?Math.floor((now-Math.min(buyQuote.time,sellQuote.time))/60):null};
 });
}
