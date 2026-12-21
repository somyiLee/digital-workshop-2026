'use strict'
const {setTimeout:sleep}=require('node:timers/promises')
const {createRoom,initial}=require('./room')
const views=require('./views')
// Live questions stay in the deployment environment. Practice uses the sample deck.
const sample=require('../event.sample.json')
const config={
 ...sample,
 who:process.env.WORKSHOP_WHO?JSON.parse(process.env.WORKSHOP_WHO):sample.who,
 tmi:process.env.WORKSHOP_TMI?JSON.parse(process.env.WORKSHOP_TMI):[]
}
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
   if(draft.attendanceVersion!==2){
    room.upgrade(draft)
    await save(draft)
    continue
   }
   if(['P03T','P03'].includes(draft.id)&&!room.map[draft.id]?.steps[draft.step]){
    // A saved room may have been paused on a question removed from the new deck.
    Object.assign(draft,{id:'P03S',step:0,until:0,left:0,epoch:draft.epoch+1})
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
 // Separate, private rows keep all image bytes out of live snapshots and SSE.
 const photoKey=i=>bucket+'-who-'+i
 const readPhoto=i=>rpc({bucket:photoKey(i),known:-1})
 async function writePhoto(i,file){
  const {rev}=await readPhoto(i)
  const result=await rpc({bucket:photoKey(i),known:rev,draft:file||{empty:true}})
  if(!result.saved)throw Error('Photo changed')
  await update(s=>{
   s.photoSlots??={}
   if(file)s.photoSlots[i]=true
   else delete s.photoSlots[i]
  })
 }
 return {update,readPhoto,writePhoto}
}
function resetRoom(s){
 const fresh=initial(config)
 if(s.photoSlots)fresh.photoSlots=s.photoSlots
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
