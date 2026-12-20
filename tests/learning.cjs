const vm=require('vm'),fs=require('fs'),assert=require('assert')
const store=new Map([['mk-host','https://test.example.workers.dev'],['mk-key','a'.repeat(32)],['mk-ai','on']]),els={}
const ctx={TextEncoder,AbortSignal,assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:m=>{throw Error(m)},confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();let persisted;write=async s=>{persisted=structuredClone(s)};render=()=>{}
 const form={name:'Example pasta',minutes:20,servings:1,tags:['Example cuisine'],equipment:['Skillet'],steps:['Cook in skillet.'],why:'Uses stock',garnish:'',ingredients:[{name:'Example herb',qty:2,unit:'each'}]}
 const feature=(kind,label,type='ingredient')=>learnedProfile(kind).find(x=>x.type===type&&x.label===label)
 // Existing ratings are learned immediately, including contradictory ratings.
 const r=state.recipes[0]
 state.history.push({recipeId:r.id,name:r.name,date:today(),notes:'',servings:1,rating:5})
 assert(feature('meal','Eggs').score>0)
 assert(feature('meal','Eggs').ratings===1)
 state.history.push({recipeId:r.id,name:r.name,date:today(),notes:'',servings:1,rating:1})
 assert(!feature('meal','Eggs'),'opposing ratings cancel')
 state.history.pop()
 const initial=feature('meal','Eggs').score
 state.history.push({...state.history[0]})
 assert.equal(feature('meal','Eggs').score,initial,'same recipe does not inflate evidence')
 // Save is atomic and weaker than a rating, never changes stock, ratings or history.
 const beforeStock=JSON.stringify(state.inventory),beforeHistory=JSON.stringify(state.history)
 discovered=parseIdea('meal',JSON.stringify(form))
 assert(ideaCard().includes('Not my taste'))
 await saveIdea()
 assert.equal(state.feedback.length,1)
 assert.equal(state.feedback[0].action,'saved')
 assert.equal(state.feedback[0].ref,state.recipes.at(-1).id)
 assert.equal(JSON.stringify(state.inventory),beforeStock)
 assert.equal(JSON.stringify(state.history),beforeHistory)
 assert(ideaCard().includes('✓ Saved'))
 const savedScore=feature('meal','Example herb').score
 assert(savedScore>0&&savedScore<initial)
 await saveIdea();assert.equal(state.feedback.length,1)
 const savedRecipe=state.recipes.at(-1)
 state.history.push({recipeId:savedRecipe.id,name:savedRecipe.name,date:today(),notes:'',servings:1,rating:1})
 assert(feature('meal','Example herb').score<0)
 assert.equal(feature('meal','Example herb').evidence,1,'rating replaces weak save signal')
 // Explicit feedback only; dismiss is neutral, rejection is undoable and does not save a recipe.
 const n=state.recipes.length,other={...form,name:'Example stew',ingredients:[{name:'Example spice',qty:1,unit:'tsp'}]}
 discovered=parseIdea('meal',JSON.stringify(other));skipIdea()
 assert.equal(state.feedback.length,1)
 assert(!feature('meal','Example spice'))
 discovered=parseIdea('meal',JSON.stringify(other));await rejectIdea()
 assert.equal(state.recipes.length,n)
 assert.equal(state.feedback.at(-1).action,'rejected')
 assert(feature('meal','Example spice').score<0)
 assert(ideaCard().includes('Undo feedback'))
 await rejectIdea();assert.equal(state.feedback.length,2)
 await rejectIdea(true);assert(!feature('meal','Example spice'))
 await rejectIdea();await saveIdea()
 assert.equal(state.feedback.at(-1).action,'saved')
 assert(feature('meal','Example spice').score>0)
 // Cocktails are learned separately, and edited/cleared ratings replace past values.
 const cocktail={...form,name:'Example cocktail',tags:['Example style'],servings:1,ingredients:[{name:'Example spirit',qty:1,unit:'fl oz'},{name:'Example juice',qty:2,unit:'fl oz'}],equipment:[],steps:['Shake.']}
 discovered=parseIdea('cocktail',JSON.stringify(cocktail));await saveIdea()
 const j=drinkBook().length-1
 assert(feature('cocktail','Example spirit','spirit').score>0)
 assert(!feature('meal','Example spirit'))
 await barRate(j,5);assert(feature('cocktail','Example spirit','spirit').score>savedScore)
 await barRate(j,1);assert(feature('cocktail','Example spirit','spirit').score<0)
 await barRate(j,0);assert.equal(feature('cocktail','Example spirit','spirit').score,savedScore)
 assert(feature('cocktail','Example style','tag').score>0)
 // Feedback persisted and backed up independently of consent, which is never restored.
 const backup=backupState()
 assert(valid(backup))
 assert(!JSON.stringify(backup).includes('mk-learning'))
 assert(!valid({...backup,feedback:[{kind:'meal',action:'bad'}]}))
 assert(!valid({...backup,feedback:[backup.feedback[0],backup.feedback[0]]}))
 assert.equal(persisted.feedback.length,3)
 shareChoice(true)
 assert(aiPanel().includes('id="aiTaste" checked'))
 await clearFeedback();assert.equal(state.feedback.length,0);assert(state.history.length>0)
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(backup)}]}})
 assert.equal(state.feedback.length,3);assert(!sharing())
 const older=backupState();delete older.feedback
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(older)}]}})
 assert.equal(state.feedback.length,3)
 // Consent applies even if user has no explicit taste profile.
 assert(!tasteProfile())
 const noShare=discoveryPayload('meal','dinner',null,false,false)
 assert(!Object.hasOwn(noShare,'learnedPreferences'))
 const yesShare=discoveryPayload('meal','dinner',null,false,true)
 assert(yesShare.learnedPreferences.meal.length>0)
 assert(!JSON.stringify(yesShare).includes('recommendation feedback'))
 assert(new TextEncoder().encode(JSON.stringify(yesShare)).length<=10000)
 assert(learningSettings().includes('Learned preferences'))
 assert(aiPanel().includes('Include my taste and learned preferences'))
 toggleLearning(false)
 assert(!Object.hasOwn(discoveryPayload('meal','dinner',null,false,true),'learnedPreferences'))
 toggleLearning(true)
 // Actual chat/discovery send checks consent, including learned preferences-only profiles.
 let sent=[]
 fetch=async (url,opt)=>{sent.push(JSON.parse(opt.body));return {ok:true,json:async()=>({state:{},answer:'test answer'})}}
 discoveryKind='';$('aiText').value='dinner';$('aiTaste').checked=false
 await sendAI();assert(!Object.hasOwn(sent.at(-1),'learnedPreferences'))
 $('aiText').value='dinner';$('aiTaste').checked=true
 await sendAI();assert(sent.at(-1).learnedPreferences.meal.length)
 const count=sent.length
 discovered={kind:'meal',draft:{...savedRecipe,name:'Unsaved idea'},steps:['Cook.'],why:'test'}
 await rejectIdea();await rejectIdea(true);skipIdea()
 assert.equal(sent.length,count,'feedback must not invoke AI')
 console.log('Learning: ratings, revised/cleared ratings, distinct recipe evidence, save/reject/undo/dismiss, separate meal/bar, backups, consent, free feedback passed')
})()`,ctx)
