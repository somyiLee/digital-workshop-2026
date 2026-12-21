'use strict'
const QRCode=require('../vendor/QRCode')
const {teams,ab,cap}=require('./room')
const DATA=require('./content')
const schedule=require('./schedule')
const H=require('./hall.json')
const {memberName,members,canDraw,responseCount,hostRoster,bingoLeaders,attendees}=require('./teams')
const script=require('./script')
const e=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function makeQR(url){
 const q=new QRCode(-1,0);q.addData(url);q.make()
 return `<div class="qr"><svg viewBox="-4 -4 ${q.moduleCount+8} ${q.moduleCount+8}" fill="#132754" shape-rendering="crispEdges"><path d="${q.modules.map((row,y)=>row.map((v,x)=>v?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')}"/></svg></div>`
}
function views(room,urls,screenURL){
 const {deck,scene,at,round,conf}=room
 const {pair,frame,hero,list,foot,copy,grid,barList,obj,dot,num,label,tf,drawing}=deck
 const bonus=require('./bonusViews')(room,e)
 const games=require("./gameViews")(room,e)
 const urlsQR=urls.map(makeQR)
 const projectStory=i=>conf.projectStories?.[i]?.approved===true?conf.projectStories[i]:null
 function withScores(s,view){
  if(view.paused||!room.scoreGame(s))return view
  const scoreboard=room.scoreboard(s)
  const {active,labels,rows}=scoreboard
  if(view.recap){
   const ranking=rows.slice().sort((a,b)=>b.total-a.total)
   const {clock,rest,...props}=view
   return {...props,ranking,scoreboard,html:games.standings({...scoreboard,ranking},clock,rest)}
  }
  const strip=rows.map(({t,name,points,total,share,rank})=>
   '<div class="scoreTeam" style="--share:'+share+'" data-rank="'+(total?rank:0)+'" data-team="'+t+'"><b>'+ab(t)+'</b><strong>'+e(name)+'</strong>'+
   '<span>이번 게임 <em>'+points[active]+'점</em></span><span>누적 <em>'+total+'점</em></span></div>').join('')
  const html='<div class="scoreCanvas">'+view.html+'</div><div class="scoreStrip" aria-label="팀별 점수">'+
   '<div class="scoreLabel">팀별 점수<small>'+e(labels[active])+'</small></div>'+strip+'</div>'
  return {...view,scoreboard,html}
 }
 function status(s,count){
  if(s.bonus)return withScores(s,bonus.status(s))
  const x=at(s),p=round(s)
  const rows=Object.values(p?.answers||{})
  const counts=teams.map(t=>s.players.filter(r=>r.ready&&r.team===t).length)
  let live
  let html=x.html,heading=x.heading,detail=x.detail,kind=x.kind,art=x.art
  const k=s.step,id=s.id,collect=!!p?.open&&room.inputs.includes(kind)
  const byTeam=room.reps.includes(kind)
  const target=byTeam?s.rep.filter(Number.isInteger).length:responseCount(s)
  const complete=collect&&target>0&&rows.length===target
  let tag=rows.length+(target?' / '+target:'')+(byTeam?'팀':'명')+(complete?' 제출 완료':byTeam?' 제출':' 참여')
  const empty='제출된 응답이 없습니다.'
  function summary(h,d,a=0){heading=h;detail=d;art=a;html=frame(scene(s).name,hero('',e(h),e(d),a),scene(s).part,'',h.length>45?'longQuestion':'')}
  function table(h,pairs){
   if(!pairs.length)return summary(h,empty)
   heading=h;detail=pairs;html=frame(h,list(pairs.map(r=>r.map(e))),scene(s).part,'','answerTable')
  }
  if(id==='IN'&&k===1){
   html=html.replace(/<div class="qr">.*?<\/div>/,urlsQR[s.addresses]||urlsQR[0]).replace('<b data-count></b>',count)
  }
  if(id==='T09'&&x.result){
   const votes=H.poll.map((_,i)=>rows.filter(r=>r.pick===i).length)
   const opts=H.poll.map((name,i)=>'ABCDEF'[i]+'　'+name)
   html=frame('AI와 일하는 방식',barList(opts,votes),rows.length+'명 응답','','aiResults')
   detail=opts.map((v,i)=>[v,votes[i]+'명 · '+Math.round(votes[i]*100/(rows.length||1))+'%'])
  }
  if(id==='T17'){
   const questions=s.questions.slice().sort((a,b)=>b.likes.length-a.likes.length)
   const count=questions.length
   heading='Leadership Q&A';detail='전체 질문 '+count+'개'
   if(!count){
    html=frame(heading,'<div class="qaLive"><div><h2>'+e(x.heading)+'</h2><p>참여 화면에서 질문·공감을 눌러 주세요.</p></div>'+obj(0,428)+'</div>','Town Hall')
   }else{
    const current=Math.max(0,questions.findIndex(q=>q.id===s.focusQuestion))
    const cards=questions.map((q,i)=>
     '<button type="button" data-question-id="'+e(q.id)+'" aria-pressed="'+(i===current)+'">'+
     '<b>Q'+String(i+1).padStart(2,'0')+'</b><span>'+e(q.text)+'</span><small>공감 <strong>'+q.likes.length+'</strong></small></button>'
    ).join('')
    const body='<div class="questionWall" role="group" aria-label="공감순 질문">'+cards+'</div>'
    html=frame(heading,body,detail+'　·　공감순',foot('참여 화면에서 질문을 남기거나 공감을 눌러 주세요.',(current+1)+' / '+count),'questionPage')
   }
  }
  const mixing=room.mixing(s)
  if(kind==='seat'){
   html=games.lineup(s,s.drawnAt!=null&&!mixing)
   if(mixing)heading='오늘, 누구와 한 팀일까요?'
  }
  if(id==='P02'&&x.result)table('우리 팀의 공통점',teams.map(t=>[s.teamNames[t],s.traits[t]||'미제출']))
  let storyLines=x.hints,nextHint
  if(kind==='who'&&x.visual){
   const clues=conf.who[Math.floor(k/2)].hints||[],shown=p?.hintCount||0
   if(shown<clues.length)nextHint=shown+1
   if(shown){
    storyLines=clues.slice(0,shown)
    const tips=storyLines.map((line,i)=>'<p><small>0'+(i+1)+'</small>'+e(line)+'</p>').join('')
    html=html.replace('</b></div><div class="tmiChoices">',()=>'</b>'+tips+'</div><div class="tmiChoices">')
   }
  }
  if(id==='P03'&&x.result)({html,heading,detail}=games.whoResult(s,x,rows))
  if(id==='P04'&&k<10){
   const vote=games.vote(s,x,rows)
   html=vote.html;live=vote.live
   heading=vote.heading;detail=vote.detail
  }
  if((id==='P05'||id==='P07')&&x.result){
   const story=id==='P05'?projectStory(Math.floor(k/4)):null
   const points=s.scores[room.qkey(s)]?.[p?.winner]
   const winner=p?.winner!=null?s.teamNames[p.winner]+' 정답'+(points!=null?'　+'+points+'점':''):'정답 공개'
   const note=story?.text?(story.name?story.name+' · ':'')+story.text:''
   const answer='<div class="projectSolution"><strong>'+e(x.heading)+'</strong><p>'+e(x.detail)+'</p></div>'
   html=id==='P07'?frame(scene(s).name,pair(copy('정답',e(x.heading),e(x.detail)),x.visual,'sketchPair'),x.idx+'　·　'+e(winner),'','sketchPage sketchReveal'):
    frame(scene(s).name,x.visual+answer,x.idx+'　·　'+e(winner),note?foot(e(note)):'','projectQuiz solvedQuiz')
   detail=[winner,x.detail]
   if(note)detail.push(note)
  }
  if(kind==='gratitude')html=games.gratitude(s,x)
  if(id==='P08'){
   const progress=teams.map(t=>[s.teamNames[t],s.solved[t]?'정답 · +'+(s.scores['P08-0']?.[t]??0)+'점':x.result?'마감':'추리 중'])
   const instructions=['순서를 맞추면 대표가 바로 제출해 주세요.','첫 번째 힌트를 요청할 수 있어요.','두 번째 힌트를 요청할 수 있어요.','매니저 지원을 요청할 수 있어요.']
   if(x.result){
    const solutions=teams.map(t=>[s.teamNames[t],DATA.codes[t][2]+' · '+progress[t][1]])
    table('세 팀의 정답',solutions)
   }else{
    html=tf('7개의 단서, 하나의 정답',pair(copy('일곱 자리 정답','카드 일곱 장의<br>순서를 맞혀 주세요.',instructions[s.phase]),list(progress.map(r=>r.map(e)))),'<span data-clock></span>','각자 단서를 읽고, 카드 번호를 순서대로 이어 붙여 주세요.')
    detail=progress
   }
  }
  const rest=schedule.isBreak(id,k)
  const minutes=rest?schedule.breakMinutes(s):undefined
  const resumeAt=rest?schedule.returnTime(s):''
  const restLabel=rest?minutes+'분 휴식'+(resumeAt?' · '+resumeAt+'에 다시 만나요.':''):''
  const breakClock=rest?'<b data-break>'+String(minutes).padStart(2,'0')+':00</b>':''
  if(id==='P01'&&k===0){
   const start=resumeAt?'<small>'+e(resumeAt)+' 시작 예정</small>':''
   const clock='<div class="playWait"><span>2부 시작</span>'+breakClock+'<span>전</span>'+start+'</div>'
   html='<div class="playCover">'+html+clock+'</div>'
   detail=resumeAt?'2부 시작 예정 '+resumeAt:'2부 시작을 기다리고 있어요.'
  }
  if(id==='P06')detail=restLabel
  if(id==='P09'&&k===1){
   const ranking=room.board(s)
   html=games.podium(s,ranking)
   detail=['인물 · A/B · 프로젝트 · 그림 · 추리'+(ranking[0].points.length>5?' · 빙고 · 노래':''),...ranking.map(r=>[(ranking.findIndex(a=>a.total===r.total)+1)+'위　'+r.name,r.points.join(' + ')+' = '+r.total+'점']),'종합 1위 팀에 상품을 드립니다.']
  }
  if(id==='P09'&&!k)table('함께한 순간',teams.map(t=>[s.teamNames[t],s.moments[t]||s.traits[t]||'기억에 남는 순간을 들려주세요.']))
  if(id==='P12'&&!k)table('End Credits',teams.map(t=>[s.teamNames[t],s.moments[t]||s.traits[t]||'함께해 주셔서 감사합니다.']))
  if(['poll','team','who'].includes(kind)){
   if((s.until||s.left)&&kind!=='team'&&kind!=='who')tag='<span data-clock></span>　'+tag
   html+=`<div class="liveTag">${collect?tag:'마감 · '+tag}</div>`
  }
  if(x.timer||kind==='team'){
   const stamp='<span data-clock></span>'
   html=html.replace(/(<div class="sh">.*?<b>).*?(<\/b>)/,'$1'+stamp+'$2')
  }
  let buzz=''
  if(kind==='buzz'){
   buzz=p?.buzz?s.teamNames[p.buzz.team]+' 답변 중':p?.winner!=null?s.teamNames[p.winner]+' 정답':!collect?'버저 마감':p.locked.length>=3?(id==='P07'?'버저 재개 또는 정답 공개를 기다려 주세요.':'발표자가 다음 단계를 열 때까지 기다려 주세요.'):'대표가 버저를 눌러 주세요.'
   html=html.replace('대표가 버저를 눌러 주세요.',e(buzz))
  }
  if(s.paused)html=`<div class="page flower">${copy('2026 Workshop','잠시 후<br>이어집니다.')}</div>`
  if(s.handout)html+=`<aside class="floatingQR">${urlsQR[s.addresses]||urlsQR[0]}</aside>`
  const pubView={...(id==='T17'?{focusQuestion:s.focusQuestion}:{}),...(live?{live}:{}),...(kind==='standings'?{recap:true,clock:breakClock,rest:restLabel}:{}),
   waiting:room.awaitingChoice(s),mixMs:mixing?room.mixMs:undefined,startsAt:schedule.startsAt,phase:s.phase,result:!!x.result||!!live,rev:s.rev,epoch:s.epoch,id,step:k,title:x.title,name:scene(s).name,part:scene(s).part,html,paused:s.paused,until:s.until,left:s.left,finish:s.finish,buzz,buzzTeam:p?.buzz?.team,open:collect,complete,target,byTeam,now:Date.now()}
  // Only these fields may leave the server for a participant.
  const mobile={heading,detail,kind,story:storyLines,example:x.example,visual:x.visual,letters:x.letters,art,program:x.program,chapterNo:x.chapterNo,sub:x.sub,opts:x.opts,idx:x.idx,prompt:x.prompt,monthly:x.monthly,july:x.july,report:x.report,links:x.links,sampleLetters:x.sampleLetters,featuredLetter:s.featuredLetter}
  return {pubView:withScores(s,pubView),mobile,p,rows,counts,nextHint}
 }
 // Previewing never opens the real round or borrows the on-air timer.
 function preview(s,id,step,count){
  const draft={...s,bonus:undefined,id,step,paused:false,handout:false,left:0,until:0,featuredLetter:undefined}
  const x=at(draft),seconds=room.duration(draft)
  if(x.kind==='seat'&&!s.teamsLocked)draft.drawnAt=undefined
  if(id==='T09'&&x.result&&!round(draft)?.published)return frame('AI와 일하는 방식',hero('익명 투표','마감 시 결과가<br>공개됩니다.','',0),'진행자 미리보기')
  if(room.inputs.includes(x.kind)){
   const key=room.qkey(draft),p=round(draft)
   draft.polls={...s.polls,[key]:{answers:{},locked:[],...p,open:true,buzz:null}}
  }
  if(seconds)draft.until=1
  const initialTime=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  let html=status(draft,count).pubView.html.replaceAll('<span data-clock></span>',initialTime)
  // The console is open without a PIN. Managed photos are only fetched on air.
  if(id==='P03'&&conf.who[Math.floor(step/2)]?.managed){
   html=html.replace(/<img class="albumPic" data-photo="[^"]+"[^>]*>/,'<div class="albumPic photoPending">사진은 출제할 때 공개됩니다</div>')
  }
  return html
 }
 function forActor(s,actor,view,online,screenCount){
  if(s.bonus)return bonus.forActor(s,actor,view,online,screenCount,{urls,screenURL,slot:s.addresses,qr:urlsQR[s.addresses]||urlsQR[0]})
  const {pubView,mobile,p,rows,counts,nextHint}=view
  if(actor==='S')return {...pubView,nav:room.navigation(s)}
  const x=at(s),k=x.kind
  if(actor==='H'){
   let n=room.index.findIndex(o=>o.id===s.id)
   let next=deck.scenes[n+1]
   const upcoming=pubView.waiting?null:s.id==='T09'&&s.step===1?null:scene(s).steps[s.step+1]?{id:s.id,step:s.step+1}:next&&{id:next.id,step:0}
   return {...pubView,index:room.index,n,breaks:{P01:schedule.breakMinutes(s,'P01'),P06:schedule.breakMinutes(s,'P06')},...notes(s),next:upcoming?preview(s,upcoming.id,upcoming.step,online.size):null,
    nextHint,kind:k,game:x.game,answerStep:x.answerStep,lockedTeams:p?.locked?.length||0,featuredLetter:s.featuredLetter,hasVotes:room.hasVotes(s),review:pubView.waiting,options:pubView.waiting?x.detail:undefined,
    canShuffle:k==='seat'&&!pubView.mixMs&&!s.paused&&canDraw(s),dealt:s.drawnAt!=null&&!pubView.mixMs,
    roster:hostRoster(s,conf,online),confirmed:attendees(s).length,bingoCaptains:bingoLeaders(s),
    answers:s.id==='T09'||s.id==='P04'?rows.map(()=>({value:'참여'})):Object.entries(p?.answers||{}).map(([key,r])=>({...r,key})),
    published:p?.published,questions:s.questions.map(({id,text,likes})=>({id,text,count:likes.length})).sort((a,b)=>b.count-a.count),board:room.board(s),scoreboard:pubView.scoreboard||room.scoreboard(s),scores:s.scores,support:s.support,solved:s.solved,
    rep:s.rep,teams:s.teamNames,mode:conf.mode,logs:s.logs,online:online.size,screens:screenCount,
    urls,slot:s.addresses,screenURL,handout:s.handout,qr:urlsQR[s.addresses]||urlsQR[0],
    canCollect:room.collecting(s)}
  }
  const player=s.players[actor],t=player.team,isRep=s.rep[t]===actor
  const teamVisible=Number.isInteger(t)&&s.id[0]==='P'&&(s.id!=='P01'||k==='seat'&&!pubView.mixMs&&s.drawnAt!=null)
  const anonymous=s.id==='T09'&&s.step>1||s.id==='T17'
  const response=anonymous?undefined:p?.answers[room.reps.includes(k)?t:actor]
  const data={...pubView,...mobile,me:anonymous?'':player.name,qa:room.qaOpen(s),questions:[],submitted:!!response,
   own:response?.pid===actor?response:undefined,canSend:pubView.open&&(!room.reps.includes(k)||isRep)}
  if(s.id==='P09'&&s.step===1&&!s.paused)data.scoreboard=room.scoreboard(s)
  if(data.qa)data.questions=s.questions.map(q=>({id:q.id,text:q.text,liked:q.likes.includes(actor),count:q.likes.length})).sort((a,b)=>b.count-a.count)
  if(teamVisible)Object.assign(data,{team:t,teamName:s.teamNames[t],rep:isRep,ready:player.ready,
   members:members(s,t).map(r=>({name:memberName(conf,r),ready:r.ready,rep:r.id===s.rep[t]}))})
  if(teamVisible&&(k==='clue'||k==='solution'))Object.assign(data,{card:DATA.clues[t][player.card].slice(1),hints:DATA.hints.slice(0,Math.min(2,s.support[t])).concat(s.support[t]===3?[ab(t)+'팀은 '+DATA.codes[t][1].split(' → ')[0]+' 카드가 첫 번째입니다.']:[]),level:s.support[t],solved:s.solved[t],retry:s.lockedUntil[t],
   hintCost:s.support[t]<Math.min(s.phase,2)?cap[s.support[t]+1]:0,
   solution:x.result?DATA.codes[t].slice(1):undefined})
  if(data.card&&data.members?.length<7){
   const group=members(s,t),remaining=DATA.clues[t].filter((_,i)=>!group.some(p=>p.card===i))
   data.extraCards=remaining.filter((_,i)=>i%group.length===player.seat).map(c=>c.slice(1))
  }
  if(k==='clue')data.canSend=data.canSend&&isRep&&!s.solved[t]&&s.lockedUntil[t]<=Date.now()
  if(k==='buzz'){
   data.canSend=data.canSend&&!p?.buzz&&!p?.locked.includes(t)
   if(!p?.buzz&&p?.open&&p.locked.includes(t))data.buzz=s.id==='P07'?'버저가 다시 열리면 도전해 주세요.':'다음 단서에서 다시 도전해 주세요.'
  }
  if(k==='letter')data.canSend=data.canSend&&s.step===t
  if(s.id>='T06'&&s.id<='T17'){data.groups=DATA.groups;data.parts=deck.parts}
  if(k==='who'&&!x.opts)data.people=conf.roster.concat(conf.staff).filter(Boolean).sort()
  if((s.id==='P03'||s.id==='P04')&&pubView.result){
   data.points=s.scores[room.qkey(s)]?.[t]??0
   data.hit=response?(s.id==='P04'?response.pick===p.choice:response.value===conf.who[Math.floor(s.step/2)].answer):null
  }
  return data
 }
 function notes(s){
  const x=at(s)
  return {time:schedule.isBreak(s.id,s.step)?schedule.breakMinutes(s)+(s.id==='P01'?'분 후 시작':'분 휴식'):scene(s).time,links:x.links,script:script(room,s),privateNote:x.ans||'',
   previewDraw:x.read!==undefined?drawing(x.read):null}
 }
 return {status,forActor,preview,notes}
}
module.exports=views
