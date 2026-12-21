'use strict'
const {createBonus,totals,scoreValue,names:bonusNames}=require('./bonus')
const crypto=require('node:crypto')
const schedule=require('./schedule')
const DATA=require('./content')
const makeDeck=require('./deck')
const {drawTeams,canDraw,addSeat,present,attendees,bingoLeaders,migrateAttendance,members,shuffled}=require('./teams')
const token=()=>crypto.randomBytes(24).toString('hex')
const teams=[0,1,2]
const ab=i=>'ABC'[i]
const cap=[14,11,8,5]
const own=(a,k)=>Object.prototype.hasOwnProperty.call(a,k)
const check=(cond,msg='이 단계에서는 사용할 수 없습니다.')=>{if(!cond)throw new Error(msg)}
function text(x,max=150,needed=true){
 check(typeof x==='string'&&x.trim().length<=max&&(!needed||x.trim()),'입력값과 글자 수를 확인해 주세요.')
 return x.trim()
}
// A nickname identifies a new seat. Only the existing browser session can reuse a claimed seat.
function join(s,rawName,actor){
 const name=text(rawName,12).normalize('NFKC').replace(/\s+/gu,' ')
 const key=v=>v.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase()
 check(!/[\p{Cc}\p{Cf}]/u.test(name)&&name.length<=12,'닉네임은 1~12자로 입력해 주세요.')
 const current=Number.isInteger(actor)?s.players[actor]:null
 const match=s.players.find(p=>key(p.name)===key(name))
 if(current){
  check(!match||match===current,'이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.')
  check(s.id==='IN'||key(current.name)===key(name),'입장 대기 시간에만 닉네임을 바꿀 수 있어요.')
  current.name=name
  return current
 }
 check(!match?.token,'이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.')
 check(!s.finish||s.bonus,'종료된 행사입니다.')
 const player={id:s.players.length,name,token:token(),team:null,seat:null,card:null,ready:false}
 s.players.push(player)
 if(s.drawnAt!=null)addSeat(s,player)
 return player
}
const inputs=['poll','team','who','vote','buzz','seat','clue','letter']
const reps=['team','buzz','letter']
const deal=()=>shuffled(7)
// A single slide uses the room clock for the shuffle, then opens seating.
const mixMs=5000
const mixing=s=>s.id==='P01'&&s.step===1&&(s.until>0||s.left>0)
const gameNames={P03:'인물 퀴즈',P04:'상무님의 선택',P05:'프로젝트 맞히기',P07:'캐릭터 맞히기',P08:'단서 추리',...bonusNames}
function initial(conf,practice=false){
 const rep=[null,null,null]
 return {version:4,phase:0,rev:0,epoch:0,id:'IN',step:0,control:token(),screen:token(),paused:false,until:0,left:0,
  attendanceVersion:2,practice,players:practice?conf.roster.map((_,id)=>({
   id,name:'연습'+String(id+1).padStart(2,'0'),team:null,seat:null,card:null,token:'',ready:false
  })):[],rep,teamNames:['A팀','B팀','C팀'],traits:['','',''],moments:['','',''],
  polls:{},questions:[],scores:{},support:[0,0,0],solved:[false,false,false],lockedUntil:[0,0,0],logs:[],seen:{},addresses:0,handout:false,selected:[],finish:false}
}
function createRoom(conf){
 check(Array.isArray(conf.roster)&&conf.staff.length===3&&Array.isArray(conf.who)&&conf.who.length>0&&conf.who.length<=99&&Array.isArray(conf.letters)&&conf.letters.length>0&&conf.letters.every(note=>typeof note==='string'&&note.trim()),'행사 자료 개수가 맞지 않습니다.')
 const tmi=conf.tmi??[]
 check(Array.isArray(tmi)&&tmi.length<=99&&tmi.every(item=>
  !item.photo&&typeof item.question==='string'&&item.question.trim()&&
  Array.isArray(item.hints)&&item.hints.length===2&&item.hints.every(h=>typeof h==='string'&&h.trim())&&
  Array.isArray(item.choices)&&item.choices.length===3&&item.choices.every(v=>typeof v==='string'&&v.trim())&&
  new Set(item.choices).size===3&&/^[ABC]$/.test(item.answer)),'팀원 TMI 문항별 단서 두 개, 보기 세 개와 정답을 확인하세요.')
 const rubrics={P03:[conf.who.length,7],P04:[5,7],P05:[DATA.quiz.length,6],P07:[DATA.sketches.length,7],P08:[1,14]}
 check(new Set(conf.roster.filter(Boolean)).size===conf.roster.filter(Boolean).length,'팀 명단에 같은 이름이 두 번 있습니다.')
 for(const [i,item] of conf.who.entries()){
  if(item.photo){
   const sample=item.photo==='sample'
   check((!sample||i>=3&&i<=5)&&item.choices.length===3,'사진 문항에는 보기 세 개를 넣어 주세요.')
   check(sample?item.example===true:item.example===false&&item.photoApproved===true&&
    typeof item.photo==='string'&&/^\d{2}\.(jpe?g|png|webp)$/.test(item.photo)&&Number(item.photo.slice(0,2))===i+1,
    '사진 공개 동의와 파일명, 연습용 표시를 확인해 주세요.')
  }
  check(!item.choices.length||(item.choices.length===3&&new Set(item.choices).size===3&&/^[ABC]$/.test(item.answer)),'인물 퀴즈 보기와 정답을 확인하세요.')
 }
 const deck=makeDeck(conf),{scenes}=deck
 const map=Object.fromEntries(scenes.map(o=>[o.id,o]))
 const index=scenes.map(o=>({id:o.id,name:o.name,time:o.time,section:schedule.sections[o.id],chapter:!!o.chapter,steps:o.steps.map(z=>z.title)}))
 const scene=s=>map[s.id]
 function at(s){
  const x=scene(s).steps[s.step]
  if(!x?.withoutPhoto||s.photoSlots?.[Math.floor(s.step/2)])return x
  return x.withoutPhoto
 }
 const question=({id,step})=>['P03T','P03','P04','P07'].includes(id)?Math.floor(step/2):id==='P05'?Math.floor(step/4):0
 const qkey=s=>s.id+'-'+question(s)
 const round=s=>s.polls[qkey(s)]
 const collecting=s=>inputs.includes(at(s).kind)&&(duration(s)>0||at(s).kind==='vote')
 const awaitingChoice=s=>at(s).kind==='decision'&&round(s)?.choice==null
 const qaOpen=s=>s.id.startsWith('T')&&s.id<='T17'
 const hasVotes=s=>Object.keys(s.polls['T09-0']?.answers||{}).length>0
 function duration(s){
  const x=at(s)
  if(x.seconds)return x.seconds
  if(x.timer){const [m,sec]=x.timer.split(':').map(Number);return 60*m+sec}
  return ({who:30,team:300}[x.kind])||0
 }
 function score(s,kind,q,a){
  const key=kind+'-'+q
  if(!own(s.scores,key))s.scores[key]=a
 }
 const bonus=createBonus({check,text,log,conf})
 function board(s,final=true){
  const extra=Object.keys(bonusNames).map(id=>totals(s,id))
  return teams.map(t=>{
   const sum=(id,count)=>Array.from({length:count},(_,q)=>s.scores[id+'-'+q]?.[t]??0).reduce((a,b)=>a+b,0)
   const points=Object.keys(rubrics).slice(0,final?5:3).map(id=>sum(id,rubrics[id][0]))
   // Keep separate answers and corrections, but one Who Am I column in the final ranking.
   const tmiPoints=sum('P03T',tmi.length)
   points[0]+=tmiPoints
   if(extra.some(Boolean))points.push(...extra.map(values=>values?.[t]??0))
   return {t,name:s.teamNames[t],points,...(tmi.length?{tmiPoints}:{}),total:points.reduce((a,b)=>a+b,0)}
  }).sort((a,b)=>b.total-a.total)
 }
 // Sort the live strip by team, even when the ranking changes. Never expose individual responses.
 function scoreGame(s){
  const id=s.bonus?.kind||at(s).game||s.id
  if(id==='P03T')return 'P03'
  return own(gameNames,id)?id:null
 }
 function scoreboard(s){
  const ids=Object.keys(gameNames)
  const rows=board(s).sort((a,b)=>a.t-b.t)
  const lead=Math.max(...rows.map(r=>r.total))
  for(const row of rows){
   while(row.points.length<ids.length)row.points.push(0)
   row.rank=1+rows.filter(r=>r.total>row.total).length
   row.tied=rows.some(r=>r.t!==row.t&&r.total===row.total)
   row.share=lead?Math.round(row.total/lead*100):0
  }
  return {active:ids.indexOf(scoreGame(s)),labels:ids.map(id=>id==='P03'&&tmi.length?'TMI + 사진':gameNames[id]),rows}
 }
 function log(s,msg){s.logs.unshift({time:Date.now(),msg});s.logs=s.logs.slice(0,80)}
 function close(s){
  let p=round(s)
  if(p){
   p.open=false;p.buzz=null
  }
  s.until=0;s.left=0
 }
 function open(s,now){
  const x=at(s),k=qkey(s)
  const p=s.polls[k]??={answers:{},locked:[],open:false,published:false,buzz:null}
  check(!p.published,'이 문항은 이미 결과를 공개했습니다.')
  if(x.kind==='buzz'&&p.level!==s.step){p.locked=[];p.level=s.step}
  p.buzz=null;p.open=true
  const n=duration(s);s.until=n?now+n*1000:0
 }
 function validateBreak(minutes){
  check(Number.isInteger(minutes)&&minutes>=1&&minutes<=180,'휴식 시간은 1~180분 사이의 정수로 입력해 주세요.')
 }
 function startBreak(s,minutes,now){
  s.breaks={...s.breaks,[s.id]:minutes}
  s.until=now+minutes*60000
  s.left=0
 }
 function transition(s,id,step,now,confirm=false,minutes=schedule.breakMinutes(s,id)){
  check(own(map,id)&&Number.isInteger(step)&&map[id].steps[step],'장면을 확인해 주세요.')
  check(!s.paused,'재개 후 이동해 주세요.')
  check(!round(s)?.buzz,'답변을 판정한 뒤 이동해 주세요.')
  if(round(s)?.open&&collecting(s))check(confirm,'응답 마감 확인이 필요합니다.')
  if(id==='T09'&&step>=2&&!hasVotes(s)){id='T10';step=0}
  if(schedule.isBreak(id,step))validateBreak(minutes)
  if(id==='P01'&&step===1)check(attendees(s).length,'닉네임으로 입장한 참여자가 없습니다.')
  const fromCover=s.id==='P01'&&s.step===0
  close(s)
  s.id=id;s.step=step;s.epoch++;s.handout=false;delete s.featuredLetter
  if(id==='T17')s.focusQuestion=s.questions.slice().sort((a,b)=>b.likes.length-a.likes.length)[0]?.id
  if(id==='P04'){
   s.liveRatios=true
   if(at(s).kind==='decision')s.polls[qkey(s)]??={answers:{},locked:[],open:false,published:false,buzz:null}
  }
  const x=at(s),p=round(s)
  if(x.kind==='seat'||id.startsWith('P')&&id>'P01'){
   if(s.drawnAt==null&&canDraw(s))drawTeams(s,now)
   if(id!=='P01')s.teamsLocked=true
  }
  // Returning to a discussion keeps answers editable. A scored question stays locked.
  if(p&&['poll','team'].includes(x.kind))p.published=false
  if(x.kind==='seat'&&(fromCover||!s.teamsLocked))s.until=now+mixMs
  else if(inputs.includes(x.kind)&&!p?.published&&!(id==='P10'&&step===3))open(s,now)
  else if(schedule.isBreak(id,step))startBreak(s,minutes,now)
  else if(x.timer)s.until=now+1000*duration(s)
  s.finish=id==='P13'&&step===1
  if(x.result&&p){
   p.published=true
   if(id==='P02')for(const t of teams){
    const r=p.answers[t]
    if(r){s.teamNames[t]=r.name;s.traits[t]=r.common}
   }
   if(x.whoItem){
    const q=question(s)
    const right=r=>r.value===x.whoItem.answer
    score(s,id,q,teams.map(t=>Object.values(p.answers).filter(r=>r.team===t&&right(r)).length))
   }
  }
  log(s,id+' · '+x.title)
 }
 function timed(s){return inputs.includes(at(s).kind)&&duration(s)>0}
 function finishRound(s,now){
  check(round(s)?.open&&collecting(s),'수집 중인 응답이 없습니다.')
  check(!round(s).buzz,'팀의 답변이 끝나면 마감해 주세요.')
  const step=s.step+1
  check(scene(s).steps[step]?.result||scene(s).steps[step]?.review)
  transition(s,s.id,step,now,true)
 }
 // The last two minutes of the 20-minute segment are reserved for the solution.
 const clueThresholds=[420,300,180]
 function phaseDue(s,now){
  return s.id==='P08'&&s.step===0&&s.until&&s.until-now<=clueThresholds[s.phase]*1000
 }
 function due(s,now){
  return !s.bonus&&!s.paused&&!!(phaseDue(s,now)||s.until&&s.until<=now)
 }
 function tick(s,now){
  if(s.bonus||s.paused)return false
  const p=round(s)
  let changed=false
  if(s.until&&s.until<=now){
   if(mixing(s))open(s,now)
   else if(p?.open&&timed(s))finishRound(s,now)
   else close(s)
   return true
  }
  while(phaseDue(s,now)){s.phase++;changed=true}
  return changed
 }
 // Keep prior ballots available in storage, but never mix them with the new AI vote.
 function upgrade(s,now=Date.now()){
  let changed=false
  if(s.id==='B01'){
   s.id='P01';s.step=0;s.epoch++;changed=true
  }
  if(s.breaks?.B01!=null){
   s.breaks.P01??=s.breaks.B01;delete s.breaks.B01;changed=true
  }
  // A saved live room must remain operable after the host pause control is retired.
  if(!s.practice&&s.paused){
   s.paused=false;s.until=s.left?now+s.left:0;s.left=0;changed=true
  }
  // Restore any outstanding buzzer from an older database, even after a long break.
  for(const game of [...Object.values(s.polls),s.bonus]){
   if(game?.buzz&&('until' in game.buzz||'left' in game.buzz)){
    delete game.buzz.until;delete game.buzz.left;changed=true
   }
  }
  changed=upgradeScenes(s,now)||changed
  // A v4.3 vote may have a countdown. Only already-published historical results
  // retain their original answer. New votes never read the fixture answer.
  if(s.id==='P04'&&(s.until||s.left)){s.until=0;s.left=0;changed=true}
  for(let i=0;i<5;i++){
   const p=s.polls['P04-'+i],legacy=conf.predictions?.[i]?.choice
   if(p?.published&&p.choice==null&&[0,1].includes(legacy)){
    p.choice=legacy;changed=true
   }
  }
  return migrateAttendance(s)||changed
 }
 function upgradeScenes(s,now){
  // In-progress boards from the turn-based version keep their calls and score.
  if(s.bonus?.kind==='bingo'&&!s.bonus.ready){
   const b=s.bonus
   b.ready=teams.map(()=>b.called.length>0);b.versions=[0,0,0]
   if(!b.called.length)b.boards=teams.map(()=>Array(25).fill(null))
   delete b.turn;s.epoch++;return true
  }
  // Map the old fourth project and recap to the last answer, before the break.
  if(s.id==='P05'&&s.step>=map.P05.steps.length-1&&(s.step>=map.P05.steps.length||s.until||s.left||round(s)?.open)){
   close(s);s.step=map.P05.steps.length-1
   if(s.version===4){s.epoch++;return true}
  }
  if(s.version===4){
   if(s.id==='P08'&&s.phase>3){s.phase=3;s.epoch++;return true}
   // Older rounds carried an automatic deadline. Keep the active team until judgement.
   if((s.id==='P05'||s.id==='P07'&&at(s)?.kind==='buzz'&&round(s)?.buzz)&&(s.until||s.left)){s.until=0;s.left=0;s.epoch++;return true}
   if(s.id==='P07'&&(s.until||s.left||s.step>=map.P07.steps.length)){
    close(s);s.step=Math.min(s.step,map.P07.steps.length-1);s.epoch++
    if(at(s).kind==='buzz'&&!round(s)?.published)open(s,now)
    return true
   }
   if((s.id==='P11'||s.id==='P12')&&!at(s)){s.step=scene(s).steps.length-1;s.epoch++;return true}
   // Old P01 had a separate roster page before the seating page.
   if(s.id==='P01'&&s.step===2){s.step=1;s.epoch++;return true}
   if(s.id==='P01'&&s.step===1&&!mixing(s)&&!round(s)?.open){s.step=0;s.epoch++;return true}
   if(s.id==='P04'&&!s.liveRatios){
    // The former separate bar chart became part of the vote.
    const k=s.step
    s.liveRatios=true;s.epoch++
    s.step=k===15?10:2*Math.floor(k/3)+Number(k%3===2)
    return true
   }
   // Older v4 rehearsals had three additional steps in the R&D example.
   if(s.id==='T15'&&s.step>=map.T15.steps.length){
    s.step=map.T15.steps.length-1
    s.epoch++
    return true
   }
   // A saved v4 poll may still be on the retired review or fourth step.
   if(s.id!=='T09'||s.step<2||(s.step===2&&round(s)?.published))return false
   s.epoch++
   s.step=2
   if(!hasVotes(s)){s.id='T10';s.step=0}
   else round(s).published=true
   return true
  }
  const {id,step:k,version}=s
  s.version=4;s.epoch++
  const cards=teams.map(deal)
  for(const u of s.players)if(teams.includes(u.team))u.card=id==='P08'?u.seat%7:cards[u.team][u.seat%7]
  s.legacyPolls??={}
  for(const key of Object.keys(s.polls)){
   if(key.startsWith('T')){s.legacyPolls[key]=s.polls[key];delete s.polls[key]}
  }
  if(id.startsWith('T')){
   s.id=({T02B:'T03',T09B:'T09',T12B:'T12',T18B:'T17',T03:k?'T04':'T03',T05:'T04',T07:'T06',T09:'T07',T10:'T09',T11:'T10',T12:'T11',T13:'T12',T14:'T13',T15:'T14',T16:'T15',T17:'T16',T18:'T16',T19:'T17',T20:k?'P01':'T18'})[id]||id
   s.step=0;s.until=0;s.left=0;s.handout=false
  }else if(id==='P01')s.step=k&&s.drawnAt!=null?1:0
  else if(id==='P04'&&version===2)s.step=Math.floor(k/2)*3+(k%2)*2
  if(version!==2){
   s.phase=id==='P08'?Math.min(k,3):0
   if(id==='P03')s.step=2*Math.floor(k/3)+Number(k%3!==0)
   if(id==='P02')s.step=Number(k>0)
   if(id==='P09')s.step=Number(k>=3)
   if(id==='P08')s.step=Number(k===5) // A separate solution follows the cards.
  }
  if(id==='P04'){
   s.liveRatios=true
   s.step=s.step===15?10:2*Math.floor(s.step/3)+Number(s.step%3===2)
  }
  if(!map[s.id]){s.id='IN';s.step=0;s.until=0;s.left=0}
  if(!at(s))s.step=0
  return true
 }
 function changeCaptain(s,actor,a){
  const t=s.players[a.player]?.team,leaders=bingoLeaders(s)
  check(Number.isInteger(a.player)&&teams.includes(t)&&present(s,s.players[a.player]),'팀에 배정된 참석자를 선택해 주세요.')
  check(actor==='H'||(s.bonus?.kind==='bingo'&&leaders[t]===actor),'우리 팀 팀장만 넘길 수 있습니다.')
  check(a.team==null||a.team===t,'팀이 바뀌었습니다. 다시 선택해 주세요.')
  if(a.previous!==undefined)check(a.previous===leaders[t],'팀장이 바뀌었습니다. 다시 확인해 주세요.')
  if(a.player===leaders[t])return
  s.bingoCaptains??=[null,null,null]
  s.bingoCaptains[t]=a.player
  // Invalidate only this board's in-flight edits. Other teams can continue editing.
  if(s.bonus?.kind==='bingo')s.bonus.versions[t]++
  log(s,ab(t)+'팀 빙고 팀장 변경')
 }
 function host(s,a,now){
  const p=round(s),x=at(s)
  switch(a.type){
  case 'move':return transition(s,a.id,a.step,now,a.confirm===true,a.minutes)
  case 'whoHint':{
   const hints=x.whoItem?.hints
   check(x.kind==='who'&&x.visual&&p?.open&&!s.paused&&(p.hintCount||0)<hints?.length,'공개할 힌트가 없습니다.')
   p.hintCount=(p.hintCount||0)+1
   return
  }
  case 'breakTime':
   check(schedule.isBreak(s.id,s.step)&&!s.paused,'휴식 화면에서 시간을 변경할 수 있습니다.')
   validateBreak(a.minutes)
   startBreak(s,a.minutes,now)
   s.epoch++
   return log(s,s.id==='P01'?'2부 시작까지 '+a.minutes+'분':'휴식 '+a.minutes+'분 시작')
  case 'pause':
   if(!s.paused){
    s.left=s.until?Math.max(0,s.until-now):0;s.until=0;s.paused=true
   }else{
    s.until=s.left?now+s.left:0;s.left=0;s.paused=false
   }
   return log(s,s.paused?'일시정지':'재개')
  case 'qr':s.handout=!s.handout;return
  case 'address':check(Number.isInteger(a.index)&&a.index>=0&&a.index<100);s.addresses=a.index;return
  case 'shuffle':
   check(x.kind==='seat'&&!s.paused&&!mixing(s)&&canDraw(s),'팀 발표 후 게임 시작 전에만 다시 섞을 수 있습니다.')
   close(s);drawTeams(s,now);s.until=now+mixMs;s.epoch++;return log(s,'세 팀 다시 섞기')
  case 'bingoCaptain':
  case 'rep':{
   const r=s.players[a.player]
   check(Number.isInteger(a.player)&&present(s,r)&&teams.includes(r.team),'팀에 배정된 참석자를 선택해 주세요.')
   if(a.type==='bingoCaptain'||s.bonus?.kind==='bingo')return changeCaptain(s,'H',a)
   s.rep[r.team]=r.id;return log(s,ab(r.team)+'팀 대표 변경')
  }
  case 'seatName':{
   const r=s.players[a.player];check(r&&Number.isInteger(a.player));const v=text(a.name,24)
   check(!s.players.some(o=>o.id!==r.id&&o.name===v),'동일한 표시 이름이 있습니다.')
   r.name=v;return log(s,'참여자 표시 이름 변경')
  }
  case 'correct':{
   if(a.id==='P04')check(s.polls['P04-'+a.q]?.published,'상무님의 선택을 공개한 뒤 정정할 수 있습니다.')
   const extra=own(scoreValue,a.id)&&own(s.scores,a.id+'-'+a.q)
   const count=a.id==='P03T'?tmi.length:own(rubrics,a.id)?rubrics[a.id][0]:0
   check(Number.isInteger(a.q)&&a.q>=0&&(extra||a.q<count))
   check(teams.includes(a.team)&&Number.isInteger(a.points)&&a.points>=0&&a.points<=(extra?scoreValue[a.id]:['P03T','P03','P04'].includes(a.id)?members(s,a.team).length:rubrics[a.id][1]))
   const reason=text(a.reason,100),v=s.scores[a.id+'-'+a.q]??=[0,0,0],was=v[a.team]
   v[a.team]=a.points
   return log(s,a.id+' '+(a.q+1)+'번 '+ab(a.team)+'팀 '+was+' → '+a.points+'점 · '+reason)
  }
  case 'support':check(s.id==='P08'&&s.phase===3&&p?.open&&teams.includes(a.team)&&!s.solved[a.team]);s.support[a.team]=3;return log(s,ab(a.team)+'팀 매니저 지원')
  case 'moment':check(teams.includes(a.team));s.moments[a.team]=text(a.value,65);return
  }
  check(!s.paused,'일시정지 상태입니다.')
  switch(a.type){
  case 'directorChoice':{
   check(awaitingChoice(s)&&p&&!p.open&&!p.published,'투표를 마친 뒤 상무님의 답을 선택해 주세요.')
   check(a.pick===0||a.pick===1,'A 또는 B를 골라 주세요.')
   const ballots=Object.values(p.answers)
   p.choice=a.pick;p.published=true
   s.scores[qkey(s)]=teams.map(t=>ballots.filter(r=>r.team===t&&r.pick===p.choice).length)
   s.epoch++
   return log(s,'상무님의 선택 '+(question(s)+1)+'번 · '+ab(p.choice))
  }
  case 'close':return finishRound(s,now)
  case 'unlock':check(s.id==='P08'&&p?.open&&s.phase<3);s.phase++;return log(s,'다음 추리 단계 허용')
  case 'open':check(inputs.includes(x.kind)&&!p?.open&&!mixing(s));open(s,now);return log(s,'응답 다시 열기')
  case 'extend':check(s.until);s.until=(s.until||now)+30000;return
  case 'feature':{
   check(x.kind==='gratitude'&&Number.isInteger(a.index)&&a.index>=-1&&a.index<x.detail.length)
   if(a.index===-1)delete s.featuredLetter
   else s.featuredLetter=a.index
   return
  }
  case 'rebuzz':
   check(s.id==='P07'&&x.kind==='buzz'&&p?.open&&!p.buzz&&p.locked.length)
   p.locked=[];return log(s,'캐릭터 버저 다시 열기')
  case 'judge':{
   check(x.kind==='buzz'&&p?.buzz,'현재 답변권을 가진 팀이 없습니다.')
   check(typeof a.ok==='boolean','정답 또는 오답을 선택해 주세요.')
   const t=p.buzz.team
   check(a.team==null||a.team===t,'답변 팀이 바뀌었습니다. 현재 팀을 확인해 주세요.')
   if(a.ok===true){
    const v=[0,0,0];v[t]=x.score
    score(s,s.id,question(s),v);p.winner=t;p.buzz=null
    transition(s,s.id,x.answerStep,now,true)
   }else{p.locked.push(t);p.buzz=null}
   return log(s,ab(t)+'팀 '+(a.ok?'정답':'오답'))
  }
  default:throw Error('지원하지 않는 조작입니다.')
  }
 }
 function participant(s,id,a,now){
  const u=s.players[id],t=u.team,rep=s.rep[t]===id,x=at(s),k=x.kind,p=round(s)
  check(!s.paused&&!s.finish,'현재 입력을 받지 않습니다.')
  if(a.type==='ask'){
   check(qaOpen(s)&&s.questions.filter(r=>r.pid===id).length<12)
   s.questions.push({id:token(),pid:id,text:text(a.value,180),likes:[]})
   if(s.id==='T17')s.focusQuestion??=s.questions[0].id
   return
  }
  if(a.type==='like'){
   const q=s.questions.find(r=>r.id===a.key)
   check(qaOpen(s)&&q)
   q.likes=q.likes.includes(id)?q.likes.filter(v=>v!==id):[...q.likes,id];return
  }
  check(p?.open&&inputs.includes(k),'응답이 마감되었습니다.')
  check(!reps.includes(k)||rep,'팀 대표만 제출할 수 있습니다.')
  if(a.type==='seat'){check(k==='seat');u.ready=true;return}
  if(a.type==='letter'){check(k==='letter'&&s.step===t&&t<3);return transition(s,'P10',s.step+1,now,true)}
  if(a.type==='buzz'){
   check(k==='buzz'&&!p.buzz&&!p.locked.includes(t),'다른 팀이 먼저 눌렀거나 이 단서에서 이미 답했습니다.')
   p.buzz={team:t};return
  }
  if(k==='clue'){
   check(rep&&!s.solved[t],'아직 맞히지 않은 팀의 대표만 제출할 수 있어요.')
   if(a.type==='hint'){
    check(s.support[t]<Math.min(s.phase,2)&&a.level===s.support[t]+1)
    s.support[t]++;return log(s,ab(t)+'팀 힌트 '+s.support[t])
   }
   check(a.type==='code'&&/^\d{7}$/.test(a.code),'암호는 일곱 자리입니다.')
   check(s.lockedUntil[t]<=now,'15초 뒤에 다시 시도해 주세요.')
   if(a.code!==DATA.codes[t][2]){s.lockedUntil[t]=now+15000;return}
   s.solved[t]=true;const row=s.scores['P08-0']??=[0,0,0];row[t]=cap[s.support[t]]
   return log(s,ab(t)+'팀 복구 완료')
  }
  check(a.type==='answer')
  const key=reps.includes(k)?t:id
  if(s.id[0]==='P'&&k!=='team')check(!own(p.answers,key),'이미 제출했습니다.')
  const r={pid:id,team:t,kind:k,order:s.rev+1}
  switch(k){
  case 'poll':case 'vote':
   check(Number.isInteger(a.pick)&&x.detail[a.pick]!==undefined,'보기를 선택해 주세요.')
   r.pick=a.pick;r.value=x.detail[a.pick];break
  case 'who':
    r.value=text(a.value,24)
    check(x.opts?['A','B','C'].includes(r.value):conf.roster.concat(conf.staff).includes(r.value),'보기를 선택해 주세요.')
    break
  case 'team':r.name=text(a.name,10);r.common=text(a.common,55);r.value=r.name+' · '+r.common;break
  default:throw Error('현재 입력이 닫혀 있습니다.')
  }
  p.answers[key]=r
  if(k==='vote'&&attendees(s).every(person=>own(p.answers,person.id)))finishRound(s,now)
 }
 // Screens only request relative steps. Resolve targets and disclosure rules on the server.
 function adjacent(s,dir){
  check(dir===1||dir===-1,'이동 방향을 확인해 주세요.')
  if(dir>0&&(mixing(s)||awaitingChoice(s)))return null
  let current=scene(s), target=current, step=s.step+dir
  if(dir>0&&at(s).kind==='buzz'&&round(s)?.published)step=at(s).answerStep
  if(step<0||step>=current.steps.length){
   target=scenes[scenes.indexOf(current)+dir]
   if(!target)return null
   step=dir>0?0:target.steps.length-1
  }
  if(target.id==='T09'&&dir<0&&!hasVotes(s))step=0
  const active=round(s)?.open&&inputs.includes(at(s).kind)&&!['seat','letter','buzz'].includes(at(s).kind)
  const reveal=['P03T','P03','P04'].includes(target.id)&&step%2===1||
    ['P05','P07'].includes(target.id)&&target.steps[step].result||
    target.id==='P08'&&step===1||target.id==='P10'&&step>0
  let confirm=''
  if(active&&at(s).kind==='vote'&&dir>0)confirm='투표를 마감하고 상무님의 선택을 기다릴까요?'
  else if(active)confirm=current.id==='T09'&&dir>0&&!hasVotes(s)?'응답이 없습니다. 투표를 마감하고 다음 장으로 이동할까요?':target.steps[step].result?'지금 응답을 마감하고 결과를 공개할까요?':'지금 응답을 마감하고 이동할까요?'
  else if(dir>0&&at(s).kind==='bonusIntro')confirm=current.name+' 게임을 건너뛸까요?'
  else if(reveal)confirm='내용을 공개할까요?'
  else if(dir>0&&target.id==='P01'&&step===0)confirm='2부 시작 전 카운트다운을 표시할까요?'
  else if(target.id==='P13'&&step===1)confirm='단체사진 촬영을 마치고 회식을 안내할까요?'
  return {id:target.id,step,confirm}
 }
 function navigation(s){
  const brief=dir=>{const t=adjacent(s,dir);return t?t.confirm:null}
  return {back:brief(-1),forward:brief(1)}
 }
 function act(s,actor,a,now=Date.now()){
  check(a.epoch===s.epoch,'장면이 바뀌었습니다. 현재 화면에서 확인해 주세요.')
  if(a.type==='focusQuestion'){
   check((actor==='H'||actor==='S')&&s.id==='T17'&&!s.bonus&&!s.paused)
   check(s.questions.some(q=>q.id===a.key),'질문을 다시 선택해 주세요.')
   s.focusQuestion=a.key
   return
  }
  if(a.type==='reset'){
   check(actor==='H'&&a.confirm===true,'진행자 화면에서 전체 초기화를 확인해 주세요.')
   // Keep only the two open console sessions and monotonic counters. Invalidate every nickname.
   const fresh=initial(conf)
   Object.assign(fresh,{control:s.control,screen:s.screen,rev:s.rev,epoch:s.epoch+1})
   for(const key of Object.keys(s))delete s[key]
   Object.assign(s,fresh)
   return
  }
  if(s.bonus){
   if(a.type==='bingoAgain'){
    const previous=s.bonus
    check(actor==='H'&&previous.kind==='bingo'&&previous.winners.length>0,'첫 판을 끝낸 뒤 다시 시작해 주세요.')
    delete s.bonus
    bonus.start(s,'bingo',now,previous.scheduled)
    // The underlying slide stays suspended for the entire series.
    s.bonus.started=previous.started
    s.bonus.round=(previous.round||1)+1
    return
   }
   if(actor==='H'&&a.type==='bonusRecap'){
    check(typeof a.show==='boolean'&&!!s.bonus.recap!==a.show)
    delete s.bonus.clip
    s.bonus.recap=a.show;s.epoch++
    return
   }
   if(s.bonus.recap)check(actor==='H'&&a.type==='bonusEnd','중간 점수를 보여 주고 있습니다.')
   if(s.bonus.kind==='bingo'&&a.type==='bingoCaptain')return changeCaptain(s,actor,a)
   if(actor==='H'&&['rep','address'].includes(a.type))return host(s,a,now)
   const advance=actor==='H'&&a.type==='bonusEnd'&&s.bonus.scheduled
   bonus.handle(s,actor,a,now)
   if(advance)transition(s,adjacent(s,1).id,0,now)
   return
  }
  if(actor==='H'&&a.type==='bonusStart'){
   const scheduled=a.scheduled===true
   if(scheduled)check(!s.paused&&at(s).kind==='bonusIntro'&&at(s).game===a.game,'현재 순서에서 시작할 수 없는 게임입니다.')
   return bonus.start(s,a.game,now,scheduled)
  }
  if(actor==='S'){
   check(a.type==='slide','스크린에서는 이전·다음 이동만 가능합니다.')
   check(!round(s)?.buzz,'답변이 끝난 뒤 이동할 수 있습니다.')
   const dest=adjacent(s,a.dir)
   check(dest,'더 이동할 장면이 없습니다.')
   check(!dest.confirm||a.confirm===true,dest.confirm)
   transition(s,dest.id,dest.step,now,a.confirm===true)
  }else if(actor==='H')host(s,a,now)
  else{check(Number.isInteger(actor)&&(s.practice||s.players[actor]?.token),'입장 후 참여해 주세요.');participant(s,actor,a,now)}
 }
 return {upgrade,due,phaseDue,duration,collecting,awaitingChoice,mixing,mixMs,deck,map,index,scene,at,qkey,round,qaOpen,board,scoreGame,scoreboard,act,tick,navigation,hasVotes,inputs,reps,conf}
}
module.exports={createRoom,initial,join,check,text,teams,ab,cap}
