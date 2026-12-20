const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map([['mk-host','https://test.example.workers.dev'],['mk-key','a'.repeat(32)],['mk-ai','on']]),els={}
const ctx={TextEncoder,AbortSignal,FormData:class{constructor(form){this.form=form}get(k){return this.form[k]}has(k){return Object.hasOwn(this.form,k)}},assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:msg=>{throw Error(msg)},confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();write=async()=>{};render=()=>{}
 const profile={cuisines:['Test'],flavors:[],styles:[],spirits:[['Test spirit']],quick:true,easyCleanup:true,extraServings:false,avoid:[],lessOften:[],occasional:[]}
 localStorage.setItem('mk-taste',JSON.stringify(profile))
 assert.equal(backupState().taste.cuisines[0],'Test')
 await saveTaste(profile)
 shareChoice(true)
 assert(aiPanel().includes('id="aiTaste" checked'))
 assert(!JSON.stringify(backupState()).includes('mk-key'))
 setBottle(state,'Test spirit',true)
 const base={name:'Test Fizz',minutes:4,servings:1,tags:['Fizz'],equipment:[],steps:['Mix.'],why:'<b>test</b>',garnish:'Mint',ingredients:[{name:'Test spirit',qty:1.5,unit:'fl oz'},{name:'Test soda',qty:2,unit:'fl oz'}]}
 let payload
 fetch=async (url,req)=>{
 payload=JSON.parse(req.body)
 return {ok:true,json:async()=>({state:{},answer:JSON.stringify(base)})}
 }
 discoveryKind='cocktail'
 $('aiText').value=''
 $('aiTaste').checked=true
 await sendAI()
 assert.equal(payload.discover,'cocktail')
 assert(payload.excluded.length>5)
 assert(payload.stock.some(i=>i[0]==='Test spirit'))
 assert(payload.preferences.quick)
 assert(ideaCard().includes('Check or buy · Test soda'))
 assert(ideaCard().includes('&lt;b&gt;'))
 assert.equal(discovered.draft.items[0].qty,45)
 await saveIdea()
 assert.equal(drinkBook().at(-1).name,'Test Fizz')
 assert.throws(()=>parseIdea('cocktail',JSON.stringify({...base,name:'Rebranded fizz'})),/repeat/)
 assert(valid(backupState()))
 shareChoice(false);$('aiTaste').checked=false
 discoveryKind='meal'
 Object.assign(base,{name:'Test skillet',garnish:'',servings:2,ingredients:[{name:'Eggs',qty:2,unit:'each'}]})
 await sendAI()
 assert.equal(payload.preferences,null)
 assert.equal(discovered.kind,'meal')
 await saveIdea()
 assert.equal(state.recipes.at(-1).servings,2)
 assert(valid(backupState()))
 assert(!valid({...backupState(),taste:{invalid:true}}))
 assert(annualSummary({end:Date.now()+300*86400000,spent:1e8,count:7,legacy:7}).includes('7 earlier'))
 const b=backupState()
 await saveTaste(null);assert(!tasteProfile())
 shareChoice(true)
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(b)}]}})
 assert(tasteProfile()?.quick);assert(!sharing())
 assert(!discovered)
 // Thousands of saved recipes / stock rows must remain bounded, retain ratings and never leak test metadata.
 state=sample()
 state.history.push({name:state.recipes[0].name,recipeId:state.recipes[0].id,rating:5})
 state.history.push({name:state.recipes[1].name,recipeId:state.recipes[1].id,rating:1})
 const before=JSON.stringify(state.inventory)
 const fresh={name:'New dish',why:'Uses eggs',minutes:10,servings:1,tags:[],equipment:['Pressure cooker'],steps:['Cook until set.'],garnish:'',ingredients:[{name:'Eggs',qty:2,unit:'each'}]}
 const candidate=parseIdea('meal',JSON.stringify(fresh))
 assert.equal(ideaGaps('meal',candidate.draft).length,0)
 assert.equal(ideaGaps('meal',{ingredients:[{name:'Eggs',qty:9,unit:'each'}]}).length,1)
 assert.equal(ideaGaps('meal',{ingredients:[{name:'Eggs',qty:1,unit:'cup'}]}).length,1)
 assert.equal(JSON.stringify(state.inventory),before)
 state.inventory.push({id:uid(),name:'Expired test',qty:5,unit:'each',expiry:offset(today(),-1)})
 assert.equal(ideaGaps('meal',{ingredients:[{name:'Expired test',qty:1,unit:'each'}]}).length,1)
 for(let i=0;i<600;i++){state.inventory.push({id:uid(),name:'Example ingredient '+i,qty:1,unit:'g',expiry:''});state.recipes.push({...state.recipes[0],id:uid(),name:'Example dish '+i})}
 const large=discoveryPayload('meal','eggs',profile,true)
 assert(new TextEncoder().encode(JSON.stringify(large)).length<=10000)
 assert(large.ratings.some(r=>r[1]===5)&&large.ratings.some(r=>r[1]===1))
 assert(large.stock.some(i=>i[0]==='Eggs'))
 assert(!large.stock.some(i=>i[0]==='Expired test'))
 assert(large.excluded.length>0)
 assert.throws(()=>parseIdea('meal',JSON.stringify({...fresh,name:'SPINACH-OMELET'})),/repeat/)
 assert(!similarIdea('meal',state.recipes[0],{...state.recipes[0],name:'Egg bake',instructions:'Roast vegetables in oven. Whisk eggs. Bake casserole until firm.'}))
 assert(similarIdea('cocktail',{name:'Original',items:[{name:'Lime',qty:1,unit:'each'},{name:'Example spirit',qty:30,unit:'ml'}]},{name:'Other',items:[{name:'Limes',qty:1,unit:'each'},{name:'Example spirit',qty:30,unit:'ml'}]}))
 state=sample();state.taste=profile;state.privateKey='SHOULD_NOT_EXPORT';state.expanded={0:false}
 assert(!JSON.stringify(backupState()).includes('SHOULD_NOT_EXPORT'))
 assert.equal(backupState().expanded[0],false)
 const old=backupState();delete old.taste
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(old)}]}})
 assert(tasteProfile().quick)
 assert(!sharing())
 await updateTaste({cuisines:'Example A, Example B, Example A',flavors:'Example flavor',tier0:'Example spirit',quick:'on'})
 assert.equal(tasteProfile().cuisines.length,2)
 assert.equal(tasteProfile().spirits[0][0],'Example spirit')
 assert(tasteProfile().quick&&!tasteProfile().easyCleanup)
 assert(tasteSettings().includes('Taste preferences'))
 recordLocalRejection({end:1234});assert.equal(localRejections({end:1234}),1);assert.equal(localRejections({end:5678}),0)
 console.log('Discovery, deduplication, saving, privacy, large collections, quantities, profile migration and local rejections passed')
})()`,ctx)
