import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemWikiUrl} from '../osrs/max-hit/item-links.mjs';

const html=readFileSync(new URL('../osrs/max-hit/index.html',import.meta.url),'utf8');
test('setup contains the compact preset dropdown and combat stats without the redundant heading',()=>{
 assert.doesNotMatch(html,/<header\b/);
 assert.match(html,/<select id="preset-select" aria-label="Load preset"[^>]*><option value="">Load preset<\/option>/);
 assert.doesNotMatch(html,/id="load-preset"/);
 const setup=html.slice(html.indexOf('class="panel setup-panel"'),html.indexOf('class="panel equipment"'));
 assert.match(setup,/id="styles"[^>]*><\/div><div id="matchup"/);
 assert.equal([...html.matchAll(/id="matchup"/g)].length,1);
 assert.match(setup,/<form id="preset-form"[^>]*hidden>[\s\S]*id="delete-preset"/);
});

test('Wiki links use stable item IDs, including charged or decorated variants',()=>{
 const url=new URL(itemWikiUrl({id:12926,name:'Toxic blowpipe (Charged)',baseName:'Toxic blowpipe'}));
 assert.equal(url.origin,'https://oldschool.runescape.wiki');assert.equal(url.pathname,'/w/Special:Lookup');
 assert.equal(url.searchParams.get('type'),'item');assert.equal(url.searchParams.get('id'),'12926');
 assert.equal(url.searchParams.get('name'),'Toxic_blowpipe');
 assert.equal(new URL(itemWikiUrl({id:9242,name:'Ruby bolts (e)'})).searchParams.get('name'),'Ruby_bolts_(e)');
 assert.equal(itemWikiUrl({id:0,name:'Empty'}),null);assert.equal(itemWikiUrl({id:0,name:'Unarmed'}),null);
 assert.match(html,/<a id="item-wiki-link" role="menuitem" target="_blank" rel="noopener noreferrer"/);
});

// Exercise the event handlers without external browser dependencies.
class Element{
 constructor(){this.hidden=false;this.value='';this.style={};this.classList={add(){}};this.dataset={};this.children=[];this.validity={valid:true};this.textContent='';}
 replaceChildren(...c){this.children=c;}
 append(...c){this.children.push(...c);}
 setAttribute(k,v){this[k]=v;}
 removeAttribute(k){delete this[k];}
 matches(){return false;}
 contains(){return false;}
 get lastChild(){return this.children.at(-1);}
 getBoundingClientRect(){return {left:20,right:100,top:25,bottom:45,width:80,height:20};}
 addEventListener(k,f){this[k]=f;}
 focus(){}
}

test('item context menu and compact preset controls preserve the loadout',async()=>{
 const nodes=new Map([...html.matchAll(/id="([^"\s]+)"/g)].map(m=>[m[1],new Element()]));
 const $=id=>nodes.get(id),modes=['melee','ranged','magic'].map(mode=>Object.assign(new Element(),{dataset:{mode}}));
 const worlds=['all','f2p','members'].map(world=>Object.assign(new Element(),{dataset:{world}}));
 const storage=new Map([['osrs-weapon-comparison-v2',JSON.stringify({mode:'melee',setups:{melee:{level:80,attack:75,defence:65}},filters:{melee:{world:'f2p'}}})]]);
 globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 const documentEvents={},windowEvents={};
 globalThis.window={addEventListener(k,f){(windowEvents[k]??=[]).push(f)},innerWidth:1000,innerHeight:800};
 globalThis.document={addEventListener(k,f){(documentEvents[k]??=[]).push(f)},getElementById:$,createElement:()=>new Element(),querySelector:()=>new Element(),querySelectorAll:s=>s==='[data-mode]'?modes:s==='[data-world]'?worlds:[]};
 for(const id of ['preset-form','set-bonus-popup','item-tooltip','item-context-menu'])$(id).hidden=true;
 await import('../osrs/max-hit/max-hit-ui.mjs');
 const selector=$('preset-select');
 assert.equal(selector.disabled,false);assert.equal(selector.children[0].textContent,'Load preset');
 assert.equal(selector.children[1].label,'Gemstone Crab · level 80');assert.equal(selector.children[1].children.length,8);
 assert.equal($('preset-manage').hidden,true);
 assert.equal(worlds[0]['aria-pressed'],'true');assert.equal($('matchup').children.length,2);
 const original=$('loadout-result').textContent;
 // Right-clicking an equipped item or alternative must reveal the correct Wiki link
 // without equipping it, hide the hover tooltip, and stay inside the viewport.
 const weaponCard=$('slots').children.find(e=>e.dataset.slot==='weapon');
 const equippedButton=weaponCard.children[1],alternative=weaponCard.children[3].children[0];
 const menu=$('item-context-menu'),link=$('item-wiki-link');
 let prevented=false;const event={clientX:999,clientY:799,preventDefault(){prevented=true}};
 equippedButton.contextmenu(event);assert.equal(prevented,true);assert.equal(menu.hidden,false);
 assert.equal(equippedButton['aria-expanded'],'true');assert.equal($('item-tooltip').hidden,true);
 assert.equal(new URL(link.href).searchParams.get('id'),'1321');assert.equal(menu.style.left,'912px');assert.equal(menu.style.top,'772px');
 assert.equal($('loadout-result').textContent,original);
 alternative.contextmenu(event);assert.equal(equippedButton['aria-expanded'],'false');assert.equal(alternative['aria-expanded'],'true');
 assert.notEqual(new URL(link.href).searchParams.get('id'),'1321');assert.equal($('loadout-result').textContent,original);
 link.onclick();assert.equal(menu.hidden,true);assert.equal(alternative['aria-expanded'],'false');
 equippedButton.keydown({key:'F10',shiftKey:true,preventDefault(){}});assert.equal(menu.hidden,false);
 for(const fn of documentEvents.keydown)fn({key:'Escape',preventDefault(){}});assert.equal(menu.hidden,true);
 equippedButton.contextmenu(event);for(const fn of documentEvents.pointerdown)fn({target:new Element()});assert.equal(menu.hidden,true);
 equippedButton.contextmenu(event);for(const fn of windowEvents.scroll)fn();assert.equal(menu.hidden,true);
 const emptyShield=$('slots').children.find(e=>e.dataset.slot==='shield').children[1];assert.equal(emptyShield.contextmenu,undefined);
 assert.equal($('loadout-result').textContent,original);
 $('save-preset').onclick();$('preset-name').value='Melee smoke';$('preset-form').onsubmit({preventDefault(){}});
 assert.equal(selector.disabled,false);assert.equal(selector.value,'');assert.equal($('preset-form').hidden,true);
 const id=selector.children[2].children[0].value;
 modes[1].onclick();assert.equal(modes[1]['aria-pressed'],'true');
 selector.value=id;selector.onchange();assert.equal(modes[0]['aria-pressed'],'true');
 assert.equal($('loadout-result').textContent,original);assert.equal(selector.value,'');
 // The built-ins are selectable across tabs, but aren't saved as personal presets.
 selector.value='builtin:crab:dharok';selector.onchange();
 const built=JSON.parse(storage.get('osrs-weapon-comparison-v2')).setups.melee;
 assert.equal(built.currentHp,1);assert.equal(built.maxHp,80);assert.equal(built.items.weapon,4718);
 assert.ok($('fields').children.some(w=>w.children[1].id==='field-currentHp'));
 assert.equal(JSON.parse(storage.get('osrs-max-hit-presets-v1')).length,1);
 selector.value='builtin:crab:blood';selector.onchange();
 assert.ok(!$('fields').children.some(w=>w.children[1].id==='field-currentHp'));
 $('reset').onclick();assert.notEqual($('loadout-result').textContent,original);
 selector.value=id;selector.onchange();assert.equal($('loadout-result').textContent,original);
 // The saved preset can still be managed without a permanent separate Delete control.
 $('save-preset').onclick();assert.equal($('preset-manage').hidden,false);
 $('preset-delete-select').value=id;$('preset-delete-select').onchange();assert.equal($('delete-preset').disabled,false);
 $('delete-preset').onclick();assert.equal(selector.disabled,false);assert.equal(selector.children[1].children.length,8);
 assert.equal($('preset-manage').hidden,true);assert.equal($('loadout-result').textContent,original);
 assert.deepEqual(JSON.parse(storage.get('osrs-max-hit-presets-v1')),[]);
});
