import test from 'node:test';import assert from 'node:assert/strict';import {geTax,opportunities} from '../osrs/js/trading.mjs';
const now=100000,m=[{"id":1,"name":"Rune sword","members":false,"highalch":1100,"limit":70},{"id":2,"name":"Member item","members":true,"highalch":5000,"limit":5}],p={"1":{"high":900,"low":800,"highTime":100000,"lowTime":100000},"2":{"high":100,"low":50,"highTime":100000,"lowTime":100000},"554":{"high":5,"highTime":100000},"561":{"high":100,"highTime":100000}},v={"1":{"highPriceVolume":100,"lowPriceVolume":50},"2":{"highPriceVolume":100,"lowPriceVolume":100}};
test("alchemy rune cost",()=>assert.ok((()=>opportunities(m,p,v,{now}).rows[0].profit===100)()));
test("fire rune cost",()=>assert.ok((()=>opportunities(m,p,v,{now,fireStaff:false}).rows[0].profit===75)()));
test("flip tax",()=>assert.ok((()=>opportunities(m,p,v,{now,mode:"flip"}).rows[0].profit===82)()));
test("buy limit",()=>assert.ok((()=>opportunities(m,p,v,{now}).rows[0].batch===7000)()));
test("F2P default",()=>assert.ok((()=>opportunities(m,p,v,{now}).rows.length===1)()));
test("liquidity filter",()=>assert.ok((()=>opportunities(m,p,v,{now,minVolume:101}).rows.length===0)()));
test("stale prices",()=>assert.ok((()=>opportunities(m,p,v,{now:now+3601}).rows.length===0)()));
test("missing volume",()=>assert.ok((()=>opportunities(m,p,{},{now}).rows.length===0)()));
test("tax rounding and cap",()=>assert.ok((()=>geTax(49)===0&&geTax(1000000000)===5000000&&geTax(500,"Hammer")===0)()));
test("missing rune price",()=>assert.ok((()=>opportunities(m,{1:p[1]},v,{now}).rows.length===0)()));
test("one-sided flip volume",()=>assert.ok((()=>opportunities(m,p,{1:{highPriceVolume:100,lowPriceVolume:0}},{now,mode:"flip"}).rows.length===0)()));

test('always ranks highest net profit per item before larger batch profits in both modes',()=>{
 const now=100000;
 const items=[{id:1,name:'Expensive',members:false,highalch:1500,limit:1},{id:2,name:'Bulk',members:false,highalch:1100,limit:1000}];
 const latest={1:{high:1000,low:500,highTime:now,lowTime:now},2:{high:900,low:800,highTime:now,lowTime:now},561:{high:50,highTime:now}};
 const volumes={1:{highPriceVolume:100,lowPriceVolume:100},2:{highPriceVolume:100,lowPriceVolume:100}};
 for(const mode of ['alchemy','flip']) assert.deepEqual(opportunities(items,latest,volumes,{now,mode,sort:'batch'}).rows.map(i=>i.id),[1,2]);
});

test('three comparison metrics use the correct price sides and rune costs',()=>{
 const r=opportunities(m,p,v,{now}).rows[0];
 assert.equal(r.alcInsta,100);assert.equal(r.alcSlow,200);assert.equal(r.flipMargin,100);
 const f=opportunities(m,p,v,{now,mode:'flip'}).rows[0];
 assert.equal(f.alcInsta,100);assert.equal(f.alcSlow,200);assert.equal(f.flipMargin,100);assert.equal(f.profit,82);
});
test('both alchemy metrics include fire runes when no staff is equipped',()=>{
 const r=opportunities(m,p,v,{now,fireStaff:false}).rows[0];
 assert.equal(r.alcInsta,75);assert.equal(r.alcSlow,175);
});
test('missing or stale instant-sell prices are not used in comparison metrics',()=>{
 for(const low of [{low:null,lowTime:null},{low:800,lowTime:now-3601}]){
 const r=opportunities(m,{...p,1:{...p[1],...low}},v,{now}).rows[0];
 assert.equal(r.alcInsta,100);assert.equal(r.alcSlow,null);assert.equal(r.flipMargin,null);
 }
});
test('flip metrics stay available when rune price is missing',()=>{
 const r=opportunities(m,{1:p[1]},v,{now,mode:'flip'}).rows[0];
 assert.equal(r.alcInsta,null);assert.equal(r.alcSlow,null);assert.equal(r.flipMargin,100);assert.equal(r.profit,82);
});
test('negative margin is not clamped to zero',()=>{
 const r=opportunities(m,{...p,1:{...p[1],low:950}},v,{now}).rows[0];
 assert.equal(r.flipMargin,-50);assert.equal(r.alcSlow,50);
});

test('raw instant-buy and instant-sell prices are independent of rune cost and tax',()=>{
 for(const mode of ['alchemy','flip']){
 const r=opportunities(m,p,v,{now,mode,fireStaff:false}).rows[0];
 assert.equal(r.instantBuy,900);assert.equal(r.instantSell,800);
 }
});
test('stale or missing instant-sell price displays as unavailable',()=>{
 for(const low of [{low:null,lowTime:null},{low:800,lowTime:now-3601}]){
 const r=opportunities(m,{...p,1:{...p[1],...low}},v,{now}).rows[0];
 assert.equal(r.instantBuy,900);assert.equal(r.instantSell,null);
 }
});
