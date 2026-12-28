import test from 'node:test';
import assert from 'node:assert/strict';
import {slotsFor,rankSlot,equipped,withGear,previewSetBonuses} from '../osrs/max-hit/loadout.mjs';
import {compareWeapon,COMPARE_DEFAULTS} from '../osrs/max-hit/weapon-comparison.mjs';

function damage(mode,setup){
  const {items}=equipped(mode,setup);
  return compareWeapon(items.weapon,mode,withGear(mode,setup,items)).dps;
}
for(const mode of Object.keys(COMPARE_DEFAULTS)){
  test(mode+' ranks every slot by the actual change after swapping',()=>{
    const setup={...COMPARE_DEFAULTS[mode],level:99,enemy:"ogress",items:{neck:1725}};
    const current=damage(mode,setup);
    for(const [slot] of slotsFor(mode)){
      const list=rankSlot(mode,setup,slot);
      if(slot==='shield' && equipped(mode,setup).items.weapon.two){
        assert.equal(list.length,0);
        continue;
      }
      assert.ok(list.length);
      let previous=Infinity;
      for(const {item,dps,delta} of list){
        assert.ok((dps??-1)<=previous);
        previous=dps??-1;
        const actual=damage(mode,{...setup,items:{...setup.items,[slot]:item.id}});
        assert.equal(dps,actual,item.name);
        assert.equal(delta,actual==null?null:actual-current);
      }
    }
  });
}
test('shield and manual bonuses remain separate',()=>{
  const setup={...COMPARE_DEFAULTS.melee,level:99,bonus:3,items:{weapon:1333,shield:12954}};
  const s=withGear('melee',setup,equipped('melee',setup).items);
  assert.equal(s.offhand,6);
  assert.equal(s.bonus,3);
  assert.equal(setup.offhand,0);
  assert.equal(rankSlot('melee',setup,'shield').find(r=>r.item.id===12954).delta,0);
  assert.ok(rankSlot('melee',setup,'shield').find(r=>!r.item.id).delta<0);
});
test('ammunition respects the weapon and tier and remembers explicit choices',()=>{
  const s={...COMPARE_DEFAULTS.ranged,level:99,items:{weapon:861,ammo:882}};
  assert.equal(equipped('ranged',s).items.ammo.name,'Bronze arrow');
  assert.equal(rankSlot('ranged',s,'ammo',{world:'all'})[0].item.name,'Amethyst arrow');
  assert.equal(rankSlot('ranged',{...s,ammoTier:'rune'},'ammo')[0].item.name,'Rune arrow');
  assert.equal(equipped('ranged',{...s,items:{weapon:9185,ammo:882}}).items.ammo.name,'Onyx bolts');
});
test('F2P and usable filters apply to armour',()=>{
 const rows=rankSlot('melee',COMPARE_DEFAULTS.melee,'body',{world:'f2p',usable:true});
 assert.ok(rows.some(r=>r.item.name==='Bronze platebody'));
 assert.ok(rows.every(r=>!r.item.members && (r.item.req.defence??1)<=1));
});

function result(mode,options={}){
  const setup={...COMPARE_DEFAULTS[mode],...options};
  const {items}=equipped(mode,setup);
  return compareWeapon(items.weapon,mode,withGear(mode,setup,items));
}
test('Gemstone Crab is the default and stale manual chance is ignored',()=>{
  for(const mode of Object.keys(COMPARE_DEFAULTS)){
    assert.equal(COMPARE_DEFAULTS[mode].enemy,'crab');
    const crab=result(mode,{chance:0});
    assert.ok(crab.chance>0 && crab.chance<1);
    assert.ok(crab.chance>result(mode,{enemy:'ogress'}).chance);
  }
  const rune=result('melee',{attack:50,items:{weapon:1333}});
  assert.equal(rune.chance,1-642/(2*(58*109+1)));
});
test('accuracy gear improves DPS without changing the max hit',()=>{
  const setup={...COMPARE_DEFAULTS.melee,enemy:'ogress',attack:45,level:60,items:{weapon:1333}};
  const base=result('melee',setup);
  const ring=result('melee',{...setup,items:{weapon:1333,ring:6735}});
  assert.equal(ring.max,base.max);
  assert.ok(ring.chance>base.chance);
  assert.ok(rankSlot('melee',setup,'ring').find(r=>r.item.id===6735).delta>0);
});
test('custom defences affect hit chance and magic uses enemy Magic',()=>{
  const a={enemy:'custom',enemyDef:1,enemyMagic:1,enemyBonus:0};
  assert.ok(result('ranged',a).chance>result('ranged',{...a,enemyDef:90}).chance);
  assert.ok(result('magic',a).chance>result('magic',{...a,enemyMagic:90}).chance);
  assert.equal(result('magic',a).chance,result('magic',{...a,enemyDef:90}).chance);
  assert.ok(result('melee',a).chance>result('melee',{...a,enemyBonus:50}).chance);
});
test('only matching elements gain damage from preset weaknesses',()=>{
  const hit=(enemy,spell)=>result('magic',{enemy,spell}).max;
  assert.ok(hit('moss','fire-blast')>hit('crab','fire-blast'));
  assert.equal(hit('moss','water-blast'),hit('crab','water-blast'));
});

import {againstEnemy,attackRolls,incomingRolls} from '../osrs/max-hit/accuracy.mjs';
test('displayed attack and defence rolls reproduce the weapon comparison',()=>{
  for(const mode of Object.keys(COMPARE_DEFAULTS)){
    const setup={...COMPARE_DEFAULTS[mode],enemy:'ogress',level:80};
    const {items}=equipped(mode,setup);
    const s=withGear(mode,setup,items);
    const current=compareWeapon(items.weapon,mode,s);
    const rolls=attackRolls(items.weapon,mode,againstEnemy(mode,s),current.style);
    assert.equal(rolls.chance,current.chance);
    assert.equal(rolls.defence,(rolls.defenceLevel+9)*(rolls.defenceBonus+64));
  }
});
test('enemy attacks use matching player defence, stance and prayer',()=>{
  const s={...COMPARE_DEFAULTS.melee,defence:60,items:{weapon:1333,shield:12954,body:1127}};
  const {items}=equipped('melee',s);
  const crab=incomingRolls(items,s,'aggressive');
  assert.equal(crab.attack,640);
  assert.equal(crab.defence,(60+8)*(64+72+23));
  assert.equal(crab.chance,640/(2*(crab.defence+1)));
  const fire=incomingRolls(items,{...s,enemy:'fire',prayer:'piety'},'defensive');
  assert.equal(fire.type,'Slash');
  assert.equal(fire.attack,(65+9)*(64+50));
  assert.equal(fire.defence,(75+8+3)*(64+80+24+1));
});
test('two-handed weapons suppress offhand defence against custom enemies',()=>{
  const s={...COMPARE_DEFAULTS.ranged,enemy:'custom',enemyStyle:'Stab',enemyAttack:75,enemyAttackBonus:30,items:{weapon:841,shield:12954}};
  const {items}=equipped('ranged',s);
  assert.ok(items.weapon.two);
  const hit=incomingRolls(items,s,'rapid');
  assert.equal(hit.attack,84*94);
  assert.equal(hit.defenceBonus,0);
  assert.equal(hit.chance,1-(hit.defence+2)/(2*(hit.attack+1)));
});

import {cleanSetup,rankControl,applyPotion} from '../osrs/max-hit/setup-controls.mjs';
import {evaluateLoadout} from '../osrs/max-hit/loadout.mjs';
import {itemStats} from '../osrs/max-hit/item-stats.mjs';

test('new and migrated setups derive bonuses from equipment only',()=>{
  const s=cleanSetup('melee',{level:70,attack:65,defence:60,bonus:100,offhand:40,set:'void',target:'slayer',multiplier:500,items:{weapon:1333,shield:12954}});
  assert.equal(s.potion,'none');
  assert.equal(s.prayer,'none');
  assert.equal(s.bonus,0);
  assert.equal(s.offhand,0);
  assert.equal(s.set,'none');
  assert.equal(s.target,'none');
  assert.equal(s.multiplier,100);
  const geared=withGear('melee',s,equipped('melee',s).items);
  assert.equal(geared.offhand,6);
  assert.equal(geared.bonus,0);
});
test('potion choice distinguishes Attack, Strength and Defence boosts',()=>{
  const base=cleanSetup('melee',{level:80,attack:70,defence:60,items:{weapon:1333}});
  const strength=applyPotion('melee',{...base,potion:'super'});
  assert.equal(strength.attackBoost,0);
  assert.equal(strength.defenceBoost,0);
  const combat=applyPotion('melee',{...base,potion:'super-combat'});
  assert.equal(combat.attackBoost,15);
  assert.equal(combat.defenceBoost,14);
  assert.equal(combat.boost,'super');
  assert.ok(evaluateLoadout('melee',{...base,potion:'super-combat'}).dps>evaluateLoadout('melee',{...base,potion:'super'}).dps);
  assert.equal(applyPotion('melee',{...base,defence:65,potion:'zamorak'}).defenceBoost,-8);
});
test('Potion and prayer ranking predictions equal actual DPS',()=>{
  for(const mode of ['melee','ranged','magic']){
   const base=cleanSetup(mode,{level:90,attack:90,defence:90,strength:90});
   const evaluate=s=>evaluateLoadout(mode,s);
   for(const key of ['potion','prayer'])for(const row of rankControl(mode,base,key,evaluate)){
    assert.equal(row.dps,evaluate({...base,[key]:row.id}).dps);
    assert.ok(row.delta===null||Number.isFinite(row.delta));
   }
  }
});
test('hover stats include known strength, attack and defence bonuses',()=>{
  const s=cleanSetup('melee',{items:{weapon:1333,shield:12954}});
  const {items}=equipped('melee',s);
  assert.deepEqual(itemStats(items.weapon).slice(0,5),[7,45,-2,0,0]);
  assert.deepEqual(itemStats(items.shield).slice(5,10),[25,24,23,-2,-3]);
  assert.equal(itemStats(items.shield)[10],6);
});

import {CATALOG,ammoChoices} from '../osrs/max-hit/weapon-comparison.mjs';
import {equipment} from '../osrs/max-hit/gear-catalog.mjs';

test('zero-bonus fast weapons and unarmed combat appear in the normal list',()=>{
 const s={...COMPARE_DEFAULTS.melee,level:99,attack:99};
 const rows=rankSlot('melee',s,'weapon',{world:'f2p'});
 for(const id of [0,23360,24219])assert.ok(rows.some(r=>r.item.id===id&&r.dps>0));
 assert.equal(rows.find(r=>r.item.id===23360).result.ticks,3);
 assert.equal(equipped('melee',{...s,items:{weapon:0}}).items.weapon.name,'Unarmed');
});
test('projectiles are ranked with the right compatibility and tier limits',()=>{
 const choices=id=>ammoChoices(CATALOG.find(w=>w.id===id)).map(a=>a.id);
 assert.deepEqual(choices(9705),[9706]); // training shortbow
 assert.ok(choices(4827).includes(4803)); // comp ogre bow, rune brutal
 assert.ok(!choices(2883).includes(4803));
 assert.ok(choices(9183).includes(9242)); // ruby bolts (e)
 assert.ok(!choices(9183).includes(9245)); // onyx bolts (e) require rune+ crossbows
 assert.ok(choices(9185).includes(21316)); // amethyst broad bolts
 assert.ok(choices(21902).includes(21944)); // diamond dragon bolts
 assert.ok(choices(34681).includes(34684)); // ascension bolts
 assert.deepEqual(choices(10148),[10145]); // black salamander fuel
 assert.ok(choices(10284).includes(21326)); // magic comp bow
 assert.ok(choices(12926).includes(11230)); // dragon darts
 assert.ok(!choices(31575).includes(11230)); // camphor blowpipe cap
 assert.ok(!choices(861).includes(22227)); // Barbarian Assault-only arrows
 const s={...COMPARE_DEFAULTS.ranged,level:99,items:{weapon:9183,ammo:9242}};
 assert.equal(equipped('ranged',s).items.ammo.name,'Ruby bolts (e)');
 assert.equal(rankSlot('ranged',s,'ammo').find(r=>r.item.id===9242).delta,0);
});
test('rat weapons are normal equipment but have no damage on the crab',()=>{
 for(const [mode,id] of [['melee',28792],['ranged',28794],['magic',28796]]){
  const s={...COMPARE_DEFAULTS[mode],level:99,attack:99,items:{weapon:id}};
  assert.ok(rankSlot(mode,s,'weapon').some(r=>r.item.id===id));
  assert.equal(evaluateLoadout(mode,s).dps,null);
  assert.ok(evaluateLoadout(mode,{...s,enemy:'rat'}).dps>0);
 }
});
test('distinct armour variants have stats and activity gear is filtered',()=>{
 const s={...COMPARE_DEFAULTS.melee,level:99,attack:99,defence:99};
 const shields=rankSlot('melee',s,'shield');
 const charged=shields.find(r=>r.item.id===11283),uncharged=shields.find(r=>r.item.id===11284);
 assert.ok(charged&&uncharged);
 assert.ok(itemStats(charged.item)[5]>itemStats(uncharged.item)[5]);
 for(const row of rankSlot('melee',s,'head'))assert.ok(!row.item.restricted);
 assert.ok(rankSlot('melee',s,'head',{restricted:true}).some(r=>r.item.restricted));
 const normal={...s,items:{head:11665,body:13072,legs:13073,hands:8842}};
 const ornament={...s,items:{head:26477,body:26469,legs:26471,hands:26467}};
 assert.equal(withGear('melee',normal,equipped('melee',normal).items).set,'void');
 assert.equal(withGear('melee',ornament,equipped('melee',ornament).items).set,'void');
 assert.ok(equipment.neck.some(r=>r[1]==='Amulet of torture (or)'));
});
test('every normal non-rat ranged weapon has a damage calculation',()=>{
 const s={...COMPARE_DEFAULTS.ranged,level:99,attack:99,enemy:'rat'};
 for(const w of CATALOG.filter(w=>!w.restricted&&w.modes.includes('ranged')))
  assert.ok(Number.isFinite(compareWeapon(w,'ranged',s).dps),w.name);
});

test('melee has no selectable ammo slot, including migrated setups',()=>{
 const s=cleanSetup('melee',{items:{weapon:1333,ammo:20235}});
 assert.equal(slotsFor('melee').length,10);
 assert.ok(slotsFor('ranged').some(([slot])=>slot==='ammo'));
 assert.ok(slotsFor('magic').some(([slot])=>slot==='ammo'));
 assert.equal(equipped('melee',s).items.ammo.id,0);
 assert.deepEqual(rankSlot('melee',s,'ammo'),[]);
 // A salamander still has its automatic fuel even without a visible ammo panel.
 assert.equal(equipped('melee',{...s,items:{weapon:10148}}).items.ammo.id,10145);
});
test('set comparisons isolate the effect without mutating the equipped loadout',()=>{
 const s=cleanSetup('ranged',{level:99,defence:99,enemy:'ogress',items:{weapon:25865}});
 const previous=JSON.stringify(s);
 const rows=previewSetBonuses('ranged',s),crystal=rows.find(r=>r.id==='crystal');
 const full={...s,items:{...s.items,head:23971,body:23975,legs:23979}};
 const {items}=equipped('ranged',full);
 const on=withGear('ranged',full,items),off=withGear('ranged',full,items,{withoutSetBonuses:true});
 assert.equal(on.crystalAccuracy,30);assert.equal(on.crystalDamage,15);
 assert.equal(off.crystalAccuracy,0);assert.equal(off.crystalDamage,0);
 const expected=compareWeapon(items.weapon,'ranged',on).dps-compareWeapon(items.weapon,'ranged',off).dps;
 assert.ok(expected>0);assert.equal(crystal.passiveDelta,expected);
 assert.equal(crystal.loadoutDelta,evaluateLoadout('ranged',full).dps-evaluateLoadout('ranged',s).dps);
 assert.equal(rows.find(r=>r.id==='eclipse').passiveDelta,null);
 assert.equal(JSON.stringify(s),previous);
});
test('crystal individual pieces contribute the correct fractions only with crystal weapons',()=>{
 const s=cleanSetup('ranged',{level:99,defence:99,enemy:'ogress',items:{weapon:25865,body:23975}});
 const {items}=equipped('ranged',s),on=withGear('ranged',s,items),off=withGear('ranged',s,items,{withoutSetBonuses:true});
 assert.equal(on.crystalAccuracy,15);assert.equal(on.crystalDamage,7.5);
 const a=compareWeapon(items.weapon,'ranged',on),b=compareWeapon(items.weapon,'ranged',off);
 assert.equal(a.max,Math.floor(b.max*107.5/100));assert.ok(a.chance>b.chance);
 const ordinary={...s,items:{...s.items,weapon:861}},i=equipped('ranged',ordinary).items;
 assert.equal(compareWeapon(i.weapon,'ranged',withGear('ranged',ordinary,i)).dps,compareWeapon(i.weapon,'ranged',withGear('ranged',ordinary,i,{withoutSetBonuses:true})).dps);
});
test('regular Void mage provides accuracy and elite Void adds damage',()=>{
 const s=cleanSetup('magic',{level:99,enemy:'ogress',items:{weapon:1387,head:11663,body:8839,legs:8840,hands:8842}});
 const {items}=equipped('magic',s),on=withGear('magic',s,items),off=withGear('magic',s,items,{withoutSetBonuses:true});
 assert.equal(on.voidAccuracy,true);assert.equal(on.void,false);
 const a=compareWeapon(items.weapon,'magic',on),b=compareWeapon(items.weapon,'magic',off);
 assert.equal(a.max,b.max);assert.ok(a.chance>b.chance);
 const elite={...s,items:{...s.items,body:13072,legs:13073}};
 assert.equal(withGear('magic',elite,equipped('magic',elite).items).void,true);
});
