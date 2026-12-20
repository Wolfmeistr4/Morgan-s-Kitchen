const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map(),els={}
const ctx={TextEncoder,AbortSignal,URL,assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:m=>{throw Error(m)},confirm:()=>true,FormData:class{constructor(f){this.values=f.values}[Symbol.iterator](){return Object.entries(this.values)[Symbol.iterator]()}},window:{scrollTo(){}},document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}} 
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();let persisted;write=async s=>{persisted=structuredClone(s)};render=()=>{}
 const r=state.recipes[0],id=r.id,other=state.recipes[1]
 const log=(recipe,date,rating,notes)=>({id:uid(),recipeId:recipe.id,name:recipe.name,date,servings:1,left:0,rating,notes})
 // Restore older backups with rated logs. Unsorted dates and same-day ties
 // keep the latest rating; original dates, notes, servings and leftovers survive.
 state.history=[log(r,'2026-11-11',2,'earlier cook'),log(r,'2026-11-14',4,'test note'),log(r,'2026-11-12',1,'older note'),log(r,'2026-11-14',5,'latest note'),{...log(other,'2026-11-13',3,'legacy no ID'),recipeId:undefined}]
 const legacy=structuredClone(backupState())
 assert(valid(legacy))
 const noRatings=JSON.stringify(state.history.map(({rating,...h})=>h))
 const beforeStock=JSON.stringify(state.inventory),beforePlan=JSON.stringify(state.plan)
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(legacy)}]}})
 assert.equal(mealScore(recipe(id)),5);assert.equal(mealScore(recipe(other.id)),3)
 assert.equal(JSON.stringify(state.history),noRatings);assert.equal(JSON.stringify(state.inventory),beforeStock);assert.equal(JSON.stringify(state.plan),beforePlan)
 assert(state.history.every(h=>!Object.hasOwn(h,'rating')))
 assert(valid(backupState()))
 const snapshot=()=>JSON.stringify([state.inventory,state.history,state.plan,state.manual,state.feedback])
 const initial=snapshot(),box={'.ratingStatus':{},querySelector(k){return this[k]}}
 const el={value:'1',dataset:{recipe:id},parentElement:{querySelectorAll:()=>[]},closest:()=>box}
 await rateRecipe(el)
 assert.equal(snapshot(),initial);assert.equal(mealScore(recipe(id)),1)
 assert(ratingPicker(recipe(id),true).includes('aria-pressed="true"'))
 assert.equal(localIdeas('spinach').find(x=>x.name===r.name).rating,1)
 assert(discoveryPayload('meal','spinach',null,false).ratings.some(x=>x[0]===r.name&&x[1]===1))
 assert(learnedProfile('meal').some(x=>x.label==='Spinach'&&x.score<0))
 el.value='5';await rateRecipe(el)
 assert.equal(snapshot(),initial);assert.equal(mealScore(recipe(id)),5)
 assert(learnedProfile('meal').some(x=>x.label==='Spinach'&&x.score>0))
 // Recording cooked meals never creates a vote or changes the rating.
 const f={id:'cook',classList:{contains:()=>false},dataset:{id,plan:''},values:{servings:'1',left:'0',notes:'Cooked again'}}
 $('main').onsubmit({preventDefault(){},target:f})
 await Promise.resolve();await Promise.resolve()
 assert.equal(mealScore(recipe(id)),5)
 assert.equal(state.history.at(-1).notes,'Cooked again');assert(!Object.hasOwn(state.history.at(-1),'rating'))
 assert.equal(persisted.recipes.find(x=>x.id===id).rating,5)
 assert.notEqual(JSON.stringify(state.inventory),beforeStock)
 const later=snapshot()
 el.value='';await rateRecipe(el)
 assert.equal(snapshot(),later);assert.equal(mealScore(recipe(id)),0)
 assert(!Object.hasOwn(recipe(id),'rating'));assert(!Object.hasOwn(recipe(id),'pastRating'))
 const current=structuredClone(backupState())
 assert(valid(current));migrateMealRatings(state);assert.equal(mealScore(recipe(id)),0)
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(current)}]}})
 assert.equal(mealScore(recipe(id)),0)
 // Explicit ratings survive old cook values; prior draft ratings collapse too.
 const draft=structuredClone(legacy)
 draft.recipes[0].pastRating=2;draft.recipes[1].rating=4;draft.recipes[1].pastRating=1
 const converted=migrateMealRatings(draft)
 assert.equal(converted.recipes[0].rating,2);assert.equal(converted.recipes[1].rating,4)
 assert(converted.recipes.every(r=>!Object.hasOwn(r,'pastRating')))
 const ambiguous=structuredClone(legacy);ambiguous.recipes.push({...ambiguous.recipes[1],id:uid()})
 migrateMealRatings(ambiguous);assert.equal(mealScore(ambiguous.recipes[1]),0);assert.equal(mealScore(ambiguous.recipes[2]),0)
 assert.throws(()=>setRecipeRating(recipe(id),6))
 const invalid=structuredClone(backupState());invalid.recipes[0].rating=0;assert(!valid(invalid))
 assert(cookingHeader(recipe(id)).includes('Rating for '));assert(!cookingHeader(recipe(id)).includes('Past rating'))
 console.log('Single rating, legacy migration, edit/clear, cooking without rating, history and inventory isolation, backup restore and learning passed')
})()`,ctx)
