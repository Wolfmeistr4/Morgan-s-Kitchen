const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map(),els={}
const ctx={TextEncoder,AbortSignal,URL,assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:m=>{throw Error(m)},confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();write=async()=>{};render=()=>{}
 const p={kind:'personal',data:'data:image/png;base64,iVBORw0KGgo=',credit:'',license:'',link:'',licenseLink:''}
 assert(validPhoto(p));assert(!validPhoto({...p,data:'data:image/svg+xml;base64,AAAA'}));assert(!validPhoto({...p,data:'https://example.org/p.png'}));assert(!validPhoto({...p,link:'javascript:alert(1)'}));assert(!validPhoto({...p,data:'data:image/png;base64,'+'A'.repeat(620001)}))
 const recipe=state.recipes[0];recipe.photo=p
 assert(photoFigure(recipe).includes(p.data))
 assert(photoFigure(recipe).includes('My photo'))
 assert.equal(photoFigure({name:'Without photo'}),'')
 const ref={...p,kind:'reference',credit:'<script>bad</script>',license:'CC BY 4.0',link:'https://commons.wikimedia.org/wiki/File:Example.png',licenseLink:'https://creativecommons.org/licenses/by/4.0/'}
 const output=photoFigure({name:'Example',photo:ref})
 assert(output.includes('Reference image · may differ'))
 assert(output.includes('&lt;script&gt;'))
 assert(output.includes('CC BY 4.0'))
 assert(valid(backupState()))
 assert(!valid({...backupState(),recipes:[{...recipe,photo:{...p,data:'https://evil.example/photo'}}]}))
 const before=JSON.stringify(state.inventory)
 const input={name:'Example idea',why:'Uses stock',minutes:5,servings:1,tags:[],equipment:[],steps:['Cook.'],garnish:'',ingredients:[{name:'Eggs',qty:2,unit:'each'}]}
 discovered=parseIdea('meal',JSON.stringify(input))
 discovered.draft.photo=ref
 assert(ideaCard().includes('Reference image'))
 await saveIdea()
 assert.equal(state.recipes.at(-1).photo.data,p.data)
 assert.equal(JSON.stringify(state.inventory),before)
 const payload=discoveryPayload('meal','dinner',null,false,true)
 assert(!JSON.stringify(payload).includes('base64'))
 assert(!JSON.stringify(payload).includes('commons.wikimedia'))
 const backup=backupState();state=blank()
 await $('main').onchange({target:{dataset:{},id:'restore',files:[{text:async()=>JSON.stringify(backup)}]}})
 assert.equal(state.recipes[0].photo.data,p.data)
 const b=barData()
 const drink={name:'Example cocktail',method:'Mix.',garnish:'',items:[{name:'Example spirit',unit:'ml',qty:30}],photo:ref}
 saveMix(b,drinkBook().length,drink)
 assert(valid(backupState()))
 assert(photoThumb(drinkBook().at(-1)).includes(p.data))
 console.log('Photo cards, data URL restrictions, attribution, saving, backups, cocktail photos and no AI photo sharing passed')
})()`,ctx)
