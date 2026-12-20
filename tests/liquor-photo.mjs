import assert from 'node:assert/strict'
import worker from '../worker/import.mjs'
const env={APP_ORIGIN:'https://app.example',IMPORT_KEY:'x'.repeat(32)}
const req=(phrase='Aviation cocktail',source='all',kind='cocktail',key=env.IMPORT_KEY)=>worker.fetch(new Request('https://example.workers.dev/photos?choices=4&source='+source+'&kind='+kind,{method:'POST',body:phrase,headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+key}}),env)
const page='https://www.liquor.com/recipes/aviation/'
const cdn='https://www.liquor.com/thmb/example/aviation.jpg'
const image=i=>new Response(Uint8Array.from([137,80,78,71,13,10,26,10,i]),{headers:{'Content-Type':'image/png'}})
let calls=[],mode='normal'
const card=(name='Aviation',url=cdn)=>new Response('<script type="application/ld+json">'+JSON.stringify({'@type':'Recipe',name,recipeIngredient:['Example ingredient'],recipeInstructions:['Example step'],image:[{'@type':'ImageObject',url,creditText:'Example photographer'}]})+'</script>',{headers:{'Content-Type':'text/html'}})
global.fetch=async(url,opt)=>{
 calls.push(url);assert.equal(opt.redirect,'manual');assert(!opt.headers.Authorization);assert(!url.includes(env.IMPORT_KEY))
 if(url===page){
  if(mode==='blocked')return new Response(null,{status:403})
  if(mode==='wrong')return card('Gimlet')
  if(mode==='redirect')return Response.redirect('https://evil.example/recipe')
  if(mode==='untrusted')return card('Aviation','https://www.liquor.com@evil.example/aviation.jpg')
  if(mode==='wrongcdn')return card('Aviation','https://www.delish.com/example.jpg')
  return card()
 }
 if(url===cdn)return mode==='invalid' ? new Response('bad',{headers:{'Content-Type':'image/png'}}):image(1)
 if(url.startsWith('https://thumb.wikimedia.org/'))return mode==='allfail'?new Response(null,{status:503}):image(2)
 if(url.startsWith('https://commons.wikimedia.org/'))return Response.json({query:{pages:[]}})
 if(url.startsWith('https://api.openverse.org/'))return new Response(null,{status:429})
 assert.fail('Unexpected network request '+url)
}
async function photos(...args){const res=await req(...args);assert.equal(res.status,200);return (await res.json()).photos}
assert.equal((await req('Aviation','all','cocktail','bad')).status,401);assert.equal(calls.length,0)
let list=await photos()
assert.equal(calls[0],page);assert.equal(calls[1],cdn);assert.equal(list.length,2)
assert.equal(list[0].link,page);assert.equal(list[0].license,'');assert.equal(list[0].credit,'Liquor.com · Example photographer')
assert.equal(list[1].kind,'reference');assert(list[1].link.includes('wikimedia'))
calls=[];list=await photos('Aviation','liquor')
assert.equal(list.length,1);assert.deepEqual(calls,[page,cdn])
for(const test of ['blocked','wrong','redirect','untrusted','wrongcdn','invalid']){
 mode=test;calls=[];list=await photos()
 assert.equal(list.length,1);assert(list[0].link.includes('wikimedia'))
 assert.equal(calls[0],page);assert(!calls.some(u=>u.includes('evil.example')||u.includes('delish.com')))
}
mode='normal';calls=[];list=await photos('Aviation cocktail','commons');assert(!calls.some(u=>u.includes('liquor.com')))
calls=[];list=await photos('Aviation cocktail','all','meal');assert(!calls.some(u=>u.includes('liquor.com')))
calls=[];list=await photos('Aviation','liquor');assert.equal(list.length,1)
console.log('Liquor.com first, verified recipe name, publisher credit, no license claim, provider choice, private request and fallback passed')
global.fetch=async url=>url===page?new Response('<h1>Aviation</h1><meta content="'+cdn+'" property="og:image">',{headers:{'Content-Type':'text/html'}}):image(7)
assert.equal((await photos('Aviation','liquor'))[0].link,page)
global.fetch=async()=>new Response(null,{status:429})
assert((await (await req('Aviation','openverse')).json()).notices[0].includes('rate-limited'))
