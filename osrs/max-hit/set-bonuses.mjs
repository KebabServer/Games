// OSRS Wiki, Passive effect and individual set pages; values are extra effects beyond item stats.
const armour=(head,body,legs)=>({head,body,legs});
const voidGear=(head,elite)=>({...armour(head,elite?13072:8839,elite?13073:8840),hands:8842});
const row=(id,name,description,gear,modeled=false,extra={})=>({id,name,description,gear,modeled,...extra});
export const SET_BONUSES={
 melee:[
  row('void','Void melee','Raises effective melee Attack and Strength by 10%. Elite armour has the same combat effect.',voidGear(11665,false),true),
  row('obsidian','Obsidian','Full armour with an obsidian melee weapon: +10% accuracy and base damage. Berserker necklace separately adds 20% to damage rolls.',{...armour(21298,21301,21304),weapon:6523,neck:11128},true),
  row('inquisitor','Inquisitor’s','Crush attacks: helm +0.5%, body +1%, legs +1% to accuracy and damage (2.5% combined).',armour(24419,24420,24421)),
  row('dharok','Dharok’s','Full armour and greataxe: damage increases with lost Hitpoints, by (missing HP × max HP) / 100 percent.',{...armour(4716,4720,4722),weapon:4718},true),
  row('blood','Blood Moon','With dual macuahuitl, each successful hit has a 33% chance to shorten the attack cycle by one tick; 55.11% if both hits land.',{...armour(29028,29022,29025),weapon:28997},true),
  row('guthan','Guthan’s','Full set and warspear: 25% chance on a successful attack to heal for the damage dealt; no direct DPS bonus.',{...armour(4724,4728,4730),weapon:4726}),
  row('verac','Verac’s','Full armour and flail: 25% chance of a guaranteed hit through defence and protection prayers, with 1 extra damage against monsters.',{...armour(4753,4757,4759),weapon:4755}),
  row('justiciar','Justiciar','Full armour reduces eligible incoming PvM damage by matching defence bonus / 30 percent (minimum 1 damage prevented). No outgoing DPS bonus.',armour(22326,22327,22328)),
  row('blue','Blue Moon','With the spear, after a binding spell there is a 20% chance the next melee attack ignores action delay.',{...armour(29019,29013,29016),weapon:28988}),
 ],
 ranged:[
  row('void','Void ranged','Raises effective Ranged accuracy and damage by 10%.',voidGear(11664,false),true),
  row('elite','Elite Void ranged','+10% effective Ranged accuracy and +12.5% effective Ranged damage.',voidGear(11664,true),true),
  row('crystal','Crystal armour','With Crystal bow or Bow of Faerdhinen: helm +5% accuracy / +2.5% damage; body +15% / +7.5%; legs +10% / +5%. Total +30% / +15%.',armour(23971,23975,23979),true,{fallbackWeapon:23983}),
  row('eclipse','Eclipse Moon','Full armour with Eclipse atlatl: 20% chance per successful hit to burn an eligible enemy for up to 10 damage over 24 seconds.',{...armour(29010,29004,29007),weapon:29000}),
  row('karil','Karil’s','Full armour and crossbow can drain Agility; the Amulet of the damned adds a 25% chance of an additional hit.',{...armour(4732,4736,4738),weapon:4734}),
 ],
 magic:[
  row('void','Void mage','+45% effective Magic accuracy; no additional damage.',voidGear(11663,false),true),
  row('elite','Elite Void mage','+45% effective Magic accuracy and +5% magic damage.',voidGear(11663,true),true),
  row('virtus','Virtus robes','Each piece adds 3 percentage points of magic damage exclusively to Ancient Magicks (9 extra points for all three; normal item damage is separate).',armour(26241,26243,26245),true),
  row('ahrim','Ahrim’s','Full set and staff can lower enemy Strength. With Amulet of the damned, spells have a 25% chance to deal 30% more damage.',{...armour(4856,4868,4874),weapon:4710}),
  row('blue','Blue Moon','Binding spell followed by an attack with the full set and spear: 20% chance to ignore melee action delay; no direct spell damage bonus.',{...armour(29019,29013,29016),weapon:28988}),
 ]
};
export const baseName=item=>(item?.baseName??item?.name??'').replace(/ \(or\)$/i,'').toLowerCase();
export const crystalBow=w=>/crystal bow|faerdhinen/i.test(w?.name??'')&&!/basic|attuned|perfected/i.test(w?.name??'');
export function crystalBonuses(items){
 // Only active, non-activity crystal armour contributes, including recoloured variants.
 const parts=[['head','helm',5],['body','body',15],['legs','legs',10]];
 const accuracy=parts.reduce((sum,[slot,name,pct])=>sum+(items[slot]?.version==='Active'&&baseName(items[slot]).startsWith('crystal '+name)&&!items[slot].restricted?pct:0),0);
 return {accuracy,damage:accuracy/2};
}

export function meleeSetEffects(items){
 const w=baseName(items.weapon).replace(/ \(t\)$/,'');
 const obsidianWeapon=/^(toktz-xil-ak|tzhaar-ket-om|tzhaar-ket-em|toktz-xil-ek)$/.test(w);
 const worn=(slot,name)=>baseName(items[slot])===name&&!['0','Broken'].includes(items[slot]?.version);
 const full=(head,body,legs)=>worn('head',head)&&worn('body',body)&&worn('legs',legs);
 return {
  obsidian:obsidianWeapon&&full('obsidian helmet','obsidian platebody','obsidian platelegs'),
  berserkerNecklace:obsidianWeapon&&baseName(items.neck)==='berserker necklace',
  dharok:w==="dharok's greataxe"&&full("dharok's helm","dharok's platebody","dharok's platelegs"),
  bloodMoon:w==='dual macuahuitl'&&full('blood moon helm','blood moon chestplate','blood moon tassets')
 };
}
