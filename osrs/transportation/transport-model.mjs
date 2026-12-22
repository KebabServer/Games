export const ICONS = {
  standard:'✨', ancient:'❄️', lunar:'🌙', arceuus:'📖', home:'🏠', minigame:'🎮',
  jewellery:'💍', tablet:'🪨', scroll:'📜', cape:'🧥', diary:'📗', item:'🎒',
  fairy:'🧚', spirit:'🌳', glider:'🪂', carpet:'🧶', balloon:'🎈', eagle:'🦅',
  charter:'🚢', ship:'⛴️', boat:'🚣', canoe:'🛶', cart:'🚃', obelisk:'🔺',
  lever:'🔧', quetzal:'🦜', mush:'🍄', sailing:'⚓', portal:'🌀', poh:'🏡',
  skavid:'⛰️', shortcut:'🪜', passage:'🚪', respawn:'♻️'
};
export const QUICK_FILTERS = [
  {label:'Fairy rings', icon:'🧚', ids:['fairy']},
  {label:'Spirit trees', icon:'🌳', ids:['spirit']},
  {label:'Spells', icon:'✨', ids:['standard','ancient','lunar','arceuus','home','minigame']},
  {label:'Teleport items', icon:'💍', ids:['jewellery','tablet','scroll','cape','diary','item']},
  {label:'Boats', icon:'🚢', ids:['charter','ship','boat','canoe']},
  {label:'Sailing', icon:'⚓', ids:['sailing']},
  {label:'Air travel', icon:'🦅', ids:['glider','carpet','balloon','eagle','quetzal']},
  {label:'Shortcuts', icon:'🪜', ids:['shortcut','passage']},
  {label:'Other', icon:'🌀', ids:['cart','obelisk','lever','mush','portal','poh','skavid','respawn']}
];
export const DEFAULT_IDS = ['fairy','spirit',...QUICK_FILTERS.find(g=>g.label==='Spells').ids];
export const SKILLS = ['Magic','Agility','Woodcutting','Sailing','Firemaking','Farming','Construction','Strength','Ranged','Thieving','Fishing','Herblore','Cooking','Crafting','Hunter','Combat'];
const skillsByLower = new Map(SKILLS.map(s=>[s.toLowerCase(),s]));
const NETWORKS = new Set(['fairy','spirit','glider','quetzal','mush','obelisk','sailing']);
export const pointKey = p => p?.join(',') || '';
export const equalPoint = (a,b) => !!a && !!b && pointKey(a)===pointKey(b);
export const latLng = p => [p[1]+.5,p[0]+.5];
export function decode(rows,start=0) {
  return rows.map((r,i)=>({
    id:start+i,cat:r[0],name:r[1],from:r[2],to:r[3],access:r[4],skills:r[5],
    items:r[6],quests:r[7],action:r[8],note:r[9],source:r[10],approx:r[11],
    search:r.slice(0,10).filter(Boolean).join(' ').toLowerCase()
  }));
}
export function parseLevels(raw) {
  const levels={};
  for(const skill of SKILLS) {
    const rawValue=raw?.[skill];
    if(rawValue===null||rawValue===undefined||rawValue==='')continue;
    const n=Number(rawValue);
    if(Number.isInteger(n)&&n>=1&&n<=(skill==='Combat'?126:99))levels[skill]=n;
  }
  return levels;
}
export function listedRequirements(text='') {
  const requirements=[];
  for(const match of String(text).matchAll(/\b(\d{1,3})\s+([A-Za-z]+)\b/g)) {
    const skill=skillsByLower.get(match[2].toLowerCase());
    if(skill)requirements.push([skill,Number(match[1])]);
  }
  return requirements;
}
export function meetsLevels(record,levels) {
  return listedRequirements(record.skills).every(([skill,required])=>levels[skill]===undefined||levels[skill]>=required);
}
export function filterRoutes(records,{enabled,membership='all',query='',levels={},levelFilter=false,categoryById}) {
  const tokens=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return records.filter(r=>enabled.has(r.cat)&&(membership==='all'||r.access===membership)&&
    (!levelFilter||meetsLevels(r,levels))&&tokens.every(t=>r.search.includes(t)||categoryById.get(r.cat)?.name.toLowerCase().includes(t)));
}
export function buildPoints(records) {
  const byPoint=new Map();
  for(const r of records)for(const [kind,p] of [['Origin',r.from],['Destination',r.to]]) {
    if(!p)continue;
    const key=pointKey(p);
    if(!byPoint.has(key))byPoint.set(key,{p,options:new Map()});
    const entry=byPoint.get(key);
    if(!entry.options.has(r.id))entry.options.set(r.id,{r,kind});
  }
  return [...byPoint.values()].map(({p,options})=>({p,options:[...options.values()]}));
}
export function zoomThreshold(cat) {return cat==='passage'?2:cat==='shortcut'?0:-Infinity;}
export function detailLabel(zoom) {return zoom<0?'World overview':zoom<2?'Regional view':'Local detail';}
export function visibleOptions(entry,{zoom,showAll=false,searching=false,selectedId=null}) {
  return entry.options.filter(o=>showAll||searching||o.r.id===selectedId||zoom>=zoomThreshold(o.r.cat));
}
export function clusterLocations(entries,project,zoom) {
  const grid=zoom<0?66:zoom<2?42:28,groups=new Map();
  for(const e of entries) {
    const {x,y}=project(e.p);
    const key=Math.floor(x/grid)+','+Math.floor(y/grid);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  }
  return [...groups.values()].map(entries=>{
    const opts=entries.flatMap(e=>e.options.map(o=>({...o,p:e.p})));
    const options=[...new Map(opts.map(o=>[o.r.id,o])).values()];
    const categoryIds=[...new Set(options.map(o=>o.r.cat))];
    const center=[entries.reduce((sum,e)=>sum+e.p[1]+.5,0)/entries.length,entries.reduce((sum,e)=>sum+e.p[0]+.5,0)/entries.length];
    return {entries,options,categoryIds,center,locationCount:entries.length};
  });
}
export function connectedRoutes(selected,point,records,highlight=true) {
  if(!selected)return {ids:new Set(),edges:[],network:false};
  const ids=new Set([selected.id]),edges=[];
  const network=highlight&&NETWORKS.has(selected.cat);
  const seen=new Set();
  function edge(r){
    if(!r.from||!r.to||equalPoint(r.from,r.to))return;
    const key=[pointKey(r.from),pointKey(r.to)].sort().join('|');
    if(!seen.has(key)){seen.add(key);edges.push({from:r.from,to:r.to});}
  }
  edge(selected);
  if(!highlight)return {ids,edges,network:false};
  for(const r of records)if(r.cat===selected.cat) {
    if(network||equalPoint(r.from,point)||equalPoint(r.to,point)) {
      ids.add(r.id);
      if(!network)edge(r);
    }
  }
  return {ids,edges,network};
}
