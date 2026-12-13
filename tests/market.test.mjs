import test from 'node:test';import assert from 'node:assert/strict';import {mergeMarket,selectMarket,validMapping,validLatest} from '../osrs/js/market.mjs';
const mapping=[{id:1,name:'Rune warhammer',members:false,limit:70},{id:2,name:'Member sword',members:true},{id:3,name:'Feather',members:false}];
const items=mergeMarket(mapping,{'1':{high:100,low:80,highTime:20,lowTime:10},'2':{high:5,low:null}});
test('prices, spread, older timestamp and missing data',()=>{assert.equal(items[0].spread,20);assert.equal(items[0].observed,10);assert.equal(items[1].spread,null);assert.equal(items[2].high,null);});
test('defaults to F2P and searches case-insensitively',()=>{assert.deepEqual(selectMarket(items).map(i=>i.id),[3,1]);assert.equal(selectMarket(items,{query:'WARHAMMER'})[0].id,1);});
test('sorts numeric prices with missing last',()=>assert.deepEqual(selectMarket(items,{membership:'all',sort:'high'}).map(i=>i.id),[1,2,3]));
test('validates payloads',()=>{assert.equal(validMapping(mapping),true);assert.equal(validMapping([]),false);assert.equal(validLatest({data:{1:{high:1}}}),true);assert.equal(validLatest({data:[]}),false);});