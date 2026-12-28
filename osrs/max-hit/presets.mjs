import {MODES} from './max-hit-model.mjs?v=12';
import {cleanSetup} from './setup-controls.mjs?v=12';
import {equipped} from './loadout.mjs?v=12';

export const PRESET_KEY='osrs-max-hit-presets-v1';
// Built-in training loadouts never enter the user's saved-preset storage.
const shared={cape:6570,neck:6585,hands:7462,feet:11840,ring:11773,shield:12954};
const budgetArmour={head:10828,body:10551,legs:0};
const crabPreset=(id,name,items,currentHp=80)=>({
 id:'builtin:crab:'+id,name,mode:'melee',
 setup:{level:80,attack:80,defence:80,maxHp:80,currentHp,hpConfigured:true,enemy:'crab',potion:'none',prayer:'none',style:'best',items:{...shared,...items}}
});
export const BUILTIN_PRESETS=[
 crabPreset('scimitar','Dragon scimitar',{...budgetArmour,weapon:4587}),
 crabPreset('whip','Abyssal whip',{...budgetArmour,weapon:4151}),
 crabPreset('dagger','Abyssal dagger',{...budgetArmour,weapon:13265}),
 crabPreset('axe','Zombie axe',{...budgetArmour,weapon:28810}),
 crabPreset('dharok',"Full Dharok's (1 HP)",{head:4716,body:4720,legs:4722,weapon:4718,shield:0},1),
 crabPreset('obsidian','Full Obsidian',{head:21298,body:21301,legs:21304,weapon:6523,neck:11128}),
 crabPreset('bludgeon','Abyssal bludgeon',{...budgetArmour,weapon:13263,shield:0}),
 crabPreset('blood','Full Blood Moon',{head:29028,body:29022,legs:29025,weapon:28997,shield:0})
];
// Availability always starts at All; optional filters may still be remembered.
export function defaultFilters(previous={}){
 return {world:'all',usable:previous?.usable===true,restricted:previous?.restricted===true};
}
export function loadPresets(storage){
 const value=JSON.parse(storage.getItem(PRESET_KEY)||'[]');
 if(!Array.isArray(value))return [];
 return value.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&MODES.includes(p.mode)&&p.setup&&typeof p.setup==='object');
}
export function writePresets(storage,presets){
 storage.setItem(PRESET_KEY,JSON.stringify(presets));
}
export function makePreset(mode,name,setup,presets=[]){
 name=String(name??'').trim();
 if(!MODES.includes(mode)||!name||name.length>60)throw Error('Enter a preset name (1–60 characters).');
 const id=mode+':'+name.toLowerCase();
 if(presets.some(p=>p.id===id))throw Error('A '+mode+' preset with that name already exists. Choose another name.');
 const current=cleanSetup(mode,setup);
 // Save resolved equipment, including automatically chosen ammunition, not only manual selections.
 current.items=Object.fromEntries(Object.entries(equipped(mode,current).items).map(([slot,item])=>[slot,item.id]));
 return {id,name,mode,setup:JSON.parse(JSON.stringify(current))};
}
export function restorePreset(preset){
 if(!preset||!MODES.includes(preset.mode))throw Error('Invalid preset.');
 return cleanSetup(preset.mode,JSON.parse(JSON.stringify(preset.setup)));
}
