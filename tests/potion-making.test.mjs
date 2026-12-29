import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePotions} from '../osrs/potion-making/potion-making.mjs';
import {RECIPES} from '../osrs/potion-making/potion-recipes.mjs';
const now=100000;
const mapping=[{id:1,name:'Guam potion (unf)',limit:1000},{id:2,name:'Eye of newt',limit:500},{id:3,name:'Attack potion(4)',limit:1000},{id:4,name:'Attack potion(3)',limit:1000},{id:5,name:'Guam leaf',limit:1000},{id:6,name:'Vial of water',limit:1000}];
const p=(high,low)=>({high,low,highTime:now,lowTime:now});
const latest={1:p(100,80),2:p(10,9),3:p(230,200),4:p(160,150),5:p(40,35),6:p(5,4)};
const hourly={1:{highPriceVolume:1000,lowPriceVolume:800},2:{highPriceVolume:300,lowPriceVolume:200},3:{highPriceVolume:300,lowPriceVolume:120},4:{highPriceVolume:300,lowPriceVolume:100},5:{highPriceVolume:1000,lowPriceVolume:900},6:{highPriceVolume:1000,lowPriceVolume:900}};
const get=(options={},l=latest)=>comparePotions(mapping,l,hourly,{query:'attack potion',now,budget:1000,method:'finish',...options})[0];
test('four-dose conversion, GE tax, budget, 4h and volume limits use whole batches',()=>{
 const r=get();assert.equal(r.crafts,4);assert.equal(r.outputCount,3);assert.equal(r.costBatch,440);assert.equal(r.tax,4);assert.equal(r.netBatch,588);assert.equal(r.profit,37);assert.equal(r.hourly,92500);assert.equal(r.planMixes,8);assert.equal(r.planOutput,6);assert.equal(r.planProfit,296);assert.equal(r.limitQty,500);assert.equal(r.marketQty,160);
});
test('native price and mix count',()=>{const r=get({target:'native'});assert.equal(r.outputName,'Attack potion(3)');assert.equal(r.profit,37);assert.equal(r.planMixes,9);assert.equal(r.planOutput,9);});
test('slow offers use selected sides',()=>{const r=get({buy:'low',sell:'high'});assert.equal(r.cost,89);assert.equal(r.sale.price,230);assert.equal(r.profit,80.5);});
test('full recipe estimates both mixing steps',()=>{const r=get({method:'full'});assert.equal(r.cost,55);assert.equal(r.rate,1/(1/4000+1/2500));assert.equal(r.profit,92);});
test('active GE marker blocks plan and stale or missing quote is unknown',()=>{const r=get({isMarked:id=>id===2});assert.equal(r.limitQty,0);assert.equal(r.planMixes,0);assert.equal(r.planProfit,0);assert.equal(get({}, {...latest,3:{...latest[3],lowTime:1}}).profit,null);assert.equal(get({}, {...latest,3:undefined}).profit,null);});
test('level and search filters',()=>{assert.equal(comparePotions(mapping,latest,hourly,{level:1,now}).length,0);assert.equal(comparePotions(mapping,latest,hourly,{query:'Eye of newt',method:'finish',now}).length,2);});
test('recipe IDs are unique',()=>assert.equal(new Set(RECIPES.map(r=>r.id)).size,RECIPES.length));
