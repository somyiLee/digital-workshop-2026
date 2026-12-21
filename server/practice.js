'use strict'
const {initial,createRoom,check}=require('./room')
const views=require('./views')
const DATA=require('./content')
const {shuffled}=require('./teams')
const config=require('../event.sample.json')
const teams=['일곱시','한입만','오늘도맑음']
const common=['다들 알람을 두 개 이상 맞춰요.','점심 메뉴를 아침부터 고민해요.','하루에 한 번씩 하늘 사진을 찍어 봤어요.']
const questions=['본부에서 만든 도구는 배포 후에 누가 관리하게 되나요?','다른 프로젝트의 실패 사례를 찾아볼 수 있을까요?','첫 시연에 쓸 예제 데이터는 어디서 준비하면 좋을까요?']
// The simulation only sees fixture data. It never opens a database or a live session.
module.exports=function createPractice(origin,resume){
 const room=createRoom(config),render=views(room,[origin+'/practice/m'],origin+'/practice/screen')
 const online=new Set(Array.from({length:21},(_,i)=>i))
 const fresh=()=>{
  const s=initial(config);s.practice=true
  for(const player of s.players){player.name=config.roster[player.id];player.linked=true}
  return s
 }
 let state=fresh(),auto=true,due=0
 const apply=(s,actor,type,fields,now)=>room.act(s,actor,{...fields,type,epoch:s.epoch},now)
 // A local restart may carry a completed round or an in-progress opening bingo.
 // Only virtual seats and rehearsal results are restored, never live session tokens.
 if(resume){
  const now=Date.now(),s=state
  check(resume.members.length===3&&new Set(resume.members.flat()).size===21)
  s.epoch=resume.epoch;s.rev=resume.rev+1;auto=resume.auto
  s.drawnAt=now
  for(const [t,ids] of resume.members.entries()){
   check(ids.length===7&&ids.includes(resume.rep[t]))
   const cards=resume.cards?.[t]??shuffled(7)
   check(cards.slice().sort().join(',')==='0,1,2,3,4,5,6')
   ids.forEach((id,seat)=>{
    check(online.has(id))
    Object.assign(s.players[id],{team:t,seat,card:cards[seat]})
   })
   s.rep[t]=resume.rep[t]
  }
  if(resume.afterRound){
   const {id,step,teamNames,traits,scores,phase,solved,support}=resume.afterRound
   check(room.map[id]?.steps[step]?.result&&id.startsWith('P'))
   Object.assign(s,structuredClone({teamNames,traits,scores,phase,solved,support}))
   for(const p of s.players)p.ready=true
   // A later award must not overwrite a score carried from the previous game.
   s.bonusCount=Math.max(-1,...Object.keys(scores).filter(key=>/^(song|bingo)-\d+$/.test(key)).map(key=>Number(key.split('-')[1])))+1
   apply(s,'H','move',{id,step},now)
   s.until=0
  }else{
   apply(s,'H','bonusStart',{game:'bingo'},now)
   for(const [team,numbers] of resume.boards.entries()){
    apply(s,s.rep[team],'bingoBoard',{team,numbers,ready:resume.ready[team],version:0},now)
   }
   for(const number of resume.called){
    apply(s,s.rep[s.bonus.called.length%3],'bingoCall',{number,serial:s.bonus.serial},now)
   }
  }
  schedule(now,true)
 }
 function one(s,now,manual=false){
  if(s.bonus){
   const b=s.bonus,serial=b.serial
   if(b.kind==='bingo'){
    // Leave A's board for rehearsal. The presenter plays as each virtual captain.
    const team=[1,2,0].find(t=>(manual||t!==0)&&!b.ready[t]&&!b.boards[t].some(Boolean))
    if(team===undefined)return false
    apply(s,s.rep[team],'bingoBoard',{team,version:b.versions[team],numbers:shuffled(50).slice(0,25).map(n=>n+1),ready:true},now)
    return true
   }
   const t=[0,1,2].find(t=>!b.locked.includes(t))
   if(!b.open||b.buzz||t===undefined)return false
   apply(s,s.rep[t],'songBuzz',{serial},now);return true
  }
  const x=room.at(s),k=x.kind,p=room.round(s)
  if(s.paused)return false
  if(k==='qa'){
   const i=s.questions.length
   if(s.qaClosed||i>=questions.length)return false
   apply(s,i,'ask',{value:questions[i]},now)
   if(i===2)return true
   apply(s,'H','question',{key:s.questions.at(-1).id,action:'approved'},now)
   for(let j=5;j<10-i*2;j++)apply(s,j,'like',{key:s.questions.at(-1).id},now)
   return true
  }
  if(!p?.open)return false
  const q=Math.floor(s.step/2)
  if(k==='seat'){
   const r=s.players.find(p=>!p.ready)
   if(!r)return false
   apply(s,r.id,'seat',{},now);return true
  }
  if(k==='letter'){
   if(s.step>=3)return false
   apply(s,s.rep[s.step],'letter',{},now);return true
  }
  if(k==='clue'){
   const team=s.solved.findIndex((solved,t)=>!solved&&s.lockedUntil[t]<=now)
   if(team<0)return false
   apply(s,s.rep[team],'code',{code:DATA.codes[team][2]},now);return true
  }
  if(k==='buzz'){
   const t=[0,1,2].find(t=>!p.locked.includes(t))
   if(p.buzz||t===undefined)return false
   apply(s,s.rep[t],'buzz',{},now);return true
  }
  const rep=room.reps.includes(k)
  // Stagger the first guest so the presenter can also see the input form.
  const i=[...online].map(n=>(n+9)%21).find(n=>(!rep||n<3)&&!p.answers[n])
  if(i===undefined)return false
  const actor=rep?s.rep[i]:i
  let a
  switch(k){
   case 'poll':a={pick:i%4===0?1:i%x.detail.length};break
   case 'team':a={name:teams[i],common:common[i]};break
   case 'who':{
    const right=config.who[q].answer
    a={value:(q+i)%3?right:x.opts?'ABC'[(1+'ABC'.indexOf(right)+i%2)%3]:config.roster[(q+10)%21]}
    break
   }
   case 'vote':a={pick:Number((i*3+q)%7<q+1)};break
   default:return false
  }
  apply(s,actor,'answer',a,now);return true
 }
 function schedule(now,start){
  if(state.bonus){due=now+(state.bonus.kind==='bingo'?3500:3000);return}
  const k=room.at(state).kind
  due=now+({letter:11500,buzz:6500,clue:start?45000:10000,who:770,team:1400,qa:1500}[k]||(start?1200:k==='vote'?410:610))
 }
 function commit(s,now){
  const changed=s.epoch!==state.epoch
  s.rev=state.rev+1;state=s;schedule(now,changed)
 }
 function tick(now=Date.now()){
  if(state.paused&&!state.bonus)return
  if(room.due(state,now)){
   const s=structuredClone(state)
   if(room.tick(s,now))return commit(s,now)
  }
  if(!auto||now<due)return
  const x=room.at(state)
  if(!state.bonus&&!room.round(state)?.open&&x.kind!=='qa')return
  const s=structuredClone(state)
  if(one(s,now))commit(s,now)
  else due=Infinity
 }
 function actor(role,seat){
  if(role==='H'||role==='S')return role
  check(role==='M'&&online.has(seat),'가상 참여자를 골라 주세요.')
  return seat
 }
 function snapshot(role,seat,rev){
  const a=actor(role,seat)
  if(rev===state.rev)return {same:true}
  const data=render.forActor(state,a,render.status(state,21),online,0)
  if(a==='H')Object.assign(data,{auto,mode:'발표 연습',repeat:!!(room.round(state)||room.at(state).kind==='qa')})
  return data
 }
 function handle(route,a,now=Date.now()){
  const who=actor(a.role,a.seat)
  if(route==='/practice/session')return {ok:true}
  if(route==='/practice/preview'){
   check(who==='H'&&room.index.some(o=>o.id===a.id)&&Number.isInteger(a.step)&&room.map[a.id].steps[a.step])
   const d={...state,id:a.id,step:a.step,until:0,left:0}
   return {html:render.preview(state,a.id,a.step,21),...render.notes(d)}
  }
  check(route==='/practice/action')
  tick(now)
  check(a.epoch===state.epoch,'장면이 변경되었습니다.')
  let s=structuredClone(state)
  if(s.bonus&&who==='H'&&a.type==='fill'){
   check(one(s,now,true),'비어 있는 가상 빙고판이나 참여할 팀이 없습니다.')
   if(s.bonus.kind==='bingo'){
    for(let i=0;i<2;i++)if(!one(s,now,true))break
   }
  }else if(s.bonus&&a.type!=='auto'){
   room.act(s,who,a,now)
  }else if(who==='H'&&a.type==='reset'){
   s=fresh();s.epoch=state.epoch+1;auto=true
  }else if(who==='H'&&a.type==='auto'){
   auto=!auto
  }else if(who==='H'&&a.type==='fill'){
   check(!s.paused)
   for(let i=0;i<21;i++){
    const before=s.epoch
    if(!one(s,now)||s.epoch!==before)break
   }
  }else if(who==='H'&&['replay','ballot'].includes(a.type)){
   s.paused=false
   const id=a.type==='ballot'?'T09':s.id
   const step=id==='T09'?1:['P03','P04','P07'].includes(id)?2*Math.floor(s.step/2):id==='P05'?4*Math.floor(s.step/4):id==='P01'?s.step:0
   const key=room.qkey({id,step})
   delete s.polls[key]
   delete s.scores[key]
   if(id==='P08'){s.phase=0;s.solved.fill(false);s.lockedUntil.fill(0);s.support.fill(0)}
   if(id==='P01')s.players.forEach(p=>p.ready=false)
   if(id==='P02'){s.teamNames=['A팀','B팀','C팀'];s.traits.fill('')}
   if(id==='T17'){s.qaClosed=false;s.questions=[];s.questionId=null}
   if(a.type==='ballot')auto=true
   apply(s,'H','move',{id,step,confirm:true},now)
  }else room.act(s,who,a,now)
  commit(s,now)
  return {ok:true,rev:s.rev}
 }
 return {tick,handle,snapshot}
}
