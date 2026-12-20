'use strict'
const H=require('./hall.json')
const DATA=require('./content')
const schedule=require('./schedule')

// Each ID is a single talk slide. A build only reveals material inside that slide.
module.exports=function townHall({scene,chapter,step,frame,obj,grid,dot,beads,hero,abc}){
 const topics=Object.entries(schedule.sections).filter(([id])=>id.startsWith('T')&&id.endsWith('B')).map(([,s])=>[s.label,s.name])
 const divider=(id,firstLineWords,subtitle,art)=>{
  const {label,name}=schedule.sections[id]
  const words=name.replaceAll('&','&amp;').split(' ')
  const title=words.slice(0,firstLineWords).join(' ')+'<br>'+words.slice(firstLineWords).join(' ')
  chapter(id,label,name,title,subtitle,art)
 }
 const slide=(title,body,tag='',cls='')=>frame(title,body,tag,'','hall '+cls)
 const callout=(title,txt,art=0)=>slide(title,hero('',txt,'',art),'','promptPage')
 const trio=(rows,cls='')=>`<div class="trio ${cls}">${rows.map(([label,text],i)=>`<section>${obj(rows.length===4?i:[0,1,3][i],222)}<h2>${label}</h2><p>${text}</p></section>`).join('')}</div>`
 const simple=(label,title,body,details,extra={})=>step(label,slide(title,body),title,details,extra)
 const build=(title,html,heading,detail,extra={})=>step(title,html,heading,detail,{build:true,...extra})
 const title='2026 Highlights & 2027 Priorities'
 scene('T01',title)
 step('타운홀 시작',`<div class="page townCover"><img src="/assets/town-01.png" alt="01"><div><h1>Town<br>Hall</h1><p>2026 Highlights &amp; 2027 Priorities</p></div></div>`,'Town Hall',title,{kind:'townCover'})
 scene('T02','타운홀 목차')
 simple('타운홀 목차','타운홀 진행 순서',`<div class="agenda"><ol>${topics.map(([no,name])=>`<li><b>${no}</b>${name.replaceAll('&','&amp;')}</li>`).join('')}</ol>${obj(1,491)}</div>`,topics,{kind:'agenda'})
 divider('T02B',1,'올해 우리가 함께한 일',0)
 scene('T03','2026 in Numbers')
 const people=`<div class="people"><div><h2>2<small>명</small></h2><div>${beads(2,0,65)}</div></div>
  <svg viewBox="0 0 160 80" width="145" aria-label="에서"><path d="M6 40H148 M114 6L149 40 114 74" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="8"/></svg>
  <div><h2>24<small>명</small></h2><div>${beads(24,0,65)}</div></div></div>`
 step('우리 팀의 성장',slide('2026 in Numbers',people,'2026 Highlights','growthPage'),'2명 → 24명','',{kind:'people'})
 scene('T04','팀과 개인의 프로젝트 수')
 const counts=H.monthly.map(m=>m[0])
 for(const july of [false,true]){
  const metrics=[['우리 팀',july?'7월 전체':'올해 누적',july?'38':'61'],['한 사람당',july?'7월 평균':'월평균',july?'4.5':'3.8']]
  const chart=`<div class="metricRow">${metrics.map(([subject,period,n])=>`<div><div>${subject}<small>${period}</small></div><strong>${n}<em>개</em></strong></div>`).join('')}</div>
    <div class="monthly">${counts.map((c,i)=>`<div class="${i===6&&july?'peak':''}"><b>${c}</b><i style="height:${c*7}px"></i>${i+1}월</div>`).join('')}</div>`
  build(july?'7월 강조':'팀 전체와 개인 평균',slide('2026 in Numbers',chart,july?'가장 많았던 7월':'2026 Highlights','volume'+(july?' july':'')),july?'가장 많았던 7월':'올해의 프로젝트',metrics.map(([a,b,c])=>[a+' · '+b,c+'개']),{monthly:counts,july})
 }
 scene('T06','What We Built')
 const all=DATA.groups.flat().map(r=>r[0])
 const columns=[0,16,31,46].map((first,i)=>`<div>${all.slice(first,first+(i?15:16)).map(n=>`<span>${n}</span>`).join('')}</div>`).join('')
 simple('프로젝트 전체 보기','2026년, 우리가 함께한 61개 프로젝트',`<div class="projectWall">${columns}</div>`,'',{kind:'browse'})
 scene('T07','What We Learned')
 const shared=[['DevKit','함께 쓰는 화면 요소와 보일러플레이트'],['Design Assets','M&D 팀의 PPT 아이콘 매크로'],['Saturn','동료가 만들어 함께 쓰는 스킬'],['Tech Talk','업무와 컨퍼런스에서 얻은 노하우']]
 step('팀에 남은 자산',slide('우리가 함께 쌓은 자산',trio(shared,'shared'),'2026 Highlights'),'우리가 함께 쌓은 자산',shared)
 scene('T08','감사 인사')
 step('올해를 돌아보며','<div class="page flower gratitude"><h1>올 한 해,<br>정말 고생 많으셨습니다.</h1></div>','올 한 해, 정말 고생 많으셨습니다.','',{art:2})
 divider('T08B',2,'AI를 쓰면서 달라진 일',1)
 scene('T09','AI와 일하는 방식')
 const intro=[['당시 진행 중','2명','약 2개'],['올해 누적','현재 24명','61개']]
 step('AI와 함께 달라진 일',slide('우리 팀이 맡은 일, 그때와 지금',`<div class="timePair">${intro.map(([a,b,c],i)=>`<div>${dot(i,50)}<h2>${b}</h2><strong>${c}</strong><span>${a}</span></div>`).join('')}</div>`,'프로젝트의 변화'),'우리 팀이 맡은 일, 그때와 지금',intro.map(([a,b,c])=>[b,a+' '+c]))
 const question='올해 AI를 쓰면서 일하는 방식이 가장 많이 달라진 단계는 어디였나요?'
 const opts=grid(H.poll.map((s,i)=>`<div>${dot(i,39)}<b>${abc(i)}</b>${s}</div>`),'options')
 step('투표 시작',slide('AI와 일하는 방식',`<div class="question">${question}</div>${opts}`,'자율 참여 · 한 가지 선택','aiBallot'),question,H.poll,{kind:'poll',seconds:60})
 step('마감 및 결과 공개',frame('AI와 일하는 방식',''),'AI와 일하는 방식','',{result:true})
 scene('T10','사업보고서로 보는 기획·개발·테스트')
 const before=H.ai.map(([phase,then])=>[phase,then])
 const first='AI는 어느 단계부터 썼을까요?'
 build('상반기의 개발 방식',slide(first,trio(before,'workflow'),'2026 상반기'),first,before)

 const comparison='기획할 때 테스트도 정해집니다'
 const rows=H.ai.map(([phase,then,now])=>`<div><strong>${phase}</strong><span>${then}</span><span class="incoming">${now}</span></div>`).join('')
 const table=`<div class="compareAI"><div><b>단계</b><b>상반기</b><b>지금</b></div>${rows}</div>`
 build('기획부터 테스트까지',slide(comparison,table,'사업보고서 프로젝트'),comparison,H.ai.map(([phase,then,now])=>[phase,'상반기 · '+then+'\n지금 · '+now]))

 // Reading the slide backward recomputes the example from the step. No form state to reset.
 const feeItems=[['국내 수수료',180],['해외 수수료',120]]
 const original=298,total=feeItems.reduce((sum,[,n])=>sum+n,0)
 const stages=[
  ['검증 결과','어느 표를 고쳐야 할까요?','합계 불일치','원문 바로가기','보고서에 입력한 값과 계산한 값이 달라요.'],
  ['원문 바로가기','합계가 왜 다를까요?','보고서 원문',total+'으로 수정 후 재검증',feeItems.map(([,n])=>n).join(' + ')+' = '+total],
  [total+'으로 수정 후 재검증','다시 검증하면 어떻게 될까요?','검증 통과','','원문 이동 → 합계 수정 → 재검증']
 ]
 stages.forEach(([label,title,status,action,hint],i)=>{
  const edit=i===1,passed=i===2
  const amount=passed?total:original
  const data=edit?[...feeItems,['수수료 수익 합계',original]]:[['보고서 기재값',amount],['계산값',total]]
  const numbers=edit?
   `<table class="feeTable"><tbody>${data.map(([name,n])=>`<tr><th scope="row">${name}</th><td><strong>${n}</strong></td></tr>`).join('')}</tbody></table>`:
   `<div class="feeCompare"><div><span>${data[0][0]}</span><strong>${amount}</strong></div><b>${passed?'=':'≠'}</b><div><span>${data[1][0]}</span><strong>${total}</strong></div></div>`
  const control=action?`<button type="button" data-report-next disabled>${action}<span aria-hidden="true">→</span></button>`:''
  const sheet=`<div class="feeSheet ${passed?'correct':edit?'source':'mismatch'}">
    <div class="feeHead"><h2>수수료 수익${edit?'':' 합계'}</h2><b>${status}</b></div>
    ${numbers}
    <div class="feeFoot"><span>${hint}</span>${control}</div>
   </div>`
  build(label,slide(title,sheet,'사업보고서 · HTML 스토리보드','feePage'),title,data.map(([k,n])=>[k,String(n)]),{kind:'report',report:{status,edit,passed},sub:hint})
 })

 const duration='서비스의 80%를 구현하기까지'
 const periods=[['기획','1개월','1주'],['개발','5개월','3개월']]
 const arrow='<svg width="122" height="68" viewBox="0 0 122 68" aria-label="에서"><path d="M4 34H117M87 4L117 34 87 64" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="7"/></svg>'
 const times=periods.map(([phase,then,now],i)=>`<div><b>${dot(i,46)}${phase}</b><span>${then}</span>${arrow}<strong>${now}</strong></div>`).join('')
 const lengths=`<div class="periods"><div><b></b><b>기존</b><b></b><b>지금</b></div>${times}</div>`
 build('기획과 개발 기간',slide(duration,lengths,'우리 팀의 일정 예시'),duration,periods.map(([phase,then,now])=>[phase,'기존 '+then+' → 지금 '+now]),{sub:'우리 팀의 일정 예시'})
 scene('T11','본부에서 함께 쓰려면')
 H.request.forEach(([label,request,answer],i)=>{
  const stages=H.request.map(([key],j)=>`<div class="${i===j?'now':''}">${j<=i?key:'0'+(j+1)}</div>`).join('')
  const body=`<div class="dialogue"><p>${request}</p><div><b>AC Digital</b><strong>${answer}</strong></div><nav>${stages}</nav></div>`
  build(label.slice(2),slide('달라진 요청과 답변',body,'예시 대화 · 0'+(i+1)+' / 04'),request,[[label,answer]])
 })
 const shift='우리 팀이 맡는 프로젝트의 변화'
 const situations=[
  ['현업이 직접 만드는 스킬','사내 전용 프로젝트는 줄고','본부에서 직접 Saturn 스킬을 만들고, 활용도가 높은 에이전트는 별도 제품으로 키웁니다.'],
  ['AC Digital이 맡는 서비스','고객사 프로젝트는 늘어요','고객사별 자료 접근 권한과 검토·승인 절차까지 설계하고 운영합니다.']
 ]
 build('내부용에서 고객사 제공용으로',`<div class="page hall decision"><h1>${shift}</h1><div>${situations.map(([label,change,example],i)=>`<section>${obj(i+1,192)}<b>${label}</b><strong>${change}</strong><p>${example}</p></section>`).join('')}</div></div>`,shift,situations.map(([label,change,example])=>[change,label+'\n'+example]))
 divider('T11B',1,'내년에 우리가 맡을 역할',2)
 scene('T12','국내 기업의 AI 활용')
 const cases='2026년 국내 기업의 AI 활용 사례'
 H.org.forEach(([org,date,line],i)=>{
  const card=`<div class="firmCard firm${i}"><div><b>${date}</b><h2>${org}</h2><p>${line}</p></div>${obj([2,1,0][i],455)}</div>`
  build(org,slide(cases,card,`Redefining AC Digital · 0${i+1} / 03`),org,[[date,line]],{links:H.references[i]})
 })
 const scenarios=[['개인 계정으로 구독한 AI','고객 자료도 넣어도 될까요?'],['고객이 승인한 이전 버전','같은 기능이 다르게 작동한다면요?']]
 build('우리에게 이런 요청이 온다면',slide('우리에게 이런 요청이 온다면?',`<div class="situations">${scenarios.map(([k,v],i)=>`<div>${dot(i,52)}<b>${k}</b><h2>${v}</h2></div>`).join('')}</div>`,'가상 상황'),'우리에게 이런 요청이 온다면?',scenarios,{links:H.references.slice(0,3).flat()})
 scene('T13','Frontier와 Follower 사이')
 const rolesTitle='새로운 기술이 실제 업무에 쓰이기까지'
 for(let k=0;k<3;k++){
  const annotations=['',k?'Client Zero · 우리가 첫 고객이 되어 직접 써 보는 과정':'',k>1?'“우리 회사 환경에서도 되나요?”':'']
  const cols=H.roles.map(([name,info],i)=>`<section><div>${dot(i,54)}<h2>${name}</h2><p>${info}</p></div><aside>${annotations[i]}</aside></section>`).join('')
  build(['우리 팀의 역할','우리가 먼저 써 본다면','도입하는 쪽에서 보면'][k],slide(rolesTitle,`<div class="roles">${cols}</div>`),rolesTitle,H.roles.map(([a,b],i)=>[a,b+(annotations[i]?'\n'+annotations[i]:'')]),{links:H.references.slice(3).flat()})
 }
 scene('T14','Internal · 팀에서 전사로')
 const search='다음 프로젝트를 시작할 때, 어디서 찾으면 될까요?'
 step('우리 팀에서 먼저 할 일',callout('Internal', '다음 프로젝트를 시작할 때,<br>어디서 찾으면 될까요?',0),search,'',{art:0})
 const [[,term],[,resources],[,tip]]=H.example
 build('예시 보기',slide('다음 프로젝트를 시작할 때',`<div class="assetSearch"><div><i></i>${term}</div><nav>${resources.split(' · ').map((x,i)=>`<span>${dot(i,33)} ${x}</span>`).join('')}</nav><p>${tip}</p></div>`,'자료 검색 예시'),search,H.example)
 const path=[['다른 계정으로 접속하면','보면 안 되는 자료까지 보이지 않을까요?'],['만든 분이 휴가라면','서비스가 멈췄을 때 누가 확인할까요?']]
 const rollout='내일부터 본부 다 같이 써도 될까요?'
 build('전사로 확대',slide(rollout,`<div class="situations">${path.map(([a,b],i)=>`<div>${dot(i,47)}<b>${a}</b><h2>${b}</h2></div>`).join('')}</div>`,'AI Center of Excellence'),rollout,path)
 for(let i=0;i<=4;i++){
  const title='본부에서 묻는 질문'
  const standards=H.standards.map(([q,a],j)=>`<div class="${i===j+1?'current':''}"><b>${q}</b><span>${i>j?a:''}</span></div>`).join('')
  build(['본부에서 묻는 질문','계정과 자료','코드 리뷰','오픈 전 체크리스트','어디까지 도와드릴까요?'][i],slide('AC Digital이 준비할 기준과 도구',`<div class="standards">${standards}</div>`,`${i} / 4`),title,H.standards.map(([q,a],j)=>[q,i>j?a:'']))
 }
 scene('T15','R&D와 Tech Talk')
 const idea='고객이 요청하기 전에 우리가 먼저 만들어 본다면?'
 step('고객이 요청하기 전에',callout('R&D','고객이 요청하기 전에<br>우리가 먼저<br>만들어 본다면?',3),idea,'',{art:3})
 const research='테크톡에서 다음 아이템을 찾습니다'
 const changes=[...feeItems.map(([name,n])=>[name,n,n]),['수수료 합계',original,total]]
 const example=`<table class="trial"><caption>테크톡 시연 예시</caption><thead><tr><th>사업보고서</th><th>수정 전</th><th>수정 후</th></tr></thead><tbody>${changes.map(([item,old,value])=>`<tr><th scope="row">${item}</th><td>${old}</td><td>${old===value?value:`<mark>${value}</mark>`}</td></tr>`).join('')}</tbody></table>`
 const roadmap=`<div class="research"><div class="roadmap">${H.experiments.map(([action,what],i)=>`<div><b>0${i+1}</b><h2>${action}</h2><p>${what}</p></div>`).join('')}</div>${example}</div>`
 build('내년 Tech Talk',slide(research,roadmap,'2027 Tech Talk'),research,H.experiments,{sub:'시연 예시 · 수수료 합계 '+original+' → '+total})
 scene('T16','The Road Ahead')
 step('내년에 우리가 맡을 역할',slide('내년에 해 보고 싶은 세 가지',trio(H.priorities,'priorities'),'2027 · AC Digital'),'내년에 해 보고 싶은 세 가지',H.priorities)
 divider('T16B',1,'여러분의 질문과 마무리 인사',3)
 scene('T17','Leadership Q&A')
 step('질문과 공감',frame('Leadership Q&A',''),'올해 이야기든 내년 이야기든 편하게 질문해 주세요.','',{kind:'qa'})
 scene('T18','마무리 인사')
 step('마무리 인사','<div class="page thanks"><h1>감사합니다</h1></div>','감사합니다')
 scene('B01','Break Time')
 step('휴식 시작',`<div class="page intermission"><h1>잠시 쉬어 갈게요</h1><p><strong>${schedule.returnLabel}</strong>에 다시 만나요.</p><small>PART 2 · AC Digital Playground</small><b data-break>10:00</b></div>`,'잠시 쉬어 갈게요',schedule.returnLabel+'에 다시 만나요.',{kind:'break'})
}
