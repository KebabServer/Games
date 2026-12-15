import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {autoDue,manualReady} from '../osrs/js/refresh.mjs';
async function runRefreshRegression(source,helpers,assert){
 let clock=1000000,requests=0,interval=60,fail=false,cache=null,applied=0;
 const els=new Map(),listeners={},timers=[];
 const element=id=>{if(!els.has(id))els.set(id,{textContent:'',disabled:false,classList:{toggle(name,on){this[name]=on;}},addEventListener(event,fn){listeners[id+':'+event]=fn;}});return els.get(id);};
 const doc={hidden:false,getElementById:element,addEventListener(event,fn){listeners[event]=fn;}};
 const fakeDate=class extends Date{static now(){return clock;}};
 const m={data:[],at:clock};
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
 const code=source.replace(/^import .*;\n/gm,'');
 new Function('document','Date','setInterval','autoDue','manualReady','bindRefreshPreference','mergeMarket','validMapping','loadMapping','loadLatest','cachedLatest','readCache','loadHourly','cachedHourly','updateTrading','hourlyVolumeEnabled',code)(
 doc,fakeDate,fn=>timers.push(fn),helpers.autoDue,helpers.manualReady,()=>()=>interval,()=>[],()=>true,async()=>m,
 async()=>{requests++;if(fail)throw Error('test network failure');cache={data:{data:{}},at:clock};return cache;},()=>cache,()=>m,async()=>null,()=>null,()=>{applied++;},()=>false);
 await flush();assert.equal(requests,1);assert.equal(applied,1);assert.equal(element('refresh-age').textContent,'0s ago');
 clock+=15000;timers[0]();assert.equal(element('refresh').disabled,false);
 await listeners['refresh:click']();assert.equal(requests,2);assert.equal(element('refresh-age').textContent,'0s ago');
 await listeners['refresh:click']();assert.equal(requests,2);
 clock+=59000;timers[0]();await flush();assert.equal(requests,2);
 clock+=1000;timers[0]();await flush();assert.equal(requests,3);
 interval=0;clock+=60000;timers[0]();await flush();assert.equal(requests,3);
 fail=true;await listeners['refresh:click']();assert.equal(requests,4);assert.equal(element('refresh-age').textContent,'1m 0s ago');assert.equal(element('refresh-age').classList['refresh-failed'],true);assert.ok(element('status').textContent.includes('test network failure'));
 fail=false;clock+=15000;await listeners['refresh:click']();assert.equal(requests,5);assert.equal(element('refresh-age').textContent,'0s ago');assert.equal(element('refresh-age').classList['refresh-failed'],false);
 interval=15;doc.hidden=true;clock+=60000;timers[0]();await flush();assert.equal(requests,5);
 doc.hidden=false;listeners.visibilitychange();await flush();assert.equal(requests,6);
}
test('scanner refresh runs at startup, on click, and at selected intervals; handles failure and recovery',async()=>{await runRefreshRegression(readFileSync(new URL('../osrs/js/app.mjs',import.meta.url),'utf8'),{autoDue,manualReady},assert);});
