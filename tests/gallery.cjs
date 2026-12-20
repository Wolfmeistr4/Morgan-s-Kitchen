const vm=require('vm'),fs=require('fs'),assert=require('assert')
const storage=new Map(),els={}
const ctx={TextEncoder,AbortSignal,URL,assert,crypto:require('crypto').webcrypto,structuredClone,console,alert:m=>{throw Error(m)},confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
;(async()=>{
 state=sample();write=async()=>{};render=()=>{}
 const pics=Array.from({length:6},(_,i)=>({kind:'reference',data:'data:image/png;base64,iVBORw0KGgo'+i,credit:'Artist '+i,license:'CC0',licenseLink:'',link:'https://commons.wikimedia.org/wiki/File:'+i+'.png'}))
 for(const id of ['recipePhotoEditor','mixPhotoEditor','ideaPhotoEditor']){
  const el=$(id),parts={},btn={closest:()=>el}
  Object.assign(el,{id,closest:()=>null,querySelector:k=>parts[k]??={}})
  discovered={draft:{photo:pics[0]}}
  initPhotoEditor(id,pics[0])
  showChoices(el,'Example',[null,pics[0],pics[1],pics[1],...pics])
  assert.equal(el.choices.length,4)
  assert.equal(editorPhoto(id),pics[0])
  assert.equal(parts['.photoChoices'].innerHTML.match(/Use this photo/g).length,4)
  discardReference(btn);assert.equal(editorPhoto(id),pics[0]);assert(parts['.photoChoices'].hidden)
  showChoices(el,'Example',pics);acceptReference(btn,2)
  assert.equal(editorPhoto(id),pics[3]);assert.equal(el.choices.length,0)
  assert.equal(discovered.draft.photo,id==='ideaPhotoEditor'?pics[3]:pics[0])
  showChoices(el,'Example',[]);assert.equal(editorPhoto(id),pics[3])
 }
 const el=$('ideaPhotoEditor'),parts={},button={closest:()=>el}
 Object.assign(el,{id:'ideaPhotoEditor',isConnected:true,closest:()=>null,querySelector:k=>parts[k]??={}})
 discovered={kind:'cocktail',draft:{name:'Gimlet',photo:null}}
 localStorage.setItem('mk-host','https://demo.example.workers.dev');localStorage.setItem('mk-key','x'.repeat(32))
 initPhotoEditor('ideaPhotoEditor',null)
 const calls=[]
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({photos:[pics[1]]})}}
 for(const source of ['all','openverse','commons','liquor']){
  parts['.photoSource']={value:source}
  globalThis.prompt=(message,suggestion)=>{assert(suggestion==='Gimlet cocktail');assert(message.includes(source==='commons'?'Wikimedia Commons':source==='liquor'?'Liquor.com':'Openverse'));return 'Confirmed phrase'}
  await findReferencePhoto(button)
  const call=calls.at(-1)
  assert.equal(call.options.body,'Confirmed phrase')
  assert.equal(call.url,'https://demo.example.workers.dev/'+(source==='commons'?'photo':'photos')+'?choices=4&source='+source+(source==='all'?'&kind=cocktail':''))
  assert.equal(call.options.credentials,'omit')
  assert.equal(el.choices.length,1)
 }
 showChoices(el,"page",[{...pics[2],kind:"source",license:""}],true);assert.equal(el.choices.length,1);discardReference(button)
 const publisher={...pics[4],credit:'Liquor.com · Test Photographer',license:'',link:'https://www.liquor.com/recipes/gimlet/'}
 const bad={...publisher,link:'https://evil.example/recipes/gimlet/'}
 showChoices(el,'Gimlet',[bad,publisher,pics[1]])
 assert.equal(el.choices.length,2);assert.equal(el.choices[0].link,publisher.link)
 assert(photoFigure({name:'Gimlet',photo:publisher}).includes('rights not verified'))
 acceptReference(button,0);assert.equal(discovered.draft.photo.link,publisher.link)
 globalThis.prompt=()=>null
 const count=calls.length;await findReferencePhoto(button);assert.equal(calls.length,count)
 globalThis.Image=class {
  set src(data){this.naturalWidth=[100,960,300][Number(data.slice(-1))];this.naturalHeight=700}
  async decode(){if(this.naturalWidth===300)throw Error('invalid image')}
 }
 const ranked=await rankReferencePhotos(pics.slice(0,3))
 assert.equal(ranked.length,2);assert.equal(ranked[0],pics[1])
 const copy=creditedPaste('https://www.allrecipes.com/recipe/123/chicken/?utm_source=test#card')
 assert.equal(copy.kind,'pasted');assert.equal(copy.url,'https://www.allrecipes.com/recipe/123/chicken/')
 assert(sourceHTML({source:copy}).includes('User-provided copy'))
 let target
 globalThis.window={open:(url,mode,flags)=>{target=url;assert(flags.includes('noreferrer'))}}
 searchAllrecipes();assert(!target)
 globalThis.prompt=()=> 'salt & pepper'
 searchAllrecipes();assert.equal(target,'https://www.allrecipes.com/search?q=salt%20%26%20pepper')
 console.log('Meal, bar and discovery photo selection, duplicate filtering, cancellation, source-specific consent and request routing passed')
})()`,ctx)
