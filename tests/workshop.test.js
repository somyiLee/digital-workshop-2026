'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const config=require('../event.sample.json')
const {initial,join,createRoom}=require('../server/room')
const {attendees,members,bingoLeaders}=require('../server/teams')
const room=createRoom(config)
const views=require('../server/views')(room,['http://127.0.0.1:8788/m'],'demo')
const view=(s,actor)=>views.forActor(s,actor,views.status(s,0),new Set(),0)
const act=(s,a,type,params={})=>room.act(s,a,{epoch:s.epoch,serial:s.bonus?.serial,type,...params})
const move=(s,id,step=0)=>act(s,'H','move',{id,step,confirm:true})
function fixture(n){
 const s=initial(config)
 // A legacy slot without a login token must never get a team or a clue.
 s.players.push({id:0,name:'guest0',token:'',team:null})
 for(let i=1;i<=n;i++)join(s,'guest'+i)
 move(s,'P01')
 return s
}
test('Only signed-in nicknames are drawn, also on a redraw, and all seven clues remain available',()=>{
 const empty=fixture(0)
 assert.throws(()=>move(empty,'P01',1),/닉네임/)
 for(const size of [1,2,3,5,9,13,17,19,20,21,22,25,53]){
  const s=fixture(size)
  assert.equal(view(s,'H').confirmed,size)
  move(s,'P01',1)
  for(let n=0;n<2;n++){
   const tiles=()=>view(s,'S').html.match(/class="nameTile/g)||[]
   assert.equal(tiles().length,size)
   assert(!view(s,'S').html.includes('guest0'))
   if(size<21)assert(!view(s,'S').html.includes(config.roster[0]))
   room.tick(s,s.until)
   assert.equal(tiles().length,size)
   const host=view(s,'H')
   assert.equal(host.roster.length,size)
   assert(host.roster.every(r=>r.member===r.name))
   assert.equal(host.roster.filter(r=>r.rep).length,Math.min(3,size))
   assert.throws(()=>act(s,'H','rep',{player:0}))
   assert.throws(()=>act(s,'H','bingoCaptain',{player:0}))
   assert.equal(s.players[0].team,null)
   if(!n)act(s,'H','shuffle')
  }
  const allocation=attendees(s).map(p=>[p.id,p.team,p.seat,p.card])
  const oldReps=s.rep.slice()
  const late=join(s,'late')
  assert.equal(view(s,'H').roster.length,size+1)
  assert(Number.isInteger(late.team))
  assert.deepEqual(attendees(s).slice(0,-1).map(p=>[p.id,p.team,p.seat,p.card]),allocation)
  oldReps.forEach((id,t)=>{if(id!=null)assert.equal(s.rep[t],id)})
  const sizes=[0,1,2].map(t=>members(s,t).length)
  assert(Math.max(...sizes)-Math.min(...sizes)<=1)
  move(s,'P08')
  assert.equal(view(s,late.id).pickName,undefined)
  assert.equal(view(s,0).card,undefined)
  for(const t of [0,1,2]){
   const group=members(s,t)
   if(!group.length)continue
   const clues=group.flatMap(p=>{
    const data=view(s,p.id)
    return [data.card,...(data.extraCards||[])].map(c=>c.join('/'))
   })
   assert.equal(new Set(clues).size,7)
  }
  move(s,'P03')
  assert.equal(view(s,'H').target,size+1)
  assert.throws(()=>act(s,0,'answer',{value:'A'}))
 }
})
test('The retired name-picker cannot change a nickname, team, card or captain',()=>{
 const s=fixture(6)
 move(s,'P01',1);room.tick(s,s.until)
 const saved=s.players.map(({team,seat,card,name})=>[team,seat,card,name])
 const reps=s.rep.slice()
 assert.throws(()=>act(s,2,'identify',{member:0}))
 assert.deepEqual(s.players.map(({team,seat,card,name})=>[team,seat,card,name]),saved)
 assert.deepEqual(s.rep,reps)
 assert.throws(()=>act(s,3,'identify',{member:0}))
 assert.equal(view(s,2).me,'guest2')
 assert.equal(view(s,'H').roster.length,6)
})
test('Bingo preselection, phone handoff, host override and out-of-turn transfers preserve boards and points',()=>{
 const s=fixture(10)
 move(s,'P08X')
 const [a,b,c]=members(s,0).map(p=>p.id),outsider=s.rep[1]
 const base=s.rep.slice()
 s.scores['P07-0']=[7,0,0]
 act(s,'H','bingoCaptain',{player:b,team:0})
 assert.deepEqual(s.rep,base)
 act(s,'H','bonusStart',{game:'bingo',scheduled:true})
 assert.equal(view(s,'H').rep[0],b)
 assert.throws(()=>act(s,a,'bingoCaptain',{player:c}))
 assert.throws(()=>act(s,b,'bingoCaptain',{player:outsider}))
 assert.throws(()=>act(s,b,'bingoCaptain',{player:0}))
 const board=[45,...Array(24).fill(null)]
 act(s,b,'bingoBoard',{team:0,version:0,ready:false,numbers:board})
 act(s,b,'bingoCaptain',{player:c,previous:b,team:0})
 assert.deepEqual(view(s,c).numbers,board)
 assert.equal(view(s,b).canSend,false)
 assert.equal(view(s,c).canSend,true)
 assert.throws(()=>act(s,'H','bingoCaptain',{player:a,previous:b,team:0}))
 assert.throws(()=>act(s,b,'bingoBoard',{team:0,version:1,ready:false,numbers:board}))
 const full=Array.from({length:25},(_,i)=>i+1)
 for(const t of [0,1,2])act(s,bingoLeaders(s)[t],'bingoBoard',{team:t,version:s.bonus.versions[t],ready:true,numbers:full})
 for(let i=1;i<=15;i++){
  const before=structuredClone(s.bonus)
  const old=bingoLeaders(s)[0],next=old===b?c:b
  act(s,'H','bingoCaptain',{player:next})
  for(const key of ['boards','ready','called','winners'])assert.deepEqual(s.bonus[key],before[key])
  const t=(i-1)%3
  assert.equal(view(s,'H').turn,t)
  assert.throws(()=>act(s,old,'bingoCall',{number:i}))
  act(s,bingoLeaders(s)[t],'bingoCall',{number:i})
 }
 assert.deepEqual(s.bonus.winners,[0,1,2])
 const points=room.board(s)
 act(s,'H','bingoCaptain',{player:a})
 assert.deepEqual(room.board(s),points)
 act(s,'H','bonusEnd')
 assert.deepEqual(s.rep,base)
 assert.deepEqual(room.board(s),points)
 assert.deepEqual(points.map(r=>r.total),[9,2,2])
})
test('Legacy v4 rooms discard absent slots without changing existing sessions, game boards, scores or clues',()=>{
 const s=initial(config,true)
 s.practice=false;delete s.attendanceVersion
 s.players.forEach((p,i)=>Object.assign(p,{team:i%3,seat:Math.floor(i/3),card:Math.floor(i/3),token:i>3&&i<=12?'cookie'+i:'',linked:i>3&&i<=11}))
 s.rep=[0,1,2];s.drawnAt=1;s.id='P08X';s.scores['P05-1']=[0,2,0]
 act(s,'H','bonusStart',{game:'bingo'})
 const boards=structuredClone(s.bonus.boards)
 assert(room.upgrade(s))
 assert(!room.upgrade(s))
 assert.deepEqual(s.scores['P05-1'],[0,2,0])
 assert.deepEqual(s.bonus.boards,boards)
 assert.equal(view(s,'H').roster.length,9)
 assert(s.rep.every(id=>id>=4&&id<=11))
 assert.equal(view(s,12).me,'연습13');assert.equal(view(s,12).pickName,undefined)
 for(const p of attendees(s)){
  assert.equal(p.card,Math.floor(p.id/3))
  assert.equal(p.token,'cookie'+p.id)
 }
})
const source=name=>fs.readFileSync(path.join(__dirname,'../public',name+'.js'),'utf8')
test('Photo loader shares in-flight and displayed private photos, drops them on exit and never prefetches them',async()=>{
 let nodes=[],requests=0,dropped=0
 const box=vm.createContext({window:{addEventListener(){}},document:{querySelectorAll:()=>nodes},
  navigator:{},Image:class {set src(url){assert(url.startsWith('/assets/'))}},AbortController,
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>dropped++},
  fetch:async(path,options)=>{assert.equal(options.cache,'no-store');requests++;return {ok:true,blob:async()=>({})}}})
 const loader=vm.runInContext(source('photos')+'\nworkshopPhotos',box)
 const markup='<img class="albumPic" src="/who-photo/04" alt="어린 시절 사진">'
 const prepared=loader.prepare(markup)
 assert(prepared.includes(' data-photo="/who-photo/04"'))
 assert(!prepared.includes(' src="/who-photo/04"'))
 assert.equal(loader.prepare('<img src="/assets/cover.webp">'),'<img src="/assets/cover.webp">')
 box.URL.createObjectURL=null
 assert.equal(loader.prepare(markup),markup)
 box.URL.createObjectURL=()=> 'blob:test'
 const photo=()=>({dataset:{photo:'/who-photo/04'}})
 loader.sync('P02')
 assert.equal(requests,0)
 nodes=[photo(),photo()];loader.sync('P03')
 nodes=[photo(),photo()];loader.sync('P03')
 await new Promise(resolve=>setImmediate(resolve))
 assert(nodes.every(n=>n.src==='blob:test'))
 for(let i=0;i<21;i++){nodes=[photo()];loader.sync('P03');assert.equal(nodes[0].src,'blob:test')}
 assert.equal(requests,1)
 nodes=[];loader.sync('P04')
 assert.equal(dropped,1)
})
test('A failed or undecodable quiz photo can be retried without changing the answer',async()=>{
 const img={dataset:{photo:'/who-photo/01'},isConnected:true}
 let tries=0
 const box=vm.createContext({window:{addEventListener(){}},document:{querySelectorAll:()=>[img]},
  navigator:{saveData:true},AbortController,URL:{createObjectURL:()=> 'blob:'+tries,revokeObjectURL(){}},
  fetch:async path=>{assert.equal(path,img.dataset.photo);return {ok:++tries>1,blob:async()=>({})}}})
 const loader=vm.runInContext(source('photos')+'\nworkshopPhotos',box)
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 loader.sync()
 await settle()
 assert.match(img.alt,/다시/)
 img.onclick()
 await settle()
 assert.equal(img.src,'blob:2')
 img.onerror()
 assert.match(img.alt,/다시/)
 img.onclick()
 await settle()
 assert.equal(img.src,'blob:3')
 assert.equal(img.onclick,null)
 assert.equal(img.alt,'어린 시절 사진')
})
// Exercise the view functions with snapshots and no browser, network or real sessions.
function client(pathname){
 const dialog={addEventListener(){},showModal(){this.open=true},close(){this.open=false}}
 const ctx=vm.createContext({window:{addEventListener(){}},location:{pathname,search:''},URLSearchParams,
  document:{body:{},addEventListener(){},querySelector:s=>s==='#modal'?dialog:null},setInterval(){},clearTimeout,HTMLAudioElement:class {},
  fetch:()=>new Promise(()=>{}),console})
 for(const file of ['music','bonus','workshop'])vm.runInContext(source(file),ctx,{filename:file+'.js'})
 return {
  viewport(width,height){
   const surface={style:{},get clientHeight(){return parseFloat(this.style.height)}}
   const monitor={style:{},firstElementChild:{style:{}},parentElement:{clientWidth:850}}
   ctx.innerWidth=width;ctx.innerHeight=height
   ctx.document.querySelector=s=>s==='#surface'?surface:s==='.monitor'?monitor:null
   ctx.document.querySelectorAll=()=>[]
   vm.runInContext('fit()',ctx)
   const scale=+surface.style.transform.match(/scale\(([^)]+)\)/)[1]
   return [parseFloat(surface.style.width)*scale,surface.clientHeight*scale,parseFloat(monitor.style.width)/parseFloat(monitor.style.height)]
  },
  html(snapshot,selected=''){
   ctx.selected=selected
   ctx.snapshot=snapshot
   return vm.runInContext("tab=selected;bonusUI.receive(v,snapshot);v=snapshot;role==='M'?mobile():host()",ctx)
  },
  async modal(action='bonusRep'){ctx.cmd=action;await vm.runInContext("dispatch(cmd)",ctx);return dialog.innerHTML}
 }
}
test('Host and mobile controls render for empty, sparse and active teams, with a scoped captain list',async()=>{
 const h=client('/host'),m=client('/m'),s=initial(config)
 act(s,'H','bonusStart',{game:'bingo'})
 assert.match(h.html(view(s,'H')),/참석 대기/)
 assert.doesNotMatch(await h.modal(),/bonusSetRep:/)
 for(let i=0;i<6;i++){
  const p=join(s,'a'+i)
  assert.doesNotMatch(m.html(view(s,p.id)),/guestName|namePicker/)
  assert.equal(view(s,p.id).me,'a'+i)
 }
 const [old,other]=members(s,0).map(p=>p.id)
 const html=h.html(view(s,'H'))
 assert.match(html,/class="hHead[^]*data-act="bonusRep"[^]*class="hCenter"/)
 assert.doesNotMatch(html,/undefined 팀장/);assert.match(html,/a0/)
 const hostList=await h.modal()
 for(let i=0;i<6;i++)assert(hostList.includes('a'+i))
 assert.match(m.html(view(s,old)),/editableBoard/)
 const list=await m.modal()
 assert.match(list,/넘기기/)
 assert.doesNotMatch(list,/a1|a2|a4|a5/);assert.match(list,/a3/)
 act(s,old,'bingoCaptain',{player:other})
 assert.doesNotMatch(m.html(view(s,old)),/editableBoard|data-act="bonusRep"/)
 assert.match(m.html(view(s,other)),/editableBoard/)
 act(s,'H','bonusEnd')
 move(s,'P08X')
 assert.match(h.html(view(s,'H')),/data-act="bonusRep"/)
 assert.match(await h.modal(),/빙고 팀장 변경/)
})
test('No missing images in all 120 host and phone views or CSS backgrounds, including preloaded WebP files',()=>{
 const h=client('/host'),m=client('/m')
 const refs=new Set()
 const collect=html=>{for(const ref of html.matchAll(/assets\/([\w.-]+)/g))refs.add(ref[1])}
 for(const o of room.index)for(let step=0;step<o.steps.length;step++){
  const s=initial(config,true)
  move(s,o.id,step)
  collect(h.html(view(s,'H')))
  collect(m.html(view(s,0)))
 }
 const root=path.join(__dirname,'../public')
 for(const css of fs.readdirSync(root).filter(f=>f.endsWith('.css')))collect(fs.readFileSync(path.join(root,css),'utf8'))
 for(const name of refs)assert(fs.existsSync(path.join(root,'assets',name)),name)
 assert(refs.has('cover.webp')&&refs.has('childhood-samples.webp'))
})

test('All seven games show live game points and totals, in team order, across all three roles',async()=>{
 const s=initial(config,true),host=client('/host'),mobile=client('/m')
 move(s,'P03')
 s.teamNames=['<A&>','바다','새벽']
 s.scores={'P03-0':[1,2,3],'P03-3':[0,1,0],'P04-0':[0,1,2],'P05-0':[6,0,0],
  'P05-3':[6,0,0],'P07-1':[0,7,0],'P08-0':[0,0,14],'bingo-0':[2,0,0],
  'song-1':[0,1,0],'song-2':[0,1,0]}
 s.bonusCount=3
 const expected=[[1,0,6,0,0,2,0],[3,1,0,7,0,0,2],[3,2,0,0,14,0,0]]
 const check=async index=>{
  const stage=view(s,'S'),phone=view(s,s.rep[0]),h=view(s,'H')
  assert.equal(stage.scoreboard.active,index)
  assert.deepEqual(stage.scoreboard,phone.scoreboard)
  assert.deepEqual(stage.scoreboard,h.scoreboard)
  assert.deepEqual(stage.scoreboard.rows.map(r=>r.points),expected)
  assert.deepEqual(stage.scoreboard.rows.map(r=>r.total),[9,13,19])
  assert.equal((stage.html.match(/class="scoreTeam"/g)||[]).length,3)
  for(const [t,pts] of expected.entries()){
   const cell=stage.html.split('data-team="'+t+'">').pop().split('</div>')[0]
   assert(cell.includes('이번 게임 <em>'+pts[index]+'점</em>'))
   assert(cell.includes('누적 <em>'+pts.reduce((a,b)=>a+b)+'점</em>'))
  }
  assert(!stage.html.includes('<A&>'));assert(stage.html.includes('&lt;A&amp;&gt;'))
  assert(!('scores' in stage||'scores' in phone))
  for(const [c,v] of [[host,h],[mobile,phone]]){
   assert.match(c.html(v),/data-act="scores"/)
   const panel=await c.modal('scores')
   assert(panel.includes('class="currentGame"><th scope="row">'+stage.scoreboard.labels[index]))
   assert.match(panel,/숫자 빙고[^]*노래 맞히기[^]*누적 점수/)
   assert.equal(panel.includes('점수 정정'),c===host&&!s.bonus)
  }
 }
 for(const [i,id] of ['P03','P04','P05','P07','P08','P08X','P08Y'].entries()){
  move(s,id)
  await check(i)
  if(i>=5){
   act(s,'H','bonusStart',{game:i===5?'bingo':'song'})
   await check(i)
   act(s,'H','bonusEnd')
  }
 }
 move(s,'P09',1)
 assert.match(view(s,'S').html,/<b>빙고<\/b><b>노래<\/b>/)
 assert.doesNotMatch(view(s,'S').html,/scoreStrip/)
 assert.equal(view(s,s.rep[0]).scoreboard.active,-1)
 move(s,'P01')
 assert.equal(view(s,'S').scoreboard,undefined)
})
test('Corrections immediately update the strip, the mobile table and the final ranking',()=>{
 const s=initial(config,true)
 move(s,'P05')
 act(s,s.rep[1],'buzz')
 assert.equal(view(s,'S').scoreboard.rows[1].total,0)
 act(s,'H','judge',{ok:true,team:1})
 assert.equal(view(s,'S').scoreboard.rows[1].total,6)
 act(s,'H','correct',{id:'P05',q:0,team:1,points:4,reason:'단서 반영'})
 for(const a of ['S','H',s.rep[0]]){
  const row=view(s,a).scoreboard.rows[1]
  assert.equal(row.total,4);assert.equal(row.points[2],4)
 }
 assert.equal(room.board(s)[0].total,4)
 act(s,'H','pause')
 assert.doesNotMatch(view(s,'S').html,/scoreStrip/)
 assert.equal(view(s,s.rep[0]).scoreboard,undefined)
})
test('Pending legacy buzzers keep their team indefinitely and restore without a countdown',()=>{
 const s=initial(config,true),host=client('/host')
 move(s,'P07');act(s,s.rep[0],'buzz')
 Object.assign(room.round(s).buzz,{until:1,left:0})
 act(s,'H','bonusStart',{game:'song'})
 act(s,'H','songPlay');act(s,s.rep[1],'songBuzz')
 s.bonus.buzz.until=1
 assert(room.upgrade(s));assert(!room.upgrade(s))
 assert(!room.due(s,1e14));assert(!room.tick(s,1e14))
 assert.deepEqual(s.bonus.buzz,{team:1})
 assert.deepEqual(room.round(s).buzz,{team:0})
 assert(!host.html(view(s,'H')).includes('data-buzz'))
 act(s,'H','songJudge',{ok:true,answer:'내일'})
 act(s,'H','bonusEnd')
 assert.equal(view(s,'H').buzzTeam,0)
 assert.match(host.html(view(s,'H')),/data-act="yes"[^]*data-act="no"/)
 assert(!room.tick(s,1e14));act(s,'H','judge',{ok:true,team:0})
 assert.deepEqual(s.scores,{'song-0':[0,1,0],'P07-0':[7,0,0]})
})
test('The third project answer has the break controls, and page 13 has been retired',()=>{
 const s=initial(config,true)
 move(s,'P05',8)
 act(s,s.rep[0],'buzz');act(s,'H','judge',{ok:true,team:0})
 const h=view(s,'H'),ui=client('/host').html(h)
 assert.equal(s.step,11)
 assert.match(ui,/12 \/ 12/);assert.match(ui,/id="breakMinutes"/);assert.match(ui,/휴식 시작/)
 assert(!ui.includes('세 가지 서비스 돌아보기'))
 assert.throws(()=>move(s,'P05',12))
 act(s,'H','move',{id:'P06',step:0,minutes:8})
 assert.equal(s.id,'P06');assert.equal(view(s,'H').breaks.P06,8)
})

test('The live host fills portrait and wide viewports, without rehearsal or log controls',()=>{
 const h=client('/host'),s=fixture(3)
 for(const [width,height] of [[1920,911],[1366,768],[1440,900],[1080,1920]]){
  const [w,y,ratio]=h.viewport(width,height)
  assert(Math.abs(w-width)<.01&&Math.abs(y-height)<.01)
  assert(Math.abs(ratio-16/9)<.001)
 }
 for(const id of ['IN','T02','T12','T17','T18','P01','P06']){
  move(s,id)
  assert.doesNotMatch(h.html(view(s,'H')),/data-act="(?:pause|logs)"|href="\/practice"|발표 연습|변경 내역|일시정지/)
 }
})
test('Part 1 keeps slides visible by default. Only explicit Q&A opens a side panel',async()=>{
 const m=client('/m'),h=client('/host'),s=fixture(3)
 move(s,'T02')
 const title='From AI Pilots to Client Work'
 assert(view(s,'S').html.includes(title))
 assert(h.html(view(s,'H')).includes(title))
 const page=(tab='')=>m.html(view(s,1),tab)
 assert.match(page(),/participant townSlide/)
 assert.doesNotMatch(page(),/data-act="ask"/)
 assert.match(page('qa'),/participant townQA/)
 assert.match(page('qa'),/data-act="ask"/)
 move(s,'T06');assert.match(page(),/data-act="browse"/);assert.match(page('search'),/participant townActivity/)
 move(s,'T09',1);assert.match(page(),/participant townActivity/);assert.match(page(),/data-act="answer"/)
 move(s,'T11B');assert(view(s,'S').html.replace('<br>',' ').includes(title))
 for(let i=0;i<3;i++){
  move(s,'T12',i)
  const icon='caseIcon caseIcon'+i
  assert(view(s,'S').html.includes(icon))
  assert(view(s,1).visual.includes(icon))
  assert.match(page(),/participant townSlide/)
 }
 assert(fs.statSync(path.join(__dirname,'../public/assets/company-cases.webp')).size>1000)
 act(s,2,'ask',{value:'고객 업무에 적용한 사례가 궁금합니다.'})
 move(s,'T17')
 assert.match(page(),/고객 업무에 적용한 사례/)
 assert.match(page('qa'),/data-act="like:/)
 h.html(view(s,'H'))
 const panel=await h.modal('questions')
 assert.match(panel,/고객 업무에 적용한 사례/)
 assert.doesNotMatch(panel,/승인|검토|대기|guest2|선택한 질문/)
})
test('P01 uses one countdown, then shuffles directly without a name prompt or preset roster',()=>{
 const s=fixture(3),m=client('/m'),h=client('/host')
 move(s,'T18')
 assert.match(h.html(view(s,'H')),/카운트다운 시작/)
 assert(!room.index.some(x=>x.id==='B01'))
 act(s,'H','move',{id:'P01',step:0,minutes:7})
 const cover=h.html(view(s,'H'))
 assert.equal((cover.match(/id="breakMinutes"/g)||[]).length,1)
 assert.match(cover,/팀 섞기/);assert.match(cover,/다시 시작/)
 assert.match(view(s,'S').html,/class="playWait".*07:00/)
 const mobile=m.html(view(s,1))
 assert.match(mobile,/participant townSlide/)
 assert.match(mobile,/mobilePlay/)
 assert.doesNotMatch(mobile,/namePicker|내 이름을 선택|명단에 없어요|본인 이름/)
 assert(!mobile.includes(config.roster[0]))
 move(s,'P01',1)
 assert.doesNotMatch(h.html(view(s,'H')),/id="breakMinutes"/)
 assert.match(view(s,'S').html,/guest1/)
 room.tick(s,s.until)
 assert.match(m.html(view(s,1)),/data-act="seat"/)
})
test('Legacy intermission opens on P01 and a previously paused live room can resume',()=>{
 const s=fixture(3)
 Object.assign(s,{id:'B01',breaks:{B01:8},paused:true,until:0,left:51000})
 assert(room.upgrade(s,5000))
 assert.equal(s.id,'P01');assert.equal(s.step,0);assert.equal(s.paused,false)
 assert.equal(s.until,56000)
 assert.deepEqual(s.breaks,{P01:8})
 assert.equal(room.upgrade(s,5001),false)
 assert(view(s,'S').html.includes('playWait'))
 move(s,'P01',1);assert(room.mixing(s))
})

test('All five P04 votes wait for a live host answer and reveal nothing in previews, responses or the room until then',async()=>{
 const s=fixture(5),h=client('/host'),m=client('/m')
 move(s,'P04')
 for(let n=0;n<5;n++){
  const voteStep=2*n
  assert.equal(s.step,voteStep)
  assert.equal(s.until,0)
  assert.equal(room.tick(s,Date.now()+120000),false)
  assert.throws(()=>act(s,'H','directorChoice',{pick:1}))
  assert.match(h.html(view(s,'H')),/투표 마감/)
  assert.match(m.html(view(s,1)),/data-act="choice:0"/)
  const assertPrivate=async()=>{
   for(const role of ['H','S',1,5]){
    const snapshot=view(s,role)
    assert.equal(snapshot.live,undefined)
    assert(!snapshot.result)
    assert.doesNotMatch(snapshot.html,/voteTrack|voteSides|%<|[0-9]%|실시간 예상|answerVote/)
    if(typeof role==='number'){
     const html=m.html(snapshot)
     assert.doesNotMatch(html,/ratioBar|votedResult|liveRatio|[0-9]%/)
    }
   }
   const host=view(s,'H')
   assert.equal(host.privateNote,'')
   assert(!host.next?.includes('voteTrack'))
   assert(!views.preview(s,'P04',voteStep+1,5).includes('voteTrack'))
   assert(host.answers.every(a=>Object.keys(a).join(',')==='value'&&a.value==='참여'))
   assert(!s.scores['P04-'+n])
   h.html(host);assert(!/월요일|금요일|%/.test(await h.modal('responses')))
  }
  for(let id=1;id<=4;id++)act(s,id,'answer',{pick:id===1?0:1})
  await assertPrivate()
  assert.equal(view(s,'S').open,true)
  act(s,5,'answer',{pick:0})
  assert.equal(s.step,voteStep+1)
  assert(view(s,'S').waiting)
  await assertPrivate()
  const markup=h.html(view(s,'H'))
  assert.match(markup,/data-act="directorChoice:0"/)
  assert.match(markup,/data-act="directorChoice:1"/)
  assert.doesNotMatch(markup,/data-act="advance"/)
  assert.throws(()=>act(s,1,'directorChoice',{pick:0}))
  assert.throws(()=>act(s,'S','slide',{dir:1,confirm:true}))
  for(const bad of [2,'0',null])assert.throws(()=>act(s,'H','directorChoice',{pick:bad}))
  const pick=1-config.predictions[n].choice
  act(s,'H','directorChoice',{pick})
  const score=s.scores['P04-'+n]
  assert.equal(score.reduce((a,b)=>a+b,0),pick?3:2)
  assert.throws(()=>act(s,'H','directorChoice',{pick:1-pick}))
  assert.deepEqual(s.scores['P04-'+n],score)
  for(const who of ['H','S',1,3]){
   const snapshot=view(s,who)
   assert(snapshot.result&&!snapshot.waiting)
   assert.deepEqual(snapshot.live.percent,[40,60])
   assert.deepEqual(snapshot.live.counts,[2,3])
   assert.equal(snapshot.live.choice,pick)
   assert.match(snapshot.html,/voteTrack/)
  }
  assert.equal(view(s,1).hit,pick===0)
  assert.match(m.html(view(s,1)),/votedResult/)
  assert.match(h.html(view(s,'H')),/data-act="advance"/)
  act(s,'S','slide',{dir:1})
 }
 assert.equal(s.step,10)
 assert(view(s,'S').recap)
})
test('A manual close can be reopened before publication. Reconnect, correction and revisit never rescore a P04 question',()=>{
 const s=fixture(3)
 move(s,'P04');act(s,1,'answer',{pick:0})
 act(s,'H','close')
 assert(view(s,'S').waiting)
 assert.throws(()=>act(s,2,'answer',{pick:1}))
 assert.throws(()=>act(s,'H','correct',{id:'P04',q:0,points:1,reason:'미리',team:0}))
 move(s,'P04')
 assert(view(s,1).submitted)
 act(s,2,'answer',{pick:1});act(s,'H','close')
 const before=s.epoch
 act(s,'H','directorChoice',{pick:1})
 assert.equal(view(s,2).hit,true)
 assert.throws(()=>act(s,'H','directorChoice',{pick:0,epoch:before}))
 const team=s.players[2].team
 act(s,'H','correct',{id:'P04',q:0,points:0,reason:'오류 확인',team})
 move(s,'P04');assert(!view(s,3).canSend);move(s,'P04',1)
 assert.equal(view(s,3).hit,null)
 assert.equal(view(s,'S').live.choice,1)
 assert.equal(view(s,'S').scoreboard.rows[team].total,0)
 assert.equal(room.upgrade(s),false)
})
test('Game controls live in a single participant canvas with all three team scores',()=>{
 const s=fixture(6),m=client('/m')
 for(const [id,step,control] of [['P02',0,'data-field="common"'],['P03',0,'choice:2'],['P03',6,'albumPic'],
  ['P04',0,'choice:1'],['P05',0,'data-act="buzz"'],['P07',0,'data-act="buzz"'],['P08',0,'id="teamCode"'],['P10',0,'data-act="letter"']]){
  move(s,id,step)
  const html=m.html(view(s,s.rep[0]))
  assert.match(html,/participant gameView/)
  assert(!html.includes('mirror fit'))
  assert(html.includes(control),id)
  if(!['P02','P10'].includes(id)){
   assert.match(html,/class="teamRibbon"/)
   assert.equal((html.match(/이번 게임 <em>/g)||[]).length,3)
   assert.equal((html.match(/누적 <em>/g)||[]).length,3)
  }
 }
 for(const game of ['bingo','song']){
  act(s,'H','bonusStart',{game})
  if(game==='song')act(s,'H','songPlay')
  const html=m.html(view(s,s.rep[0]))
  assert(!html.includes('mirror fit'))
  assert(html.includes(game==='song'?'data-act="songBuzz"':'editableBoard'))
  assert(html.includes('teamRibbon'))
  act(s,'H','bonusEnd')
 }
})
test('Every game has a dedicated ranked summary with ties, game scores, and all points on all three screens',()=>{
 const s=fixture(6),h=client('/host'),m=client('/m')
 move(s,'P01',1);room.tick(s,s.until)
 s.scores={'P03-0':[1,2,0],'P04-0':[1,0,1]}
 const check=(i)=>{
  const stage=view(s,'S'),mobile=view(s,s.rep[0]),host=view(s,'H')
  for(const snapshot of [stage,mobile,host]){
   assert.equal(snapshot.scoreboard.active,i)
   assert.deepEqual(snapshot.ranking.map(x=>[x.t,x.total,x.rank,x.tied]),[[0,2,1,true],[1,2,1,true],[2,1,3,false]])
   assert(snapshot.recap)
   assert.match(snapshot.html,/팀별 중간 점수/)
   assert.equal((snapshot.html.match(/class="rankRow"/g)||[]).length,3)
   assert.match(snapshot.html,/공동 1위/)
  }
  assert.match(m.html(mobile),/personalRanks/)
  assert.match(h.html(host),/rankPage/)
 }
 for(const [i,[id,step,expected]] of [['P03',17,'P03S'],['P04',9,'P04'],['P05',11,'P06'],['P07',3,'P07S'],['P08',1,'P08S']].entries()){
  move(s,id,step)
  if(id==='P04')act(s,'H','directorChoice',{pick:0})
  act(s,'S','slide',{dir:1,confirm:true})
  assert.equal(s.id,expected)
  check(i)
 }
 for(const [i,game] of ['bingo','song'].entries()){
  act(s,'H','bonusStart',{game})
  act(s,'H','bonusRecap',{show:true})
  check(i+5)
  assert(!view(s,s.rep[0]).canSend)
  assert.throws(()=>act(s,1,'bonusRecap',{show:false}))
  act(s,'H','bonusRecap',{show:false})
  assert(!view(s,'H').recap)
  act(s,'H','bonusRecap',{show:true})
  act(s,'H','bonusEnd')
  assert.equal(s.id,'P08S')
 }
})
