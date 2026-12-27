import test from 'node:test';
import assert from 'node:assert/strict';
test('items use Wiki trade quotes, fallback, and no fabricated prices',async()=>{
 const original=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async url=>{
  calls++;
  return {ok:true,json:async()=>url.endsWith('mapping')?
   [{id:1,name:'A',members:false},{id:2,name:'B',members:false},{id:3,name:'C',members:false}]:
   {data:{1:{high:750,highTime:1234},2:{low:52,lowTime:1000}}}};
 };
 try{
  const {refreshPrices,priceFor}=await import('../osrs/max-hit/item-prices.mjs');
  await Promise.all([refreshPrices(),refreshPrices()]);
  assert.equal(calls,2);
  assert.deepEqual(priceFor(1),{value:750,side:'Instant buy',time:1234});
  assert.deepEqual(priceFor(2),{value:52,side:'Instant sell',time:1000});
  assert.equal(priceFor(3).label,'No recent trade');
  assert.equal(priceFor(4).label,'No GE listing');
  await refreshPrices();
  assert.equal(calls,2);
 }finally{globalThis.fetch=original}
});
