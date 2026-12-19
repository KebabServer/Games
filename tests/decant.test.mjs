import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateDecants,potionFamilies} from '../osrs/decanting/decant.mjs';

const now=1_000_000;
const mapping=[1,2,3,4].map(d=>({id:d,name:'Strength potion('+d+')',members:false,limit:2000}));
const latest=Object.fromEntries([100,180,270,500].map((high,i)=>[i+1,{high,low:high-10,highTime:now,lowTime:now}]));
const run=(opts={},prices=latest,hourly={})=>calculateDecants(mapping,prices,hourly,{now,...opts});
const single=(rows,d,to)=>rows.find(r=>r.to===to&&r.inputs.length===1&&r.inputs[0].dose===d);
test('dose conservation and per-item tax for fractional 3 to 4 conversion',()=>{
 const r=single(run(),3,4);
 assert.equal(r.inputs[0].count,4);assert.equal(r.outputCount,3);
 assert.equal(r.buyCost,1080);assert.equal(r.tax,9);
 assert.equal(r.batchNet,3*(490-9)-1080);assert.equal(r.profit,121);
 assert.equal(r.limitQty,1500);assert.equal(r.quantity,1500);
 assert.equal(r.capital,540000);assert.equal(r.planProfit,181500);
});
test('all generated recipes conserve every dose and never downgrade',()=>{
 const rows=run();assert.equal(rows.length,9);
 for(const r of rows){assert.equal(r.inputs.reduce((n,p)=>n+p.count*p.dose,0),r.outputCount*r.to);assert.ok(r.inputs.every(p=>p.dose<r.to));}
 const mix=rows.find(r=>r.to===4&&r.inputs.length===2&&r.inputs.some(p=>p.dose===3));
 assert.equal(mix.buyCost,370);assert.equal(mix.batchNet,111);assert.equal(mix.outputCount,1);
});
test('budget, limit marks and non-positive conversions constrain plan',()=>{
 const r=single(run({budget:1100}),3,4);assert.equal(r.quantity,3);assert.equal(r.capital,1080);
 assert.equal(single(run({isMarked:id=>id===3}),3,4).quantity,0);
 const loss={...latest,4:{...latest[4],low:200}};
 assert.equal(single(run({},loss),3,4).quantity,0);
});
test('stale or absent quote suppresses profit and plan rather than assuming free input',()=>{
 const stale={...latest,3:{...latest[3],highTime:now-3601}};
 assert.equal(single(run({},stale),3,4).profit,null);
 assert.equal(single(run({},stale),3,4).quantity,null);
 const missing={...latest,4:{...latest[4],low:null}};
 assert.equal(single(run({},missing),3,4).profit,null);
});
test('slow offers use the correct price sides and selected-side hourly volumes',()=>{
 const hourly={3:{highPriceVolume:1000,lowPriceVolume:48},4:{highPriceVolume:30,lowPriceVolume:1000}};
 const r=single(run({buy:'low',sell:'high'},latest,hourly),3,4);
 assert.equal(r.buyCost,1040);assert.equal(r.sellPrice,500);assert.equal(r.tax,10);
 assert.equal(r.marketQty,30);
});
test('only potion families qualify and membership filters apply to every dose',()=>{
 const other=[{id:5,name:'Ring of dueling(1)',members:true,limit:100},{id:6,name:'Ring of dueling(2)',members:true,limit:100},{id:7,name:'Sanfew serum(1)',members:true,limit:100},{id:8,name:'Sanfew serum(4)',members:true,limit:100}];
 assert.equal(potionFamilies([...mapping,...other]).length,2);
 const all=[...mapping,...other];
 assert.ok(calculateDecants(all,latest,{}, {now,membership:'members'}).every(r=>r.name==='Sanfew serum'));
 assert.ok(calculateDecants(all,latest,{}, {now,membership:'free'}).every(r=>r.name==='Strength potion'));
});
test('unknown limits are not treated as an unlimited budget',()=>{
 const items=mapping.map(i=>i.id===3?{...i,limit:null}:i);
 const r=single(calculateDecants(items,latest,{}, {now}),3,4);
 assert.equal(r.limitQty,null);assert.equal(r.quantity,null);assert.equal(r.profit,121);
});

test('specific 3-to-4 stack filter isolates four identical inputs and three outputs',()=>{
 const rows=run({target:'3to4'});
 assert.equal(rows.length,1);
 assert.equal(rows[0].inputs[0].dose,3);
 assert.equal(rows[0].inputs[0].count,4);
 assert.equal(rows[0].outputCount,3);
 assert.equal(rows[0].to,4);
 assert.equal(rows[0].profit,121);
 const loss={...latest,4:{...latest[4],low:200}};
 const stale={...latest,3:{...latest[3],highTime:now-3601}};
 assert.ok(run({target:'3to4'},loss)[0].profit<0);
 assert.equal(run({target:'3to4'},stale)[0].profit,null);
});
test('each exact stack filter selects only the requested conversion and general target still includes mixed recipes',()=>{
 for(const [target,from,to,inputCount,outputCount] of [['1to2',1,2,2,1],['1to3',1,3,3,1],['1to4',1,4,4,1],['2to3',2,3,3,2],['2to4',2,4,2,1]]){
  const rows=run({target});assert.equal(rows.length,1);const r=rows[0];
  assert.equal(r.inputs.length,1);assert.equal(r.inputs[0].dose,from);assert.equal(r.to,to);assert.equal(r.inputs[0].count,inputCount);assert.equal(r.outputCount,outputCount);
 }
 assert.equal(run({target:'4'}).length,5);
 assert.ok(run({target:'4'}).some(r=>r.inputs.length>1));
});

test('raw input and output volumes are separate from recipe-normalized market capacity',()=>{
 const hourly={1:{highPriceVolume:100,lowPriceVolume:50},3:{highPriceVolume:1000,lowPriceVolume:48},4:{highPriceVolume:300,lowPriceVolume:400}};
 const r=single(run({buy:'high',sell:'low'},latest,hourly),3,4);
 assert.equal(r.inputs[0].volume,1000);assert.equal(r.inputs[0].totalVolume,1048);
 assert.equal(r.inputVolume,1000);assert.equal(r.sellVolume,400);assert.equal(r.sellTotalVolume,700);
 assert.equal(r.marketQty,399);
 const mix=run({},latest,hourly).find(r=>r.to===4&&r.inputs.length===2&&r.inputs.some(p=>p.dose===3));
 assert.deepEqual(mix.inputs.map(p=>[p.dose,p.volume,p.totalVolume]),[[1,100,150],[3,1000,1048]]);
 assert.equal(mix.inputVolume,100);
 const slow=single(run({buy:'low',sell:'high'},latest,hourly),3,4);
 assert.equal(slow.inputVolume,48);assert.equal(slow.sellVolume,300);assert.equal(slow.inputs[0].totalVolume,1048);
});
test('missing volume is not zero and one known side remains visible without a total',()=>{
 const r=single(run({},latest,{3:{highPriceVolume:0},4:{lowPriceVolume:12}}),3,4);
 assert.equal(r.inputVolume,0);assert.equal(r.inputs[0].totalVolume,null);assert.equal(r.sellVolume,12);assert.equal(r.sellTotalVolume,null);assert.equal(r.marketQty,0);
 const unknown=single(run({},latest,{}),3,4);assert.equal(unknown.inputVolume,null);assert.equal(unknown.sellVolume,null);assert.equal(unknown.marketQty,null);
});
