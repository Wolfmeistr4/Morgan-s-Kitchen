import worker from '../worker/import.mjs'
import assert from 'node:assert/strict'
const env={APP_ORIGIN:'https://app.example',IMPORT_KEY:'x'.repeat(32)}
const request=(kind,key=env.IMPORT_KEY)=>worker.fetch(new Request('https://example.workers.dev/search?kind='+kind,{method:'POST',headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+key},body:'shrimp'}),env)
const calls=[]
global.fetch=async(url,opt)=>{
 const u=new URL(url)
 calls.push([u,opt])
 if(u.hostname==='www.loveandlemons.com')return new Response(null,{status:403})
 return Response.json([{title:{rendered:'Shrimp pasta'},link:u.origin+'/recipes/shrimp/?tracking=1'},{title:{rendered:'Other'},link:'https://other.org/x'}])
}
assert.equal((await request('meal','bad')).status,401)
assert.equal((await request('other')).status,400)
assert.equal(calls.length,0)
const {hits,unavailable}=await(await request('meal')).json()
assert.equal(hits.length,5);assert.equal(calls.length,6)
assert.deepEqual(unavailable,['www.loveandlemons.com'])
assert(hits.every(h=>h.url.endsWith('/shrimp/')))
for(const [u,opt] of calls){assert.equal(u.searchParams.get('search'),'shrimp');assert(!opt.headers.Authorization);assert.equal(opt.redirect,'manual')}
assert.equal((await(await request('cocktail')).json()).hits.length,3)
const pages=[]
global.fetch=async url=>{const u=new URL(url);pages.push(u);return Response.json({results:[],query:{pages:[]}})}
await worker.fetch(new Request('https://example.workers.dev/photos?source=all&kind=cocktail&page=2',{method:'POST',headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+env.IMPORT_KEY},body:'Gimlet'}),env)
assert.equal(pages.length,2);assert(pages.some(u=>u.searchParams.get('gsroffset')==='10'));assert(pages.some(u=>u.searchParams.get('page')==='2'))
