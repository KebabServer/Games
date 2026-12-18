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
