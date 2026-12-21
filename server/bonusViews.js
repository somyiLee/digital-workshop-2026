'use strict'
const {memberName,memberId,members}=require('./teams')
const {names,progress,scoreValue,bingoTurn}=require('./bonus')
module.exports=function bonusViews(room,e){
 const teams=[0,1,2]
 const badge=t=>'<i class="teamBadge">'+('ABC'[t])+'</i>'
 function bingo(s,grids,turn){
  const {called,ready,winners}=s.bonus
  const won=winners.length>0,preparing=!ready.every(Boolean)
  const label=won?(winners.length>1?'공동 승리':'승리'):preparing?'빙고판 준비':'번호 선택 차례'
  const who=won?winners.map(t=>s.teamNames[t]).join(' · '):preparing?ready.filter(Boolean).length+' / 3팀':s.teamNames[turn]
  const cards=grids.map(({lines,marked,complete,filled},t)=>{
   const hot=won?winners.includes(t):preparing?ready[t]:t===turn
   const cells=marked.map((on,i)=>'<i class="'+(preparing?(i<filled?(ready[t]?'line':'on'):''):complete.includes(i)?'line':on?'on':'')+'"></i>').join('')
   const note=preparing?(ready[t]?'준비 완료':filled+' / 25칸'):lines+'줄'
   return `<section class="raceCard t${t} ${hot?'hot':''}">
    <h2>${badge(t)}<span>${e(s.teamNames[t])}</span></h2>
    <div class="raceGrid">${cells}</div>
    <footer><b>${note}</b><div>${preparing?'':[0,1,2].map(n=>'<i class="'+(lines>n?'line':'')+'"></i>').join('')}</div></footer>
   </section>`
  }).join('')
  return `<div class="page bonusPage bingoStage">
    <div class="bonusKicker">ONE MORE GAME <span>5 × 5　·　3줄 먼저 완성하기</span></div>
    <div class="bingoRace">
     <div class="callSide">
      <div class="numberBall">${called.at(-1)??(preparing?'?':'✓')}</div>
      <small>${label}${won?'　+'+scoreValue.bingo+'점':''}</small><strong class="${who.length>14?'manyNames':''}">${e(who)}</strong>
     </div>
     ${cards}
    </div>
    <div class="callStrip">${called.length?'<b>최근 숫자</b>'+called.slice(-10).map(n=>'<i>'+n+'</i>').join(''):!preparing?'<b>A → B → C</b>팀장님이 차례대로 한 번호씩 골라 주세요. 세 팀의 판에 동시에 표시됩니다.':'<b>팀 빙고</b>팀원들과 상의해서 팀장이 1~50 중 서로 다른 숫자 25개를 배치해 주세요.'}</div>
   </div>`
 }
 function song(s){
  const b=s.bonus,t=b.buzz?.team
  const tag=b.revealed?b.winner!=null?e(s.teamNames[b.winner])+' 정답　+1점':'정답 공개':
   t!=null?e(s.teamNames[t])+' 답변 중　<span data-buzz></span>':b.locked.length===3?'다시 들을 준비를 해 주세요.':b.open?'곡명을 알면 대표가 버저를 눌러 주세요.':'노래를 듣고 제목을 맞혀 주세요.'
  return `<div class="page bonusPage songStage">
    <div class="bonusKicker">ONE MORE GAME <span>노래 맞히기　·　${String(b.number).padStart(2,'0')}</span></div>
    <div class="tunePair"><div>
     <small>${b.revealed?'Now Playing':t!=null?'Buzz!':'Guess the Song'}</small>
     ${b.revealed?'<h1 class="trackAnswer" style="font-size:'+Math.max(40,Math.min(96,Math.floor(405/Math.sqrt(b.answer.length))))+'px">'+e(b.answer)+'</h1>':'<h1>이 노래의<br>제목은?</h1>'}
     <div class="songStatus">${tag}</div>
    </div><div class="recordArt ${b.open&&!b.buzz?'spinning':''}"><i></i><b>♪</b><span>♫</span></div></div>
    <div class="songSeats">${teams.map(i=>'<div class="t'+i+(t===i||b.winner===i?' hot':'')+'">'+badge(i)+'<b>'+e(s.teamNames[i])+'</b><span>'+(b.winner===i?'정답':b.revealed?'':i===t?'답변 중':b.locked.includes(i)?'오답':b.open?'버저':'대기')+'</span></div>').join('')}</div>
   </div>`
 }
 function status(s){
  const b=s.bonus
  const common={id:s.id,step:s.step,rev:s.rev,epoch:s.epoch,bonus:b.kind,serial:b.serial,
   kind:b.kind,name:names[b.kind],teams:s.teamNames,now:Date.now(),until:0,paused:false,buzzUntil:0}
  if(b.kind==='bingo'){
   const grids=progress(b),turn=bingoTurn(b)
   return {...common,grids,turn,ready:b.ready,called:b.called,winners:b.winners,html:bingo(s,grids,turn)}
  }
  return {...common,number:b.number,open:b.open,revealed:b.revealed,answer:b.revealed?b.answer:undefined,
   buzzTeam:b.buzz?.team,buzzUntil:b.buzz?.until||0,locked:b.locked,winner:b.winner,html:song(s)}
 }
 function forActor(s,actor,view,online,screens,connection){
  if(actor==='S')return {...view,nav:{back:null,forward:null}}
  const b=s.bonus
  if(actor==='H')return {...view,...connection,screens,online:online.size,rep:s.rep,board:room.board(s),dealt:true,
   title:room.at(s).title,returnName:room.scene(s).name,scheduledNext:b.scheduled?room.index[room.index.findIndex(o=>o.id===s.id)+1].name:undefined,returnPaused:s.paused,
   remaining:s.left||Math.max(0,s.until-b.started),mode:room.conf.mode,
   roster:s.players.map(p=>({id:p.id,name:p.name,member:memberName(room.conf,p),team:p.team,linked:p.linked,online:online.has(p.id)}))}
  const p=s.players[actor],t=p.team
  if(!p.linked&&p.token)return {...view,me:p.name,pickName:true,
   nameOptions:s.players.filter(u=>!u.linked&&!u.guest).map(u=>({index:memberId(u),name:memberName(room.conf,u)})).sort((a,b)=>a.name.localeCompare(b.name,'ko'))}
  const rep=s.rep[t]===actor
  const canSend=rep&&(b.kind==='bingo'?!b.ready[t]&&!b.called.length:b.open&&!b.buzz&&!b.locked.includes(t))
  return {...view,team:t,teamName:s.teamNames[t],me:memberName(room.conf,p),rep,canSend,canCall:rep&&view.turn===t,numbers:b.boards?.[t],boardVersion:b.versions?.[t],
   members:members(s,t).map(u=>({name:memberName(room.conf,u),rep:u.id===s.rep[t]}))}
 }
 return {status,forActor}
}
