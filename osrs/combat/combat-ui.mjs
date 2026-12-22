import {SKILLS,FRESH,MAGE_EXAMPLE,MAXED,validLevels,calculateCombat,effectiveLevels,nextTraining} from './combat-model.mjs?v=1';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const STORAGE_KEY='osrs-combat-calculator-v1';
const PRESETS={fresh:FRESH,mage:MAGE_EXAMPLE,maxed:MAXED};
let levels={...FRESH},options={estimateHp:false,excludeMagic:false,excludeRanged:false},customTarget=null,previousPreview=null;
function restore(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    if(saved){
      levels=validLevels(saved.levels)||{...FRESH};
      options={estimateHp:saved.options?.estimateHp===true,excludeMagic:saved.options?.excludeMagic===true,excludeRanged:saved.options?.excludeRanged===true};
      if(Number.isInteger(saved.customTarget)&&saved.customTarget>=3&&saved.customTarget<=126)customTarget=saved.customTarget;
    }
  }catch{$('save-status').textContent='Browser storage is unavailable or the saved values could not be read.'}
}
function save(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify({levels,options,customTarget}));$('save-status').textContent='Levels and settings saved in this browser.'}
  catch{$('save-status').textContent='Browser storage unavailable. Levels are temporary.'}
}
function skillIcon(skill){const i=make('span',skill.icon,'skill-icon');i.setAttribute('aria-hidden','true');i.style.setProperty('--skill-color',skill.color);return i}
function buildFields(){
  for(const s of SKILLS){
    const field=make('div',null,'skill-field');field.style.setProperty('--skill-color',s.color);const label=make('label',s.name);label.htmlFor='level-'+s.id;
    if(s.id==='hitpoints'){const estimate=make('span','Estimated','estimated-label');estimate.id='hp-estimated';estimate.hidden=true;label.append(estimate)}
    const input=make('input');input.type='number';input.inputMode='numeric';input.min=String(s.min);input.max='99';input.step='1';input.required=true;input.id='level-'+s.id;input.value=levels[s.id];input.setAttribute('aria-label',s.name);input.dataset.skill=s.id;
    input.addEventListener('input',()=>{
      previousPreview=null;
      const current=readLevels();
      if(current){levels=current;save()}
      render(current);
    });
    field.append(skillIcon(s),label,input);$('skill-fields').append(field);
  }
}
function readLevels(){
  const raw={};
  for(const s of SKILLS){
    const input=$('level-'+s.id);
    // Keep the separately entered HP when automatic estimation is enabled.
    raw[s.id]=options.estimateHp&&s.id==='hitpoints'?levels.hitpoints:input.value;
    const n=Number(raw[s.id]),invalid=String(raw[s.id]).trim()===''||!Number.isInteger(n)||n<s.min||n>99;
    input.setAttribute('aria-invalid',String(invalid));
  }
  return validLevels(raw);
}
function syncFields(){
  const effective=effectiveLevels(levels,options);
  for(const s of SKILLS){
    const input=$('level-'+s.id);
    input.value=effective[s.id];input.disabled=options.estimateHp&&s.id==='hitpoints';input.setAttribute('aria-invalid','false');
  }
  $('estimate-hp').checked=options.estimateHp;$('exclude-magic').checked=options.excludeMagic;$('exclude-ranged').checked=options.excludeRanged;
  $('estimate-options').hidden=!options.estimateHp;$('hp-estimated').hidden=!options.estimateHp;
  if(options.estimateHp)$('estimate-hp').closest('details').open=true;
  $('custom-target').value=customTarget??'';
}
function setPreset(preset){
  levels={...preset};options={...options,estimateHp:false};previousPreview=null;customTarget=null;
  syncFields();save();render(levels);
}
function decimal(n){return n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:3})}
function text(id,value){$(id).textContent=value}
const styleInfo=[{name:'Melee',key:'melee',icon:'⚔️',color:'#e4a36f'},{name:'Ranged',key:'ranged',icon:'🏹',color:'#9bd184'},{name:'Magic',key:'magic',icon:'✨',color:'#b9a2ff'}];
function renderStyleRows(result){
  const container=$('style-breakdown');container.replaceChildren();
  const max=result?Math.max(result.melee,result.ranged,result.magic):1;
  for(const s of styleInfo){
    const row=make('div',null,'style-row'+(result?.styles.includes(s.name)?' dominant':''));
    row.style.setProperty('--style-color',s.color);
    const name=make('span',s.icon+' '+s.name,'style-name'),track=make('div',null,'style-track'),fill=make('div',null,'style-fill');
    fill.style.width=result?(result[s.key]/max*100)+'%':'0%';track.append(fill);
    row.append(name,track,make('strong',result?decimal(result[s.key]):'—'));container.append(row);
  }
}
function renderTraining(current,result){
  const body=$('training-rows');body.replaceChildren();
  if(!result){text('target-header','To next combat level');text('training-note','Enter valid skill levels to plan training.');return}
  const target=customTarget??Math.min(126,result.level+1);
  $('next-target').setAttribute('aria-pressed',String(customTarget===null));
  text('target-header','To combat '+target);
  const reached=target<=result.level;
  const plans=nextTraining(current,options,target);
  for(const plan of plans){
    const skill=SKILLS.find(s=>s.id===plan.id),row=make('tr'),name=make('td'),label=make('span',null,'skill-table-name');
    label.append(skillIcon(skill),document.createTextNode(skill.name));name.append(label);row.append(name,make('td',plan.current));
    const safe=make('td'),needed=make('td'),preview=make('td');
    if(plan.estimated){safe.textContent='Estimated';needed.textContent='Auto'}
    else {
      const safeSpan=make('span',plan.maxSafe,'safe-level');
      if(plan.maxSafe>plan.current)safeSpan.append(make('small','(+'+(plan.maxSafe-plan.current)+')'));safe.append(safeSpan);
      if(reached)needed.textContent='Already reached';
      else if(plan.targetLevel!==null){
        const targetSpan=make('span',plan.targetLevel,'target-level');targetSpan.append(make('small','(+'+plan.delta+')'));needed.append(targetSpan);
        const b=make('button','Try '+plan.targetLevel);b.type='button';b.setAttribute('aria-label','Preview '+skill.name+' level '+plan.targetLevel);
        b.onclick=()=>{previousPreview={...levels};levels={...levels,[plan.id]:plan.targetLevel};syncFields();save();render(levels)};
        preview.append(b);
      }else needed.textContent='Not possible alone';
    }
    if(!preview.childNodes.length)preview.textContent='—';
    row.append(safe,needed,preview);body.append(row);
  }
  const message=result.max?'You have reached the maximum combat level of 126.':reached?'This combat target has already been reached. Select a higher target or Next level.':'The safe maximum and target level assume only the listed skill changes'+(options.estimateHp?' (estimated Hitpoints are recalculated as well).':'.');
  text('training-note',message);
}
function render(current){
  $('validation-message').hidden=!!current;$('undo-preview').disabled=!previousPreview;
  if(!current){
    text('combat-level','—');text('dominant-style','—');text('exact-combat','');text('next-progress-value','—');text('progress-note','');text('base-value','—');$('combat-progress').value=0;
    renderStyleRows(null);renderTraining(null,null);return;
  }
  const effective=effectiveLevels(current,options),result=calculateCombat(effective);
  if(options.estimateHp)$('level-hitpoints').value=effective.hitpoints;
  text('combat-level',result.level);text('dominant-style',result.styles.join(' / ') +(result.styles.length>1?' (tie)':''));
  text('exact-combat','Unrounded: '+decimal(result.raw));text('base-value',decimal(result.base));
  $('combat-progress').value=result.max?1:result.progress;
  text('next-progress-label',result.max?'Maximum combat level':'Progress to combat '+(result.level+1));
  text('next-progress-value',result.max?'100%':Math.round(result.progress*100)+'%');
  text('progress-note',result.max?'Level 126 is the highest possible combat level.':decimal(result.remainder)+' raw combat power needed for the next level.');
  renderStyleRows(result);renderTraining(current,result);
}
restore();buildFields();syncFields();render(levels);
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>setPreset(PRESETS[b.dataset.preset]));
$('reset-levels').onclick=()=>setPreset(FRESH);
$('estimate-hp').onchange=e=>{
  const current=readLevels();if(current)levels=current;
  options.estimateHp=e.target.checked;previousPreview=null;
  syncFields();save();render(levels);
};
for(const [id,key] of [['exclude-magic','excludeMagic'],['exclude-ranged','excludeRanged']])$(id).onchange=e=>{options[key]=e.target.checked;previousPreview=null;save();render(readLevels())};
$('custom-target').addEventListener('input',e=>{
  const val=e.target.value,number=Number(val);
  if(val===''){customTarget=null;e.target.setAttribute('aria-invalid','false')}
  else if(Number.isInteger(number)&&number>=3&&number<=126){customTarget=number;e.target.setAttribute('aria-invalid','false')}
  else {e.target.setAttribute('aria-invalid','true');return}
  save();render(readLevels());
});
$('next-target').onclick=()=>{customTarget=null;$('custom-target').value='';$('custom-target').setAttribute('aria-invalid','false');save();render(readLevels())};
$('undo-preview').onclick=()=>{if(previousPreview){levels={...previousPreview};previousPreview=null;syncFields();save();render(levels)}};
