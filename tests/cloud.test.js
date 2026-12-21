'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
test('cloud sessions, extra seats and host-only reset with stale session recovery',async t=>{
 const request=global.fetch
 let state
 process.env.WORKSHOP_CONFIG=JSON.stringify({secret:'test',url:'mock'})
 t.mock.method(global,'fetch',async(url,opts)=>{
  assert.equal(url,'mock/rest/v1/rpc/workshop')
  const {known,draft}=JSON.parse(opts.body)
  if(draft){
   assert.equal(known,state?.rev??-1)
   state=draft
   return Response.json({saved:true})
  }
  return Response.json({rev:state?.rev??-1,body:state,active:[]})
 })
 const server=http.createServer(require('../api/index'))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();server.closeAllConnections()})
 const host='127.0.0.1:'+server.address().port
 const post=(path,body,cookie='')=>request('http://'+host+path,{method:'POST',headers:{origin:'https://'+host,'content-type':'application/json',cookie},body:JSON.stringify(body)})
 async function session(role,name){
  const r=await post('/session',{role,name})
  assert.equal(r.status,200)
  return r.headers.get('set-cookie').split(';')[0]
 }
 const h=await session('H'),s=await session('S')
 let m
 for(let i=0;i<24;i++)m=await session('M','user'+i)
 assert.equal(state.players.length,24)
 const reset={type:'reset',confirm:true,epoch:state.epoch}
 assert.equal((await post('/action',{...reset,role:'S'},s)).status,403)
 assert.equal((await post('/action',{...reset,role:'H',confirm:false},h)).status,403)
 assert.equal((await post('/action',{...reset,role:'H'},h)).status,200)
 assert.equal(state.id,'IN')
 assert.equal(state.players.filter(p=>p.token).length,0)
 assert.equal((await post('/session',{role:'M'},m)).status,401)
 for(const [role,cookie] of [['H',h],['S',s],['M',m]]){
  const r=await request('http://'+host+'/events?role='+role,{headers:{cookie}})
  assert.match(await r.text(),/"reset":true/)
 }
 await session('H')
 await session('S')
 await session('M','user0')
})
