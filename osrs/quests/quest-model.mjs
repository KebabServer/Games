export const wikiLink=name=>'https://oldschool.runescape.wiki/w/'+encodeURIComponent(name.replaceAll(' ','_'));
export const norm=name=>name.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9]/g,'');
const list=v=>Array.isArray(v)?v:[];
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'';
export function normalizeQuest(q){
 if(!q||typeof q.name!=='string'||typeof q.members!=='boolean'||q.miniquest)return null;
 const r=q.rewards||{},rewards=[];
 for(const x of list(r.experience))if(Number.isFinite(x.amount)&&x.skill)rewards.push(fmt(x.amount)+' '+x.skill+' XP');
 for(const x of list(r.items))if(x.name)rewards.push((x.quantity?x.quantity+' × ':'')+x.name+(x.note?' ('+x.note+')':''));
 for(const x of list(r.lamps))if(Number.isFinite(x.amount))rewards.push(fmt(x.amount)+' XP lamp'+(x.skillRestriction?' · '+[].concat(x.skillRestriction).join(', '):'')+(x.note?' ('+x.note+')':''));
 for(const x of list(r.unlocks))if(x.description)rewards.push(x.description);
 for(const x of list(r.points))if(Number.isFinite(x.amount))rewards.push(fmt(x.amount)+' '+x.type+' points');
 for(const x of list(r.pets))if(x.name)rewards.push('Pet: '+x.name+(x.note?' ('+x.note+')':''));
 for(const x of list(r.areas))if(typeof x==='string')rewards.push('Access: '+x);
 for(const x of list(r.misc))if(typeof x==='string')rewards.push(x);
 const req=list(q.requirements).map(x=>typeof x==='string'?x:x?.description).filter(x=>typeof x==='string'&&x);
 return {name:q.name,members:q.members,qp:Number.isFinite(r.questPoints)?r.questPoints:Number.isFinite(q.questPoints)?q.questPoints:null,difficulty:q.difficulty||'',length:q.length||'',requirements:req,rewards,partial:!Array.isArray(q.requirements)||req.length!==q.requirements.length||!q.rewards};
}
export function mergeCatalogue(seed,records){
 const map=new Map(seed.map(r=>[norm(r.name),r]));
 for(const r of records){if(!r)continue;const k=norm(r.name);map.set(k,{...r});}
 return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function selectQuests(rows,{membership='all',query='',sort='name',direction='asc'}={}){
 const q=query.trim().toLowerCase(),sign=direction==='asc'?1:-1;
 return rows.filter(r=>(membership==='all'||(membership==='free'?!r.members:r.members))&&(!q||[r.name,r.difficulty,...(r.requirements||[]),...(r.rewards||[])].join(' ').toLowerCase().includes(q))).sort((a,b)=>{const x=a[sort],y=b[sort];if(x==null||x===''||y==null||y===''){if((x==null||x==='')!==(y==null||y===''))return x==null||x===''?1:-1;return a.name.localeCompare(b.name);}return (typeof x==='number'||typeof x==='boolean'?Number(x)-Number(y):String(x).localeCompare(String(y),undefined,{numeric:true}))*sign||a.name.localeCompare(b.name);});
}
