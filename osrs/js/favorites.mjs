// Browser-local watchlist, independent of temporary GE cooldowns.
export const FAVORITES_KEY='kebabserver-ge:favorites-v1';
export function decodeFavorites(raw){
 try{const values=JSON.parse(raw);return new Set(Array.isArray(values)?values.map(String).filter(id=>/^\d+$/.test(id)):[]);}catch{return new Set();}
}
export function createFavorites(storage){
 let ids=new Set(),persistent=Boolean(storage);
 function reload(){if(!persistent)return;try{ids=decodeFavorites(storage.getItem(FAVORITES_KEY));}catch{persistent=false;}}
 function save(){if(!persistent)return;try{storage.setItem(FAVORITES_KEY,JSON.stringify([...ids]));}catch{persistent=false;}}
 reload();
 return {
  get persistent(){return persistent;},
  has(id){return ids.has(String(id));},
  count(){return ids.size;},
  set(id,enabled){reload();const key=String(id);if(!/^\d+$/.test(key))return;if(enabled)ids.add(key);else ids.delete(key);save();},
  sync:reload
 };
}
export function filterFavorites(rows,favorites,only=false){return only?rows.filter(r=>favorites.has(r.id)):rows;}
