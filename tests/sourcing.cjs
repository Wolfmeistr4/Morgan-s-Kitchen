const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map([['mk-host','https://test.example.workers.dev'],['mk-key','a'.repeat(32)],['mk-ai','on']]),els={}
const ctx={confirm:()=>true,URL,TextEncoder,AbortSignal,assert,crypto:require('crypto').webcrypto,structuredClone,console,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=blank();state.inventory=[{id:'a',name:'chicken',qty:2,unit:'lb',expiry:''},{id:'b',name:'rice',qty:2,unit:'cup',expiry:''}]
 write=async()=>{};render=()=>{}
 discoveryKind='meal';$('aiText').value='chicken';$('onlyHave').checked=true;$('aiTaste').checked=false
 assert(!publishedMatch('ginger beer','gin'))
 assert(publishedMatch('gin and tonic','gin'))
 assert.equal(sourceMode(),'Prefer published recipes')
 assert(aiPanel().includes('Published recipes only'))
 const base={name:'Published chicken rice',recipeIngredient:['1 lb chicken','1 cup rice'],recipeInstructions:['Cook until done.'],recipeYield:'2 servings',totalTime:'PT25M',recipeCategory:'Dinner',tool:[]}
 let web=0,ai=0,scenario='web'
 const fallback={name:'Original chicken',minutes:8,servings:1,tags:[],equipment:[],ingredients:[{name:'chicken',qty:0.25,unit:'lb'},{name:'rice',qty:1,unit:'cup'}],steps:['Simmer until done.'],garnish:'',why:'Stock match',sourceCandidates:['https://www.new-publisher.org/other-chicken/']}
 fetch=async(url,req)=>{
  if(url.endsWith('/import')){
   web++;assert(!req.body);assert(req.headers['X-Recipe-URL'].startsWith('https://'));assert(!req.headers['X-Recipe-URL'].includes('?'))
   const ok=scenario==='web'||scenario==='lead'&&req.headers['X-Recipe-URL'].includes('other-chicken')
   return {ok,status:502,json:async()=>({...base,name:scenario==='lead'?'Other published chicken':base.name,recipeIngredient:scenario==='lead'?['1 lb chicken']:base.recipeIngredient,recipeInstructions:scenario==='lead'?['Roast until done.']:base.recipeInstructions,sourceUrl:req.headers['X-Recipe-URL']})}
  }
  ai++;const payload=JSON.parse(req.body)
  assert.equal(payload.preferPublished,sourceMode()!=='AI-generated only'?true:undefined)
  return {ok:true,json:async()=>({state:{},answer:JSON.stringify(fallback)})}
 }
 await sendAI()
 assert(web>0&&web<=3);assert.equal(ai,0);assert.equal(discovered.draft.source.kind,'web')
 assert(ideaCard().includes('Published recipe ·'));assert(ideaCard().includes('rel="noopener noreferrer"'))
 await saveIdea();assert.equal(state.recipes.at(-1).source.kind,'web');assert(valid(backupState()))
 scenario='lead';$('aiText').value='chicken';await sendAI()
 assert.equal(ai,1);assert.equal(discovered.draft.source.kind,'web');assert.equal(discovered.draft.source.label,'new-publisher.org')
 scenario='none';$('aiText').value='chicken';await sendAI()
 assert.equal(ai,2);assert.equal(discovered.draft.source.kind,'ai');assert(ideaCard().includes('AI-generated'))
 localStorage.setItem('mk-recipe-source','Published recipes only');$('aiText').value='chicken';await sendAI()
 assert.equal(ai,2);assert(!discovered);assert($('aiReply').textContent.includes('No suitable published recipe'))
 localStorage.setItem('mk-recipe-source','AI-generated only');const before=web;$('aiText').value='chicken';await sendAI();assert.equal(web,before);assert.equal(ai,3)
 assert.equal(parsePublished('meal',{...base,name:'Other meal',recipeIngredient:['parsley as needed']},'https://www.budgetbytes.com/example').draft.ingredients[0].qty,null)
 assert.throws(()=>parsePublished('meal',{...base,recipeYield:'2–4'},'https://www.budgetbytes.com/example'),/review/)
 const cocktail=parsePublished('cocktail',{name:'Example sour',recipeIngredient:['1 1/2 ounces tequila','1/2 ounce lime juice','2 dashes bitters','Garnish: lime'],recipeInstructions:['Shake with ice.'],recipeYield:'1 cocktail'},'https://www.liquor.com/example')
 assert.equal(cocktail.draft.items[0].qty,45);assert.equal(cocktail.draft.items[2].unit,'dash');assert.equal(cocktail.draft.garnish,'lime')
 assert(!validSource({kind:'web',label:'bad',url:'javascript:alert(1)'}))
 assert.equal(sourceText({}),'Source not recorded')
 const example=parsePublished('cocktail',{name:'Example gimlet',recipeIngredient:['2 ounces (60 ml) gin','1/2 ounce lime juice','For the garnish: lime wheel','Ice, for serving'],recipeInstructions:['Shake.'],recipeYield:'1 drink'},'https://www.acouplecooks.com/example/').draft
 assert.equal(example.items.length,2);assert.equal(example.items[0].name,'gin');assert.equal(example.garnish,'lime wheel')
 const seasoned=parsePublished('meal',{...base,name:'Seasoned rice',recipeIngredient:['1 cup rice','Kosher salt']},'https://new-publisher.org/seasoned')
 assert.equal(seasoned.draft.ingredients[1].qty,null)
 assert.equal(ideaGaps('meal',seasoned.draft)[0].name,'Kosher salt')
 const draftForm=$('recipe')
 Object.assign(draftForm,{dataset:{dirty:'1'},isConnected:true,elements:{},recipeSource:{kind:'manual',label:'Mine',url:''}})
 $('recipeCopy').value='';$('recipeURL').value='https://new-publisher.org/missing';$('pageFile').files=[]
 const unchanged=JSON.stringify(draftForm),button={}
 await readRecipe(button)
 assert.equal(JSON.stringify(draftForm),unchanged);assert.equal(button.disabled,false);assert($('importMsg').textContent.includes('pasting'))
 state=blank();recentIdeas=[];localStorage.setItem('mk-recipe-source','Prefer published recipes')
 for(const term of ['beef','shrimp','pork','mushrooms'])assert(publishedLinks('meal',term).length>=2)
 globalThis.prompt=()=> 'shrimp'
 globalThis.confirm=()=>false
 $('onlyHave').checked=false;$('aiText').value='Surprise me'
 const sent=[]
 fetch=async(url,req)=>{
  sent.push(url)
  if(url.includes('/search?')){assert.equal(req.body,'shrimp');return {ok:true,json:async()=>({hits:[{title:'Shrimp pasta',url:'https://www.budgetbytes.com/shrimp/'}],unavailable:[]})}}
  assert(url.endsWith('/import'))
  return {ok:true,json:async()=>({...base,name:'Shrimp pasta',totalTime:'',recipeIngredient:['1 lb shrimp','Parsley as needed']})}
 }
 await sendAI();assert.equal(discovered.draft.source.kind,'web');assert.equal(discovered.draft.minutes,0)
 assert.equal(sent.length,4);assert(sent.slice(1).every(u=>u.endsWith('/import')))
 $('aiText').value='Surprise me';await sendAI();assert(!discovered);assert(!sent.some(u=>u.includes('/ai/')))
 console.log('Published-first, bounded verification, dynamic leads, source modes, zero-credit success, fallback, quantities, safe source link, privacy and backup passed')
})()`,ctx)
