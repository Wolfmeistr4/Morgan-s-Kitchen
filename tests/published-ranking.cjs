const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const els={},settings=new Map([
 ['mk-host','https://test.example.workers.dev'],['mk-key','fixture-key'],['mk-ai','on'],
 ['mk-recipe-source','Published recipes only']
])
const context={assert,console,URL,TextEncoder,AbortSignal,crypto:require('node:crypto').webcrypto,structuredClone,
 document:{getElementById:id=>els[id]??={},querySelectorAll:()=>[]},
 localStorage:{getItem:k=>settings.get(k),setItem:(k,v)=>settings.set(k,v)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=blank()
 state.inventory=[{id:'a',name:'Water',qty:1,unit:'l',expiry:''},{id:'b',name:'Chicken',qty:1,unit:'lb',expiry:''}]
 const request='Hello! Could you recommend a spicy Thai dinner with chicken and green bird’s-eye chillies under 25 minutes?'
 const basil='https://www.recipetineats.com/thai-basil-chicken-stir-fry/'
 const good={name:'Thai basil chicken',recipeYield:'2 servings',recipeCategory:'Thai',
   recipeIngredient:['1 lb chicken','2 Thai chillies','1 cup Thai basil'],recipeInstructions:['Cook the chicken and chiles, then stir in the basil.'],
   totalTime:'PT15M',sourceUrl:basil}
 assert.equal(publishedHint('meal',request),'thai chicken chili')
 assert.equal(publishedHint('meal','Surprise me'),'Chicken')
 assert(!publishedMatch('ginger beer','gin'))
 assert(publishedMatch('bird’s-eye chillies','chili'))
 assert(publishedLinks('meal',request).includes(basil))
 const links=Array.from({length:6},(_,i)=>'https://www.budgetbytes.com/unrelated-'+i+'/')
 const pool=publishedPool(links,[basil])
 assert.equal(pool[0],basil)
 assert.equal(pool.length,6)
 let search, imports=[]
 globalThis.prompt=(message,defaultValue)=>{search=defaultValue;return 'Thai chicken chili'}
 globalThis.confirm=()=>{throw Error('Published only must not ask for paid fallback')}
 fetch=async(url,req)=>{
  assert(!url.includes('/ai/'),'No paid AI request')
  if(url.includes('/search?'))return {ok:true,json:async()=>({hits:links.map((url,i)=>({url,title:'Unrelated recipe '+i})),unavailable:[]})}
  const page=req.headers['X-Recipe-URL']
  imports.push(page)
  return {ok:true,json:async()=>page===basil?good:{
   ...good,name:'Thai chicken slow braise',recipeIngredient:['1 lb chicken'],sourceUrl:page,totalTime:'PT50M'}}
 }
 discoveryKind='meal';$('aiText').value=request;$('aiTaste').checked=false;$('onlyHave').checked=false
 await sendAI()
 assert.equal(search,'thai chicken chili')
 assert.equal(discovered?.draft.name,'Thai basil chicken')
 assert.equal(discovered.draft.source.url,basil)
 assert.match(discovered.why,/Works with chicken, Thai chillies/)
 assert(imports.length<=3&&imports.includes(basil))
 assert.equal(state.recipes.length,0)
 // Explicit time limit stays in effect when the search phrase has been edited.
 const t=await findPublished('meal',[links[0]],request+' Thai chicken chili',false,[])
 assert.equal(t,undefined)
 // Strict pantry mode must not call a near match ready to cook.
 recentIdeas=[];imports=[]
 $('aiText').value=request;$('onlyHave').checked=true
 await sendAI()
 assert(!discovered)
 assert.match($('aiReply').textContent,/Only use ingredients on hand/)
 console.log('PASS: useful Thai search, curated candidate, source attribution, time and pantry constraints, no paid fallback')
})()`,context).catch(e=>{console.error(e);process.exitCode=1})
