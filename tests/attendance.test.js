'use strict'
const test=require('node:test')
const {launch}=require('../server/main')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ws-attendees-'))
const start=()=>launch({port:0,dbPath:path.join(dir,'live.db')})
test('HTTP attendance and bingo roles persist across a SQLite restart',async()=>{
 let app=await start()
 async function post(route,role,body,cookie=''){
  const res=await fetch(app.origin+route,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({role,...body})})
  const payload=await res.json()
  return {status:res.status,session:res.headers.get('set-cookie')?.split(';')[0],payload}
 }
 async function state(role,session){
  const r=await fetch(app.origin+'/events?role='+role,{headers:{cookie:session}})
  assert.equal(r.status,200)
  const reader=r.body.getReader(),dec=new TextDecoder()
  let str=''
  try{
   while(!str.split('data: ')[1]?.includes('\n\n'))str+=dec.decode((await reader.read()).value,{stream:true})
   return JSON.parse(str.split('data: ')[1].split('\n')[0])
  }finally{await reader.cancel()}
 }
 try{
  const host=(await post('/session','H',{})).session
  const screen=(await post('/session','S',{})).session
  const sessions=await Promise.all(Array.from({length:17},(_,i)=>post('/session','M',{name:'샘'+i}).then(r=>r.session)))
  const action=async(actor,epoch,fields,expected=200)=>{
   const response=await post('/action',actor==='H'?'H':'M',{epoch,...fields},actor==='H'?host:sessions[actor])
   assert.equal(response.status,expected,response.payload.error)
  }
  await action('H',0,{type:'move',id:'P01',step:0})
  assert(!(await state('M',sessions[0])).nameOptions)
  await action('H',1,{type:'move',id:'P01',step:1})
  const pub=await state('S',screen)
  assert.equal((pub.html.match(/nameTile/g)||[]).length,17)
  const h=await state('H',host)
  const sizes=h=>[0,1,2].map(t=>h.roster.filter(p=>p.team===t).length)
  assert.deepEqual(sizes(h),[6,6,5])
  sessions.push((await post('/session','M',{name:'샘17'})).session)
  assert.deepEqual(sizes(await state('H',host)),[6,6,6])
  console.log('HTTP/SSE: 17 nicknames, 1 late login, no second identity prompt')
  await action('H',2,{type:'bonusStart',game:'bingo'})
  const b=await state('H',host)
  const [lead]=b.rep
  const next=b.roster.find(p=>p.team===0&&p.id!==lead).id
  const grid=[18,11,...Array(23).fill(null)]
  await action(lead,3,{type:'bingoBoard',version:0,team:0,ready:false,numbers:grid})
  await action(lead,3,{type:'bingoCaptain',player:next,previous:lead,team:0})
  await action(lead,3,{type:'bingoBoard',version:1,team:0,ready:false,numbers:grid},400)
  assert.deepEqual((await state('M',sessions[next])).numbers,grid)
  for(const [team,pid] of [next,...b.rep.slice(1)].entries()){
   const v=await state('M',sessions[pid])
   await action(pid,3,{type:'bingoBoard',version:v.boardVersion,team,ready:true,numbers:Array.from({length:25},(_,i)=>i+1)})
  }
  await action('H',3,{type:'bingoCaptain',player:lead,previous:next,team:0})
  const v=await state('M',sessions[lead])
  assert(v.canCall)
  await action(lead,3,{type:'bingoCall',number:7,serial:v.serial})
  await action('H',3,{type:'bingoCaptain',player:next,previous:lead,team:0})
  app.close()
  app=await start()
  const resumed=await state('H',host)
  assert.equal(resumed.rep[0],next)
  assert.equal(resumed.turn,1)
  assert.deepEqual(resumed.called,[7])
  assert.deepEqual(resumed.ready,[true,true,true])
  assert.equal(resumed.roster.length,18)
  assert.equal((await state('M',sessions[next])).rep,true)
  assert.equal((await state('M',sessions[0])).me,'샘0')
  console.log('HTTP/SSE: host override, mobile transfer, call and database restart OK')
  await action('H',resumed.epoch,{type:'bonusEnd'})
  const {epoch}=await state('H',host)
  await action('H',epoch,{type:'move',id:'P04',step:0,confirm:true})
  const voters=await state('H',host)
  assert.equal(voters.until,0)
  await Promise.all(sessions.slice(0,17).map((cookie,i)=>action(i,voters.epoch,{type:'answer',pick:i%3===0?0:1})))
  const partial=await state('H',host)
  assert(partial.open&&!partial.live)
  assert.deepEqual(partial.answers,Array.from({length:17},()=>({value:'참여'})))
  assert(!partial.next.includes('voteTrack'))
  await action(17,voters.epoch,{type:'answer',pick:1})
  app.close();app=await start()
  const vote=await state('H',host)
  for(const x of [vote,await state('S',screen),await state('M',sessions[0])]){
   assert(x.waiting&&!x.open&&!x.live&&!x.result)
   assert(!x.html.includes('voteTrack'))
   assert(!x.scoreboard.rows.some(r=>r.total))
  }
  await action(0,vote.epoch,{type:'directorChoice',pick:1},400)
  await action('H',vote.epoch,{type:'directorChoice',pick:1})
  await action('H',vote.epoch,{type:'directorChoice',pick:0},400)
  app.close();app=await start()
  for(const x of [await state('H',host),await state('S',screen),await state('M',sessions[0])]){
   assert(x.result&&!x.waiting)
   assert.deepEqual(x.live.percent,[33,67])
   assert.equal(x.scoreboard.rows.reduce((sum,r)=>sum+r.total,0),12)
  }
  console.log('HTTP/SSE: 18 private ballots, wait and reveal through two restarts, 12 correct, duplicate rejected')
 } finally{app.close();fs.rmSync(dir,{recursive:true})}
})
