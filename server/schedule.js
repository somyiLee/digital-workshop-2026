'use strict'
// Elapsed minutes from the workshop start in Korea. One clock for all three views.
const hour=process.env.WORKSHOP_HOUR==='13'?13:14
const startsAt=Date.parse(`2026-12-22T${hour}:00:00+09:00`)
const pad=n=>String(n).padStart(2,'0')
const time=min=>pad(hour+Math.floor(min/60))+':'+pad(min%60)
const period=(start,end)=>time(start)+'–'+time(end)
const times={IN:'12월 22일 '+time(0)+' 시작'}
function ranges(ids,offsets){
 ids.split(' ').forEach((id,i)=>{times[id]=period(offsets[i],offsets[i+1])})
}
ranges('T01 T02 T03 T04 T06 T07 T08 T09 T10 T11 T12 T13 T14 T15 T16 T17 T18',
 [0,1,3,5,8,11,13,14,17,21,25,28,31,37,41,42,49,50])
ranges('P01 P02 P03 P04 P05 P06 P07 P08 P09 P10 P11 P12 P13',
 [60,65,75,95,105,115,125,140,160,165,167,172,175,180])
Object.assign(times,{P03T:times.P03,P03S:time(95),P07S:time(140),P08S:time(160)})
// The workshop overview and the Town Hall title share the original opening minute.
const midOpening=time(0)+':30'
Object.assign(times,{OP:time(0)+'–'+midOpening,T01:midOpening+'–'+time(1)})
// Public overview and private running order both follow the workshop clock.
const program=[
 {label:'Part 1',name:'Town Hall',time:period(0,50),art:0},
 {label:'휴식',name:'10분 휴식 예정',time:period(50,60)},
 {label:'Part 2',name:'Team Building',time:period(60,180),art:2}
]
const sections={}
function group(id,start,end,label,name,part){
 sections[id]={label,name,time:period(start,end),part}
 if(id.endsWith('B'))times[id]=time(start)
}
group('T01',0,3,'01','Opening Remarks','Part 1 · Town Hall')
group('T02B',3,14,'02','2026 Highlights')
group('T08B',14,25,'03','From Digital to Intelligence')
group('T11B',25,42,'04','From AI Pilots to Client Work')
group('T16B',42,50,'05','Leadership Q&A & Closing')
group('P01',60,65,'','프롤로그','Part 2 · Team Building')
group('P02',65,95,'01','Meet the Cast')
group('P03B',95,115,'02','Behind the Scenes')
group('P06B',125,160,'03','One Take, Seven Views')
sections.P08X={label:'선택',name:'보너스 게임',time:'시간에 따라 진행'}
times.P08X=times.P08Y='선택 진행'
group('P08B',160,180,'04','End Credits')
const isBreak=(id,step=0)=>id==='P01'&&step===0||id==='P06'
const breakMinutes=(s,id=s.id)=>s.breaks?.[id]??10
// The actual return time follows the host's timer, even for a late start.
const returnTime=s=>s.until?new Date(s.until+9*3600000).toISOString().slice(11,16):''
module.exports={isBreak,breakMinutes,returnTime,startsAt,hour,time,times,period,program,sections,returnAt:startsAt+3600000,returnLabel:'오후 '+(hour-11)+'시',spokenReturn:['한 시','두 시','세 시','네 시'][hour-12]}
