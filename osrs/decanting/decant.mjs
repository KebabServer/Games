import {geTax} from '../js/trading.mjs';

// Match named potion families, not arbitrary charged gear, jewellery or baskets.
const special=/^(?:super (?:attack|strength|defence|energy|restore)|(?:super)?antipoison|antidote\+{1,2}|anti-?venom\+?|(?:extended )?(?:super )?antifire|sanfew serum|menaphite remedy|relicym's balm|guthix balance|magic essence)$/i;
export function potionFamilies(mapping){
 const families=new Map();
 for(const item of mapping){
  const m=/^(.+?)\s*\(([1-4])\)$/.exec(item.name);
  if(!m)continue;
  const name=m[1].trim(),dose=Number(m[2]);
  if(!/\b(?:potion|brew|mix)$/i.test(name)&&!special.test(name))continue;
  const key=name.toLowerCase();
  if(!families.has(key))families.set(key,{name,doses:new Map()});
  families.get(key).doses.set(dose,item);
 }
 return [...families.values()].filter(f=>f.doses.size>1);
}
function gcd(a,b){return b?gcd(b,a%b):a;}
function recipes(doses,target){
 const lower=[...doses.keys()].filter(d=>d<target).sort((a,b)=>a-b),out=[];
 // Lowest whole-number ratio for each single-source conversion (3→4 = 4 in, 3 out).
 for(const d of lower){const g=gcd(d,target);out.push({parts:[{dose:d,count:target/g}],outputCount:d/g});}
 // Also enumerate exact, single-output mixed-dose combinations (e.g. 1 + 3 → 4).
 function walk(index,remaining,parts){
  if(remaining===0){if(parts.length>1)out.push({parts,outputCount:1});return;}
  if(index===lower.length)return;
  const dose=lower[index];
  for(let n=0;n*dose<=remaining;n++)walk(index+1,remaining-n*dose,n?[...parts,{dose,count:n}]:parts);
 }
 walk(0,target,[]);
 return out;
}
const isPositive=n=>Number.isSafeInteger(n)&&n>0;
function quote(latest,item,side,now,maxAge){
 const p=latest[item.id]||{},price=p[side],time=p[side+'Time'];
 return isPositive(price)&&Number.isFinite(time)&&time>0&&time<=now&&now-time<=maxAge*60?{price,time}:null;
}
function volume(hourly,item,side){const n=hourly[item.id]?.[side+'PriceVolume'];return Number.isFinite(n)&&n>=0?n:null;}
function totalVolume(hourly,item){const high=volume(hourly,item,'high'),low=volume(hourly,item,'low');return high===null||low===null?null:high+low;}
export function calculateDecants(mapping,latest,hourly={},options={}){
 const {membership='free',query='',target='all',buy='high',sell='low',budget=1100000,maxAge=60,now=Math.floor(Date.now()/1000),isMarked=()=>false}=options;
 const rows=[],q=query.trim().toLowerCase();
 // A specific stack route (e.g. 3to4) restricts both input and output doses.
 const stack=/^([1-3])to([2-4])$/.exec(String(target));
 const outputDose=stack?Number(stack[2]):Number(target);
 for(const f of potionFamilies(mapping)){
  if(!f.name.toLowerCase().includes(q)&&![...f.doses.values()].some(i=>i.name.toLowerCase().includes(q)))continue;
  for(const [to,output] of f.doses){
   if(target!=='all'&&outputDose!==to)continue;
   for(const {parts,outputCount} of recipes(f.doses,to)){
    if(stack&&(parts.length!==1||parts[0].dose!==Number(stack[1])))continue;
    const inputs=parts.map(p=>({...p,item:f.doses.get(p.dose)}));
    const members=output.members||inputs.some(p=>p.item.members);
    if((membership==='free'&&members)||(membership==='members'&&!members))continue;
    const source=inputs.map(p=>({...p,quote:quote(latest,p.item,buy,now,maxAge),volume:volume(hourly,p.item,buy),totalVolume:totalVolume(hourly,p.item)}));
    const sellQuote=quote(latest,output,sell,now,maxAge);
    const buyCost=source.every(p=>p.quote!==null)?source.reduce((sum,p)=>sum+p.count*p.quote.price,0):null;
    const sellPrice=sellQuote?.price??null;
    const tax=sellPrice===null?null:geTax(sellPrice,output.name);
    const batchNet=buyCost===null||sellPrice===null?null:outputCount*(sellPrice-tax)-buyCost;
    const profit=batchNet===null?null:batchNet/outputCount;
    const roi=batchNet===null?null:batchNet/buyCost*100;
    const age=source.every(p=>p.quote!==null)&&sellQuote?Math.floor((now-Math.min(sellQuote.time,...source.map(p=>p.quote.time)))/60):null;
    const limits=source.map(p=>isPositive(p.item.limit)?Math.floor(p.item.limit/p.count):null);
    const limitBatches=limits.every(n=>n!==null)?Math.min(...limits):null;
    const marked=source.some(p=>isMarked(p.item.id));
    const batches=marked?0:buyCost===null||limitBatches===null||batchNet===null?null:batchNet<=0?0:Math.min(limitBatches,Math.floor(budget/buyCost));
    // Keep raw per-potion volumes distinct from dose-converted market capacity.
    const inputVolume=source.every(p=>p.volume!==null)?Math.min(...source.map(p=>p.volume)):null;
    const marketVolumes=source.map(p=>p.volume===null?null:Math.floor(p.volume/p.count));
    const saleVolume=volume(hourly,output,sell);
    const marketQty=marketVolumes.every(v=>v!==null)&&saleVolume!==null?Math.min(...marketVolumes,Math.floor(saleVolume/outputCount))*outputCount:null;
    rows.push({id:output.id+':'+parts.map(p=>p.dose+'x'+p.count).join('+'),name:f.name,members,to,inputs:source,output,outputCount,buyCost,sellPrice,tax,batchNet,profit,roi,age,marked,limitQty:limitBatches===null?null:limitBatches*outputCount,quantity:batches===null?null:batches*outputCount,capital:batches===null||buyCost===null?null:batches*buyCost,planProfit:batches===null||batchNet===null?null:batches*batchNet,inputVolume,sellVolume:saleVolume,sellTotalVolume:totalVolume(hourly,output),marketQty});
   }
  }
 }
 return rows;
}
