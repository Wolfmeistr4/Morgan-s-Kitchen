import assert from 'node:assert/strict'
import worker,{Budget} from '../worker/import.mjs'
let saved, queue=Promise.resolve(), calls=0
const env={IMPORT_KEY:'a'.repeat(32),APP_ORIGIN:'https://example.org',OPENAI_PROVIDER_ID:'provider',OPENAI_SERVICE_ACCOUNT_ID:'account',OPENAI_IDENTITY:{getToken:async()=> 'assertion-'+(++issued)}}
const instance=new Budget({
 storage:{get:()=>structuredClone(saved),put:(_,s)=>{saved=structuredClone(s)}},
 blockConcurrencyWhile(fn){return queue=queue.then(fn)}
},env)
env.BUDGET={get:()=>instance,idFromName:x=>x}
const run=async(action,body='question',key=env.IMPORT_KEY)=>{
 const res=await worker.fetch(new Request('https://test/ai/'+action,{method:'POST',body,headers:{Origin:env.APP_ORIGIN,Authorization:'Bearer '+key}}),env)
 return res.ok?res.json():res.status
}
const valid=new Set()
let issued=0,mode='ok',exchanges=0
const dispatch=async(url,opt)=>{
 if(url==='https://auth.openai.com/oauth/token'){
  exchanges++
  const b=JSON.parse(opt.body)
  assert.equal(b.identity_provider_id,'provider')
  assert.equal(b.service_account_id,'account')
  assert.equal(b.subject_token,'assertion-'+exchanges)
  assert.equal(opt.redirect,'manual')
  if(mode==='reject')return new Response('sensitive',{status:403})
  if(mode==='interrupt')await run('disable')
  valid.add('Bearer secret-'+exchanges)
  return Response.json({access_token:'secret-'+exchanges,token_type:'Bearer',expires_at:Math.floor(Date.now()/1000)+(mode==='expired'?-5:290)})
 }
 assert(valid.delete(opt.headers.Authorization))
 calls++
 assert.equal(saved.held>=4500000,true)
 assert.equal(JSON.parse(opt.body).store,false)
 assert.equal(JSON.parse(opt.body).model,'gpt-6-luna')
 assert.equal(JSON.parse(opt.body).reasoning.effort,'none')
 assert.equal(opt.redirect,'manual')
 assert.equal(url,'https://api.openai.com/v1/responses')
 return Response.json({usage:{input_tokens:200,output_tokens:100},output:[{content:[{type:'output_text',text:'ok'}]}]})
}
global.fetch=dispatch
assert.equal(await run('enable','','bad'),401)
assert.equal(issued,0)
const verified=await run('verify')
assert(verified.verified && !verified.state.end && !JSON.stringify(verified).includes('secret'))
assert.equal(calls,0)
mode='reject'
assert.ok((await run('enable')).error)
assert.equal(saved,undefined)
mode='ok'
assert.ok((await run('ask')).error)
assert.equal((await run('enable')).state.on,true)
const end=saved.end
for(mode of ['reject','expired','interrupt']){
 const result=await run('ask')
 assert(result.error && !JSON.stringify(result).includes('sensitive'))
 assert.equal(saved.held,0)
 assert.equal(saved.count,0)
}
assert.equal(saved.on,false)
mode='ok'
await run('enable')
assert.equal(issued,exchanges)
assert.equal(calls,0)
assert.equal(await run('ask','🍳'.repeat(3000)),400)
assert.equal((await run('ask')).answer,'ok')
assert.equal(saved.spent,75000)
assert.equal(saved.held,0)
assert(!JSON.stringify(saved).includes('question'))
await run('disable')
assert.ok((await run('ask')).error)
env.DISABLE_AI='true'
assert.ok((await run('enable')).error)
delete env.DISABLE_AI
await run('enable')
assert.equal(saved.end,end)
assert.equal(calls,1)
saved.spent=4e9-4500000
await Promise.all([run('ask'),run('ask'),run('ask')])
assert.equal(calls,2)
saved.spent=0
global.fetch=async(url,opt)=>{if(url.includes('auth.openai.com'))return dispatch(url,opt);throw Error()}
assert.ok((await run('ask')).error)
assert.equal(saved.held,4500000)
saved.end=Date.now()-1
assert.ok((await run('enable')).error)
assert.ok((await run('ask')).error)
assert.equal(saved.held,4500000)
console.log('AI Worker checks passed')
saved.end=Date.now()+360000
saved.on=true
exchanges=issued
const budgetBefore=saved.held
for(const stage of ['token','model']){
 const urls=[]
 global.fetch=async(url,opt)=>{
  urls.push(url)
  assert.equal(opt.redirect,'manual')
  if(stage==='model'&&url==='https://auth.openai.com/oauth/token')return dispatch(url,opt)
  return Response.redirect('https://redirect.invalid/',307)
 }
 const result=await run(stage==='token'?'verify':'ask')
 assert.match(result.error,/redirect/i)
 assert.deepEqual(urls,stage==='token'?['https://auth.openai.com/oauth/token']:['https://auth.openai.com/oauth/token','https://api.openai.com/v1/responses'])
 if(stage==='token')assert.equal(saved.held,budgetBefore)
 exchanges=issued
}
console.log('Both redirect tests passed')
for(const status of [400,401,403,404,422,429,503]){
 exchanges=issued
 const before=saved.held
 global.fetch=async(url,opt)=>url.includes('auth.openai.com')?dispatch(url,opt):Response.json({error:{message:'private',code:'insufficient_quota'}},{status})
 const r=await run('ask')
 assert.ok(r.error.includes(String(status))&&!r.error.includes('private'))
 assert.equal(saved.held,before+(status===503?4500000:0))
}
console.log('HTTP and reservation tests passed')
for(const [reads,writes,cost] of [[0,0,70000],[100,60,62500],[0,200,75000],[100,undefined,63500]]){
 const before={...saved}
 exchanges=issued
 global.fetch=async(url,opt)=>url.includes('auth.openai.com')?dispatch(url,opt):Response.json({usage:{input_tokens:200,output_tokens:100,input_tokens_details:{cached_tokens:reads,cache_write_tokens:writes}},output:[{content:[{type:'output_text',text:'ok'}]}]})
 assert.equal((await run('ask')).answer,'ok')
 assert.equal(saved.spent-before.spent,cost)
 assert.equal(saved.held,before.held)
}
console.log('Luna usage tests passed')

const recipe={name:'Example cup',why:'Uses stock',minutes:5,servings:1,tags:[],equipment:[],ingredients:[{name:'Example juice',qty:2,unit:'fl oz'}],steps:['Stir.'],garnish:''}
const request=JSON.stringify({discover:'cocktail',question:'Something new',onHandOnly:true})
saved={on:true,end:Date.now()+365*86400000,count:4,spent:1000,held:4500000}
for(const [status,answer,success] of [['completed',JSON.stringify(recipe),true],['incomplete',JSON.stringify(recipe),false],['completed','not JSON',false],['completed',JSON.stringify({...recipe,ingredients:[{name:'Example juice',unit:'cup',qty:2}]}),false]]){
 exchanges=issued
 const old={...saved}
 global.fetch=async(url,opt)=>{
  if(url.includes('auth.openai.com'))return dispatch(url,opt)
  const body=JSON.parse(opt.body)
  assert.equal(body.max_output_tokens,750)
  assert.equal(body.text.format.type,'json_schema')
  assert.equal(body.text.format.strict,true)
  assert(body.instructions.includes('Return only the required JSON'))
  assert(!body.instructions.includes('Answer in plain text'))
  assert.equal(saved.pending,1)
  return Response.json({status,usage:{input_tokens:200,output_tokens:100},output:[{content:[{type:'output_text',text:answer}]}]})
 }
 const r=await run('ask',request)
 assert.equal(!!r.answer,success)
 assert.equal(saved.legacy,4)
 assert.equal(saved.pending,0)
 assert.equal(saved.count,old.count+1)
 assert.equal(saved.held,old.held)
 assert.equal(saved.spent,old.spent+75000)
 assert.equal(saved.count,saved.legacy+saved.success+saved.failed+saved.pending)
}
assert.equal(saved.success,1)
assert.equal(saved.failed,3)
console.log('Discovery structured contract, incomplete/invalid output, count migration and holds passed')
// Preferred-published discovery adds URL leads to the same bounded model request.
exchanges=issued
global.fetch=async(url,opt)=>{
 if(url.includes('auth.openai.com'))return dispatch(url,opt)
 const body=JSON.parse(opt.body)
 assert.equal(body.max_output_tokens,750)
 assert(body.text.format.schema.required.includes('sourceCandidates'))
 assert(body.instructions.includes('unverified leads'))
 return Response.json({status:'completed',usage:{input_tokens:200,output_tokens:120},output:[{content:[{type:'output_text',text:JSON.stringify({...recipe,sourceCandidates:['https://www.liquor.com/example']})}]}]})
}
const preferred=await run('ask',JSON.stringify({discover:'cocktail',question:'Something new',preferPublished:true}))
assert.equal(JSON.parse(preferred.answer).sourceCandidates.length,1)
console.log('Published URL lead contract stays within the same model request and token cap')
