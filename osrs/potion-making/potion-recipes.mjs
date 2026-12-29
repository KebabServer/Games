// OSRS Wiki Herblore and item creation tables; one mix per recipe.
// Only GE-purchasable materials are supported; untradeable recipes excluded.
const standard = [
 ['Attack potion',3,25,'Guam leaf','Guam','Eye of newt'],
 ['Antipoison',5,37.5,'Marrentill','Marrentill','Unicorn horn dust'],
 ['Strength potion',12,50,'Tarromin','Tarromin','Limpwurt root'],
 ['Compost potion',22,60,'Harralander','Harralander','Volcanic ash'],
 ['Restore potion',22,62.5,'Harralander','Harralander',"Red spiders' eggs"],
 ['Energy potion',26,67.5,'Harralander','Harralander','Chocolate dust'],
 ['Defence potion',30,75,'Ranarr weed','Ranarr','White berries'],
 ['Agility potion',34,80,'Toadflax','Toadflax',"Toad's legs"],
 ['Combat potion',36,84,'Harralander','Harralander','Goat horn dust'],
 ['Prayer potion',38,87.5,'Ranarr weed','Ranarr','Snape grass'],
 ['Super attack',45,100,'Irit leaf','Irit','Eye of newt'],
 ['Superantipoison',48,106.25,'Irit leaf','Irit','Unicorn horn dust'],
 ['Fishing potion',50,112.5,'Avantoe','Avantoe','Snape grass'],
 ['Super energy',52,117.5,'Avantoe','Avantoe','Mort myre fungus'],
 ['Hunter potion',53,120,'Avantoe','Avantoe','Kebbit teeth dust'],
 ['Goading potion',54,132,'Harralander','Harralander','Aldarium'],
 ['Super strength',55,125,'Kwuarm','Kwuarm','Limpwurt root'],
 ['Prayer regeneration potion',58,132,'Huasca','Huasca','Aldarium'],
 ['Weapon poison',60,137.5,'Kwuarm','Kwuarm','Dragon scale dust',0],
 ['Super fishing potion',62,140.5,'Pillar coral','Pillar','Haddock eye'],
 ['Super restore',63,142.5,'Snapdragon','Snapdragon',"Red spiders' eggs"],
 ['Super defence',66,150,'Cadantine','Cadantine','White berries'],
 ['Super hunter potion',67,154,'Pillar coral','Pillar','Crab paste'],
 ['Antifire potion',69,157.5,'Lantadyme','Lantadyme','Dragon scale dust'],
 ['Ranging potion',72,162.5,'Dwarf weed','Dwarf weed','Wine of zamorak'],
 ['Magic potion',76,172.5,'Lantadyme','Lantadyme','Potato cactus'],
 ['Zamorak brew',78,175,'Torstol','Torstol','Jangerberries'],
 ['Bastion potion',80,155,'Cadantine','Cadantine blood','Wine of zamorak',3,'Vial of blood'],
 ['Battlemage potion',80,155,'Cadantine','Cadantine blood','Potato cactus',3,'Vial of blood'],
 ['Saradomin brew',81,180,'Toadflax','Toadflax','Crushed nest'],
 ['Ancient brew',85,190,'Dwarf weed','Dwarf weed','Nihil dust'],
 ['Menaphite remedy',88,200,'Dwarf weed','Dwarf weed','Lily of the Sands'],
 ['Armadyl brew',89,205,'Umbral coral','Umbral','Rainbow crab paste'],
];
const pair=(name,count=1)=>({name,count});
const recipes=[];
const make=(name,level,xp,method,inputs,doses=3,extra={})=>({id:name+'|'+method+'|'+(extra.variant||''),name,level,xp,method,inputs,doses,...extra});
const basics=new Map();
for(const [name,level,xp,herb,base,secondary,doses=3,vial='Vial of water'] of standard){
 const unf=base+' potion (unf)';
 recipes.push(make(name,level,xp,'finish',[pair(unf),pair(secondary)],doses));
 recipes.push(make(name,level,xp,'full',[pair(herb),pair(vial),pair(secondary)],doses));
 if(!basics.has(unf)||basics.get(unf).level>level)basics.set(unf,{level,herb,vial});
}
for(const [name,{level,herb,vial}] of basics)recipes.push(make(name,level,0,'unfinished',[pair(herb),pair(vial)],0));
for(const [name,level,xp,herb,secondary,doses] of [
 ['Antidote+',68,155,'Toadflax','Yew roots',4],
 ['Antidote++',79,177.5,'Irit leaf','Magic roots',4],
 ['Weapon poison(+)',73,190,'Cactus spine',"Red spiders' eggs",0],
]) recipes.push(make(name,level,xp,'full',[pair('Coconut milk'),pair(herb),pair(secondary)],doses));
const upgrade=(name,level,xp,inputs,variant='')=>recipes.push(make(name,level,xp,'upgrade',inputs,4,{variant}));
upgrade('Stamina potion',77,102,[pair('Super energy(4)'),pair('Amylase crystal',4)]);
upgrade('Extended antifire',84,110,[pair('Antifire potion(4)'),pair('Lava scale shard',4)]);
upgrade('Anti-venom',87,120,[pair('Antidote++(4)'),pair("Zulrah's scales",20)]);
upgrade('Super combat potion',90,150,[pair('Super attack(4)'),pair('Super strength(4)'),pair('Super defence(4)'),pair('Torstol')]);
upgrade('Forgotten brew',91,145,[pair('Ancient brew(4)'),pair('Ancient essence',80)]);
upgrade('Super antifire potion',92,130,[pair('Antifire potion(4)'),pair('Crushed superior dragon bones')]);
upgrade('Anti-venom+',94,125,[pair('Anti-venom(4)'),pair('Torstol')],'With herb');
upgrade('Anti-venom+',94,125,[pair('Anti-venom(4)'),pair('Torstol potion (unf)')],'With unfinished');
upgrade('Extended anti-venom+',94,80,[pair('Anti-venom+(4)'),pair('Araxyte venom sac',4)]);
upgrade('Extended super antifire',98,160,[pair('Super antifire potion(4)'),pair('Lava scale shard',4)],'From super antifire');
upgrade('Extended super antifire',98,180,[pair('Extended antifire(4)'),pair('Crushed superior dragon bones')],'From extended antifire');
export const RECIPES=Object.freeze(recipes);
export const METHODS={finish:'Buy unfinished',full:'From ingredients',unfinished:'Make unfinished',upgrade:'Upgrade'};
