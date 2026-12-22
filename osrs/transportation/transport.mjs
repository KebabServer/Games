import {ICONS,QUICK_FILTERS,DEFAULT_IDS,SKILLS,pointKey,equalPoint,latLng,decode,parseLevels,filterRoutes,buildPoints,detailLabel,visibleOptions,clusterLocations,connectedRoutes,zoomThreshold} from './transport-model.mjs?v=2';

const $ = id=>document.getElementById(id);
const element = (tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const btn = (text,fn)=>{const b=element('button',text);b.type='button';b.addEventListener('click',fn);return b};
const link = (text,url)=>{const a=element('a',text,'link-button');a.href=url;a.target='_blank';a.rel='noopener';return a};
const format=n=>n.toLocaleString('en-US');
const MAX_PAGE=60;
const PROFILE_KEY='osrs-transport-profile-v2';
const accessName={free:'F2P',members:'Members',check:'Access unverified'};
let categories=[],categoryById=new Map(),records=[],filtered=[],points=[],enabled=new Set(),membership='all',page=0;
let selected=null,selectedPoint=null,nearby=null,plane=0,localLoaded=false,localPromise=null;
let map=null,tiles=null,markers=null,lines=null,redrawRequest=0,tileLoaded=false,mapCount=0,hiddenCount=0;
let sidebarOpen=true,sidebarTab='directory',showAllZoom=false,highlightNetwork=true,worldMode=false;
let levels={},levelFilter=false,profileSaved=true;

function icon(cat,symbol){
  const c=typeof cat==='string'?categoryById.get(cat):cat;
  const e=element('span',symbol||ICONS[c?.id]||'🌀','category-icon');
  e.setAttribute('aria-hidden','true');e.style.setProperty('--category-color',c?.color||'#b9c9d6');return e;
}
function wikiUrl(c){
  const [page,...anchor]=c.wiki.replace(/ /g,'_').split('#');
  return 'https://oldschool.runescape.wiki/w/'+encodeURIComponent(page)+(anchor.length?'#'+encodeURIComponent(anchor.join('#')):'');
}
function routeTag(c,r){
  const t=element('span',null,'route-tag');t.append(icon(c),document.createTextNode(c.name+' · '+(accessName[r.access]||accessName.check)));return t;
}
function coordLabel(p){return p?p[0]+', '+p[1]+' · floor '+p[2]:'Variable / not fixed'}
function pressState(ids){const on=ids.filter(id=>enabled.has(id)).length;return !on?'false':on===ids.length?'true':'mixed'}
function updateButtons(){
  document.querySelectorAll('[data-access]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.access===membership)));
  document.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(enabled.has(b.dataset.category))));
  document.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',pressState(categories.filter(c=>c.group===b.dataset.group).map(c=>c.id))));
  document.querySelectorAll('[data-quick]').forEach(b=>b.setAttribute('aria-pressed',pressState(QUICK_FILTERS[Number(b.dataset.quick)].ids)));
  document.querySelectorAll('[data-plane]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.plane)===plane)));
  $('zoom-detail').setAttribute('aria-pressed',String(showAllZoom));
}
function setLayers(ids){enabled=new Set(ids);updateButtons();applyFilters();loadLocalIfNeeded()}
function toggleLayers(ids){const off=ids.every(id=>enabled.has(id));ids.forEach(id=>off?enabled.delete(id):enabled.add(id));updateButtons();applyFilters();loadLocalIfNeeded()}
function defaults(){setLayers(DEFAULT_IDS)}
function buildFilters(){
  $('quick-filters').replaceChildren();
  QUICK_FILTERS.forEach((g,i)=>{
    const b=btn('',()=>toggleLayers(g.ids));b.dataset.quick=i;b.title=g.ids.map(id=>categoryById.get(id)?.name||id).join(', ');
    b.append(icon(g.ids[0],g.icon),document.createTextNode(g.label));$('quick-filters').append(b);
  });
  const groups=[...new Set(categories.map(c=>c.group))];
  $('group-buttons').replaceChildren();$('category-buttons').replaceChildren();
  for(const g of groups){
    const list=categories.filter(c=>c.group===g);
    const groupButton=btn(g,()=>toggleLayers(list.map(c=>c.id)));groupButton.dataset.group=g;$('group-buttons').append(groupButton);
    const section=element('div',null,'category-group');section.append(element('h3',g));
    for(const c of list){
      const b=btn('',()=>toggleLayers([c.id]));b.dataset.category=c.id;b.title=c.description;b.append(icon(c),document.createTextNode(c.name));section.append(b);
    }
    $('category-buttons').append(section);
  }
}
async function fetchJSON(path){const res=await fetch(path+'?v=1');if(!res.ok)throw Error(path+': HTTP '+res.status);return res.json()}
async function loadLocalIfNeeded(){
  if(localLoaded||!categories.some(c=>c.group==='Local travel'&&enabled.has(c.id)))return;
  if(localPromise)return localPromise;
  $('local-status').textContent='Loading additional local route data…';
  localPromise=(async()=>{
    try {
      const parts=await Promise.all([1,2,3,4,5].map(i=>fetchJSON('local-'+i+'.json')));
      const list=parts.flat();records.push(...decode(list,records.length));localLoaded=true;
      $('local-status').textContent=format(list.length)+' local routes loaded. Shortcuts appear at regional zoom; passages at local zoom.';
      applyFilters();
    } catch(e) {$('local-status').textContent='Local routes could not be loaded. Toggle a local category to retry.';console.error(e)}
    finally{localPromise=null}
  })();
  return localPromise;
}
function restoreProfile(){
  try {const saved=JSON.parse(localStorage.getItem(PROFILE_KEY)||'{}');levels=parseLevels(saved.levels);levelFilter=!!saved.enabled}
  catch {profileSaved=false}
  $('level-filter').checked=levelFilter;
  $('profile-fields').replaceChildren();
  for(const skill of SKILLS){
    const l=element('label',skill);const input=element('input');input.type='number';input.inputMode='numeric';input.min='1';input.max=skill==='Combat'?'126':'99';input.step='1';input.placeholder='Any';input.value=levels[skill]??'';input.dataset.skill=skill;
    input.addEventListener('input',()=>{
      const raw=Object.fromEntries([...document.querySelectorAll('[data-skill]')].map(e=>[e.dataset.skill,e.value]));
      levels=parseLevels(raw);saveProfile();applyFilters();
    });
    l.append(input);$('profile-fields').append(l);
  }
  updateProfileStatus();
}
function updateProfileStatus(){
  const n=Object.keys(levels).length;
  $('profile-status').textContent=(n?format(n)+' skill levels entered. ':'Blank levels are ignored. ')+(profileSaved?'Settings saved in this browser.':'Browser storage unavailable; settings are temporary.');
  $('tab-levels').textContent=levelFilter?'Levels •':'Levels';
  $('tab-levels').title=levelFilter?'Skill filter is active':'Set your skill levels';
}
function saveProfile(){
  try{localStorage.setItem(PROFILE_KEY,JSON.stringify({levels,enabled:levelFilter}));profileSaved=true}catch{profileSaved=false}
  updateProfileStatus();
}
function showSidebar(tab=sidebarTab,{scroll=false}={}){
  sidebarTab=tab;sidebarOpen=true;$('travel-sidebar').hidden=false;$('travel-workspace').classList.remove('sidebar-closed');$('toggle-sidebar').textContent='Hide panel';$('toggle-sidebar').setAttribute('aria-expanded','true');
  for(const name of ['directory','filters','levels','details']){
    const active=name===tab;$('tab-'+name).setAttribute('aria-selected',String(active));$('tab-'+name).tabIndex=active?0:-1;$('pane-'+name).hidden=!active;
  }
  if(scroll&&matchMedia('(max-width:700px)').matches)$('travel-sidebar').scrollIntoView({block:'start',behavior:'smooth'});
}
function toggleSidebar(){
  if(!sidebarOpen){showSidebar();return;}
  sidebarOpen=false;$('travel-sidebar').hidden=true;$('travel-workspace').classList.add('sidebar-closed');$('toggle-sidebar').textContent='Show panel';$('toggle-sidebar').setAttribute('aria-expanded','false');
}
function applyFilters(){
  filtered=filterRoutes(records,{enabled,membership,query:$('travel-search').value,levels,levelFilter,categoryById});
  page=0;nearby=null;
  if(selected&&!filtered.some(r=>r.id===selected.id)){selected=null;selectedPoint=null;renderSelection()}
  points=buildPoints(filtered);renderDirectory();scheduleDraw();
}
function directoryItems(){return nearby?nearby.options.map(o=>o.r):filtered}
function renderDirectory(){
  const entries=directoryItems(),pages=Math.max(1,Math.ceil(entries.length/MAX_PAGE));page=Math.min(page,pages-1);
  $('directory-title').textContent=nearby?(nearby.locationCount===1?'Transport at this location':'Transport nearby'):'Transport directory';
  $('all-results').hidden=!nearby;
  $('result-count').textContent=format(entries.length)+(nearby?' options nearby':' routes · '+format(points.length)+' locations');
  $('page-indicator').textContent=(page+1)+' / '+pages;$('previous-page').disabled=page===0;$('next-page').disabled=page>=pages-1;
  const list=$('transport-results');list.replaceChildren();
  if(!entries.length){
    list.append(element('p',enabled.size?'No transport matches the current filters. Try another search or enable more layers.':'No layers selected. Choose a quick filter to begin.','muted'));
    return;
  }
  for(const r of entries.slice(page*MAX_PAGE,(page+1)*MAX_PAGE)){
    const c=categoryById.get(r.cat);const at=nearby?.options.find(o=>o.r.id===r.id)?.p;
    const b=btn('',()=>selectRoute(r,at||r.to||r.from,!nearby));b.className='travel-result';
    if(selected?.id===r.id)b.setAttribute('aria-current','true');
    const title=element('div');title.append(element('strong',r.name),element('small',c.name+' · '+(accessName[r.access]||accessName.check)));
    b.append(icon(c),title,element('span',r.to||r.from?'⌖':'—','result-arrow'));list.append(b);
  }
}
function renderSelection(){
  const el=$('selected-transport');el.replaceChildren();
  if(!selected){el.append(element('p','Select a route on the map or in the directory.','muted'));return}
  const r=selected,c=categoryById.get(r.cat);el.append(routeTag(c,r),element('h3',r.name),element('p',c.description));
  const dl=element('dl');function field(k,v){if(v)dl.append(element('dt',k),element('dd',v))}
  field('Access',accessName[r.access]||accessName.check);field('Skill',r.skills);field('Items / fare',r.items);field('Quests',r.quests);field('How to use',r.action);field('Origin',coordLabel(r.from));field('Destination',coordLabel(r.to));el.append(dl);
  if(r.note)el.append(element('p',r.note,'note'));
  if(r.approx)el.append(element('p','Marker is approximate; consult the Wiki for the precise destination.','note'));
  if(!r.skills&&!r.items&&!r.quests)el.append(element('p','Route-specific requirements are not listed in this snapshot; open the Wiki for exact conditions.','note'));
  const actions=element('div',null,'travel-buttons route-actions');
  if(r.from)actions.append(btn('Show origin',()=>jump(r.from)));
  if(r.to)actions.append(btn('Show destination',()=>jump(r.to)));
  actions.append(btn('Clear selection',clearSelection));el.append(actions);
  if(highlightNetwork){
    const focus=connectedRoutes(r,selectedPoint,filtered,true);
    if(focus.network)el.append(element('p','Highlighted stops belong to the same transport system. This does not imply a direct connection or that every stop is unlocked.','network-note'));
    else if(focus.edges.length>1)el.append(element('p','Dashed lines show recorded connections involving the chosen stop. They do not represent the travel path.','network-note'));
  }
  el.append(link('Read '+c.name+' on the Wiki ↗',wikiUrl(c)));
}
function clearSelection(){selected=null;selectedPoint=null;renderSelection();renderDirectory();scheduleDraw()}
function selectRoute(r,p,move){
  selected=r;selectedPoint=p;showSidebar('details',{scroll:true});renderSelection();renderDirectory();
  if(move&&p)jump(p);else scheduleDraw();
}
function jump(p){
  selectedPoint=p;setPlane(p[2]);renderSelection();
  if(map){map.closePopup();const z=Math.max(map.getZoom(),0,selected?zoomThreshold(selected.cat):-Infinity);map.setView(latLng(p),z,{animate:false});scheduleDraw()}
}
function setPlane(p){if(plane===p){updateButtons();return}worldMode=false;plane=p;tileLoaded=false;if(tiles)tiles.redraw();updateButtons();scheduleDraw()}
const worldBounds=[[2130,720],[4310,4300]];
function worldView(){setPlane(0);if(map){map.fitBounds(worldBounds,{animate:false,padding:[14,14]});worldMode=true}}
function mapLink(){if(!map)return;const c=map.getCenter();$('external-map').href='https://mejrs.github.io/osrs.html?z='+Math.round(map.getZoom())+'&x='+Math.round(c.lng)+'&y='+Math.round(c.lat)+'&p='+plane}
function scheduleDraw(){if(!map||redrawRequest)return;redrawRequest=requestAnimationFrame(()=>{redrawRequest=0;drawMap()})}
function mapStatus(){
  $('map-status').textContent=format(mapCount)+' visible locations · floor '+plane+(hiddenCount?' · '+format(hiddenCount)+' local locations hidden until closer zoom':'')+(tileLoaded?'':' · loading background');
}
function markerTitle(cluster){
  if(cluster.locationCount>1)return format(cluster.locationCount)+' locations · zoom to explore';
  const first=cluster.options[0]?.r;
  return cluster.options.length===1?first.name:format(cluster.options.length)+' options at this location';
}
function openCluster(cluster){
  if(cluster.locationCount>1&&map.getZoom()<4){
    const bounds=L.latLngBounds(cluster.entries.map(e=>latLng(e.p)));
    const zoom=Math.min(4,Math.max(map.getZoom()+1,map.getBoundsZoom(bounds,false,[65,65])));
    map.setView(cluster.center,zoom,{animate:false});
    return;
  }
  if(cluster.options.length===1){const o=cluster.options[0];selectRoute(o.r,o.p,false);return}
  nearby=cluster;page=0;renderDirectory();showSidebar('directory',{scroll:true});
}
function buildMapIcon(cluster,focused){
  const cats=cluster.categoryIds,same=cats.length===1,c=categoryById.get(cats[0]);
  const multi=cluster.locationCount>1,neutral=multi&&!same;
  const pin=element('span',null,'transport-pin'+(multi?' cluster-pin':'')+(neutral?' multi-cluster':'')+(focused?' focus-pin':''));
  pin.style.setProperty('--pin-color',same?c?.color||'#b9c9d6':'#cbd8e2');pin.dataset.mixed=String(!same);
  if(neutral)pin.textContent=cluster.locationCount>999?'999+':String(cluster.locationCount);
  else {
    pin.append(document.createTextNode(same?ICONS[c?.id]||'🌀':'↔'));
    if(multi)pin.append(element('span',String(cluster.locationCount),'cluster-count'));
    else if(!same)pin.append(element('span','+','cluster-count'));
  }
  return L.divIcon({className:'transport-marker',html:pin,iconSize:multi?[36,30]:[28,28],iconAnchor:multi?[18,15]:[14,14]});
}
function drawMap(){
  if(!map||!markers)return;
  markers.clearLayers();lines.clearLayers();mapLink();
  const zoom=map.getZoom(),bounds=map.getBounds().pad(.04),searching=!!$('travel-search').value.trim();
  $('zoom-label').textContent=detailLabel(zoom);
  const focus=connectedRoutes(selected,selectedPoint,filtered,highlightNetwork),focusing=!!selected&&highlightNetwork;
  $('focus-label').hidden=!focusing;$('clear-focus').hidden=!selected;
  if(focusing)$('focus-label').textContent=focus.network?'Focused: '+categoryById.get(selected.cat).name:'Focused: '+selected.name;
  const entries=[];hiddenCount=0;
  for(const e of points){
    if(e.p[2]!==plane||!bounds.contains(latLng(e.p)))continue;
    const options=visibleOptions(e,{zoom,showAll:showAllZoom,searching,selectedId:selected?.id});
    if(options.length)entries.push({p:e.p,options});
    else hiddenCount++;
  }
  mapCount=entries.length;
  const clusters=clusterLocations(entries,p=>map.latLngToContainerPoint(latLng(p)),zoom);
  for(const cluster of clusters){
    const focused=!!selected&&cluster.options.some(o=>focus.ids.has(o.r.id));
    const title=markerTitle(cluster);
    const marker=L.marker(cluster.center,{icon:buildMapIcon(cluster,focused),title,alt:title,keyboard:true,opacity:focusing&&!focused ? .28 : 1,zIndexOffset:focused?1000:0});
    marker.bindTooltip(title,{direction:'top',offset:[0,-15],className:'transport-tooltip',opacity:.98});
    marker.on('click',()=>openCluster(cluster));marker.addTo(markers);
  }
  if(selected){
    const c=categoryById.get(selected.cat);
    for(const edge of focus.edges)if(edge.from[2]===plane&&edge.to[2]===plane){
      L.polyline([latLng(edge.from),latLng(edge.to)],{color:c.color,weight:2.5,dashArray:'6 7',opacity:.75,interactive:false}).addTo(lines);
    }
    if(selectedPoint&&selectedPoint[2]===plane)L.circleMarker(latLng(selectedPoint),{radius:20,color:'#ffe2a0',weight:2.5,fill:false,interactive:false}).addTo(lines);
  }
  mapStatus();
}
function initMap(){
  if(!window.L){$('map-status').textContent='Map client unavailable. The transport directory and external map remain available.';$('world-map').textContent='Interactive map could not load.';return}
  map=L.map('world-map',{crs:L.CRS.Simple,minZoom:-4,maxZoom:5,zoomSnap:.25,zoomDelta:.75,maxBounds:[[-512,-512],[12800,7680]],maxBoundsViscosity:.5,zoomControl:true,attributionControl:true});
  const Tile=L.TileLayer.extend({getTileUrl(coords){return 'https://raw.githubusercontent.com/mejrs/layers_osrs/refs/heads/master/mapsquares/-1/'+coords.z+'/'+plane+'_'+coords.x+'_'+(-1-coords.y)+'.png'}});
  tiles=new Tile('',{minZoom:-4,minNativeZoom:-4,maxNativeZoom:4,maxZoom:5,noWrap:true,keepBuffer:1,errorTileUrl:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',attribution:'Map imagery © Jagex · <a href="https://mejrs.github.io/" target="_blank" rel="noopener">Mejrs</a>'}).addTo(map);
  tiles.on('tileload',()=>{tileLoaded=true;mapStatus()});markers=L.layerGroup().addTo(map);lines=L.layerGroup().addTo(map);
  map.on('moveend zoomend',scheduleDraw);
  map.on('zoomstart dragstart',()=>{worldMode=false});
  map.on('mousemove',e=>{$('map-coordinate').textContent='X '+Math.floor(e.latlng.lng)+' · Y '+Math.floor(e.latlng.lat)+' · floor '+plane});
  worldView();
  if(window.ResizeObserver)new ResizeObserver(()=>{const keepWorld=worldMode;map.invalidateSize({pan:true,animate:false});if(keepWorld)worldView();scheduleDraw()}).observe($('world-map'));
  scheduleDraw();
}
function fitResults(){
  if(!map)return;
  const list=points.filter(e=>e.p[2]===plane);
  if(!list.length){const other=points[0];if(other)jump(other.p);return}
  if(list.length===1){jump(list[0].p);return}
  map.fitBounds(list.map(e=>latLng(e.p)),{padding:[35,35],maxZoom:2,animate:false});
}
document.querySelectorAll('[data-access]').forEach(b=>b.onclick=()=>{membership=b.dataset.access;updateButtons();applyFilters()});
document.querySelectorAll('[data-plane]').forEach(b=>b.onclick=()=>setPlane(Number(b.dataset.plane)));
const tabNames=['directory','filters','levels','details'];
for(const name of tabNames){
  $('tab-'+name).onclick=()=>showSidebar(name);
  $('tab-'+name).onkeydown=e=>{
    const index=tabNames.indexOf(name);
    const next=e.key==='ArrowRight'?(index+1)%tabNames.length:e.key==='ArrowLeft'?(index+tabNames.length-1)%tabNames.length:e.key==='Home'?0:e.key==='End'?tabNames.length-1:-1;
    if(next>=0){e.preventDefault();showSidebar(tabNames[next]);$('tab-'+tabNames[next]).focus()}
  };
}
$('toggle-sidebar').onclick=toggleSidebar;
$('world-view').onclick=worldView;$('fit-results').onclick=fitResults;
$('zoom-detail').onclick=()=>{showAllZoom=!showAllZoom;updateButtons();scheduleDraw()};
$('travel-search').addEventListener('input',applyFilters);
$('all-layers').onclick=()=>setLayers(categories.map(c=>c.id));$('clear-layers').onclick=()=>setLayers([]);
$('reset-layers').onclick=defaults;
$('all-results').onclick=()=>{nearby=null;page=0;renderDirectory()};
$('back-directory').onclick=()=>showSidebar('directory');
$('clear-focus').onclick=clearSelection;
$('focus-network').onchange=e=>{highlightNetwork=e.target.checked;renderSelection();scheduleDraw()};
$('level-filter').onchange=e=>{levelFilter=e.target.checked;saveProfile();applyFilters()};
$('clear-profile').onclick=()=>{levels={};levelFilter=false;$('level-filter').checked=false;document.querySelectorAll('[data-skill]').forEach(e=>e.value='');saveProfile();applyFilters()};
$('previous-page').onclick=()=>{page--;renderDirectory();$('transport-results').scrollTop=0};
$('next-page').onclick=()=>{page++;renderDirectory();$('transport-results').scrollTop=0};
restoreProfile();showSidebar();initMap();
try {
  const data=await fetchJSON('transport-data.json');categories=data.categories;categoryById=new Map(categories.map(c=>[c.id,c]));records=decode(data.records);buildFilters();defaults();
}catch(e){$('result-count').textContent='Could not load the transport catalogue. Reload the page to retry.';console.error(e)}
