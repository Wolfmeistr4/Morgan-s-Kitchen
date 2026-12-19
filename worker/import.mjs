function linesOf(x){
 if(Array.isArray(x))return x.flatMap(linesOf)
 if(typeof x==='string')return x.split(/\n+/).map(s=>s.trim()).filter(Boolean)
 return x?linesOf(x.itemListElement||x.text||x.name||''):[]
}
function webData(html){
 for(let m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)){
 let nodes
 try{nodes=[JSON.parse(m[1])]}catch{continue}
 while(nodes.length){
 let n=nodes.pop()
 if(!n||typeof n!=='object')continue
 if([n['@type']].flat().some(t=>/(^|[/#])Recipe$/i.test(String(t)))&&n.recipeIngredient&&n.recipeInstructions)return n
 for(let child of Object.values(n))if(child&&typeof child==='object')nodes.push(child)
 }}
 throw Error('No readable recipe found. Paste the recipe text instead.')
}
function copiedData(text){
 let lines=linesOf(text.replaceAll('\u00a0',' ')).map(l=>l.replace(/^[#•▢☐✓*▪▣□◻\s]+/,'').trim()).filter(Boolean)
 let a=-1,b=-1
 for(let j=0;j<lines.length;j++){
 if(/^(ingredients(?: list)?|you will need|what you(?:'|’)ll need)\s*:?$/i.test(lines[j]))a=j
 if(a>=0&&/^(instructions|directions|method|preparation|steps|how to make it)\s*:?$/i.test(lines[j])){b=j;break}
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
function readPage(html){
 try{return webData(html)}catch{
 let plain=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/?(?:li|h[1-6]|br|p|div|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&frac12;/gi,'½')
 let data=copiedData(plain)
 let title=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
 if(title)data.name=title.replace(/<[^>]+>/g,'').trim()
 return data
 }
}

const sites=new Set(('budgetbytes.com cookieandkate.com delish.com inspiredtaste.net joyfoodsunshine.com loveandlemons.com natashaskitchen.com recipetineats.com sallysbakingaddiction.com skinnytaste.com spendwithpennies.com allrecipes.com simplyrecipes.com seriouseats.com foodnetwork.com bbcgoodfood.com').split(' '))
function allowed(raw,base){
 const u=new URL(raw,base)
 if(u.protocol!=='https:'||u.port||u.username||u.password||!sites.has(u.hostname.replace(/^www\./,'')))throw Error()
 u.search='';u.hash=''
 return u
}
async function load(url){
 const signal=AbortSignal.timeout(11000)
 for(let i=0;i<4;i++){
  const r=await fetch(url.href,{redirect:'manual',signal,headers:{Accept:'text/html'}})
  if([301,302,303,307,308].includes(r.status)&&r.headers.get('location')){
   await r.body?.cancel()
   url=allowed(r.headers.get('location'),url); continue
  }
  if(!r.ok||!/^text\/html\b/i.test(r.headers.get('content-type')||''))throw Error()
  const reader=r.body.getReader(), decoder=new TextDecoder()
  let bytes=0,html=''
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   if((bytes+=value.length)>3000000){await reader.cancel();throw Error()}
   html+=decoder.decode(value,{stream:true})
  }
  return html+decoder.decode()
 }
 throw Error()
}
function extract(html){
 const r=readPage(html)
 const clean=s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#(?:39|039);/g,"'").replace(/&quot;/g,'"').trim()
 const list=x=>linesOf(x).map(clean).filter(Boolean)
 const data={name:clean(r.name),recipeIngredient:list(r.recipeIngredient),recipeInstructions:list(r.recipeInstructions),tool:list(r.tool),recipeCategory:clean(r.recipeCategory),recipeYield:clean([r.recipeYield].flat()[0]),totalTime:clean(r.totalTime)}
 if(!data.recipeIngredient.length||!data.recipeInstructions.length||data.recipeIngredient.length>150||data.recipeInstructions.length>150||JSON.stringify(data).length>64000)throw Error()
 return data
}
export default {
 async fetch(req,env){
  if(req.method==='GET' && new URL(req.url).pathname==='/health'){
   const ready=Boolean(env.APP_ORIGIN && env.IMPORT_KEY?.length>=32)
   return Response.json({version:'1.2.4',ready},{headers:{'Cache-Control':'no-store'}})
  }
  const origin=req.headers.get('Origin')
  if(!origin||origin!==env.APP_ORIGIN||new URL(req.url).pathname!=='/import')return new Response(null,{status:403})
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, X-Recipe-URL','Cache-Control':'no-store','Vary':'Origin'}
  const reply=(status,data={})=>Response.json(data,{status,headers})
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(req.method!=='POST')return reply(405)
  if(!env.IMPORT_KEY||env.IMPORT_KEY.length<32||req.headers.get('Authorization')!=='Bearer '+env.IMPORT_KEY)return reply(401)
  const raw=req.headers.get('X-Recipe-URL')
  if(!raw||raw.length>2048)return reply(400)
  let url
  try{url=allowed(raw)}catch{return reply(422)}
  try{return reply(200,extract(await load(url)))}catch{return reply(502)}
 }
}
