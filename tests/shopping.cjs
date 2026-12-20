const vm=require('vm'),fs=require('fs'),assert=require('assert')
let els={},storage=new Map([['mk-host','https://test.example.workers.dev'],['mk-key','a'.repeat(32)]])
const ctx={TextEncoder,AbortSignal,assert,crypto:require('crypto').webcrypto,structuredClone,console,confirm:()=>true,document:{querySelectorAll:()=>[],getElementById:id=>els[id]??={}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
vm.runInNewContext(fs.readFileSync('app.js','utf8').split('(async()=>{try{db=')[0]+`
state=sample()
const original=JSON.stringify(state.inventory)
for(const quick of [true,false]){
 for(const name of ['Paper towels','Batteries',state.inventory[0].name,'Gin']){
  const row={id:uid(),name,shoppingOnly:true,qty:2,unit:'each'}
  state.manual.push(row)
  assert.equal(aisle(row),'Shopping only')
  assert(valid(backupState()))
  receive(state,row,2,'',quick)
  assert(!listRows().some(i=>i.id===row.id))
  assert(checkedItems().some(i=>i.id===row.id))
  assert.equal(JSON.stringify(state.inventory),original)
  undoReceipt(state,row.id)
  assert(listRows().some(i=>i.id===row.id&&i.shoppingOnly))
  assert.equal(JSON.stringify(state.inventory),original)
 }
}
const old={id:uid(),name:'Regular item',qty:2,unit:'each'}
state.manual.push(old);receive(state,old,2,'',true)
assert(state.inventory.some(x=>x.name===old.name))
assert(valid(backupState()))
console.log('Shopping-only purchases, undo, backup, collisions and regular restock passed')
`,ctx)
