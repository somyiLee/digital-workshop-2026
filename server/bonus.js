'use strict'
const {drawTeams,bingoLeaders}=require('./teams')
const range=n=>Array.from({length:n},(_,i)=>i)
const lines=range(5).flatMap(i=>[range(5).map(j=>5*i+j),range(5).map(j=>5*j+i)])
lines.push([0,6,12,18,24],[4,8,12,16,20])
const scoreValue={bingo:2,song:1}
const names={bingo:'숫자 빙고',song:'노래 맞히기'}

// Derive the turn from accepted calls so a reload cannot skip a team.
const bingoTurn=b=>b.ready.every(Boolean)&&!b.winners.length?b.called.length%3:null

function progress(game){
 const called=new Set(game.called)
 return game.boards.map(board=>{
  const matches=lines.filter(line=>line.every(i=>called.has(board[i])))
  return {filled:board.filter(Boolean).length,lines:matches.length,marked:board.map(n=>called.has(n)),complete:[...new Set(matches.flat())]}
 })
}
const totals=(s,game)=>{
 const points=[0,0,0]
 let used=false
 for(const [key,values] of Object.entries(s.scores)){
  if(!/^(bingo|song)-\d+$/.test(key))continue
  if(game&&!key.startsWith(game+'-'))continue
  used=true
  values.forEach((score,i)=>points[i]+=score)
 }
 return used?points:null
}

function createBonus({check,text,log,conf}){
 function start(s,kind,now,scheduled=false){
  check(!s.bonus&&['bingo','song'].includes(kind),'보너스 게임을 확인해 주세요.')
  if(s.drawnAt==null)drawTeams(s,now)
  const b=s.bonus={kind,started:now,serial:0,scheduled}
  if(kind==='bingo'){
   b.boards=range(3).map(()=>Array(25).fill(null))
   b.ready=[false,false,false];b.versions=[0,0,0]
   b.called=[];b.winners=[]
  }else Object.assign(b,{number:1,open:false,locked:[],revealed:false})
  s.epoch++
  log(s,names[kind]+(scheduled?' 시작 · 진행 순서': ' 시작 · '+s.id+' '+(s.step+1)+'장 보관'))
 }
 // The ordinary slide and its open poll stay in place. Only running clocks move.
 function end(s,now){
  const elapsed=Math.max(0,now-s.bonus.started)
  const extend=t=>t>s.bonus.started?t+elapsed:t
  s.until=extend(s.until)
  s.lockedUntil=s.lockedUntil.map(extend)
  log(s,names[s.bonus.kind]+(s.bonus.scheduled?' 종료 · 다음 순서':' 종료 · '+s.id+' '+(s.step+1)+'장 복귀'))
  delete s.bonus;s.epoch++
 }
 function award(s,winners){
  const b=s.bonus
  const id=b.kind+'-'+(s.bonusCount||0)
  s.bonusCount=(s.bonusCount||0)+1
  s.scores[id]=range(3).map(t=>winners.includes(t)?scoreValue[b.kind]:0)
  log(s,names[b.kind]+' · '+winners.map(t=>s.teamNames[t]).join(', ')+' +'+scoreValue[b.kind]+'점')
 }
 // Leaders can arrange their boards concurrently. A change by another team
 // must never invalidate a leader's pending edits.
 function arrange(b,t,a){
  check(!b.called.length,'첫 숫자를 부른 뒤에는 배치를 바꿀 수 없어요.')
  check(a.team===t&&a.version===b.versions[t],'빙고판이 바뀌었어요. 팀의 현재 배치를 확인해 주세요.')
  if(a.type==='bingoEdit'){
   check(b.ready[t]);b.ready[t]=false
  }else{
   check(!b.ready[t],'이미 확정한 빙고판입니다.')
   const board=a.numbers
   check(Array.isArray(board)&&board.length===25&&typeof a.ready==='boolean','5×5 빙고판을 확인해 주세요.')
   const used=board.filter(n=>n!==null)
   check(used.every(n=>Number.isInteger(n)&&n>=1&&n<=50)&&new Set(used).size===used.length,'1~50 사이의 서로 다른 숫자를 배치해 주세요.')
   check(!a.ready||used.length===25,'25칸을 모두 채워 주세요.')
   b.boards[t]=board.slice()
   b.ready[t]=a.ready
  }
  b.versions[t]++;b.serial++
 }
 function handle(s,actor,a,now){
  const b=s.bonus
  const host=actor==='H'
  const player=Number.isInteger(actor)&&s.players[actor]
  check(host||player,'보너스 게임은 진행자가 제어합니다.')
  if(host&&a.type==='bonusEnd')return end(s,now)
  if(player){
   check(Number.isInteger(player.team),'팀에 배정된 참여자만 이용할 수 있어요.')
   check((b.kind==='bingo'?bingoLeaders(s):s.rep)[player.team]===actor,'팀 대표만 참여할 수 있습니다.')
  }
  if(b.kind==='bingo'&&['bingoBoard','bingoEdit'].includes(a.type)){
   check(player,'빙고판은 팀장만 배치할 수 있어요.')
   return arrange(b,player.team,a)
  }
  check(a.serial===b.serial,'게임이 진행됐어요. 현재 화면을 확인해 주세요.')
  if(b.kind==='bingo'){
   check(player&&a.type==='bingoCall','번호는 차례가 된 팀의 팀장만 선택할 수 있어요.')
   check(a.version===undefined||a.version===b.versions[player.team],'팀장이 바뀌었습니다. 번호를 다시 선택해 주세요.')
   check(!b.winners.length,'이미 끝난 빙고입니다.')
   check(b.ready.every(Boolean),'세 팀 모두 배치를 확정한 뒤에 숫자를 불러 주세요.')
   check(player.team===bingoTurn(b),'지금은 다른 팀의 차례예요.')
   check(Number.isInteger(a.number)&&a.number>=1&&a.number<=50&&!b.called.includes(a.number),'아직 부르지 않은 1~50 사이의 숫자를 골라 주세요.')
   b.called.push(a.number)
   b.winners=progress(b).flatMap((p,i)=>p.lines>=3?[i]:[])
   if(b.winners.length)award(s,b.winners)
  }else if(!host){
   check(a.type==='songBuzz'&&b.open&&!b.revealed&&!b.buzz&&!b.locked.includes(player.team),'현재 버저를 누를 수 없어요.')
   b.buzz={team:player.team}
  }else if(a.type==='songNext'){
   check(b.revealed,'먼저 정답을 공개해 주세요.')
   Object.assign(b,{number:b.number+1,open:false,locked:[],buzz:null,revealed:false,answer:'',winner:null})
  }else{
   check(!b.revealed,'정답을 이미 공개했습니다.')
   switch(a.type){
    case 'songStop':
     check(!b.buzz)
     break
    case 'songPlay':
     check(!b.buzz)
     if(a.clip){
      const {index,seconds}=a.clip
      check(Number.isInteger(index)&&index>=0&&index<17&&[1,3,5].includes(seconds))
      b.clip={index,seconds,serial:b.serial+1}
     }else delete b.clip
     b.open=true;b.locked=[]
     break
    case 'songClose':
     check(!b.buzz);b.open=false
     break
    case 'songJudge':
     check(b.buzz&&typeof a.ok==='boolean','답변 팀과 판정을 확인해 주세요.')
     if(!a.ok){b.locked.push(b.buzz.team);b.buzz=null;break}
     b.answer=text(a.answer,80);b.winner=b.buzz.team
     award(s,[b.winner]);b.buzz=null;b.revealed=true;b.open=false
     break
    case 'songReveal':
     check(!b.buzz,'먼저 정답을 판정해 주세요.')
     b.answer=text(a.answer,80);b.revealed=true;b.open=false
     break
    default:check(false)
   }
  }
  if(a.type!=='songPlay')delete b.clip
  b.serial++
 }
 return {start,handle}
}
module.exports={createBonus,progress,totals,scoreValue,names,bingoTurn}
