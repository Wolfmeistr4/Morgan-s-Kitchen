function suite(fetch){
function linesOf(x){
 if(Array.isArray(x))return x.flatMap(linesOf)
 if(typeof x==='string')return x.split(/\n+/).map(s=>s.trim()).filter(Boolean)
 return x?linesOf(x.itemListElement||x.text||x.name||''):[]
}
function recipeText(s){
 const symbols={amp:'&',nbsp:' ',quot:'"',apos:"'",frac12:'½',frac14:'¼',frac34:'¾',ndash:'–',rsquo:'’'}
 return String(s??'').replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&(#x[\da-f]+|#\d+|[a-z0-9]+);/gi,(token,k)=>{
  if(k[0]!=='#')return Object.hasOwn(symbols,k.toLowerCase())?symbols[k.toLowerCase()]:token
  const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1))
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):token
 }).replace(/[ \t]+/g,' ').trim()
}
function webData(html){
 const nodes=[],ids=new Map()
 for(const m of html.matchAll(/<script\b[^>]*(?:application\/ld\+json|__NEXT_DATA__)[^>]*>([\s\S]*?)<\/script\s*>/gi)){
  const raw=m[1].trim().replace(/^<!--|-->$/g,'').trim().replace(/;$/,'')
  try{nodes.push(JSON.parse(raw))}catch{try{nodes.push(JSON.parse(raw.replace(/&quot;/gi,'"')))}catch{}}
 }
 const candidates=[]
 for(let j=0;j<nodes.length&&j<30000;j++){
  const n=nodes[j]
  if(!n||typeof n!=='object')continue
  if(typeof n['@id']==='string'&&Object.keys(n).length>1)ids.set(n['@id'],n)
  if([n['@type']].flat().some(t=>/(^|[/#:])Recipe$/i.test(String(t)))||n.recipeInstructions&&n.recipeIngredient)candidates.push(n)
  for(const child of Object.values(n))if(child&&typeof child==='object'&&nodes.length<30000)nodes.push(child)
 }
 let remaining=4000
 function unpack(value,depth=0){
  if(--remaining<0)throw Error("Recipe too complex")
  if(depth>12)return []
  if(Array.isArray(value))return value.flatMap(x=>unpack(x,depth+1))
  if(typeof value==='string')return linesOf(recipeText(value))
  if(!value||typeof value!=='object')return []
  const n=ids.get(value['@id'])||value
  return unpack(n.itemListElement||n.item||n.text||n['@value']||n.name,depth+1)
 }
 for(const r of candidates){
  const recipeIngredient=unpack(r.recipeIngredient||r.ingredients),recipeInstructions=unpack(r.recipeInstructions||r.instructions)
  if(!recipeIngredient.length||!recipeInstructions.length)continue
  const mins=t=>{const m=String(t||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/i);return m?60*Number(m[1]||0)+Number(m[2]||0):0}
  const duration=mins(r.prepTime)+mins(r.cookTime)
  return {...r,name:recipeText(r.name),recipeIngredient,recipeInstructions,recipeYield:[r.recipeYield||r.yield].flat()[0],totalTime:r.totalTime||(duration?'PT'+duration+'M':'')}
 }
 throw Error('No readable recipe found.')
}
function copiedData(text){
 text=text.replace(/^(ingredients|instructions|directions|method|preparation)\s*:\s*(?=\S)/gim,'$1\n').replace(/\r/g,'')
 let lines=linesOf(text.replaceAll('\u00a0',' ')).map(l=>l.replace(/^[#•▢☐✓*▪▣□◻\s]+/,'').trim()).filter(Boolean)
 let a=-1,b=-1
 for(let j=0;j<lines.length;j++){
 if(/^((?:recipe )?ingredients(?: list| needed| for .{1,65})?|what you need|you will need|what you(?:'|’)ll need)\s*:?$/i.test(lines[j]))a=j
 if(a>=0&&/^(instructions|directions|method|preparation|steps|how to make it|recipe directions|cooking instructions|recipe instructions|procedure|how to prepare|directions for preparation)\s*:?$/i.test(lines[j])){b=j;break}
 }
 if(a<0||b<0)throw Error('Paste the recipe card with its ingredient and direction headings on separate lines.')
 let tail=lines.slice(b+1),end=tail.findIndex(l=>/^(see how we calculate|notes|nutrition|readers also read|i made it|recipe notes|rate it|email me|did you|last step:|more recipes|related recipes|leave a|recipe tips|storage tips|tried this|save this recipe|print recipe|share this|made this|comments|tips and variations|tips & tricks)\b/i.test(l)||/^last step:$/i.test(l))
 let meta=lines.slice(0,b).join(' ')
 let time=meta.match(/\btotal(?: time)?\s*:?\s*(?:(\d+)\s*h(?:ours?|rs?)?\b\s*(?:and\s*)?)?(?:(\d+)\s*m(?:in(?:ute)?s?)?\b)?/ig)?.filter(x=>/\d/.test(x)).pop()||''
 let h=time.match(/(\d+)\s*h/i),m=time.match(/(\d+)\s*m/i)
 let range='(\\d+(?:\\s*(?:to|[-–—])\\s*\\d+)?)'
 let y=meta.match(new RegExp('(?:serves|servings|yields?|makes)\\s*:?\\s*'+range,'i'))?.[1]||meta.match(new RegExp(range+'\\s+servings?\\b','i'))?.[1]
 let ingredients=lines.slice(a+1,b)
 let nut=ingredients.findIndex(l=>/^nutrition information/i.test(l))
 if(nut>=0){
 let finish=ingredients.findIndex((l,i)=>i>nut&&/^powered by/i.test(l))
 if(finish>=0)ingredients.splice(nut,finish-nut+1)
 }
 let extras=ingredients.findIndex(l=>/^(video|add to google favorites|cook mode|topping combinations:)\b/i.test(l)||/^topping combinations:$/i.test(l))
 if(extras>=0)ingredients=ingredients.slice(0,extras)
 ingredients=ingredients.filter(l=>!/^((US Customary|Cups|Metric|[123]x)\s*)+$/i.test(l)&&! /^(optional toppings|for serving|for the .+ variation)$/i.test(l)&&!/^servings?\s*:?\s*\d|^image:|^iframe|^[-* ]+$|:$/i.test(l))
 let stepLines=tail.slice(0,end<0?undefined:end).filter(l=>!/^step\s*\d+$|^image\b|^iframe|^photo:|^\*|\| Sally/i.test(l))
 return {name:a&&lines[0].length<110?lines[0]:'',recipeYield:y,totalTime:h||m?'PT'+(h?.[1]||0)+'H'+(m?.[1]||0)+'M':'',recipeIngredient:ingredients,recipeInstructions:stepLines}
}
function cardMarkup(html){
 // Read common recipe card markup without executing HTML or loading page resources.
 const clean=t=>t.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&frac12;|&#189;/gi,'½').replace(/&frac14;|&#188;/gi,'¼').replace(/&frac34;|&#190;/gi,'¾').replace(/\s+/g,' ').trim()
 const ingredients=[],steps=[]
 for(const m of html.matchAll(/<(li|p|span|div)\b([^>]*(?:itemprop=["']recipe(?:Ingredient|Instructions)["']|class=["'][^"']*\b(?:wprm-recipe-ingredient|wprm-recipe-instruction-text|tasty-recipes-ingredient|tasty-recipes-instruction|recipe-ingredient|recipe-step|recipe-instruction|mv-create-ingredients-list-item|mv-create-instructions-list-item|ingredient-item|instruction-step)(?=["'\s]))[^>]*)>([\s\S]*?)<\/\1\s*>/gi)){
  const value=clean(m[3])
  if(value)(/ingredient/i.test(m[2])?ingredients:steps).push(value)
 }
 if(ingredients.length&&steps.length)return {name:clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||''),recipeIngredient:ingredients,recipeInstructions:steps}
}
function readPage(html){
 try{return webData(html)}catch{
 html=html.replace(/<(script|style|noscript|svg|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
 const card=cardMarkup(html)
 const photo=html.match(/<meta\b[^>]*(?:property|name)=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1]
 if(card){
  const text=recipeText(html.replace(/<\/?(?:li|h[1-6]|br|p|div|tr)\b[^>]*>/gi,'\n'))
  try{const hints=copiedData(text);card.recipeYield=hints.recipeYield;card.totalTime=hints.totalTime}catch{}
  return {...card,image:photo}
 }
 let plain=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/?(?:li|h[1-6]|br|p|div|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&frac12;/gi,'½')
 let data=copiedData(recipeText(plain));data.image=photo
 let title=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
 if(title)data.name=recipeText(title)
 return data
 }
}

// Production uses the deployed Workers edge for resolved-IP enforcement.
// Never run this network importer as a Node proxy or with local workerd.
function allowed(raw,base){
 if(typeof raw!=='string'||raw.length>2048||/[\\\x00-\x1f]/.test(raw))throw Error()
 const u=new URL(raw,base),host=u.hostname,labels=host.split('.')
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.href.length>2048||
    host.length>253||labels.length<2||labels.some(l=>!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)$/.test(l))||
    !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels.at(-1))||
    /(?:^|\.)(?:localhost|internal|local|lan|home|arpa|test|example|invalid|onion|corp|intranet|workers\.dev|example\.(?:com|net|org))$/.test(host))throw Error()
 u.search='';u.hash=''
 return u
}
async function load(url,{signal=AbortSignal.timeout(11000),hostCheck=()=>true}={}){
 for(let i=0;i<4;i++){
  if(!hostCheck(url))throw Error("Unexpected publisher")
  const r=await fetch(url.href,{redirect:'manual',signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'text/html, application/xhtml+xml, application/ld+json'}})
  if([301,302,303,307,308].includes(r.status)&&r.headers.get('location')){
   await r.body?.cancel()
   url=allowed(r.headers.get('location'),url); continue
  }
  const type=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()
  if(!r.ok||!r.body||!['text/html','application/xhtml+xml','application/ld+json'].includes(type)||Number(r.headers.get('content-length'))>3000000){await r.body?.cancel();throw Error()}
  const reader=r.body.getReader(), decoder=new TextDecoder()
  let bytes=0,html=''
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   if((bytes+=value.length)>3000000){await reader.cancel();throw Error()}
   html+=decoder.decode(value,{stream:true})
  }
  html+=decoder.decode()
  if(type==='application/ld+json')html='<script type="application/ld+json">'+html.replaceAll('<','\\u003c')+'</script>'
  return {html,url}
 }
 throw Error()
}
function extract(html){
 const r=readPage(html)
 const clean=s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#(?:39|039);/g,"'").replace(/&quot;/g,'"').trim()
 const list=x=>linesOf(x).map(clean).filter(Boolean)
 const data={name:clean(r.name),recipeIngredient:list(r.recipeIngredient),recipeInstructions:list(r.recipeInstructions),tool:list(r.tool),recipeCategory:clean(r.recipeCategory),recipeYield:clean([r.recipeYield].flat()[0]),totalTime:clean(r.totalTime)}
 if(!data.recipeIngredient.length||!data.recipeInstructions.length||data.recipeIngredient.length>150||data.recipeInstructions.length>150||JSON.stringify(data).length>64000)throw Error()
 const image=imageCandidate(r.image);if(image)data.imageCandidate=image
 return data
}
// Permit the recipe origin, its www alias and known image CDNs only.
const imageHosts=new Set(['imagesvc.meredithcorp.io','www.allrecipes.com','www.simplyrecipes.com','www.seriouseats.com','www.foodnetwork.com','food.fnr.sndimg.com','images.immediate.co.uk','www.bbcgoodfood.com','hips.hearstapps.com','www.delish.com','www.budgetbytes.com','www.recipetineats.com','www.inspiredtaste.net','www.joyfoodsunshine.com','www.loveandlemons.com','www.natashaskitchen.com','www.sallysbakingaddiction.com','www.skinnytaste.com','www.spendwithpennies.com','www.cookieandkate.com','www.liquor.com'])
function imageAddress(raw,base,commons=false){
 if(typeof raw!=='string'||raw.length>2048)throw Error('Invalid image URL')
 const u=new URL(raw,base)
 const host=u.hostname.toLowerCase()
 if(u.protocol!=='https:'||u.username||u.password||u.port||!(commons?['upload.wikimedia.org','thumb.wikimedia.org'].includes(host):(base&&host.replace(/^www\./,'')===new URL(base).hostname.replace(/^www\./,''))||imageHosts.has(host)))throw Error('Unsupported image host')
 u.hash='';return u
}
function imageCandidate(value){
 if(typeof value==='string')return value
 if(Array.isArray(value))return value.map(imageCandidate).find(Boolean)
 if(value&&typeof value==='object')return imageCandidate(value.contentUrl||value.url||value['@id'])
 return ''
}
function photoMagic(bytes,mime){
 return mime==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255||
 mime==='image/png'&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)||
 mime==='image/webp'&&[82,73,70,70].every((x,i)=>bytes[i]===x)&&[87,69,66,80].every((x,i)=>bytes[i+8]===x)
}
async function imageData(url,{commons=false,signal=AbortSignal.timeout(2600)}={}){
 const max=450000
 if(commons)url=imageAddress(url.href||url,undefined,true)
 else if(!(url instanceof URL))throw Error('Expected validated source image')
 const r=await fetch(url.href,{redirect:'manual',signal,headers:{Accept:'image/jpeg, image/png, image/webp','User-Agent':'MorgansKitchen/1.5.0 (https://github.com/Wolfmeistr4/Morgan-s-Kitchen; personal recipe photo importer)'}})
 if(!r.ok||!r.body)throw Error('Image unavailable')
 const mime=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()
 if(!['image/jpeg','image/png','image/webp'].includes(mime)||Number(r.headers.get('content-length'))>max){await r.body.cancel();throw Error('Unsupported or oversized image')}
 const reader=r.body.getReader(),chunks=[];let n=0
 while(true){const {done,value}=await reader.read();if(done)break;if((n+=value.length)>max){await reader.cancel();throw Error('Oversized image')}chunks.push(value)}
 const bytes=new Uint8Array(n);let offset=0
 for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 if(!photoMagic(bytes,mime))throw Error('Not a supported image')
 let binary='';for(let i=0;i<n;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return 'data:'+mime+';base64,'+btoa(binary)
}
async function sourcePhoto(raw,base){
 try{
  const source=allowed(imageAddress(raw,base).href)
  const data=await imageData(source)
  const page=new URL(base)
  return {kind:'source',data,credit:page.hostname,license:'',link:page.href,licenseLink:''}
 }catch{return null}
}

// Deliberate, bounded reference search. No kitchen state, ratings, notes or credentials
// are sent to photo providers. Only the query typed/confirmed by the user reaches search services.
// Curated Commons thumbnail, file page and license for exact drink names.
const drinkPhotos=new Map([
 ['sazerac',['fc','SazeracCocktail.jpg',960,'Gtandersson','CC BY 4.0','by/4.0']],
 ['aviation',['fb','Aviation_(8711278074).jpg',960,'Adrian Scottow','CC BY-SA 2.0','by-sa/2.0']],
 ['gimlet',['fd','A_Gimlet_cocktail_(Isla_Holbox).jpg',960,'Bruno Rijsman','CC BY-SA 2.0','by-sa/2.0']]
])
async function commonsPhotos(query,limit,signal,page){
 const photos=[]
 const add=p=>{
  const key=url=>new URL(url).href.replace(/ /g,'_')
  if(p&&photos.length<limit&&!photos.some(old=>old.data===p.data||key(old.link)===key(p.link)))photos.push(p)
 }
 const first=page===1&&await featuredPhoto(query,signal)
 if(first)add(first)
 if(photos.length===limit)return photos
 try{
  await searchPhotos(query,signal,false,photos,limit,add,page)
  if(!photos.length&&/\s+cocktail$/i.test(query)&&!signal.aborted)await searchPhotos(query,signal,true,photos,limit,add,page)
 }catch(e){if(!photos.length)throw e}
 return photos
}
// Openverse searches many openly licensed collections, including Flickr. Use a
// fixed anonymous API and fixed thumbnail endpoint, never arbitrary result hosts.
async function openversePhotos(query,limit,signal,notices,page){
 const search=new URL('https://api.openverse.org/v1/images/')
 for(const [k,v] of Object.entries({q:query,page,page_size:'10',excluded_source:'wikimedia',license:'by,by-sa,cc0,pdm',mature:'false'}))search.searchParams.set(k,v)
 const response=await fetch(search.href,{redirect:'manual',signal,headers:{Accept:'application/json','User-Agent':'MorgansKitchen/1.5.0 (https://github.com/Wolfmeistr4/Morgan-s-Kitchen; personal recipe reference lookup)'}})
 if(response.status===429)throw Error("rate limit")
 const payload=await boundedPhotoJSON(response)
 if(!Array.isArray(payload.results))throw Error('Search unavailable')
 const photos=[];let downloads=0
 for(const item of payload.results.slice(0,10)){
  if(signal.aborted||photos.length>=limit||downloads>=4)break
  if(!item||typeof item.id!=='string'||!(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item.id)))continue
  if([item.source,item.provider].some(v=>String(v).toLowerCase()==='wikimedia')||item.mature===true)continue
  const code=String(item.license||'').toLowerCase(),version=String(item.license_version||'')
  const credit=String(item.creator||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,140)
  const title=String(item.title||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,70)
  let license,licenseLink
  if(['by','by-sa'].includes(code)&&/^(?:[1-4]\.0|2\.5)$/.test(version)&&credit){
   license='CC '+code.toUpperCase()+' '+version
   licenseLink='https://creativecommons.org/licenses/'+code+'/'+version+'/'
  }else if(code==='cc0'){license='CC0';licenseLink='https://creativecommons.org/publicdomain/zero/1.0/'}
  else if(code==='pdm'){license='Public domain';licenseLink='https://creativecommons.org/publicdomain/mark/1.0/'}
  else continue
  if(item.license_url){
   try{
    const u=new URL(String(item.license_url).replace(/^http:/,'https:'))
    // Preserve jurisdiction-specific Creative Commons terms when available.
    if(u.protocol!=='https:'||u.hostname!=='creativecommons.org'||u.username||u.password||u.port||!(u.pathname+'/' ).startsWith(new URL(licenseLink).pathname))continue
    u.search='';u.hash='';licenseLink=u.href
   }catch{continue}
  }
  const source=String(item.source||item.provider||'').replace(/[^a-z0-9 _-]/gi,'').slice(0,50)
  const label=source.toLowerCase()==='flickr'?'Flickr':source||'Openverse'
  const link='https://openverse.org/image/'+item.id
  if(photos.some(p=>p.link===link))continue
  downloads++
  try{
   let data
   // Prefer the provider's fixed, compressed thumbnail API. A direct Flickr
   // image is a bounded fallback; redirects and every other host are rejected.
   try{data=await imageData(new URL('https://api.openverse.org/v1/images/'+item.id+'/thumb/'),{signal})}
   catch{
    const u=new URL(item.url)
    if(u.protocol!=='https:'||u.username||u.password||u.port||!(/^(?:live|farm[0-9]+)\.staticflickr\.com$/.test(u.hostname))||label!=='Flickr')continue
    u.search='';u.hash=''
    // Ask Flickr for the 500px rendition when a full original is too large.
    u.pathname=u.pathname.replace(/^(\/\d+\/\d+_[a-f0-9]+)(?:_[a-z])?\.jpg$/i,'$1.jpg')
    data=await imageData(u,{signal})
   }
   if(!photos.some(p=>p.data===data))photos.push({kind:'reference',data,credit:[title,credit,label+(label==='Openverse'?'':' via Openverse')].filter(Boolean).join(' · '),license,link,licenseLink})
  }catch{continue}
 }
 if(!photos.length)notices.push(downloads?'Openverse previews could not be loaded.':'Openverse found no eligible matches.')
 return photos
}
async function boundedPhotoJSON(response){
 if(!response.ok||!response.body||Number(response.headers.get('content-length'))>300000)throw Error('Reference lookup unavailable')
 const reader=response.body.getReader(),decoder=new TextDecoder();let bytes=0,text=''
 while(true){const {done,value}=await reader.read();if(done)break;if((bytes+=value.length)>300000){await reader.cancel();throw Error('Response too large')}text+=decoder.decode(value,{stream:true})}
 return JSON.parse(text+decoder.decode())
}
// Try the actual Liquor.com recipe page before generic cocktail image search.
// Only a normalized, user-confirmed cocktail name is used. Publisher images
// are not represented as Creative Commons licensed; source attribution travels
// with the image and the original recipe provenance is unchanged.
const liquorHost=u=>['www.liquor.com','liquor.com'].includes(u.hostname)
const liquorPage=u=>liquorHost(u)&&(/^\/recipes\/[a-z0-9-]+\/?$/.test(u.pathname)||/^\/[a-z0-9-]+-\d+\/?$/.test(u.pathname))
function cocktailSlug(value){
 return String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+(?:cocktail(?: recipe)?|recipe)$/,'').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
}
const drinkPaths=new Map([["Siesta", "siesta-cocktail-recipe-7484126"], ["Deadbeat Daiquiri", "recipes/deadbeat-daiquiri/"], ["Dorchester", "dorchester-cocktail-recipe-5209797"], ["Viking Vacation", "recipes/viking-vacation/"], ["Rum Cannonball", "recipes/rum-cannonball/"], ["Kiwi Bird", "recipes/kiwi-bird/"], ["Painkiller", "recipes/painkiller/"], ["Tequila Honey Bee", "recipes/tequila-honey-bee/"], ["Jungle Bird", "recipes/jungle-bird/"], ["Italian Bird", "recipes/italian-bird/"], ["Lincoln Club Cooler", "lincoln-club-cooler-cocktail-recipe-5112486"], ["Mezcal Paloma", "mezcal-paloma-cocktail-recipe-7484747"], ["Ranch Water", "ranch-water-cocktail-recipe-5496343"], ["Cucumber Gimlet", "cucumber-gimlet-cocktail-recipe-5176290"], ["José Wallbanger", "jose-wallbanger-cocktail-recipe-5077535"], ["Smoky Limeade", "recipes/smoky-limeade/"], ["Gold Rush", "recipes/gold-rush/"], ["Paper Plane", "recipes/the-paper-plane/"], ["Penicillin", "recipes/penicillin/"], ["Midnight Special", "recipes/midnight-special/"]].map(([name,path])=>[cocktailSlug(name),path]))
async function liquorPhoto(query,signal){
 const slug=cocktailSlug(query)
 if(!slug||slug.length>80)return null
 try{
  const {html,url}=await load(new URL('https://www.liquor.com/'+(drinkPaths.get(slug)||'recipes/'+slug+'/')),{signal,hostCheck:liquorPage})
  let recipe={}
  try{recipe=readPage(html)}catch{}
  const heading=recipeText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1])
  if(cocktailSlug(recipe.name||heading)!==slug)return null
  const images=[recipe.image].flat().filter(Boolean)
  // Social metadata may be present even when the recipe card is rendered by scripts.
  for(const [tag] of html.matchAll(/<meta\b[^>]*>/gi)){
   if(!/\b(?:name|property)\s*=\s*["'](?:og:image(?::secure_url)?|twitter:image)["']/i.test(tag))continue
   const src=tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1]
   if(src)images.push(recipeText(src))
  }
  for(const [tag] of html.matchAll(/<img\b[^>]*>/gi)){
   const alt=tag.match(/\balt=["']([^"']+)["']/i)?.[1]
   if(!alt||!cocktailSlug(alt).includes(slug))continue
   const src=tag.match(/\b(?:data-src|src)=["']([^"']+)["']/i)?.[1]
   if(src)images.push(recipeText(src))
  }
  const candidates=images,seen=new Set()
  let attempts=0
  for(const candidate of candidates){
   if(signal.aborted||attempts>=3)break
   try{
    const u=allowed(imageAddress(imageCandidate(candidate),url).href)
    if(!liquorHost(u)&&u.hostname!=='imagesvc.meredithcorp.io')continue
    if(seen.has(u.href))continue
    seen.add(u.href);attempts++
    const data=await imageData(u,{signal})
    const author=recipeText(candidate?.creditText||candidate?.creator?.name||'').slice(0,190)
    return {kind:'reference',data,credit:'Liquor.com'+(author?' · '+author:''),license:'',link:url.href,licenseLink:''}
   }catch{continue}
  }
 }catch{}
 return null
}
// Exact publisher match only. Never use a similar variation as the requested drink.
function photoVersions(recipe,html,url){
 const originals=[recipe.image].flat().map(imageCandidate).filter(Boolean)
 const candidates=new Map()
 function add(raw,width=0){
  try{
   const u=allowed(imageAddress(raw,url).href)
   if(u.hostname!==url.hostname||!u.pathname.startsWith('/wp-content/uploads/'))return
   const size=u.pathname.match(/-(\d+)x(\d+)\.[a-z]+$/i)
   const w=width||Number(size?.[1])||800
   candidates.set(u.href,{u,score:Math.abs(w-960)+(w<500?1600:0)})
  }catch{}
 }
 const stem=s=>s.replace(/(?:-\d+x\d+)?\.(?:jpg|jpeg|webp|png)(?:\?.*)?$/i,'')
 for(const raw of originals)add(raw)
 const roots=new Set([...candidates.keys()].map(stem))
 for(const [,set] of html.matchAll(/\bsrcset=["']([^"']{1,4096})["']/gi)){
  for(const item of set.split(',')){
   const m=item.trim().match(/^(https:\/\/\S+)\s+(\d+)w$/)
   if(m&&roots.has(stem(m[1])))add(m[1],Number(m[2]))
  }
 }
 return [...candidates.values()].sort((a,b)=>a.score-b.score).slice(0,3).map(x=>x.u)
}
async function publisherPhoto(query,signal,meal=false){
 const slug=cocktailSlug(query)
 if(!slug||slug.length>80)return null
 const host=meal?'brianlagerstrom.com':'www.acouplecooks.com'
 const key=value=>cocktailSlug(value).replace(/^how-to-make-a-/,'').replace(/^(?:classic|best|the-best)-/,'').replace(/^gin-gimlet$/,'gimlet')
 for(const suffix of (meal?['recipes/'+slug]:key(slug)==='gimlet'?['gin-gimlet-cocktail']:[slug,slug+'-cocktail'])){
  if(signal.aborted)break
  try{
   const {html,url}=await load(new URL('https://'+host+'/'+suffix+'/'),{signal,hostCheck:u=>u.hostname===host&&(meal?/^\/recipes\/[a-z0-9-]+\/?$/:/^\/[a-z0-9-]+\/?$/).test(u.pathname)})
   const recipe=readPage(html)
   if(key(recipe.name)!==key(query))continue
   for(const u of photoVersions(recipe,html,url)){
    try{
     const data=await imageData(u,{signal})
     return {kind:'reference',data,credit:meal?'Brian Lagerstrom':'A Couple Cooks',license:'',link:url.href,licenseLink:''}
    }catch{}
   }
  }catch{}
 }
 return null
}
async function referencePhotos(query,limit,source,cocktail=false,notices=[],page=1,meal=false){
 let publisher=source==='liquor'?await liquorPhoto(query,AbortSignal.timeout(4000)):null
 if(page===1&&!publisher&&source==='liquor')notices.push('Liquor.com could not supply a matching photo.')
 if(source==='liquor')return publisher?[publisher]:[]

 const signal=AbortSignal.timeout(9000)
 if(source==='commons')return commonsPhotos(query,limit,signal,page)
 const alternate=page===1&&source==='all'&&(cocktail||meal)?publisherPhoto(query,signal,meal):Promise.resolve(null)
 if(source==='couple'){
  const photo=await publisherPhoto(query,signal)
  return photo?[photo]:[]
 }
 const openverse=()=>openversePhotos(query,limit,signal,notices,page).catch(e=>{
  notices.push(e.message==='rate limit'?'Openverse is rate-limited. Try again later.':'Openverse search is unavailable.')
  if(source==='openverse')return []
  throw e
 })
 if(source==='openverse')return openverse()
 const results=await Promise.allSettled([commonsPhotos(query,limit,signal,page),openverse(),alternate])
 const fallback=results.pop()
 if(!publisher)publisher=fallback.value
 if(results.every(r=>r.status==='rejected')&&!publisher)throw Error('Photo services unavailable')
 const [commons,other]=results.map(r=>r.status==='fulfilled'?r.value:[])
 const photos=publisher?[publisher]:[]
 // Alternate collections so the default gallery offers genuine variety.
 for(let i=0;i<Math.max(commons.length,other.length)&&photos.length<limit;i++){
  for(const p of [commons[i],other[i]])if(p&&photos.length<limit&&!photos.some(old=>old.data===p.data||old.link===p.link))photos.push(p)
 }
 return photos
}
async function featuredPhoto(query,signal){

 const match=drinkPhotos.get(query.toLowerCase().replace(/\s+cocktail$/,''))
 if(match){
  const [dir,file,width,credit,license,terms]=match
  try{
   const data=await imageData('https://thumb.wikimedia.org/wikipedia/commons/thumb/'+dir[0]+'/'+dir+'/'+file+'/'+width+'px-'+file,{commons:true,signal:AbortSignal.any([signal,AbortSignal.timeout(2500)])})
   return {kind:'reference',data,credit,license,link:'https://commons.wikimedia.org/wiki/File:'+file,licenseLink:'https://creativecommons.org/licenses/'+terms+'/'}
  }catch{ /* Continue with licensed Commons search. */ }
 }
}
async function searchPhotos(query,signal,alternate,photos,limit,add,page){
 const search=new URL('https://commons.wikimedia.org/w/api.php')
 for(const [k,v] of Object.entries({action:'query',generator:'search',gsrsearch:query,gsrnamespace:'6',gsrlimit:'10',gsrwhat:'text',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'960',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|AttributionRequired',format:'json',formatversion:'2'}))search.searchParams.set(k,v)
 if(page>1)search.searchParams.set("gsroffset",String((page-1)*10))
 if(alternate)search.searchParams.set("gsrsearch",query.replace(/\s+cocktail$/i,"")+" filetype:bitmap")
 const response=await fetch(search.href,{redirect:'manual',signal,headers:{Accept:'application/json','User-Agent':'MorgansKitchen/1.5.0 (https://github.com/Wolfmeistr4/Morgan-s-Kitchen; personal recipe reference lookup)'}})
 const payload=await boundedPhotoJSON(response);if(payload.error)throw Error("Search unavailable")
 const pages=payload.query?.pages||[]
 const strip=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,250)
 let downloads=0
 for(const page of pages.sort((a,b)=>(a.index||0)-(b.index||0))){
  const info=page.imageinfo?.[0],meta=info?.extmetadata||{},license=strip(meta.LicenseShortName?.value)
  if(!info?.thumburl&&!info?.url||!info.descriptionurl||!(/^(CC BY(?:-SA)? (?:[1-4]\.0|2\.5)|CC0|Public domain)$/i.test(license)))continue
  const credit=strip(meta.Artist?.value)
  if(!credit&&/^CC BY/i.test(license))continue
  let link,licenseLink=''
  try{
   link=new URL(info.descriptionurl)
   if(link.protocol!=='https:'||link.hostname!=='commons.wikimedia.org'||link.username||link.password||link.port)continue
   if(meta.LicenseUrl?.value){
    const u=new URL(meta.LicenseUrl.value.replace(/^http:/,'https:'),'https://creativecommons.org/')
    if(u.protocol==='https:'&&u.hostname==='creativecommons.org'&&!u.username&&!u.password&&!u.port)licenseLink=u.href
   }
   if(/^CC BY/i.test(license)&&!licenseLink)continue
   if(++downloads>4)break
   const data=await imageData(imageAddress(info.thumburl||info.url,undefined,true),{commons:true,signal})
   add({kind:'reference',data,credit:credit||'Wikimedia Commons',license,link:link.href,licenseLink})
   if(photos.length>=limit||signal.aborted)break
  }catch{continue}
 }

}

const publishers={meal:['brianlagerstrom.com','tastesbetterfromscratch.com','www.budgetbytes.com','www.loveandlemons.com','www.acouplecooks.com','www.spendwithpennies.com'],cocktail:['www.acouplecooks.com','www.moodymixologist.com','www.gastronomblog.com']}
async function searchPublishers(kind,phrase){
 const hosts=publishers[kind],signal=AbortSignal.timeout(5500)
 const answers=await Promise.allSettled(hosts.map(async host=>{
  const u=new URL('https://'+host+'/wp-json/wp/v2/posts')
  u.search=new URLSearchParams({search:phrase,per_page:'6',_fields:'title,link'})
  const rows=await boundedPhotoJSON(await fetch(u.href,{signal,redirect:'manual',headers:{Accept:'application/json'}}))
  if(!Array.isArray(rows))throw Error()
  return rows.slice(0,6).flatMap(row=>{
   try{
    const page=allowed(row.link),title=recipeText(row.title.rendered).slice(0,160)
    if(/(?:^|[-/])(?:gifts?|gift-guide|kitchen-gear|equipment|roundup)(?:[-/]|$)/.test(page.pathname))return []
    if(host==='brianlagerstrom.com'&&!/^\/recipes\/[a-z0-9-]+\/?$/i.test(page.pathname))return []
    return page.hostname===host&&page.pathname!=='/'&&title?[{title,url:page.href}]:[]
   }catch{return []}
  }).sort((a,b)=>Number(b.title.toLowerCase().includes(phrase.toLowerCase()))-Number(a.title.toLowerCase().includes(phrase.toLowerCase())))
 }))
 const hits=[],unavailable=[]
 answers.forEach((a,i)=>{if(a.status==='rejected')unavailable.push(hosts[i])})
 for(let i=0;i<6;i++)for(const a of answers)if(a.value?.[i])hits.push(a.value[i])
 return {hits,unavailable}
}

// Preview only.
async function recipes(kind,phrase){
 const {hits,unavailable}=await searchPublishers(kind,phrase)
 const result=[]
 for(const host of publishers[kind]){
  const rows=hits.filter(x=>new URL(x.url).hostname===host)
  const row={host,search:unavailable.includes(host)?'unavailable':'ok',matches:rows.length}
  result.push(row)
  if(!rows.length)continue
  row.stage='download'
  try{
   const {html}=await load(new URL(rows[0].url),{signal:AbortSignal.timeout(5000),hostCheck:u=>u.hostname===host})
   row.stage='parse'
   const recipe=extract(html)
   row.ingredients=recipe.recipeIngredient.length
   row.steps=recipe.recipeInstructions.length
   row.stage='verified'
  }catch{}
 }
 return result
}
const signal=()=>AbortSignal.timeout(10000)
const cases=new Map([
 ['/piccata',async()=>({credit:(await referencePhotos('Chicken Piccata',1,'all',false,[],1,true))[0]?.credit||null})],
 ['/brian',async()=>{
 const {hits}=await searchPublishers('meal','chicken')
 return Promise.all(hits.filter(h=>new URL(h.url).hostname==='brianlagerstrom.com').slice(0,3).map(async h=>{
 const u=new URL(h.url)
 try{const {html}=await load(u);const recipe=extract(html);return [u.pathname,recipe.recipeYield,recipe.recipeIngredient.length,recipe.recipeInstructions.length]}catch{return [u.pathname,'unreadable']}
 }))}],
 ['/meal',()=>recipes('meal','chicken')],
 ['/cocktail',()=>recipes('cocktail','gin')],
 ['/openverse',async()=>({photos:(await openversePhotos('Aviation cocktail',2,signal(),[],1)).length})],
 ['/commons',async()=>({photos:(await commonsPhotos('Aviation cocktail',2,signal(),1)).length})],
 ...['aviation','sazerac','gimlet'].map(name=>['/'+name,async()=>({credit:(await referencePhotos(name,1,'all',true))[0]?.credit||null})])
])
return cases
}
const cases=suite(globalThis.fetch)
const recent=new Map()
export default {async fetch(request){
 const {pathname,search}=new URL(request.url)
 if(request.method!=='GET'||search||(!cases.has(pathname)&&pathname!=='/'))return new Response(null,{status:404})
 if(pathname==='/')return Response.json({preview:'kitchen-search-07',checks:[...cases.keys()]})
 let entry=recent.get(pathname)
 if(!entry||Date.now()-entry.time>900000){
  const trace=[]
  const run=suite(async (url,opts)=>{
   const item={host:new URL(url).host};if(new URL(url).pathname.includes('/uploads/'))item.variant=new URL(url).pathname.split('/').pop().slice(-55)
   trace.push(item)
   const r=await globalThis.fetch(url,opts)
   Object.assign(item,{status:r.status,type:r.headers.get('content-type'),size:r.headers.get('content-length')})
   return r
  })
  entry={time:Date.now(),value:run.get(pathname)().catch(()=>({status:'unavailable'})).then(result=>({result,trace}))}
  recent.set(pathname,entry)
 }
 return Response.json({check:pathname,time:entry.time,result:await entry.value})
}}
