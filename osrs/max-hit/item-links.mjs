// Use the Wiki's ID-based lookup so charged, poisoned and ornamented variants
// resolve to the right article, rather than guessing a title from the display name.
export function itemWikiUrl(item){
 if(!Number.isInteger(item?.id)||item.id<=0)return null;
 const url=new URL('https://oldschool.runescape.wiki/w/Special:Lookup');
 url.searchParams.set('type','item');
 url.searchParams.set('id',String(item.id));
 const name=item.baseName??item.name;
 if(name)url.searchParams.set('name',name.replaceAll(' ','_'));
 return url.href;
}
