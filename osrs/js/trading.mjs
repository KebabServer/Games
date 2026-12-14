// GE fee: 2%, rounded down, capped per item. Known exempt names; unlisted items conservatively taxed.
const exempt=new Set(["old school bond","chisel","gardening trowel","glassblowing pipe","hammer","needle","pestle and mortar","rake","saw","secateurs","seed dibber","shears","spade","watering can(0)","watering can (0)","mind rune"]);
export function geTax(price,name=""){return exempt.has(name.toLowerCase())?0:Math.min(5000000,Math.floor(price*2/100));}
function fresh(time,now,maxAge){return Number.isFinite(time)&&time>0&&time<=now&&now-time<=maxAge*60;}
export function opportunities(mapping,latest,hourly,options={}){
  const {mode="alchemy",membership="free",query="",minProfit=1,minVolume=20,maxAge=60,now=Math.floor(Date.now()/1000),fireStaff=true,casts=1000}=options;
  const lowMode=mode==="lowalchemy",alchMode=mode==="alchemy"||lowMode;
  const rune=latest["561"]||{},fire=latest["554"]||{};
  const runeCost=Number.isFinite(rune.high)&&rune.high>0&&fresh(rune.highTime,now,maxAge)?rune.high:null;
  const fireCost=fireStaff?0:Number.isFinite(fire.high)&&fire.high>0&&fresh(fire.highTime,now,maxAge)?(lowMode?3:5)*fire.high:null;
  const spellCost=runeCost===null||fireCost===null?null:runeCost+fireCost;
  const q=query.trim().toLowerCase(),out=[];
  for(const item of mapping){
    if((membership==="free"&&item.members)||(membership==="members"&&!item.members)||!item.name.toLowerCase().includes(q))continue;
    const p=latest[item.id]||{},v=hourly[item.id]||{};
    const highVolume=Number.isFinite(v.highPriceVolume)?v.highPriceVolume:null;
    const lowVolume=Number.isFinite(v.lowPriceVolume)?v.lowPriceVolume:null;
    const volume=highVolume===null||lowVolume===null?null:highVolume+lowVolume;
    const liquidity=alchMode?highVolume:highVolume===null||lowVolume===null?null:Math.min(highVolume,lowVolume);
    if(minVolume>0&&(liquidity===null||liquidity<minVolume))continue;
    if(!Number.isFinite(p.high)||p.high<=0||!fresh(p.highTime,now,maxAge))continue;
    // Each metric uses its own required fresh price observations.
    const lowFresh=Number.isFinite(p.low)&&p.low>0&&fresh(p.lowTime,now,maxAge);
    const alchValue=lowMode?item.lowalch:item.highalch;
    const canAlch=spellCost!==null&&Number.isFinite(alchValue)&&alchValue>0&&item.id!==561&&(fireStaff||item.id!==554);
    const maxAlcBuy=alchMode&&canAlch?Math.floor(alchValue-spellCost):null;
    const alcInsta=canAlch?alchValue-p.high-spellCost:null;
    const alcSlow=canAlch&&lowFresh?alchValue-p.low-spellCost:null;
    const flipMargin=lowFresh?p.high-p.low:null;
    let cost,output,tax=0,profit,observed=p.highTime;
    if(alchMode){
      if(!canAlch)continue;
      cost=p.high+spellCost;output=alchValue;profit=output-cost;
    }else{
      if(item.id===13190||!Number.isFinite(p.low)||p.low<=0||!fresh(p.lowTime,now,maxAge))continue;
      cost=p.low;output=p.high;tax=geTax(output,item.name);profit=output-cost-tax;observed=Math.min(p.highTime,p.lowTime);
    }
    if(profit<minProfit)continue;
    const limit=Number.isFinite(item.limit)&&item.limit>0?item.limit:null;
    const batch=limit===null?null:profit*limit;
    out.push({...item,cost,output,tax,profit,alcInsta,alcSlow,maxAlcBuy,flipMargin,instantBuy:p.high,instantSell:lowFresh?p.low:null,roi:profit/cost*100,batch,limit,volume,liquidity,observed,hourly:alchMode?profit*Math.min(lowMode?2000:1200,casts):null});
  }
  out.sort((a,b)=>b.profit-a.profit||a.name.localeCompare(b.name));
  return {rows:out,runeCost,spellCost};
}

// Sort the full filtered result, before pagination. Missing values always last.
export function sortRows(rows,key='profit',direction='desc'){
  const sign=direction==='asc'?1:-1;
  const value=r=>['age','buyTime','sellTime'].includes(key)?(Number.isFinite(r[key==='age'?'observed':key])?-r[key==='age'?'observed':key]:null):r[key];
  return [...rows].sort((a,b)=>{
    const x=value(a),y=value(b);
    const valid=v=>typeof v==='string'||Number.isFinite(v);
    if(!valid(x)||!valid(y)){
      if(valid(x)!==valid(y))return valid(x)?-1:1;
      return a.name.localeCompare(b.name);
    }
    const cmp=typeof x==='string'&&typeof y==='string'?x.localeCompare(y,undefined,{numeric:true,sensitivity:'base'}):x-y;
    return cmp*sign||a.name.localeCompare(b.name);
  });
}

// Price checking is deliberately independent of profit, liquidity and freshness filters.
export function priceCheck(mapping,latest,hourly,{query='',membership='all',now=Math.floor(Date.now()/1000)}={}){
 const q=query.trim().toLowerCase();
 const price=n=>Number.isFinite(n)&&n>0?n:null;
 const stamp=n=>Number.isFinite(n)&&n>0&&n<=now?n:null;
 return mapping.filter(i=>(membership==='all'||(membership==='free'?!i.members:i.members))&&i.name.toLowerCase().includes(q)).map(i=>{
  const p=latest[i.id]||{},v=hourly[i.id]||{};
  const instantBuy=price(p.high),instantSell=price(p.low);
  const buyTime=instantBuy===null?null:stamp(p.highTime),sellTime=instantSell===null?null:stamp(p.lowTime);
  const times=[buyTime,sellTime].filter(t=>t!==null);
  const volume=Number.isFinite(v.highPriceVolume)&&Number.isFinite(v.lowPriceVolume)?v.highPriceVolume+v.lowPriceVolume:null;
  return {...i,instantBuy,instantSell,buyTime,sellTime,observed:times.length?Math.min(...times):null,volume,
   highalch:Number.isFinite(i.highalch)?i.highalch:null,lowalch:Number.isFinite(i.lowalch)?i.lowalch:null,limit:price(i.limit)};
 });
}
