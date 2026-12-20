import assert from 'node:assert/strict'
import worker from '../worker/import.mjs'
const env={APP_ORIGIN:'https://app.example',IMPORT_KEY:'x'.repeat(32)}
const req=async(source='all',key=env.IMPORT_KEY)=>worker.fetch(new Request('https://example.workers.dev/photos?choices=4&source='+source,{method:'POST',body:'Gimlet cocktail',headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+key}}),env)
const uid=i=>'12345678-1234-1234-1234-'+String(i).padStart(12,'0')
const item=(i,overrides={})=>({id:uid(i),source:'flickr',provider:'flickr',creator:'Photographer '+i,title:'Gimlet '+i,license:'by',license_version:'2.0',license_url:'https://creativecommons.org/licenses/by/2.0/',url:'https://live.staticflickr.com/1/'+i+'.jpg',...overrides})
const image=i=>new Response(Uint8Array.from([137,80,78,71,13,10,26,10,i]),{headers:{'Content-Type':'image/png'}})
let seen=[],mode='both'
const payload=()=>[item(1,{license:'by-nd'}),item(2,{id:'../../secret'}),item(3,{creator:''}),item(4,{license_url:'https://evil.example/'}),item(5,{source:'wikimedia'}),item(6,{mature:true}),item(7),item(8,{source:'smithsonian',provider:'smithsonian',license:'cc0',license_url:'https://creativecommons.org/publicdomain/zero/1.0/'}),item(9),item(10)]
global.fetch=async(url,opts)=>{
 seen.push(url);assert.equal(opts.redirect,'manual');assert(!opts.headers.Authorization);assert(!url.includes(env.IMPORT_KEY))
 const u=new URL(url)
 if(u.hostname==='commons.wikimedia.org'){
  if(mode==='noCommons'||mode==='neither')return new Response(null,{status:503})
  return Response.json({query:{pages:[10,11,12].map(i=>({imageinfo:[{thumburl:'https://thumb.wikimedia.org/'+i+'.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:'+i+'.png',extmetadata:{Artist:{value:'Common '+i},LicenseShortName:{value:'CC0'}}}]}))}})
 }
 if(u.hostname==='thumb.wikimedia.org'){
  if(mode==='noCommons'||mode==='neither')return new Response(null,{status:503})
  return image(Number(u.pathname.match(/\d+(?=\.png$)/)?.[0])||99)
 }
 if(u.hostname==='api.openverse.org'&&u.pathname==='/v1/images/'){
  assert.equal(u.searchParams.get('q'),'Gimlet cocktail')
  assert.equal(u.searchParams.get('excluded_source'),'wikimedia')
  assert.equal(u.searchParams.get('license'),'by,by-sa,cc0,pdm')
  assert.equal(u.searchParams.get('mature'),'false')
  if(mode==='noOpenverse'||mode==='neither')return new Response(null,{status:429})
  if(mode==='bad')return Response.json({results:[item(12,{url:'https://evil.example/'}),item(13,{url:'https://live.staticflickr.com@evil.example/'}),item(14,{url:'https://live.staticflickr.com:444/x'}),item(15,{url:'http://live.staticflickr.com/x'})]})
  if(mode==='fallback')return Response.json({results:[item(16)]})
  return Response.json({results:payload()})
 }
 if(u.hostname==='api.openverse.org'){
  assert(/^\/v1\/images\/[0-9a-f-]{36}\/thumb\/$/.test(u.pathname))
  if(mode==='bad'||mode==='fallback')return Response.redirect('https://evil.example/')
  const i=Number(u.pathname.split('/')[3].slice(-2));assert(i>=7)
  return image(i)
 }
 if(u.hostname==='live.staticflickr.com'&&mode==='fallback')return image(16)
 assert.fail('Unexpected outbound '+url)
}
const pictures=async(source)=>{const r=await req(source);assert.equal(r.status,200);return (await r.json()).photos}
assert.equal((await req('all','bad')).status,401);assert.equal((await req('unsupported')).status,400);assert.equal(seen.length,0)
let list=await pictures('all')
assert.equal(list.length,4);assert(list[0].link.includes('wikimedia'));assert(list[1].credit.includes('Photographer 7 · Flickr via Openverse'));assert(list[3].credit.includes('smithsonian'));assert.equal(list[1].licenseLink,'https://creativecommons.org/licenses/by/2.0/')
assert.equal(list[1].link,'https://openverse.org/image/'+uid(7))
seen=[];list=await pictures('openverse');assert.equal(list.length,4);assert(seen.every(s=>s.startsWith('https://api.openverse.org/')));assert.equal(seen.length,5)
seen=[];list=await pictures('commons');assert.equal(list.length,4);assert(seen.every(s=>s.includes('wikimedia.org')))
mode='noOpenverse';assert.equal((await pictures('all')).length,4)
mode='noCommons';assert.equal((await pictures('all')).length,4)
mode='neither';assert.equal((await req()).status,502)
mode='bad';seen=[];assert.deepEqual(await pictures('openverse'),[]);assert(seen.every(u=>u.startsWith('https://api.openverse.org/')))
mode='fallback';seen=[];list=await pictures('openverse');assert.equal(list.length,1);assert(seen.some(u=>u.startsWith('https://live.staticflickr.com/')))
console.log('Mixed sources, source isolation, licensed results, attribution, provider outages, anonymous requests and unsafe URL rejection passed')
