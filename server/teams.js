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

// A workshop login is the seat. Network reconnects reuse the same cookie and nickname.
const present=(s,p)=>!!(p&&(s.practice||p.token))
const attendees=s=>s.players.filter(p=>present(s,p))
const members=(s,team)=>attendees(s).filter(p=>p.team===team).sort((a,b)=>a.seat-b.seat)
const memberName=(_conf,p)=>p.name
const responseCount=s=>attendees(s).length
const bingoLeaders=s=>s.rep.map((id,t)=>s.bingoCaptains?.[t]??id)
function hostRoster(s,conf,online,rep=s.rep){
 return attendees(s).map(p=>({
  id:p.id,name:p.name,member:p.name,team:p.team,
  ready:p.ready,rep:p.id===rep[p.team],online:online.has(p.id)
 }))
}
function addSeat(s,p){
 const groups=[0,1,2].map(t=>members(s,t))
 const team=groups.reduce((best,row,t)=>row.length<groups[best].length?t:best,0)
 const row=groups[team],seat=row.length
 const unused=Array.from({length:7},(_,i)=>i).find(i=>!row.some(u=>u.card===i))
 const card=unused??row[seat%7].card
 Object.assign(p,{team,seat,card,ready:false})
 if(!seat)s.rep[team]=p.id
}
function drawTeams(s,now){
 const people=attendees(s),order=shuffled(people.length)
 const cards=[shuffled(7),shuffled(7),shuffled(7)]
 s.rep=[null,null,null]
 delete s.bingoCaptains
 for(const [pos,index] of order.entries()){
  const p=people[index]
  p.team=pos%3
  p.seat=Math.floor(pos/3)
  p.card=cards[p.team][p.seat%7]
  p.ready=false
  if(!p.seat)s.rep[p.team]=p.id
 }
 s.drawnAt=now
}
// Upgrade preallocated v4 slots without changing session ids, team scores or boards.
function migrateAttendance(s){
 if(s.attendanceVersion===2)return false
 s.attendanceVersion=2
 for(const p of s.players){
  if(!present(s,p)||s.drawnAt==null)Object.assign(p,{team:null,seat:null,card:null,ready:false})
  delete p.member;delete p.linked;delete p.guest
 }
 for(const t of [0,1,2]){
  const row=members(s,t)
  row.forEach((p,i)=>p.seat=i)
  if(!row.some(p=>p.id===s.rep[t]))s.rep[t]=row[0]?.id??null
  if(s.bingoCaptains&&!row.some(p=>p.id===s.bingoCaptains[t]))s.bingoCaptains[t]=null
 }
 if(s.drawnAt!=null)for(const p of attendees(s))if(p.team==null)addSeat(s,p)
 return true
}
function canDraw(s){
 return !s.teamsLocked&&!Object.keys(s.scores).length&&!Object.keys(s.polls).some(k=>/^P0[2-8]-/.test(k))
}
module.exports={responseCount,present,attendees,hostRoster,addSeat,memberName,members,drawTeams,canDraw,shuffled,migrateAttendance,bingoLeaders}
