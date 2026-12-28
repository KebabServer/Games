import test from 'node:test';
import assert from 'node:assert/strict';
import {PRESET_KEY,defaultFilters,makePreset,loadPresets,writePresets,restorePreset} from '../osrs/max-hit/presets.mjs';
import {cleanSetup} from '../osrs/max-hit/setup-controls.mjs';
import {evaluateLoadout,equipped} from '../osrs/max-hit/loadout.mjs';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};

test('availability defaults to All even when an older filter was saved',()=>{
 assert.deepEqual(defaultFilters(),{world:'all',usable:false,restricted:false});
 assert.deepEqual(defaultFilters({world:'f2p',usable:true,restricted:false}),{world:'all',usable:true,restricted:false});
 assert.equal(defaultFilters({world:'members'}).world,'all');
});
test('named presets save a complete snapshot, including resolved ammo and enemy',()=>{
 const storage=memory(),s=cleanSetup('ranged',{level:90,attack:65,defence:70,strength:80,enemy:'custom',enemyAttack:44,enemyDef:57,enemyStyle:'Slash',enemyBonus:15,size:2,potion:'ranging',prayer:'rigour',style:'rapid',items:{weapon:861,neck:1725}});
 const before=evaluateLoadout('ranged',s).dps,actualAmmo=equipped('ranged',s).items.ammo.id;
 const p=makePreset('ranged','  Training  ',s);
 assert.equal(p.name,'Training');assert.equal(p.setup.items.ammo,actualAmmo);
 writePresets(storage,[p]);assert.ok(storage.getItem(PRESET_KEY));
 s.items.weapon=841;s.level=1;
 const saved=loadPresets(storage)[0],restored=restorePreset(saved);
 assert.equal(saved.mode,'ranged');assert.equal(restored.items.weapon,861);assert.equal(restored.enemyDef,57);assert.equal(restored.potion,'ranging');assert.equal(restored.prayer,'rigour');assert.equal(evaluateLoadout('ranged',restored).dps,before);
 restored.items.neck=0;assert.equal(saved.setup.items.neck,1725);
});
test('presets permit multiple styles and reject duplicate names for a style',()=>{
 const s=cleanSetup('melee'),one=makePreset('melee','Crab',s);
 assert.throws(()=>makePreset('melee','crab',s,[one]),/already exists/);
 assert.throws(()=>makePreset('melee',' ',s),/name/);
 const two=makePreset('magic','Crab',cleanSetup('magic'),[one]);
 const storage=memory();writePresets(storage,[one,two]);assert.equal(loadPresets(storage).length,2);
 writePresets(storage,[two]);assert.deepEqual(loadPresets(storage).map(p=>p.mode),['magic']);
});
