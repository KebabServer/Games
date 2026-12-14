// Copy exact GE item names and retain the selection across table redraws.
export async function copyItemName(name,clipboard=globalThis.navigator?.clipboard,doc=globalThis.document){
 try{if(clipboard?.writeText){await clipboard.writeText(name);return true;}}catch{}
 if(!doc?.body)return false;
 const previous=doc.activeElement;
 const field=doc.createElement('textarea');field.value=name;field.setAttribute('readonly','');field.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';
 doc.body.append(field);
 try{field.focus();field.select();field.setSelectionRange(0,name.length);return doc.execCommand('copy')===true;}catch{return false;}finally{field.remove();previous?.focus?.({preventScroll:true});}
}
export function createItemSelection(body,status,copy=copyItemName){
 let selected=null,attempt=0;
 function mark(row,key){row.dataset.itemKey=String(key);row.classList.toggle('selected-item',selected===String(key));}
 function button(row,key,name){
  mark(row,key);
  const b=document.createElement('button');b.type='button';b.className='item-copy';b.textContent=name;b.title='Copy '+name+' to clipboard';b.setAttribute('aria-label','Copy '+name+' to clipboard');
  b.addEventListener('click',async()=>{
   selected=String(key);const current=++attempt;
   for(const tr of body.querySelectorAll('tr[data-item-key]'))mark(tr,tr.dataset.itemKey);
   status.textContent='Copying '+name+'…';
   let ok=false;try{ok=await copy(name);}catch{}
   if(current===attempt)status.textContent=ok?'Copied: '+name:'Copy unavailable: '+name;
  });
  return b;
 }
 return {button,mark};
}
