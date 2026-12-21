'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const config=require('../event.sample.json')
const {initial,createRoom}=require('../server/room')
const {bingoLeaders}=require('../server/teams')
const simulated=conf=>initial(conf,true)
const {launch}=require('../server/main')
const room=createRoom(config)
const views=require('../server/views')(room,['http://127.0.0.1:8000/m'],'demo')
const view=(s,a)=>views.forActor(s,a,views.status(s,0),new Set(),0)
const act=(s,a,type,params={},now=10000)=>room.act(s,a,{epoch:s.epoch,type,...params},now)
const go=(s,id,step=0)=>act(s,'H','move',{id,step,confirm:true})
test('44 scenes × 120 total stages × 3 roles render. Public endpoints never include participant credentials',()=>{
 assert.equal(room.index.length,44)
 let steps=0
 for(let o of room.index)for(let k=0;k<o.steps.length;k++){
  let s=simulated(config);go(s,o.id,k)
  if(o.id==='T09'&&k>1){
   go(s,'T09',1);act(s,0,'answer',{pick:2});go(s,'T09',k)
  }
  assert.equal(s.id,o.id);assert.equal(s.step,k)
  const status=views.status(s,0)
  for(let id of ['S','H',0]){
   const v=views.forActor(s,id,status,new Set(),0)
   assert.doesNotMatch(v.html,/\$\{/,o.id+' '+k)
   assert.ok(v.html.length||id===0&&o.id==='P06')
   if(id==='H'){
    assert.ok(v.script.say.length>10,o.id+' '+k)
    assert.ok(v.script.cue&&v.time)
   }else{
    assert.ok(!('script' in v||'privateNote' in v))
    let raw=JSON.stringify(v)
    assert(!raw.includes(s.control)&&!raw.includes(s.screen))
    assert(!('ans' in v||'scores' in v||'next' in v||'roster' in v))
    if(o.id[0]==='T')assert(!('teamName' in v))
   }
  }
  steps++
 }
 assert.equal(steps,120)
})
test('answers are unique, the final tally appears on close, a stale action cannot advance or answer a new round',()=>{
 const s=simulated(config);go(s,'T09',1)
 for(let i=0;i<21;i++)act(s,i,'answer',{pick:i%6})
 act(s,1,'answer',{pick:0})
 assert.equal(view(s,'H').answers.length,21)
 assert.match(view(s,'H').script.say,/21명 모두 제출/)
 assert.doesNotMatch(view(s,'H').script.say,/항목|응답 수|제작/)
 const old=s.epoch
 assert(!view(s,'S').html.includes('class="bars"'))
 act(s,'H','close')
 assert.throws(()=>act(s,0,'answer',{pick:1}))
 assert.equal(s.step,2);assert.equal(view(s,'H').answers.length,21)
 assert.equal(room.map.T09.steps.length,3)
 assert.match(view(s,'H').script.say,/21명 중 5명이 ‘자료·요구사항·기존 코드 파악’.*\n.*올해 초/)
 assert.doesNotMatch(view(s,'H').script.say,/\[응답 수\]|\[항목\]/)
 for(const actor of ['S','H',0]){
  const result=view(s,actor)
  assert(result.result&&result.html.includes('class="bars"'))
  assert(!result.review&&!result.resultPreview)
 }
 assert.throws(()=>go(s,'T09',3))
 assert.throws(()=>act(s,'H','move',{epoch:old,id:'T11',step:0}))
 assert(view(s,'S').html.includes('21명 응답'))
 assert.equal(view(s,0).detail[0][1],'5명 · 24%')
 go(s,'T09',1);assert.equal(view(s,0).open,true)
})
test('Questions immediately visible and votable, anonymous on the entire Q&A wall',()=>{
 const s=simulated(config);go(s,'T01')
 act(s,1,'ask',{value:'<em>question</em>'})
 const key=s.questions[0].id
 s.questions[0].note='private note'
 assert.equal(view(s,0).questions.length,1)
 assert(!('pid' in view(s,'H').questions[0]))
 act(s,0,'like',{key});assert.equal(view(s,2).questions[0].count,1)
 act(s,0,'like',{key});assert.equal(view(s,2).questions[0].count,0)
 for(let i=0;i<9;i++)act(s,i,'ask',{value:'질문'+i+'가'.repeat(176)})
 act(s,0,'like',{key:s.questions[5].id})
 go(s,'T17')
 const html=view(s,'S').html
 assert.match(html,/&lt;em&gt;/)
 assert.equal((html.match(/data-question-id=/g)||[]).length,10)
 assert.doesNotMatch(html,/data-pages=|data-question-page=/)
 assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1)
 assert.equal(view(s,'H').focusQuestion,s.questions[5].id)
 assert.throws(()=>act(s,2,'focusQuestion',{key}))
 assert.throws(()=>act(s,'H','focusQuestion',{key:'missing'}))
 act(s,'S','focusQuestion',{key})
 act(s,1,'like',{key:s.questions[5].id})
 assert.equal(view(s,'H').focusQuestion,key)
 assert.equal(view(s,3).focusQuestion,key)
 act(s,'H','focusQuestion',{key:s.questions[6].id})
 assert.equal(view(s,'S').focusQuestion,s.questions[6].id)
 assert(html.indexOf('질문4')<html.indexOf('&lt;em&gt;'))
 assert(!html.includes('<em>question'))
 for(const v of [view(s,'S'),view(s,1),view(s,'H')]){
  assert(!JSON.stringify(v.questions||[]).includes('private note'))
  assert(!v.html.includes('연습02'))
 }
 assert.equal(view(s,3).questions.length,10)
 assert.throws(()=>act(s,'H','question',{key,action:'hidden'}))
 go(s,'T18');assert.throws(()=>act(s,1,'ask',{value:'closed'}))
})
test('Who Am I? keeps six stories and three photos. Each of 21 players can score for their team',()=>{
 const s=simulated(config)
 assert.equal(config.who.filter(item=>item.hints).length,6)
 for(const q of [3,4,5]){
  go(s,'P03',q*2)
  const a=config.who[q],m=view(s,0)
  assert.match(m.visual,/samplePic/)
  assert(m.visual.includes('background-position:'+(q-3)*50+'%'))
  assert.equal(m.story,undefined)
  assert.match(view(s,'S').html,/AI 예시 사진/)
  assert.equal(m.opts.length,3);assert.equal(m.until,40000)
  assert(!('answer' in m));assert.equal(m.points,undefined)
  assert.match(view(s,'H').script.say,/사진/)
  for(let i=0;i<21;i++)act(s,i,'answer',{value:a.answer})
  assert(view(s,'H').complete)
  act(s,'H','close')
  assert.equal(view(s,0).visual,m.visual)
  assert.equal(view(s,0).points,7)
  assert.deepEqual(s.scores['P03-'+q],[7,7,7])
  assert.match(view(s,'S').html,/albumAnswer.*21명 중 21명 정답/)
 }
 const fixture=structuredClone(config),item=fixture.who[3]
 item.photo='04.jpg';item.example=false
 assert.throws(()=>createRoom(fixture))
 item.photoApproved=true
 assert.match(createRoom(fixture).map.P03.steps[6].visual,/who-photo\/04"/)
 for(const bad of ['../04.jpg','05.jpg','04.html','sample']){
  item.photo=bad;assert.throws(()=>createRoom(fixture))
 }
})
test('Approved photos are private to preview or the current question and answer, never used by practice',async()=>{
 const configWithPhoto=structuredClone(config)
 Object.assign(configWithPhoto.who[3],{photo:'04.png',photoApproved:true,example:false})
 const photoDir=fs.mkdtempSync(path.join(os.tmpdir(),'workshop-who-'))
 const file=path.join(photoDir,'04.png')
 let app
 try{
  const settings={dbPath:':memory:',port:0,config:configWithPhoto,photoDir}
  assert.throws(()=>launch(settings),/04.png/)
  fs.copyFileSync(path.join(__dirname,'../public/assets/report-check.png'),file)
  app=await launch(settings)
  const post=(route,body,cookie='')=>fetch(app.origin+route,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)})
  const login=async role=>(await post('/session',{role,name:'가상 참여자'})).headers.get('set-cookie').split(';')[0]
  const [h,s,m]=await Promise.all(['H','S','M'].map(login))
  const get=(cookie='',route='/who-photo/04')=>fetch(app.origin+route,{headers:{cookie}})
  for(const cookie of ['',s,m])assert.equal((await get(cookie)).status,404)
  assert.equal((await get(h)).status,200)
  const practice=await (await post('/practice/preview',{role:'H',id:'P03',step:6})).json()
  assert.match(practice.html,/AI 예시 사진/);assert(!practice.html.includes('/who-photo/'))
  for(const [epoch,step] of [6,7,8].entries()){
   assert.equal((await post('/action',{role:'H',type:'move',epoch,id:'P03',step,confirm:true},h)).status,200)
   assert.equal((await get()).status,404)
   for(const cookie of [s,m]){
    const image=await get(cookie)
    assert.equal(image.status,step===8?404:200)
    assert.equal(image.headers.get('cache-control'),'no-store')
    if(image.ok)assert.deepEqual(Buffer.from(await image.arrayBuffer()),fs.readFileSync(file))
    assert.equal((await get(cookie,'/data/who/04.png')).status,404)
   }
  }
 }finally{app?.close();if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(photoDir)}
})
test('Project clues reveal in order, only three services score, last answer leads directly to break',()=>{
 const names=['Saturn','K-SOX','SARA'],s=simulated(config)
 assert.equal(room.map.P05.steps.length,12)
 names.forEach((name,q)=>{
  const fresh=simulated(config)
  for(let i=0;i<3;i++){
   go(fresh,'P05',4*q+i)
   const mobile=view(fresh,0),stage=view(fresh,'S')
   assert.equal(view(fresh,'H').privateNote,name)
   assert(!JSON.stringify(mobile).includes(name))
   assert(!stage.html.includes(name))
   assert.equal((mobile.visual.match(/<i /g)||[]).length,3)
   assert(stage.html.includes(mobile.visual))
   assert.equal(!!mobile.letters,i===2)
   assert(stage.html.includes((6-i*2)+'점'))
  }
  go(s,'P05',4*q+q)
  act(s,s.rep[0],'buzz');act(s,'H','judge',{ok:true})
  assert.equal(s.step,4*q+3)
  assert.equal(view(s,0).heading,name)
  for(const actor of [0,'S','H'])assert(view(s,actor).html.includes('+'+(6-q*2)+'점'))
  assert(view(s,'S').html.includes(name))
  assert.deepEqual(s.scores['P05-'+q],[6-2*q,0,0])
 })
 assert.throws(()=>act(s,'H','correct',{id:'P05',q:3,team:0,points:6,reason:'removed'}))
 s.scores['P05-3']=[6,0,0]
 assert.equal(room.board(s)[0].points[2],12)
 assert.throws(()=>go(s,'P05',12))
 for(const removed of [12,16]){
  s.step=removed
  assert(room.upgrade(s));assert.equal(s.step,11)
  assert(view(s,'S').html.includes('SARA'))
  assert(!view(s,'S').html.includes('Saturn'))
 }
 act(s,'S','slide',{dir:1});assert.equal(s.id,'P06')
 act(s,'S','slide',{dir:-1,confirm:true});assert.equal(s.id,'P05');assert.equal(s.step,11)
})
test('Hints wait for the presenter even if every team misses',()=>{
 const s=simulated(config);go(s,'P05')
 for(let k=0;k<3;k++){
  assert.equal(s.step,k);assert.equal(s.until,0)
  assert.equal(room.tick(s,100000),false)
  assert.doesNotMatch(view(s,'S').html,/data-clock/)
  assert.equal(view(s,'H').canCollect,false)
  for(const rep of s.rep){
   act(s,rep,'buzz')
   assert.throws(()=>go(s,'P05',k+1))
   assert.equal(room.tick(s,86410000),false)
   assert.equal(view(s,'S').buzzTeam,s.players[rep].team)
   act(s,'H','judge',{ok:false},86410001)
  }
  assert.equal(room.tick(s,300000),false)
  assert.equal(s.step,k);assert(s.rep.every(id=>!view(s,id).canSend))
  if(k===0)act(s,'S','slide',{dir:1})
  else act(s,'H','move',{id:'P05',step:k+1})
 }
 assert.equal(s.step,3)
 assert.match(view(s,'H').script.cue,/45초/)
 s.step=1;s.until=25000;s.left=123
 assert(room.upgrade(s));assert.equal(s.step,1);assert(!s.until&&!s.left)
})
test('first buzzer wins, only reps can press, pause without a judgement deadline, no duplicate scoring',()=>{
 const s=simulated(config);go(s,'P05')
 const [a,b,c]=s.rep,member=s.players.find(p=>p.team===0&&p.id!==a).id
 assert.throws(()=>act(s,member,'buzz'));act(s,a,'buzz');assert.throws(()=>act(s,b,'buzz'))
 act(s,'H','pause',{},11000);assert.equal(room.tick(s,30000),false)
 act(s,'H','pause',{},30000)
 assert.equal(room.due(s,86430000),false);assert.equal(room.tick(s,86430000),false)
 assert.equal(view(s,'H').buzzTeam,0)
 assert.throws(()=>act(s,c,'buzz'))
 act(s,'H','judge',{ok:false},86430000)
 assert.throws(()=>act(s,a,'buzz'))
 act(s,c,'buzz');act(s,'H','judge',{ok:true})
 assert.throws(()=>act(s,'H','judge',{ok:true}))
 assert.deepEqual(s.scores['P05-0'],[0,0,6])
 go(s,'P05',1);assert.equal(view(s,a).canSend,false)
})
test('host-decided voting, representative replacement, team-scoped puzzle and letter',()=>{
 const s=simulated(config)
 go(s,'P04')
 act(s,s.rep[0],'answer',{pick:1});assert.throws(()=>act(s,s.rep[0],'answer',{pick:0}))
 assert(!room.tick(s,25000));assert(view(s,'S').open)
 act(s,'H','close');assert(view(s,'S').waiting);act(s,'H','directorChoice',{pick:1})
 assert.equal(s.step,1);assert(view(s,'S').result);assert.equal(s.scores['P04-0'][0],1)
 go(s,'P08');act(s,'H','unlock');act(s,'H','unlock')
 let cards=new Set(Array.from({length:21},(_,i)=>view(s,i).card.join(' ')));assert.equal(cards.size,21)
 assert(!JSON.stringify(view(s,'S')).includes('7319624'))
 const [a,b]=s.rep,member=s.players.find(p=>p.team===0&&p.id!==a).id
 act(s,'H','rep',{player:member});assert.throws(()=>act(s,a,'hint',{level:1}))
 act(s,member,'hint',{level:1});assert.equal(view(s,b).hints.length,0)
 act(s,member,'code',{code:'1234567'});assert.throws(()=>act(s,member,'code',{code:'7319624'}))
 act(s,member,'code',{code:'7319624'},26000)
 assert.equal(room.board(s)[0].points[4],11)
 go(s,'P10')
 assert(!view(s,'S').html.includes('올 한 해 여러분과'));assert.throws(()=>act(s,b,'letter'))
 act(s,member,'letter');assert.equal(s.step,1);assert(view(s,'S').html.includes('함께할 수')===false);assert.throws(()=>act(s,member,'letter'))
})
test('HTTP sessions, SSE role restrictions, 3 clients racing, same session after SQLite restart',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'air-verify-')),dbPath=path.join(tmp,'test.sqlite')
 let app=await launch({dbPath,port:0,config})
 const post=async(path,body,cookie='')=>fetch(app.origin+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)})
 const login=async body=>(await post('/session',body)).headers.get('set-cookie').split(';')[0]
 const live=async(role,cookie)=>{
  const res=await fetch(app.origin+'/events?role='+role,{headers:{cookie}})
  const reader=res.body.getReader();let out='',dec=new TextDecoder()
  while(!out.includes('data: ')||!out.split('data: ')[1].includes('\n\n'))out+=dec.decode((await reader.read()).value,{stream:true})
  await reader.cancel();return JSON.parse(out.split('data: ')[1].split('\n')[0])
 }
 try{
  for(let name of ['/server/content.js','/event.sample.json','/public/../server/room.js','/data/event.sqlite'])assert.equal((await fetch(app.origin+name)).status,404)
  const h=await login({role:'H'}),snapshot=await live('H',h)
  assert.deepEqual(snapshot.roster,[])
  const clients=await Promise.all([0,7,14].map(i=>login({role:'M',name:'참여'+i})))
  assert.equal((await post('/session',{role:'M',name:'참여0'})).status,400)
  assert.equal((await post('/session',{role:'M',name:'   '})).status,400)
  const scr=await login({role:'S'})
  assert.equal((await post('/action',{role:'S',type:'move',epoch:0,id:'P10',step:3},scr)).status,403)
  assert.equal((await post('/action',{role:'M',type:'slide',epoch:0,dir:1},clients[0])).status,400)
  const move={role:'H',epoch:0,id:'P05',step:0,type:'move'}
  assert.equal((await post('/action',move,clients[0])).status,401)
  assert.equal((await post('/action',move,h)).status,200)
   for(const [i,cookie] of clients.entries()){
    const mine=await live('M',cookie)
    assert(!('nameOptions' in mine||'pickName' in mine))
    assert(mine.rep&&mine.me.startsWith('참여'))
   }
   const r=await Promise.all(clients.map(c=>post('/action',{role:'M',epoch:1,type:'buzz'},c)))
  assert.equal(r.filter(x=>x.ok).length,1)
  const first=(await live('M',clients[0])).me
  app.close();app=await launch({dbPath,port:0,config})
  const restored=await live('M',clients[0]);assert.equal(restored.id,'P05');assert.equal(first,restored.me)
 }finally{app.close();for(const name of fs.readdirSync(tmp))if(name.startsWith('test.sqlite'))fs.unlinkSync(path.join(tmp,name));fs.rmdirSync(tmp)}
})

test('24 simultaneous mobile SSE streams receive the same closed and published tally as the public screen',async t=>{
 const live=await launch({port:0,config,dbPath:':memory:'})
 const streams=[]
 const post=(route,body,cookie='')=>fetch(live.origin+route,{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify(body)})
 async function session(body){
  const response=await post('/session',body)
  assert(response.ok);await response.text()
  return response.headers.get('set-cookie').split(';')[0]
 }
 async function stream(role,cookie){
  const response=await fetch(live.origin+'/events?role='+role,{headers:{cookie}})
  assert.equal(response.status,200)
  let buf=''
  const reader=response.body.getReader(),decoder=new TextDecoder()
  streams.push(reader)
  return async accept=>{
   for(;;){
    let end=buf.indexOf('\n\n')
    if(end===-1){const {value,done}=await reader.read();if(done)throw Error('stream closed');buf+=decoder.decode(value,{stream:true});continue}
    const msg=buf.slice(0,end)
    buf=buf.slice(end+2)
    if(msg.startsWith('data: ')){const v=JSON.parse(msg.slice(6));if(accept(v))return v}
   }
  }
 }
 const action=async(cookie,role,epoch,params)=>{
  const r=await post('/action',{role,epoch,...params},cookie)
  const data=await r.json();assert.equal(r.status,200,data.error)
 }
 const limit=setTimeout(()=>{for(const reader of streams)reader.cancel()},12000)
 try{
  const h=await session({role:'H'}),host=await stream('H',h),screen=await stream('S',await session({role:'S'}))
  const roster=config.roster.map((_,id)=>({id}))
  const cookies=await Promise.all(roster.map(r=>session({role:'M',name:'시험'+r.id})))
  for(let i=0;i<3;i++)cookies.push(await session({role:'M',name:'추가참석'+i}))
  const clients=await Promise.all(cookies.map(cookie=>stream('M',cookie)))
  const joined=await host(v=>v.online===24);assert.equal(joined.online,24)
  const move=(epoch,step)=>action(h,'H',epoch,{type:'move',id:'T09',step,confirm:true})
  await move(0,1)
  await Promise.all(clients.map(client=>client(v=>v.open&&v.epoch===1)))
  await Promise.all(cookies.map((cookie,i)=>action(cookie,'M',1,{type:'answer',pick:i%6})))
  const status=await host(v=>v.answers.length===24);assert.equal(status.online,24);assert.equal(status.target,24);assert(status.complete)
  await action(h,'H',1,{type:'close'})
  const published=await screen(v=>v.epoch===2)
  assert(!published.open&&published.result&&published.html.includes('class="bars"'))
  await Promise.all(clients.map(async client=>{
   const mobile=await client(v=>v.epoch===2)
   assert.equal(mobile.html,published.html)
   assert.deepEqual(mobile.detail.map(r=>parseInt(r[1])),[4,4,4,4,4,4])
  }))
 }finally{clearTimeout(limit);for(const reader of streams)await reader.cancel();live.close()}
})

test('screen moves one step only, honours pauses and asks before closing, revealing or finishing',()=>{
 const s=simulated(config)
 const slide=(dir,confirm=false)=>act(s,'S','slide',{dir,confirm})
 assert.throws(()=>slide(-1));assert.throws(()=>slide(3))
 for(let type of ['approve','pause','rep','correct','move','open','judge'])assert.throws(()=>act(s,'S',type))
 slide(1);assert.equal(s.step,1)
 const prev=s.epoch
 slide(1);assert.equal(s.id,'OP')
 assert.throws(()=>act(s,'S','slide',{epoch:prev,dir:1}))
 slide(-1);assert.equal(s.step,1)
 act(s,'H','pause');assert.throws(()=>slide(1));act(s,'H','pause')
 go(s,'T09',1);act(s,0,'answer',{pick:0});assert.throws(()=>slide(1));assert.ok(room.round(s).open)
 slide(1,true);assert.equal(s.step,2);assert(!room.round(s).open);assert(view(s,'S').result)
 assert.equal(view(s,'S').nav.forward,'')
 slide(1);assert.equal(s.id,'T10')
 go(s,'P04',0);assert.throws(()=>slide(1));slide(1,true)
 assert(!view(s,'S').result);assert.equal(view(s,'S').nav.forward,null);assert.throws(()=>slide(1,true))
 act(s,'H','directorChoice',{pick:0});assert(view(s,'S').result)
 assert.equal(s.step,1);assert.match(view(s,'S').html,/상무님의 선택/)
 go(s,'P05');act(s,s.rep[0],'buzz');assert.throws(()=>slide(1,true));act(s,'H','judge',{ok:true})
 assert.equal(s.step,3);assert(view(s,'S').result)
 go(s,'P13');assert.throws(()=>slide(1));slide(1,true);assert.throws(()=>slide(1))
})
test('nickname seats keep team and identity when renamed and resolve duplicate names consistently',()=>{
 const {join}=require('../server/room'),s=initial(config)
 let me=join(s,'  마루  ',null)
 assert.equal(me.name,'마루')
 const session=me.token
 assert.throws(()=>join(s,'마루',null))
 assert.throws(()=>join(s,'    ',null))
 assert.throws(()=>join(s,'가'.repeat(13),null))
 assert.equal(join(s,'나무',me.id).token,session)
 assert.equal(join(s,'마루',null).team,null)
 assert.equal(join(s,'Air',null).team,null)
 assert.throws(()=>join(s,' AIR ',null))
 go(s,'T01');assert.throws(()=>join(s,'다른 닉네임',me.id))
})

test('the overview leads into Town Hall with a single schedule and a later project reveal',()=>{
 const schedule=require('../server/schedule')
 const s=simulated(config),slide=()=>act(s,'S','slide',{dir:1})
 assert.deepEqual(room.index.filter(o=>o.section).map(o=>o.id),['T01','T02B','T08B','T11B','T16B','P01','P02','P03B','P06B','P08X','P08B'])
 slide();slide()
 assert.equal(s.id,'OP')
 const mobile=view(s,0),host=view(s,'H')
 assert.equal(mobile.qa,false)
 assert.equal(mobile.kind,'program')
 assert.equal(mobile.teamName,undefined)
 assert.deepEqual(mobile.program.map(x=>x.time),[schedule.period(0,50),schedule.period(50,60),schedule.period(60,180)])
 assert.doesNotMatch(view(s,'S').html,/<p>/)
 for(const x of mobile.program){
  assert(!('description' in x))
  assert.ok(view(s,'S').html.includes(x.time))
  assert.ok(view(s,'S').html.includes(x.name))
 }
 assert.ok(host.script.say.includes(schedule.spokenReturn))
 assert.equal(schedule.times.OP.split('–')[1],schedule.times.T01.split('–')[0])
 assert.equal(schedule.times.T01.split('–')[1],schedule.times.T02.split('–')[0])
 for(const id of ['T01','T02','T02B','T03']){
  slide();assert.equal(s.id,id)
  assert.equal(view(s,0).qa,true)
  assert.doesNotMatch(view(s,'H').script.say,/61개/)
  assert.doesNotMatch(view(s,'S').html,/선생님/)
 }
 slide();assert.equal(s.id,'T04')
 assert.match(view(s,'H').script.say,/12월 18일까지.*61개/)
 go(s,'T07');assert.match(view(s,'S').html,/Design Assets.*PPT/);assert.match(view(s,'H').script.say,/매크로/)
 go(s,'P08',1);assert.doesNotMatch(view(s,'H').script.say,/세 줄이 모두 열렸습니다/)
 go(s,'P09',1);assert.match(view(s,'H').script.say,/최종 순위[\s\S]*캐릭터 맞히기/)
 go(s,'P10');assert.doesNotMatch(view(s,'S').html,/참 고마웠습니다/)
 go(s,'P13');assert.match(view(s,'H').script.say,/매니저 세 분[\s\S]*고생 많으셨습니다[\s\S]*사진/)
})
test('the countdown uses Korea time and the highlights follow v4',()=>{
 const s=simulated(config);go(s,'IN',1)
 assert.equal(view(s,0).startsAt,Date.parse(process.env.WORKSHOP_HOUR==='13'?'2026-12-22T04:00Z':'2026-12-22T05:00Z'))
 assert.match(view(s,'S').html,/data-start/)
 assert.ok(view(s,'S').html.includes(require('../server/schedule').time(0)))
 assert.doesNotMatch(view(s,'S').html,/닉네임으로 입장/)
 assert.equal(room.index.filter(o=>o.id.startsWith('T')&&!o.chapter).length,17)
 assert.deepEqual(room.index.filter(o=>o.id[0]==='T'&&room.map[o.id].steps.some(x=>x.kind==='poll')).map(o=>o.id),['T09'])
 go(s,'T03')
 assert.match(view(s,'S').html,/24<small>명/)
 assert.match(view(s,'H').script.say,/개발자 선생님들[\s\S]*M&D.*QA.*제안서/)
 assert.doesNotMatch(JSON.stringify(view(s,'S')),/디자이너|진행 중|검토 당시|61개/)
 go(s,'T04');assert.match(view(s,'S').html,/3\.8<em>개/);assert.equal(view(s,0).monthly.length,12)
 go(s,'T04',1);assert.match(view(s,'S').html,/4\.5<em>개/);assert.match(view(s,'S').html,/class="peak"><b>38/)
 go(s,'T06');assert.equal(view(s,0).groups.flat().length,61);assert.equal((view(s,'S').html.match(/<span>/g)||[]).length,61)
 go(s,'T12',1);assert.equal(view(s,0).links.length,2)
 go(s,'T14',4);assert.doesNotMatch(view(s,'S').html,/사용자별 권한/)
 go(s,'T15',1);assert.equal(view(s,0).detail.length,3)
})
test('the business report example links planning to verification and the Tech Talk pitch',()=>{
 const s=simulated(config)
 go(s,'T06')
 for(const name of ['NPL 플랫폼','BPO Management']){
  assert(view(s,'H').script.say.includes(name))
  assert(view(s,0).groups.flat().some(row=>row[0]===name&&row[1]))
 }
 go(s,'T07')
 assert.match(view(s,'H').script.say,/선생님들 덕분[\s\S]*M&D 팀[\s\S]*아이콘 매크로[\s\S]*테크톡/)
 go(s,'T10')
 assert.match(view(s,'S').html,/상반기.*기획.*개발.*E2E/)
 go(s,'T10',1)
 assert.match(view(s,'H').script.say,/사용자별 권한.*상세 요건/)
 assert.match(view(s,'S').html,/AI와 서비스 개요.*HTML.*상세 요건.*테스트 코드.*배포 전/)
 for(const [i,status] of ['합계 불일치','보고서 원문','검증 통과'].entries()){
  act(s,'S','slide',{dir:1})
  const mobile=view(s,0),screen=view(s,'S'),host=view(s,'H')
  assert.equal(s.step,2+i)
  assert.equal(mobile.report.status,status)
  assert(screen.html.includes(status))
  assert.doesNotMatch(screen.html,/<img|data-story|report-.+\.png/)
  assert.deepEqual(mobile.detail.map(row=>row[1]),[['298','300'],['180','120','298'],['300','300']][i])
  assert.equal(screen.html.includes('data-report-next'),i<2)
  assert.match(host.script.say,[/몇 페이지.*[\s\S]*원문 바로가기/,/180.*120.*300.*298/,/오류가 사라져야.*[\s\S]*테스트 코드/][i])
 }
 act(s,'S','slide',{dir:-1});assert.equal(view(s,0).detail[2][1],'298')
 act(s,'S','slide',{dir:1});assert.equal(view(s,0).report.passed,true)
 act(s,'S','slide',{dir:1})
 assert.match(view(s,'S').html,/80%.*1개월.*1주.*5개월.*3개월/)
 assert.match(view(s,'H').script.say,/도움 없이도.*프로토타입/)
 act(s,'S','slide',{dir:1});assert.equal(s.id,'T11')
 go(s,'T11',3);assert.match(view(s,'H').script.say,/내부용.*판매용[\s\S]*Saturn[\s\S]*에이전트.*제품/)
 go(s,'T13',2);assert.match(view(s,'H').script.say,/내부망.*Saturn[\s\S]*Digital 팀.*회계사/)
 go(s,'T15');assert.equal(room.map.T15.steps.length,2)
 assert.match(view(s,'H').script.say,/R&D 조직/)
 act(s,'S','slide',{dir:1})
 assert.match(view(s,'S').html,/테크톡.*Tech Talk.*직접 써 보기.*만들어 보기.*아이템 고르기/)
 assert.match(view(s,'H').script.say,/테크톡[\s\S]*제안/)
 act(s,'S','slide',{dir:1});assert.equal(s.id,'T16')
 assert.match(view(s,'H').script.say,/범위가 보다 넓어졌으면/)
})
test('rehearsal revisions remain in the talk without leaking private text or transcript asides',()=>{
 const s=simulated(config)
 const h=require('../server/hall.json')
 for(const o of room.index.filter(o=>o.id==='OP'||o.id.startsWith('T'))){
  assert.equal(h.talks[o.id].length,o.steps.length)
  for(const say of h.talks[o.id])assert.doesNotMatch(say,/말이 좀 이상|뚱땅|뭐야 이게|참석자 1|2020년|601이라는|클로바/)
 }
 go(s,'OP');assert.match(view(s,'H').script.say,/이솜이/)
 assert(!JSON.stringify(view(s,0)).includes('이솜이'))
 go(s,'T03');assert.match(view(s,'H').script.say,/열두 배/)
 go(s,'T07');assert.match(view(s,'S').html,/Saturn.*스킬/)
 go(s,'T11');assert.match(view(s,'S').html,/만들어 주실.*매크로/)
 go(s,'T11',2);assert.match(view(s,0).heading,/AI로.*배포/)
 go(s,'T14',2);assert.match(view(s,'H').script.say,/반짝이면서/)
 go(s,'T14',6);assert.match(view(s,'S').html,/오픈 전 체크리스트/)
 go(s,'T16');assert.match(view(s,'H').script.say,/세 가지/)
})
test('retired T15 steps reopen at Tech Talk without changing live votes',()=>{
 const s=simulated(config)
 go(s,'T09',1);act(s,0,'answer',{pick:2});act(s,'H','close')
 go(s,'T15');s.step=4
 const tally=JSON.stringify(s.polls)
 assert(room.upgrade(s));assert.equal(s.step,1)
 assert(!room.upgrade(s));assert.equal(tally,JSON.stringify(s.polls))
 assert.match(view(s,'H').script.say,/테크톡/)
})
test('Town Hall agenda, dividers and Saturn dialogue agree across the three views',()=>{
 const s=simulated(config)
 go(s,'T01')
 assert.match(view(s,'S').html,/town-01\.webp.*alt="01".*Town<br>Hall/)
 go(s,'T02')
 const chapters=room.index.filter(o=>o.chapter&&o.id.startsWith('T'))
 assert.deepEqual(view(s,0).detail,chapters.map(o=>[o.section.label,o.name]))
 assert.deepEqual(chapters.map(o=>o.section.label),['02','03','04','05'])
 assert.match(view(s,'H').script.say,/하이라이트[\s\S]*AI[\s\S]*Digital 팀[\s\S]*Q&A/)
 for(const d of chapters){
  go(s,d.id)
  assert.equal(view(s,0).chapterNo,d.section.label)
  assert.equal(view(s,0).heading,d.section.name)
  assert(view(s,0).qa)
  assert.equal(view(s,'H').script.next,room.index[view(s,'H').n+1].name)
 }
 for(const step of [3,4]){
  go(s,'T11',step)
  assert.match(view(s,'S').html,/Saturn/)
  assert.match(JSON.stringify(view(s,0).detail),/Saturn/)
 }
 assert.match(view(s,'H').script.say,/사내[\s\S]*줄고[\s\S]*고객사/)
 act(s,'S','slide',{dir:1});assert.equal(s.id,'T11B')
 assert.match(view(s,'H').script.say,/국내 기업 세 곳/)
 act(s,'S','slide',{dir:1});assert.equal(s.id,'T12')
})
test('saved v4 T09 review and old published state resume as the same result without losing votes',()=>{
 for(const step of [2,3]){
  const s=simulated(config);go(s,'T09',1);act(s,0,'answer',{pick:0});act(s,'H','close')
  s.step=step;room.round(s).published=step===3
  assert(room.upgrade(s));assert.equal(s.step,2)
  assert.equal(view(s,0).detail[0][1],'1명 · 100%')
  assert(view(s,'H').published);assert(!room.upgrade(s))
 }
})
test('empty vote bypasses results. Ties and low engagement get appropriate presenter copy',()=>{
 const s=simulated(config);go(s,'T09',1)
 act(s,'H','close');assert.equal(s.id,'T10')
 act(s,'S','slide',{dir:-1});assert.equal(s.id,'T09');assert.equal(s.step,0)
 go(s,'T09',1)
 for(let i=0;i<6;i++)act(s,i,'answer',{pick:i%2})
 act(s,'H','close');assert.equal(s.step,2)
 assert.match(view(s,'H').script.say,/6명이.*각각 3표로 공동 1위/)
 go(s,'T09',1);for(let i=0;i<5;i++)act(s,i,'answer',{pick:5})
 act(s,'H','close');assert.equal(s.step,2);assert.match(view(s,'H').script.say,/6명 중 5명이 .*체감/)
 const solo=simulated(config);go(solo,'T09',1);act(solo,0,'answer',{pick:3});act(solo,'H','close')
 assert.match(view(solo,'H').script.say,/1명 중 1명이 ‘검토와 테스트’/)
})
test('T18 leads to the countdown on P01, waits at zero and conceals teams until reveal',()=>{
 const s=simulated(config);go(s,'T18')
 assert(!room.map.B01)
 assert.throws(()=>act(s,'S','slide',{dir:1}))
 act(s,'S','slide',{dir:1,confirm:true})
 assert.equal(s.until,610000)
 assert.equal(view(s,0).qa,false);assert(!view(s,0).members)
 assert.match(view(s,'S').html,/part2.webp[^]*2부 시작[^]*data-break/)
 room.tick(s,s.until);assert.equal(s.until,0);assert.equal(s.id,'P01')
 assert.equal(s.step,0);assert(!view(s,0).members)
 assert.deepEqual(room.map.P01.steps.map(x=>x.title),['2부 시작','팀 섞기'])
 act(s,'S','slide',{dir:1});assert.equal(s.step,1)
 const deadline=s.until
 assert.equal(deadline,15000)
 assert.match(view(s,'S').html,/오늘, 누구와 한 팀일까요/)
 assert.doesNotMatch(view(s,'S').html,/오늘의 세 팀|A팀|대표|착석/)
 assert(!view(s,0).members);assert(!view(s,0).canSend)
 assert.throws(()=>act(s,0,'seat'));assert.throws(()=>act(s,'H','shuffle'))
 assert(!room.tick(s,deadline-1))
 act(s,'H','pause',{},12000);assert(!room.tick(s,30000))
 assert(!view(s,0).teamName)
 act(s,'H','pause',{},30000);assert.equal(s.until,33000)
 assert(!room.tick(s,32999));assert(room.tick(s,33000))
 assert.equal(s.step,1);assert.equal(view(s,0).members.length,7)
 assert.equal(view(s,0).canSend,true)
 assert.match(view(s,'S').html,/오늘의 세 팀/)
 act(s,'S','slide',{dir:1});assert.equal(s.id,'P02')
 assert.equal(room.index.filter(x=>x.chapter).length,7)
 for(const o of room.index.filter(x=>x.chapter)){
  const sample=simulated(config);go(sample,o.id)
  assert.equal(sample.until,0)
  assert(!view(sample,0).canSend)
 }
})
test('timed answer screens keep their own deadlines and transition to review or results at expiry, even after a pause and extension',()=>{
 for(const o of room.index)for(const [step,x] of room.map[o.id].steps.entries()){
  if(!['poll','team','who','draw','clue'].includes(x.kind))continue
  const s=simulated(config);go(s,o.id,step)
  if(x.kind==='poll')act(s,0,'answer',{pick:2})
  const old=s.epoch,deadline=s.until;assert(deadline>10000)
  act(s,'H','extend');assert.equal(s.until,deadline+30000)
  act(s,'H','pause',{},11000);assert(!room.tick(s,deadline+99999))
  act(s,'H','pause',{},21000);assert.equal(s.until,deadline+40000)
  room.tick(s,s.until-1);assert.equal(s.epoch,old)
  assert(room.tick(s,s.until));assert.equal(s.epoch,old+1)
  assert(!view(s,0).open)
  assert(view(s,'S').result&&view(s,'H').published)
  assert.throws(()=>act(s,0,'answer',{epoch:old,value:'too late'}))
 }
})
test('puzzle shares one deadline and staged hint permissions, quiz result combines score and answers',()=>{
 const s=simulated(config);go(s,'P08');const end=s.until
 for(const [i,seconds] of [420,300,180].entries()){
  room.tick(s,end-seconds*1000);assert.equal(s.phase,i+1);assert.equal(s.until,end);assert.equal(s.step,0)
 }
 room.tick(s,end);assert(view(s,0).solution);assert.equal(s.until,end+120000)
 go(s,'P03');act(s,0,'answer',{value:config.who[0].answer})
 act(s,'H','close');assert.equal(s.step,1);assert.equal(room.board(s)[0].total,1)
 assert(view(s,'S').html.includes(config.who[0].choices[1]));assert.match(view(s,'S').html,/1명 중 1명 정답/)
 go(s,'P03',2);assert.equal(view(s,'H').answers.length,0)
})
test('safe upgrade of the original deck preserves a previously unapproved word and scored rounds',()=>{
 const s=simulated(config);delete s.version;s.id='T02';s.step=2
 s.polls['T02-0']={answers:{0:{value:'첫걸음',pid:0,kind:'word'}},approved:[],published:true,open:false}
 assert(room.upgrade(s));assert.equal(s.step,0);assert.doesNotMatch(view(s,'S').html,/첫걸음/);assert.equal(s.legacyPolls['T02-0'].answers[0].value,'첫걸음')
 assert(!room.upgrade(s))
 for(const id of ['T02B','T09B','T12B','T18B']){
  const old=simulated(config);old.version=2;old.id=id;old.polls['T09-0']={answers:{1:{kind:'share',value:'legacy'}}}
  room.upgrade(old);assert(room.map[old.id]);assert(!room.hasVotes(old));assert.doesNotMatch(JSON.stringify(view(old,0)),/legacy/)
 }
 delete s.version;s.id='P04';s.step=14;s.scores['P04-4']=[4,1,3]
 room.upgrade(s);assert.equal(s.step,9);assert.deepEqual(s.scores['P04-4'],[4,1,3])
})
test('practice simulation uses the game rules for every round, supports replay, and only closes predictions on the 21st ballot',()=>{
 const sim=require('../server/practice')('http://127.0.0.1')
 const host=()=>sim.snapshot('H')
 let now=10000
 const run=(type,fields={})=>sim.handle('/practice/action',{role:'H',type,epoch:host().epoch,...fields},now)
 run('ballot');assert.equal(host().online,21)
 now+=1800;sim.tick(now);assert.equal(host().answers.length,1)
 run('auto');now+=2000;sim.tick(now);assert.equal(host().answers.length,1)
 run('fill')
 assert(host().open&&host().complete);assert.equal(host().answers.length,21)
 assert(!sim.snapshot('S').html.includes('class="bars"'))
 run('close');assert.equal(host().answers.length,21)
 assert.equal(host().step,2);assert(sim.snapshot('S').result);assert(sim.snapshot('M',0).result)
 assert(!JSON.stringify(sim.snapshot('M',0)).includes('김채린'))
 run('replay');assert.equal(host().answers.length,0)
 for(const o of room.index)for(const [step,x] of room.map[o.id].steps.entries()){
  run('move',{id:o.id,step,confirm:true})
  if(x.kind==='seat'){
   assert(host().mixMs&&!host().open)
   now+=host().mixMs;sim.tick(now)
   assert(host().open&&!host().mixMs)
  }
  if(!host().open&&x.kind!=='qa')continue
  run('fill')
  if(['poll','vote','team','who','draw','tally'].includes(x.kind)){
   assert.equal(host().answers.length,room.reps.includes(x.kind)?3:21)
   if(x.kind==='vote'){
    assert(host().waiting);assert(!host().result);assert.equal(host().live,undefined)
    run('directorChoice',{pick:0});assert(host().result)
   }else assert(host().complete)
  }
  if(x.kind==='qa')assert.equal(host().questions.length,3)
  if(x.kind==='buzz'){assert.notEqual(host().buzzTeam,undefined);run('judge',{ok:false})}
  if(x.kind==='seat')assert(host().roster.every(p=>p.ready))
  if(x.kind==='clue')assert(host().solved.every(Boolean))
 }
 run('reset');assert.equal(host().id,'IN');assert.equal(host().questions.length,0);assert.deepEqual(host().scores,{})
})

test('21 login nicknames shuffle without any roster selection and do not change past or future clues',()=>{
 const {join}=require('../server/room')
 const s=initial(config)
 const ids=Array.from({length:21},(_,n)=>join(s,'nick'+n,null).id)
 assert(!JSON.stringify(view(s,ids[0])).includes(config.roster[0]))
 go(s,'P01')
 assert.throws(()=>act(s,ids[10],'identify',{member:20}))
 assert(!s.drawnAt);views.preview(s,'P01',1,21);assert(!s.drawnAt)
 act(s,'S','slide',{dir:1})
 const allNames=view(s,'S').html
 assert(!allNames.includes('openingRoll')&&!allNames.includes('KSOX'))
 for(const n of config.roster)assert(!allNames.includes(n))
 for(const id of ids)assert(allNames.includes('>nick'+id+'<'))
 assert(!view(s,ids[1]).members)
 assert(!view(s,'H').dealt);assert(room.tick(s,s.until))
 const lineup=view(s,'S').html
 assert(s.drawnAt)
 const finalLineup=lineup
 for(const [i,id] of ids.entries()){
  const v=view(s,id)
  assert.equal(v.me,'nick'+i)
  assert.equal(s.players[id].name,'nick'+i)
  assert(v.members.some(p=>p.name===v.me))
  assert.equal(v.members.length,7);assert.equal(v.members.filter(r=>r.rep).length,1)
 }
 go(s,'P01');go(s,'P01',1);assert(room.tick(s,s.until));assert.equal(view(s,'S').html,finalLineup)
 act(s,ids[0],'seat');assert(view(s,ids[0]).ready)
 act(s,'H','shuffle',{},20000);assert(!view(s,ids[0]).ready)
 assert.equal(s.drawnAt,20000);assert(!view(s,ids[0]).teamName)
 assert(room.tick(s,s.until));assert.equal(view(s,ids[0]).ready,false)
 for(const t of [0,1,2]){
  const players=s.players.filter(p=>p.team===t)
  assert.equal(players.length,7)
  assert.equal(new Set(players.map(p=>p.card)).size,7)
 }
 go(s,'P02');go(s,'P01',1);assert.throws(()=>act(s,'H','shuffle'))
})
test('P01 upgrades old roster and results without reshuffling or losing seated players',()=>{
 const s=simulated(config);s.id='P01';s.step=1
 assert(room.upgrade(s));assert.equal(s.step,0)
 go(s,'P01',1);assert(!room.upgrade(s));room.tick(s,s.until)
 act(s,3,'seat')
 const lineup=view(s,'S').html;s.step=2
 assert(room.upgrade(s));assert.equal(s.step,1);assert(!room.upgrade(s))
 assert.equal(view(s,'S').html,lineup);assert(view(s,3).ready)
})
test('Who Am I? and A/B award each correct person once, and never expose the key during voting',()=>{
 const s=simulated(config)
 go(s,'P03')
 const players=t=>s.players.filter(r=>r.team===t).map(r=>r.id)
 const expected=[7,4,0]
 for(const t of [0,1,2])for(const [i,p] of players(t).entries()){
  assert(view(s,p).canSend)
  act(s,p,'answer',{value:i<expected[t]?config.who[0].answer:'A'})
  assert.throws(()=>act(s,p,'answer',{value:'A'}))
 }
 assert.equal(view(s,'H').answers.length,21);assert(view(s,'H').complete)
 assert(!view(s,'S').result&&!view(s,'S').html.includes('정답 ·'))
 act(s,'H','close');assert.deepEqual(s.scores['P03-0'],expected)
 go(s,'P03');assert(!view(s,players(0)[0]).canSend);go(s,'P03',1)
 assert.equal(view(s,players(0)[0]).points,7)
 assert.deepEqual(s.scores['P03-0'],expected)
 go(s,'P04');assert.equal(view(s,'S').live,undefined)
 const first=players(2)
 for(const [i,pick] of [0,1,1].entries())act(s,first[i],'answer',{pick})
 for(const actor of ['S','H',first[0],first[5]]){
  const x=view(s,actor)
  assert.equal(x.live,undefined);assert(!x.html.includes('voteTrack'))
  if(actor!=='H')assert(!JSON.stringify(x).includes(config.predictions[0].reason))
 }
 assert(!s.scores['P04-0']);assert.throws(()=>act(s,first[1],'answer',{pick:0}))
 act(s,'H','close');assert(!s.scores['P04-0'])
 act(s,'H','directorChoice',{pick:1});assert.deepEqual(s.scores['P04-0'],[0,0,2])
 assert.deepEqual(view(s,'S').live.percent,[33,67])
 assert.equal(view(s,first[1]).hit,true)
 assert(!view(s,'S').html.includes(config.predictions[0].reason))
 assert.equal(view(s,first[0]).hit,false)
})
test('Each drawing round is a separate representative buzzer question, answers stay hidden',()=>{
 const s=simulated(config);go(s,'P07')
 assert.equal(room.map.P07.steps.length,4)
 const [a,b,c]=s.rep,member=s.players.find(p=>!s.rep.includes(p.id)).id
 assert.throws(()=>act(s,member,'buzz'));assert.throws(()=>act(s,a,'answer',{pick:7}))
 assert.equal(view(s,'H').privateNote,'붕어빵을 안은 햄스터')
 assert.match(view(s,'H').previewDraw,/sketch-treat/)
 for(const actor of ['S',a,member])assert.doesNotMatch(JSON.stringify(view(s,actor)),/붕어빵|햄스터|sketch-treat/)
 act(s,a,'buzz');assert.throws(()=>act(s,b,'buzz'))
 act(s,'H','judge',{ok:false});assert(!view(s,a).canSend)
 act(s,'H','rebuzz');act(s,a,'buzz');act(s,'H','judge',{ok:true})
 assert.equal(s.step,1);assert.deepEqual(s.scores['P07-0'],[7,0,0])
 assert.match(view(s,b).html,/붕어빵을 안은 햄스터/)
 go(s,'P07',2);act(s,c,'buzz');assert(!room.tick(s,86410000))
 assert.equal(view(s,'H').buzzTeam,2);act(s,'H','judge',{ok:false},86410001)
 act(s,a,'buzz');act(s,'H','judge',{ok:true})
 assert.equal(s.step,3);assert.deepEqual(s.scores['P07-1'],[7,0,0])
 assert.match(view(s,'S').html,/귤을 올린 카피바라/)
 go(s,'P07',0);assert(!view(s,a).canSend)
 act(s,'S','slide',{dir:1,confirm:true});assert.equal(s.step,1)
 assert.deepEqual(room.board(s)[0].points,[0,0,0,14,0])
 assert.deepEqual(s.scores['P05-0'],undefined)
 go(s,'P04');act(s,'H','close');act(s,'H','directorChoice',{pick:1})
 for(const [id,points] of Object.entries({P03:7,P04:5,P05:6,P07:7,P08:14})){
  act(s,'H','correct',{id,q:0,team:0,points,reason:'확인'})
 }
 go(s,'P09',1);assert.deepEqual(room.board(s)[0].points,[7,5,6,14,14])
 assert.equal(room.board(s)[0].total,46)
 assert.match(view(s,'S').html,/종합 1위 팀 시상/)
 assert.match(view(s,'H').script.say,/46점.*상품/)
})
test('Team representatives can submit seven digits from the very first second',()=>{
 const s=simulated(config);go(s,'P08')
 assert.equal(s.phase,0)
 const other=s.players.find(p=>!s.rep.includes(p.id)).id
 assert(!view(s,other).canSend)
 assert.throws(()=>act(s,other,'code',{code:'7319624'}))
 for(const [i,code] of ['7319624','4951268','6284713'].entries()){
  const rep=s.rep[i];assert(view(s,rep).canSend)
  assert.throws(()=>act(s,rep,'code',{code:'1234'}))
  act(s,rep,'code',{code})
  assert(s.solved[i]);assert(!view(s,rep).canSend)
  assert.throws(()=>act(s,rep,'code',{code}))
 }
 assert.deepEqual(s.scores['P08-0'],[14,14,14])
 assert.doesNotMatch(view(s,'S').html,/7319624/)
})
test('21 notes per page, safe focused message, removed third credit and dinner finale',()=>{
 const s=simulated(config);go(s,'P11')
 assert.equal(room.map.P11.steps.length,1)
 assert.equal(view(s,1).detail.length,21)
 assert.equal((view(s,'S').html.match(/data-letter=/g)||[]).length,21)
 assert.throws(()=>act(s,0,'feature',{index:3}))
 assert.throws(()=>act(s,'H','feature',{index:21}))
 act(s,'H','feature',{index:3});assert.equal(view(s,0).featuredLetter,3)
 assert.match(view(s,'S').html,/largeThanks/);assert(view(s,'S').html.includes(config.letters[3]))
 act(s,'H','feature',{index:-1});assert.match(view(s,'S').html,/thanksWall/)
 const big={...config,letters:[...config.letters,'<extra>']}
 const rr=createRoom(big),other=initial(big);other.id='P11';other.step=1
 const renderer=require('../server/views')(rr,['http://localhost'],'demo')
 assert.match(renderer.status(other,0).pubView.html,/&lt;extra&gt;/)
 assert.equal(room.map.P12.steps.length,2)
 go(s,'P12',1);act(s,'S','slide',{dir:1});assert.equal(s.id,'P13')
 assert.doesNotMatch(view(s,'S').html,/class="grid cast"/)
 act(s,'S','slide',{dir:1,confirm:true})
 assert(s.finish);assert.match(view(s,'S').html,/회식/);assert.equal(view(s,1).kind,'dinner')
})

const bonusAct=(s,actor,type,fields={},now=11000)=>act(s,actor,type,{serial:s.bonus?.serial,...fields},now)
test('Bonus starts only on host, freezes responses, restores time, and rejects stale commands',()=>{
 const s=simulated(config)
 go(s,'T09',1);act(s,2,'answer',{pick:1})
 const before=structuredClone(s)
 assert.throws(()=>bonusAct(s,'S','bonusStart',{game:'bingo'}))
 assert.throws(()=>bonusAct(s,'H','bonusStart',{game:'sync'}))
 bonusAct(s,'H','bonusStart',{game:'bingo'})
 assert.throws(()=>act(s,'S','slide',{dir:1}))
 assert.throws(()=>act(s,'H','move',{id:'P13',step:1,confirm:true}))
 assert.throws(()=>act(s,'H','bonusStart',{game:'song'}))
 assert.throws(()=>act(s,0,'answer',{pick:1}))
 assert.throws(()=>act(s,0,'bonusEnd'))
 assert.equal(room.due(s,999999),false)
 assert.equal(room.tick(s,999999),false)
 assert.equal(view(s,'H').remaining,before.until-11000)
 assert.deepEqual(view(s,'S').nav,{back:null,forward:null})
 const epoch=s.epoch
 bonusAct(s,'H','bonusEnd',{},1011000)
 assert.deepEqual([s.id,s.step,s.until],['T09',1,before.until+1000000])
 assert.deepEqual(s.polls,before.polls)
 assert.deepEqual(s.scores,before.scores)
 assert.throws(()=>act(s,'H','bonusStart',{game:'bingo',epoch}))
 assert.equal(view(s,2).submitted,true)
 act(s,3,'answer',{pick:2},1012000)
 assert.equal(view(s,'H').answers.length,2)
})
const numbersFrom=start=>Array.from({length:25},(_,i)=>start+i)
const submitBoard=(s,team,numbers,ready=true,version=s.bonus.versions[team])=>bonusAct(s,bingoLeaders(s)[team],'bingoBoard',{team,numbers,ready,version})
test('5x5 starts empty, only the team leader can arrange 25 unique integers; other teams can edit concurrently',()=>{
 const s=simulated(config)
 go(s,'P06');bonusAct(s,'H','bonusStart',{game:'bingo'})
 const b=s.bonus
 for(const [t,board] of b.boards.entries()){
  assert.deepEqual(board,Array(25).fill(null))
  assert.deepEqual(view(s,s.rep[t]).numbers,board)
 }
 const member=s.players.find(p=>p.team===0&&p.id!==s.rep[0]).id
 const full=numbersFrom(1),partial=Array(25).fill(null)
 partial[4]=50
 for(const actor of ['H','S',member,s.rep[1]])assert.throws(()=>bonusAct(s,actor,'bingoBoard',{team:0,version:0,numbers:full,ready:true}))
 for(const bad of [partial,full.slice(1),[...full,26],...['1',2,0,51,1.5].map(n=>[n,...full.slice(1)])]){
  assert.throws(()=>submitBoard(s,0,bad))
 }
 submitBoard(s,0,partial,false)
 assert.equal(view(s,member).numbers[4],50)
 assert(!view(s,member).canSend)
 for(const actor of ['S','H']){
  const pub=view(s,actor)
  assert(!pub.numbers&&!pub.boards)
  assert.equal(pub.grids[0].filled,1)
  assert(!JSON.stringify(pub).includes(s.control))
 }
 assert.throws(()=>submitBoard(s,0,full,true,0))
 submitBoard(s,1,numbersFrom(26),true,0)
 submitBoard(s,2,full.slice().reverse(),true,0)
 assert.throws(()=>bonusAct(s,'H','bingoCall',{number:3}))
 submitBoard(s,0,full)
 assert.throws(()=>submitBoard(s,0,full))
 bonusAct(s,s.rep[0],'bingoEdit',{version:2,team:0})
 assert.throws(()=>bonusAct(s,'H','bingoCall',{number:3}))
 submitBoard(s,0,full.slice().reverse())
 assert.deepEqual(view(s,member).numbers,full.slice().reverse())
})
test('A → B → C: only the current captain can call, once, after all boards are ready',()=>{
 const s=simulated(config)
 go(s,'P06');bonusAct(s,'H','bonusStart',{game:'bingo'})
 submitBoard(s,0,numbersFrom(1));submitBoard(s,1,numbersFrom(11))
 const call=(actor,number)=>bonusAct(s,actor,'bingoCall',{number})
 const teamMate=s.players.find(p=>p.team===0&&p.id!==s.rep[0]).id
 assert.equal(view(s,'S').turn,null)
 assert.throws(()=>call(s.rep[0],50))
 submitBoard(s,2,numbersFrom(1))
 const checkTurn=t=>{
  for(const actor of ['H','S',...s.players.map(p=>p.id)]){
   const out=view(s,actor)
   assert.equal(out.turn,t)
   assert.equal(!!out.canCall,actor===bingoLeaders(s)[t])
  }
 }
 checkTurn(0)
 for(const actor of [teamMate,s.rep[1],s.rep[2],'H','S'])assert.throws(()=>call(actor,50))
 for(const number of [0,51,3.5,'50'])assert.throws(()=>call(s.rep[0],number))
 const serial=s.bonus.serial
 bonusAct(s,s.rep[1],'bingoEdit',{team:1,version:1})
 assert.equal(view(s,'S').turn,null)
 assert(!view(s,s.rep[0]).canCall)
 assert.throws(()=>call(s.rep[0],50))
 submitBoard(s,1,numbersFrom(11))
 assert.throws(()=>bonusAct(s,s.rep[0],'bingoCall',{serial,number:1}))
 call(s.rep[0],50)
 checkTurn(1)
 assert.deepEqual(view(s,'S').grids.map(p=>p.marked.filter(Boolean).length),[0,0,0])
 assert.throws(()=>call(s.rep[1],50))
 assert.throws(()=>call(s.rep[0],1))
 assert.throws(()=>bonusAct(s,s.rep[0],'bingoEdit',{team:0,version:1}))
 assert.throws(()=>bonusAct(s,s.rep[1],'bingoPick',{number:1}))
 call(s.rep[1],1)
 checkTurn(2)
 assert.deepEqual(view(s,'S').grids.map(p=>p.marked.filter(Boolean).length),[1,0,1])
 call(s.rep[2],13)
 checkTurn(0)
 assert.deepEqual(view(s,'S').grids.map(p=>p.marked.filter(Boolean).length),[2,1,2])
 assert.deepEqual(s.bonus.called,[50,1,13])
 const old=s.rep[0]
 bonusAct(s,'H','rep',{player:teamMate})
 checkTurn(0)
 assert.throws(()=>call(old,2))
 call(teamMate,2)
 checkTurn(1)
})
test('Changing the leader transfers the unfinished board and revokes the previous leader',()=>{
 const s=simulated(config);go(s,'P06');bonusAct(s,'H','bonusStart',{game:'bingo'})
 const old=s.rep[0],other=s.players.find(p=>p.team===0&&p.id!==old).id
 submitBoard(s,0,[44,...Array(24).fill(null)],false)
 bonusAct(s,'H','rep',{player:other})
 assert.equal(view(s,other).numbers[0],44)
 assert(!view(s,old).canSend)
 assert.throws(()=>bonusAct(s,old,'bingoBoard',{team:0,numbers:numbersFrom(1),ready:true,version:1}))
 submitBoard(s,0,numbersFrom(26))
 assert.equal(s.bonus.ready[0],true)
})
test('Bingo locks the first three lines including both diagonals; simultaneous winners get the award only once',()=>{
 const s=simulated(config)
 go(s,'P08',0)
 s.lockedUntil[1]=20000
 bonusAct(s,'H','bonusStart',{game:'bingo'})
 const b=s.bonus
 submitBoard(s,0,numbersFrom(1))
 submitBoard(s,1,numbersFrom(1).reverse())
 submitBoard(s,2,numbersFrom(26))
 const call=number=>bonusAct(s,s.rep[b.called.length%3],'bingoCall',{number})
 for(const number of [1,7,19,25,5,9,17,21,11,12,14,15])call(number)
 assert(view(s,'S').grids.every(x=>x.lines===0))
 call(13)
 assert.deepEqual(view(s,'S').grids.map(x=>x.lines),[3,3,0])
 assert.deepEqual(b.winners,[0,1])
 assert.throws(()=>call(2))
 assert.equal(view(s,'S').turn,null)
 assert(s.rep.every(id=>!view(s,id).canCall))
 assert(!view(s,s.rep[0]).canSend)
 assert.deepEqual(room.board(s).map(x=>x.total),[2,2,0])
 const replay=structuredClone(s)
 assert.throws(()=>act(replay,s.rep[0],'bingoAgain'))
 act(replay,'H','bonusRecap',{show:true})
 act(replay,'H','bingoAgain',{},36000)
 assert.equal(replay.bonus.round,2)
 assert.equal(replay.bonus.started,b.started)
 assert.deepEqual(replay.bonus.ready,[false,false,false])
 assert.deepEqual(replay.bonus.called,[])
 assert.deepEqual(replay.bonus.winners,[])
 assert(replay.bonus.boards.flat().every(n=>n===null))
 assert.deepEqual(replay.scores,s.scores)
 assert.deepEqual(bingoLeaders(replay),bingoLeaders(s))
 assert.throws(()=>act(replay,'H','bingoAgain'))
 bonusAct(replay,'H','bonusEnd',{},41000)
 assert.equal(replay.lockedUntil[1],50000)
 bonusAct(s,'H','bonusEnd',{},41000)
 assert.equal(s.lockedUntil[1],50000)
 assert.equal(s.phase,0)
 go(s,'P09',1)
 assert.match(view(s,'S').html,/보너스/)
 assert.match(view(s,'H').script.say,/보너스/)
 assert.throws(()=>act(s,'H','correct',{id:'bingo',q:0,team:0,points:3,reason:'오류'}))
 act(s,'H','correct',{id:'bingo',q:0,team:0,points:1,reason:'오류'})
 assert.equal(room.board(s)[0].t,1)
})
test('Song controls, first buzzer, retry, manual judgement and separate scoring across games',()=>{
 const s=simulated(config)
 go(s,'P05');act(s,s.rep[0],'buzz')
 const prior=structuredClone(room.round(s).buzz)
 const host=(type,fields)=>bonusAct(s,'H',type,fields)
 const buzz=i=>bonusAct(s,s.rep[i],'songBuzz')
 host('bonusStart',{game:'song'})
 assert(!view(s,'S').answer)
 assert.throws(()=>buzz(1))
 host('songPlay')
 assert.throws(()=>bonusAct(s,s.players.find(p=>!s.rep.includes(p.id)).id,'songBuzz'))
 buzz(1);assert.throws(()=>buzz(0))
 assert.equal(view(s,'S').buzzTeam,1)
 assert.throws(()=>host('songNext'))
 host('songJudge',{ok:false})
 assert.throws(()=>buzz(1))
 buzz(0);assert.equal(room.due(s,86410000),false);assert(!room.tick(s,86410000))
 assert.equal(view(s,'S').buzzTeam,0)
 assert.throws(()=>buzz(2))
 bonusAct(s,'H','songJudge',{ok:false},86410001)
 assert.deepEqual(s.bonus.locked,[1,0])
 host('songPlay');buzz(1)
 host('songJudge',{ok:true,answer:'<track>'})
 assert.match(view(s,'S').html,/&lt;track&gt;/)
 assert.equal(view(s,s.rep[1]).answer,'<track>')
 assert.throws(()=>host('songJudge',{ok:true,answer:'<track>'}))
 host('songNext');assert.equal(s.bonus.number,2)
 assert(!JSON.stringify(view(s,'S')).includes('track>'))
 host('songReveal',{answer:'두 번째'})
 assert.equal(room.board(s)[0].total,1)
 bonusAct(s,'H','bonusEnd',{},31000)
 assert.deepEqual(room.round(s).buzz,prior)
 assert.equal(view(s,'H').buzzTeam,0)
 act(s,'H','judge',{ok:false},31500)
 host('bonusStart',{game:'song'})
 host('songPlay');buzz(1);host('songJudge',{ok:true,answer:'또 한 곡'})
 host('bonusEnd')
 assert.equal(room.board(s,false)[0].total,2)
})
test('Interrupt and resume every slide, including paused, featured and shuffled scenes',()=>{
 for(const item of room.index)for(let i=0;i<item.steps.length;i++){
  const s=simulated(config)
  if(item.id==='T09'&&i>=2){go(s,'T09',1);act(s,0,'answer',{pick:0})}
  go(s,item.id,i)
  if(s.id==='P11')act(s,'H','feature',{index:0})
  if(i%2)act(s,'H','pause')
  const saved=structuredClone(s)
  bonusAct(s,'H','bonusStart',{game:'song'})
  assert(!room.tick(s,131000))
  bonusAct(s,'H','bonusEnd',{},131000)
  for(const k of ['id','step','phase','left','paused','polls','finish','featuredLetter','scores'])assert.deepEqual(s[k],saved[k],item.id+' '+k)
  assert.equal(s.until,saved.until?saved.until+120000:0)
 }
})
test('Opening bingo rehearsal can resume with the same boards, captain seats and turn after a restart',()=>{
 const members=[0,1,2].map(t=>Array.from({length:7},(_,i)=>3*i+t))
 const rep=[12,16,11],boards=[numbersFrom(10),numbersFrom(15),numbersFrom(1)]
 const saved={members,rep,boards,ready:[true,true,true],called:[13,16,10,35],auto:true,rev:35,epoch:1}
 const practice=require('../server/practice')('http://127.0.0.1',saved)
 const h=practice.snapshot('H')
 assert.deepEqual(h.called,saved.called)
 assert.equal(h.turn,1)
 assert.equal(h.rev,36)
 for(const [i,id] of rep.entries()){
  const p=practice.snapshot('M',id)
  assert.equal(p.canCall,i===1)
  assert.equal(p.team,i)
  assert.deepEqual(p.numbers,boards[i])
  assert.deepEqual(p.members.map(m=>m.name),members[i].map(n=>'연습'+String(n+1).padStart(2,'0')))
 }
 practice.handle('/practice/action',{role:'H',type:'bonusEnd',epoch:h.epoch})
 assert.equal(practice.snapshot('H').id,'IN')
})
test('Practice: auto prepares other teams, keeps partial boards and never calls numbers',()=>{
 const practice=require('../server/practice')('http://127.0.0.1')
 const read=()=>practice.snapshot('H')
 const action=(type,data={},t=10000)=>practice.handle('/practice/action',{role:'H',epoch:read().epoch,type,...data},t)
 action('move',{id:'P03',step:0});action('bonusStart',{game:'bingo'})
 practice.tick(14000);practice.tick(18000)
 assert.deepEqual(read().ready,[false,true,true])
 practice.handle('/practice/action',{role:'M',seat:read().rep[0],type:'bingoBoard',epoch:read().epoch,team:0,numbers:[50,...Array(24).fill(null)],version:0,ready:false},18500)
 assert.throws(()=>action('fill',{},19000))
 assert.equal(read().grids[0].filled,1)
 practice.handle('/practice/action',{role:'M',seat:read().rep[0],type:'bingoBoard',epoch:read().epoch,team:0,numbers:numbersFrom(26),version:1,ready:true},20000)
 for(const type of ['reset','replay','ballot'])assert.throws(()=>action(type))
 practice.tick(25000);assert.equal(read().called.length,0)
 assert.throws(()=>action('bingoCall',{serial:read().serial,number:50},26000))
 for(const [i,number] of [50,30,2,27].entries()){
  assert.equal(read().turn,i%3)
  practice.handle('/practice/action',{role:'M',seat:read().rep[i%3],type:'bingoCall',epoch:read().epoch,serial:read().serial,number},26000+i)
 }
 assert.deepEqual(read().called,[50,30,2,27])
 action('bonusEnd',{},27000)
 assert.equal(read().id,'P03');assert.equal(read().until,57000)
})

test('Optional bingo and song have independent skips and return to the agenda after scheduled play',()=>{
 const s=simulated(config)
 const host=(type,params)=>bonusAct(s,'H',type,params)
 const start=game=>host('bonusStart',{game,scheduled:true})
 const skip=()=>act(s,'S','slide',{dir:1,confirm:true})
 go(s,'P08',1)
 const i=room.index.findIndex(o=>o.id==='P08')
 assert.deepEqual(room.index.slice(i,i+5).map(o=>o.id),['P08','P08S','P08X','P08Y','P08B'])
 assert.throws(()=>start('bingo'))
 skip();assert.equal(s.id,'P08S');assert(view(s,'S').recap)
 skip();assert.equal(view(s,'H').game,'bingo')
 assert.throws(()=>start('song'))
 assert.throws(()=>act(s,'S','slide',{dir:1}),/건너/)
 skip();assert.equal(view(s,'H').game,'song')
 skip();assert.equal(s.id,'P08B')
 assert.deepEqual(s.scores,{})
 go(s,'P08X')
 start('bingo')
 assert.equal(view(s,'H').scheduledNext,'노래 맞히기')
 host('bonusEnd')
 assert.equal(s.id,'P08Y')
 start('song')
 assert.equal(view(s,'H').scheduledNext,'End Credits')
 host('songPlay');bonusAct(s,s.rep[2],'songBuzz')
 host('songJudge',{ok:true,answer:'연습곡'})
 host('bonusEnd')
 assert.equal(s.id,'P08B')
 assert.equal(room.board(s)[0].t,2)
 assert.equal(room.board(s)[0].total,1)
 go(s,'P08X');host('bonusStart',{game:'song'})
 assert.equal(view(s,'H').scheduledNext,undefined)
 host('bonusEnd');assert.equal(s.id,'P08X')
 go(s,'P08B');assert.equal(room.board(s)[0].total,1)
})
test('Host minutes start relative to each break, survive pause, and never advance the room',()=>{
 const now=Date.parse('2026-12-22T14:57:00+09:00')
 const s=simulated({...config,mode:'본행사'})
 for(const [id,minutes] of [['P01',7],['P06',12]]){
  const previous=s.id
  for(const bad of [0,0.5,181,'9',null]){
   assert.throws(()=>act(s,'H','move',{id,step:0,minutes:bad},now))
   assert.equal(s.id,previous)
  }
  act(s,'H','move',{id,step:0,minutes},now)
  const clock=id==='P01'?'15:04':'15:09'
  assert.equal(s.until,now+minutes*60000)
  assert.equal(view(s,'H').breaks[id],minutes)
  assert.match(view(s,'S').html,new RegExp(id==='P01'?clock+' 시작 예정':minutes+'분 휴식 · '+clock))
  assert(view(s,0).detail.includes(clock))
  if(id==='P06')assert(view(s,'H').script.say.includes(clock))
  for(const actor of ['S',0])assert.throws(()=>act(s,actor,'breakTime',{minutes:2},now))
  act(s,'H','pause',{},now+1000);assert.equal(s.left,minutes*60000-1000)
  act(s,'H','pause',{},now+61000);assert.equal(s.until,now+(minutes+1)*60000)
  act(s,'H','breakTime',{minutes:3},now+120000)
  assert.equal(s.until,now+300000)
  assert.match(view(s,'S').html,id==='P01'?/15:02 시작 예정/:/3분 휴식 · 15:02/)
  assert(room.tick(s,s.until));assert.equal(s.until,0);assert.equal(s.id,id)
 }
 go(s,'T18');assert.throws(()=>act(s,'H','breakTime',{minutes:10}))
})
test('A late drawing judgement cannot award the next team',()=>{
 const s=simulated(config);go(s,'P07')
 act(s,s.rep[0],'buzz');assert(!room.tick(s,15000))
 act(s,'H','judge',{ok:false,team:0},15050)
 act(s,s.rep[1],'buzz',{},15100)
 assert.throws(()=>act(s,'H','judge',{ok:true,team:0},15150),/답변 팀/)
 assert.equal(view(s,'H').buzzTeam,1)
 act(s,'H','judge',{team:1,ok:true},15200)
 assert.deepEqual(s.scores['P07-0'],[0,7,0])
})

test('A completed rehearsal retains its teams and bonus score when the next scheduled game starts',()=>{
 const members=[0,1,2].map(t=>Array.from({length:7},(_,i)=>3*i+t))
 const cards=members.map(()=>[3,1,2,4,5,6,0])
 const scores={'bingo-0':[0,2,0],'P03-0':[3,1,0]}
 const afterRound={id:'P08',step:1,teamNames:['라임','포도','사과'],traits:['첫째','둘째','셋째'],scores,phase:0,solved:[false,false,false],support:[0,0,0]}
 const saved={members,cards,rep:[12,16,11],auto:false,rev:11,epoch:7,afterRound}
 const practice=require('../server/practice')('http://127.0.0.1',saved)
 const host=()=>practice.snapshot('H')
 const act=(type,fields={},seat)=>{
  const h=host()
  practice.handle('/practice/action',{type,epoch:h.epoch,serial:h.serial,role:seat==null?'H':'M',seat,...fields})
 }
 assert.equal(host().until,0);assert.deepEqual(host().scores,scores)
 assert.deepEqual(practice.snapshot('M',0).card,require('../server/content').clues[0][3].slice(1))
 act('move',{id:'P08Y',step:0})
 act('bonusStart',{game:'song',scheduled:true})
 act('songPlay');act('songBuzz',{},11);act('songJudge',{ok:true,answer:'연습'})
 act('bonusEnd')
 assert.equal(host().id,'P08B')
 assert.deepEqual(host().scores,{...scores,'song-1':[0,0,1]})
})

test('Open registration balances large teams, displays only nicknames and keeps seven distinct clues',()=>{
 const {join}=require('../server/room')
 const s=initial(config),ids=[]
 for(let n=0;n<58;n++)ids.push(join(s,'입장자'+n,null).id)
 go(s,'P01')
 assert.equal(s.players.length,58)
 assert.equal(new Set(s.players.map(p=>p.member??p.id)).size,58)
 assert.equal(view(s,ids[0]).me,'입장자0')
 assert.equal(view(s,ids[57]).me,'입장자57')
 go(s,'P01',1);room.tick(s,s.until)
 assert.equal((view(s,'S').html.match(/data-member=/g)||[]).length,58)
 const prior=s.players.map(p=>[p.team,p.seat,p.card])
 const sizes=()=>[0,1,2].map(t=>s.players.filter(p=>p.team===t).length)
 assert.deepEqual(sizes(),[20,19,19])
 for(let n=58;n<61;n++){ids.push(join(s,'입장자'+n,null).id)}
 assert.deepEqual(sizes(),[21,20,20])
 assert.deepEqual(s.players.slice(0,58).map(p=>[p.team,p.seat,p.card]),prior)
 for(const team of [0,1,2]){
  const row=s.players.filter(p=>p.team===team)
  assert.equal(new Set(row.map(p=>p.card)).size,7)
  assert.equal(new Set(row.map(p=>p.seat)).size,row.length)
  assert.equal(s.players[s.rep[team]].team,team)
 }
 go(s,'P03')
 for(const id of ids)act(s,id,'answer',{value:config.who[0].answer})
 assert.equal(view(s,'H').target,61)
 assert(view(s,'H').complete)
 act(s,'H','close')
 assert.deepEqual(s.scores['P03-0'],[21,20,20])
 act(s,'H','correct',{id:'P03',team:2,q:0,points:19,reason:'확인'})
 assert.throws(()=>act(s,'H','correct',{id:'P03',team:2,q:0,points:21,reason:'범위 초과'}))
 go(s,'P08')
 for(const id of ids)assert.equal(view(s,id).card.length,3)
})
test('An early unlisted guest can join even before the roster is full, including during bingo',()=>{
 const {join}=require('../server/room')
 const s=initial(config),g=join(s,'신규참석',null)
 act(s,'H','bonusStart',{game:'bingo'})
 assert.equal(s.players.length,1)
 assert(view(s,g.id).team!=null)
 const real=join(s,'늦은참석',null)
 assert(!('nameOptions' in view(s,real.id)))
 assert.equal(view(s,real.id).me,'늦은참석')
 assert.equal(view(s,real.id).team,1)
 assert.equal(view(s,g.id).me,'신규참석')
 assert.throws(()=>act(s,g.id,'identify',{guest:true}))
})
test('Host reset requires confirmation, works while paused or in a bonus, and clears the entire event',()=>{
 const {join}=require('../server/room')
 const s=initial(config)
 const me=join(s,'다시참여',null),token=me.token
 go(s,'T09',1);act(s,me.id,'ask',{value:'질문'});act(s,me.id,'answer',{pick:2})
 act(s,'H','close');go(s,'P06');act(s,'H','breakTime',{minutes:14})
 act(s,'H','pause');act(s,'H','bonusStart',{game:'bingo'})
 s.scores['P04-1']=[4,5,6];s.bonusCount=2;s.handout=true;s.phase=3
 const before=structuredClone(s)
 for(const actor of ['S',me.id])assert.throws(()=>act(s,actor,'reset',{confirm:true}))
 assert.throws(()=>act(s,'H','reset'))
 assert.deepEqual(s,before)
 act(s,'H','reset',{confirm:true})
 assert.equal(s.epoch,before.epoch+1)
 assert.throws(()=>room.act(s,'H',{type:'move',id:'P08',step:0,epoch:before.epoch}))
 const expected=initial(config)
 // The anonymous console sessions stay usable, but no participant may keep an old seat.
 for(const field of ['control','screen','epoch','players'])delete expected[field]
 const clean={...s}
 for(const field of ['control','screen','epoch','players'])delete clean[field]
 assert.deepEqual(clean,expected)
 assert.equal(s.players.length,0)
 assert.notEqual(join(s,'다시참여',null).token,token)
})
test('External host and screen need no code. Reset invalidates old mobile cookies and persists in SQLite',async()=>{
 const http=require('node:http')
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'workshop-open-'))
 const dbPath=path.join(tmp,'test.sqlite')
 let app=await launch({port:0,dbPath,config})
 // Bind only to loopback but use a non-local Host to exercise the same path as a second device.
 const request=(route,body,cookie='')=>new Promise((resolve,reject)=>{
  const r=http.request(app.origin+route,{method:'POST',headers:{host:'workshop.test',origin:'http://workshop.test',cookie,'content-type':'application/json'}},res=>{
   let data=''
   res.on('data',chunk=>data+=chunk)
   res.on('end',()=>resolve({status:res.statusCode,cookie:res.headers['set-cookie']?.[0]?.split(';')[0],...JSON.parse(data)}))
  })
  r.on('error',reject);r.end(JSON.stringify(body))
 })
 try{
  const h=await request('/session',{role:'H'}),s=await request('/session',{role:'S'}),m=await request('/session',{role:'M',name:'어디서나'})
  for(const r of [h,s,m])assert.equal(r.status,200)
  const post=(role,type,epoch,cookie,fields={})=>request('/action',{role,type,epoch,...fields},cookie)
  assert.equal((await post('S','slide',0,s.cookie,{dir:1})).status,200)
  assert.equal((await post('H','move',1,h.cookie,{id:'T09',step:1})).status,200)
  assert.equal((await post('M','answer',2,m.cookie,{pick:1})).status,200)
  assert.equal((await post('S','reset',2,s.cookie,{confirm:true})).status,403)
  assert.equal((await post('M','reset',2,m.cookie,{confirm:true})).status,400)
  assert.equal((await post('H','reset',2,h.cookie,{confirm:true})).status,200)
  assert.equal((await request('/session',{role:'M'},m.cookie)).status,401)
  app.close();app=await launch({port:0,config,dbPath})
  const db=new (require('node:sqlite').DatabaseSync)(dbPath,{readOnly:true})
  const row=JSON.parse(db.prepare('SELECT body FROM room WHERE id=1').get().body);db.close()
  assert.equal(row.id,'IN');assert.equal(row.step,0);assert.deepEqual(row.polls,{})
  assert.equal((await request('/session',{role:'M',name:'어디서나'})).status,200)
  assert.equal((await request('/session',{role:'M'},m.cookie)).status,401)
 }finally{
  app.close()
  for(const name of fs.readdirSync(tmp))if(name.startsWith('test.sqlite'))fs.unlinkSync(path.join(tmp,name))
  fs.rmdirSync(tmp)
 }
})

test('Eight managed questions use the supplied order, hide private previews and reveal hints on request',()=>{
 const who=Array.from({length:8},(_,i)=>({
  question:'사진의 주인공은?',hints:['단서 하나','단서 둘'],example:false,managed:true,
  choices:['가','나','다'],answer:'C',photo:'0'+(i+1)+'.jpg',photoApproved:true
 }))
 const conf={...config,who},r=createRoom(conf),s=initial(conf,true)
 const render=require('../server/views')(r,['local'],'local')
 const get=a=>render.forActor(s,a,render.status(s,0),new Set(),0)
 const send=(actor,type,params={})=>r.act(s,actor,{epoch:s.epoch,type,...params})
 const move=step=>send('H','move',{id:'P03',step,confirm:true})
 assert.equal(r.map.P03.steps.length,16)
 assert.throws(()=>move(16))
 move(0)
 assert.match(get('S').html,/단서 하나/)
 assert(!get('S').html.includes('/who-photo/'))
 s.photoSlots={0:true,7:true}
 for(const i of [0,7]){
  move(2*i)
  assert.match(get('S').html,new RegExp('0'+(i+1)+' / 08'))
  // Long-lived /m tabs render both the mirror and the answer from native HTML.
  const src=' src="/who-photo/0'+(i+1)+'"'
  for(const part of [get(0).visual,get(0).html,get('S').html])assert(part.includes(src))
  assert(!JSON.stringify(get(0)).includes('단서 하나'))
  for(const step of [2*i,2*i+1]){
   const preview=render.preview(s,'P03',step,0)
   assert(!preview.includes('/who-photo/'))
   assert(preview.includes('photoPending'))
  }
  assert.throws(()=>send(0,'whoHint'))
  send('H','whoHint')
  assert.match(get('S').html,/단서 하나/)
  assert.doesNotMatch(get('S').html,/단서 둘/)
  assert.deepEqual(get(0).story,['단서 하나'])
  send('H','whoHint')
  assert.deepEqual(get(0).story,who[i].hints)
  assert.throws(()=>send('H','whoHint'))
  send(0,'answer',{value:'C'})
  assert(get(0).submitted&&get(0).visual.includes(src)&&get(0).html.includes(src))
  send('H','close')
  assert(get(0).visual.includes(src)&&get(0).html.includes(src))
  assert.equal(get(0).hit,true)
  assert.equal(get(0).points,1)
 }
 assert.equal(r.board(s)[0].total,2)
 assert.throws(()=>send('H','correct',{id:'P03',q:8,team:0,points:0,reason:'범위 밖'}))
})

test('Only the projector receives the song cue, and only until the first buzz or stop',()=>{
 const s=simulated(config)
 const host=(type,fields)=>bonusAct(s,'H',type,fields)
 host('bonusStart',{game:'song'})
 for(const clip of [{index:-1,seconds:3},{index:17,seconds:5},{index:1,seconds:2}]){
  assert.throws(()=>host('songPlay',{clip}))
 }
 for(const seconds of [1,3,5]){
  host('songPlay',{clip:{index:16,seconds,title:'private',url:'ignored'}})
  assert.deepEqual(view(s,'S').clip,{index:16,seconds,serial:s.bonus.serial})
  assert.equal(view(s,0).clip,undefined)
  assert(!JSON.stringify(view(s,'S')).includes('private'))
  if(seconds===5)bonusAct(s,s.rep[0],'songBuzz')
  else host('songStop')
  assert.equal(view(s,'S').clip,undefined)
 }
})

test('Team TMI runs before photos with separate answer keys, results and corrections',()=>{
 const tmi=Array.from({length:21},(_,i)=>({
  question:'두 가지 TMI의 주인공은?',hints:['첫 번째 단서 '+i,'두 번째 단서 '+i],
  choices:['가','나','다'],answer:'ABC'[i%3],example:false
 }))
 const who=Array.from({length:8},(_,i)=>({
  question:'사진 속 주인공은?',photo:'0'+(i+1)+'.jpg',photoApproved:true,managed:true,
  hints:['추가 단서','마지막 단서'],choices:['라','마','바'],answer:'C',example:false
 }))
 const conf={...config,tmi,who},r=createRoom(conf),s=initial(conf,true)
 const render=require('../server/views')(r,['local'],'local')
 const get=actor=>render.forActor(s,actor,render.status(s,0),new Set(),0)
 const send=(actor,type,params={})=>r.act(s,actor,{epoch:s.epoch,type,...params},1000)
 const forward=()=>send('S','slide',{dir:1,confirm:true})
 s.photoSlots=Object.fromEntries(who.map((_,i)=>[i,true]))
 assert.equal(r.map.P03T.steps.length,42)
 assert.equal(r.map.P03.steps.length,16)
 assert.throws(()=>createRoom({...conf,tmi:[{...tmi[0],hints:['누락']}]}))
 send('H','move',{id:'P02',step:1,confirm:true})
 assert.match(get('H').script.say,/29문제/)
 forward()
 const team=s.players[0].team
 for(const [i,item] of tmi.entries()){
  assert.equal(s.id,'P03T')
  assert.equal(s.step,2*i)
  const m=get(0),screen=get('S')
  assert.deepEqual(m.opts,item.choices)
  assert.deepEqual(m.story,item.hints)
  assert.equal(m.visual,undefined)
  assert.equal(m.until,31000)
  assert.equal(m.submitted,false)
  assert(m.canSend)
  assert.equal(m.idx,String(i+1).padStart(2,'0')+' / 21')
  for(const hint of item.hints)assert(screen.html.includes(hint))
  for(const role of [m,screen]){
   assert(!('whoItem' in role||'answer' in role||'privateNote' in role))
   assert(!JSON.stringify(role).includes('who-photo'))
  }
  assert.match(get('H').privateNote,new RegExp('^'+item.answer))
  assert.throws(()=>send('H','whoHint'))
  send(0,'answer',{value:item.answer})
  if(i%2)send('H','close')
  else assert(r.tick(s,31001))
  assert.equal(get(0).hit,true)
  assert.equal(get(0).points,1)
  assert.equal(s.scores['P03T-'+i][team],1)
  assert.equal(get('S').scoreboard.rows[team].total,i+1)
  forward()
 }
 assert.equal(s.id,'P03')
 assert.equal(s.step,0)
 assert.equal(get(0).submitted,false)
 assert.match(get(0).visual,/who-photo\/01/)
 assert.equal(get(0).idx,'01 / 08')
 assert.equal(get(0).story,undefined)
 send(0,'answer',{value:'C'})
 send('H','close')
 assert.equal(s.scores['P03-0'][team],1)
 assert.equal(s.scores['P03T-0'][team],1)
 assert.equal(get(0).hit,true)
 assert.equal(get('H').scoreboard.rows[team].total,22)
 send('H','correct',{id:'P03T',q:0,team,points:0,reason:'정정'})
 assert.equal(s.scores['P03-0'][team],1)
 assert.throws(()=>send('H','correct',{id:'P03T',q:21,team,points:0,reason:'범위 밖'}))
 send('H','move',{id:'P03',step:15})
 forward()
 assert.equal(s.id,'P03S')
 const board=get('S').scoreboard
 assert.equal(board.rows[team].tmiPoints,20)
 assert.equal(board.rows[team].points[board.active],21)
 assert.equal(board.rows[team].total,21)
 assert.equal(r.board(s)[0].total,21)
})
