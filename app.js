'use strict';
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID(), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), day=d=>{let x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`}, offset=(d,n)=>{let x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return day(x)}, today=()=>day(new Date()), norm=s=>s.trim().toLowerCase(), key=(n,u)=>norm(n)+'|'+norm(u), num=n=>Math.round(n*1000)/1000;
function freshBar(){return {bottles:[],removed:[],ratings:{},notes:{},history:[]}}
const blank=()=>({version:1,inventory:[],equipment:[],recipes:[],plan:{},history:[],manual:[],purchased:{},bar:freshBar(),feedback:[]});let state=blank(),db,screen='Dashboard',week=today(),editItem=null,editRecipe=null, busy=false;
const units=['each','g','kg','oz','lb','ml','l','tsp','tbsp','cup','gal','available'];const factors={g:['mass',1],kg:['mass',1000],oz:['mass',28.3495],lb:['mass',453.592],ml:['volume',1],l:['volume',1000],tsp:['volume',4.92892159375],tbsp:['volume',14.78676478125],cup:['volume',236.5882365],gal:['volume',3785.411784],each:['count',1],available:['availability',1]};
function canonical(n,u,q){let [dim,f]=factors[u]||[u,1];return {key:key(n,dim),qty:q*f,dim,f}}function amount(n,u,inventory=state.inventory){if(stocked(n,inventory))return Infinity;let c=canonical(n,u,1);if(inventory.some(i=>norm(i.name)===norm(n)&&i.unit==='available'&&i.qty>0&&(!i.expiry||i.expiry>=today())))return Infinity;return inventory.filter(i=>canonical(i.name,i.unit,1).key===c.key&&(!i.expiry||i.expiry>=today())).reduce((a,i)=>a+canonical(i.name,i.unit,i.qty).qty,0)/c.f}
function needs(entries){let m={};for(let {recipe:r,servings:s} of entries){if(!r)continue;for(let i of r.ingredients){if(i.qty===null)continue;let c=canonical(i.name,i.unit,i.qty*s/r.servings);if(!m[c.key])m[c.key]={name:i.name,unit:i.unit,qty:0};m[c.key].qty+=c.qty/canonical(i.name,m[c.key].unit,1).f;}}return Object.values(m)}
function missing(entries){return needs(entries).map(i=>({...i,qty:Math.ceil(Math.max(0,i.qty-amount(i.name,i.unit)-1e-9)*1000)/1000})).filter(i=>i.qty>0)}
function deduct(inv,items){for(let i of items){if(amount(i.name,i.unit,inv)===Infinity)continue;let c=canonical(i.name,i.unit,i.qty),left=c.qty;for(let lot of inv.filter(x=>canonical(x.name,x.unit,1).key===c.key&&(!x.expiry||x.expiry>=today())).sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'))){let f=canonical(lot.name,lot.unit,1).f,take=Math.min(left,lot.qty*f);lot.qty=Math.round((lot.qty-take/f)*1e9)/1e9;left-=take;}}return inv.filter(i=>i.qty>0)}
function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open('morgans-kitchen',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}function read(){return new Promise((resolve,reject)=>{let r=db.transaction('data').objectStore('data').get('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}function write(s){return new Promise((resolve,reject)=>{let t=db.transaction('data','readwrite');t.objectStore('data').put(s,'state');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}let pendingState=null;async function commit(fn,after=render){if(busy)return;busy=true;try{let next=structuredClone(state);fn(next);pendingState=next;await write(next);state=next;after()}catch(e){alert('Could not save: '+e.message)}finally{pendingState=null;busy=false}}
const tabs=['Dashboard','My Kitchen','My Recipes','My Bar','Meal Planner','Shopping List','Meal History','Ask Morgan','Settings'];function go(s){barMessage='';query="";scope="All dates";screen=s;editItem=null;editRecipe=null;render()}function btn(label,action,cls='secondary'){return `<button class="${cls}" data-action="${esc(action)}">${esc(label)}</button>`}function opts(a,v){return a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}function field(n,l,v='',type='text',extra=''){return `<label for="${n}">${l}</label><input id="${n}" name="${n}" type="${type}" value="${esc(v)}" ${extra}>`}function form(id,body,label='Save'){return `<form id="${id}" class="panel">${body}<button>${label}</button></form>`}function recipe(id){return state.recipes.find(r=>r.id===id)}function planEntries(){return Object.entries(state.plan).filter(([k,v])=>k.slice(0,10)>=week&&k.slice(0,10)<=offset(week,6)&&!v.done&&recipe(v.id)).map(([k,v])=>({recipe:recipe(v.id),servings:v.servings}))}function listRows(){return [...missing(planEntries()).map(i=>({...i,id:'auto:'+canonical(i.name,i.unit,1).key})),...state.manual.filter(i=>!i.done).map(i=>({...i,id:i.id}))]}

const groups=['Produce','Meat & seafood','Dairy & eggs','Grains & bread','Other','Pantry staples'];
function group(i){
if(groups.includes(i.category))return i.category;
let n=norm(i.name);
return groups[i.unit==='available'||/oil|salt|vinegar|sugar|flour|spice|paprika|sauce|honey|cumin|cinnamon/.test(n)?5:/eggs?|milk|butter|cheese|yogurt|cream/.test(n)?2:/chicken|pork|fish|shrimp|turkey|salmon|beef/.test(n)?1:/rice|bread|oats|pasta|noodles/.test(n)?3:/spinach|broccoli|onion|garlic|lettuce|apple|tomato|carrot|potato|banana|lemon|lime|avocado|pepper/.test(n)?0:4]}
function staple(i){return group(i)==='Pantry staples'}
function stocked(name,inv=state.inventory){return inv.some(i=>norm(i.name)===norm(name)&&staple(i))}
function stapleFields(f){
 let el=f.elements
 let yes=f.id==='manual'?!el.namedItem('shoppingOnly')?.checked&&(knownBottle(el.namedItem('name').value)||stocked(el.namedItem('name').value)):staple({name:el.namedItem('name').value,unit:el.unit.value,category:el.category.value})
 f.querySelector('.amountFields').hidden=yes
 el.qty.disabled=yes
 el.unit.disabled=yes
 f.querySelector('.stapleNote').hidden=!yes
}
function stapleAdd(id){
 const i=state.inventory.find(x=>x.id===id)
 if(!i||!staple(i)||state.manual.some(x=>!x.done&&!x.shoppingOnly&&norm(x.name)===norm(i.name)))return
 commit(s=>s.manual.push({id:uid(),name:i.name,qty:1,unit:'each'}))
}
const meals=['Breakfast','Lunch','Dinner'];
const fmt=(d,options={month:'short',day:'numeric'})=>new Date(d+'T12:00:00').toLocaleDateString('en-US',options);
function due(d){
let n=Math.round((Date.parse(d)-Date.parse(today()))/86400000);
return ` <span class="due ${n<0?'past':n<=3?'soon':''}">${n<0?'Expired · '+fmt(d):n===0?'Due today':n===1?'Due tomorrow':n<=3?'Due in '+n+' days':'Due '+fmt(d)}</span>`
}
function validRating(n){return Number.isInteger(n)&&n>=1&&n<=5}
function setRecipeRating(r,value){
 if(value===''){delete r.rating;return}
 if(!validRating(Number(value)))throw Error('Choose one to five stars.')
 r.rating=Number(value)
}
// Collapse older per-meal ratings into one current rating. Prefer an explicit
// recipe rating (including the unreleased draft's pastRating), otherwise keep
// the latest dated rated cook; ties use log order. Legacy name matches are
// accepted only for uniquely named recipes with no ID-linked rating.
function migrateMealRatings(s){
 const byId=new Map(),byName=new Map(),nameCounts=new Map()
 const add=(map,key,h)=>{
  const old=map.get(key)
  if(!old||String(h.date||'')>=String(old.date||''))map.set(key,h)
 }
 for(const r of s.recipes){const key=ideaKey(r.name);nameCounts.set(key,(nameCounts.get(key)||0)+1)}
 for(const h of s.history)if(validRating(h.rating)){
  if(h.recipeId)add(byId,h.recipeId,h)
  else add(byName,ideaKey(h.name),h)
 }
 for(const r of s.recipes){
  const name=ideaKey(r.name),latest=byId.get(r.id)||(nameCounts.get(name)===1?byName.get(name):null)
  if(!validRating(r.rating)){
   const score=validRating(r.pastRating)?r.pastRating:latest?.rating
   if(validRating(score))r.rating=score
   else delete r.rating
  }
  delete r.pastRating
 }
 for(const h of s.history)delete h.rating
 return s
}
function mealScore(r){return validRating(r.rating)?r.rating:0}
function starsFor(r){
 const score=mealScore(r)
 return score?'★ '+score+'/5':'Unrated'
}
function ratingPicker(r,immediate=false){
 const score=mealScore(r)
 return `<div class="ratingPicker" role="group" aria-label="Rating for ${esc(r.name||'this recipe')}"><input type="hidden" ${immediate?'data-recipe="'+esc(r.id)+'"':'name="rating"'} value="${score||''}">${[1,2,3,4,5].map(n=>`<button type="button" aria-label="${n} of 5 stars" aria-pressed="${score===n}" onclick="chooseStar(this,${n})">${n<=score?'★':'☆'}</button>`).join('')}<button type="button" class="secondary" onclick="chooseStar(this,'')" ${score?'':'hidden'}>Clear</button></div>`
}
function paintStars(input){
 const buttons=input.parentElement.querySelectorAll('button')
 buttons.forEach((btn,j)=>{
  if(j===5){btn.hidden=!input.value;return}
  btn.textContent=j<Number(input.value)?'★':'☆'
  btn.setAttribute('aria-pressed',String(j+1===Number(input.value)))
 })
}
async function chooseStar(btn,value){
 const input=btn.parentElement.querySelector('input')
 if(busy||input.disabled)return
 input.value=value
 paintStars(input)
 if(input.dataset.recipe)await rateRecipe(input)
 else input.form.dataset.dirty='1'
}
async function rateRecipe(el){
 const id=el.dataset.recipe,r=recipe(id)
 if(!r)return
 if(busy){el.value=r.rating||'';return}
 const value=el.value,box=el.closest('.ratingBox'),status=box.querySelector('.ratingStatus')
 el.disabled=true
 let saved=false
 await commit(s=>setRecipeRating(s.recipes.find(x=>x.id===id),value),()=>{saved=true})
 el.disabled=false
 const updated=recipe(id)
 el.value=updated.rating||''
 paintStars(el)
 status.textContent=saved?(value?'Rating saved':'Rating cleared'):'Rating not saved'
 if(saved&&editRecipe===id&&$('recipe')?.elements?.rating)$('recipe').elements.rating.value=value
}
function filterCards(q){
let count=0;
document.querySelectorAll('.book').forEach(c=>{c.hidden=!c.dataset.match.includes(norm(q));if(!c.hidden)count++});
$('noResults').hidden=count>0
}
function batchLabel(r,n){
 return ({0.5:'Half batch',1:'Full batch',2:'Double batch'})[n/r.servings]||'Saved amount'
}
function batchOptions(r,n=r.servings){
 let sizes=[r.servings/2,r.servings,r.servings*2]
 if(!sizes.includes(n))sizes.push(n)
 return sizes.map(q=>`<option value="${q}" ${q===n?'selected':''}>${batchLabel(r,q)} · ${q} serving${q===1?'':'s'}</option>`).join('')
}
function calendar(){
let end=offset(week,6), range=fmt(week,{month:'short',day:'numeric',year:week.slice(0,4)!==end.slice(0,4)?'numeric':undefined})+' – '+fmt(end,{month:'short',day:'numeric',year:'numeric'});
return `<div class="row titlebar"><div><h1>Meal Planner</h1></div>${btn('Shopping list','go:Shopping List','')}</div>
<div class="row weeks"><button aria-label="Previous week" data-action="prev">‹</button><b>${range}</b><button aria-label="Next week" data-action="next">›</button>${btn('Today','current')}</div>
<div class="calendar"><div class="weekrow headings"><span>Day</span>${meals.map(m=>'<span>'+m+'</span>').join('')}</div>
${Array.from({length:7},(_,j)=>{
let d=offset(week,j);
return `<div class="weekrow ${d===today()?'now':''}"><div class="date"><strong>${fmt(d,{weekday:'short'})}</strong> ${fmt(d)}${d===today()?'<small>Today</small>':''}</div>
${meals.map(m=>{
let k=d+' '+m,v=state.plan[k],r=recipe(v?.id),name=r?r.name:batch(v?.id)?batch(v.id).name+(v.done?" ✓ Eaten":" · Leftover"):v?.id==='skip'?'Skipped':v?.id==='out'?'Eating out':'+ Add meal';
return `<button class="slot ${r?v.done?'done':'planned':batch(v?.id)?v.done?'done':'planned':v?'away':'empty'}" data-action="slot:${k}" aria-label="${fmt(d)} ${m}, ${esc(name)} ${v?.done?'cooked':''}"><span class="mobile">${m}</span>${esc(name)}${r?`<small>${v.done?'✓ Cooked':r.minutes+' min'} · ${batchLabel(r,v.servings)} · ${v.servings} serving${v.servings===1?'':'s'}</small>`:''}</button>`
}).join('')}</div>`
}).join('')}</div><p class="muted">New meals use one full recipe. Tap a meal to change the batch size or cook. Only uncooked recipes count toward your shopping list.</p>`
}
function openSlot(k){
let prev=state.plan[k]
if(prev?.done&&batch(prev.id))return alert('This leftover portion has been used.')
let v=state.plan[k],r=recipe(v?.id),dlg=document.createElement('dialog');
dlg.setAttribute('aria-label','Edit meal');
dlg.innerHTML=`<div class="row"><div><small>${fmt(k.slice(0,10),{weekday:'long',month:'long',day:'numeric'})}</small><h2>${esc(k.slice(11))}</h2></div><button class="secondary" id="cancelSlot">Cancel</button></div>`+
(v?.done?`<p>✓ ${esc(r?.name)} · Cooked</p><button id="reopenSlot">Reopen meal</button>`:
`<form id="choose"><label>Meal<select name="choice">${[['','Unplanned'],['skip','Skip'],['out','Eating out'],...state.history.filter(h=>free(h,k)>0&&h.date<=k.slice(0,10)).map(h=>['left-'+h.id,'Leftover · '+h.name+' · '+fmt(h.date)]),...state.recipes.map(i=>[i.id,i.name])].map(([id,n])=>`<option value="${esc(id)}" ${id===v?.id?'selected':''}>${esc(n)}</option>`).join('')}</select></label><label id="portionLine">Batch size<select name="portion"></select></label><div class="row"><button>Save plan</button>${batch(v?.id)?'<button type="button" id="eat">Eat one portion</button>':''}${r?'<button class="secondary" id="startCook" type="button">Cook</button>':''}</div></form>`);
document.body.append(dlg);dlg.onclose=()=>dlg.remove();$('cancelSlot').onclick=()=>dlg.close();dlg.showModal();
if(v?.done){$('reopenSlot').onclick=()=>{if(confirm('Reopen this slot? Inventory and history will stay unchanged.')){dlg.close();commit(s=>s.plan[k].done=false)}};return}
let f=$('choose'),{choice,portion}=f.elements;
if(batch(v?.id))$('eat').onclick=()=>{dlg.close();commit(s=>useOne(s,v.id,k))}
choice.onchange=()=>{if(batch(v?.id))$('eat').hidden=choice.value!==v.id;let chosen=recipe(choice.value);portion.disabled=$('portionLine').hidden=!chosen;portion.innerHTML=chosen?batchOptions(chosen,choice.value===v?.id?v.servings:chosen.servings):'';if(r)$('startCook').hidden=choice.value!==v.id};choice.onchange();
f.onsubmit=e=>{e.preventDefault();let id=choice.value,servings=id&&recipe(id)?Number(portion.value):1;dlg.close();commit(s=>{if(id)s.plan[k]=recipe(id)?{id,servings,multiplier:servings/recipe(id).servings}:{id,servings};else delete s.plan[k]})};
if(r)$('startCook').onclick=()=>{if(!f.reportValidity())return;let n=portion.value;dlg.close();cook(r.id,k);$('cook').elements.servings.value=n;$('cook').elements.servings.oninput()}
}

let query='',scope='All dates'
const paths=[
'M3 10L12 3 21 10V21H15V14H9V21H3Z',
'M5 3H19V21H5Z M5 10H19 M9 6V8 M9 13V16',
'M12 6Q8 3 2 5V20Q8 18 12 21Q16 18 22 20V5Q16 3 12 6V21',
'M3 5H21V21H3Z M3 10H21 M8 2V7 M16 2V7',
'M2 4H5L8 16H19L22 8H6 M9 19V21 M18 19V21',
'M3 12A9 9 0 1 0 6 5L3 8 M3 3V8H8 M12 7V13L16 15',
'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z',
'M3 7H9M15 7H21M3 17H13M19 17H21 M9 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M13 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
'M4 17Q2 4 21 3Q20 22 6 19M2 22L15 9',
'M6 12Q13 1 22 12Q13 23 6 12L2 7V17Z M17 11v1',
'M12 2C5 2 0 22 12 22S19 2 12 2Z',
'M5 20V12C-3 2 27 2 19 12V20Z M10 6L8 10M15 6L13 10',
'M3 8L12 3 21 8V17L12 22 3 17Z M3 8L12 13 21 8 M12 13V22',
'M6 3H18V6H6Z M7 6L5 10V21H19V10L17 6 M5 12H19M5 17H19',
'M4 16L17 3 21 7 8 20 3 21Z M14 6L18 10',
'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6 M10 10V17 M14 10V17']
function icon(j){return `<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[j]}"/></svg>`}
const basics=new Set(['stove','stovetop','oven','microwave','toaster','skillet','frying pan','pan','pot','saucepan','large pot','baking sheet','sheet pan','baking tray','knife',"chef's knife",'cutting board','chopping board','bowl','mixing bowl','spoon','wooden spoon','fork','tongs','spatula','whisk','colander','measuring cups','measuring spoons','measuring cup','measuring spoon','peeler','can opener','strainer','grater'])
function specialty(r){
 return r.equipment.filter(t=>t.trim()&&!basics.has(norm(t).replaceAll('’',"'").replace(/ +/g,' ')))
}
function kitchenList(){
 let list=state.inventory.filter(i=>!i.bottle)
 return (groups).map((g,index)=>{
 let j=index
 let items=list.filter(i=>(group(i))===g&&norm(i.name+' '+g).includes(norm(query))&&(scope==='All dates'||(scope==='Expired'?i.expiry&&i.expiry<today():scope==='Due soon'?i.expiry>=today()&&i.expiry<=offset(today(),3):!i.expiry))).sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999')||a.name.localeCompare(b.name))
 if(!items.length)return ''
 let flag=items.filter(i=>i.expiry&&i.expiry<=offset(today(),3)).length
 return `<details class="group" data-g="${j}" ${query||(scope!=='All dates')||(state.expanded?.[j]??(j!==5))?'open':''}><summary>${icon(8+j)} ${g} <span class="pill">${items.length}</span> ${flag?'<small class="warn">'+flag+' due soon or expired</small>':''}</summary>${items.map(i=>`<div class="lot stock"><div><b>${esc(i.name)}</b>${i.expiry?'<br>'+due(i.expiry):''}</div><div class="step">${staple(i)?(state.manual.some(x=>!x.done&&!x.shoppingOnly&&norm(x.name)===norm(i.name))?'<span class="pill">On list</span>':btn('+ Shopping list','staple:'+i.id)):i.unit==='available'?'In stock':mini('Decrease', 'less:',i,'−')+'<b>'+quantity(i.qty,i.unit)+'</b>'+mini('Increase','more:',i,'+')}</div><div>${mini('Edit','editI:',i,icon(14))}${mini('Remove','delI:',i,icon(15))}</div></div>`).join('')}</details>`
 }).join('')||'<p class="panel">'+(list.length?'No matches. Try another search or filter.':'Add your first ingredient.')+'</p>'
}
function mini(label,op,i,content){return `<button class="mini" title="${label}" aria-label="${label} ${esc(i.name)}" data-action="${op+esc(i.id)}">${content}</button>`}
function adjust(id,d){
 let i=state.inventory.find(i=>i.id===id)
 if(!i||i.unit==='available')return
 let delta=({g:10,gal:.25,ml:10,kg:.1,l:.1,lb:.25,cup:.25,tsp:.25,tbsp:.25})[i.unit]||1
 let qty=num(i.qty+d*delta)
 if(qty<=0&&!confirm('Remove the last '+quantity(i.qty,i.unit)+' of '+i.name+'?'))return
 commit(s=>{if(qty<=0)s.inventory=s.inventory.filter(x=>x.id!==id);else s.inventory.find(x=>x.id===id).qty=qty})
}
function bindGroups(){
 document.querySelectorAll('.group').forEach(el=>el.ontoggle=()=>{
 if(!el.isConnected||query||(scope!=='All dates'))return
 let j=el.dataset.g
 if((state.expanded?.[j]??(j!=='5'))===el.open)return
 state.expanded={...state.expanded,[j]:el.open};write(state).catch(()=>alert('Could not save category view'))
 })
}
function refreshList(){ $('stockList').innerHTML=kitchenList();bindGroups() }
function unitChoices(value='each'){
return units.map(u=>`<option value="${u}" ${u===value?'selected':''}>${({each:'Count',gal:'US gallon (gal)',l:'Liter (L)',available:'In stock'})[u]||u}</option>`).join('')
}
function quantity(q,u){return q===null?'As needed':num(q)+(u==='each'?'':' '+esc(u))}
function toolRow(name=''){
 return `<div class="toolrow"><input aria-label="Equipment name" list="kitchenTools" placeholder="Dutch oven" value="${esc(name)}"><button type="button" class="mini" aria-label="Remove tool" onclick="this.parentElement.remove()">${icon(15)}</button></div>`
}
function readTools(f){
 let names=Array.from(f.querySelectorAll('.toolrow input'),el=>el.value.trim()).filter(Boolean)
 return names.filter((n,j)=>names.findIndex(x=>norm(x)===norm(n))===j)
}
function ingredientRow(i={}){
return `<div class="part"><label>Ingredient<input placeholder="Eggs" list="pantryNames" required value="${esc(i.name)}"></label><label>Amount (optional)<input type="number" step="any" min="0.001" placeholder="As needed" value="${esc(i.qty??'')}"></label><label>Unit<select>${unitChoices(i.unit)}</select></label><button type="button" class="mini" aria-label="Remove ingredient" onclick="if(this.parentNode.parentNode.children.length>1)this.parentNode.remove();else alert('A recipe needs at least one ingredient.')">${icon(15)}</button></div>`
}

let readyOnly=false
function batch(id,s=state){return s.history.find(h=>'left-'+h.id===id)}
function free(h,except='',s=state){
return (h.left||0)-Object.entries(s.plan).filter(([k,v])=>k!==except&&!v.done&&v.id==='left-'+h.id).length
}
function useOne(s,id,k=''){
let h=batch(id,s)
if(!h||free(h,k,s)<1||k&&(s.plan[k]?.done||s.plan[k]?.id!==id))throw Error('No unreserved portion available')
h.left--
if(k)s.plan[k].done=true
}
function leftovers(){
let rows=state.history.filter(h=>h.left>0).map(h=>{
let n=free(h)
return `<div class="row lot"><div><b>${esc(h.name)}</b><p>Made ${fmt(h.date)} · ${h.left} left · ${h.left-n} planned</p></div>${n>0?btn('Use one','use:left-'+h.id)+btn('Discard one','discard:left-'+h.id,'danger'):''}</div>`
}).join('')
return rows?`<section class="panel"><h2>Leftovers</h2><p>Schedule one portion per slot in Meal Planner. Use planned portions from their calendar slot.</p>${rows}</section>`:''
}
function aisle(i){if(i.shoppingOnly)return 'Shopping only';if(i.bottle)return 'Liquor cabinet';
let n=norm(i.name)
if(/soap|detergent|paper towel|foil|trash bag/.test(n))return 'Household'
if(/frozen|ice cream/.test(n))return 'Frozen'
if(/drink|juice|soda|water/.test(n))return 'Beverages'
return group(state.inventory.find(x=>norm(x.name)===n)||i)
}
function sortedList(source=listRows()){
let last=''
return source.sort((a,b)=>aisle(a).localeCompare(aisle(b))||a.name.localeCompare(b.name)).map(i=>{
let g=aisle(i),heading=g===last?'':'<h2 class="aisle">'+esc(g)+'</h2>';last=g;return {...i,heading}
})
}
function theme(v){document.documentElement.dataset.mode=v;localStorage.setItem('mk-mode',v)}
async function checkVersion(){
let msg=$('versionStatus')
try{
let u=new URL('index.html',location.href);u.searchParams.set('check',Date.now())
let r=await fetch(u,{cache:'no-store'})
let version=(await r.text()).match(/Version ([0-9.]+)/)?.[1]
if(!r.ok||!version)throw Error()
let reg=await navigator.serviceWorker?.getRegistration()
if(reg)await reg.update()
msg.textContent='Installed 1.5.1 · Published '+version
if(version!=='1.5.1'&&confirm('Server shows version '+version+'. Load it now?'))location.assign(u)
}catch{msg.textContent='Could not check the server. Try again online.'}
}

let compact=true,hideCart=false,cart=new Set()
try{
 compact=localStorage.getItem('mk-view')!=='edit'
 cart=new Set(JSON.parse(localStorage.getItem('mk-cart')||'[]'))
}catch{}
function cartKey(i){return JSON.stringify([i.id.startsWith('auto:')?week:'manual',i.id,i.qty,i.unit])}
function markCart(k,on){
 if(on)cart.add(k);else cart.delete(k)
 try{localStorage.setItem('mk-cart',JSON.stringify([...cart].slice(-500)))}catch{}
}
// Preserve individual purchases for undo, even when they share one inventory row.
function receipts(lot){
 if(lot.originalQty!==lot.qty)return []
 if(Array.isArray(lot.receipts))return lot.receipts
 if(!lot.trip)return []
 return [{id:lot.id,name:lot.name,unit:lot.unit,qty:lot.qty,trip:lot.trip,manualItem:lot.manualItem}]
}
function checkedItems(){
 const bought=state.inventory.flatMap(receipts).filter(r=>r.trip===week)
 return [...bought,...state.manual.filter(i=>i.done&&i.stapleTrip===week)].map(i=>({...i,received:true}))
}
function recalcLot(lot){
 const total=lot.receipts.reduce((q,r)=>q+canonical(r.name,r.unit,r.qty).qty/factors[lot.unit][1],lot.baseQty)
 lot.qty=lot.originalQty=Number(total.toPrecision(15))
}
function restock(s,lot,quick,manual){
 const incoming=canonical(lot.name,lot.unit,lot.qty)
 const existing=!lot.expiry&&lot.unit!=='available'&&s.inventory.find(x=>
  !x.expiry&&canonical(x.name,x.unit,1).key===incoming.key)
 if(!existing){
  if(quick)Object.assign(lot,{trip:week,originalQty:lot.qty,manualItem:manual})
  s.inventory.push(lot)
  return
 }
 const parts=receipts(existing)
 if(!parts.length)existing.baseQty=existing.qty
 else if(!existing.receipts)existing.baseQty=0
 delete existing.trip
 delete existing.manualItem
 existing.receipts=parts
 if(quick)parts.push({id:lot.id,name:lot.name,unit:lot.unit,qty:lot.qty,trip:week,manualItem:manual})
 else existing.baseQty+=incoming.qty/factors[existing.unit][1]
 recalcLot(existing)
}
function receive(s,i,qty,expiry,quick=false){
 const manual=!i.id.startsWith('auto:')
 if(manual&&i.shoppingOnly){
  const row=s.manual.find(x=>x.id===i.id)
  if(row&&!row.done){row.done=true;row.stapleTrip=week}
  return
 }
 if(i.bottle&&manual){
 const row=s.manual.find(x=>x.id===i.id)
 if(!row||row.done)return
 const prior=bottleIn(i.name,s)
 setBottle(s,i.name,true)
 if(quick){
 row.done=true;row.stapleTrip=week
 if(!prior)row.addedBottle=s.inventory.find(x=>x.bottle&&norm(x.name)===norm(i.name)).id
 }else s.manual=s.manual.filter(x=>x.id!==i.id)
 return
 }
 if(manual&&stocked(i.name,s.inventory)){
 s.manual=s.manual.filter(x=>!x.stapleTrip||x.stapleTrip>=offset(today(),-30))
 let item=s.manual.find(x=>x.id===i.id)
 if(quick){item.done=true;item.stapleTrip=week}else s.manual=s.manual.filter(x=>x.id!==i.id)
 return
 }
 const lot={id:uid(),name:i.name,unit:i.unit,qty,expiry,category:s.inventory.find(x=>norm(x.name)===norm(i.name)&&groups.includes(x.category))?.category}
 restock(s,lot,quick,manual)
 if(manual){
 let m=s.manual.find(x=>x.id===i.id)
 m.qty=num(m.qty-qty)
 if(m.qty<=0)s.manual=s.manual.filter(x=>x.id!==i.id)
 }
}
function undoReceipt(s,id){
 let item=s.manual.find(x=>x.id===id&&x.done&&x.stapleTrip===week)
 if(item){if(!item.shoppingOnly&&item.bottle&&item.addedBottle)s.inventory=s.inventory.filter(x=>!x.bottle||x.id!==item.addedBottle);delete item.addedBottle;delete item.done;delete item.stapleTrip;return}
 const lot=s.inventory.find(x=>receipts(x).some(r=>r.id===id&&r.trip===week))
 if(!lot)return
 const purchase=receipts(lot).find(r=>r.id===id)
 if(lot.receipts){
  lot.receipts=lot.receipts.filter(r=>r.id!==id)
  recalcLot(lot)
 }
 if(!lot.receipts||!lot.qty)s.inventory=s.inventory.filter(i=>i.id!==lot.id)
 if(purchase.manualItem)s.manual.push({id:uid(),name:purchase.name,unit:purchase.unit,qty:purchase.qty})
}
async function quickBuy(box){
 let key=box.dataset.cart
 if(busy){box.checked=!box.checked;return}
 let item=listRows().find(i=>cartKey(i)===key)
 if(box.checked&&item){
 await commit(s=>receive(s,item,item.qty,'',true))
 if(!listRows().some(i=>cartKey(i)===key))markCart(key,false)
 }else if(!box.checked)await commit(s=>undoReceipt(s,key))
 if(box.isConnected)box.checked=!box.checked
}

function shopPage(edit){
 const done=checkedItems(),rows=sortedList([...listRows(),...done]),n=done.length
 return `<h1>Shopping List</h1><div class="switch">
 <button id="quickBtn" aria-pressed="${compact}" onclick="shopMode(true)">Shopping</button>
 <button id="editBtn" aria-pressed="${!compact}" onclick="shopMode(false)">Edit &amp; restock</button></div>
 <section id="quick" ${compact?'':'hidden'}>
 <div class="cartbar"><div><small>${fmt(week)} – ${fmt(offset(week,6))}</small><br><strong id="cartTotal">${rows.length-n} left · ${n} purchased</strong></div>
 <label><input type="checkbox" id="hideCart" ${hideCart?'checked':''} onchange="hideCart=this.checked;refreshCart()">Hide checked</label></div>
 <div class="panel slip">${rows.map(i=>{
 let checked=i.received,key=checked?i.id:cartKey(i)
 return i.heading+`<label class="grocery"><input type="checkbox" data-cart="${esc(key)}" ${checked?'checked':''} onchange="quickBuy(this)"><span>${esc(i.name)}${!checked&&cart.has(key)?' (previously checked)':''}</span><b>${i.shoppingOnly?quantity(i.qty,i.unit):i.bottle?'Bottle':stocked(i.name)?'Staple':quantity(i.qty,i.unit)}</b></label>`
 }).join('')||'<p>Nothing to buy.</p>'}</div>
 <p id="complete" hidden>Shopping complete.</p>
 <p class="muted">Check to stock the listed amount immediately. Staples and shopping-only items simply check off. Uncheck to undo. For a different amount, use Edit &amp; restock before checking.</p></section>
 <section id="editShop" ${compact?'hidden':''}>${edit}</section>`
}
function shopMode(quick){
 compact=quick
 try{localStorage.setItem('mk-view',quick?'quick':'edit')}catch{}
 $('quick').hidden=!quick;$('editShop').hidden=quick
 $('quickBtn').setAttribute('aria-pressed',String(quick));$('editBtn').setAttribute('aria-pressed',String(!quick))
 refreshCart()
}
function refreshCart(){
 let total=0,n=0,head
 for(let el of document.querySelectorAll('.slip > *')){
 if(el.matches('.aisle')){head=el;head.hidden=true;continue}
 if(!el.matches('.grocery'))continue
 let checked=el.querySelector('input').checked
 total++;if(checked)n++
 el.hidden=hideCart&&checked
 if(!el.hidden&&head)head.hidden=false
 }
 $('cartTotal').textContent=(total-n)+' left · '+n+' purchased'
 $('complete').hidden=!(total&&n===total&&hideCart)
 document.querySelectorAll('[data-badge]').forEach(b=>b.hidden=!cart.has(b.dataset.badge))
}

function importerSettings(){
 return `<section class="panel"><h2>Recipe importer</h2>
 <p>Import public HTTPS recipe links through your private Worker. Only the recipe address without query parameters is sent with your key. These settings stay on this device and are excluded from backups.</p>
 <label>Worker address<input id="workerHost" type="url" placeholder="https://your-worker.example.workers.dev" value="${esc(localStorage.getItem('mk-host')||'')}"></label>
 <label>Import key<input id="workerKey" type="password" autocomplete="off" placeholder="${localStorage.getItem('mk-key')?'Saved · leave blank to keep':'Enter your private key'}"></label>
 <button onclick="configureImport(false)">Save connection</button> <button onclick="configureImport(true)">Disconnect</button>
 <p role="status" id="connectionStatus"></p></section>`
}
function configureImport(clear){
 const status=$('connectionStatus'),host=$('workerHost'),key=$('workerKey')
 if(clear){
  for(const k of ['mk-host','mk-key'])localStorage.removeItem(k)
  host.value=key.value=key.placeholder=''
  status.textContent='Disconnected.';return
 }
 const value=host.value.trim().toLowerCase().replace(/\/$/,'')
 if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(value)){status.textContent='Enter the HTTPS workers.dev address without a path.';return}
 const token=key.value.trim()||(value===localStorage.getItem('mk-host')&&localStorage.getItem('mk-key'))
 if(!token||!/^\S{32,128}$/.test(token)){status.textContent='Enter a new 32–128 character import key for this address.';return}
 localStorage.setItem('mk-host',value);localStorage.setItem('mk-key',token)
 key.value='';key.placeholder='Saved · leave blank to keep'
 status.textContent='Saved. Preview a link in My Recipes to test.'
}
async function onlineRecipe(address){
 const host=localStorage.getItem('mk-host'),token=localStorage.getItem('mk-key')
 if(!host||!token)throw Error('Set up the recipe importer in Settings or paste the recipe.')
 address.search=''
 const response=await fetch(host+'/import',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'X-Recipe-URL':address.href},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error(({401:'Check your import key in Settings.',422:'Use a public HTTPS recipe URL without credentials or a custom port.',403:'Importer access denied. Check the connection.',502:'The publisher could not be reached or declined the request.',424:'No readable recipe card was found.',429:'Please wait and try again.'})[response.status]||'The site could not be read.')
 const r=await response.json()
 if(!r?.recipeIngredient?.length||!r?.recipeInstructions?.length)throw Error('No recipe found.')
 return r
}
// Photos are optional images stored locally with the recipe, never sent in AI context.
const photoLimit=620000
function safePhotoLink(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.href.length<=2048}catch{return false}
}
// Recipe provenance is separate from photo credit, and survives private backups.
function validSource(s){
 return s==null||!!(s&&['web','ai','manual','pasted','adapted'].includes(s.kind)&&typeof s.label==='string'&&s.label.length<=150&&typeof s.url==='string'&&(!s.url||safePhotoLink(s.url))&&(s.kind!=='web'||!!s.url))
}
function webSource(url){const u=cleanAddress(url);u.search='';return {kind:'web',label:u.hostname.replace(/^www\./,''),url:u.href}}
function sourceText(r){const s=r?.source;return s&&validSource(s)?({web:'Published recipe · ',ai:'AI-generated · ',manual:'',pasted:'',adapted:'Adapted from · '}[s.kind]+s.label):'Source not recorded'}
function sourceHTML(r){const s=r?.source;return '<p class="recipeSource"><small>Source: '+(s&&validSource(s)&&s.url?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(sourceText(r))+'</a>':esc(sourceText(r)))+'</small></p>'}
function validPhoto(p){
 return p==null||!!(p&&typeof p==='object'&&['personal','source','reference'].includes(p.kind)&&typeof p.data==='string'&&p.data.length<=photoLimit&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.data)&&
 typeof p.credit==='string'&&p.credit.length<=300&&typeof p.license==='string'&&p.license.length<=100&&
 typeof p.link==='string'&&(!p.link||safePhotoLink(p.link))&&typeof p.licenseLink==='string'&&(!p.licenseLink||safePhotoLink(p.licenseLink))
 )
}
function photoThumb(r){
 const p=r?.photo
 return p&&validPhoto(p)?'<img class="photoThumb" loading="lazy" decoding="async" src="'+esc(p.data)+'" alt="">':''
}
function publisherReference(p){
 try{const u=new URL(p?.link);return p.kind==='reference'&&!p.license&&safePhotoLink(p.link)&&((u.hostname==='brianlagerstrom.com'&&/^\/recipes\/[a-z0-9-]+\/?$/.test(u.pathname)&&p.credit==='Brian Lagerstrom')||(u.hostname==='www.acouplecooks.com'&&/^\/[a-z0-9-]+\/?$/.test(u.pathname)&&p.credit==='A Couple Cooks')||['liquor.com','www.liquor.com'].includes(u.hostname)&&(/^\/recipes\/[a-z0-9-]+\/?$/.test(u.pathname)||/^\/[a-z0-9-]+-\d+\/?$/.test(u.pathname))&&p.credit.startsWith('Liquor.com'))}catch{return false}
}
function photoFigure(r,style='',showCredit=true){
 const p=r?.photo
 if(!p||!validPhoto(p))return ''
 const attribution=p.kind==='personal'?'My photo':p.kind==='source'?'Source recipe photo':publisherReference(p)?'Publisher reference photo · rights not verified · personal use only':'Reference image · may differ from this recipe'
 const link=p.link&&safePhotoLink(p.link)?'<a href="'+esc(p.link)+'" target="_blank" rel="noopener noreferrer">'+esc(p.credit||'Image source')+'</a>':esc(p.credit)
 const license=p.licenseLink&&safePhotoLink(p.licenseLink)?'<a href="'+esc(p.licenseLink)+'" target="_blank" rel="noopener noreferrer">'+esc(p.license)+'</a>':esc(p.license)
 return `<figure class="recipePhoto ${style}"><img loading="lazy" decoding="async" src="${esc(p.data)}" alt="${esc((p.kind==='reference'?'Reference image for ':'Photo of ')+r.name)}">${showCredit?'<figcaption>'+attribution+(link?' · '+link:'')+(license?' · '+license:'')+'</figcaption>':''}</figure>`
}
function photoEditor(photo,id){
 const cocktail=id==='mixPhotoEditor'||(id==='ideaPhotoEditor'&&discovered?.kind==='cocktail')
 return `<div class="photoEditor" id="${id}"><div class="photoPreview">${photoFigure({name:'Recipe',photo})}</div>
 <label class="photoPicker">${photo?'Replace photo':'Add photo (optional)'}<input type="file" accept="image/*" onchange="pickPhoto(this)"></label>
 <button type="button" class="secondary" onclick="removePhoto(this)" ${photo?'':'hidden'}>Remove photo</button>
 <label>Photo search source<select class="photoSource"><option value="all">Best matches (multiple sources)</option>${cocktail?'<option value="liquor">Liquor.com only</option><option value="couple">A Couple Cooks only</option>':''}<option value="openverse">Openverse (Flickr and other collections)</option><option value="commons">Wikimedia Commons</option></select></label>
 <button type="button" class="secondary" onclick="findReferencePhoto(this)">Find reference photos</button> <button type="button" class="secondary" onclick="photoFromPage(this)">Photo from recipe link</button>
 <div class="photoChoices" hidden></div>
 <small class="photoStatus" role="status">Photos stay on this device and in private backups.</small></div>`
}
function storeEditorPhoto(el,photo){
 el.photo=validPhoto(photo)?photo:null;clearChoices(el)
 el.querySelector('.photoPreview').innerHTML=photoFigure({name:'Recipe',photo:el.photo})
 el.querySelector('button').hidden=!el.photo
 el.closest('form')?.setAttribute('data-dirty','1')
}
function removePhoto(btn){const el=btn.closest('.photoEditor');el.photoRev=(el.photoRev||0)+1;storeEditorPhoto(el,null);if(el.id==='ideaPhotoEditor'&&discovered)discovered.draft.photo=null;el.photoBusy=false;el.querySelector('input').value='';el.querySelector('.photoStatus').textContent='Photo removed from draft.'}
async function photoFromFile(file){
 if(!file||!/^image\//.test(file.type)||file.size>20*1024*1024)throw Error('Choose a supported photo under 20 MB.')
 const u=URL.createObjectURL(file)
 try{
  const img=new Image();img.src=u;await img.decode()
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>60000000)throw Error('Photo is too large.')
  const scale=Math.min(1,960/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
  const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height)
  let data=canvas.toDataURL('image/jpeg',.78)
  if(data.length>photoLimit)data=canvas.toDataURL('image/jpeg',.52)
  const p={kind:'personal',data,credit:'',license:'',link:'',licenseLink:''}
  if(!validPhoto(p))throw Error('Could not resize this image. Try a smaller photo.')
  return p
 }finally{URL.revokeObjectURL(u)}
}
async function pickPhoto(input){
 const file=input.files?.[0];if(!file)return
 const el=input.closest('.photoEditor'),rev=el.photoRev=(el.photoRev||0)+1,status=el.querySelector('.photoStatus')
 clearChoices(el);status.textContent='Preparing photo…';el.photoBusy=true
 try{
  const p=await photoFromFile(file)
  if(!el.isConnected||rev!==el.photoRev)return
  storeEditorPhoto(el,p);if(el.id==='ideaPhotoEditor'&&discovered)discovered.draft.photo=p;status.textContent='Photo ready. Save to keep it.'
 }catch(e){if(el.isConnected&&rev===el.photoRev)status.textContent=e.message||'Could not read this photo.'}
 finally{if(rev===el.photoRev)el.photoBusy=false;input.value=''}
}
async function photoFromPage(btn){
 const el=btn.closest('.photoEditor'),status=el.querySelector('.photoStatus')
 if(el.photoBusy)return
 const raw=prompt('Paste a public HTTPS recipe page. The importer will request the page and its photo for private reference. This leaves your recipe unchanged.')
 if(!raw)return
 const rev=el.photoRev=(el.photoRev||0)+1
 el.photoBusy=true;btn.disabled=true
 try{
  const page=cleanAddress(raw);page.search=''
  status.textContent='Checking the recipe page…'
  const {photo}=await onlineRecipe(page)
  if(!el.isConnected||el.photoRev!==rev)return
  if(!photo||!validPhoto(photo)||photo.kind!=='source'||!photo.link)throw Error('No usable photo on this page. Try another recipe link or add a photo from your device.')
  showChoices(el,'recipe page',[photo],true)
 }catch(e){if(el.photoRev===rev)status.textContent=e.message}
 finally{if(el.photoRev===rev)el.photoBusy=false;btn.disabled=false}
}
async function findReferencePhoto(btn,more=false){
 const el=btn.closest('.photoEditor'),status=el.querySelector('.photoStatus')
 const form=el.closest('form'),suggested=el.id==='ideaPhotoEditor'?discovered?.draft.name:form?.elements.namedItem('name')?.value||form?.elements.namedItem('title')?.value
 const cocktail=el.id==='mixPhotoEditor'||(el.id==='ideaPhotoEditor'&&discovered?.kind==='cocktail')
 const source=more?el.lastSearch.source:el.querySelector('.photoSource')?.value||'all'
 const provider=({all:cocktail?'A Couple Cooks, Wikimedia Commons and Openverse':'Brian Lagerstrom, Wikimedia Commons and Openverse',liquor:'Liquor.com',couple:'A Couple Cooks',commons:'Wikimedia Commons',openverse:'Openverse (Flickr and other collections)'})[source]||'the selected photo service'
 const q=more?el.lastSearch.phrase:prompt('Find a reference photo using '+provider+'. Only the search phrase you enter is shared with the selected search service(s); the photo may not depict the exact recipe.'+((source==='couple'||source==='liquor'||source==='all')?' Publisher photos are for your private reference; reuse rights are not verified.':'')+' Enter a dish or drink name.',cocktail&&suggested&&!/cocktail/i.test(suggested)?suggested+' cocktail':suggested||'')
 if(q===null||!q.trim())return
 const phrase=q.trim()
 if(phrase.length>100){status.textContent='Enter a shorter name.';return}
 const host=localStorage.getItem('mk-host'),token=localStorage.getItem('mk-key')
 if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(host)||!token){status.textContent='Connect your recipe importer in Settings first.';return}
 const rev=el.photoRev=(el.photoRev||0)+1
 clearChoices(el);btn.disabled=true;el.photoBusy=true;status.textContent='Looking for reference photos…'
 try{
  const response=await fetch(host+(source==='commons'?'/photo':'/photos')+'?choices=4&source='+encodeURIComponent(source)+(source==='all'?(cocktail?'&kind=cocktail':'&kind=meal'):'')+(more?'&page=2':''),{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token},body:phrase,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(16000)})
  if(!response.ok)throw Error(({401:'Check the importer key in Settings.',403:'The photo service needs an update or connection check. Try Wikimedia Commons or add your own photo.',429:'Photo service is busy. Try again later.',502:'The photo service could not be reached. Try another source later or add your own photo.'})[response.status]||'Reference photo unavailable.')
  const result=await response.json()
  if(!el.isConnected||rev!==el.photoRev)return
  const choices=await rankReferencePhotos(Array.isArray(result.photos)?result.photos:[result.photo])
  if(!el.isConnected||rev!==el.photoRev)return
  showChoices(el,phrase,choices)
  if(!more&&source!=='couple'&&source!=='liquor'&&el.choices.length&&el.querySelector('.photoChoices').insertAdjacentHTML){
   el.lastSearch={phrase,source}
   el.querySelector('.photoChoices').insertAdjacentHTML('beforeend','<button type="button" class="secondary" onclick="findReferencePhoto(this,true)">More photos</button>')
  }
  if(Array.isArray(result.notices))status.textContent+=' '+result.notices.join(' ')
 }catch(e){if(el.isConnected&&rev===el.photoRev)status.textContent=e.message||'Reference photo unavailable.'}
 finally{if(rev===el.photoRev)el.photoBusy=false;btn.disabled=false}
}
function clearChoices(el){
 el.choices=[]
 const box=el.querySelector('.photoChoices')
 if(box){box.hidden=true;box.innerHTML=''}
}
async function rankReferencePhotos(photos){
 if(typeof Image==='undefined')return photos
 const ranked=await Promise.all(photos.slice(0,4).map(async photo=>{
  if(!validPhoto(photo)||!photo)return null
  try{
   const image=new Image()
   image.src=photo.data
   if(image.decode)await image.decode()
   const w=image.naturalWidth,h=image.naturalHeight
   if(!w||!h)return null
   // Favor detail remaining after the card's landscape crop.
   const width=Math.min(w,h*1.6)
   return {photo,score:Math.min(width,960)+(publisherReference(photo)?120:0)}
  }catch{return null}
 }))
 return ranked.filter(Boolean).sort((a,b)=>b.score-a.score).map(x=>x.photo)
}
function showChoices(el,phrase,results,page=false){
 clearChoices(el)
 const status=el.querySelector('.photoStatus'),box=el.querySelector('.photoChoices')
 for(const p of results){
  if(p&&validPhoto(p)&&p.link&&(page?p.kind==='source':p.kind==='reference'&&(p.license||publisherReference(p)))&&!el.choices.some(x=>x.data===p.data||x.link===p.link)&&p.data!==el.photo?.data&&p.link!==el.photo?.link)el.choices.push(p)
  if(el.choices.length===4)break
 }
 const n=el.choices.length
 if(!n){status.textContent='No new reference photos found. Try a different search or add your own.';return}
 box.innerHTML='<div class="photoGrid">'+el.choices.map((photo,j)=>`<div>${photoFigure({name:phrase,photo})}<button type="button" onclick="acceptReference(this,${j})" aria-label="Use photo ${j+1} by ${esc(photo.credit||'Image source')}">Use this photo</button></div>`).join('')+'</div><div class="row"><button type="button" class="secondary" onclick="discardReference(this)">'+(el.photo?'Keep current photo':'Continue without photo')+'</button></div>'
 box.hidden=false
 status.textContent=n+' reference '+(n===1?'photo':'photos')+' for “'+phrase+'”. Choose one or search again.'
}
function acceptReference(btn,index){
 const el=btn.closest('.photoEditor'),p=el.choices?.[index]
 if(!p||el.photoBusy||!validPhoto(p))return
 storeEditorPhoto(el,p)
 if(el.id==='ideaPhotoEditor'&&discovered)discovered.draft.photo=p
 el.querySelector('.photoStatus').textContent='Photo selected. Save to keep it.'
}
function discardReference(btn){
 const el=btn.closest('.photoEditor')
 clearChoices(el);el.querySelector('.photoStatus').textContent=el.photo?'Current photo kept.':'No photo selected.'
}
function initPhotoEditor(id,photo){const el=$(id);if(el){el.photo=photo||null;el.photoRev=0;el.photoBusy=false}}
function editorPhoto(id){const el=$(id);if(el?.photoBusy)throw Error('Wait for the photo to finish preparing.');return el?.photo||null}

function creditedPaste(url){
 const source=webSource(url)
 return {kind:'pasted',label:'User-provided copy · '+source.label.slice(0,120),url:source.url}
}
function searchAllrecipes(){
 const words=prompt('What would you like to search for on Allrecipes? Only the words you enter will be sent to Allrecipes.')?.trim()
 if(words)window.open('https://www.allrecipes.com/search?q='+encodeURIComponent(words),'_blank','noopener,noreferrer')
}
function importUI(){
return `<details class="panel"><summary>Import from a website</summary>
<p><button type="button" class="secondary" onclick="searchAllrecipes()">Search Allrecipes ↗</button> <a href="https://www.allrecipes.com/" rel="noopener noreferrer" target="_blank">Browse Allrecipes ↗</a> · <a href="https://brianlagerstrom.com/" rel="noopener noreferrer" target="_blank">Browse Brian Lagerstrom ↗</a></p>
<p>Paste a public HTTPS recipe link from any publisher. Use the recipe page itself, not a search or share link. If the site blocks access, copy the recipe into the box below, including its Ingredients and Directions headings. Keep the original URL above the pasted text to credit the source.</p>
<label>Recipe URL<input id="recipeURL" type="url" placeholder="https://…"></label>
<label>Or paste the recipe<textarea id="recipeCopy" placeholder="Recipe title&#10;Serves 4&#10;Ingredients&#10;1 cup rice&#10;Instructions&#10;1. …"></textarea></label>
<label>Or open a saved HTML page<input type="file" id="pageFile" accept=".html,.htm,text/html"></label><small>Pasted text takes priority, then a saved page, then the URL. Online imports also try to include the source photo. Set up live imports in Settings. Three sample links also have offline adaptations.</small><br><button onclick="readRecipe(this)">Preview in editor</button><p role="status" id="importMsg"></p></details>`
}
function parseLine(raw){
 let text=raw.replace(/[⁄∕]/g,'/').replace(/(\d)\s*\/\s*(\d)/g,'$1/$2').replace(/\s*\([^()]*\$[^()]*\)\s*$/,'').trim().replace(/^[•*-]\s*/,'').replace(/[½¼¾⅓⅔⅛⅜⅝⅞]/g,c=>' '+['1/2','1/4','3/4','1/3','2/3','1/8','3/8','5/8','7/8']['½¼¾⅓⅔⅛⅜⅝⅞'.indexOf(c)]).trim()
 let m=text.match(/^(?:(\d+)[ -]+)?(\d+)\/(\d+)\s*(.*)$/)
 let qty,name
 if(m){qty=Number(m[1]||0)+Number(m[2])/Number(m[3]);name=m[4]}
 else{m=text.match(/^(\d*\.?\d+)\s*(.*)$/);qty=m?Number(m[1]):0;name=m?m[2]:text}
 name=name.replace(/^\(\d+(?:\.\d+)?\s*(?:g|kg|ml|oz)\)\s+/i,'')
 let word=name.split(/\s+/)[0].toLowerCase().replace(/\.$/,'')
 let map={cups:'cup',tablespoon:'tbsp',tablespoons:'tbsp',tbsps:'tbsp',teaspoon:'tsp',teaspoons:'tsp',tsps:'tsp',pounds:'lb',pound:'lb',lbs:'lb',ounce:'oz',ounces:'oz',gram:'g',grams:'g',kilogram:'kg',kilograms:'kg',milliliters:'ml',liters:'l',liter:'l',gallon:'gal',gallons:'gal'}
 let unit=Object.hasOwn(map,word)?map[word]:units.includes(word)?word:''
 if(unit)name=name.slice(name.split(/\s+/)[0].length).trim().replace(/^\s*\/\s*[\d.]+\s*(?:lb|oz|tbsp|tsp|cups?|g|ml)\b\s*/i,'')
 if(unit)name=name.replace(/^\(\d+(?:\.\d+)?\s*(?:g|kg|ml|oz\.?|ounces?)(?:\s*\/\s*\d*(?:g|ml))?\)\s*/i,'')
 if(/^(?:plus\b|[-–—]|to\s+\d|\d+\s*(?:ounce|oz|lb)|(?:fl\.?\s*oz|fluid ounces?|quarts?|pints?|qt|pt)\b)/i.test(name))return {name:raw,qty:'',unit:'each'}
 if(!name||!Number.isFinite(qty)||qty<=0||/^[-–(]|^to \d/.test(name))return {name:raw,qty:'',unit:'each'}
 return {name,qty:num(qty),unit:unit||'each'}
}
function linesOf(x){
 if(Array.isArray(x))return x.flatMap(linesOf)
 if(typeof x==='string')return x.split(/\n+/).map(s=>s.trim()).filter(Boolean)
 return x?linesOf(x.itemListElement||x.text||x.name||''):[]
}
function recipeText(s){
 const symbols={amp:'&',nbsp:' ',quot:'"',apos:"'",frac12:'½',frac14:'¼',frac34:'¾',ndash:'–',rsquo:'’'}
 return String(s??'').replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&(#x[\da-f]+|#\d+|[a-z0-9]+);/gi,(token,k)=>{
  if(k[0]!=='#')return Object.hasOwn(symbols,k.toLowerCase())?symbols[k.toLowerCase()]:token
  const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1))
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):token
 }).replace(/[ \t]+/g,' ').trim()
}
function webData(html){
 const nodes=[],ids=new Map()
 for(const m of html.matchAll(/<script\b[^>]*(?:application\/ld\+json|__NEXT_DATA__)[^>]*>([\s\S]*?)<\/script\s*>/gi)){
  const raw=m[1].trim().replace(/^<!--|-->$/g,'').trim().replace(/;$/,'')
  try{nodes.push(JSON.parse(raw))}catch{try{nodes.push(JSON.parse(raw.replace(/&quot;/gi,'"')))}catch{}}
 }
 const candidates=[]
 for(let j=0;j<nodes.length&&j<30000;j++){
  const n=nodes[j]
  if(!n||typeof n!=='object')continue
  if(typeof n['@id']==='string'&&Object.keys(n).length>1)ids.set(n['@id'],n)
  if([n['@type']].flat().some(t=>/(^|[/#:])Recipe$/i.test(String(t)))||n.recipeInstructions&&n.recipeIngredient)candidates.push(n)
  for(const child of Object.values(n))if(child&&typeof child==='object'&&nodes.length<30000)nodes.push(child)
 }
 let remaining=4000
 function unpack(value,depth=0){
  if(--remaining<0)throw Error("Recipe too complex")
  if(depth>12)return []
  if(Array.isArray(value))return value.flatMap(x=>unpack(x,depth+1))
  if(typeof value==='string')return linesOf(recipeText(value))
  if(!value||typeof value!=='object')return []
  const n=ids.get(value['@id'])||value
  return unpack(n.itemListElement||n.item||n.text||n['@value']||n.name,depth+1)
 }
 for(const r of candidates){
  const recipeIngredient=unpack(r.recipeIngredient||r.ingredients),recipeInstructions=unpack(r.recipeInstructions||r.instructions)
  if(!recipeIngredient.length||!recipeInstructions.length)continue
  const mins=t=>{const m=String(t||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/i);return m?60*Number(m[1]||0)+Number(m[2]||0):0}
  const duration=mins(r.prepTime)+mins(r.cookTime)
  return {...r,name:recipeText(r.name),recipeIngredient,recipeInstructions,recipeYield:[r.recipeYield||r.yield].flat()[0],totalTime:r.totalTime||(duration?'PT'+duration+'M':'')}
 }
 throw Error('No readable recipe found.')
}
function cleanAddress(input){
 const u=new URL(input.replaceAll('\\','').trim())
 if(u.username||u.password||u.port||u.protocol!=='https:')throw Error('Use an HTTPS recipe link.')
 for(let k of [...u.searchParams.keys()])if(/^(utm_|gad_|gclid$|gbraid$|fbclid$)/i.test(k))u.searchParams.delete(k)
 u.hash=''
 return u
}
function included(u){
 const key=u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/$/,'')
 if(key==='tastesbetterfromscratch.com/creamy-tomato-and-spinach-tortellini-soup')return {
 source:'Tastes Better From Scratch',name:'Creamy Tortellini Soup',recipeYield:4,totalTime:'PT25M',recipeCategory:'Soup',tool:['Large saucepan'],
 recipeIngredient:['1 tbsp olive oil','1 tbsp butter','1 onion','2 garlic cloves','Crushed red pepper flakes, to taste','1/4 cup flour','3 cups vegetable broth','14.5 oz diced tomatoes','8 oz tomato sauce','1/2 tsp dried basil','1 tsp Italian seasoning','Salt, to taste','Black pepper, to taste','8 oz cheese tortellini','1/2 cup grated Parmesan','1 1/2 cups spinach','1/2 cup heavy cream','1/4 cup fresh basil'],
 recipeInstructions:['Dice the onion and mince the garlic. Soften the onion in butter and oil over medium heat for about 5 minutes.','Add garlic and a pinch of chili flakes if desired. Cook the flour into the mixture for a minute, stirring.','Whisk in broth gradually. Add both tomato products, dried herbs, salt and pepper.','Bring to a low boil and cook the pasta until tender according to its package.','Take the pan off the burner. Fold in spinach, cheese and cream. Finish with chopped fresh basil.']}
 if(key==='delish.com/cooking/recipe-ideas/a54465/easy-chicken-quesadilla-recipe')return {
 source:'Delish',name:'Chicken quesadillas',recipeYield:4,totalTime:'PT40M',recipeCategory:'Dinner',tool:['Skillet'],
 recipeIngredient:['6 tbsp vegetable oil','2 bell peppers','0.5 onion','0.5 tsp kosher salt','1 lb chicken breast','0.5 tsp chili powder','0.5 tsp cumin','0.5 tsp oregano','4 flour tortillas','2 cups Monterey Jack cheese','2 cups cheddar cheese','1 avocado','2 scallions'],
 recipeInstructions:['Slice peppers, onion, avocado and scallions. Cut chicken into strips on a separate board. Grate the cheeses.','Soften peppers and onion in a tablespoon of oil for about five minutes, then set aside. Season to taste.','Use another tablespoon of oil to sauté chicken with the spices and salt until fully cooked, about eight minutes. Empty the pan.','For each tortilla, warm a tablespoon of oil. Layer cheese, chicken, vegetables, avocado and scallions over one half. Fold and toast both sides until crisp and melted.','Cut into wedges. Add sour cream if desired.']}
 if(key==='joyfoodsunshine.com/the-most-amazing-chocolate-chip-cookies')return {
 source:'JoyFoodSunshine',name:'Chocolate chip cookies',recipeYield:36,totalTime:'PT30M',recipeCategory:'Dessert',tool:['Mixer','Baking sheet'],
 recipeIngredient:['1 cup salted butter','1 cup granulated sugar','1 cup light brown sugar','2 tsp vanilla extract','2 eggs','3 cups all-purpose flour','1 tsp baking soda','0.5 tsp baking powder','1 tsp sea salt','2 cups semisweet chocolate chips'],
 recipeInstructions:['Heat oven to 375°F (190°C). Prepare three trays with baking parchment.','Whisk the flour with both leaveners and salt.','Beat softened butter with the sugars, using packed brown sugar. After about a minute, beat in eggs and vanilla until fluffy.','Work in the flour mixture briefly, then fold in chocolate chips.','Divide into 36 roughly two-tablespoon portions. Leave room between them on the trays.','Bake for 8–10 minutes, just until the edges begin to color.','Allow five minutes on the trays before moving to a rack.']}
}
function copiedData(text){
 text=text.replace(/^(ingredients|instructions|directions|method|preparation)\s*:\s*(?=\S)/gim,'$1\n').replace(/\r/g,'')
 let lines=linesOf(text.replaceAll('\u00a0',' ')).map(l=>l.replace(/^[#•▢☐✓*▪▣□◻\s]+/,'').trim()).filter(Boolean)
 let a=-1,b=-1
 for(let j=0;j<lines.length;j++){
 if(/^((?:recipe )?ingredients(?: list| needed| for .{1,65})?|what you need|you will need|what you(?:'|’)ll need)\s*:?$/i.test(lines[j]))a=j
 if(a>=0&&/^(instructions|directions|method|preparation|steps|how to make it|recipe directions|cooking instructions|recipe instructions|procedure|how to prepare|directions for preparation)\s*:?$/i.test(lines[j])){b=j;break}
 }
 if(a<0||b<0)throw Error('Paste the recipe card with its ingredient and direction headings on separate lines.')
 let tail=lines.slice(b+1),end=tail.findIndex(l=>/^(see how we calculate|notes|nutrition|readers also read|i made it|recipe notes|rate it|email me|did you|last step:|more recipes|related recipes|leave a|recipe tips|storage tips|tried this|save this recipe|print recipe|share this|made this|comments|tips and variations|tips & tricks)\b/i.test(l)||/^last step:$/i.test(l))
 let meta=lines.slice(0,b).join(' ')
 let time=meta.match(/\btotal(?: time)?\s*:?\s*(?:(\d+)\s*h(?:ours?|rs?)?\b\s*(?:and\s*)?)?(?:(\d+)\s*m(?:in(?:ute)?s?)?\b)?/ig)?.filter(x=>/\d/.test(x)).pop()||''
 let h=time.match(/(\d+)\s*h/i),m=time.match(/(\d+)\s*m/i)
 let range='(\\d+(?:\\s*(?:to|[-–—])\\s*\\d+)?)'
 let y=meta.match(new RegExp('(?:serves|servings|yields?|makes)\\s*:?\\s*'+range,'i'))?.[1]||meta.match(new RegExp(range+'\\s+servings?\\b','i'))?.[1]
 let ingredients=lines.slice(a+1,b)
 let nut=ingredients.findIndex(l=>/^nutrition information/i.test(l))
 if(nut>=0){
 let finish=ingredients.findIndex((l,i)=>i>nut&&/^powered by/i.test(l))
 if(finish>=0)ingredients.splice(nut,finish-nut+1)
 }
 let extras=ingredients.findIndex(l=>/^(video|add to google favorites|cook mode|topping combinations:)\b/i.test(l)||/^topping combinations:$/i.test(l))
 if(extras>=0)ingredients=ingredients.slice(0,extras)
 ingredients=ingredients.filter(l=>!/^((US Customary|Cups|Metric|[123]x)\s*)+$/i.test(l)&&! /^(optional toppings|for serving|for the .+ variation)$/i.test(l)&&!/^servings?\s*:?\s*\d|^image:|^iframe|^[-* ]+$|:$/i.test(l))
 let stepLines=tail.slice(0,end<0?undefined:end).filter(l=>!/^step\s*\d+$|^image\b|^iframe|^photo:|^\*|\| Sally/i.test(l))
 return {name:a&&lines[0].length<110?lines[0]:'',recipeYield:y,totalTime:h||m?'PT'+(h?.[1]||0)+'H'+(m?.[1]||0)+'M':'',recipeIngredient:ingredients,recipeInstructions:stepLines}
}
function cardMarkup(html){
 // Read common recipe card markup without executing HTML or loading page resources.
 const clean=t=>t.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&frac12;|&#189;/gi,'½').replace(/&frac14;|&#188;/gi,'¼').replace(/&frac34;|&#190;/gi,'¾').replace(/\s+/g,' ').trim()
 const ingredients=[],steps=[]
 for(const m of html.matchAll(/<(li|p|span|div)\b([^>]*(?:itemprop=["']recipe(?:Ingredient|Instructions)["']|class=["'][^"']*\b(?:wprm-recipe-ingredient|wprm-recipe-instruction-text|tasty-recipes-ingredient|tasty-recipes-instruction|recipe-ingredient|recipe-step|recipe-instruction|mv-create-ingredients-list-item|mv-create-instructions-list-item|ingredient-item|instruction-step)(?=["'\s]))[^>]*)>([\s\S]*?)<\/\1\s*>/gi)){
  const value=clean(m[3])
  if(value)(/ingredient/i.test(m[2])?ingredients:steps).push(value)
 }
 if(ingredients.length&&steps.length)return {name:clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||''),recipeIngredient:ingredients,recipeInstructions:steps}
}
function readPage(html){
 try{return webData(html)}catch{
 html=html.replace(/<(script|style|noscript|svg|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
 const card=cardMarkup(html)
 const photo=html.match(/<meta\b[^>]*(?:property|name)=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1]
 if(card){
  const text=recipeText(html.replace(/<\/?(?:li|h[1-6]|br|p|div|tr)\b[^>]*>/gi,'\n'))
  try{const hints=copiedData(text);card.recipeYield=hints.recipeYield;card.totalTime=hints.totalTime}catch{}
  return {...card,image:photo}
 }
 let plain=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/?(?:li|h[1-6]|br|p|div|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&frac12;/gi,'½')
 let data=copiedData(recipeText(plain));data.image=photo
 let title=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
 if(title)data.name=recipeText(title)
 return data
 }
}
async function readRecipe(button){
 let msg=$('importMsg'),f=$('recipe'),copy=$('recipeCopy').value.trim(),url=$('recipeURL').value.trim()
 if(f.dataset.dirty&&!confirm('Replace your unsaved recipe draft?'))return
 button.disabled=true;msg.textContent='Reading recipe…'
 try{
 let r,importSource
 if(copy){r=copiedData(copy);importSource={kind:'pasted',label:'User-provided recipe text',url:''}}
 else if($('pageFile').files.length){r=readPage(await $('pageFile').files[0].text());importSource={kind:'pasted',label:'User-provided saved page',url:''}}
 else{
 let address=cleanAddress(url)
 try{
 r=await onlineRecipe(address)
 r.source='';importSource=webSource(r.sourceUrl||address.href);r.live=importSource.label
 }catch(err){
 r=included(address)
 const reason=err instanceof TypeError||err.name==='TimeoutError'?'Connection unavailable.':err.message
 if(!r)throw Error(reason+' Try pasting the recipe card or opening saved HTML.')
 r.reason=reason;importSource={kind:'adapted',label:r.source,url:address.href}
 }
 }
  if(importSource?.kind==='pasted'&&url)importSource=creditedPaste(url)
  if(!f.isConnected)return
 let raw=linesOf(r.recipeIngredient),instructions=linesOf(r.recipeInstructions)
 if(!raw.length||!instructions.length)throw Error('Check that the ingredients and directions are included.')
 let time=String(r.totalTime||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/i)
 let el=f.elements
 el.namedItem("name").value=String(r.name||'')
 if(el.rating){el.rating.value='';paintStars(el.rating)}
 el.servings.value=/\d\s*(?:to|[-–—])\s*\d/i.test(String(r.recipeYield))?'':String(r.recipeYield||'').match(/\d+/)?.[0]||''
 el.minutes.value=time?60*Number(time[1]||0)+Number(time[2]||0):''
 el.tags.value=String(r.recipeCategory||'')
 el.instructions.value=instructions.join('\n')
 $('parts').innerHTML=raw.map(parseLine).map(ingredientRow).join('')
 $('toolRows').innerHTML=linesOf(r.tool).map(toolRow).join('')||toolRow()
 if($('recipePhotoEditor')){const editor=$('recipePhotoEditor');editor.photoRev++;editor.photoBusy=false;storeEditorPhoto(editor,validPhoto(r.photo)?r.photo:null)}
 f.recipeSource=importSource
 f.dataset.dirty='1'
 f.closest('details').open=true
 $('reviewImport').hidden=false
 $('originalLines').textContent=raw.join('\n')
 $('draftSource').textContent=importSource?.kind==='pasted'&&importSource.url?importSource.label+' · ':r.live?'Live import · '+r.live+' · ':r.source?(r.reason||'')+' Included adaptation from '+r.source+' · not a live download. ':'';$('parseReport').textContent=raw.length+' ingredient lines · '+instructions.length+' steps. '+(el.servings.value?'':'Check yield '+(r.recipeYield||'')+'. ')+(el.minutes.value?'':'Enter total minutes. ')+raw.filter(x=>!parseLine(x).qty).length+' amounts left blank. Review before saving.'
 msg.textContent='Draft ready. Nothing saved yet.'
 f.scrollIntoView({block:'start'})
 }catch(e){msg.textContent=e instanceof TypeError||e.name==='TimeoutError'?'Could not read this site directly. Paste the recipe text instead.':e.message}
 finally{button.disabled=false}
}
function stepsOf(text){
 let lines=linesOf(text)
 if(lines.length===1){
  let numbered=lines[0].split(/\s+(?=(?:step\s+)?\d+[.):]\s+)/i)
  lines=numbered.length>1?numbered:lines[0].split(/(?<=[.!?])\s+(?=[A-Z])/)
 }
 return lines.map(x=>x.replace(/^(?:step\s+)?\d+[.):]\s+/i,'').replace(/^step\s+\d+\s*[-:–.]?\s+/i,'')).filter(Boolean)
}
function guide(r){
 const steps=stepsOf(r.instructions)
 return `<details class="directions" open><summary>All instructions</summary>
 ${steps.length?'<ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>':'<p>No instructions recorded.</p>'}</details>
 <section class="timerDeck"><h3>Cooking timers</h3><div class="timerPair">
 ${[0,1].map(j=>`<section class="timerCard" id="slot${j}" aria-label="Timer ${j+1}" onkeydown="if(event.key==='Enter'&&event.target.tagName==='INPUT'){event.preventDefault();startTimer(${j})}">${widget(j)}</section>`).join('')}
 </div><small>Keep the app open and awake to hear alerts.</small></section>`
}
let clocks=[],sound
function saveClocks(){try{localStorage.setItem('mk-clocks',JSON.stringify(clocks))}catch{}}
function remaining(t){return t.done?0:Math.max(0,t.pause??(t.end-Date.now()))}
function dial(ms){
 const n=Math.ceil(ms/1000)
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
function widget(j){
 const t=clocks[j],label='Timer '+(j+1)
 const button=(action,title,cls='')=>`<button type="button" class="${cls}" onclick="clockAction(${j},'${action}')">${title}</button>`
 const status=!t?'Ready':t.done?'Done':t.pause?'Paused':'Running'
 return `<div class="timerTop"><strong>${label}</strong><span role="status">${status}</span></div>
 ${!t?`<input class="timerName" id="nameT${j}" aria-label="${label} name" placeholder="Name (optional)" maxlength="45">
 <div class="digits">${['Min','Sec'].map((unit,i)=>`<label><input type="text" inputmode="numeric" id="${unit}${j}" aria-label="${label} ${i?'seconds':'minutes'}" maxlength="${i?2:5}" onfocus="this.select()" value="${i?'00':j?'10':'05'}">${unit}</label>`).join('<b>:</b>')}</div>
 <button class="launch" type="button" onclick="startTimer(${j})">▶ &nbsp; Start</button>`:
 `<div class="timerTitle">${esc(t.name)}</div><div class="countdown" id="dial${j}">${dial(remaining(t))}</div>
 <div class="track"><i id="bar${j}" style="width:${progress(t)}%"></i></div>
 <div class="timerBtns">${t.done?button('again','Restart'):button('toggle',t.pause?'Resume':'Pause')}${button('reset',t.done?'Dismiss':'Reset','secondary')}</div>`}`
}
function progress(t){return Math.min(100,remaining(t)/Math.max(1,t.duration)*100)}
function enableAudio(){try{sound??=new AudioContext();sound.resume()}catch{}}
function startTimer(j){
 if(clocks[j]||j<0||j>1)return
 const m=$('Min'+j).value.trim(),s=$('Sec'+j).value.trim(),duration=(60*Number(m)+Number(s))*1000
 if(!/^\d*$/.test(m)||!/^\d*$/.test(s)||Number(s)>59||!duration||duration>604800000)return alert('Enter whole minutes and 0–59 seconds, up to one week.')
 enableAudio()
 clocks[j]={name:$('nameT'+j).value.trim()||'Timer '+(j+1),duration,end:Date.now()+duration}
 saveClocks();drawClocks(j)
}
function clockAction(j,action){
 const t=clocks[j]
 if(!t)return
 if(action==='reset')clocks[j]=null
 else if(action==='again'){enableAudio();clocks[j]={name:t.name,duration:t.duration,end:Date.now()+t.duration}}
 else if(!t.done){
  if(t.pause){enableAudio();t.end=Date.now()+t.pause;delete t.pause}
  else if(remaining(t)>0)t.pause=remaining(t)
 }
 saveClocks();drawClocks(j)
}
function tick(){
 clocks.forEach((t,j)=>{
 if(!t)return
 const ms=remaining(t)
 if(!ms&&!t.done){
 t.done=true
 try{for(let n=0;n<3;n++){let o=sound.createOscillator(),g=sound.createGain();g.gain.value=.12;o.frequency.value=820;o.connect(g);g.connect(sound.destination);o.start(sound.currentTime+n*.38);o.stop(sound.currentTime+n*.38+.21)}}catch{}
 saveClocks();drawClocks(j)
 }
 if($('time'+j))$('time'+j).textContent=t.done?'Done':dial(ms)
 if($('dial'+j))$('dial'+j).textContent=dial(ms)
 if($('bar'+j))$('bar'+j).style.width=progress(t)+'%'
 })
}
function drawClocks(j){
 if($('slot'+j))$('slot'+j).innerHTML=widget(j)
 $('clocks').innerHTML=clocks.map((t,i)=>!t?'':`<div class="row"><div>${esc(t.name)} <b id="time${i}">${t.done?'Done':dial(remaining(t))}</b></div>${t.done?'':`<button onclick="clockAction(${i},'toggle')">${t.pause?'Resume':'Pause'}</button>`}<button onclick="clockAction(${i},'reset')">${t.done?'Dismiss':'Reset'}</button></div>`).join('')
}
// Original single-drink house specifications. Volumes are in ml unless marked.
const bottleNames='Bourbon|Rye whiskey|Scotch|Irish whiskey|Cognac|Gin|Vodka|White rum|Dark rum|Aged rum|Tequila|Mezcal|Cachaça|Pisco|Brandy|Dry vermouth|Sweet vermouth|Campari|Aperol|Triple sec|Maraschino liqueur|Green Chartreuse|Yellow Chartreuse|Bénédictine|Absinthe|Coffee liqueur|Amaretto|Crème de cassis|Crème de cacao|Drambuie|Amaro Nonino|Fernet-Branca|Ginger liqueur|Orange bitters|Angostura bitters|Peychaud’s bitters|Prosecco|Champagne|Red wine|Elderflower liqueur|Sloe gin|Lillet Blanc|White crème de menthe|Crème de violette|Galliano|Dark crème de cacao|Apple brandy|Apricot liqueur|Allspice dram|Overproof rum'.split('|')
const methods={
 rocks:'Stir with ice in a rocks glass until cold.',
 stir:'Stir with ice until chilled. Strain into a chilled coupe.',
 shake:'Shake with ice, then strain into a chilled coupe.',
 sour:'Shake with ice. Strain over fresh ice in a rocks glass.',
 tall:'Build over ice in a tall glass. Add the sparkling mixer last and stir gently.',
 fizz:'Shake everything except the sparkling mixer with ice. Strain over fresh ice and top with the mixer.',
 flute:'Pour into a chilled flute, adding the sparkling wine last.',
 spritz:'Fill a wine glass with ice, pour in the ingredients and stir gently.',
 egg:'Shake without ice to foam the pasteurized egg white, then shake with ice and strain into a coupe.'
}
function component(raw){
 const [size,name]=raw.split(':')
 const count=size.endsWith('x'),dash=size.endsWith('d')
 return {name,qty:parseFloat(size),unit:count?'each':dash?'dash':'ml'}
}
const classics=`Old Fashioned|rocks|60:Bourbon,5:Simple syrup,2d:Angostura bitters|Orange twist
Manhattan|stir|60:Rye whiskey,30:Sweet vermouth,2d:Angostura bitters|Cherry
Whiskey Sour|sour|60:Bourbon,25:Lemon juice,20:Simple syrup|Lemon wheel
Boulevardier|rocks|45:Bourbon,30:Campari,30:Sweet vermouth|Orange twist
Paper Plane|shake|22.5:Bourbon,22.5:Aperol,22.5:Amaro Nonino,22.5:Lemon juice
Mint Julep|Gently press mint in syrup. Add bourbon, pack with crushed ice and stir until frosty.|60:Bourbon,10:Simple syrup,8x:Mint leaves|Mint sprig
Gold Rush|sour|60:Bourbon,22.5:Lemon juice,22.5:Honey syrup
New York Sour|Shake the first three ingredients with ice. Strain over ice and float the wine over a spoon.|60:Rye whiskey,30:Lemon juice,20:Simple syrup,15:Red wine
Sazerac|Rinse a chilled rocks glass with absinthe. Stir the remaining ingredients with ice and strain into the glass.|60:Rye whiskey,5:Simple syrup,3d:Peychaud’s bitters,3:Absinthe|Lemon twist
Vieux Carré|rocks|30:Rye whiskey,30:Cognac,30:Sweet vermouth,5:Bénédictine,2d:Angostura bitters,2d:Peychaud’s bitters
Rob Roy|stir|60:Scotch,30:Sweet vermouth,2d:Angostura bitters|Cherry
Rusty Nail|rocks|45:Scotch,22.5:Drambuie
Godfather|rocks|45:Scotch,15:Amaretto
Irish Coffee|Stir whiskey and sugar into hot coffee in a heatproof mug. Float lightly whipped cream on top.|45:Irish whiskey,120:Coffee,1x:Sugar cube,30:Heavy cream
Negroni|rocks|30:Gin,30:Campari,30:Sweet vermouth|Orange slice
Dry Martini|stir|60:Gin,10:Dry vermouth|Olive or lemon twist
Gimlet|shake|60:Gin,25:Lime juice,20:Simple syrup
Gin and Tonic|tall|50:Gin,120:Tonic water|Lime wedge
Tom Collins|fizz|60:Gin,30:Lemon juice,15:Simple syrup,60:Club soda
French 75|Shake gin, lemon and syrup with ice. Strain into a flute and finish with Champagne.|30:Gin,15:Lemon juice,10:Simple syrup,60:Champagne
Last Word|shake|22.5:Gin,22.5:Green Chartreuse,22.5:Maraschino liqueur,22.5:Lime juice
Aviation|shake|45:Gin,15:Maraschino liqueur,7.5:Crème de violette,20:Lemon juice|Cherry
Bee’s Knees|shake|60:Gin,22.5:Honey syrup,22.5:Lemon juice
Clover Club|egg|45:Gin,20:Lemon juice,15:Raspberry syrup,15:Pasteurized egg white
White Lady|shake|45:Gin,25:Triple sec,20:Lemon juice
Corpse Reviver No. 2|Rinse a coupe with absinthe. Shake the rest with ice and strain into the coupe.|22.5:Gin,22.5:Triple sec,22.5:Lillet Blanc,22.5:Lemon juice,3:Absinthe
Hanky Panky|stir|45:Gin,45:Sweet vermouth,5:Fernet-Branca|Orange twist
Martinez|stir|45:Gin,45:Sweet vermouth,7.5:Maraschino liqueur,2d:Orange bitters
Southside|Gently press the mint in syrup, shake with the other ingredients and ice, then fine-strain into a coupe.|60:Gin,25:Lime juice,20:Simple syrup,6x:Mint leaves
Vodka Martini|stir|60:Vodka,10:Dry vermouth|Lemon twist
Moscow Mule|tall|50:Vodka,15:Lime juice,120:Ginger beer
Cosmopolitan|shake|45:Vodka,20:Triple sec,30:Cranberry juice,15:Lime juice|Orange twist
Espresso Martini|Shake hard with ice until frothy and fine-strain into a coupe.|45:Vodka,25:Coffee liqueur,30:Espresso,5:Simple syrup|Coffee beans
Black Russian|rocks|50:Vodka,25:Coffee liqueur
White Russian|Stir vodka and liqueur over ice. Pour the cream slowly on top.|50:Vodka,25:Coffee liqueur,30:Heavy cream
Screwdriver|Stir with ice in a highball glass.|45:Vodka,100:Orange juice
Sea Breeze|Stir with ice in a highball glass.|45:Vodka,90:Cranberry juice,30:Grapefruit juice
Daiquiri|shake|60:White rum,25:Lime juice,20:Simple syrup
Hemingway Daiquiri|shake|60:White rum,15:Maraschino liqueur,20:Lime juice,30:Grapefruit juice
Mojito|Press mint lightly in the syrup. Add rum, lime and crushed ice. Stir and finish with soda.|50:White rum,25:Lime juice,15:Simple syrup,8x:Mint leaves,60:Club soda
Cuba Libre|tall|50:White rum,15:Lime juice,120:Cola
Dark and Stormy|tall|60:Dark rum,15:Lime juice,100:Ginger beer
Mai Tai|Shake with crushed ice. Pour unstrained into a rocks glass.|60:Aged rum,15:Triple sec,25:Lime juice,15:Orgeat|Mint sprig
Piña Colada|Blend with a cup of crushed ice until smooth. Pour into a tall glass.|50:White rum,90:Pineapple juice,30:Cream of coconut|Pineapple wedge
El Presidente|stir|45:Aged rum,25:Dry vermouth,15:Triple sec,5:Grenadine
Jungle Bird|sour|45:Dark rum,22.5:Campari,45:Pineapple juice,15:Lime juice,15:Simple syrup
Margarita|sour|50:Tequila,25:Triple sec,25:Lime juice|Salt rim
Paloma|tall|50:Tequila,15:Lime juice,120:Grapefruit soda|Salt rim
Tequila Sunrise|Pour tequila and juice over ice. Slowly add grenadine down the side of the glass.|45:Tequila,90:Orange juice,15:Grenadine
Ranch Water|tall|50:Tequila,25:Lime juice,120:Sparkling water
Naked and Famous|shake|22.5:Mezcal,22.5:Yellow Chartreuse,22.5:Aperol,22.5:Lime juice
Caipirinha|Cut the lime into wedges and muddle with sugar. Add cachaça and crushed ice, then stir.|60:Cachaça,1x:Lime,2x:Sugar cube
Pisco Sour|Shake everything except bitters without ice. Shake again with ice, strain and dot the foam with bitters.|60:Pisco,25:Lime juice,20:Simple syrup,20:Pasteurized egg white,3d:Angostura bitters
Sidecar|shake|50:Cognac,25:Triple sec,20:Lemon juice|Sugar rim
Brandy Alexander|shake|30:Brandy,30:Dark crème de cacao,30:Heavy cream|Nutmeg
Stinger|stir|50:Cognac,20:White crème de menthe
Aperol Spritz|spritz|60:Aperol,90:Prosecco,30:Club soda|Orange slice
Americano|tall|30:Campari,30:Sweet vermouth,60:Club soda
Mimosa|flute|60:Champagne,60:Orange juice
Kir Royale|flute|10:Crème de cassis,90:Champagne`.split('\n').map(line=>{
 const [name,method,items,garnish]=line.split('|')
 return {name,method:methods[method]||method,items:items.split(',').map(component),garnish}
})

const barData=(s=state)=>s.bar||freshBar()
function barEdit(fn){return commit(s=>fn(s.bar??=freshBar(),s))}
const bottles=()=>[...new Set([...bottleNames,...barData().bottles])].sort((a,b)=>a.localeCompare(b))
const bottleIn=(name,s=state)=>s.inventory.some(x=>x.bottle&&norm(x.name)===norm(name))
const knownBottle=name=>bottles().some(n=>norm(n)===norm(name))
let cabinetOpen=false,barQuery='',barMode='All',openDrink='',barMessage=''
function cabinet(){
 const list=bottles(),held=list.filter(n=>bottleIn(n))
 return `<details id="cabinet" class="panel" ${cabinetOpen?'open':''} ontoggle="if(this.isConnected)cabinetOpen=this.open"><summary>Liquor cabinet · ${held.length} on hand</summary>
 <p>Check bottles you have. Uncheck when empty.</p>
 <div class="row"><input id="newBottle" aria-label="Other bottle" placeholder="Add another bottle" maxlength="70"><button onclick="addBottle()">Add bottle</button></div>
 <div class="bottles">${[...held,...list.filter(n=>!bottleIn(n))].map(n=>`<label><input type="checkbox" ${bottleIn(n)?'checked':''} onchange="toggleBottle(${list.indexOf(n)},this.checked)">${esc(n)}</label>`).join('')}</div></details>`
}
function setBottle(s,name,on){
 if(!on)s.inventory=s.inventory.filter(x=>!x.bottle||norm(x.name)!==norm(name))
 else if(!bottleIn(name,s))s.inventory.push({id:uid(),name,qty:1,unit:'available',expiry:'',category:'Other',bottle:true})
}
function toggleBottle(index,on){
 cabinetOpen=true
 const name=bottles()[index]
 return barEdit((b,s)=>setBottle(s,name,on))
}
function addBottle(){
 const n=$('newBottle').value.trim()
 if(!n)return
 const name=bottles().find(x=>norm(x)===norm(n))||n
 cabinetOpen=true
 return barEdit((b,s)=>{if(!knownBottle(name))b.bottles.push(name);setBottle(s,name,true)})
}
function matchPart(i){
 if(norm(i.name)==='ice')return null
 const need=i.unit==='dash'?'available':i.unit
 const have=amount(i.name,need)
 if(have>=i.qty-1e-8)return null
 const aliases={'Lime juice':['lime','limes'],'Lemon juice':['lemon','lemons'],'Orange juice':['orange','oranges'],'Grapefruit juice':['grapefruit'],'Mint leaves':['mint'],'Lime':['limes'],'Triple sec':['cointreau'],'Club soda':['soda water','sparkling water']}
 const uncertain=!have&&state.inventory.some(x=>x.qty>0&&(!x.expiry||x.expiry>=today())&&[norm(i.name),...(aliases[i.name]||[])].includes(norm(x.name)))
 return {...i,qty:Math.ceil((i.qty-have)*1000)/1000,check:uncertain}
}
const swaps={
 'Bourbon':['Rye whiskey'],'Rye whiskey':['Bourbon'],
 'Triple sec':['Cointreau','Orange curaçao'],'Club soda':['Soda water','Sparkling water'],
 'Sparkling water':['Club soda','Soda water'],'Champagne':['Prosecco'],'Prosecco':['Champagne'],
 'White rum':['Aged rum'],'Aged rum':['Dark rum','White rum'],'Dark rum':['Aged rum'],
 'Brandy':['Cognac'],'Cognac':['Brandy'],'Tequila':['Mezcal'],'Mezcal':['Tequila']
}
function assess(d){
 const reserved=new Set(d.items.map(i=>norm(i.name)))
 const gaps=d.items.map(matchPart).filter(Boolean)
 for(const gap of gaps){
 const original=d.items.find(i=>i.name===gap.name)
 const alt=(swaps[gap.name]||[]).find(n=>!reserved.has(norm(n))&&amount(n,original.unit)>=original.qty-1e-8)
 if(alt){gap.swap=alt;reserved.add(norm(alt))}
 }
 const missing=gaps.filter(x=>!x.check&&!x.swap)
 const status=!gaps.length?'Ready':gaps.every(g=>g.swap)?'Substitution available':
 gaps.some(g=>g.check&&!g.swap)?'Check supply':missing.length===1?'Almost there':'Missing '+missing.length
 return {d,gaps,missing,status,rating:barData().ratings[d.name]||0}
}
const barSorts=['Suggested','Highest rating','Lowest rating','Name A–Z']
const barUnits=['fl oz','ml']
function barPref(key,choices){
 try{const val=localStorage.getItem(key);if(choices.includes(val))return val}catch{}
 return choices[0]
}
let barOrder=barPref('mk-bar-order',barSorts),pourUnit=barPref('mk-pour',barUnits)
function changeBar(key,val){
 if(key==='mk-pour')pourUnit=val;else barOrder=val
 try{localStorage.setItem(key,val)}catch{}
 barList()
}
function orderDrinks(list){
 if(barOrder==='Suggested')return list
 return list.sort((a,b)=>{
 const alpha=(a.d||a).name.localeCompare((b.d||b).name)
 if(barOrder==='Name A–Z')return alpha
 return Number(!a.rating)-Number(!b.rating)||(a.rating-b.rating)*(barOrder==='Highest rating'?-1:1)||alpha
 })
}
function dot(status){
 const color=({'Ready':'ready','Almost there':'almost','Substitution available':'swap'})[status]||'other'
 return '<i aria-hidden="true" class="availability '+color+'"></i>'+esc(status)
}
function barQueue(j){
 const gaps=assess(drinkBook()[j]).missing
 return barEdit((b,s)=>{
 let count=0
 for(const i of gaps){
 if(listRows().some(x=>!x.shoppingOnly&&norm(x.name)===norm(i.name)))continue
 const bottle=knownBottle(i.name)
 s.manual.push({id:uid(),name:i.name,unit:bottle?'available':i.unit,qty:bottle?1:i.qty,bottle})
 count++
 }
 barMessage=count?'Added '+count+' to Shopping List. Review any quantities already listed.':'Already on your shopping list.'
 })
}
function barRate(j,rating){
 const name=drinkBook()[j].name
 return barEdit(b=>{if(rating)b.ratings[name]=rating;else delete b.ratings[name]})
}
// Slot numbers are stable across edits, renames, filtering and sorting.
function migrateBarNotes(s){
 const b=s.bar
 if(!b?.history?.length)return s
 const slots=new Map(drinkBook(b).map((d,j)=>[d.name,j]))
 const grouped=new Map()
 for(const row of b.history){
  const j=slots.get(row.name)
  if(j===undefined)return s
  if(!grouped.has(j))grouped.set(j,new Set())
  if(row.notes.trim())grouped.get(j).add(row.notes.trim())
 }
 b.notes??={}
 for(const [j,entries] of grouped){
  if(b.notes[j])entries.add(b.notes[j])
  if(entries.size)b.notes[j]=[...entries].join('\n\n')
 }
 b.history=[]
 return s
}
let noteSequence=0
async function saveBarNote(slot,input){
 const token=++noteSequence
 const value=input.value
 function update(s){
  const b=s.bar??=freshBar()
  b.notes??={}
  if(value)b.notes[slot]=value
  else delete b.notes[slot]
 }
 update(state)
 // If a rating is being committed, keep the edit in that snapshot too.
 if(pendingState)update(pendingState)
 const message=$('noteStatus')
 if(message)message.textContent='Saving…'
 try{
  await write(pendingState||state)
  if(token===noteSequence&&message)message.textContent='Saved'
 }catch(e){
  if(token===noteSequence)alert('Could not save notes. Copy your text before leaving this page and try again.')
  if(token===noteSequence&&message)message.textContent='Not saved'
 }
}
function removeDrink(j){
 const name=drinkBook()[j].name
 if(!confirm('Delete '+name+' from My Bar?'))return
 openDrink=''
 return barEdit(b=>b.removed.push(name))
}
function pickDrinks(){
 const profile=tasteProfile(),learned=learningEnabled()?learnedProfile('cocktail'):[]
 const b=barData(),list=drinkBook().filter(d=>!b.removed.includes(d.name)).map(assess)
 const likes=list.filter(x=>x.rating>=4).map(x=>x.d.items[0].name)
 for(const x of list){
 const base=x.d.items[0].name
 x.reason=x.rating>=4?'You rated this '+x.rating+' stars':likes.includes(base)?'Shares '+base.toLowerCase()+' with a favorite':learnedFit('cocktail',x.d,learned)>=1?'Fits learned preferences':'Everything is on hand'
 x.score=learnedFit('cocktail',x.d,learned)+tasteFit({name:x.d.name,parts:x.d.items,rating:x.rating},profile).score+(x.rating>=4?10+x.rating:0)+(likes.includes(base)?4:0)+(x.rating===0?2:0)
 }
 return list.sort((a,b)=>a.gaps.length-b.gaps.length||b.score-a.score||a.d.name.localeCompare(b.d.name))
}
// Keep the built-in list immutable. Replacements retain the original recipe's slot.
function drinkBook(b=barData()){
 const book=classics.slice()
 for(const d of b.changes||[])book[d.slot]=d
 return book
}
function drinkValid(d){
 return d&&typeof d.name==='string'&&d.name.trim()&&!Object.hasOwn(Object.prototype,d.name)&&
 validPhoto(d.photo)&&validSource(d.source)&&typeof d.garnish==='string'&&typeof d.method==='string'&&d.method.trim()&&
 Array.isArray(d.items)&&d.items.length>0&&d.items.every(i=>i&&typeof i.name==='string'&&i.name.trim()&&
 ['ml','dash','each'].includes(i.unit)&&Number.isFinite(i.qty)&&i.qty>0)
}
function changesValid(b){
 if(b.changes===undefined)return true
 if(!Array.isArray(b.changes))return false
 let next=classics.length
 const seen=new Set()
 for(const d of b.changes){
  if(!drinkValid(d)||!Number.isInteger(d.slot)||d.slot<0||d.slot>next||seen.has(d.slot))return false
  seen.add(d.slot)
  if(d.slot===next)next++
 }
 const book=drinkBook(b)
 return new Set(book.map(d=>norm(d.name))).size===book.length
}
function pourNumber(text){
 const cleaned=text.trim().replace(',','.').replace(/[⅙¼⅓½⅔¾⅚⅛⅜⅝⅞]/g,x=>' '+['1/6','1/4','1/3','1/2','2/3','3/4','5/6','1/8','3/8','5/8','7/8']['⅙¼⅓½⅔¾⅚⅛⅜⅝⅞'.indexOf(x)]).trim()
 const m=cleaned.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/)
 return m?Number(m[1]||0)+Number(m[2])/Number(m[3]):/^(?:\d+\.?\d*|\.\d+)$/.test(cleaned)?Number(cleaned):NaN
}
function makePour(name,raw,unit){
 let qty=pourNumber(raw)
 if(unit==='fl oz'){qty=Number((qty*30).toPrecision(14));unit='ml'}
 return {name:name.trim(),qty,unit}
}
function drinkLine(i){
 const unit=!i||i.unit==='ml'?pourUnit:i.unit
 let value=i?i.qty:''
 if(i&&unit==='fl oz'){
 const shown=barMeasure(i).replace(' fl oz','')
 value=Math.abs(pourNumber(shown)*30-i.qty)<1e-8?shown:Number((i.qty/30).toPrecision(14))
 }
 return `<div class="pourLine"><label>Ingredient<input required maxlength="100" list="mixNames" value="${esc(i?.name||'')}" placeholder="Gin"></label><label>Amount<input required maxlength="20" placeholder="1 ½" value="${esc(value)}"></label><label>Unit<select>${opts(['fl oz','ml','dash','each'],unit)}</select></label>
 <button type="button" class="secondary" aria-label="Remove ingredient" onclick="this.parentElement.remove()">×</button></div>`
}
function editDrink(j=-1){
 const d=drinkBook()[j]
 const names=new Set([...bottles(),...state.inventory.map(x=>x.name),...drinkBook().flatMap(x=>x.items.map(i=>i.name))])
 const modal=$('mixEditor')
 modal.innerHTML=`<form id="mixForm"><div class="row"><h2>${d?'Edit cocktail':'New cocktail'}</h2><button type="button" class="secondary" onclick="this.closest('dialog').close()">Cancel</button></div>
 <label>Cocktail name<input name="title" maxlength="90" required value="${esc(d?.name||'')}"></label>
 ${photoEditor(d?.photo,'mixPhotoEditor')}<h3>Ingredients</h3><datalist id="mixNames">${[...names].sort().map(n=>'<option value="'+esc(n)+'"></option>').join('')}</datalist>
 <div id="pourLines">${(d?.items||[null,null]).map(drinkLine).join('')}</div>
 <button type="button" class="secondary" onclick="$('pourLines').insertAdjacentHTML('beforeend',drinkLine());$('pourLines').lastElementChild.querySelector('input').focus()">+ Add ingredient</button>
 <label>Garnish (optional)<input name="garnish" value="${esc(d?.garnish||'')}" placeholder="Lemon twist"></label>
 <label>Instructions<textarea name="method" required rows="4">${esc(d?.method||'')}</textarea></label>
 <p id="mixError" role="alert"></p><button type="submit">Save cocktail</button></form>`
 initPhotoEditor('mixPhotoEditor',d?.photo)
 $('mixForm').onsubmit=async e=>{
 e.preventDefault();e.stopPropagation()
 const form=e.currentTarget,fields=form.elements
 const items=Array.from(form.querySelectorAll('.pourLine'),row=>{
 const [n,q,u]=row.querySelectorAll('input,select')
 return makePour(n.value,q.value,u.value)
 })
 const draft={name:fields.namedItem('title').value.trim(),method:fields.namedItem('method').value.trim(),garnish:fields.namedItem('garnish').value.trim(),items}
 const error=$('mixError')
 try{draft.photo=editorPhoto('mixPhotoEditor')}catch(e){error.textContent=e.message;return}
 if(d?.tags)draft.tags=d.tags
 draft.source=d?d.source:{kind:'manual',label:'Entered by you',url:''}
 if(!drinkValid(draft)){error.textContent='Enter a name, instructions and at least one ingredient with a positive amount. Try 1.5 or 1 1/2.';return}
 if(new Set(items.map(i=>norm(i.name))).size!==items.length){error.textContent='Combine repeated ingredients into a single row.';return}
 if(drinkBook().some((x,k)=>k!==j&&norm(x.name)===norm(draft.name))){error.textContent='That name is already in use. Choose another name.';return}
 if(busy)return
 const slot=j<0?drinkBook().length:j
 await barEdit(b=>saveMix(b,slot,draft))
 if(drinkBook()[slot]?.name===draft.name&&!modal.isConnected){
 showDrink(slot)
 }
 }
 modal.showModal()
}
function saveMix(b,slot,draft){
 const old=drinkBook(b)[slot]?.name
 if(old&&old!==draft.name){
 if(Object.hasOwn(b.ratings,old)){b.ratings[draft.name]=b.ratings[old];delete b.ratings[old]}
 for(const row of b.history)if(row.name===old)row.name=draft.name
 }
 b.changes??=[]
 const index=b.changes.findIndex(d=>d.slot===slot)
 b.changes[index<0?b.changes.length:index]={...draft,slot}
}

function barPage(){
 return `<div class="row"><h1>My Bar</h1><button onclick="editDrink()">+ New cocktail</button><dialog id="mixEditor" aria-label="Cocktail editor"></dialog>${btn('Liquor cabinet','cabinet')}</div>
 <div class="barBanner"><h2>Morgan’s picks</h2><p>Based on your kitchen, bottles and star ratings. Ice is assumed. Garnishes are optional. Cocktail pours use 1 fl oz ≈ 30 ml.</p>
 ${variedPicks(pickDrinks().filter(x=>!x.gaps.length&&(!x.rating||x.rating>2)),barDraw).map(x=>`<button onclick="showDrink(${drinkBook().indexOf(x.d)})">${photoThumb(x.d)}${esc(x.d.name)}<small>${esc(x.reason)} · ${esc(sourceText(x.d))}</small></button>`).join('')||'Check off bottles in My Kitchen to find matches.'}</div>
 <input class="barSearch" type="search" placeholder="Search by cocktail or ingredient" aria-label="Search cocktails" value="${esc(barQuery)}" oninput="barQuery=this.value;barList()">
 <div class="barChoices"><label>Sort by<select onchange="changeBar('mk-bar-order',this.value)">${opts(barSorts,barOrder)}</select></label>
 <label>Pour units<select onchange="changeBar('mk-pour',this.value)">${opts(barUnits,pourUnit)}</select></label></div>
 <div class="barTabs">${['All','Ready','Almost there','Substitution available','Rated'].map((m,j)=>`<button class="secondary" aria-pressed="${barMode===m}" onclick="barMode=this.textContent;barMessage='';render()">${j>=1&&j<=3?dot(m):m}</button>`).join('')}</div>
 <div role="status">${esc(barMessage)}</div><div id="barList">${drinkRows()}</div>`
}
function showDrink(j){
 openDrink=drinkBook()[j].name;barMode='All';barQuery='';barMessage='';render()
 $('drink'+j)?.scrollIntoView({block:'center'})
}
function barList(){
 $('barList').innerHTML=drinkRows()
}
function barMeasure(i){
 if(i.unit==='each')return String(i.qty)
 if(i.unit==='dash')return i.qty+(i.qty===1?' dash':' dashes')
 if(pourUnit==='ml')return i.qty+' ml'
 const oz=i.qty/30,whole=Math.floor(oz)
 const fraction=new Map([[0,''],[3.75,'⅛'],[11.25,'⅜'],[18.75,'⅝'],[26.25,'⅞'],[5,'⅙'],[7.5,'¼'],[10,'⅓'],[15,'½'],[20,'⅔'],[22.5,'¾'],[25,'⅚']]).get(i.qty%30)
 return (fraction===undefined?String(Number(oz.toFixed(2))):String(whole||'')+fraction)+' fl oz'
}
function drinkRows(){
 const q=norm(barQuery),b=barData()
 return orderDrinks(pickDrinks()).filter(({d,status,rating})=>norm([d.name,...d.items.map(i=>i.name)].join(' ')).includes(q)&&(barMode==='All'||(barMode==='Rated'?rating:barMode===status))).map(({d,gaps,missing,rating,status})=>{
 const j=drinkBook().indexOf(d),open=openDrink===d.name
 return `<article class="panel drink" id="drink${j}"><button class="drinkTitle" aria-expanded="${open}" onclick="openDrink=${open?"''":"drinkBook()["+j+"].name"};barMessage='';barList()"><span>${photoThumb(d)}${esc(d.name)}<small>${esc(d.items[0].name)} · ${dot(status)}</small></span><span class="gold">${'★'.repeat(rating)} ${open?'−':'+'}</span></button>
 ${open?`${photoFigure(d)}${sourceHTML(d)}<ul>${d.items.map(i=>{const gap=gaps.find(x=>x.name===i.name);return '<li>'+barMeasure(i)+' '+esc(i.name)+(gap?'<strong> · '+(gap.swap?'Use '+esc(gap.swap)+' instead (same pour)':gap.check?'Check supply':'Missing')+'</strong>':'')+'</li>'}).join('')}${d.garnish?'<li>'+esc(d.garnish)+' <em>· Optional garnish</em></li>':''}</ul>
 <p style="white-space:pre-line">${esc(d.method)}</p>
 ${missing.length?`<button onclick="barQueue(${j})">Add missing to shopping list</button>`:''}
 <div class="barStars">${[1,2,3,4,5].map(n=>`<button aria-label="${n} stars" aria-pressed="${n===rating}" onclick="barRate(${j},${n})">${n<=rating?'★':'☆'}</button>`).join('')}${rating?`<button onclick="barRate(${j},0)">Clear</button>`:''}</div>
 <label>Notes<textarea id="drinkNotes" rows="2" placeholder="Brand, adjustments, tasting notes" oninput="saveBarNote(${j},this)">${esc(b.notes?.[j]||'')}</textarea></label><small id="noteStatus" role="status"></small>
 
 <div class="row"><button class="secondary" onclick="editDrink(${j})">Edit</button><button class="danger" onclick="removeDrink(${j})">Delete recipe</button></div>`:''}</article>`
 }).join('')||'<p>No matches. Try a different filter or update your liquor cabinet.</p>'
}
function validBar(b){
 if(b!==undefined&&(!b||!changesValid(b)))return false
 const names=new Set(drinkBook(b||freshBar()).map(x=>x.name))
 if(b?.notes!==undefined&&(!b.notes||typeof b.notes!=='object'||Array.isArray(b.notes)||!Object.entries(b.notes).every(([j,v])=>String(Number(j))===j&&Number.isInteger(+j)&&+j>=0&&+j<names.size&&typeof v==='string')))return false
 const named=n=>names.has(n)
 const score=n=>Number.isInteger(n)&&n>=0&&n<=5
 return b===undefined||!!(b&&Array.isArray(b.bottles)&&b.bottles.every(x=>typeof x==='string')&&Array.isArray(b.removed)&&b.removed.every(named)&&b.ratings&&typeof b.ratings==='object'&&!Array.isArray(b.ratings)&&Object.entries(b.ratings).every(([k,v])=>named(k)&&score(v))&&Array.isArray(b.history)&&b.history.every(h=>h&&named(h.name)&&score(h.rating)&&(h.date===undefined||typeof h.date==='string')&&typeof h.notes==='string'))
}

function profileValid(p){
 const words=a=>Array.isArray(a)&&a.length<=100&&a.every(s=>typeof s==='string'&&s.trim().length&&s.length<100)
 return !!p&&['cuisines','flavors','styles','avoid','lessOften','occasional'].every(k=>words(p[k]))&&
 Array.isArray(p.spirits)&&p.spirits.length<=10&&p.spirits.every(words)&&['quick','easyCleanup','extraServings'].every(k=>typeof p[k]==='boolean')
}
const tasteLists={cuisines:'Favorite cuisines',flavors:'Flavors & ingredients',styles:'Cocktail styles',occasional:'Occasionally',lessOften:'Less often',avoid:'Prefer to avoid'}
const tasteFlags={quick:'Quick meals',easyCleanup:'Fewer dishes',extraServings:'Leftovers'}
function tasteProfile(){
 if(Object.hasOwn(state,'taste'))return profileValid(state.taste)?state.taste:null
 try{const p=JSON.parse(localStorage.getItem('mk-taste'));return profileValid(p)?cleanTaste(p):null}catch{return null}
}
function cleanTaste(p){
 return Object.fromEntries([...Object.keys(tasteLists),...Object.keys(tasteFlags),'spirits'].map(k=>[k,p[k]]))
}
const backupKeys=[...Object.keys(blank()),'expanded']
function backupState(){return {...Object.fromEntries(backupKeys.filter(k=>Object.hasOwn(state,k)).map(k=>[k,state[k]])),taste:tasteProfile(),feedback:cleanFeedback(feedbackRows())}}
function forgetChat(){aiTurn=null;discovered=null;recentIdeas=[];aiContextRev++}
function sharing(){try{return localStorage.getItem('mk-share-taste')==='yes'}catch{return false}}
function shareChoice(on){
 try{localStorage.setItem('mk-share-taste',on?'yes':'no')}catch{alert('Could not remember this choice on this device.')}
 if(!on){forgetChat();if($('aiReply'))$('aiReply').textContent=''}
}
async function saveTaste(p){
 if(busy)return
 if(p&&!profileValid(p))return alert('Use short comma-separated entries of up to 99 characters each.')
 const next=p?cleanTaste(p):null
 forgetChat()
 if(!p)shareChoice(false)
 await commit(s=>{s.taste=next})
 if(state.taste===next){
  try{localStorage.removeItem('mk-taste')}catch{}
  if($('tasteSaved'))$('tasteSaved').textContent=p?'Profile saved on this device.':'Profile removed.'
 }
}
async function importTaste(input){
 if(!input.files[0])return
 try{
 const p=JSON.parse(await input.files[0].text())
 if(!profileValid(p))throw Error()
 await saveTaste(p)
 }catch{alert('Check the preference file format.')}
}
function updateTaste(form){
 const d=new FormData(form)
 const words=k=>[...new Set(String(d.get(k)||'').split(',').map(v=>v.trim()).filter(Boolean))]
 const p={spirits:Array.from({length:Math.max(5,tasteProfile()?.spirits.length||0)},(_,i)=>words('tier'+i))}
 for(const k of Object.keys(tasteLists))p[k]=words(k)
 for(const k of Object.keys(tasteFlags))p[k]=d.has(k)
 const all=p.spirits.flat().map(norm)
 if(new Set(all).size!==all.length)return alert('Assign each spirit to one star level.')
 return saveTaste(p)
}
function tasteSettings(){
 const p=tasteProfile(),editor=screen==='Settings'
 const field=(key,title,vals)=>`<label>${title}<input name="${key}" value="${esc((vals||[]).join(', '))}"></label>`
 return `<section class="panel"><details><summary>Taste preferences · ${p?'Active':'Optional'}</summary>
 <p>Stored on this device and included in private kitchen backups. Local suggestions use this profile automatically.</p>
 ${editor?`<form id="tasteEditor" onsubmit="event.preventDefault();event.stopPropagation();updateTaste(this)">
 <h3>Food & drinks</h3><p>Separate entries with commas. Leave any field blank to skip it.</p>
 <div class="tasteGrid">${Object.entries(tasteLists).map(([k,t])=>field(k,t,p?.[k])).join('')}</div>
 <div class="row">${Object.entries(tasteFlags).map(([k,t])=>`<label class="mkCheck"><input type="checkbox" name="${k}" ${p?.[k]?'checked':''}>${t}</label>`).join('')}</div>
 <h3>Spirit preferences</h3><p>Higher ratings make a suggestion more likely. All spirits remain eligible.</p>
 ${Array.from({length:Math.max(5,p?.spirits.length||0)},(_,i)=>field('tier'+i,i<5?(5-i)+' ★':'Legacy tier '+(i+1),p?.spirits[i])).join('')}
 <button>Save preferences</button> ${p?'<button class="danger" type="button" onclick="if(confirm(\'Remove this taste profile?\'))saveTaste(null)">Remove profile</button>':''}</form>`:
 `<p>${esc(p?.cuisines.join(' · '))}</p><button class="secondary" onclick="go('Settings')">Edit in Settings</button>`}
 <label>Load preference file<input type="file" accept=".json,application/json" onchange="importTaste(this)"></label>
 </details><small id="tasteSaved" role="status"></small></section>`
}
// Preference learning is deterministic, on-device, and derived from current ratings.
// A recipe contributes once (averaged meal rating or latest cocktail rating).
const feedbackLimit=300,featureTypes=['ingredient','tag','preparation','time','cleanup','spirit']
function learningEnabled(){try{return localStorage.getItem('mk-learning')!=='off'}catch{return true}}
function feedbackRows(s=state){return Array.isArray(s.feedback)?s.feedback:[]}
function featureKey(type,label){return type+':'+(type==='ingredient'||type==='spirit'?ingredientKey(label):ideaKey(label))}
function recipeFeatures(kind,r){
 const features=new Map()
 const add=(type,label)=>{
  if(typeof label!=='string')return
  label=label.trim().slice(0,80)
  const key=featureKey(type,label)
  if(!label||!ideaKey(label)||features.has(key))return
  features.set(key,{type,label})
 }
 const parts=r.items||r.ingredients||[]
 for(const i of parts.slice(0,24))if(!/^(ice|water|salt|pepper|black pepper|oil|vegetable oil|olive oil)$/i.test(i.name.trim()))add('ingredient',i.name)
 const tags=Array.isArray(r.tags)?r.tags:String(r.tags||'').split(/[,;|]/)
 for(const t of tags.slice(0,10))if(typeof t==='string'&&!/^(breakfast|lunch|dinner|meal|cocktail|drink|recipe)$/i.test(t.trim()))add('tag',t)
 const method=norm(r.instructions||r.method||'')
 if(kind==='meal'){
  if(r.minutes>0)add('time',r.minutes<=30?'30 minutes or less':r.minutes<=60?'31–60 minutes':'Over 60 minutes')
  const vessels=(r.equipment||[]).filter(s=>/pan|pot|sheet|bowl|wok|skillet|dutch oven|tray|dish/i.test(s))
  if(/one[- ](?:pot|pan)|sheet pan/i.test(r.name+' '+tags.join(' '))||vessels.length===1)add('cleanup','One cooking vessel')
  else if(vessels.length>1)add('cleanup','Multiple cooking vessels')
  for(const [pattern,label] of [[/\broast|\bbake|\bbaked/,'Oven baked / roasted'],[/\bgrill/,'Grilled'],[/\bstir[- ]fry|\bstir[- ]fried/,'Stir-fried'],[/\bsimmer|\bstew|\bbraise/,'Simmered / braised'],[/\bsteam/,'Steamed'],[/\bsaute|\bsauté|\bskillet/,'Skillet cooked']])if(pattern.test(method))add('preparation',label)
 }else{
  if(parts[0])add('spirit',parts[0].name)
  if(/\bshak/.test(method))add('preparation','Shaken')
  if(/\bstir/.test(method))add('preparation','Stirred')
  if(/\bblend/.test(method))add('preparation','Blended')
  if(/\btiki\b|\bmai tai\b|\bzombie\b/i.test(r.name+' '+tags.join(' ')))add('tag','Tiki')
 }
 return [...features.values()].slice(0,40)
}
function validFeedback(rows){
 return Array.isArray(rows)&&rows.length<=feedbackLimit&&rows.every(r=>r&&['meal','cocktail'].includes(r.kind)&&['saved','rejected'].includes(r.action)&&typeof r.name==='string'&&r.name.length>0&&r.name.length<=90&&
 (r.ref===null||typeof r.ref==='string'&&r.ref.length<=100)&&Array.isArray(r.features)&&r.features.length<=40&&r.features.every(f=>f&&featureTypes.includes(f.type)&&typeof f.label==='string'&&f.label.trim()&&f.label.length<=80))&&
 new Set(rows.map(r=>r.kind+':'+ideaKey(r.name))).size===rows.length
}
function cleanFeedback(rows){return rows.map(r=>({kind:r.kind,action:r.action,name:r.name,ref:r.ref,features:r.features.map(f=>({type:f.type,label:f.label}))}))}
function feedbackFor(kind,d,s=state){return feedbackRows(s).find(r=>r.kind===kind&&ideaKey(r.name)===ideaKey(d.name))}
function setFeedback(s,kind,d,action,ref=null){
 const rows=feedbackRows(s).filter(r=>r.kind!==kind||ideaKey(r.name)!==ideaKey(d.name))
 if(action)rows.push({kind,action,name:d.name,ref,features:recipeFeatures(kind,d)})
 s.feedback=rows.slice(-feedbackLimit)
}
function learnedProfile(kind,s=state){
 const totals=new Map(),rated=new Set()
 const add=(features,value,source)=>{
  for(const f of features){
   const key=featureKey(f.type,f.label)
   const row=totals.get(key)||{...f,sum:0,evidence:0,ratings:0}
   row.sum+=value;row.evidence++;if(source==='rating')row.ratings++
   totals.set(key,row)
  }
 }
 if(kind==='meal'){
  for(const r of s.recipes){
   const rating=mealScore(r)
   if(!rating)continue
   rated.add(String(r.id));rated.add('name:'+ideaKey(r.name))
   add(recipeFeatures(kind,r),rating-3,'rating')
  }
 }else{
  const b=barData(s)
  drinkBook(b).forEach((r,j)=>{
   const rating=b.ratings[r.name]
   if(!Number.isInteger(rating)||rating<1||rating>5)return
   rated.add(String(j));rated.add('name:'+ideaKey(r.name))
   add(recipeFeatures(kind,r),rating-3,'rating')
  })
 }
 for(const r of feedbackRows(s)){
  if(r.kind!==kind||r.action==='saved'&&(rated.has(r.ref)||rated.has('name:'+ideaKey(r.name))))continue
  add(r.features,r.action==='saved'?.4:-.8,'feedback')
 }
 // Shrink sparse evidence toward neutral. Neutral ratings dilute conflicting evidence.
 return [...totals.values()].map(r=>({type:r.type,label:r.label,score:num(r.sum/(r.evidence+2)),evidence:r.evidence,ratings:r.ratings}))
 .filter(r=>Math.abs(r.score)>=.08).sort((a,b)=>Math.abs(b.score)-Math.abs(a.score)||b.evidence-a.evidence||a.label.localeCompare(b.label))
}
function learnedFit(kind,d,profile){
 if(!profile?.length)return 0
 const map=new Map(profile.map(f=>[featureKey(f.type,f.label),f.score]))
 const hits=recipeFeatures(kind,d).map(f=>map.get(featureKey(f.type,f.label))||0).filter(Boolean)
 return hits.length?Math.max(-6,Math.min(6,hits.reduce((a,b)=>a+b,0)/Math.sqrt(hits.length)*3)):0
}
function learnedForAI(kind){
 const pack=k=>{
  const rows=learnedProfile(k),chosen=[...rows.filter(r=>r.score>0).slice(0,5),...rows.filter(r=>r.score<0).slice(0,5)]
  for(const row of rows)if(chosen.length<10&&!chosen.includes(row))chosen.push(row)
  return chosen.map(f=>[f.type,f.label.slice(0,50),f.score,f.evidence])
 }
 return kind?{[kind]:pack(kind)}:{meal:pack('meal'),cocktail:pack('cocktail')}
}
function learningSettings(){
 const enabled=learningEnabled()
 const show=kind=>{
  const rows=learnedProfile(kind),list=(rows,positive)=>rows.filter(r=>positive?r.score>0:r.score<0).slice(0,5).map(r=>esc(r.label)+' <small>('+r.evidence+' signal'+(r.evidence===1?'':'s')+')</small>').join(' · ')||'Not enough feedback yet'
  return '<h3>'+ (kind==='meal'?'Meals':'Cocktails')+'</h3><p><strong>More likely</strong> · '+list(rows,true)+'</p><p><strong>Less likely</strong> · '+list(rows,false)+'</p>'
 }
 return `<section class="panel"><details><summary>Learned preferences · ${enabled?'On':'Paused'}</summary>
 <p>Morgan learns locally from star ratings, saved ideas and explicit “Not my taste” feedback. Saving is a weaker signal than rating; skipping is neutral. These are tentative preferences, not exclusions.</p>
 <label class="mkCheck"><input type="checkbox" ${enabled?'checked':''} onchange="toggleLearning(this.checked)"> Use learned preferences</label>
 ${show('meal')}${show('cocktail')}
 <p>${feedbackRows().filter(r=>r.action==='saved').length} saved suggestions · ${feedbackRows().filter(r=>r.action==='rejected').length} explicit dislikes recorded</p>
 <button class="secondary" ${feedbackRows().length?'':'disabled'} onclick="clearFeedback()">Clear recommendation feedback</button>
 <small>Clearing feedback keeps your recipe ratings and explicit taste profile. Ratings continue to inform learning when enabled. Sharing learned preferences with AI requires the taste-sharing checkbox in Ask Morgan.</small></details></section>`
}
function toggleLearning(on){
 localStorage.setItem('mk-learning',on?'on':'off');forgetChat();render()
}
async function clearFeedback(){
 if(busy||!confirm('Clear saved and rejected recommendation feedback? Recipe ratings and recipes will not change.'))return
 forgetChat();await commit(s=>{s.feedback=[]})
}

function localRejections(s){
 try{const r=JSON.parse(localStorage.getItem('mk-local-rejections'));return r?.end===s.end?r.count||0:0}catch{return 0}
}
function recordLocalRejection(s){
 if(!s?.end)return
 try{localStorage.setItem('mk-local-rejections',JSON.stringify({end:s.end,count:localRejections(s)+1}))}catch{}
}
function annualSummary(s){
 const finish=new Date(s.end||0),start=new Date(finish)
 start.setUTCFullYear(start.getUTCFullYear()-1)
 const days=Math.min(1,Math.max(86400000,Date.now()-start)/(finish-start))
 return `<p>${s.success??0} successful model responses · ${s.failed??0} failed · ${s.pending??0} pending${(s.legacy??s.count)?' · '+(s.legacy??s.count)+' earlier, unclassified':''}</p>
 <p>Of successful model responses, ${localRejections(s)} discovery results rejected locally on this device.</p><p>Projected annual usage <strong>${s.end?'$'+(s.spent/1e9/days).toFixed(4):'—'}</strong></p>
 <small>Based on estimated usage over elapsed time, counting at least one day. Early estimates may fluctuate. Excludes holds. The $4 stop still applies.</small>`
}
function tasteFit(x,p){
 let score=0,why=[]
 if(!p)return {score,why}
 const bump=(n,reason)=>{score+=n;if(reason)why.push(reason)}
 const words=s=>' '+norm(s).replace(/[^a-z0-9à-ž]+/g,' ')+' '
 const text=words([x.name,x.recipe?.tags,...x.parts.map(i=>i.name)].join(' '))
 const match=a=>a.find(s=>text.includes(words(s)))
 if(x.recipe){
 const r=x.recipe,c=match(p.cuisines)
 if(c)bump(3,c)
 if(match(p.flavors))bump(3,'Favorite flavor')
 if(p.quick&&r.minutes)bump(Math.max(-6,Math.min(3,(45-r.minutes)/6)),r.minutes<=30?'Quick meal':'')
 if(p.extraServings&&r.servings>1)bump(Math.min(4,r.servings-1),r.servings+' servings')
 if(p.easyCleanup){
 const tools=(r.equipment||[]).filter(s=>/pan|pot|sheet|bowl|wok|skillet|dutch oven|tray|dish/i.test(s))
 if(match(['one pot','one pan','sheet pan']))bump(4,'One-pan recipe')
 else if(tools.length===1)bump(2,'One cooking vessel listed')
 else if(tools.length>1)bump(-2*(tools.length-1))
 }
 }else{
 const tier=p.spirits.findIndex(a=>a.some(s=>words(x.parts[0].name).includes(words(s))))
 if(tier>=0)bump(Math.max(1,7-tier*2),x.parts[0].name+' base')
 if(match(p.styles))bump(4,'Favorite style')
 if(match(p.occasional))bump(-1)
 if(match(p.lessOften))bump(-9)
 }
 if(match(p.avoid))bump(-24)
 return {score:score*(x.rating?0.35:1),why}
}

// Weighted sampling without replacement. Keep the bar stable while browsing.
const sessionDraws=new Map()
function barDraw(x){
 if(!sessionDraws.has(x.d.name))sessionDraws.set(x.d.name,Math.random())
 return sessionDraws.get(x.d.name)
}
function variedPicks(items,draw=Math.random){
 return items.map(x=>({x,key:x.score-4*Math.log(-Math.log(Math.max(1e-12,draw(x))))}))
 .sort((a,b)=>b.key-a.key).slice(0,3).map(o=>o.x)
}
function localIdeas(question){
 const profile=tasteProfile()
 const q=norm(question),drinks=/tiki|mezcal|whisky|scotch|cocktail|drink|gin\b|bourbon|whiskey|rum\b|tequila|vodka|martini/.test(q)
 const fresh=/unrated|new to me|haven.t (tried|rated)/.test(q)
 const limit=Number(q.match(/(\d+)\s*(?:min|minute)/)?.[1]||0)
 const available=/right now|no shopping|without (?:going )?(?:grocery )?shopping|on hand|already have/.test(q)
 const words=q.split(/[^a-z0-9]+/).filter(w=>w.length>=3)
 const overlap=names=>words.filter(w=>names.some(n=>norm(n).split(/[^a-z0-9]+/).includes(w))).length
 const list=drinks?pickDrinks().map(({d,gaps,rating})=>({name:d.name,rating,parts:d.items,missing:gaps.length,drink:drinkBook().indexOf(d)})):
 state.recipes.map(r=>{
 return {name:r.name,rating:mealScore(r),parts:r.ingredients,missing:missing([{recipe:r,servings:r.servings}]).length,recipe:r}
 })
 const learned=learningEnabled()?learnedProfile(drinks?'cocktail':'meal'):[]
 const requested=drinks&&q.match(/\b(gin|rum|whiskey|whisky|bourbon|tequila|vodka|mezcal|scotch)\b/)?.[1]
 const matches=x=>!requested||x.parts.some(i=>/^(whiskey|whisky)$/.test(requested)?/whisk[e]?y|bourbon|scotch/i.test(i.name):norm(i.name).split(' ').includes(requested))
 const ranked=list.filter(x=>matches(x)&&(!fresh||!x.rating)&&(!available||!x.missing)&&(!limit||!x.recipe||x.recipe.minutes<=limit)).map(x=>{
 const soon=state.inventory.filter(i=>i.expiry&&i.expiry>=today()&&i.expiry<=offset(today(),3)&&i.qty>0&&x.parts.some(p=>norm(i.name)===norm(p.name))).map(i=>i.name)
 const fit=tasteFit(x,profile)
 const learnedScore=learnedFit(drinks?'cocktail':'meal',x.recipe||drinkBook()[x.drink],learned)
 const score=fit.score+learnedScore+overlap([x.name,...x.parts.map(p=>p.name)])*18+(x.rating||3)*3-10*x.missing+soon.length*6
 return {...x,soon,score,why:[...fit.why,...(learnedScore>=1?['Fits learned preferences']:[])]}
 })
 return drinks?variedPicks(ranked):ranked.sort((a,b)=>b.score-a.score).slice(0,3)
}
let aiTurn=null, aiBusy=false, aiRevision=0, aiContextRev=0
const aiOn=()=>{try{return localStorage.getItem('mk-ai')==='on'}catch{return false}}
function aiSettings(){
 return `<section class="panel"><h2>AI & annual cost</h2>
 <div id="annual" aria-live="polite">Checking budget…</div>
 <div class="row"><button id="aiEnable" onclick="controlAI('enable')">Enable AI</button>
 <button id="aiDisable" class="danger" onclick="controlAI('disable')">Disable AI</button>
 <button class="secondary" onclick="controlAI('status')">Refresh</button></div>
 <button class="secondary" onclick="controlAI('verify')">Check keyless sign-in</button>
 <p id="aiNotice"  role="status"></p>
 <small>Only sending a live chat or discovery request uses credits. Disabling stops new requests. Offline, it stops this device only. Reconnect and tap Disable AI again for all devices.</small></section>`
}
function aiButtons(status){
 for(const [id,active,label,selected] of [['aiEnable',status==='On','Enable AI','✓ AI enabled'],['aiDisable',status==='Off'||status==='Off on this device','Disable AI','✓ AI off']]){
  const button=$(id)
  if(!button)continue
  button.textContent=active?selected:label
  button.setAttribute?.('aria-pressed',String(active))
  button.disabled=active&&(id==='aiEnable'||status==='Off')
 }
}
function drawCost(s){
 const el=$('annual')
 if(!el)return
 const money=n=>'$'+(n/1e9).toFixed(5)
 const used=s.spent+s.held
 const status=s.configured===false?'Keyless setup incomplete':s.locked?'Locked by server':s.end&&Date.now()>=s.end?'Period ended':used+4500000>s.limit?'Limit reached':!s.on?'Off':aiOn()?'On':'Off on this device'
 aiButtons(status)
 el.innerHTML=`<strong>AI · ${status} · ${s.count} requests</strong>${annualSummary(s)}
 <p>${money(s.spent)} estimated usage</p><p>${money(s.held)} reserved · pending or unknown, separate from usage</p>
 <progress style="width:100%;accent-color:#70ab87" max="5000000000" value="${s.spent}" aria-label="Estimated annual usage"></progress>
 <p>${money(Math.max(0,s.limit-used))} available before the $4 stop · $5 annual budget</p>
 <p>${s.end?'Ends '+new Date(s.end).toLocaleString():'Starts when first enabled'} · No automatic renewal</p>
 <small>App estimates only. Pending or unconfirmed requests keep their reservation.</small>`
}
async function aiCall(action,body){
 const host=localStorage.getItem('mk-host'),token=localStorage.getItem('mk-key')
 if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(host)||!token)throw Error('Connect the recipe importer in Settings first.')
 const r=await fetch(host+'/ai/'+action,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token},body,signal:AbortSignal.timeout(45000)})
 if(!r.ok)throw Error('Check your connection, Worker version and import key.')
 const data=await r.json()
 if(!data.state)throw Error('No budget data available.')
 return data
}
async function controlAI(action){
 if(action==='enable'&&!confirm('Start or resume paid AI on this device and enable the server? The annual tracker stops requests at $4.'))return
 if(action==='disable'){localStorage.removeItem('mk-ai');forgetChat()}
 const rev=++aiRevision
 const notice=$('aiNotice')
 aiButtons(action==='disable'?'Off on this device':'Pending')
 notice.textContent='Connecting…'
 try{
  const data=await aiCall(action)
  if(rev!==aiRevision)return
  if(action==='enable'&&!data.error&&data.state.on)localStorage.setItem('mk-ai','on')
  if(!data.state.on)localStorage.removeItem('mk-ai')
  drawCost(data.state)
  notice.textContent=data.error||(data.verified?'Keyless sign-in verified. No model request sent.':action==='enable'?'AI enabled. No model request sent.':action==='disable'?'AI disabled.':'')
 }catch(e){
  if(rev!==aiRevision)return
  if($('annual'))$('annual').textContent='Tracker unavailable · Server status unknown'
  notice.textContent=(action==='disable'?'Off here. Retry online to disable everywhere. ':'')+e.message
 }
}
let discovered=null, discoveryKind='',recentIdeas=[]
function ideaKey(s){return norm(s).normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]/gu,'')}
function catalog(kind){
 return kind==='meal'?state.recipes:drinkBook()
}
function ingredientKey(name){
 const k=ideaKey(name)
 return ({limes:'lime',lemons:'lemon',eggs:'egg',tomatoes:'tomato',onions:'onion',potatoes:'potato',cointreau:'triplesec',sodawater:'clubsoda',sparklingwater:'clubsoda',mintleaves:'mint'})[k]||k
}
function similarIdea(kind,a,b){
 if(ideaKey(a.name)===ideaKey(b.name))return true
 const parts=x=>new Map((x.items||x.ingredients).map(i=>[ingredientKey(i.name),canonical(i.name,i.unit,i.qty)]))
 const pa=parts(a),pb=parts(b)
 if(pa.size!==pb.size||[...pa.keys()].some(k=>!pb.has(k)))return false
 // Equivalent ingredients alone do not make a different preparation a duplicate.
 const ratios=[...pa].map(([k,v])=>v.dim===pb.get(k).dim?v.qty/pb.get(k).qty:NaN)
 if(!ratios.every(v=>Number.isFinite(v)&&v>0)||Math.max(...ratios)/Math.min(...ratios)>1.25)return false
 if(kind==='cocktail')return true
 const method=x=>new Set(norm(x.instructions||'').match(/[a-z]{4,}/g)||[])
 const ma=method(a),mb=method(b)
 const overlap=[...ma].filter(w=>mb.has(w)).length/Math.max(1,ma.size,mb.size)
 return overlap>=.55
}
function alreadySaved(kind,d){
 return catalog(kind).some(x=>similarIdea(kind,x,d))
}
function parseIdea(kind,text){
 const x=JSON.parse(text),drink=kind==='cocktail'
 const word=v=>typeof v==='string'&&v.trim()&&v.length<=500
 const list=v=>Array.isArray(v)&&v.length<=10&&v.every(word)
 if(!x||!word(x.name)||x.name.length>90||!ideaKey(x.name)||!word(x.why)||!list(x.steps)||!x.steps.length||!list(x.tags)||!list(x.equipment)||typeof x.garnish!=='string'||
 !Number.isInteger(x.servings)||x.servings<1||x.servings>100||!Number.isInteger(x.minutes)||x.minutes<1||!Array.isArray(x.ingredients)||!x.ingredients.length||x.ingredients.length>10||x.steps.length>6||x.garnish.length>120||
 !x.ingredients.every(i=>i&&word(i.name)&&Number.isFinite(i.qty)&&i.qty>=0.001&&i.qty<=100000&&(drink?['fl oz','each','dash']:units.filter(u=>u!=='available')).includes(i.unit))||
 new Set(x.ingredients.map(i=>ingredientKey(i.name))).size!==x.ingredients.length)throw Error('Incomplete recipe. Nothing was saved.')
 const name=x.name.trim(),steps=x.steps.map(s=>s.trim()),method=steps.join('\n')
 const draft=drink?{name,tags:x.tags,garnish:x.garnish,method,items:x.ingredients.map(i=>makePour(i.name,String(i.qty),i.unit))}:
 {name,minutes:x.minutes,servings:x.servings,equipment:x.equipment,tags:x.tags.join(', '),ingredients:x.ingredients.map(({name,qty,unit})=>({name:name.trim(),qty,unit})),instructions:method}
 draft.source={kind:'ai',label:'Morgan',url:''}
 if(drink&&(!drinkValid(draft)||x.servings!==1))throw Error('Invalid cocktail. Nothing was saved.')
 if(alreadySaved(kind,draft)||recentIdeas.some(i=>i.kind===kind&&similarIdea(kind,i.draft,draft)))throw Error('Morgan suggested a repeat. It was filtered out. Try a different ingredient or style.')
 return {kind,draft,steps,why:x.why}
}
function ideaGaps(kind,d){
 // Check unexpired stock independently of the model, including quantities.
 const inventory=state.inventory.filter(i=>i.qty>0&&(!i.expiry||i.expiry>=today()))
 return (d.items||d.ingredients).filter(i=>i.qty===null?!inventory.some(x=>ingredientKey(x.name)===ingredientKey(i.name.replace(/,? (to taste|as needed)$/i,''))):!(kind==='cocktail'&&ingredientKey(i.name)==='ice')&&amount(i.name,i.unit==='dash'?'available':i.unit,inventory)<i.qty-1e-8)
}
function ideaCard(){
 if(!discovered)return ''
 const {kind,draft:d,steps,why}=discovered,drink=kind==='cocktail'
 const gaps=ideaGaps(kind,d)
 const parts=d.items||d.ingredients,feedback=feedbackFor(kind,d),saved=alreadySaved(kind,d)
 return `<article class="newIdea"><small>NEW ${drink?'COCKTAIL':'MEAL'}</small><h3>${esc(d.name)}</h3>
 ${sourceHTML(d)}<p>${esc(why)}</p>${saved?photoFigure(d):photoEditor(d.photo,'ideaPhotoEditor')}${drink?'':`<p>${d.minutes?d.minutes+' min':'Time unknown'} · Serves ${d.servings} · ${esc(d.equipment.join(', ')||'No special equipment listed')}</p>`}
 ${!drink&&specialty(d).length?'<p class="special">Special equipment · '+esc(specialty(d).join(', '))+'</p>':''}
 <strong>${gaps.length?'Check or buy · '+esc(gaps.map(g=>g.name).join(', ')):'All required ingredients listed in stock'}</strong>
 <ul>${parts.map(i=>`<li>${esc(drink?barMeasure(i):i.qty===null?'As needed ·':num(i.qty)+(i.unit==='each'?'':' '+i.unit))} ${esc(i.name)}</li>`).join('')}${d.garnish?'<li>Optional · '+esc(d.garnish)+'</li>':''}</ul>
 <ol>${steps.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>
 <div class="row ideaActions"><button ${saved?'disabled>✓ Saved':`onclick="saveIdea()">Save to My ${drink?'Bar':'Recipes'}`}</button>
 ${saved?'':feedback?.action==='rejected'?'<button class="secondary" onclick="rejectIdea(true)">Undo feedback</button>':'<button class="secondary" onclick="rejectIdea()">Not my taste</button>'}
 <button class="secondary" onclick="skipIdea()">Dismiss</button></div>
 ${feedback?.action==='rejected'&&!saved?'<p role="status">Feedback saved. Morgan will treat this as a mild negative signal.</p>':''}
 <small>Not my taste records feedback. Dismiss is neutral. Neither uses AI credits.</small></article>`
}
async function saveIdea(){
 if(!discovered||busy)return
 const {kind,draft}=discovered
 if(alreadySaved(kind,draft))return
 try{if($('ideaPhotoEditor')?.querySelector)draft.photo=editorPhoto('ideaPhotoEditor')}catch(e){alert(e.message);return}
 await commit(s=>{
  if(kind==='meal'){const id=uid();s.recipes.push({...draft,id});setFeedback(s,kind,draft,'saved',id)}
  else{const b=s.bar??=freshBar(),slot=drinkBook(b).length;saveMix(b,slot,draft);setFeedback(s,kind,draft,'saved',String(slot))}
 })
}
async function rejectIdea(undo=false){
 if(!discovered||busy||aiBusy)return
 const {kind,draft}=discovered
 if(alreadySaved(kind,draft))return
 try{if($('ideaPhotoEditor')?.querySelector)draft.photo=editorPhoto('ideaPhotoEditor')}catch(e){alert(e.message);return}
 await commit(s=>setFeedback(s,kind,draft,undo?null:'rejected'))
}
function skipIdea(){
 if(aiBusy||busy)return
 discovered=null;aiTurn=null
 if($('aiReply'))$('aiReply').textContent='Idea dismissed. Request another whenever you like.'
}
function chooseDiscovery(kind){
 if(aiBusy)return
 discoveryKind=kind
 discovered=null
 $('aiReply').textContent=kind?'':aiTurn?.answer||''
 for(const [k,id] of [['','modeChat'],['meal','modeMeal'],['cocktail','modeDrink']])$(id).setAttribute('aria-pressed',String(kind===k))
 $('aiText').placeholder=kind?'Optional · What are you in the mood for?':'What could I cook tonight?'
 $('stockOnly').hidden=!kind
 $('aiSend').textContent=kind?'Suggest a new '+kind:'Send to Morgan'
}
function discoveryPayload(kind,q,prefs,only,includeLearned=false){
 const drink=kind==='cocktail',book=catalog(kind)
 const terms=norm(q).match(/[a-z]{3,}/g)||[]
 const relevance=name=>terms.filter(t=>norm(name).includes(t)).length
 const inventory=state.inventory.filter(i=>i.qty>0&&(!i.expiry||i.expiry>=today()))
 .sort((a,b)=>relevance(b.name)-relevance(a.name)||Number(!!b.bottle===drink)-Number(!!a.bottle===drink)||(a.expiry||'z').localeCompare(b.expiry||'z'))
 const stock=[]
 const seen=new Set()
 for(const i of inventory){
  const k=canonical(i.name,i.unit,1).key
  if(seen.has(k))continue
  seen.add(k)
  const qty=amount(i.name,i.unit,inventory)
  stock.push([i.name.slice(0,100),qty===Infinity?'available':num(qty)+' '+i.unit,i.expiry&&i.expiry<=offset(today(),3)?'soon':''])
 }
 const ratings=book.map(r=>{
  const rating=drink?barData().ratings[r.name]:num(mealScore(r))
  return [r.name.slice(0,100),rating,(r.items||r.ingredients).slice(0,8).map(i=>i.name.slice(0,50))]
 }).filter(r=>r[1]).sort((a,b)=>relevance(b[0])-relevance(a[0])||Math.abs(b[1]-3)-Math.abs(a[1]-3)).slice(0,20)
 const recent=recentIdeas.filter(i=>i.kind===kind).map(i=>i.draft.name).reverse()
 const ranked=book.slice().sort((a,b)=>relevance(b.name)-relevance(a.name))
 const excluded=[...new Set([...recent,...ranked.map(x=>x.name)])].slice(0,200).map(n=>n.slice(0,100))
 // Bound each category independently so large inventories cannot crowd out ratings/tastes.
 const size=x=>new TextEncoder().encode(JSON.stringify(x)).length
 const preferences=prefs?structuredClone(prefs):null
 if(preferences){
  const lists=[...Object.keys(tasteLists).map(k=>preferences[k]),...preferences.spirits]
  while(size(preferences)>2000&&lists.some(a=>a.length))lists.sort((a,b)=>b.length-a.length)[0].pop()
 }
 const payload={discover:kind,question:q,preferences,onHandOnly:only,stock:stock.slice(0,100),ratings,excluded}
 if(includeLearned&&learningEnabled())payload.learnedPreferences=learnedForAI(kind)
 for(const [list,budget] of [[payload.stock,3500],[ratings,1800],[excluded,1800]])while(list.length&&size(list)>budget)list.pop()
 for(const list of [excluded,ratings,payload.stock,...Object.values(payload.learnedPreferences||{})])while(list.length&&size(payload)>10000)list.pop()
 return payload
}
// Public link index only: no personal data, copied recipe text or API credentials.
// The publisher's actual recipe is fetched and parsed when the user asks.
const publishedIndex={
 meal:[
 ['Chicken Piccata','chicken|lemon|capers','https://brianlagerstrom.com/recipes/chicken-piccata/'],
 ['Blackened Chicken Alfredo','chicken|pasta|cream','https://brianlagerstrom.com/recipes/blackened-chicken-alfredo/'],
 ['Chicken Marsala with Creamy Polenta','chicken|mushrooms|polenta','https://brianlagerstrom.com/recipes/chicken-marsala/'],
 ['Creamy Tortellini Soup','tortellini|spinach|tomato','https://tastesbetterfromscratch.com/creamy-tomato-and-spinach-tortellini-soup/'],
 ["Garlic Shrimp and Orzo Skillet", "shrimp|orzo|garlic", "https://www.budgetbytes.com/garlic-shrimp-and-orzo-skillet/"],
 ["Lemon Garlic Shrimp and Rice", "shrimp|rice|lemon", "https://www.budgetbytes.com/one-pot-lemon-garlic-shrimp-and-rice/"],
 ["Shrimp Scampi", "shrimp|garlic|butter", "https://www.budgetbytes.com/shrimp-scampi/"],
 ["Beef and Cabbage Stir Fry", "beef|cabbage", "https://www.budgetbytes.com/beef-cabbage-stir-fry/"],
 ["Beef Taco Skillet", "beef|taco", "https://www.budgetbytes.com/beef-taco-skillet/"],
 ["Glazed Pork Chops", "pork|chops", "https://www.budgetbytes.com/glazed-pork-chops/"],
 ["Slow Cooker Carnitas", "pork|carnitas", "https://www.budgetbytes.com/slow-cooker-carnitas/"],
 ["Smothered Pork Chops", "pork|chops", "https://www.budgetbytes.com/smothered-pork-chops/"],
 ["Mushroom Rice", "mushrooms|rice", "https://www.budgetbytes.com/mushroom-rice/"],
 ["Stuffed Mushrooms", "mushrooms", "https://www.budgetbytes.com/stuffed-mushrooms/"],
 ["Creamy Mushroom Chicken", "mushrooms|chicken", "https://www.budgetbytes.com/creamy-garlic-mushroom-chicken/"],
 ['Southwest Chicken Skillet','chicken|rice|beans|salsa','https://www.budgetbytes.com/southwest-chicken-skillet/'],
 ['One Pot Teriyaki Chicken and Rice','chicken|rice|teriyaki','https://www.budgetbytes.com/one-pot-teriyaki-chicken-and-rice/'],
 ['One Pot Lemon Artichoke Chicken and Rice','chicken|rice|lemon|artichoke','https://www.budgetbytes.com/one-pot-lemon-artichoke-chicken-and-rice/'],
 ['Mexican Quinoa Stew','quinoa|beans|tomatoes','https://cookieandkate.com/mexican-quinoa-stew-recipe/'],
 ['Classic Minestrone Soup','pasta|vegetables|beans','https://cookieandkate.com/classic-minestrone-soup-recipe/'],
 ['Easy Black Bean Tacos','black beans|tortillas|cabbage','https://cookieandkate.com/easy-black-bean-tacos-recipe/'],
 ['Spicy Thai Chicken Stir Fry','chicken|chili|soy','https://www.recipetineats.com/spicy-thai-chicken-stir-fry/'],
 ['Pad See Ew','rice noodles|chicken|soy','https://www.recipetineats.com/thai-stir-fried-noodles-pad-see-ew/'],
 ['Thai Chicken Fried Rice','rice|chicken|eggs','https://www.recipetineats.com/thai-chicken-fried-rice/'],
 ['Thai Basil Chicken Stir Fry','thai|chicken|basil|chili|spicy|stir fry','https://www.recipetineats.com/thai-basil-chicken-stir-fry/'],
 ['Poached Salmon','salmon|lemon|dill','https://www.inspiredtaste.net/62754/poached-salmon/'],
 ['Fettuccine Alfredo','pasta|butter|parmesan','https://www.inspiredtaste.net/73150/fettuccine-alfredo-recipe/']
 ],
 cocktail:[
 ['Siesta','tequila|grapefruit|lime','siesta-cocktail-recipe-7484126'],
 ['Deadbeat Daiquiri','rum|lime','recipes/deadbeat-daiquiri/'],
 ['Dorchester','gin|grapefruit|lime','dorchester-cocktail-recipe-5209797'],
 ['Viking Vacation','rum|pineapple','recipes/viking-vacation/'],
 ['Rum Cannonball','rum|fruit','recipes/rum-cannonball/'],
 ['Kiwi Bird','kiwi|lime','recipes/kiwi-bird/'],
 ['Painkiller','rum|pineapple|orange|coconut','recipes/painkiller/'],
 ['Tequila Honey Bee','tequila|honey|lemon','recipes/tequila-honey-bee/'],
 ['Jungle Bird','rum|campari|pineapple|lime','recipes/jungle-bird/'],
 ['Italian Bird','campari|pineapple','recipes/italian-bird/'],
 ['Lincoln Club Cooler','rum|ginger ale','lincoln-club-cooler-cocktail-recipe-5112486'],
 ['Mezcal Paloma','mezcal|grapefruit|lime','mezcal-paloma-cocktail-recipe-7484747'],
 ['Ranch Water','tequila|lime|sparkling water','ranch-water-cocktail-recipe-5496343'],
 ['Cucumber Gimlet','gin|cucumber|lime','cucumber-gimlet-cocktail-recipe-5176290'],
 ['José Wallbanger','tequila|orange','jose-wallbanger-cocktail-recipe-5077535'],
 ['Smoky Limeade','mezcal|lime','recipes/smoky-limeade/'],
 ['Gold Rush','bourbon|honey|lemon','recipes/gold-rush/'],
 ['Paper Plane','bourbon|aperol|amaro|lemon','recipes/the-paper-plane/'],
 ['Penicillin','scotch|lemon|ginger|honey','recipes/penicillin/'],
 ['Midnight Special','whiskey|coffee','recipes/midnight-special/']
 ].map(([name,tags,slug])=>[name,tags,'https://www.liquor.com/'+slug])
}
const sourceModes=['Prefer published recipes','Published recipes only','AI-generated only']
function sourceMode(){const value=localStorage.getItem('mk-recipe-source');return sourceModes.includes(value)?value:sourceModes[0]}
const publishedFiller=new Set('hey hi hello you your suggest suggesting recommend recommendation recommendations please could would should give tell show provide provide me it any some try find link links website site source published actual real using use want like the for recipe recipes make with and that have can what would minutes minute mins min under within max less than most around about until time cook cooking request sounds savory savoury tasty delicious easy good simple something surprise new dinner lunch breakfast dish dishes meal meals cocktail cocktails beverage drink drinks tonight today morgan quick from ingredients hand only after clean cleanup leftovers leftover'.split(' '))
function publishedText(s){
 return norm(s).normalize('NFKD').replace(/\p{M}/gu,'').replace(/[’']/g,'')
  .replace(/\bbirds?[- ]eye(?: peppers?)?(?: chill?i(?:es|s)?)?\b/g,'chili')
  .replace(/\bchill?i(?:es|s)?\b/g,'chili')
}
function publishedTerms(q){
 return [...new Set((publishedText(q).match(/[a-z]{3,}/g)||[]).filter(x=>!publishedFiller.has(x)))].slice(0,24)
}
function publishedMatch(text,term){
 return publishedText(text).split(/[^a-z0-9]+/).some(w=>w===term||w===term+'s'||term===w+'s')
}
function publishedHint(kind,q){
 const terms=publishedTerms(q)
 if(terms.length){
  // Keep the meaningful cuisine and ingredient words, not the greeting or instructions.
  const generic=new Set(['spicy','hot','mild','sweet','green','red','fresh','something'])
  const core=terms.filter(t=>!generic.has(t))
  return (core.length?core:terms).slice(0,4).join(' ').slice(0,80)
 }
 const stock=state.inventory.filter(i=>i.qty>0&&(!i.expiry||i.expiry>=today())&&(kind==='meal'?!i.bottle:knownBottle(i.name)))
 const stapleLike=i=>staple(i)||/^(?:water|ice|salt|oil|pepper|flour|sugar)$/i.test(i.name)
 const featured=stock.find(i=>!stapleLike(i))
 return featured?.name?.slice(0,80)||''
}
function publishedPool(live,curated){
 const pages=[]
 // Reserve a place for a known source even if a broad publisher query returns many weak links.
 for(let i=0;i<Math.max(live.length,curated.length)&&pages.length<6;i++){
  for(const u of [curated[i],live[i]])if(u&&!pages.includes(u)&&pages.length<6)pages.push(u)
 }
 return pages
}
function publishedLinks(kind,q){
 const terms=publishedTerms(q),p=tasteProfile(), learned=learningEnabled()?learnedProfile(kind):[]
 const stock=state.inventory.filter(i=>i.qty>0&&(!i.expiry||i.expiry>=today()))
 const prior=catalog(kind).concat(recentIdeas.filter(i=>i.kind===kind).map(i=>i.draft))
 return publishedIndex[kind].filter(([name])=>!prior.some(r=>ideaKey(r.name)===ideaKey(name))).map(([name,tags,url])=>{
  const parts=tags.split('|').map(name=>({name,qty:1,unit:'each'})),hay=norm(name+' '+tags)
  const hit=terms.filter(t=>publishedMatch(hay,t)).length
  const onHand=parts.filter(i=>stock.some(x=>norm(x.name).includes(norm(i.name))||norm(i.name).includes(norm(x.name)))).length
  const mock=kind==='meal'?{name,ingredients:parts,tags,minutes:0,equipment:[]}:{name,items:parts,tags:[]}
  const fit=tasteFit({name,parts,recipe:kind==='meal'?mock:null,rating:0},p).score+learnedFit(kind,mock,learned)
  return {url,hit,onHand,score:hit*15+onHand*5+fit+Math.random()}
 }).filter(x=>terms.length?x.hit>0:x.onHand>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.url)
}
function parsePublished(kind,r,address){
 const drink=kind==='cocktail',name=String(r.name||'').trim(),steps=linesOf(r.recipeInstructions),raw=linesOf(r.recipeIngredient)
 const servings=String(r.recipeYield||'').match(/^\s*(\d+)(?:\s+(?:servings?|cocktails?|drinks?|portions?))?\s*$/i)
 const time=String(r.totalTime||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/i)
 if(!name||name.length>150||!steps.length||!raw.length||raw.length>35||!servings||Number(servings[1])<1||Number(servings[1])>100)throw Error('Recipe needs manual review.')
 const yieldQty=Number(servings[1]),garnish=[]
 const parts=[]
 for(let line of raw){
  if(drink&&/^(?:for (?:the )?garnish|to garnish)\s*:/i.test(line)){garnish.push(line.slice(line.indexOf(':')+1).trim());continue}
  if(drink&&/,\s*for (?:the )?garnish$/i.test(line)){garnish.push(line.split(',').slice(0,-1).join(','));continue}
  if(drink&&/^(?:garnish\s*:|optional garnish\s*:)/i.test(line)){garnish.push(line.replace(/^[^:]+:\s*/,''));continue}
  if(drink&&/^(?:ice|ice cubes|ice,? for (?:serving|shaking|stirring))$/i.test(line))continue
  // A cocktail ounce is fluid, not a weight; normalize dashes separately.
  let i=parseLine(drink?line.replace(/\s*\(\d+(?:\.\d+)?\s*(?:ml|milliliters?)\)\s+/gi,' ').replace(/\b(?:fluid ounces?|fl\.?\s*oz\.?)(?=\s)/gi,'oz').replace(/\bdashes\b/gi,'dash'):line)
  if(!drink&&!i.qty&&/^(?:(?:a )?pinch (?:of )?)?(?:(?:kosher|sea|table|black|freshly ground|ground) )*(?:salt|pepper|salt and pepper|red pepper flakes)(?:,? (?:to taste|as needed))?$/i.test(line.trim())){
   parts.push({name:line.trim(),unit:'each',qty:null});continue
  }
  if(!drink&&!i.qty&&/^[a-zA-Z]/.test(line)&&!/[0-9]/.test(line)){parts.push({name:line.trim(),unit:'each',qty:null});continue}
  if(!i.qty||!i.name||/^\d/.test(i.name)||/\b(?:to taste|as needed|for serving)\b/i.test(i.name))throw Error('Ingredient amount needs review.')
  if(drink){
   if(i.unit==='each'&&/^dash\b/i.test(i.name)){i.name=i.name.replace(/^dash\s+/i,'');i.unit='dash'}
   if(i.unit==='oz')i=makePour(i.name,String(i.qty/yieldQty),'fl oz')
   else if(i.unit==='each'||i.unit==='dash')i.qty/=yieldQty
   else if(['ml','l','tsp','tbsp','cup'].includes(i.unit)){i.qty=canonical(i.name,i.unit,i.qty).qty/yieldQty;i.unit='ml'}
   else throw Error('Unclear cocktail measure.')
  }
  // Keep the quantity and ingredient naming as published, not invented aliases.
  parts.push(i)
 }
 if(!parts.length||new Set(parts.map(i=>ingredientKey(i.name))).size!==parts.length)throw Error('Recipe needs review.')
 const source=webSource(r.sourceUrl||address),minutes=time?60*Number(time[1]||0)+Number(time[2]||0):0
 const draft=drink?{name,items:parts,method:steps.join('\n'),garnish:garnish.join(', '),tags:linesOf(r.recipeCategory),source}:
  {name,ingredients:parts,instructions:steps.join('\n'),minutes,servings:yieldQty,tags:String(r.recipeCategory||''),equipment:linesOf(r.tool),source}
 if(drink&&(yieldQty!==1||!drinkValid(draft)))throw Error('Only single cocktails can be imported automatically.')

 if(validPhoto(r.photo)&&r.photo)draft.photo=r.photo
 if(alreadySaved(kind,draft)||recentIdeas.some(i=>i.kind===kind&&similarIdea(kind,i.draft,draft)))throw Error('Already in collection.')
 return {kind,draft,steps,why:'A published recipe from '+source.label+'. Review the original page and quantities before saving. Blank amounts are skipped for shopping and inventory.'}
}
async function liveLinks(kind,q,notes,search){
 if(typeof prompt!=='function')return []
 const sites=kind==='meal'?'Brian Lagerstrom, Tastes Better From Scratch, Budget Bytes, Love and Lemons, A Couple Cooks and Spend With Pennies':'A Couple Cooks, Moody Mixologist and Gastronom'
 const hint=publishedHint(kind,q)
 const phrase=prompt('Search '+sites+' for published recipes. Only these words go to their search services. Cancel to use the built-in directory only.',hint)?.trim()
 if(!phrase)return []
 search.words=phrase
 if(phrase.length>80)throw Error('Use up to 80 characters for publisher search.')
 const host=localStorage.getItem('mk-host'),token=localStorage.getItem('mk-key')
 if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(host)||!token)throw Error('Check the importer connection.')
 try{
  const response=await fetch(host+'/search?kind='+kind,{method:'POST',body:phrase,headers:{Authorization:'Bearer '+token},redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7500)})
  if(!response.ok)throw Error()
  const {hits,unavailable}=await response.json()
  if(unavailable.length)notes.push('Search unavailable at '+unavailable.join(', ')+'.')
  if(!hits.length)notes.push('No live search matches.')
  const terms=publishedTerms(phrase),prior=catalog(kind).concat(recentIdeas.filter(i=>i.kind===kind).map(i=>i.draft))
  return hits.filter(h=>!prior.some(r=>ideaKey(r.name)===ideaKey(h.title)||r.source?.url===h.url)).map(h=>{
   const title=norm(h.title)
   const score=(h.url.startsWith('https://brianlagerstrom.com/recipes/')?2:0)+terms.filter(t=>publishedMatch(title,t)).length*10+state.inventory.filter(i=>i.qty>0&&title.includes(norm(i.name))).length
   return {...h,score}
  }).sort((a,b)=>b.score-a.score).map(h=>h.url)
 }catch{notes.push('Live publisher search unavailable.');return []}
}

async function findPublished(kind,urls,q,only,notes=[]){
 const unique=[...new Set(urls.filter(x=>typeof x==='string'&&x.length<=2048))].slice(0,3)
 const results=await Promise.allSettled(unique.map(async url=>{
  const address=cleanAddress(url)
  const result=await onlineRecipe(address)
  const idea=parsePublished(kind,result,address.href),d=idea.draft,parts=d.ingredients||d.items
  const gaps=ideaGaps(kind,d),p=tasteProfile(),fit=tasteFit({name:d.name,parts,recipe:kind==='meal'?d:null,rating:0},p).score
  const terms=publishedTerms(q),hay=norm([d.name,d.tags,...parts.map(i=>i.name)].join(' '))
  const limit=norm(q).match(/(?:under|within|less than|at most|max)\s+(\d+)\s*(?:min|minutes)/)
  if(kind==='meal'&&limit&&(!d.minutes||d.minutes>Number(limit[1])))throw Error('Too long.')
  const relevance=terms.filter(t=>publishedMatch(hay,t)).length
  if(only&&gaps.length)throw Error('Some required ingredients could not be verified in your pantry.')
  if(terms.length&&!relevance||fit<=-20)throw Error('Not a good match.')
  const matched=parts.filter(i=>terms.some(t=>publishedMatch(i.name,t))).slice(0,3).map(i=>i.name
   .replace(/\s*\(,.*$/,'').replace(/\s*,.+$/,'').trim())
  if(matched.length)idea.why='Works with '+matched.join(', ')+'. '+idea.why
  if(!terms.length&&gaps.length===parts.length)throw Error('No ingredients match.')
  const learned=learningEnabled()?learnedFit(kind,d,learnedProfile(kind)):0
  return {idea,score:relevance*15+(parts.length-gaps.length)/parts.length*18-gaps.length*2+fit+learned}
 }))
 for(const r of results)if(r.status==='rejected'&&!notes.includes(r.reason.message))notes.push(r.reason.message)
 return results.filter(r=>r.status==='fulfilled').map(r=>r.value).sort((a,b)=>b.score-a.score)[0]?.idea
}
function showIdea(idea,out,q){
 discovered=idea;recentIdeas=[...recentIdeas,idea].slice(-12)
 aiTurn={question:q,answer:idea.draft.name+' — '+idea.why+' Source: '+sourceText(idea.draft)+' Ingredients: '+(idea.draft.items||idea.draft.ingredients).map(i=>i.name).join(', ')}
 out.innerHTML=ideaCard();initPhotoEditor('ideaPhotoEditor',idea.draft.photo);$('aiText').value=''
}

function aiPanel(){
 return `<section class="panel"><h2>Chat with Morgan</h2>
 ${aiOn()?`<div class="row mkModes">
 <button id="modeChat" aria-pressed="${!discoveryKind}" onclick="chooseDiscovery('')">Chat</button>
 <button id="modeMeal" aria-pressed="${discoveryKind==='meal'}" onclick="chooseDiscovery('meal')">New meal</button>
 <button id="modeDrink" aria-pressed="${discoveryKind==='cocktail'}" onclick="chooseDiscovery('cocktail')">New cocktail</button></div>
 <p>Discover a recipe outside your collection. Review it before saving.</p><small>Chat responses are AI-generated; published recipe links are verified in New meal or New cocktail.</small>
 <textarea id="aiText" aria-label="Request for Morgan" maxlength="700" placeholder="${discoveryKind?'Optional · What are you in the mood for?':'What could I cook tonight?'}"></textarea>
 <div id="stockOnly" ${discoveryKind?'':'hidden'}><label>Recipe source<select id="recipeSourceMode" onchange="localStorage.setItem('mk-recipe-source',this.value)">${opts(sourceModes,sourceMode())}</select></label><label class="mkCheck"><input type="checkbox" id="onlyHave"> Only use ingredients on hand</label><small>Published recipes are checked first through the importer without AI credits. Confirm search words before sharing them with publishers. The importer checks up to six recipe pages. If none fit, Morgan asks before using AI.</small></div>
 <label class="mkCheck"><input type="checkbox" id="aiTaste" ${sharing()?'checked':''} onchange="shareChoice(this.checked)"> Include my taste and learned preferences</label>
 <p><small>Sharing choice remembered on this device. Learned feedback stays local unless you check the box; only a compact summary is shared. Sending shares your request, selected stock, ratings and matching items with OpenAI. Discovery includes a limited selection of saved titles; the full collection is checked here before saving. Chat includes the previous exchange.</small></p>
 <div class="row"><button id="aiSend" onclick="sendAI()">${discoveryKind?'Suggest a new '+discoveryKind:'Send to Morgan'}</button>
 <button class="secondary" onclick="forgetChat();render()">Clear conversation</button></div>
 <div id="aiReply" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere">${discovered?ideaCard():esc(aiTurn?.answer||'')}</div>`:'AI is off on this device. Enable it in Settings to discover new meals and cocktails, or use free local suggestions.'}</section>`
}
function sharedTaste(){const p=tasteProfile();return p&&Object.fromEntries('cuisines flavors styles avoid lessOften occasional spirits quick easyCleanup extraServings'.split(' ').map(k=>[k,p[k]]))}
async function sendAI(){
 const out=$('aiReply'),kind=discoveryKind,rev=aiContextRev,only=!!$('onlyHave')?.checked,q=$('aiText').value.trim()||(kind?'Surprise me':'')
 if(!q||aiBusy||!aiOn())return
 aiBusy=true
 discovered=null
 if($('aiSend'))$('aiSend').disabled=true
 out.textContent='Thinking…'
 try{
  const mode=sourceMode(),prefer=kind&&mode!==sourceModes[2]
  if(prefer){
   out.textContent='Checking published recipes…'
   const notes=[],search={words:q},links=await liveLinks(kind,q,notes,search)
   const lookup=search.words===q?q:q+' '+search.words
   if(rev!==aiContextRev||out!==$('aiReply'))return
   const pool=publishedPool(links,publishedLinks(kind,lookup))
   let idea=await findPublished(kind,pool.slice(0,3),lookup,only,notes)
   if(!idea&&pool.length>3&&rev===aiContextRev&&out===$('aiReply'))idea=await findPublished(kind,pool.slice(3),lookup,only,notes)
   if(!aiOn()||out!==$('aiReply')||rev!==aiContextRev)return
   if(idea){showIdea(idea,out,q);return}
   const pantryBlocked=notes.includes('Some required ingredients could not be verified in your pantry.')
   const reason='No suitable published recipe found. '+(only&&pantryBlocked?'Try turning off “Only use ingredients on hand” to see recipes with ingredients to check or buy. ':'' )+
    (notes.filter(n=>!pantryBlocked||n!=='Some required ingredients could not be verified in your pantry.').slice(0,3).join(' ')||'Try a dish name or main ingredient.')
   if(mode===sourceModes[1]||!confirm(reason+' Generate an AI fallback using your AI credits?'))throw Error(reason)
   out.textContent='Looking for other published recipes or an AI fallback…'
  }
  const matches=kind?[]:localIdeas(q+' '+(aiTurn?.question||'')).slice(0,3).map(x=>({
   name:x.name,source:sourceText(x.recipe||drinkBook()[x.drink]),minutes:x.recipe?.minutes,rating:x.rating,missingCount:x.missing,
   ingredients:x.parts.slice(0,12).map(i=>String(i.name).slice(0,40)),useSoon:x.soon
  }))
  const includeLearned=$('aiTaste').checked&&learningEnabled()
  const payload=kind?discoveryPayload(kind,q,$('aiTaste').checked?sharedTaste():null,only,includeLearned):{question:q,previous:aiTurn,matches,stock:state.inventory.filter(i=>i.qty>0||i.unit==='available').slice(0,30).map(i=>i.name),preferences:$('aiTaste').checked?sharedTaste():null}
  if(prefer)payload.preferPublished=true
  if(!kind&&includeLearned)payload.learnedPreferences=learnedForAI()
  const size=()=>new TextEncoder().encode(JSON.stringify(payload)).length
  while(!kind&&size()>10000&&matches.length)matches.pop()
  if(!kind)for(const list of Object.values(payload.learnedPreferences||{}))while(size()>10000&&list.length)list.pop()
  if(size()>10000)throw Error('Clear the conversation or shorten your question.')
  const data=await aiCall('ask',JSON.stringify(payload))
  if(data.error)throw Error(data.error)
  if(!aiOn()||out!==$('aiReply')||rev!==aiContextRev)return
  if(kind){
   let idea
   if(prefer){
    let urls=[];try{const parsed=JSON.parse(data.answer);if(Array.isArray(parsed.sourceCandidates))urls=parsed.sourceCandidates}catch{}
    urls=urls.slice(0,2).flatMap(value=>{
     if(typeof value!=='string'||value.length>512||!/^https:\/\//i.test(value))return []
     try{const u=cleanAddress(value);u.search='';return [u.href]}catch{return []}
    })
    if(urls.length&&confirm('Check these AI-suggested recipe links through the importer? The publishers will receive these page addresses. Cancel to use the AI fallback.\n\n'+urls.join('\n'))){
     out.textContent='Verifying published recipe links…';idea=await findPublished(kind,urls,q,only)
    }
    if(!aiOn()||out!==$('aiReply')||rev!==aiContextRev)return
    if(idea){showIdea(idea,out,q);return}
   }
   try{
    idea=parseIdea(kind,data.answer)
    if(only&&ideaGaps(kind,idea.draft).length)throw Error('Could not confirm every ingredient. Try allowing shopping.')
   }catch(e){
    recordLocalRejection(data.state)
    throw e instanceof SyntaxError?Error('Incomplete recipe returned. Nothing saved.'):e
   }
   showIdea(idea,out,q)
   return
  }
  discovered=null
  aiTurn={question:q,answer:data.answer.slice(0,1800)}
  out.textContent=data.answer
  $('aiText').value=''
 }catch(e){if(rev===aiContextRev)out.textContent=e.message+' Try Find ideas for free local suggestions.'}
 finally{aiBusy=false;if($('aiSend'))$('aiSend').disabled=false}
}
function ideaPanel(){
 return `<section class="panel"><h2>What sounds good?</h2><p>Local suggestions · Searches saved meals and cocktails by ingredient, time, ratings and availability.</p>
 <div class="row"><button class="secondary" onclick="askLocal(this.textContent)">Dinner under 30 min</button><button class="secondary" onclick="askLocal(this.textContent)">Unrated cocktails on hand</button></div>
 <label>Ask Morgan<input type="search" style="width:100%" id="localQuestion" placeholder="What can I make with chicken right now?" onkeydown="if(event.key==='Enter')askLocal(this.value)"></label>
 <button onclick="askLocal($('localQuestion').value)">Find ideas</button><div id="localAnswers" aria-live="polite"></div></section>`
}
function askLocal(q){
 $('localQuestion').value=q
 $('localAnswers').innerHTML=localIdeas(q).map(x=>`<article>${photoFigure(x.recipe||drinkBook()[x.drink])}<h3>${esc(x.name)}</h3>${sourceHTML(x.recipe||drinkBook()[x.drink])}
 <p>${x.recipe?x.recipe.minutes+' min · ':''}${x.rating?x.rating.toFixed(1)+' ★':'Unrated'} · ${x.missing?x.missing+' ingredients to check':'Ready now'}</p>
 ${x.why.length?'<p>'+esc(x.why.join(' · '))+'</p>':''}
 ${x.soon.length?'<p>Use soon · '+esc(x.soon.join(', '))+'</p>':''}
 ${x.recipe?btn('Cook','cook:'+x.recipe.id):`<button onclick="go('My Bar');showDrink(${x.drink})">View cocktail</button>`}</article>`).join('')||'<p>No matches. Try a broader search.</p>'
}

function render(){ $('nav').innerHTML=tabs.map((t,j)=>btn(t,'go:'+t,t===screen?'active':'').replace('>'+t,'>'+(j===3?'<svg aria-hidden=true width=21 height=21 viewBox="0 0 24 24"><path stroke="currentColor" stroke-width=1.7 fill=none d="M2 4H22L12 14ZM12 14V21M6 21H18M6 8H18"/></svg>':icon(j>3?j-1:j))+t)).join('');let h='';if(screen==='Dashboard'){let exp=state.inventory.filter(i=>i.expiry&&i.expiry<=offset(today(),3));h=`<h1>Today’s menu</h1><p class="muted">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p><div class="grid">${[[state.inventory.length,'Ingredient lots'],[state.recipes.length,'Recipes'],[exp.length,'Expiring or expired'],[Object.entries(state.plan).filter(([k,v])=>k.slice(0,10)>=today()&&k.slice(0,10)<=offset(today(),6)&&recipe(v.id)&&!v.done).length,'To cook in 7 days']].map(([n,l])=>`<div class="panel"><div class="stat">${n}</div>${l}</div>`).join('')}</div><div class="panel"><h2>Today</h2>${['Breakfast','Lunch','Dinner'].map(m=>{let k=today()+' '+m,v=state.plan[k];return `<div class="row lot"><div><small>${m}</small><br><b>${esc(recipe(v?.id)?.name||(batch(v?.id)?batch(v.id).name+' · Leftover':'')||(v?.id==='skip'?'Skip':v?.id==='out'?'Eating out':'Unplanned'))}</b></div>${v?.done?'<span class="pill">✓ Done</span>':recipe(v?.id)?btn('Cook','cookplan:'+k,''):btn(batch(v?.id)?'Eat / edit':v?'Change':'+ Plan','slot:'+k)}</div>`}).join('')}<br>${btn('Plan meals','go:Meal Planner')} ${btn('Find a meal','go:Ask Morgan')} ${!state.inventory.length&&!state.recipes.length?btn('Load sample data','sample'):''}</div><div class="panel"><h2>Ingredient dates</h2>${exp.sort((a,b)=>a.expiry.localeCompare(b.expiry)).map(i=>`<div class="lot row"><div>${esc(i.name)}</div>${due(i.expiry)}</div>`).join('')||'Nothing due in the next three days.'}</div>`}
if(screen==='My Bar')h=barPage();
if(screen==='My Kitchen'){
let i=state.inventory.find(x=>x.id===editItem)||{}
h=`<h1>My Kitchen</h1>`+cabinet()
h+=`<details class='add' ${editItem?'open':''}><summary>${editItem?'Edit ingredient':'+ Add ingredient'}</summary>${form('ingredient',`<h2>${editItem?'Edit':'Add'} ingredient</h2><p class="hint">For 3 apples, enter Apples and 3. Leave Count selected. Pantry staples are always on hand. Change category to track amounts.</p><div class="grid">${field('name','Ingredient',i.name,'text','required')}<label>Category<select name='category'>${opts(['Automatic',...groups],i.category||'Automatic')}</select></label><div class="amountFields">${field('qty','Quantity',i.qty??1,'number','required min="0.001" step="any"')}<div><label>Unit</label><select aria-label="Unit" name="unit">${unitChoices(i.unit)}</select></div></div><span class="stapleNote" hidden>Always on hand · no quantity needed</span>${field('expiry','Expiration (optional)',i.expiry,'date')}</div>`)}</details>`
h+=`<div class="filters"><input type="search" aria-label="Search inventory" placeholder="Search ${'ingredients'} or categories" value="${esc(query)}" oninput="query=this.value;refreshList()">${'<select aria-label="Expiration filter" onchange="scope=this.value;refreshList()">'+opts(['All dates','Due soon','Expired','No date'],scope)+'</select>'}</div><div class="row">${btn('Expand all','expand')}${btn('Collapse all','collapse')}</div><div id="stockList">${kitchenList()}</div>`
}
if(screen==='My Recipes'){let r=recipe(editRecipe)||{};h=`<h1>My Recipes</h1>${editRecipe?'':importUI()}<details class="add" ${editRecipe||!state.recipes.length?'open':''}><summary>${editRecipe?'Edit recipe':'+ New recipe'}</summary>${form('recipe',`<div id="reviewImport" hidden><p id="parseReport"></p><span id="draftSource"></span><b>Review before saving</b><p>Check yield, time, units and amounts. Enter any missing values. Match names to your pantry.</p><details><summary>Original ingredients</summary><p style="white-space:pre-wrap" id="originalLines"></p></details></div><div class="recipeMeta"><label>Recipe name<input name="name" required value="${esc(r.name)}" placeholder="Beef stew"></label><label>Yield<input name="servings" type="number" min="1" required value="${r.servings??1}"></label><label>Minutes<input name="minutes" type="number" min="0" required value="${r.minutes??20}"></label><label>Tags / categories<input name="tags" value="${esc(r.tags)}" placeholder="Soup, dinner"></label></div>
${ratingPicker(r)}${photoEditor(r.photo,'recipePhotoEditor')}<h3>Equipment <small>Optional</small></h3><p class="hint">List any special tools this recipe needs. Ask Morgan highlights them when you browse.</p><datalist id="kitchenTools">${[...new Set(state.recipes.flatMap(x=>x.equipment))].map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>
<div id="toolRows">${(r.equipment?.length?r.equipment:['']).map(toolRow).join('')}</div><button type="button" class="secondary" onclick="$('toolRows').insertAdjacentHTML('beforeend',toolRow());$('toolRows').lastElementChild.firstElementChild.focus()">+ Add equipment</button>
<h3>Ingredients</h3><p class="hint">Enter full recipe amounts. Leave an amount blank for “as needed” ingredients. These stay visible but are skipped for shopping and deductions. Yield is the number of servings it makes.</p><datalist id="pantryNames">${state.inventory.map(i=>`<option value="${esc(i.name)}"></option>`).join('')}</datalist><div id="parts">${(r.ingredients?.length?r.ingredients:[{}]).map(ingredientRow).join('')}</div><button type="button" class="secondary" onclick="$('parts').insertAdjacentHTML('beforeend',ingredientRow())">+ Add ingredient</button><label for="directions"><h3>Instructions</h3></label><small>Use one line per cooking step.</small><textarea id="directions" name="instructions" required>${esc(r.instructions)}</textarea>`)}</details><input type="search" class="search" aria-label="Search recipes" placeholder="Search by name, ingredient or tag" oninput="filterCards(this.value)"><div class="books">${state.recipes.map(recipeCard).join('')}</div><p id='noResults' hidden>No recipes match that search.</p>`}
if(screen==='Meal Planner')h=calendar();
if(screen==='Shopping List'){h=shopPage(`<p>Missing ingredients for ${week} – ${offset(week,6)}, plus manual items. Enter actual quantities purchased.</p>${form('manual',`<div class="grid">${field('name','Item','','text','required')}<label class="mkCheck"><input type="checkbox" name="shoppingOnly"> Shopping only · skip inventory</label><div class="amountFields">${field('qty','Quantity',1,'number','required min="0.001" step="any"')}<div><label>Unit</label><select aria-label="Unit" name="unit">${unitChoices()}</select></div></div><span class="stapleNote" hidden>Buy as needed · no quantity</span></div>`,'Add item')}${sortedList().map(i=>`${i.heading}<div class="panel"><b>${esc(i.name)}</b> <span class="pill" data-badge="${esc(cartKey(i))}" hidden>Previously checked · not stocked</span>${i.shoppingOnly?`<p>Shopping only · ${quantity(i.qty,i.unit)}</p><form class="purchase" data-id="${esc(i.id)}"><button>Mark purchased</button></form>`:(i.bottle||stocked(i.name))?`<form class="purchase" data-id="${esc(i.id)}"><button>Mark purchased</button></form>`:`<p>Needed: ${quantity(i.qty,i.unit)}</p><form class="purchase" data-id="${esc(i.id)}"><div class="grid">${field('actual','Purchased quantity',i.qty,'number','required min="0.001" step="any"')}${field('expiry','Expiration (optional)','','date')}</div><button>Confirm purchase & restock</button></form>`}${!i.id.startsWith('auto:')?btn('Remove manual item','delM:'+i.id):''}</div>`).join('')||'<div class="panel">Nothing to buy.</div>'}`)}
if(screen==='Meal History'){h=`<h1>Meal History</h1>${leftovers()}${state.history.slice().reverse().map(i=>`<div class="panel"><b>${esc(i.name)}</b><p>${esc(i.date)} · ${i.servings} servings</p><p>${esc(i.notes)}</p></div>`).join('')||'<p>No meals recorded yet.</p>'}`}
if(screen==='Ask Morgan'){const learned=learningEnabled()?learnedProfile('meal'):[];let ranked=state.recipes.map(r=>{let miss=missing([{recipe:r,servings:r.servings}]),rating=mealScore(r)||3,tools=specialty(r);return {r,miss,rating,tools,score:100-20*miss.length+rating*4-r.minutes/10+learnedFit('meal',r,learned)}}).sort((a,b)=>b.score-a.score);h=`<h1>Ask Morgan</h1>${aiPanel()}${ideaPanel()}${tasteSettings()}${leftovers()}<div class="switch">${btn('All ideas','allideas',readyOnly?'secondary':'')}${btn('What can I make right now?','ready',readyOnly?'':'secondary')}</div><p>Full-recipe recommendations based on ingredients, ratings and time. Equipment notes come from your saved recipes.</p>${ranked.filter(x=>!readyOnly||!x.miss.length).map(({r,miss,rating,tools})=>`<div class="panel">${photoFigure(r)}<h2>${esc(r.name)}</h2>${sourceHTML(r)}<p>${r.minutes} min · rating ${rating.toFixed(1)} (3 if unrated)</p><p>${miss.length?'Missing: '+miss.map(i=>esc(i.name)+' '+quantity(i.qty,i.unit)).join(', '):'All ingredients available'}</p>${tools.length?`<p class="special"><strong>Special equipment</strong> ${esc(tools.join(" · "))}</p>`:''}${btn('Cook','cook:'+r.id,'')}</div>`).join('')||'<p>No matches. Check saved recipes, ingredients.</p>'}`}
if(screen==='Settings'){h=`<h1>Settings</h1>${aiSettings()}${tasteSettings()}${learningSettings()}${importerSettings()}<section class="panel"><label>Appearance <select onchange="theme(this.value)">${opts(['Light','Dark'],document.documentElement?.dataset.mode||'Light')}</select></label><p id="versionStatus">Installed 1.5.1</p>${btn('Check for updates','check')}</section><div class="panel"><h2>Backup and restore</h2><p>Export regularly. Browser data may be cleared by the operating system. Backups contain your kitchen data, recipe photos, taste profile and feedback. Keep the file private. Sharing choices and credentials stay on this device.</p>${btn('Export JSON','export','')}<label>Restore backup (replaces all current data)</label><input type="file" id="restore" accept=".json,application/json"></div><div class="panel"><h2>Sample data</h2>${btn('Load sample data (replace all)','sample')} ${btn('Clear all data','clear','danger')}</div>`} $('main').classList.toggle('settingsPage',screen==='Settings');$('main').innerHTML=h;if(screen==='My Recipes'){initPhotoEditor('recipePhotoEditor',recipe(editRecipe)?.photo);$('recipe').oninput=e=>e.currentTarget.dataset.dirty='1'}if(screen==='Ask Morgan'&&discovered)initPhotoEditor('ideaPhotoEditor',discovered.draft.photo);if(screen==='Shopping List')refreshCart();
if(screen==='Settings')controlAI('status')
bindGroups()
for(let f of document.querySelectorAll('form#ingredient,form#manual')){
 f.oninput=f.onchange=()=>stapleFields(f);stapleFields(f)
}
}
function recipeCard(r){
 return `<article class="panel book" data-action="cook:${esc(r.id)}" data-match="${esc(norm([r.name,r.tags,...r.ingredients.map(i=>i.name)].join(' ')))}">${photoFigure(r,'',false)}<h2><button type="button" class="recipeTitle" data-action="cook:${esc(r.id)}">${esc(r.name)}</button></h2><p>${r.minutes?r.minutes+' min':'Time unknown'} · ${r.servings} serving${r.servings===1?'':'s'} · <span class="currentRating">${starsFor(r)}</span></p></article>`
}
function cookingHeader(r){
 return `<div class="row cookingActions">${btn('Back to recipes','go:My Recipes')}${btn('Edit','editR:'+r.id)}${btn('Remove','delR:'+r.id,'danger')}</div><h1>${esc(r.name)}</h1><section class="panel cookingOverview">${photoFigure(r)}${sourceHTML(r)}${r.tags?`<p class="recipeTags"><small>${esc(r.tags)}</small></p>`:''}<p>${r.minutes?r.minutes+' min':'Time unknown'} · ${r.servings} serving${r.servings===1?'':'s'}</p><div class="ratingBox">${ratingPicker(r,true)}<small>Rate or update this recipe without recording a meal or changing inventory.</small><small class="ratingStatus" role="status"></small></div></section>`
}
function cook(id,k){let r=recipe(id);if(!r)return;let s=k?state.plan[k].servings:r.servings;$('main').innerHTML=`${cookingHeader(r)}${form('cook',`<label>Batch size<select name="servings">${batchOptions(r,s)}</select></label><details open><summary>Ingredients &amp; equipment</summary><div id="scaled"></div><p>${esc(r.equipment.join(' · '))}</p></details>${guide(r)}<label>Servings saved as leftovers<input name="left" type="number" value="0" min="0" step="1" required></label><label>Cooking notes</label><textarea name="notes"></textarea><p>Confirming deducts available ingredients and records this meal. Check quantities before confirming.</p>`,'Record cooked meal')} ${btn('Cancel','go:My Recipes')}`;let f=$('cook');f.dataset.id=id;f.dataset.plan=k||'';let update=()=>{$('scaled').innerHTML='<h2>Scaled ingredients</h2>'+needs([{recipe:r,servings:Number(f.elements.servings.value)}]).concat(r.ingredients.filter(i=>i.qty===null)).map(i=>`<p>${esc(i.name)} · ${quantity(i.qty,i.unit)}</p>`).join('')};f.elements.servings.onchange=f.elements.servings.oninput=update;update();window.scrollTo(0,0)}
function sample(){let s=blank();s.inventory=[['Eggs',6,'each',7],['Spinach',100,'g',2],['Rice',500,'g',30],['Chicken breast',200,'g',3],['Olive oil',1,'available',null]].map(([name,qty,unit,n])=>({id:uid(),name,qty,unit,expiry:n===null?'':offset(today(),n)}));s.recipes=[{id:uid(),name:'Spinach omelet',servings:1,minutes:15,tags:'Breakfast',equipment:['Skillet'],ingredients:[{name:'Eggs',qty:2,unit:'each'},{name:'Spinach',qty:50,unit:'g'},{name:'Olive oil',qty:1,unit:'tsp'}],instructions:'Wash spinach. Beat eggs. Sauté spinach in oil, add eggs and cook until set.'},{id:uid(),name:'Chicken rice bowl',servings:2,minutes:30,tags:'Dinner',equipment:['Skillet','Saucepan'],ingredients:[{name:'Chicken breast',qty:400,unit:'g'},{name:'Rice',qty:150,unit:'g'},{name:'Broccoli',qty:200,unit:'g'}],instructions:'Cook rice. Cook chicken to 165°F / 74°C. Steam broccoli and serve together.'}];s.plan[today()+' Breakfast']={id:s.recipes[0].id,servings:1};s.plan[today()+' Dinner']={id:s.recipes[1].id,servings:2,multiplier:1};return s}
$('nav').onclick=$('main').onclick=e=>{let a=e.target.closest('[data-action]')?.dataset.action;if(!a)return;let [op,...rest]=a.split(':'),id=rest.join(':');if(op==='cabinet'){cabinetOpen=true;go('My Kitchen');$('cabinet').scrollIntoView()}else if(op==='staple')stapleAdd(id);else if(op==='ready'||op==='allideas'){readyOnly=op==='ready';render()}
else if(op==='check')checkVersion()
else if(op==='use'||op==='discard'){if(confirm(op==='use'?'Use one leftover serving?':'Discard one leftover serving?'))commit(s=>useOne(s,id))}
else if(op==='more'||op==='less')adjust(id,op==='less'?-1:1);
else if(op==='expand'||op==='collapse')document.querySelectorAll('.group').forEach(el=>el.open=op==='expand');
else if(op==='slot')openSlot(id);else if(op==='go')go(id);else if(op==='editI'){editItem=id;render();window.scrollTo(0,0)}else if(op==='editR'){screen='My Recipes';editRecipe=id;render();window.scrollTo(0,0)}else if(op==='cook')cook(id);else if(op==='cookplan')cook(state.plan[id].id,id);else if(op==='prev'||op==='next'||op==='current'){week=op==='current'?today():offset(week,op==='prev'?-7:7);render()}else if(op==='reopen'){if(confirm('Reopen planning slot? This does not undo the recorded meal or inventory deduction.'))commit(s=>s.plan[id].done=false)}else if(op==='sample'||op==='clear'){if(confirm('Replace all current data? Export a backup first if needed.')){forgetChat();shareChoice(false);commit(s=>Object.assign(s,op==='sample'?sample():blank(),{taste:null})).then(()=>{if(state.taste===null)localStorage.removeItem('mk-taste')})}}else if(op==='export'){let u=URL.createObjectURL(new Blob([JSON.stringify(backupState(),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='morgans-kitchen-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}else if(op.startsWith('del')&&confirm('Remove this item?'))commit(s=>{let prop={delI:'inventory',delR:'recipes',delM:'manual'}[op];s[prop]=s[prop].filter(x=>x.id!==id);if(op==='delR')for(let k in s.plan)if(s.plan[k].id===id)delete s.plan[k]})};
$('main').onchange=async e=>{let t=e.target;if(t.dataset.plan){let k=t.dataset.plan;commit(s=>{if(t.value)s.plan[k]={id:t.value,servings:recipe(t.value)?.servings||1};else delete s.plan[k]})}else if(t.dataset.portions){let n=Number(t.value);if(Number.isInteger(n)&&n>0)commit(s=>s.plan[t.dataset.portions].servings=n);else render()}else if(t.id==='restore'&&t.files[0]){try{let v=JSON.parse(await t.files[0].text());if(!valid(v))throw Error('Invalid or unsupported backup');if(confirm('Restore kitchen and profile? Older backups preserve your current profile and recommendation feedback. AI preference sharing will turn off.')){
 forgetChat();shareChoice(false)
 const restored=Object.fromEntries(backupKeys.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]))
 restored.feedback=Object.hasOwn(v,'feedback')?cleanFeedback(v.feedback):feedbackRows()
 restored.taste=Object.hasOwn(v,'taste')?(v.taste?cleanTaste(v.taste):null):tasteProfile()
 await commit(s=>Object.assign(s,{bar:freshBar()},migrateMealRatings(migrateBarNotes(restored))))
 }}catch(e){alert(e.message)}}};
function valid(v){let str=x=>typeof x==='string',pos=x=>Number.isFinite(x)&&x>0,ingredient=i=>i&&str(i.name)&&pos(i.qty)&&units.includes(i.unit),arr=(x,f)=>Array.isArray(x)&&x.every(f);return v&&(!Object.hasOwn(v,'feedback')||validFeedback(v.feedback))&&(v.taste==null||profileValid(v.taste))&&validBar(v.bar)&&v.version===1&&arr(v.inventory,i=>ingredient(i)&&str(i.id)&&str(i.expiry)&&
 (i.receipts===undefined||(Number.isFinite(i.baseQty)&&i.baseQty>=0&&arr(i.receipts,r=>ingredient(r)&&str(r.id)&&str(r.trip)&&canonical(r.name,r.unit,1).key===canonical(i.name,i.unit,1).key))))&&arr(v.equipment,i=>i&&str(i.id)&&str(i.name))&&arr(v.recipes,r=>r&&(r.rating===undefined||validRating(r.rating))&&(r.pastRating===undefined||validRating(r.pastRating))&&str(r.id)&&str(r.name)&&validPhoto(r.photo)&&validSource(r.source)&&pos(r.servings)&&Number.isFinite(r.minutes)&&str(r.tags)&&arr(r.equipment,str)&&arr(r.ingredients,i=>ingredient(i)||(i?.qty===null&&str(i.name)&&!!i.name.trim()&&units.includes(i.unit)))&&str(r.instructions))&&arr(v.history,h=>h&&str(h.name)&&str(h.date)&&str(h.notes)&&(h.left===undefined||(Number.isInteger(h.left)&&h.left>=0&&h.left<=h.servings&&str(h.id)))&&pos(h.servings)&&(h.rating===undefined||validRating(h.rating)))&&arr(v.manual,i=>ingredient(i)&&str(i.id)&&(i.shoppingOnly===undefined||typeof i.shoppingOnly==='boolean'))&&v.plan&&typeof v.plan==='object'&&!Array.isArray(v.plan)&&Object.values(v.plan).every(p=>p&&str(p.id)&&pos(p.servings));}
$('main').onsubmit=e=>{e.preventDefault();let f=e.target,d=Object.fromEntries(new FormData(f)),name=d.name?.trim();if(d.name!==undefined&&!name)return alert('Enter a name.');if(f.id==='ingredient'){let i={id:editItem||uid(),name,qty:Number(d.qty||1),unit:d.unit||'each',category:d.category,expiry:d.expiry};if(staple(i)){let oldLot=state.inventory.find(x=>x.id===editItem);i.unit=oldLot?.unit||'each';i.qty=oldLot?.qty||1;i.category='Pantry staples'}else if(i.unit==='available')i.qty=1;let old=editItem;editItem=null;commit(s=>{s.inventory=s.inventory.filter(x=>x.id!==old);s.inventory.push(i)})}else if(f.id==='recipe'){let ingredients=[...f.querySelectorAll('.part')].map(row=>{let [n,q,u]=row.querySelectorAll('input,select');return {name:n.value.trim(),qty:q.value.trim()===''?null:Number(q.value),unit:u.value}});if(!ingredients.length||ingredients.some(i=>!i.name||(i.qty!==null&&!(i.qty>0))))return alert('Enter ingredient names and positive amounts or leave amounts blank.');let r={id:editRecipe||uid(),name,servings:Number(d.servings),minutes:Number(d.minutes),tags:d.tags,equipment:readTools(f),ingredients:ingredients.map(({extra,...i})=>i),instructions:d.instructions};setRecipeRating(r,d.rating??recipe(editRecipe)?.rating??'');r.source=f.recipeSource||(editRecipe?recipe(editRecipe)?.source:{kind:'manual',label:'Entered by you',url:''});try{r.photo=editorPhoto('recipePhotoEditor')}catch(e){return alert(e.message)}let old=editRecipe;editRecipe=null;commit(s=>{s.recipes=s.recipes.filter(x=>x.id!==old);s.recipes.push(r);for(let v of Object.values(s.plan))if(v.id===r.id&&!v.done&&Number.isFinite(v.multiplier)&&v.multiplier>0)v.servings=v.multiplier*r.servings})}else if(f.id==='manual')commit(s=>s.manual.push(d.shoppingOnly?{id:uid(),name,qty:Number(d.qty||1),unit:d.unit||'each',shoppingOnly:true}:knownBottle(name)?{id:uid(),name,bottle:true,qty:1,unit:'available'}:{id:uid(),name,qty:Number(d.qty||1),unit:d.unit||'each'}));else if(f.classList.contains('purchase')){let i=listRows().find(x=>x.id===f.dataset.id);if(!i)return;markCart(cartKey(i),false);commit(s=>receive(s,i,Number(d.actual),d.expiry))}else if(f.id==='cook'){if(busy)return alert('Wait for the current save to finish.');let r=recipe(f.dataset.id),servings=Number(d.servings),items=needs([{recipe:r,servings}]),miss=missing([{recipe:r,servings}]);let left=Number(d.left||0);if(!Number.isInteger(left)||left<0||left>servings)return alert('Leftovers cannot exceed prepared servings.');if(miss.length&&!confirm('Some ingredients are missing. Record meal anyway and deduct only available amounts?'))return;let k=f.dataset.plan;screen='Meal History';commit(s=>{s.inventory=deduct(s.inventory,items);s.history.push({id:uid(),recipeId:r.id,name:r.name,date:today(),servings,left,notes:d.notes});if(k&&s.plan[k])Object.assign(s.plan[k],{done:true,servings,multiplier:servings/r.servings})})}};
(async()=>{try{db=await openDB();try{let saved=JSON.parse(localStorage.getItem('mk-clocks')||'[]');if(Array.isArray(saved))clocks=saved.map(t=>t&&Number.isFinite(t.end)?{...t,duration:t.duration||Math.max(1000,remaining(t))}:null)}catch{}drawClocks();setInterval(tick,500);state=migrateMealRatings(migrateBarNotes(await read()||blank()));render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(console.warn)}catch(e){$('main').textContent='Unable to open local database: '+e.message}})();
