import assert from 'node:assert/strict'
import worker from '../worker/import.mjs'
const env={APP_ORIGIN:'https://app.example',IMPORT_KEY:'x'.repeat(32)}
const run=target=>worker.fetch(new Request('https://test.example/import',{method:'POST',headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+env.IMPORT_KEY,'X-Recipe-URL':target}}),env)
let seen=[]
const start='https://blog.new-publisher.co.uk/soup'
const recipe={'@type':'https://schema.org/Recipe',name:'Soup &amp; bread',prepTime:'PT5M',cookTime:'PT20M',recipeYield:4,recipeIngredient:['1 cup stock','Kosher salt'],recipeInstructions:[{'@type':'HowToSection',itemListElement:[{'@id':'#step'}]}],image:'/soup.png'}
const graph={'@graph':[recipe,{'@id':'#step',text:'<b>Heat</b> gently.'}]}
const html=body=>new Response(body,{headers:{'Content-Type':'text/html'}})
global.fetch=async(url,opt)=>{
 seen.push(url);assert.equal(opt.redirect,'manual');assert.deepEqual(Object.keys(opt.headers).filter(k=>/cookie|authorization|referer|x-recipe/i.test(k)),[])
 if(url===start)return Response.redirect('https://recipes.another-publisher.org/soup?tracking=123')
 if(url.endsWith('.png'))return new Response(Uint8Array.from([137,80,78,71,13,10,26,10]),{headers:{'Content-Type':'image/png'}})
 return html('<script type="application/ld+json">'+JSON.stringify(graph)+'</script>')
}
for(const address of ['https://local','https://foo.internal/path','https://host.local','https://[::1]/','https://192.168.1.1/','https://8.8.8.8/','https://foo.workers.dev/','https://a.invalid/'])assert.equal((await run(address)).status,422)
assert.equal(seen.length,0)
const data=await(await run(start+'?tracking=x#card')).json()
assert.deepEqual(seen,[start,'https://recipes.another-publisher.org/soup','https://recipes.another-publisher.org/soup.png'])
assert.equal(data.sourceUrl,seen[1]);assert.equal(data.name,'Soup & bread');assert.equal(data.totalTime,'PT25M');assert.equal(data.photo.kind,'source')
assert.deepEqual(data.recipeInstructions,['Heat gently.'])
for(const body of ['<h1>Rice</h1><h2>Recipe Ingredients</h2><li>1 cup rice</li><h2>Procedure</h2><p>Cook.</p><h2>Notes</h2><p>Ignore</p>','<h1>Rice</h1><li class="ingredient-item">1 cup rice</li><p class="instruction-step">Cook.</p>','<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{recipe:{name:'Rice',recipeIngredient:['1 cup rice'],recipeInstructions:['Cook.']}}})+'</script>']){
 global.fetch=async()=>html(body)
 const card=await(await run(start)).json()
 assert.deepEqual(card.recipeIngredient,['1 cup rice']);assert.deepEqual(card.recipeInstructions,['Cook.'])
}
global.fetch=async()=>new Response(JSON.stringify({...recipe,recipeInstructions:['Cook.'],image:null}),{headers:{'Content-Type':'application/ld+json'}})
assert.equal((await(await run(start)).json()).name,'Soup & bread')
console.log('Public HTTPS import, redirects, source photo, structured graph, card and heading fallbacks passed')
