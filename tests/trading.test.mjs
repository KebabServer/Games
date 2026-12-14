import test from 'node:test';import assert from 'node:assert/strict';import {geTax,opportunities,sortRows,priceCheck} from '../osrs/js/trading.mjs';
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

test('sorts numeric columns in both directions with missing values last',()=>{
 const rows=[{name:'C',profit:null},{name:'B',profit:3},{name:'A',profit:-1},{name:'D',profit:12}];
 assert.deepEqual(sortRows(rows,'profit','desc').map(r=>r.name),['D','B','A','C']);
 assert.deepEqual(sortRows(rows,'profit','asc').map(r=>r.name),['A','B','D','C']);
 assert.deepEqual(rows.map(r=>r.name),['C','B','A','D']);
});
test('sorts names alphabetically and price age by elapsed time',()=>{
 const rows=[{name:'Rune 10',observed:90},{name:'Rune 2',observed:100},{name:'Unknown',observed:null}];
 assert.deepEqual(sortRows(rows,'name','asc').map(r=>r.name),['Rune 2','Rune 10','Unknown']);
 assert.deepEqual(sortRows(rows,'age','asc').map(r=>r.name),['Rune 2','Rune 10','Unknown']);
 assert.deepEqual(sortRows(rows,'age','desc').map(r=>r.name),['Rune 10','Rune 2','Unknown']);
});
test('every numeric table field can sort before pagination',()=>{
 for(const key of ['profit','alcInsta','alcSlow','instantBuy','instantSell','cost','output','tax','roi','limit','batch','hourly','volume']){
 const rows=[{name:'B',[key]:2},{name:'A',[key]:10},{name:'C',[key]:null}];
 assert.deepEqual(sortRows(rows,key,'desc').map(r=>r.name),['A','B','C']);
 assert.deepEqual(sortRows(rows,key,'asc').map(r=>r.name),['B','A','C']);
 }
});

test('Low Alchemy uses lowalch and the correct price sides',()=>{
 const items=[{...m[0],lowalch:1050}];
 const r=opportunities(items,p,v,{now,mode:'lowalchemy'}).rows[0];
 assert.equal(r.output,1050);assert.equal(r.alcInsta,50);assert.equal(r.alcSlow,150);assert.equal(r.profit,50);assert.equal(r.batch,3500);
});
test('Low Alchemy uses three fire runes without staff and caps casts at 2000',()=>{
 const r=opportunities([{...m[0],lowalch:1050}],p,v,{now,mode:'lowalchemy',fireStaff:false,casts:2500});
 assert.equal(r.spellCost,115);assert.equal(r.rows[0].profit,35);assert.equal(r.rows[0].hourly,70000);
});
test('Low Alchemy excludes absent lowalch metadata and unprofitable items',()=>{
 assert.equal(opportunities(m,p,v,{now,mode:'lowalchemy'}).rows.length,0);
 assert.equal(opportunities([{...m[0],lowalch:999}],p,v,{now,mode:'lowalchemy'}).rows.length,0);
});
test('Low Alchemy uses alchemy liquidity rather than two-sided flipping liquidity',()=>{
 const r=opportunities([{...m[0],lowalch:1050}],p,{1:{highPriceVolume:100,lowPriceVolume:0}},{now,mode:'lowalchemy'});
 assert.equal(r.rows.length,1);
});
test('Low Alchemy slow buy uses fresh low price only',()=>{
 const r=opportunities([{...m[0],lowalch:1050}],{...p,1:{...p[1],lowTime:now-3601}},v,{now,mode:'lowalchemy'}).rows[0];
 assert.equal(r.alcSlow,null);assert.equal(r.alcInsta,50);
});

test('price check returns all mapped items even without prices, profit or volume',()=>{
 const rows=priceCheck([...m,{id:3,name:'Unpriced',members:false}],p,{}, {now,minProfit:99999,minVolume:99999,maxAge:1});
 assert.equal(rows.length,3);assert.equal(rows[2].instantBuy,null);assert.equal(rows[2].volume,null);
});
test('price check retains stale price observations and separate timestamps',()=>{
 const r=priceCheck(m,{1:{high:900,low:800,highTime:now-7200,lowTime:now-60}},v,{now})[0];
 assert.equal(r.instantBuy,900);assert.equal(r.instantSell,800);assert.equal(r.buyTime,now-7200);assert.equal(r.sellTime,now-60);
});
test('price check defaults to all membership types and supports search and F2P filter',()=>{
 assert.equal(priceCheck(m,p,v,{now}).length,2);
 assert.equal(priceCheck(m,p,v,{now,membership:'free'}).length,1);
 assert.equal(priceCheck(m,p,v,{now,query:'MEMBER'}).rows,undefined);
 assert.equal(priceCheck(m,p,v,{now,query:'MEMBER'})[0].id,2);
});
test('price check sorts each trade age by elapsed time and missing last',()=>{
 const r=[{name:'A',buyTime:90,sellTime:100},{name:'B',buyTime:100,sellTime:90},{name:'C',buyTime:null,sellTime:null}];
 assert.deepEqual(sortRows(r,'buyTime','asc').map(i=>i.name),['B','A','C']);
 assert.deepEqual(sortRows(r,'sellTime','desc').map(i=>i.name),['B','A','C']);
});

test('High Alchemy max buyout equals fixed alch value minus rune cost',()=>{
 const r=opportunities(m,p,v,{now}).rows[0];assert.equal(r.maxAlcBuy,1000);assert.equal(r.maxAlcBuy-r.instantBuy,r.alcInsta);assert.equal(r.maxAlcBuy-r.instantSell,r.alcSlow);
});
test('max buyout includes the right fire-rune quantity for each spell',()=>{
 const item=[{...m[0],lowalch:1050}];
 assert.equal(opportunities(item,p,v,{now,fireStaff:false}).rows[0].maxAlcBuy,975);
 assert.equal(opportunities(item,p,v,{now,mode:'lowalchemy',fireStaff:false}).rows[0].maxAlcBuy,935);
 assert.equal(opportunities(item,p,v,{now,mode:'lowalchemy'}).rows[0].maxAlcBuy,950);
});
test('buying at max buyout exactly breaks even',()=>{
 const latest={...p,1:{...p[1],high:1000}};
 const r=opportunities(m,latest,v,{now,minProfit:0}).rows[0];assert.equal(r.maxAlcBuy,1000);assert.equal(r.profit,0);
});
test('max buyout is not offered as a flipping metric',()=>{
 assert.equal(opportunities(m,p,v,{now,mode:'flip'}).rows[0].maxAlcBuy,null);
});
test('max buyout sorts numerically',()=>{
 assert.deepEqual(sortRows([{name:'A',maxAlcBuy:12},{name:'B',maxAlcBuy:50},{name:'C',maxAlcBuy:null}],'maxAlcBuy','desc').map(i=>i.name),['B','A','C']);
});
