import {MODES} from './max-hit-model.mjs?v=9';
import {cleanSetup} from './setup-controls.mjs?v=9';
import {equipped} from './loadout.mjs?v=9';

export const PRESET_KEY='osrs-max-hit-presets-v1';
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
