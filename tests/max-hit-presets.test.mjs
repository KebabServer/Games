import test from 'node:test';
import assert from 'node:assert/strict';
import {PRESET_KEY,BUILTIN_PRESETS,defaultFilters,makePreset,loadPresets,writePresets,restorePreset} from '../osrs/max-hit/presets.mjs';
import {cleanSetup} from '../osrs/max-hit/setup-controls.mjs';
import {evaluateLoadout,equipped,currentSetBonus,previewSetBonuses} from '../osrs/max-hit/loadout.mjs';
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

test('eight Crab training presets resolve to the requested gear and shared player stats',()=>{
 const ids=[4587,4151,13265,28810,4718,6523,13263,28997];
 assert.equal(BUILTIN_PRESETS.length,8);
 assert.equal(new Set(BUILTIN_PRESETS.map(p=>p.id)).size,8);
 for(const [index,preset] of BUILTIN_PRESETS.entries()){
  const s=restorePreset(preset),{items}=equipped('melee',s);
  assert.deepEqual([s.attack,s.level,s.defence,s.maxHp],[80,80,80,80]);
  assert.equal(s.currentHp,index===4?1:80);
  assert.equal(s.enemy,'crab');assert.equal(s.prayer,'none');assert.equal(s.potion,'none');
  assert.equal(items.weapon.id,ids[index]);
  assert.equal(items.shield.id,items.weapon.two?0:12954);
  assert.equal(items.neck.id,index===5?11128:6585);
  for(const [slot,id] of Object.entries(preset.setup.items))assert.equal(items[slot].id,id);
  assert.ok(evaluateLoadout('melee',s).dps>0);
  s.items.weapon=0;assert.equal(preset.setup.items.weapon,ids[index]);
 }
 const storage=memory();assert.deepEqual(loadPresets(storage),[]);
});
test('training set effects change calculations and require matching equipment',()=>{
 const [dharok,obsidian,blood]=[4,5,7].map(i=>restorePreset(BUILTIN_PRESETS[i]));
 const evaluate=s=>evaluateLoadout('melee',s);
 const full=evaluate(dharok),healthy=evaluate({...dharok,currentHp:80});
 assert.ok(full.dps>healthy.dps);assert.equal(full.max,47);
 const missing={...dharok,items:{...dharok.items,head:0}};
 assert.equal(evaluate(missing).dps,evaluate({...missing,currentHp:80}).dps);
 assert.deepEqual([cleanSetup('melee',{maxHp:99,currentHp:1}).currentHp,restorePreset(BUILTIN_PRESETS[4]).currentHp],[99,1]);
 assert.ok(currentSetBonus('melee',obsidian).delta>0);
 const noArmour={...obsidian,items:{...obsidian.items,head:0}};
 assert.equal(currentSetBonus('melee',noArmour).effects.length,1);
 assert.ok(currentSetBonus('melee',noArmour).delta>0);
 const noNeck={...obsidian,items:{...obsidian.items,neck:0}};
 assert.equal(currentSetBonus('melee',noNeck).effects.length,1);
 const r=evaluate(blood);
 assert.ok(Math.abs(r.ticks-(4-r.chance*.33-r.chance*r.chance*.33*.67))<1e-10);
 assert.equal(evaluate({...blood,items:{...blood.items,head:0}}).ticks,4);
 for(const id of ['dharok','obsidian','blood']){
  const preview=previewSetBonuses('melee',dharok).find(row=>row.id===id);
  assert.equal(preview.modeled,true);assert.ok(preview.passiveDelta>0);
 }
});
