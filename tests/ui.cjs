const vm=require('vm'),fs=require('fs'),assert=require('assert')
let els={},storage=new Map([['mk-host','https://test.example.workers.dev'],['mk-key','a'.repeat(32)]])
const ctx={TextEncoder,AbortSignal,assert,crypto:require('crypto').webcrypto,structuredClone,console,confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample()
 assert(!aiOn())
 let sent=0
 fetch=async(url,o)=>{
 if(url.endsWith('ask')){sent++;assert(!JSON.parse(o.body).preferences)}
 return {ok:true,json:async()=>({state:{on:true,count:1,held:0,spent:250000,limit:4e9},answer:'test answer'})}
 }
 await controlAI('enable')
 assert(aiOn())
 assert.equal($('aiEnable').disabled,true);assert($('aiEnable').textContent.includes('enabled'))
 assert($('annual').innerHTML.includes('$0.00025'))
 $('aiText').value='dinner'
 await sendAI()
 assert.equal($('aiReply').textContent,'test answer')
 fetch=async()=>{throw Error('offline')}
 await controlAI('disable')
 assert(!aiOn())
 assert($('aiNotice').textContent.includes('Retry'))
 assert.equal(sent,1)
 console.log('AI UI checks passed')
})()`,ctx)
