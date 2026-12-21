'use strict'
const {randomInt}=require('node:crypto')

function shuffled(n){
 const order=Array.from({length:n},(_,i)=>i)
 for(let i=n-1;i>0;i--){
  const j=randomInt(i+1)
  ;[order[i],order[j]]=[order[j],order[i]]
 }
 return order
}

// A phone owns its nickname, login and Town Hall history. The name on the
// draw board owns its team, representative role and single puzzle clue.
const memberId=p=>p.member??p.id
const members=(s,team)=>s.players.filter(p=>p.team===team).sort((a,b)=>a.seat-b.seat)
const memberName=(conf,p)=>conf.roster[memberId(p)]||p.name||'참여자 '+(memberId(p)+1)
// The configured roster supplies names for the draw, not a limit on check-ins.
const responseCount=s=>s.practice?s.players.length:s.players.filter(p=>p.token).length
function extraSeat(s){
 const groups=[0,1,2].map(t=>members(s,t))
 const team=groups.reduce((best,row,t)=>row.length<groups[best].length?t:best,0)
 const row=groups[team],seat=row.length
 const unused=Array.from({length:7},(_,i)=>i).find(i=>!row.some(p=>p.card===i))
 const card=unused??row[seat%7].card
 const player={id:s.players.length,team,seat,card,guest:true,name:'',token:'',ready:false}
 s.players.push(player)
 return player
}
function claimGuest(s,p){
 if(p.linked)throw Error('이미 이름을 확인했습니다.')
 const slot=p.guest?p:s.players.find(r=>r.guest&&!r.linked)||extraSeat(s)
 claimName(s,p,memberId(slot))
}
function linkRemainingGuests(s){
 if(!s.players.some(p=>!p.guest&&!p.linked))for(const p of s.players)if(p.guest&&p.token)p.linked=true
}
const needsName=(s,p)=>!!p.token&&!p.linked&&s.id.startsWith('P')&&s.id<'P12'
function claimName(s,p,index){
 if(!Number.isInteger(index))throw Error('본인 이름을 선택해 주세요.')
 const other=s.players.find(r=>memberId(r)===index)
 if(!other||other.linked)throw Error('이미 선택한 이름입니다. 진행자에게 알려 주세요.')
 if(p.linked&&(s.id!=='P01'||s.teamsLocked||p.ready))throw Error('이미 이름을 확인했습니다.')
 const prior=memberId(p)
 if(other!==p){
  for(const key of ['team','seat','card','guest']){
   const tmp=p[key];p[key]=other[key];other[key]=tmp
  }
  s.rep=s.rep.map(id=>id===p.id?other.id:id===other.id?p.id:id)
 }
 other.member=prior;p.member=index;p.linked=true
 linkRemainingGuests(s)
}
function drawTeams(s,now){
 const order=shuffled(s.players.length)
 const cards=[shuffled(7),shuffled(7),shuffled(7)]
 for(const p of s.players){
  const pos=order[memberId(p)]
  p.team=pos%3
  p.seat=Math.floor(pos/3)
  p.card=cards[p.team][p.seat%7]
  p.ready=false
  if(!p.seat)s.rep[p.team]=p.id
 }
 s.drawnAt=now
}
function canDraw(s){
 return !s.teamsLocked&&!Object.keys(s.scores).length&&!Object.keys(s.polls).some(k=>/^P0[2-8]-/.test(k))
}

module.exports={responseCount,extraSeat,claimGuest,linkRemainingGuests,memberId,memberName,members,claimName,needsName,drawTeams,canDraw,shuffled}
