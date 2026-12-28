import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateTablets,TABLETS} from '../osrs/tablets/tablets.mjs';
import {sortRows} from '../osrs/js/trading.mjs';

const now=1700000000;
const items=[['Soft clay',1761,100,10000],['Law rune',563,120,18000],['Nature rune',561,130,18000],['Cosmic rune',564,90,18000],['Air rune',556,5,50000],['Earth rune',557,5,50000],['Water rune',555,5,50000],['Fire rune',554,5,50000],...TABLETS.map((r)=>[r.name,r.id??9999,500,10000])];
const mapping=items.map(([name,id,,limit])=>({name,id,limit,members:true}));
const latest=Object.fromEntries(items.map(([,id,p])=>[id,{high:p,low:p-1,highTime:now-5,lowTime:now-5}]));
const hourly=Object.fromEntries(items.map(([,id])=>[id,{highPriceVolume:10000,lowPriceVolume:600}]));
const row=(name,opts={},quotes=latest,volumes=hourly,map=mapping)=>calculateTablets(map,quotes,volumes,{now,...opts}).find(r=>r.name===name);
test('all POH recipes included and IDs unique',()=>{
 assert.equal(TABLETS.length,19);
 assert.equal(new Set(TABLETS.map(r=>r.name)).size,19);
 assert.equal(new Set(TABLETS.map(r=>r.id)).size,19);
});
test('standard teleport tax exemption, staff savings, Phials, budget and hourly estimates',()=>{
 const r=row('Varrock teleport');
 assert.equal(r.cost,225);assert.equal(r.tax,0);assert.equal(r.profit,274);
 assert.equal(r.hourly,274000);assert.equal(r.marketQty,600);assert.equal(r.marketHourly,164400);assert.equal(r.xpHourly,35000);
 assert.equal(r.limit,10000);assert.equal(r.quantity,4444);
 assert.equal(row('Varrock teleport',{staff:'none'}).cost,245);
 assert.equal(row('Varrock teleport',{staff:'air'}).cost,230);
 assert.equal(row('Varrock teleport',{staff:'smoke'}).cost,225);
 assert.equal(row('Varrock teleport',{extra:0,buy:'low',sell:'high'}).profit,282);
});
test('taxed bones recipe and paid nature rune quantity',()=>{
 const r=row('Bones to peaches',{unlocks:['peaches']});
 assert.equal(r.cost,365);assert.equal(r.tax,9);assert.equal(r.profit,125);
 assert.equal(r.limit,9000);assert.equal(r.eligible,true);
 assert.equal(row('Bones to peaches').eligible,false);
 assert.equal(row('Bones to peaches',{unlocks:['peaches'],staff:'none'}).cost,405);
});
test('minimum lecterns, level and unlocks checked independently',()=>{
 assert.equal(row('Varrock teleport',{lectern:'demon',level:25}).eligible,true);
 assert.equal(row('Lumbridge teleport',{lectern:'demon'}).eligible,false);
 assert.equal(row('Teleport to house',{lectern:'teak-eagle'}).eligible,false);
 assert.equal(row('Teleport to house',{lectern:'mahogany-eagle',level:39}).eligible,false);
 assert.equal(row('Enchant diamond',{lectern:'teak-demon'}).eligible,true);
 assert.equal(row('Enchant diamond',{lectern:'eagle'}).eligible,false);
 assert.equal(row('Watchtower teleport',{unlocks:['watchtower']}).eligible,true);
 assert.equal(row('Watchtower teleport').eligible,false);
 assert.equal(row('Kourend castle teleport',{unlocks:['kourend'],lectern:'teak-eagle'}).eligible,true);
});
test('invalid quote is never treated as free; staff-supplied runes do not require a quote',()=>{
 const quotes={...latest,556:{high:5,highTime:now-10000}};
 assert.equal(row('Varrock teleport',{staff:'none'},quotes).profit,null);
 assert.equal(row('Varrock teleport',{},quotes).profit,274);
 assert.equal(row('Varrock teleport',{}, {...latest,8007:{low:499,lowTime:now+1}}).profit,null);
 assert.equal(row('Varrock teleport',{}, {...latest,563:undefined}).cost,null);
});
test('missing volume and buy limits remain unknown, marked input prevents batch',()=>{
 assert.equal(row('Varrock teleport',{},latest,{}).marketHourly,null);
 assert.equal(row('Varrock teleport',{isMarked:id=>id===563}).quantity,0);
 assert.equal(row('Varrock teleport',{isMarked:id=>id===556}).quantity,4444);
 assert.equal(row('Varrock teleport',{},latest,hourly,mapping.map(i=>i.id===563?{...i,limit:null}:i)).quantity,null);
 assert.equal(row('Varrock teleport',{},latest,{...hourly,8007:{highPriceVolume:100,lowPriceVolume:0}}).marketHourly,0);
});
test('sort results descending with missing values last',()=>{
 const rows=calculateTablets(mapping,{...latest,8007:undefined},hourly,{now});
 const sorted=sortRows(rows,'profit','desc');
 assert.equal(sorted.at(-1).name,'Varrock teleport');
 assert.ok(sorted[0].profit>=sorted[1].profit);
});
