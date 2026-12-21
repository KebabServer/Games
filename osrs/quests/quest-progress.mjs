import {norm} from './quest-model.mjs?v=1';
export const COMPLETION_KEY='kebabserver-osrs:completed-quests-v1';
export function createCompletionTracker(storage){
 let completed=new Set();
 function reload(){try{const raw=storage.getItem(COMPLETION_KEY);if(raw!==null){const list=JSON.parse(raw);if(Array.isArray(list))completed=new Set(list.filter(x=>typeof x==='string'));}else completed.clear();}catch{}return completed;}
 reload();
 return {
  has:name=>completed.has(norm(name)),
  count:rows=>rows.filter(q=>completed.has(norm(q.name))).length,
  reload,
  set(name,checked){
    // Read latest storage to retain changes from another tab.
    reload();const id=norm(name);if(checked)completed.add(id);else completed.delete(id);
    try{storage.setItem(COMPLETION_KEY,JSON.stringify([...completed]));return true;}catch{return false;}
  }
 };
}
