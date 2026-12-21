'use strict'
const {setTimeout:sleep}=require('node:timers/promises')
const {createRoom,initial}=require('./room')
const views=require('./views')
const config=require('../event.sample.json')
const room=createRoom(config)

function database(cfg,bucket){
 async function rpc(args){
  const response=await fetch(cfg.url+'/rest/v1/rpc/workshop',{
   method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},
   body:JSON.stringify({secret:cfg.secret,bucket,...args}),signal:AbortSignal.timeout(6000)
  })
  if(!response.ok)throw Error('Database '+response.status)
  return response.json()
 }
 // Cache only immutable snapshots. The database serializes writes across Vercel instances.
 let snapshot,read,readAt=0
 async function refresh(heartbeat){
  const prev=snapshot
  const row=await rpc({known:prev?.rev??-1,heartbeat})
  if(row.rev===-1){
   await rpc({known:-1,draft:initial(config)})
   return refresh(heartbeat)
  }
  const state=row.body||prev?.state
  if(state?.rev!==row.rev)throw Error('State mismatch')
  const prefix=state.generation?state.generation+':':''
  const active=prefix?row.active.filter(id=>id.startsWith(prefix)).map(id=>id.slice(prefix.length)):row.active
  const value={state,active}
  if(!snapshot||row.rev>=snapshot.state.rev)snapshot=value
  return value
 }
 function load(heartbeat,cached){
  if(cached&&!heartbeat&&snapshot&&Date.now()-readAt<350)return snapshot
  if(heartbeat)return refresh(heartbeat)
  if(!read)read=refresh().then(v=>{readAt=Date.now();return v}).finally(()=>{read=null})
  return read
 }
 async function save(draft){
  const known=draft.rev++
  return (await rpc({known,draft})).saved
 }
 async function update(change,heartbeat,cache=false){
  for(let attempt=0;attempt<40;attempt++){
   const row=await load(heartbeat,cache&&!change&&!attempt)
   const draft=structuredClone(row.state)
   if(!draft.openVersion){
    room.upgrade(draft)
    for(const p of draft.players)p.guest??=(p.member??p.id)>=config.roster.length
    draft.openVersion=1
    await save(draft)
    continue
   }
   if(room.tick(draft,Date.now())){
    await save(draft)
    continue
   }
   if(!change)return row
   const result=change(draft)
   if(await save(draft))return {state:draft,result}
   await sleep(20+Math.random()*Math.min(500,50*attempt))
  }
  throw Error('Busy')
 }
 return {update}
}
function resetRoom(s){
 const fresh=initial(config)
 fresh.openVersion=1
 fresh.rev=s.rev
 fresh.generation=s.rev+1
 fresh.epoch=s.epoch+1
 for(const key of Object.keys(s))delete s[key]
 Object.assign(s,fresh)
}
function presenter(origin){
 return views(room,[origin+'/m'],origin+'/screen')
}
module.exports={room,database,presenter,resetRoom}
