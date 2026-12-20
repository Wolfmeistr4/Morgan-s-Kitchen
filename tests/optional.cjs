const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map(),els={}
const ctx={TextEncoder,AbortSignal,URL,assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:m=>{throw Error(m)},confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();write=async()=>{};render=()=>{}
 const soup=included(new URL("https://tastesbetterfromscratch.com/creamy-tomato-and-spinach-tortellini-soup/"));assert.equal(soup.recipeIngredient.map(parseLine).filter(i=>!i.qty).length,3);assert.equal(soup.recipeYield,4)
 const r=state.recipes[0],salt={name:'Kosher salt',qty:null,unit:'each'}
 r.ingredients.push(salt)
 assert(valid(backupState()))
 assert.equal(quantity(salt.qty,salt.unit),'As needed')
 assert(!ingredientRow(salt).includes('min="0.001" required'))
 assert.equal(parseLine('Kosher salt').qty,'')
 const batchList=[{recipe:r,servings:3}]
 assert(!needs(batchList).some(i=>i.name===salt.name))
 assert(!missing(batchList).some(i=>i.name===salt.name))
 assert.equal(needs(batchList).find(i=>i.name==='Eggs').qty,6)
 state.inventory.push({id:uid(),...salt,qty:4,expiry:''})
 assert.equal(deduct(state.inventory,needs(batchList)).find(i=>i.name===salt.name).qty,4)
 assert.equal(readPage('<span itemprop="recipeIngredient">Salt</span><p itemprop="recipeInstructions">Season</p>').recipeIngredient[0],'Salt')
 assert.equal(webData('<script type="application/ld+json">{"@type":"Recipe","ingredients":["Salt"],"recipeInstructions":["Season"]};</script>').recipeIngredient[0],'Salt')
 console.log('Optional salt, editing, backup, scaling, shopping, deduction and alternate recipe formats passed')
})()`,ctx)
