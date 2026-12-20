import assert from 'node:assert/strict'
import worker from '../worker/import.mjs'
const env={APP_ORIGIN:'https://app.example',IMPORT_KEY:'x'.repeat(32)}
let target='https://www.delish.com/test?utm_source=x',calls=0
const request=(key=env.IMPORT_KEY,origin=env.APP_ORIGIN,method='POST')=>worker.fetch(new Request('https://example.workers.dev/import',{method,headers:{Origin:origin,Authorization:'Bearer '+key,'X-Recipe-URL':target}}),env)
const page=html=>new Response(html,{headers:{'Content-Type':'text/html'}})
global.fetch=async url=>{
 calls++;assert.equal(url,'https://www.delish.com/test')
 const recipe={'@type':['Recipe'],name:'Rice &amp; beans',recipeIngredient:['1 cup rice'],recipeInstructions:[{itemListElement:[{text:'Cook.'}]}],recipeYield:['2'],totalTime:'PT15M'}
 return page('<script type="application/ld+json">'+JSON.stringify({'@graph':[recipe]})+'</script>')
}
assert.equal((await request('bad')).status,401)
assert.equal((await request(undefined,'https://other.example')).status,403)
assert.equal((await request(undefined,undefined,'OPTIONS')).status,204)
assert.equal(calls,0)
const result=await request()
assert.equal(result.headers.get('Access-Control-Allow-Origin'),env.APP_ORIGIN)
assert.deepEqual(await result.json(),{name:'Rice & beans',recipeIngredient:['1 cup rice'],recipeInstructions:['Cook.'],recipeYield:'2',totalTime:'PT15M',recipeCategory:'',tool:[],sourceUrl:'https://www.delish.com/test'})
for(const u of ['http://delish.com','https://other.example','https://delish.com:444','https://user@delish.com']){
 target=u;assert.equal((await request()).status,422)
}
target='https://joyfoodsunshine.com/test'
global.fetch=async()=>{calls++;return Response.redirect('https://other.example')}
assert.equal((await request()).status,502);assert.equal(calls,2)
for(const html of ['<p>no recipe</p>','x'.repeat(3000001)]){
 global.fetch=async()=>page(html);assert.equal((await request()).status,html.startsWith("<")?424:502)
}
global.fetch=async()=>page('<h1>Tea</h1><p>Ingredients</p><li>1 cup water</li><p>Instructions</p><li>Boil.</li>')
assert.equal((await (await request()).json()).name,'Tea')
console.log('Worker checks passed')

// Source photos are optional, private, bounded and fetched only from approved hosts.
const png=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0])
const fixture=image=>page('<script type="application/ld+json">'+JSON.stringify({'@type':'Recipe',name:'Example dish',recipeIngredient:['1 cup rice'],recipeInstructions:['Cook.'],image})+'</script>')
let seen=[]
target='https://www.delish.com/test'
global.fetch=async (url,opt)=>{
 seen.push(url);assert.equal(opt.redirect,'manual');assert(!opt.headers.Authorization)
 if(url.endsWith('/test'))return fixture([{'@type':'ImageObject',contentUrl:'https://hips.hearstapps.com/example.png'}])
 return new Response(png,{headers:{'Content-Type':'image/png'}})
}
const withPhoto=await(await request()).json()
assert.equal(withPhoto.photo.kind,'source')
assert.equal(withPhoto.photo.credit,'www.delish.com')
assert.equal(withPhoto.photo.link,target)
assert(withPhoto.photo.data.startsWith('data:image/png;base64,'))
assert.equal(seen.length,2)
for(const bad of ['http://hips.hearstapps.com/test.png','https://127.0.0.1/test.png','https://example.invalid/test.png','https://hips.hearstapps.com@evil.example/test.png']){
 seen=[];global.fetch=async url=>{seen.push(url);return fixture(bad)}
 assert(!(await(await request()).json()).photo);assert.equal(seen.length,1)
}
for(const image of [()=>Response.redirect('https://evil.example/'),()=>new Response('not image',{headers:{'Content-Type':'image/png'}}),()=>new Response(new Uint8Array(450001),{headers:{'Content-Type':'image/png'}})]){
 global.fetch=async url=>url.endsWith('/test')?fixture('https://hips.hearstapps.com/example.png'):image()
 assert(!(await(await request()).json()).photo)
}
const photoReq=(phrase='Example drink',key=env.IMPORT_KEY)=>worker.fetch(new Request('https://example.workers.dev/photo',{method:'POST',body:phrase,headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+key}}),env)
let license='CC BY 4.0',referenceCalls=0
global.fetch=async(url,opt)=>{
 referenceCalls++;assert.equal(opt.redirect,'manual');assert(!opt.headers.Authorization)
 if(url.startsWith('https://commons.wikimedia.org/w/api.php?')){
  const u=new URL(url);assert.equal(u.searchParams.get('gsrsearch'),'Example drink')
  return Response.json({query:{pages:[{imageinfo:[{thumburl:'https://upload.wikimedia.org/example.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:Example.png',extmetadata:{Artist:{value:'Example creator'},LicenseShortName:{value:license},LicenseUrl:{value:'https://creativecommons.org/licenses/by/4.0/'}}}]}]}})
 }
 assert.equal(url,'https://upload.wikimedia.org/example.png')
 return new Response(png,{headers:{'Content-Type':'image/png'}})
}
assert.equal((await photoReq('Example drink','bad')).status,401)
assert.equal((await photoReq('X'.repeat(101))).status,400)
assert.equal(referenceCalls,0)
let reference=(await(await photoReq()).json()).photo
assert.equal(reference.kind,'reference');assert.equal(reference.credit,'Example creator');assert.equal(reference.license,'CC BY 4.0')
assert.equal(referenceCalls,2)
license='All rights reserved'
assert.equal((await(await photoReq()).json()).photo,null)
assert.equal(referenceCalls,3)
console.log('Photo import and opt-in reference lookup: authentication, safe hosts, license, size limits, redirects and fallbacks passed')
target='https://www.saltandlavender.com/example/'
global.fetch=async()=>page('<h1>Example</h1><li class="wprm-recipe-ingredient"><span>1</span> cup rice</li><li class="wprm-recipe-ingredient">Kosher salt</li><div class="wprm-recipe-instruction-text">Season.</div>')
const imported=await (await request()).json()
assert.deepEqual(imported.recipeIngredient,['1 cup rice','Kosher salt'])
assert.deepEqual(imported.recipeInstructions,['Season.'])
let searches=0
global.fetch=async(url,opt)=>{
 assert(!opt.headers.Authorization)
 if(url.startsWith('https://upload.wikimedia.org/'))return new Response(png,{headers:{'Content-Type':'image/png'}})
 const params=new URL(url).searchParams
 assert.equal(params.get('gsrlimit'),'10')
 if(++searches===1)return Response.json({query:{pages:[]}})
 assert.equal(params.get('gsrsearch'),'Example filetype:bitmap')
 return Response.json({query:{pages:[{},{},{},{imageinfo:[{url:'https://upload.wikimedia.org/drink.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:Drink.png',extmetadata:{Artist:{value:'Photographer'},LicenseShortName:{value:'CC BY-SA 2.5'},LicenseUrl:{value:'//creativecommons.org/licenses/by-sa/2.5/'}}}]}]}})
}
assert.equal((await(await photoReq('Example cocktail')).json()).photo.credit,'Photographer')
console.log('Additional publisher, card markup, cocktail fallback and attribution passed')
target='https://tastesbetterfromscratch.com/creamy-tomato-and-spinach-tortellini-soup/'
global.fetch=async url=>{
 assert.equal(url,target)
 return page('<script type="application/ld+json">'+JSON.stringify({'@graph':[{'@type':'Recipe',name:'Creamy Tortellini Soup',recipeYield:['4'],totalTime:'PT25M',recipeIngredient:['½ teaspoon dried basil','Salt, to taste'],recipeInstructions:[{text:'Season.'}]}]})+'</script>')
}
const soup=await (await request()).json()
assert.equal(soup.sourceUrl,target);assert.equal(soup.recipeYield,'4');assert.equal(soup.recipeIngredient.length,2)
for(const [name,file,author] of [['Sazerac','SazeracCocktail.jpg','Gtandersson'],['Aviation','Aviation_(8711278074).jpg','Adrian Scottow'],['Gimlet','A_Gimlet_cocktail_(Isla_Holbox).jpg','Bruno Rijsman']]){
 global.fetch=async(url,opts)=>{
  assert.equal(new URL(url).hostname,'thumb.wikimedia.org')
  assert(url.endsWith(file));assert(!opts.headers.Authorization)
  return new Response(png,{headers:{'Content-Type':'image/png'}})
 }
 for(const q of [name,name+' cocktail']){
  const pic=(await(await photoReq(q)).json()).photo
  assert.equal(pic.credit,author);assert(pic.link.endsWith(file));assert(pic.licenseLink.startsWith('https://creativecommons.org/'))
 }
}
console.log('Publisher and exact cocktail references passed')
async function choices(phrase){
 const res=await worker.fetch(new Request('https://example.workers.dev/photo?choices=4',{method:'POST',body:phrase,headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+env.IMPORT_KEY}}),env)
 assert.equal(res.status,200)
 return (await res.json()).photos
}
let images=0
global.fetch=async(url,options)=>{
 assert(!options.headers.Authorization)
 if(url.startsWith('https://commons.wikimedia.org/w/api.php?')){
  return Response.json({query:{pages:Array.from({length:8},(_,i)=>({index:i,imageinfo:[{thumburl:'https://thumb.wikimedia.org/'+i+'.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:'+i+'.png',extmetadata:{Artist:{value:'Creator '+i},LicenseShortName:{value:i===0?'Unknown':'CC0'}}}]}))}})
 }
 images++
 return new Response(Uint8Array.from([...png,images]),{headers:{'Content-Type':'image/png'}})
}
const list=await choices('Example dish')
assert.equal(images,4);assert.equal(list.length,4);assert.equal(list[0].credit,'Creator 1')
const drinks=await choices('Gimlet cocktail')
assert.equal(drinks.length,4);assert.equal(drinks[0].credit,'Bruno Rijsman')
global.fetch=async url=>url.startsWith('https://thumb.wikimedia.org/')?new Response(png,{headers:{'Content-Type':'image/png'}}):new Response(null,{status:503})
assert.equal((await choices('Aviation')).length,1)
console.log('Four licensed choices, featured cocktail plus alternatives and partial results passed')
