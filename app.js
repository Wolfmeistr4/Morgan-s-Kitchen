'use strict';
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID(), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), day=d=>{let x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`}, offset=(d,n)=>{let x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return day(x)}, today=()=>day(new Date()), norm=s=>s.trim().toLowerCase(), key=(n,u)=>norm(n)+'|'+norm(u), num=n=>Math.round(n*1000)/1000;
const blank=()=>({version:1,inventory:[],equipment:[],recipes:[],plan:{},history:[],manual:[],purchased:{}});let state=blank(),db,screen='Dashboard',week=today(),editItem=null,editRecipe=null, busy=false;
const units=['each','g','kg','oz','lb','ml','l','tsp','tbsp','cup','gal','available'];const factors={g:['mass',1],kg:['mass',1000],oz:['mass',28.3495],lb:['mass',453.592],ml:['volume',1],l:['volume',1000],tsp:['volume',4.92892159375],tbsp:['volume',14.78676478125],cup:['volume',236.5882365],gal:['volume',3785.411784],each:['count',1],available:['availability',1]};
function canonical(n,u,q){let [dim,f]=factors[u]||[u,1];return {key:key(n,dim),qty:q*f,dim,f}}function amount(n,u,inventory=state.inventory){if(stocked(n,inventory))return Infinity;let c=canonical(n,u,1);if(inventory.some(i=>norm(i.name)===norm(n)&&i.unit==='available'&&i.qty>0&&(!i.expiry||i.expiry>=today())))return Infinity;return inventory.filter(i=>canonical(i.name,i.unit,1).key===c.key&&(!i.expiry||i.expiry>=today())).reduce((a,i)=>a+canonical(i.name,i.unit,i.qty).qty,0)/c.f}
function needs(entries){let m={};for(let {recipe:r,servings:s} of entries){if(!r)continue;for(let i of r.ingredients){let c=canonical(i.name,i.unit,i.qty*s/r.servings);if(!m[c.key])m[c.key]={name:i.name,unit:i.unit,qty:0};m[c.key].qty+=c.qty/canonical(i.name,m[c.key].unit,1).f;}}return Object.values(m)}
function missing(entries){return needs(entries).map(i=>({...i,qty:Math.ceil(Math.max(0,i.qty-amount(i.name,i.unit)-1e-9)*1000)/1000})).filter(i=>i.qty>0)}
function deduct(inv,items){for(let i of items){if(amount(i.name,i.unit,inv)===Infinity)continue;let c=canonical(i.name,i.unit,i.qty),left=c.qty;for(let lot of inv.filter(x=>canonical(x.name,x.unit,1).key===c.key&&(!x.expiry||x.expiry>=today())).sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'))){let f=canonical(lot.name,lot.unit,1).f,take=Math.min(left,lot.qty*f);lot.qty=Math.round((lot.qty-take/f)*1e9)/1e9;left-=take;}}return inv.filter(i=>i.qty>0)}
function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open('morgans-kitchen',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}function read(){return new Promise((resolve,reject)=>{let r=db.transaction('data').objectStore('data').get('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}function write(s){return new Promise((resolve,reject)=>{let t=db.transaction('data','readwrite');t.objectStore('data').put(s,'state');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}async function commit(fn){if(busy)return;busy=true;try{let next=structuredClone(state);fn(next);await write(next);state=next;render()}catch(e){alert('Could not save: '+e.message)}finally{busy=false}}
const tabs=['Dashboard','My Kitchen','My Recipes','Meal Planner','Shopping List','Meal History','Ask Morgan','Settings'];function go(s){query="";scope="All dates";screen=s;editItem=null;editRecipe=null;render()}function btn(label,action,cls='secondary'){return `<button class="${cls}" data-action="${esc(action)}">${esc(label)}</button>`}function opts(a,v){return a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}function field(n,l,v='',type='text',extra=''){return `<label for="${n}">${l}</label><input id="${n}" name="${n}" type="${type}" value="${esc(v)}" ${extra}>`}function form(id,body,label='Save'){return `<form id="${id}" class="panel">${body}<button>${label}</button></form>`}function recipe(id){return state.recipes.find(r=>r.id===id)}function planEntries(){return Object.entries(state.plan).filter(([k,v])=>k.slice(0,10)>=week&&k.slice(0,10)<=offset(week,6)&&!v.done&&recipe(v.id)).map(([k,v])=>({recipe:recipe(v.id),servings:v.servings}))}function listRows(){return [...missing(planEntries()).map(i=>({...i,id:'auto:'+canonical(i.name,i.unit,1).key})),...state.manual.filter(i=>!i.done).map(i=>({...i,id:i.id}))]}

const groups=['Produce','Meat & seafood','Dairy & eggs','Grains & bread','Other','Pantry staples'];
function group(i){
if(groups.includes(i.category))return i.category;
let n=norm(i.name);
return groups[i.unit==='available'||/oil|salt|vinegar|sugar|flour|spice|paprika|sauce|honey|cumin|cinnamon/.test(n)?5:/eggs?|milk|butter|cheese|yogurt|cream/.test(n)?2:/chicken|pork|fish|shrimp|turkey|salmon|beef/.test(n)?1:/rice|bread|oats|pasta|noodles/.test(n)?3:/spinach|broccoli|onion|garlic|lettuce|apple|tomato|carrot|potato|banana|lemon|lime|avocado|pepper/.test(n)?0:4]}
function staple(i){return group(i)==='Pantry staples'}
function stocked(name,inv=state.inventory){return inv.some(i=>norm(i.name)===norm(name)&&staple(i))}
function stapleFields(f){
 let el=f.elements
 let yes=f.id==='manual'?stocked(el.namedItem('name').value):staple({name:el.namedItem('name').value,unit:el.unit.value,category:el.category.value})
 f.querySelector('.amountFields').hidden=yes
 el.qty.disabled=yes
 el.unit.disabled=yes
 f.querySelector('.stapleNote').hidden=!yes
}
function stapleAdd(id){
 const i=state.inventory.find(x=>x.id===id)
 if(!i||!staple(i)||state.manual.some(x=>!x.done&&norm(x.name)===norm(i.name)))return
 commit(s=>s.manual.push({id:uid(),name:i.name,qty:1,unit:'each'}))
}
const meals=['Breakfast','Lunch','Dinner'];
const fmt=(d,options={month:'short',day:'numeric'})=>new Date(d+'T12:00:00').toLocaleDateString('en-US',options);
function due(d){
let n=Math.round((Date.parse(d)-Date.parse(today()))/86400000);
return ` <span class="due ${n<0?'past':n<=3?'soon':''}">${n<0?'Expired · '+fmt(d):n===0?'Due today':n===1?'Due tomorrow':n<=3?'Due in '+n+' days':'Due '+fmt(d)}</span>`
}
function starsFor(r){
let h=state.history.filter(i=>i.recipeId===r.id);
return h.length?'★ '+(h.reduce((x,i)=>x+i.rating,0)/h.length).toFixed(1):'Unrated'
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
 let list=state.inventory
 return (groups).map((g,index)=>{
 let j=index
 let items=list.filter(i=>(group(i))===g&&norm(i.name+' '+g).includes(norm(query))&&(scope==='All dates'||(scope==='Expired'?i.expiry&&i.expiry<today():scope==='Due soon'?i.expiry>=today()&&i.expiry<=offset(today(),3):!i.expiry))).sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999')||a.name.localeCompare(b.name))
 if(!items.length)return ''
 let flag=items.filter(i=>i.expiry&&i.expiry<=offset(today(),3)).length
 return `<details class="group" data-g="${j}" ${query||(scope!=='All dates')||(state.expanded?.[j]??(j!==5))?'open':''}><summary>${icon(8+j)} ${g} <span class="pill">${items.length}</span> ${flag?'<small class="warn">'+flag+' due soon or expired</small>':''}</summary>${items.map(i=>`<div class="lot stock"><div><b>${esc(i.name)}</b>${i.expiry?'<br>'+due(i.expiry):''}</div><div class="step">${staple(i)?(state.manual.some(x=>!x.done&&norm(x.name)===norm(i.name))?'<span class="pill">On list</span>':btn('+ Shopping list','staple:'+i.id)):i.unit==='available'?'In stock':mini('Decrease', 'less:',i,'−')+'<b>'+quantity(i.qty,i.unit)+'</b>'+mini('Increase','more:',i,'+')}</div><div>${mini('Edit','editI:',i,icon(14))}${mini('Remove','delI:',i,icon(15))}</div></div>`).join('')}</details>`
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
function quantity(q,u){return num(q)+(u==='each'?'':' '+esc(u))}
function toolRow(name=''){
 return `<div class="toolrow"><input aria-label="Equipment name" list="kitchenTools" placeholder="Dutch oven" value="${esc(name)}"><button type="button" class="mini" aria-label="Remove tool" onclick="this.parentElement.remove()">${icon(15)}</button></div>`
}
function readTools(f){
 let names=Array.from(f.querySelectorAll('.toolrow input'),el=>el.value.trim()).filter(Boolean)
 return names.filter((n,j)=>names.findIndex(x=>norm(x)===norm(n))===j)
}
function ingredientRow(i={}){
return `<div class="part"><label>Ingredient<input placeholder="Eggs" list="pantryNames" required value="${esc(i.name)}"></label><label>Amount<input type="number" step="any" min="0.001" required value="${i.qty??1}"></label><label>Unit<select>${unitChoices(i.unit)}</select></label><button type="button" class="mini" aria-label="Remove ingredient" onclick="if(this.parentNode.parentNode.children.length>1)this.parentNode.remove();else alert('A recipe needs at least one ingredient.')">${icon(15)}</button></div>`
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
function aisle(i){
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
msg.textContent='Installed 1.2.5 · Published '+version
if(version!=='1.2.5'&&confirm('Server shows version '+version+'. Load it now?'))location.assign(u)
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
 if(item){delete item.done;delete item.stapleTrip;return}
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
 <div class="cartbar"><div><small>${fmt(week)} – ${fmt(offset(week,6))}</small><br><strong id="cartTotal">${rows.length-n} left · ${n} stocked</strong></div>
 <label><input type="checkbox" id="hideCart" ${hideCart?'checked':''} onchange="hideCart=this.checked;refreshCart()">Hide checked</label></div>
 <div class="panel slip">${rows.map(i=>{
 let checked=i.received,key=checked?i.id:cartKey(i)
 return i.heading+`<label class="grocery"><input type="checkbox" data-cart="${esc(key)}" ${checked?'checked':''} onchange="quickBuy(this)"><span>${esc(i.name)}${!checked&&cart.has(key)?' (previously checked)':''}</span><b>${stocked(i.name)?'Staple':quantity(i.qty,i.unit)}</b></label>`
 }).join('')||'<p>Nothing to buy.</p>'}</div>
 <p id="complete" hidden>Everything is stocked.</p>
 <p class="muted">Check to stock the listed amount immediately. Staples simply check off. Uncheck to undo. For a different amount, use Edit &amp; restock before checking.</p></section>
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
 $('cartTotal').textContent=(total-n)+' left · '+n+' stocked'
 $('complete').hidden=!(total&&n===total&&hideCart)
 document.querySelectorAll('[data-badge]').forEach(b=>b.hidden=!cart.has(b.dataset.badge))
}

function importerSettings(){
 return `<section class="panel"><h2>Recipe importer</h2>
 <p>Use your private Worker for supported sites. Only the recipe address without query parameters is sent with your key. These settings stay on this device and are excluded from backups.</p>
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
 if(!response.ok)throw Error(({401:'Check your import key in Settings.',422:'This site is not supported yet.',429:'Please wait and try again.'})[response.status]||'The site could not be read.')
 const r=await response.json()
 if(!r?.recipeIngredient?.length||!r?.recipeInstructions?.length)throw Error('No recipe found.')
 return r
}
function importUI(){
return `<details class="panel"><summary>Import from a website</summary>
<p>Try a recipe link. If the site blocks access, copy the recipe into the box below, including its Ingredients and Instructions headings.</p>
<label>Recipe URL<input id="recipeURL" type="url" placeholder="https://…"></label>
<label>Or paste the recipe<textarea id="recipeCopy" placeholder="Recipe title&#10;Serves 4&#10;Ingredients&#10;1 cup rice&#10;Instructions&#10;1. …"></textarea></label>
<label>Or open a saved HTML page<input type="file" id="pageFile" accept=".html,.htm,text/html"></label><small>Pasted text takes priority, then a saved page, then the URL. Set up live imports in Settings. Two sample links also have offline adaptations.</small><br><button onclick="readRecipe(this)">Preview in editor</button><p role="status" id="importMsg"></p></details>`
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
function webData(html){
 for(let m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)){
 let nodes
 try{nodes=[JSON.parse(m[1])]}catch{continue}
 while(nodes.length){
 let n=nodes.pop()
 if(!n||typeof n!=='object')continue
 if([n['@type']].flat().some(t=>/(^|[/#])Recipe$/i.test(String(t)))&&n.recipeIngredient&&n.recipeInstructions)return n
 for(let child of Object.values(n))if(child&&typeof child==='object')nodes.push(child)
 }}
 throw Error('No readable recipe found. Paste the recipe text instead.')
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
 let lines=linesOf(text.replaceAll('\u00a0',' ')).map(l=>l.replace(/^[#•▢☐✓*▪▣□◻\s]+/,'').trim()).filter(Boolean)
 let a=-1,b=-1
 for(let j=0;j<lines.length;j++){
 if(/^(ingredients(?: list)?|you will need|what you(?:'|’)ll need)\s*:?$/i.test(lines[j]))a=j
 if(a>=0&&/^(instructions|directions|method|preparation|steps|how to make it)\s*:?$/i.test(lines[j])){b=j;break}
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
function readPage(html){
 try{return webData(html)}catch{
 let plain=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/?(?:li|h[1-6]|br|p|div|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&frac12;/gi,'½')
 let data=copiedData(plain)
 let title=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
 if(title)data.name=title.replace(/<[^>]+>/g,'').trim()
 return data
 }
}
async function readRecipe(button){
 let msg=$('importMsg'),f=$('recipe'),copy=$('recipeCopy').value.trim(),url=$('recipeURL').value.trim()
 if(f.dataset.dirty&&!confirm('Replace your unsaved recipe draft?'))return
 button.disabled=true;msg.textContent='Reading recipe…'
 try{
 let r
 if(copy)r=copiedData(copy)
 else if($('pageFile').files.length)r=readPage(await $('pageFile').files[0].text())
 else{
 let address=cleanAddress(url)
 try{
 r=await onlineRecipe(address)
 r.source='';r.live=address.hostname
 }catch(err){
 r=included(address)
 const reason=err instanceof TypeError||err.name==='TimeoutError'?'Connection unavailable.':err.message
 if(!r)throw Error(reason+' Try pasting the recipe card or opening saved HTML.')
 r.reason=reason
 }
 }
  if(!f.isConnected)return
 let raw=linesOf(r.recipeIngredient),instructions=linesOf(r.recipeInstructions)
 if(!raw.length||!instructions.length)throw Error('Check that the ingredients and directions are included.')
 let time=String(r.totalTime||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/i)
 let el=f.elements
 el.namedItem("name").value=String(r.name||'')
 el.servings.value=/\d\s*(?:to|[-–—])\s*\d/i.test(String(r.recipeYield))?'':String(r.recipeYield||'').match(/\d+/)?.[0]||''
 el.minutes.value=time?60*Number(time[1]||0)+Number(time[2]||0):''
 el.tags.value=String(r.recipeCategory||'')
 el.instructions.value=instructions.join('\n')
 $('parts').innerHTML=raw.map(parseLine).map(ingredientRow).join('')
 $('toolRows').innerHTML=linesOf(r.tool).map(toolRow).join('')||toolRow()
 f.dataset.dirty='1'
 f.closest('details').open=true
 $('reviewImport').hidden=false
 $('originalLines').textContent=raw.join('\n')
 $('draftSource').textContent=r.live?'Live import · '+r.live+' · ':r.source?(r.reason||'')+' Included adaptation from '+r.source+' · not a live download. ':'';$('parseReport').textContent=raw.length+' ingredient lines · '+instructions.length+' steps. '+(el.servings.value?'':'Check yield '+(r.recipeYield||'')+'. ')+(el.minutes.value?'':'Enter total minutes. ')+raw.filter(x=>!parseLine(x).qty).length+' amounts need review.'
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
function render(){ $('nav').innerHTML=tabs.map((t,j)=>btn(t,'go:'+t,t===screen?'active':'').replace('>'+t,'>'+icon(j)+t)).join('');let h='';if(screen==='Dashboard'){let exp=state.inventory.filter(i=>i.expiry&&i.expiry<=offset(today(),3));h=`<h1>Today’s menu</h1><p class="muted">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p><div class="grid">${[[state.inventory.length,'Ingredient lots'],[state.recipes.length,'Recipes'],[exp.length,'Expiring or expired'],[Object.entries(state.plan).filter(([k,v])=>k.slice(0,10)>=today()&&k.slice(0,10)<=offset(today(),6)&&recipe(v.id)&&!v.done).length,'To cook in 7 days']].map(([n,l])=>`<div class="panel"><div class="stat">${n}</div>${l}</div>`).join('')}</div><div class="panel"><h2>Today</h2>${['Breakfast','Lunch','Dinner'].map(m=>{let k=today()+' '+m,v=state.plan[k];return `<div class="row lot"><div><small>${m}</small><br><b>${esc(recipe(v?.id)?.name||(batch(v?.id)?batch(v.id).name+' · Leftover':'')||(v?.id==='skip'?'Skip':v?.id==='out'?'Eating out':'Unplanned'))}</b></div>${v?.done?'<span class="pill">✓ Done</span>':recipe(v?.id)?btn('Cook','cookplan:'+k,''):btn(batch(v?.id)?'Eat / edit':v?'Change':'+ Plan','slot:'+k)}</div>`}).join('')}<br>${btn('Plan meals','go:Meal Planner')} ${btn('Find a meal','go:Ask Morgan')} ${!state.inventory.length&&!state.recipes.length?btn('Load sample data','sample'):''}</div><div class="panel"><h2>Ingredient dates</h2>${exp.sort((a,b)=>a.expiry.localeCompare(b.expiry)).map(i=>`<div class="lot row"><div>${esc(i.name)}</div>${due(i.expiry)}</div>`).join('')||'Nothing due in the next three days.'}</div>`}
if(screen==='My Kitchen'){
let i=state.inventory.find(x=>x.id===editItem)||{}
h=`<h1>My Kitchen</h1>`
h+=`<details class='add' ${editItem?'open':''}><summary>${editItem?'Edit ingredient':'+ Add ingredient'}</summary>${form('ingredient',`<h2>${editItem?'Edit':'Add'} ingredient</h2><p class="hint">For 3 apples, enter Apples and 3. Leave Count selected. Pantry staples are always on hand. Change category to track amounts.</p><div class="grid">${field('name','Ingredient',i.name,'text','required')}<label>Category<select name='category'>${opts(['Automatic',...groups],i.category||'Automatic')}</select></label><div class="amountFields">${field('qty','Quantity',i.qty??1,'number','required min="0.001" step="any"')}<div><label>Unit</label><select aria-label="Unit" name="unit">${unitChoices(i.unit)}</select></div></div><span class="stapleNote" hidden>Always on hand · no quantity needed</span>${field('expiry','Expiration (optional)',i.expiry,'date')}</div>`)}</details>`
h+=`<div class="filters"><input type="search" aria-label="Search inventory" placeholder="Search ${'ingredients'} or categories" value="${esc(query)}" oninput="query=this.value;refreshList()">${'<select aria-label="Expiration filter" onchange="scope=this.value;refreshList()">'+opts(['All dates','Due soon','Expired','No date'],scope)+'</select>'}</div><div class="row">${btn('Expand all','expand')}${btn('Collapse all','collapse')}</div><div id="stockList">${kitchenList()}</div>`
}
if(screen==='My Recipes'){let r=recipe(editRecipe)||{};h=`<h1>My Recipes</h1>${editRecipe?'':importUI()}<details class="add" ${editRecipe||!state.recipes.length?'open':''}><summary>${editRecipe?'Edit recipe':'+ New recipe'}</summary>${form('recipe',`<div id="reviewImport" hidden><p id="parseReport"></p><span id="draftSource"></span><b>Review before saving</b><p>Check yield, time, units and amounts. Enter any missing values. Match names to your pantry.</p><details><summary>Original ingredients</summary><p style="white-space:pre-wrap" id="originalLines"></p></details></div><div class="recipeMeta"><label>Recipe name<input name="name" required value="${esc(r.name)}" placeholder="Beef stew"></label><label>Yield<input name="servings" type="number" min="1" required value="${r.servings??1}"></label><label>Minutes<input name="minutes" type="number" min="0" required value="${r.minutes??20}"></label><label>Tags / categories<input name="tags" value="${esc(r.tags)}" placeholder="Soup, dinner"></label></div>
<h3>Equipment <small>Optional</small></h3><p class="hint">List any special tools this recipe needs. Ask Morgan highlights them when you browse.</p><datalist id="kitchenTools">${[...new Set(state.recipes.flatMap(x=>x.equipment))].map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>
<div id="toolRows">${(r.equipment?.length?r.equipment:['']).map(toolRow).join('')}</div><button type="button" class="secondary" onclick="$('toolRows').insertAdjacentHTML('beforeend',toolRow());$('toolRows').lastElementChild.firstElementChild.focus()">+ Add equipment</button>
<h3>Ingredients</h3><p class="hint">Enter quantities for the full recipe. Yield is the number of servings it makes.</p><datalist id="pantryNames">${state.inventory.map(i=>`<option value="${esc(i.name)}"></option>`).join('')}</datalist><div id="parts">${(r.ingredients?.length?r.ingredients:[{}]).map(ingredientRow).join('')}</div><button type="button" class="secondary" onclick="$('parts').insertAdjacentHTML('beforeend',ingredientRow())">+ Add ingredient</button><label for="directions"><h3>Instructions</h3></label><small>Use one line per cooking step.</small><textarea id="directions" name="instructions" required>${esc(r.instructions)}</textarea>`)}</details><input type="search" class="search" aria-label="Search recipes" placeholder="Search by name, ingredient or tag" oninput="filterCards(this.value)"><div class="books">${state.recipes.map(r=>`<div class="panel book" data-match="${esc(norm([r.name,r.tags,...r.ingredients.map(i=>i.name)].join(' ')))}"><small>${esc(r.tags||'Recipe')}</small><h2>${esc(r.name)}</h2><p>${r.minutes} min · ${r.servings} serving${r.servings===1?'':'s'} · ${starsFor(r)}</p><details><summary>Ingredients and instructions</summary><p>${r.equipment.length?'Equipment · '+esc(r.equipment.join(' • ')):''}</p><ul>${r.ingredients.map(i=>`<li>${esc(i.name)}: ${quantity(i.qty,i.unit)}</li>`).join('')}</ul><p style="white-space:pre-wrap">${esc(r.instructions)}</p></details><p>${btn('Cook / scale','cook:'+r.id,'') } ${btn('Edit','editR:'+r.id)} ${btn('Remove','delR:'+r.id,'danger')}</p></div>`).join('')}</div><p id='noResults' hidden>No recipes match that search.</p>`}
if(screen==='Meal Planner')h=calendar();
if(screen==='Shopping List'){h=shopPage(`<p>Missing ingredients for ${week} – ${offset(week,6)}, plus manual items. Enter actual quantities purchased.</p>${form('manual',`<div class="grid">${field('name','Item','','text','required')}<div class="amountFields">${field('qty','Quantity',1,'number','required min="0.001" step="any"')}<div><label>Unit</label><select aria-label="Unit" name="unit">${unitChoices()}</select></div></div><span class="stapleNote" hidden>Pantry staple · buy as needed</span></div>`,'Add item')}${sortedList().map(i=>`${i.heading}<div class="panel"><b>${esc(i.name)}</b> <span class="pill" data-badge="${esc(cartKey(i))}" hidden>Previously checked · not stocked</span>${stocked(i.name)?`<form class="purchase" data-id="${esc(i.id)}"><button>Mark purchased</button></form>`:`<p>Needed: ${quantity(i.qty,i.unit)}</p><form class="purchase" data-id="${esc(i.id)}"><div class="grid">${field('actual','Purchased quantity',i.qty,'number','required min="0.001" step="any"')}${field('expiry','Expiration (optional)','','date')}</div><button>Confirm purchase & restock</button></form>`}${!i.id.startsWith('auto:')?btn('Remove manual item','delM:'+i.id):''}</div>`).join('')||'<div class="panel">Nothing to buy.</div>'}`)}
if(screen==='Meal History'){h=`<h1>Meal History</h1>${leftovers()}${state.history.slice().reverse().map(i=>`<div class="panel"><b>${esc(i.name)}</b><p>${esc(i.date)} · ${i.servings} servings · ${'★'.repeat(i.rating)}${'☆'.repeat(5-i.rating)}</p><p>${esc(i.notes)}</p></div>`).join('')||'<p>No meals recorded yet.</p>'}`}
if(screen==='Ask Morgan'){let ranked=state.recipes.map(r=>{let miss=missing([{recipe:r,servings:r.servings}]),hist=state.history.filter(h=>h.recipeId===r.id),rating=hist.length?hist.reduce((a,h)=>a+h.rating,0)/hist.length:3,tools=specialty(r);return {r,miss,rating,tools,score:100-20*miss.length+rating*4-r.minutes/10}}).sort((a,b)=>b.score-a.score);h=`<h1>Ask Morgan</h1>${leftovers()}<div class="switch">${btn('All ideas','allideas',readyOnly?'secondary':'')}${btn('What can I make right now?','ready',readyOnly?'':'secondary')}</div><p>Full-recipe recommendations based on ingredients, ratings and time. Equipment notes come from your saved recipes.</p>${ranked.filter(x=>!readyOnly||!x.miss.length).map(({r,miss,rating,tools})=>`<div class="panel"><h2>${esc(r.name)}</h2><p>${r.minutes} min · rating ${rating.toFixed(1)} (3 if unrated)</p><p>${miss.length?'Missing: '+miss.map(i=>esc(i.name)+' '+quantity(i.qty,i.unit)).join(', '):'All ingredients available'}</p>${tools.length?`<p class="special"><strong>Special equipment</strong> ${esc(tools.join(" · "))}</p>`:''}${btn('Cook','cook:'+r.id,'')}</div>`).join('')||'<p>No matches. Check saved recipes, ingredients.</p>'}`}
if(screen==='Settings'){h=`<h1>Settings</h1>${importerSettings()}<section class="panel"><label>Appearance <select onchange="theme(this.value)">${opts(['Light','Dark'],document.documentElement?.dataset.mode||'Light')}</select></label><p id="versionStatus">Installed 1.2.5</p>${btn('Check for updates','check')}</section><div class="panel"><h2>Backup and restore</h2><p>Export regularly. Browser data may be cleared by the operating system. Backups contain your personal kitchen data.</p>${btn('Export JSON','export','')}<label>Restore backup (replaces all current data)</label><input type="file" id="restore" accept=".json,application/json"></div><div class="panel"><h2>Sample data</h2>${btn('Load sample data (replace all)','sample')} ${btn('Clear all data','clear','danger')}</div><div class="panel"><h2>Operating cost</h2>$0 in API charges. Live AI is not enabled in this release.</div>`} $('main').innerHTML=h;if(screen==='My Recipes')$('recipe').oninput=e=>e.currentTarget.dataset.dirty='1';if(screen==='Shopping List')refreshCart();
bindGroups()
for(let f of document.querySelectorAll('form#ingredient,form#manual')){
 f.oninput=f.onchange=()=>stapleFields(f);stapleFields(f)
}
}
function cook(id,k){let r=recipe(id);if(!r)return;let s=k?state.plan[k].servings:r.servings;$('main').innerHTML=`<h1>${esc(r.name)}</h1>${form('cook',`<label>Batch size<select name="servings">${batchOptions(r,s)}</select></label><details open><summary>Ingredients &amp; equipment</summary><div id="scaled"></div><p>${esc(r.equipment.join(' · '))}</p></details>${guide(r)}<label>Servings saved as leftovers<input name="left" type="number" value="0" min="0" step="1" required></label><fieldset><legend>How did you like it?</legend><div class="stars">${[1,2,3,4,5].map(n=>`<label><input type="radio" required name="rating" value="${n}" aria-label="${n} of 5 stars"><span aria-hidden="true">★</span></label>`).join('')}</div><output id="score">Tap a star to rate</output></fieldset><label>Cooking notes</label><textarea name="notes"></textarea><p>Confirming deducts available ingredients and records this meal. Check quantities before confirming.</p>`,'Record cooked meal')} ${btn('Cancel','go:My Recipes')}`;let f=$('cook');f.onchange=e=>{if(e.target.name==='rating')document.querySelectorAll('.stars label').forEach((l,j)=>l.classList.toggle('lit',j<Number(e.target.value)));if(e.target.name==='rating')$('score').textContent=e.target.value+' of 5 stars'};f.dataset.id=id;f.dataset.plan=k||'';let update=()=>{$('scaled').innerHTML='<h2>Scaled ingredients</h2>'+needs([{recipe:r,servings:Number(f.elements.servings.value)}]).map(i=>`<p>${esc(i.name)} · ${quantity(i.qty,i.unit)}</p>`).join('')};f.elements.servings.onchange=f.elements.servings.oninput=update;update()}
function sample(){let s=blank();s.inventory=[['Eggs',6,'each',7],['Spinach',100,'g',2],['Rice',500,'g',30],['Chicken breast',200,'g',3],['Olive oil',1,'available',null]].map(([name,qty,unit,n])=>({id:uid(),name,qty,unit,expiry:n===null?'':offset(today(),n)}));s.recipes=[{id:uid(),name:'Spinach omelet',servings:1,minutes:15,tags:'Breakfast',equipment:['Skillet'],ingredients:[{name:'Eggs',qty:2,unit:'each'},{name:'Spinach',qty:50,unit:'g'},{name:'Olive oil',qty:1,unit:'tsp'}],instructions:'Wash spinach. Beat eggs. Sauté spinach in oil, add eggs and cook until set.'},{id:uid(),name:'Chicken rice bowl',servings:2,minutes:30,tags:'Dinner',equipment:['Skillet','Saucepan'],ingredients:[{name:'Chicken breast',qty:400,unit:'g'},{name:'Rice',qty:150,unit:'g'},{name:'Broccoli',qty:200,unit:'g'}],instructions:'Cook rice. Cook chicken to 165°F / 74°C. Steam broccoli and serve together.'}];s.plan[today()+' Breakfast']={id:s.recipes[0].id,servings:1};s.plan[today()+' Dinner']={id:s.recipes[1].id,servings:2,multiplier:1};return s}
$('nav').onclick=$('main').onclick=e=>{let a=e.target.closest('[data-action]')?.dataset.action;if(!a)return;let [op,...rest]=a.split(':'),id=rest.join(':');if(op==='staple')stapleAdd(id);else if(op==='ready'||op==='allideas'){readyOnly=op==='ready';render()}
else if(op==='check')checkVersion()
else if(op==='use'||op==='discard'){if(confirm(op==='use'?'Use one leftover serving?':'Discard one leftover serving?'))commit(s=>useOne(s,id))}
else if(op==='more'||op==='less')adjust(id,op==='less'?-1:1);
else if(op==='expand'||op==='collapse')document.querySelectorAll('.group').forEach(el=>el.open=op==='expand');
else if(op==='slot')openSlot(id);else if(op==='go')go(id);else if(op==='editI'){editItem=id;render();window.scrollTo(0,0)}else if(op==='editR'){editRecipe=id;render();window.scrollTo(0,0)}else if(op==='cook')cook(id);else if(op==='cookplan')cook(state.plan[id].id,id);else if(op==='prev'||op==='next'||op==='current'){week=op==='current'?today():offset(week,op==='prev'?-7:7);render()}else if(op==='reopen'){if(confirm('Reopen planning slot? This does not undo the recorded meal or inventory deduction.'))commit(s=>s.plan[id].done=false)}else if(op==='sample'||op==='clear'){if(confirm('Replace all current data? Export a backup first if needed.'))commit(s=>Object.assign(s,op==='sample'?sample():blank()))}else if(op==='export'){let u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='morgans-kitchen-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}else if(op.startsWith('del')&&confirm('Remove this item?'))commit(s=>{let prop={delI:'inventory',delR:'recipes',delM:'manual'}[op];s[prop]=s[prop].filter(x=>x.id!==id);if(op==='delR')for(let k in s.plan)if(s.plan[k].id===id)delete s.plan[k]})};
$('main').onchange=async e=>{let t=e.target;if(t.dataset.plan){let k=t.dataset.plan;commit(s=>{if(t.value)s.plan[k]={id:t.value,servings:recipe(t.value)?.servings||1};else delete s.plan[k]})}else if(t.dataset.portions){let n=Number(t.value);if(Number.isInteger(n)&&n>0)commit(s=>s.plan[t.dataset.portions].servings=n);else render()}else if(t.id==='restore'&&t.files[0]){try{let v=JSON.parse(await t.files[0].text());if(!valid(v))throw Error('Invalid or unsupported backup');if(confirm('Replace all current data with this backup?'))commit(s=>Object.assign(s,v))}catch(e){alert(e.message)}}};
function valid(v){let str=x=>typeof x==='string',pos=x=>Number.isFinite(x)&&x>0,ingredient=i=>i&&str(i.name)&&pos(i.qty)&&units.includes(i.unit),arr=(x,f)=>Array.isArray(x)&&x.every(f);return v&&v.version===1&&arr(v.inventory,i=>ingredient(i)&&str(i.id)&&str(i.expiry)&&
 (i.receipts===undefined||(Number.isFinite(i.baseQty)&&i.baseQty>=0&&arr(i.receipts,r=>ingredient(r)&&str(r.id)&&str(r.trip)&&canonical(r.name,r.unit,1).key===canonical(i.name,i.unit,1).key))))&&arr(v.equipment,i=>i&&str(i.id)&&str(i.name))&&arr(v.recipes,r=>r&&str(r.id)&&str(r.name)&&pos(r.servings)&&Number.isFinite(r.minutes)&&str(r.tags)&&arr(r.equipment,str)&&arr(r.ingredients,ingredient)&&str(r.instructions))&&arr(v.history,h=>h&&str(h.name)&&str(h.date)&&str(h.notes)&&(h.left===undefined||(Number.isInteger(h.left)&&h.left>=0&&h.left<=h.servings&&str(h.id)))&&pos(h.servings)&&Number.isInteger(h.rating)&&h.rating>=1&&h.rating<=5)&&arr(v.manual,i=>ingredient(i)&&str(i.id))&&v.plan&&typeof v.plan==='object'&&!Array.isArray(v.plan)&&Object.values(v.plan).every(p=>p&&str(p.id)&&pos(p.servings));}
$('main').onsubmit=e=>{e.preventDefault();let f=e.target,d=Object.fromEntries(new FormData(f)),name=d.name?.trim();if(d.name!==undefined&&!name)return alert('Enter a name.');if(f.id==='ingredient'){let i={id:editItem||uid(),name,qty:Number(d.qty||1),unit:d.unit||'each',category:d.category,expiry:d.expiry};if(staple(i)){let oldLot=state.inventory.find(x=>x.id===editItem);i.unit=oldLot?.unit||'each';i.qty=oldLot?.qty||1;i.category='Pantry staples'}else if(i.unit==='available')i.qty=1;let old=editItem;editItem=null;commit(s=>{s.inventory=s.inventory.filter(x=>x.id!==old);s.inventory.push(i)})}else if(f.id==='recipe'){let ingredients=[...f.querySelectorAll('.part')].map(row=>{let [n,q,u]=row.querySelectorAll('input,select');return {name:n.value.trim(),qty:Number(q.value),unit:u.value}});if(!ingredients.length||ingredients.some(i=>!i.name||!(i.qty>0)))return alert('Enter ingredient names and amounts.');let r={id:editRecipe||uid(),name,servings:Number(d.servings),minutes:Number(d.minutes),tags:d.tags,equipment:readTools(f),ingredients:ingredients.map(({extra,...i})=>i),instructions:d.instructions};let old=editRecipe;editRecipe=null;commit(s=>{s.recipes=s.recipes.filter(x=>x.id!==old);s.recipes.push(r);for(let v of Object.values(s.plan))if(v.id===r.id&&!v.done&&Number.isFinite(v.multiplier)&&v.multiplier>0)v.servings=v.multiplier*r.servings})}else if(f.id==='manual')commit(s=>s.manual.push({id:uid(),name,qty:Number(d.qty||1),unit:d.unit||'each'}));else if(f.classList.contains('purchase')){let i=listRows().find(x=>x.id===f.dataset.id);if(!i)return;markCart(cartKey(i),false);commit(s=>receive(s,i,Number(d.actual),d.expiry))}else if(f.id==='cook'){let r=recipe(f.dataset.id),servings=Number(d.servings),items=needs([{recipe:r,servings}]),miss=missing([{recipe:r,servings}]);let left=Number(d.left||0);if(!Number.isInteger(left)||left<0||left>servings)return alert('Leftovers cannot exceed prepared servings.');if(miss.length&&!confirm('Some ingredients are missing. Record meal anyway and deduct only available amounts?'))return;let k=f.dataset.plan;screen='Meal History';commit(s=>{s.inventory=deduct(s.inventory,items);s.history.push({id:uid(),recipeId:r.id,name:r.name,date:today(),servings,left,rating:Number(d.rating),notes:d.notes});if(k&&s.plan[k])Object.assign(s.plan[k],{done:true,servings,multiplier:servings/r.servings})})}};
(async()=>{try{db=await openDB();try{let saved=JSON.parse(localStorage.getItem('mk-clocks')||'[]');if(Array.isArray(saved))clocks=saved.map(t=>t&&Number.isFinite(t.end)?{...t,duration:t.duration||Math.max(1000,remaining(t))}:null)}catch{}drawClocks();setInterval(tick,500);state=await read()||blank();render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(console.warn)}catch(e){$('main').textContent='Unable to open local database: '+e.message}})();
