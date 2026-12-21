'use strict'
const {members,memberName,attendees}=require('./teams')

module.exports=function gameViews(room,e){
 const {frame,foot,dot}=room.deck
 const teams=[0,1,2],letter=i=>'ABC'[i]
 function lineup(s,show){
  const order=attendees(s)
  const count=order.length,ready=order.filter(p=>p.ready).length
  if(!count)return frame('팀 배정','<div class="bigLabel">참여자가 입장하기를 기다리고 있어요.</div>','참석 0명',foot('참여 화면에서 닉네임으로 입장해 주세요.'))
  const rank=new Map(order.map((p,i)=>[p.id,i]))
  const max=Math.max(Math.ceil(count/3),...teams.map(t=>members(s,t).length)),pages=Math.ceil(max/16)
  const pageSize=Math.ceil(max/pages)
  const columns=pageSize>8?Math.ceil(pageSize/2):Math.max(3,pageSize)
  const rows=teams.map(t=>{
   const row=show?members(s,t):order.slice(Math.ceil(t*count/3),Math.ceil((t+1)*count/3))
   const seated=row.filter(r=>r.ready).length
   const label=show?letter(t)+'팀':'?'
   const tags=row.map((p,i)=>{
    const rep=show&&s.rep[t]===p.id
    const name=memberName(room.conf,p),long=Array.from(name).length>4
    const page=Math.floor(i*pages/row.length)
    return '<div data-member="'+rank.get(p.id)+'" data-page="'+page+'" '+(page?'hidden ':'')+'class="nameTile'+(long?' longName':'')+(show&&p.ready?' seated':'')+'">'+
     (rep?'<small>대표</small>':'')+'<span>'+e(name)+'</span></div>'
   }).join('')
   return '<section><div class="teamKey"><b>'+label+'</b>'+(show?'<small>'+seated+' / '+row.length+'</small>':'')+'</div>'+tags+'</section>'
  }).join('')
  const page=pages>1?'<b data-draw-page>1 / '+pages+'</b>　':''
  return frame(show?'오늘의 세 팀':'오늘, 누구와 한 팀일까요?',
   '<div class="drawGrid'+(pageSize>8?' compactDraw':'')+'" data-pages="'+pages+'" data-started="'+((s.drawnAt||0)+room.mixMs)+'" style="--columns:'+columns+'">'+rows+'</div>',
   page+(show?'착석　'+ready+' / '+count:'Team Building　·　'+count+'명'),
   foot(show?'같은 팀끼리 모여서 착석 완료를 눌러 주세요.':'잠시 후 팀이 공개됩니다.',show?'대표는 손을 들어 주세요.':'A · B · C 세 팀'),
   'drawBoard '+(show?'dealt':'waiting'))
 }
 function awards(s){
  const row=s.scores[room.qkey(s)]||[0,0,0]
  const teamsText=teams.map(t=>[s.teamNames[t],'+'+row[t]+'점'])
  const html='<div class="awardRow">'+teamsText.map(([name,score],t)=>'<div>'+dot(t,32)+'<span>'+e(name)+'</span><b>'+score+'</b></div>').join('')+'</div>'
  return {html,teamsText}
 }
 function whoResult(s,x,rows){
  const {choices,answer}=room.conf.who[Math.floor(s.step/2)]
  const win=rows.filter(r=>r.value===answer).length
  const answerLabel=choices.length?answer+' · '+choices['ABC'.indexOf(answer)]:answer
  const points=awards(s)
  const info=rows.length+'명 중 '+win+'명 정답'
  const label=x.example?(x.visual?'AI 예시 사진':'예시 퀴즈')+'　·　':''
  const note=x.example?(x.visual?'사진과 정답은 연습용입니다.':'가상 응답으로 만든 예시입니다.'):''
  const result='<div class="rightGuess"><b>'+(x.example?'예시 정답':'정답')+'</b><h2>'+e(answerLabel)+'</h2><p>'+info+'</p></div>'
  const body=x.visual?'<div class="albumAnswer">'+x.visual+result+'</div>':result
  const html=frame('Who Am I?',body+points.html,label+x.idx,foot('정답자 한 명당 팀에 1점',note),'guessResult')
  return {html,heading:'정답 · '+answerLabel,detail:[info,...points.teamsText]}
 }
 function vote(s,x,rows){
  const q=Math.floor(s.step/2),question=room.scene(s).steps[2*q],opts=question.detail
  const p=room.round(s),total=rows.length
  // The split and the winning choice only exist in the published payload.
  if(x.kind!=='decision'||p?.choice==null){
   const waiting=x.kind==='decision'
   const cards=opts.map((v,i)=>'<section data-option="'+i+'"><b>'+letter(i)+'</b><div>'+e(v)+'</div></section>').join('')
   const body='<h2>'+e(question.heading)+'</h2><div class="votePair">'+cards+'</div>'
   const label=waiting?'상무님, 어느 쪽이 더 마음에 드세요?':p?.published?'투표 마감':'상무님의 선택을 예상해 주세요.'
   const html=frame('상무님의 선택',body,question.idx+'　·　'+(waiting?'투표 마감':'예상 투표'),
    foot(label,total+'명 참여'),'votePage sealedVote')
   return {html,heading:question.heading,detail:opts}
  }
  const choice=p.choice,a=rows.filter(r=>r.pick===0).length
  const ratio=total?Math.round(a/total*100):0
  const counts=[a,total-a],percent=[ratio,total?100-ratio:0]
  const live={counts,percent,total,choice,options:opts}
  const results=opts.map((v,i)=>[letter(i)+' · '+v,counts[i]+'명 · '+percent[i]+'%'])
  const track='<div class="voteTrack"><i style="width:'+percent[0]+'%"></i><i style="width:'+percent[1]+'%"></i></div>'
  const points=awards(s)
  const heading='상무님의 선택 · '+letter(choice)+' · '+opts[choice]
  const reveal='<div class="answerVote"><b>'+letter(choice)+'</b><div><h2>'+e(opts[choice])+'</h2><p>'+e(question.heading)+'</p></div></div>'
  const final='<div class="voteSides">'+results.map(([opt,value])=>'<span>'+e(opt)+'　'+value+'</span>').join('')+'</div>'
  const html=frame('상무님의 선택',reveal+final+track+points.html,question.idx,foot('우리의 예상',total+'명 중 '+counts[choice]+'명 정답'),'votePage answerPage')
  return {html,heading,detail:results,live}
 }
 function standings(board,clock='',rest=''){
  const {active,labels,ranking}=board
  const rows=ranking.map(r=>'<div class="rankRow" style="--share:'+r.share+'" data-rank="'+r.rank+'" data-t="'+r.t+'">'+
   '<strong>'+(r.tied?'공동 ':'')+r.rank+'위</strong><div><b>'+letter(r.t)+'</b><span>'+e(r.name)+'</span></div>'+
   '<span>'+r.points[active]+'<small>점</small></span><em>'+r.total+'<small>점</small></em></div>').join('')
  const body='<div class="rankHead"><span>누적 순위</span><span>팀 이름</span><span>이번 게임</span><span>누적 점수</span></div>'+rows
  return frame('팀별 중간 점수',body,e(labels[active])+(clock?'　·　휴식 '+clock:''),
   foot(clock?'종이 두 장과 펜을 준비해 주세요.':'누적 점수가 같으면 공동 순위입니다.',rest),'rankPage')
 }
 function gratitude(s,x){
  const caption=(x.sampleLetters?'예시 메시지　·　':'')+x.idx
  const selected=s.featuredLetter
  if(x.detail[selected]){
   const message=x.detail[selected]
   const size=Math.min(72,Math.max(21,Math.floor(730/Math.sqrt(Array.from(message).length))))
   const content='<div class="largeThanks" data-letter="-1"><p style="font-size:'+size+'px">'+e(message)+'</p></div>'
   return frame('올해의 고마운 사람',content,caption,'','thanksPage')
  }
  const items=x.detail.map((line,i)=>'<div data-letter="'+i+'"><i aria-hidden="true">♥</i><p>'+e(line)+'</p></div>').join('')
  const size=x.detail.length<=3?'few':x.detail.length<=12?'some':'many'
  return frame('올해의 고마운 사람','<div class="thanksWall '+size+'">'+items+'</div>',caption,'','thanksPage')
 }
 function podium(s,ranking){
  const winners=ranking.filter(r=>r.total===ranking[0].total)
  const prize=ranking[0].total?(winners.length>1?'공동 1위 팀 시상':'종합 1위 팀 시상'):'점수 집계 전'
  const extra=ranking[0].points.length>5
  const grid='<div class="pointsTable'+(extra?' withBonus':'')+'"><header><b>순위</b><b>팀</b><b>인물</b><b>A / B</b><b>프로젝트</b><b>그림</b><b>추리</b>'+(extra?'<b>빙고</b><b>노래</b>':'')+'<b>합계</b></header>'+
   ranking.map(({t,name,total,points})=>'<div class="'+(total&&total===ranking[0].total?'winner':'')+'"><span>'+(1+ranking.findIndex(r=>r.total===total))+'위</span><b>'+dot(t,29)+e(name)+'</b>'+points.map(n=>'<span>'+n+'</span>').join('')+'<strong>'+total+'점</strong></div>').join('')+'</div>'
  return frame('최종 순위',grid,'Team Building',foot((extra?'보너스 포함':'다섯 종목 합산')+'　·　동점은 공동 순위',prize),'teamPodium')
 }
 return {lineup,whoResult,vote,standings,gratitude,podium}
}
