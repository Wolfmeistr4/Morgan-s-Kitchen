const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map(),els={}
const ctx={TextEncoder,AbortSignal,URL,assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:m=>{throw Error(m)},confirm:()=>true,window:{scrollTo(){}},document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();write=async()=>{};render=()=>{}
 const r=state.recipes[0],id=r.id
 r.tags='Breakfast, quick, easy'
 r.source={kind:'web',label:'Example source',url:'https://publisher.example/dish'}
 r.photo={kind:'reference',data:'data:image/png;base64,iVBORw0KGgo',credit:'Example artist',license:'CC BY 4.0',link:'https://commons.wikimedia.org/wiki/File:Example.png',licenseLink:'https://creativecommons.org/licenses/by/4.0/'}
 const html=recipeCard(r)
 assert(html.includes('data-action="cook:'+id+'"'))
 assert(html.startsWith('<article class="panel book" data-action="cook:'+id+'"'))
 assert.equal((ratingPicker(r).match(/of 5 stars/g)||[]).length,5)
 assert(!ratingPicker(r).includes('<select'))
 assert(html.includes(r.name));assert(html.includes(r.photo.data));assert(html.includes('15 min'))
 assert(html.includes('breakfast, quick, easy'));assert(!html.includes('Breakfast, quick, easy'))
 for(const x of ['Example source','Example artist','CC BY','figcaption','Cook / scale','Ingredients and instructions','editR:','delR:','Rating for'])assert(!html.includes(x),x)
 const details=cookingHeader(r)
 for(const x of ['Example source','Example artist','CC BY','figcaption','Breakfast, quick, easy','editR:'+id,'delR:'+id,'Rating for','Back to recipes'])assert(details.includes(x),x)
 assert(details.includes(r.photo.data));assert(details.includes(r.name))
 const original=JSON.stringify([state.inventory,state.plan,state.history])
 $('cook').dataset={};$('cook').elements={servings:{value:'1'}}
 $('main').onclick({target:{closest:()=>({dataset:{action:'cook:'+id}})}})
 assert($('main').innerHTML.includes('Scaled ingredients')||$('scaled').innerHTML.includes('Scaled ingredients'))
 assert($('main').innerHTML.includes('Record cooked meal'))
 assert.equal(JSON.stringify([state.inventory,state.plan,state.history]),original)
 $('main').onclick({target:{closest:()=>({dataset:{action:'editR:'+id}})}})
 assert.equal(screen,'My Recipes');assert.equal(editRecipe,id)
 console.log('Compact cards, title navigation, full cooking details and non-mutating open/edit passed')
})()`,ctx)
