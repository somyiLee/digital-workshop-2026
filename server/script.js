'use strict'
const DATA=require('./content')
const {responseCount}=require('./teams')
const H=require('./hall.json')
const schedule=require('./schedule')
const G=H.games
const cues={
 OP:'전체 순서를 30초 정도 소개하고 1부 시작을 누르세요. 질문은 타운홀 표지부터 받습니다.',
 T01:'1부 시작과 함께 익명 질문 접수가 열립니다. 참여 화면의 질문 버튼을 확인하세요.',
 T02:'네 가지 순서와 질문 방법만 짧게 안내하세요. 올해를 돌아보는 이야기는 02 간지에서 시작합니다.',
 T02B:'인원과 프로젝트 수, 서로에게 배우며 성장한 경험을 예고한 뒤 2명과 24명을 보여 주세요.',
 T03:'2명에서 24명으로 늘어난 숫자를 짚고, 개발자와 M&D 팀이 하는 일을 소개하세요.',
 T04:['61개를 집계한 방식을 먼저 설명하고, 오른쪽 월평균 3.8개를 짚어 주세요.','막대와 두 수치를 함께 보여 주고 잠시 멈추세요.'],
 T06:'NPL 플랫폼과 BPO Management를 찾아볼 시간을 주세요. 각자 맡은 일에서 팀이 공유한 경험으로 넘어갑니다.',
 T07:'DevKit과 기본 코드, M&D 팀의 PPT 아이콘 매크로, Saturn 스킬, 테크톡 순으로 짚어 주세요.',
 T08:'한 박자 쉰 뒤 03 간지로 넘어가세요.',
 T08B:'올해 한 일에서 일하는 방식으로 주제를 옮기세요. 다음 장에서 경험을 말한 뒤 투표를 엽니다.',
 T09:['초기와 현재의 집계 기준이 다릅니다. 팀의 경험과 공통 도구를 함께 언급하세요.','60초간 자율 참여입니다. 마감하거나 시간이 끝나면 집계가 바로 공개됩니다.','공동 최다는 함께 소개하세요. 체감 변화가 적은 경우에는 경험의 차이를 짚어 주세요.'],
 T10:['상반기에 AI를 썼던 단계부터 짚습니다.','누가 어떤 버튼을 누를 수 있는지 물어봅니다.','질문 뒤에 잠시 멈추고 ‘원문 바로가기’를 누릅니다.','합계를 짚고 ‘300으로 수정 후 재검증’을 누릅니다.','검증 통과를 보여 주고 방금 해 본 순서를 짚습니다.','우리 팀의 일정 예시입니다. 본부 이야기로 넘깁니다.'],
 T11:['실행 파일과 엑셀 매크로를 예로 들어 주세요.','개인용 도구를 본부에서 함께 쓰려는 상황입니다.','현업이 직접 만든 첫 버전을 배포하는 경우입니다.','내부용인지 외부 판매용인지 먼저 묻고, Saturn 스킬에서 별도 제품으로 이어지는 과정을 설명하세요.','최근 체감한 업무 변화를 이야기하고, 마지막 질문 뒤에 04 간지로 넘기세요.'],
 T11B:'고객사마다 다른 업무 환경을 먼저 확인하는 역할을 짚고, T12의 세 가지 사례로 연결하세요.',
 T12:'공개 당시 사례입니다. 참여 화면의 자료 보기에서 출처를 열 수 있습니다.',
 T13:['AC Digital이 어디에 있는지 가운데 칸을 짚어 주세요.','Client Zero가 어떤 과정인지 사례와 함께 설명하세요.','고객사 환경에 따라 Saturn을 제안할 수 있다는 점을 짚고, 팀 안에서 먼저 할 일로 넘어가세요.'],
 T14:['자료를 어디서 찾을지 묻고 예시를 여세요.','한 줄의 자료와 사용 경험을 읽어 주세요.','내일부터 다 같이 써도 되냐는 질문 뒤에 잠시 멈춰 보세요. 계정과 담당자 두 가지 상황을 짚어 주세요.','네 가지 질문을 먼저 보여 주세요.','계정·도구와 자료 범위를 함께 확인하세요.','구체적으로 점검할 조건과 근거를 설명하세요.','오픈 전 체크리스트를 소개하세요.','직접 점검할 일과 자문이 필요한 일을 구분하세요.'],
 T15:['사업보고서를 고친 작성자에서 수정본을 받은 검토자로 시선을 옮기세요.','작은 시연 한 가지면 충분하다고 말씀하세요. 잠시 시간을 두고 다음 테크톡에서 해 보고 싶은 일을 떠올리게 해 주세요.'],
 T16:'세 가지라고 먼저 말씀하신 뒤, 동료와 다른 본부, 고객의 순으로 한마디씩 읽어 주세요.',
 T16B:'다음 장에 접수된 질문이 공감 순으로 표시됩니다.',
 T17:'질문 목록을 스크롤하거나 ↑ ↓ 키로 한 질문씩 골라 주세요. 질문함에서 클릭한 질문도 공용 화면에 크게 표시됩니다.',
 T18:'2부 시작까지 남은 시간을 분 단위로 입력하고 카운트다운 시작을 누르세요.'
}
// Only the host may request the speaking text, appendix or previews.
module.exports=function script(room,s){
 const {step:k,id}=s,x=room.at(s),scene=room.scene(s),p=room.round(s)
 const rows=Object.values(p?.answers||{})
 const next=scene.steps[k+1]?.title||room.index[room.index.findIndex(o=>o.id===id)+1]?.name
 if(id==='IN')return {say:k?'화면의 QR을 찍거나 공유드린 주소를 열어 주세요. 닉네임을 입력한 뒤 이 창을 끝까지 열어 두시면 돼요.':'안녕하세요. 오신 분들은 편한 자리에 앉아 주세요. 휴대폰이나 노트북 하나씩 준비해 주세요.',cue:k?schedule.time(0)+'에 본행사 시작을 누르세요.':'참여 주소와 공용 화면 연결을 확인하고 QR을 띄우세요.',next}
 if(x.kind==='standings'&&id!=='P06'){
  const board=room.scoreboard(s),name=board.labels[board.active]
  const scores=board.rows.map(r=>r.name+' '+r.points[board.active]+'점').join(', ')
  return {say:name+' 점수를 볼게요. '+scores+'입니다. 다들 고생하셨어요!'+(id==='P04'?'\n'+G.project:''),
   cue:id==='P08S'?'시간이 남으면 보너스 게임 보기를, 바로 시상으로 가려면 보너스 모두 건너뛰기를 누르세요.':'이번 게임 점수와 누적 순위를 함께 확인하고 다음 장으로 넘어가세요.',next}
 }
 if(x.kind==='bonusIntro'){
  const say=x.game==='bingo'?'잠깐 더 놀아 볼까요? 이번엔 팀별 숫자 빙고입니다. 1부터 50까지 숫자 중 25개를 골라서 팀장이 빙고판에 배치해 주세요. A팀부터 돌아가며 숫자를 하나씩 고릅니다. 가로, 세로, 대각선으로 세 줄을 먼저 완성하면 2점입니다.':'이번에는 노래 제목을 맞혀 볼게요. 음악을 듣고 제목이 떠오르면 팀 대표가 버저를 눌러 주세요. 한 곡을 맞힐 때마다 팀에 1점이 들어갑니다.'
  return {say,cue:'진행할 때만 시작을 누르세요. 건너뛰면 점수 변동 없이 '+next+' 순서로 넘어갑니다.',next}
 }
 if(scene.chapter&&id.startsWith('P')){
  const cue={P03B:'다섯 문제입니다. 모두 투표한 뒤 상무님이 말씀하신 답을 누르면 득표율과 점수가 공개됩니다.',P06B:'대표가 휴대폰으로 버저를 누를 수 있게 준비합니다. 각자 종이 두 장과 펜을 챙겨 주세요.',P08B:'세 팀이 한 장면씩 고르는 동안 종목별 점수와 시상 순서를 확인하세요.'}
  return {say:id==='P03B'?G.choice:scene.note,cue:cue[id],next}
 }
 if(id.startsWith('P'))return games(room,s,x,k,p,rows,next)
 let say=H.talks[id][k].replaceAll('{복귀}',schedule.spokenReturn)
 let cue=Array.isArray(cues[id])?cues[id][k]:cues[id],extra=''
 if(id==='T04')extra='집계 기간은 1월 1일부터 12월 18일까지입니다. 팀은 같은 프로젝트를 한 번만 세고, 개인은 각자 참여한 프로젝트를 월별로 셉니다. 개인 월평균은 867건 ÷ 231명 = 3.8개, 7월은 85건 ÷ 19명 = 4.5개입니다. 한 사람이 한 달에 같은 프로젝트를 여러 번 도와도 한 번만 셉니다.'
 if(id==='T09'){
  if(k===1){
   if(!rows.length)cue+=' 응답이 없으면 다음 이야기로 바로 넘어갑니다.'
   else if(rows.length===responseCount(s)){
    say='저희 '+rows.length+'명 모두 제출해 주셨네요. 그럼 결과를 한번 볼까요?'
    cue='마감 및 결과 공개를 누르세요. 공개하기 전까지는 선택을 바꿀 수 있어요.'
   }else if(rows.length>=Math.ceil(responseCount(s)/2)){
    cue+=' 기다리는 동안 “다들 고민을 많이 하고 계신 것 같아요. 가장 먼저 떠오르는 걸로 골라 주세요.”라고 한 번만 안내해 주세요.'
   }
  }
  if(k===2&&!p?.published){say='투표를 마감하면 응답에 맞춰 결과 발표 대본이 표시됩니다.'}
  else if(k===2){
   const totals=H.poll.map((_,i)=>rows.filter(v=>v.pick===i).length)
   const count=Math.max(...totals)
   const best=H.poll.filter((_,i)=>totals[i]===count)
   if(rows.length){
    const names=best.map(v=>'‘'+v+'’').join(', ')
    const particle=(best[0].at(-1).charCodeAt(0)-0xac00)%28?'이라고':'라고'
    const lead=best.length===1
     ? rows.length+'명 중 '+count+'명이 '+names+particle+' 답해 주셨네요.'
     : rows.length+'명이 답해 주셨네요. '+names+' 항목이 각각 '+count+'표로 공동 1위예요.'
    const context=rows.length<=3||best.includes(H.poll[5])?' '+H.low:''
    say=lead+context+'\n'+say
   }
  }
 }
 if(id==='T14'&&k===5)extra='코드 리뷰 요청 예시\n'+H.review
 if(id==='T17'){
  extra=H.qa.join('\n\n')
  if(!s.questions.length)say='먼저 이 자리에서 바로 질문하실 분 계세요? 잠깐 생각하시는 동안 제가 준비한 질문 하나로 시작해 볼게요.'
 }
 return {say,cue,extra,next:id==='T09'&&k===1&&!rows.length?room.map.T10.name:next}
}

function breakLine(s){
 const clock=schedule.returnTime(s)
 return schedule.breakMinutes(s)+'분 동안 쉬어 갈게요.'+(clock?' '+clock+'에 다시 만나요.':'')
}
function games(room,s,x,k,p,rows,next){
 const t=s.teamNames,n=Math.floor(k/2),q=Math.floor(k/4)
 const result=(say,cue,extra='')=>({say,cue,extra,next})
 switch(s.id){
 case 'P01':
  if(!k)return result(G.opening,'로그인한 참여자는 '+responseCount(s)+'명입니다. 시작 시간을 바꾸려면 분을 입력하고 다시 시작을 누르세요. 준비되면 팀 섞기를 누르세요.')
  if(room.mixing(s))return result('자, 내 닉네임을 한번 따라가 보세요. 오늘은 누구와 한 팀이 될까요?', '이 화면에서 잠시 기다리세요. 팀이 공개되면 착석을 안내합니다.')
  return result('떠올리신 분이랑 같은 팀이 되셨나요? 같은 줄에 있는 분들이 오늘 한 팀이에요. 닉네임 위에 대표라고 뜨신 분들은 손 한번 들어 보실까요? 대표를 중심으로 모여서 휴대폰에서 착석 완료를 눌러 주세요.\n오늘은 모든 게임 점수를 합쳐서 1위 팀에 상품을 드립니다. 각자 맞힌 만큼 팀 점수가 되는 게임도 있고, 다 같이 답 하나를 정하는 게임도 있어요.', '세 팀의 착석을 확인하세요. 대표는 참석자·팀 관리에서 변경합니다. 재추첨은 팀명 접수 전까지만 가능합니다.')
 case 'P02':
  const tmiCount=room.conf.tmi?.length||0
  const format=tmiCount?'먼저 두 가지 TMI를 듣고 주인공을 맞히는 '+tmiCount+'문제, 이어서 어린 시절 사진 '+room.conf.who.length+'문제입니다.':room.conf.who.some((q,i)=>q.photo&&(!q.managed||s.photoSlots?.[i]))?'사진이나 이야기를 보고 주인공을 맞혀 주세요.':'두 가지 단서를 듣고 누구의 이야기인지 맞혀 주세요.'
  return k?result('세 팀이 고른 이름부터 볼까요? A팀부터 차례로, 어떤 질문에 팀원 모두 “저도요” 하셨는지 알려 주세요. 혹시 마지막 한 분 때문에 아깝게 탈락한 후보도 있었어요?\n'+G.who+' 총 '+(room.conf.who.length+tmiCount)+'문제예요. '+format+' 30초 안에 각자 답을 골라 주세요. 한 분이 맞힐 때마다 우리 팀에 1점이 들어갑니다.', '각 팀 1분씩 소개합니다. 퀴즈는 모두가 한 표씩 참여합니다.'):
   result(G.common,'한마디 1분, 공통점 찾기 5분, 팀명 등록 1분입니다. 대표가 팀 이름과 공통점을 제출합니다.')
 case 'P03T':
 case 'P03':{
  const a=x.whoItem
  if(x.visual&&!x.result){
   const lead=(!n&&room.conf.tmi?.length?'이제 어린 시절 사진을 볼게요. ':'')+(n+1)+'번입니다. '
   return result(lead+a.question+' '+(a.example?'지금은 AI로 만든 연습용 사진이에요. ':'')+'세 분 중 한 분을 골라 주세요.',
    '30초 동안 각자 선택합니다. 맞힌 한 분당 팀에 1점입니다.'+(a.example?' 예시 사진과 보기의 이름은 무관합니다.':''))
  }
  if(!x.result){
   const hints=a.hints?.length?a.hints.join(' '):a.question
   return result((n>0&&room.at({...s,step:k-2})?.visual?'이제 다시 두 가지 이야기를 듣고 맞혀 볼게요. ':'')+(n+1)+'번입니다. '+hints+'\n'+(a.hints?.length?'두 이야기를 남긴 분은 누구일까요? ':'')+'각자 참여 화면에서 골라 주세요.', '30초 안에 한 명씩 제출합니다. 맞힌 인원만큼 팀에 점수가 들어갑니다.'+(a.example?' 지금은 실제 사연이 아닌 연습용 예시입니다.':''))
  }
  const wins=rows.filter(r=>r.value===a.answer).length
  const answer=a.choices.length?a.choices['ABC'.indexOf(a.answer)]:a.answer
  if(x.visual){
   const score=rows.length?rows.length+'명 중 '+wins+'명이 맞히셨어요. ':''
   return a.example?result('연습용으로 정한 정답은 '+answer+'입니다. '+score,'실제 팀원 사진과 무관하므로 사연을 묻지 않고 넘어가세요.'):
    result('정답은 '+answer+'입니다! '+score+(wins?'어디를 보고 알아보셨어요?':'이렇게 보니까 느낌이 많이 다르죠?'),
     '사진 주인공이 원하면 언제 찍은 사진인지 짧게 들어 보세요.')
  }
  return result('정답은 '+answer+'입니다! '+(rows.length?rows.length+'명 중에 '+wins+'명이 맞히셨어요. ':'')+(wins?'어떤 얘기에서 눈치채셨어요?':'어느 부분에서 제일 헷갈리셨어요?'),a.example?'가상으로 만든 사례입니다. 실제 응답을 적용한 후에만 당사자의 이야기를 들어 주세요.':'본인이 원할 때만 사연을 듣고 다음 문제로 넘어가세요.',k===room.scene(s).steps.length-1?(s.id==='P03T'?'팀원 TMI 퀴즈가 끝났습니다. 다음은 어린 시절 사진 퀴즈입니다.':'인물 퀴즈가 끝났습니다. 어느 이야기가 제일 의외였어요?'):'')
 }
 case 'P04':{
  const question=room.scene(s).steps[n*2],opts=question.detail
  if(x.kind==='vote')return result((n+1)+'번. '+question.heading+' A, '+opts[0]+'. B, '+opts[1]+'. 상무님이라면 어느 쪽을 고르실까요? 각자 골라 주세요!',
   p?.published?'이미 공개한 문제입니다. 다음 단계에서 결과를 다시 확인하세요.':'전원이 제출하면 자동으로 마감합니다. 기다리기 어려우면 투표 마감을 누르세요. 비율은 아직 보이지 않습니다.')
  if(p?.choice==null)return result('상무님, '+question.heading+' A, '+opts[0]+'. B, '+opts[1]+'. 어느 쪽이 더 마음에 드세요?',
   '상무님이 답하신 뒤 아래에서 A 또는 B를 누르세요. 바로 득표율과 팀 점수가 공개됩니다.')
  const correct=rows.filter(r=>r.pick===p.choice).length
  return result('상무님의 선택은 '+opts[p.choice]+'! '+(rows.length?'총 '+rows.length+'명 중 '+correct+'명이 맞히셨습니다. ':'')+'어떤 점이 더 마음에 드셨어요?',
   '이유를 듣고 '+(n<4?'다음 문제로 넘어가세요.':'팀별 중간 점수를 확인하세요.'),x.ask||'')
 }
 case 'P05':{
  const item=DATA.quiz[q]
  if(x.result){
   const story=room.conf.projectStories?.[q]
   const extra=story?.approved===true&&story.text?story.text:item.talk
   return result('정답은 '+item.name+'입니다. '+(p?.winner!=null?t[p.winner]+'에서 맞히셨습니다! ':'')+item.intro,
    '45초 동안 공개에 동의한 사연을 소개하거나 아래 질문을 하나만 해 주세요. 문제당 한 팀만 득점합니다.'+(q===DATA.quiz.length-1?' 마지막 문제입니다. 휴식 시간을 확인하고 휴식 시작을 누르세요.':''),extra)
  }
  const keys=q===1?' K-SOX AI나 케이삭스도 정답으로 인정하세요.':''
  if(p?.buzz)return result(t[p.buzz.team]+' 먼저 누르셨습니다. 정답은요?', '답을 듣고 정답 또는 오답을 누르세요. 판정 시간에 제한은 없습니다. 오답 팀은 다음 단서에서 다시 참여합니다.'+keys)
  const lead=k%4===0?(q+1)+'번, 6점짜리 그림입니다. ':k%4===1?'4점입니다. 사용 예시를 볼게요. ':'마지막 2점입니다. 이름의 빈칸을 채워 보세요. '
  return result(lead+x.heading+(k%4===0?' 팀에서 의견이 모이면 대표가 버저를 눌러 주세요.':' 앞에서 틀린 팀도 다시 도전할 수 있어요.'),
   (k%4===2?'마지막 힌트입니다. 정답이 없으면 정답 공개를 누르세요.':'팀들이 충분히 상의하면 다음 힌트를 눌러 주세요. 시간 제한은 없습니다.')+keys)
 }
 case 'P06':
  return result('지금까지의 중간 순위입니다. '+breakLine(s)+' 종이 두 장과 펜을 챙겨 주세요.', '입력한 시간으로 다시 시작할 수 있습니다. 모두 모이면 다음 장으로 넘어가세요.')
 case 'P07':{
  const sketch=DATA.sketches[n]
  if(x.result){
   const win=p?.winner!=null?t[p.winner]+'에서 맞혀서 7점 가져가셨어요! ':''
   return result('정답은 '+sketch.name+'입니다. '+win+(n===0?'다들 그린 그림을 들어 볼까요? 붕어빵이 햄스터보다 큰 분 계세요? 이번엔 새 종이 한 장 꺼내 주세요.':G.draw),
    n===0?'그림을 잠시 비교한 뒤 두 번째 문제로 넘어가세요.':'이제 팀원 모두 휴대폰을 준비해 주세요.')
  }
  if(p?.buzz)return result(t[p.buzz.team]+' 먼저 누르셨어요! 어떤 동물이고, 소품은 뭔가요?',sketch.accept+' 답을 듣고 정답 또는 오답을 누르세요. 판정 시간에 제한은 없습니다.')
  const lead=n===0?'첫 번째 문제예요. 그리다가 알겠으면 바로 버저 눌러 주세요.':'두 번째 문제입니다. 동물과 소품, 둘 다 맞혀 주세요.'
  return result([lead,...sketch.lines].join('\n\n'),'한 문장씩 쉬어 가며 읽으세요. '+sketch.accept+' 오답 팀은 버저 다시 열기로 재도전할 수 있어요.')
 }
 case 'P08':
  if(k)return result('일곱 장을 순서대로 놓으면 이렇게 됩니다. 어느 카드부터 자리를 찾으셨어요? 가장 먼저 푼 팀 이야기부터 들어 볼까요?\n'+G.solved,'다음 장에서 팀별 중간 점수를 함께 확인하세요.')
  return result([G.clue+(responseCount(s)>21?' 같은 카드가 두 번 나오면 한 장으로 세어 주세요.':'')+' 틀리면 15초 뒤에 다시 제출할 수 있어요.','첫 번째 힌트를 열 수 있습니다. 직접 열면 이 문제에서 받을 수 있는 점수가 14점에서 11점으로 바뀝니다.','두 번째 힌트도 열렸습니다. 두 번째까지 사용하면 8점이에요. 어느 자리가 확실한지부터 다시 짚어 보세요.','추리 시간은 3분 남았습니다. 막힌 팀은 손을 들어 주세요. 매니저의 지원을 받은 팀은 5점에 도전합니다.'][s.phase],
   '시작부터 대표가 제출할 수 있습니다. 추리 18분 중 7분과 5분이 남으면 힌트, 3분이 남으면 지원이 열립니다. 지원한 팀만 기록하세요.',s.solved.every(Boolean)?'세 팀 모두 풀었습니다! 이제 순서를 확인해 볼게요.':'')
 case 'P09':
  if(!k)return result('순위를 열기 전에 오늘 꼭 기억하고 싶은 순간부터 보고 갈까요? 처음 정한 이름과 함께 놓고 보니 각 팀의 분위기가 보이네요.','팀별 한마디를 소개하고 종합 점수를 확인하세요.')
  {
   const ranking=room.board(s),top=ranking[0].total
   const first=ranking.filter(r=>r.total===top).map(r=>r.name)
   return result('드디어 최종 순위입니다. 인물 퀴즈, 상무님의 선택, 프로젝트 맞히기, 캐릭터 맞히기, 단서 추리까지 다섯 게임 점수를 합쳤어요.'+(ranking[0].points.length>5?' 중간에 함께한 보너스 게임 점수도 포함했습니다.':'')+'\n'+(top?'오늘의 '+(first.length>1?'공동 ':'')+'1위는 '+top+'점을 받은 '+first.join(', ')+'! 축하드립니다. 상품 받으러 나와 주세요.':'아직 집계된 점수가 없네요. 점수표부터 확인할게요.'),'동점은 공동 순위입니다. 종합 1위 팀에 상품을 전달하고 세 팀 대표에게 휴대폰을 준비해 달라고 하세요.',G.awards)
  }
 case 'P10':
  return k<3?result('이번에는 '+t[k]+' 차례입니다. 대표님, 참여 화면에서 우리 팀 문장 열기를 눌러 주세요.', '대표가 누르면 자동으로 넘어갑니다. 직접 넘기는 경우 중복 진행에 주의하세요.', '열린 한 줄을 맡은 매니저가 읽어 주세요.'):result('세 팀이 한 줄씩 모아 주신 문장을 함께 읽어 볼게요. '+room.deck.letter.join(' '),'세 줄을 다 읽고 잠시 기다린 뒤 편지로 이어 가세요.')
 case 'P11':{
  const sample=x.sampleLetters?'지금은 연습용 예시입니다. ':''
  const focus=x.detail[s.featuredLetter]
  if(focus)return result('“'+focus+'”',sample+'카드를 한 번 더 누르면 전체 메시지로 돌아갑니다.')
  return result((k?'다음 편지들도 잠시 같이 읽어 볼게요.':'이번엔 여러분이 동료에게 남긴 고마운 마음을 모아 봤어요. 혹시 내 얘기 같은 문장이 보이세요? 잠깐, 각자 천천히 읽어 볼게요.'),
   sample+'진행자 화면의 카드를 누르면 모두에게 크게 보입니다. 보낸 분은 따로 밝히지 않습니다.',
   k===room.scene(s).steps.length-1?'오늘 저녁에 그분을 만나면, 방금 읽은 고맙다는 말 한마디를 직접 건네 보셔도 좋겠어요.':'')
 }
 case 'P12':
  return k?result('세 팀이 한 줄씩 열어 주신 편지, 이번에는 다 같이 읽어 볼까요?\n'+room.deck.letter.join(' '),'세 줄을 다 읽고 잠시 쉬었다가 단체사진 배경으로 넘겨 주세요.'):
   result('오늘 처음 정한 팀 이름인데 벌써 익숙하죠? 세 팀이 남긴 한마디로 오늘을 기억해 볼게요.','한 팀씩 짧게 읽고 마지막 편지를 함께 읽어 주세요.')
 case 'P13':
  return k?result('사진 잘 나왔죠? 이걸로 2026년 워크숍을 마치겠습니다. 그런데 오늘 마지막 세션이 하나 더 남았어요. 바로 회식입니다! 아까 고마운 마음을 전하고 싶었던 분이 있다면 오늘 저녁에 꼭 옆자리에 앉아 보세요. 자, 다 같이 맛있는 거 먹으러 가시죠!',
   '회식 장소와 이동 방법을 안내하고 이 화면을 유지하세요.',room.conf.dinner||''):
   result('먼저 매니저 세 분께 올해 동료에게 고마웠던 순간을 하나씩 여쭤볼게요.\n\n'+G.closing+'\n이제 오늘의 마지막 장면을 사진으로 남겨 볼까요? 모두 앞으로 모여 주세요. 첫 장은 다 같이 웃고, 두 번째는 아까 그린 캐릭터 표정으로 가 볼게요!',
   '매니저 세 분이 30초씩 인사한 뒤 촬영하세요. 마지막 사진까지 찍은 후 회식 안내를 누르세요.')
 default:throw Error('진행 대본 누락 '+s.id)
 }
}
