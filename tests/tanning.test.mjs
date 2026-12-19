import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateTanning,DRAGONHIDES} from '../osrs/tanning/tanning.mjs';
const now=123456;
const mapping=DRAGONHIDES.flatMap((r,i)=>[{id:i*2+1,name:r.rawName,members:true,limit:13000},{id:i*2+2,name:r.leatherName,members:true,limit:13000}]);
const latest={1:{high:1000,low:900,highTime:now,lowTime:now},2:{high:1450,low:1300,highTime:now,lowTime:now}};
const run=(opts={},prices=latest,hourly={},items=mapping)=>calculateTanning(items,prices,hourly,{now,...opts});
test('all four dragonhide-to-leather pairs show independently of missing quotes',()=>{
 const rows=run();assert.equal(rows.length,4);assert.deepEqual(rows.map(r=>r.name),['Green dragonhide','Blue dragonhide','Red dragonhide','Black dragonhide']);assert.equal(rows[1].profit,null);assert.equal(rows[3].leather.name,'Black dragon leather');
});
test('standard NPC tanning includes fee, seller tax and capital',()=>{
 const r=run()[0];assert.equal(r.fee,20);assert.equal(r.tax,26);assert.equal(r.cost,1020);assert.equal(r.profit,254);assert.equal(r.quantity,1078);assert.equal(r.capital,1099560);assert.equal(r.planProfit,273812);assert.equal(r.hourly,889000);
});
test('Canifis and extra travel/energy cost reduce profit and processing-rate estimation',()=>{
 const r=run({location:'canifis',extra:5,rate:1000})[0];assert.equal(r.fee,45);assert.equal(r.cost,1050);assert.equal(r.profit,224);assert.equal(r.hourly,224000);
});
test('patient offers use the selected sides and volume reports selected versus total',()=>{
 const h={1:{highPriceVolume:1000,lowPriceVolume:200},2:{highPriceVolume:300,lowPriceVolume:900}};
 const r=run({buy:'low',sell:'high'},latest,h)[0];assert.equal(r.buyPrice,900);assert.equal(r.sellPrice,1450);assert.equal(r.tax,29);assert.equal(r.profit,501);assert.equal(r.buyVolume,200);assert.equal(r.buyTotalVolume,1200);assert.equal(r.sellVolume,300);assert.equal(r.sellTotalVolume,1200);assert.equal(r.marketQty,200);
});
test('buy limit and budget are independent ceilings; active marks and losses prohibit recommended buys',()=>{
 assert.equal(run({budget:1e9})[0].quantity,13000);
 assert.equal(run({budget:1019})[0].quantity,0);
 assert.equal(run({isMarked:id=>id===1})[0].quantity,0);
 const loss={...latest,2:{...latest[2],low:900}};assert.ok(run({},loss)[0].profit<0);assert.equal(run({},loss)[0].quantity,0);
});
test('missing or stale trade prices suppress profit calculations, and unknown limits suppress sizing',()=>{
 const stale={...latest,1:{...latest[1],highTime:now-3601}};
 assert.equal(run({},stale)[0].profit,null);assert.equal(run({},stale)[0].quantity,null);
 const items=mapping.map(i=>i.id===1?{...i,limit:null}:i);
 assert.equal(run({},latest,{},items)[0].quantity,null);
 assert.equal(run({},latest,{},items)[0].profit,254);
});
test('zero selected-side volume is distinct from unknown volume',()=>{
 const h={1:{highPriceVolume:0},2:{lowPriceVolume:12}};
 const r=run({},latest,h)[0];assert.equal(r.buyVolume,0);assert.equal(r.buyTotalVolume,null);assert.equal(r.sellVolume,12);assert.equal(r.marketQty,0);assert.equal(run()[0].marketQty,null);
});
