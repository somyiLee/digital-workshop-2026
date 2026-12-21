'use strict'
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const icon=(id,w=19)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${{
 S:'M3 4h18v13H3z M8 21h8 M12 17v4', M:'M6 4q0-2 2-2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2zM11 19h2',
 H:'M3 4h18v16H3z M9 4v16 M12 9h5 M12 13h3', grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 full:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19L19 5',down:'M6 9l6 6 6-6',check:'M4 12l5 5L20 6',heart:'M12 21L4 13C-3 5 7 0 12 6C17 0 27 5 20 13Z',play:'M6 4l13 8L6 20z',pause:'M8 5v14M16 5v14',team:'M2 20q0-6 7-6t7 6M9 11a4 4 0 1 1 .1 0 M16 3a4 4 0 0 1 0 8 M18 14q4 1 4 6'
 }[id]}"/></svg>`
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(act,txt,cls='',tip='')=>`<button type="button" data-act="${act}" class="${cls}" ${tip?'title="'+tip+'" aria-label="'+tip+'"':''}>${txt}</button>`
const section=(head,content)=>`<section><h3>${head}</h3>${content}</section>`
const art=(n,w=215)=>n===undefined?'':obj(n,w)
const options=(arr,val)=>arr.map((v,i)=>`<option value="${i}" ${i===val?'selected':''}>${esc(v)}</option>`).join('')

const obj=(n,w=580)=>`<i aria-hidden="true" class="obj ${n>3?'clue':''}" style="width:${w}px;background-position:${n%2*100}% ${Math.floor(n%4/2)*100}%"></i>`

const practice=location.pathname.startsWith('/practice')
const role=({'/host':'H','/screen':'S','/m':'M','/practice':'H','/practice/screen':'S','/practice/m':'M'})[location.pathname]||'M'
const seat=Number(new URLSearchParams(location.search).get('seat')||0)
let phoneMode=true,guest=0,phoneFrame,refreshPractice
const openPractice=(href,label,cls='')=>`<a target="_blank" rel="noopener" class="${cls}" href="/practice${href}">${label} ↗</a>`
const app=$('#app'),dlg=$('#modal')
const photos=typeof workshopPhotos==='undefined'?null:workshopPhotos
function setView(el,html){
 el.innerHTML=photos?.prepare?.(html)??html
}
document.body.className='live-'+role
document.title=(practice?'연습 · ':'')+({H:'진행자',S:'공용 화면',M:'참여하기'})[role]+' · 2026 Workshop'
let v,src,pending=false,online=false,tab='',panel='',preview=null,offset=0,edit=false,query='',filter=-1,toastTimer
let buildOnly=false
const expanded=new Set()
let breakDraft={}
const drafts={},e=esc,ab=n=>'ABCDEF'[n],teamsMap=fn=>[0,1,2].map(fn).join('')
const b=(a,t,style='secondary')=>btn(a,t,style),cta=(a,t)=>b(a,t,'primary')
const stage=(html,k=1)=>`<div class="screen" style="transform:scale(${k})">${html}</div>`
function toast(msg){
 const el=$('#toast');el.textContent=msg;el.classList.add('show')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000)
}
function fit(){
 const surface=$('#surface')
 if(surface){
  const scale=Math.min(innerWidth/1600,innerHeight/900)
  surface.style.transform=`translate(-50%,-50%) scale(${scale})`
  if(role==='H'&&!practice){
   // Fill the window while keeping the shared slide at its native aspect ratio.
   surface.style.width=innerWidth/scale+'px'
   surface.style.height=innerHeight/scale+'px'
   const monitor=$('.monitor')
   if(monitor){
    const w=Math.min(monitor.parentElement.clientWidth-54,784+Math.max(0,surface.clientHeight-900)*16/9)
    monitor.style.width=w+'px';monitor.style.height=w*9/16+'px'
    monitor.firstElementChild.style.transform='scale('+w/1600+')'
   }
  }
 }
 if(practice&&role==='H')fitGuest()
 all('.fit').forEach(m=>m.firstElementChild.style.transform='scale('+m.clientWidth/1600+')')
}
window.addEventListener('resize',fit)
function clocks(){
 if(!v)return
 const n=Date.now()+offset,left=Math.max(0,Math.ceil((v.paused?v.left:(v.until-n))/1000))
 const pad=x=>String(x).padStart(2,'0')
 const start=Math.max(0,Math.ceil((v.startsAt-n)/1000)),days=Math.floor(start/86400)
 const countdown=(days?days+'일 ':'')+[Math.floor(start/3600)%24,Math.floor(start/60)%60,start%60].map(pad).join(':')
 for(const grid of all('.drawGrid[data-pages]')){
  const pages=+grid.dataset.pages
  if(pages<=1)continue
  const page=grid.closest('.waiting,.coming')||preview?0:Math.floor(Math.max(0,n-Number(grid.dataset.started))/6500)%pages
  if(grid.dataset.current===String(page))continue
  grid.dataset.current=page
  for(const card of grid.querySelectorAll('.nameTile'))card.hidden=+card.dataset.page!==page
  grid.closest('.drawBoard').querySelector('[data-draw-page]').textContent=(page+1)+' / '+pages
 }
 for(const c of all('[data-start]'))if(c.textContent!==countdown)c.textContent=countdown
 for(const c of all('[data-break]')){
  if(!(v.id==='P01'&&v.step===0||v.id==='P06')||v.bonus||c.closest('.coming')||preview)continue
  c.textContent=left?pad(Math.floor(left/60))+':'+pad(left%60):v.id==='P06'?'휴식 종료':'곧 2부를 시작합니다'
  c.classList.toggle('ready',!left)
 }
 for(const c of all('[data-clock]')){
  const value=c.closest('.coming')?'':pad(Math.floor(left/60))+':'+pad(left%60)
  if(value!==c.textContent){c.textContent=value;c.classList.toggle('urgent',left<=10&&left>0)}
 }
 for(const c of all('[data-retry]'))c.textContent=Math.max(0,Math.ceil((v.retry-n)/1000))
 if(v.retry&&v.retry<=n){v.retry=0;if(role==='M'){if(v.kind==='clue')v.canSend=v.rep&&v.open&&!v.solved;render()}}
}
setInterval(clocks,250)
async function post(path,body={}){
 const r=await fetch((practice?'/practice':'')+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,role,seat})})
 const data=await r.json();if(!r.ok)throw Error(data.error);return data
}
async function action(type,fields={},msg=''){
 if(!online)return toast('연결을 확인해 주세요.')
 if(pending&&pending.epoch===v.epoch)return
 const request={epoch:v.epoch};pending=request
 try{await post('/action',{type,epoch:v.epoch,...fields});if(practice)await refreshPractice();if(msg)toast(msg);return true}
 catch(err){toast(err.message);return false}
 finally{if(pending===request)pending=false}
}
function connect(){
 if(practice){
  // Short updates leave HTTP connections free for the live projector and console.
  let timer,request
  refreshPractice=async()=>{
   if(request)await request
   clearTimeout(timer)
   request=(async()=>{
    try{
     const response=await fetch('/practice/state?role='+role+'&seat='+seat+'&rev='+(v?.rev??-1))
     if(!response.ok)throw Error()
     const next=await response.json()
     if(!next.same)receive(next)
     online=true;$('#connection').hidden=true
    }catch(err){if(online||!v)console.error(err);online=false;$('#connection').hidden=false}
    finally{request=null;timer=setTimeout(refreshPractice,online?280:1500)}
   })()
   return request
  }
  return refreshPractice()
 }
 src?.close();src=new EventSource('/events?role='+role)
 src.onmessage=event=>{
  const data=JSON.parse(event.data)
  if(data.reset){
   // Clear drafts, local tracks, dialogs and stale participant views on every connected device.
   src.close();location.reload();return
  }
  receive(data)
 }
 src.onerror=()=>{online=false;$('#connection').hidden=false;if(src.readyState===EventSource.CLOSED)setTimeout(init,2000)}
}
function receive(next){
  const handoff=role==='M'&&next.bonus==='bingo'&&v?.bonus==='bingo'&&v.epoch===next.epoch&&v.team===next.team&&next.rep!==v.rep
  if(handoff){
   if(panel==='bonusRep')dlg.close()
   tab=''
   toast(next.rep?'빙고 팀장이 됐어요.':'팀장이 변경됐어요.')
  }
  if(next.bonus||v?.bonus)bonusUI.receive(v,next)
  const changed=v?.epoch!==next.epoch
  const showTeams=!changed&&v?.mixMs&&!next.mixMs&&!next.paused
  buildOnly=changed&&v?.id===next.id&&['T04','T10','T11','T13','T14','T15'].includes(next.id)
  if(role==='S'&&(changed||next.paused!==v?.paused||next.open!==v?.open))resetSlides()
  if(changed){
   $('#toast').classList.remove('show')
   if(practice&&role==='H'&&next.open&&(next.kind==='clue'||next.kind==='buzz')&&!next.rep.includes(guest))guest=next.rep[0]
   if(practice&&role==='M'&&!next.bonus&&!v?.bonus&&(next.id==='IN'||(next.open&&!next.submitted)))for(const key of Object.keys(drafts)){
    if(next.id==='IN'||key.startsWith(next.id+'-'+next.step))delete drafts[key]
   }
   preview=null;edit=false;filter=-1;query='';breakDraft={}
   if(tab!=='qa'||!next.qa||next.kind==='poll')tab=''
   if(panel!=='roster'||next.bonus){dlg.close();panel=''}
  }
  online=true;$('#connection').hidden=true
  if(!next.qa&&tab==='qa')tab=''
  if(panel==='scores'&&!next.scoreboard){dlg.close();panel=''}
  const update=changed||next.paused!==v?.paused
  const stable=!update&&next.html===v?.html
  const writing=!changed&&v.qa===next.qa&&role==='M'&&document.activeElement?.matches('.mBody input,.mBody textarea')&&v.open===next.open&&v.paused===next.paused&&v.rep===next.rep&&v.submitted===next.submitted&&!next.solved&&next.retry===v.retry&&v.phase===next.phase
  v=next;offset=v.now-Date.now()
  if(role==='S'&&stable)clocks()
  // Keep the captured bingo button in the DOM while other teams edit.
  else if(!writing&&!bonusUI.arranging)render(update,showTeams)
  else if(!stable){
   if($('.mirror .screen'))setView($('.mirror .screen'),v.html)
   if(writing&&$('.teamRibbon'))$('.teamRibbon').outerHTML=participantScores()
   if(panel==='scores'&&dlg.open)show('scores')
   photos?.sync()
   clocks()
  }
  if(role==='S')updateSlideButtons()
}
function login(){
 app.innerHTML=`<form id="join"><div class="brand"><i></i>Air<span>2026 Workshop</span></div><img src="/assets/cover.webp" alt="2026 Workshop"><h1>워크샵 입장</h1><p>오늘 함께 사용할 닉네임을 입력해 주세요.</p>
 <label for="nickname">닉네임</label>
 <input required id="nickname" name="name" placeholder="닉네임 입력" autocomplete="nickname" maxlength="12" enterkeyhint="go">
 <div class="joinError" role="alert" hidden></div><button class="primary">참여하기</button></form>`
 $('#join').onsubmit=async event=>{
  event.preventDefault()
  const form=event.target,button=form.querySelector('button'),err=form.querySelector('.joinError')
  if(button.disabled)return
  const name=form.elements.name.value.trim()
  if(!name){err.hidden=false;err.textContent='닉네임을 입력해 주세요.';return}
  err.hidden=true;button.disabled=true
  try{await post('/session',{name});connect()}
  catch(error){err.textContent=error.message;err.hidden=false;button.disabled=false;form.elements.name.focus()}
 }
}
async function init(){
 try{
  await post('/session')
  history.replaceState(null,'',location.pathname+(practice?location.search:''))
  await connect()
  // Practice links select a preview without opening a timed round or changing anyone's screen.
  if(practice&&role==='H'&&v&&!v.bonus){
   const params=new URLSearchParams(location.search)
   const n=v.index.findIndex(o=>o.id===params.get('preview')),step=Number(params.get('step')||0)
   if(n>=0&&Number.isInteger(step)&&v.index[n].steps[step]){
    phoneMode=false
    await previewAt(n,step).catch(err=>toast(err.message))
    $('.playlist .now')?.scrollIntoView({block:'center'})
   }
  }
 }catch(err){
  if(role==='M'&&!practice)login()
  else app.innerHTML=`<div class="connecting">${practice?'연습 화면은 서버 노트북에서 열어 주세요.':'워크숍 서버에 연결할 수 없어요. 새로고침해 주세요.'}</div>`
 }
}
function fitGuest(){
 const slot=$('.guestSlot')
 if(!slot){if(phoneFrame)phoneFrame.hidden=true;return}
 if(!phoneFrame){
  phoneFrame=document.createElement('iframe')
  phoneFrame.title='가상 참여자 화면'
  phoneFrame.className='guestFrame'
  document.body.append(phoneFrame)
 }
 if(phoneFrame.dataset.seat!==String(guest)){
  phoneFrame.dataset.seat=guest
  phoneFrame.src='/practice/m?seat='+guest
 }
 const rect=slot.getBoundingClientRect()
 Object.assign(phoneFrame.style,{left:rect.x+'px',top:rect.y+'px',transform:'scale('+rect.width/390+')'})
 phoneFrame.hidden=false
}
function resources(links){
 return links?'<details class="refs"><summary>자료 보기</summary>'+links.map(([t,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+e(url)+'">'+e(t)+' ↗</a>').join('')+'</details>':''
}
function speaker(data){
 const {script,privateNote,previewDraw}=data
 const key=previewDraw?`<div class="sketchKey">${previewDraw}<div><small>진행자 전용 정답</small><strong>${e(privateNote)}</strong><span>대표 버저 → 정답 팀 +7점</span></div></div>`:''
 return `${key}<div class="spoken">${script.say.split('\n').map(t=>'<p>'+e(t)+'</p>').join('')}</div>
  ${privateNote&&!previewDraw?'<div class="hostOnly"><b>진행자용 정답</b>'+e(privateNote)+'</div>':''}
  <div class="cue"><b>진행 메모</b>${e(script.cue)}</div>
  ${script.extra?'<div class="follow"><b>발표자 참고</b><p>'+e(script.extra)+'</p></div>':''}${resources(data.links)}`
}
const resetButton=()=>btn('eventReset','전체 초기화','resetEvent')
function practiceTools(){
 const fill=v.kind==='buzz'?'버저 누르기':v.kind==='letter'?'한 줄 열기':v.kind==='clue'?'세 팀 풀이':v.kind==='qa'?'질문 채우기':v.kind==='seat'?'전원 착석':v.kind==='team'?'3팀 제출':'21명 제출'
 return `<div class="hHead simTools"><strong>Air <span>발표 연습</span></strong><small>가상 21명 · 본행사와 분리</small>
 ${cta('ballot','AI 투표 연습')}${btn('auto',icon(v.auto?'pause':'play')+' 자동 참여 '+(v.auto?'켜짐':'꺼짐'),v.auto?'autoOn':'secondary')}
 ${(v.open||v.kind==='qa')&&!v.complete&&v.buzzTeam==null&&!v.paused?b('fill',fill):''}${v.repeat?b('replay','다시 연습'):''}
 ${b('reset','처음부터')}${b('pause',icon(v.paused?'play':'pause')+(v.paused?' 재개':' 일시정지'))}
 ${openPractice('/screen','연습 스크린')}</div>`
}
function side(playlist){
 if(!practice)return '<h3>진행 순서</h3><div class="playlist">'+playlist+'</div>'
 const tabs='<div class="practiceTabs">'+btn('phone','참여 화면',phoneMode?'selected':'')+btn('list',v.bonus?'팀 점수':'진행 순서',!phoneMode?'selected':'')+'</div>'
 if(!phoneMode&&v.bonus)return tabs+playlist
 if(!phoneMode)return tabs+'<div class="playlist">'+playlist+'</div>'
 return tabs+`<div class="seatPick"><select aria-label="가상 참여자" id="guest">${options(v.roster.map(p=>(v.dealt?ab(p.team)+'팀 · ':'')+p.name+(v.dealt&&v.rep[p.team]===p.id?(v.bonus==='bingo'?' (팀장)':' (대표)'):'')),guest)}</select>${openPractice('/m?seat='+guest,'크게 보기')}</div><div class="guestSlot"></div>`
}
function runningOrder(s,j,selected,live){
 const section=s.section,rest=s.id==='P06'
 let heading=''
 if(section){
  if(section.part)heading='<h4>'+e(section.part)+'</h4>'
  const group=s.chapter?'':[section.label,section.name].filter(Boolean).map(e).join(' · ')
  heading+='<div class="orderGroup"><small>'+e(section.time)+'</small>'+group+'</div>'
 }
 const classes=[j===selected?'now':j===live?'live':'',s.chapter?'chapterLink':'',rest?'restLink':''].filter(Boolean).join(' ')
 const caption=rest?'<small>'+e(s.time)+'</small>':s.chapter&&section?e(section.label)+' · ':''
 return heading+btn('pick:'+j,'<b>'+s.id+'</b><span>'+caption+e(s.name)+'</span>',classes)
}
function restControls(id,live){
 const value=breakDraft[id]??v.breaks?.[id]??10
 return `<label class="restControl">${id==='P01'?'2부 시작까지':'휴식 시간'} <input id="breakMinutes" data-field="breakMinutes" data-rest="${id}" type="number" inputmode="numeric" aria-label="${id==='P01'?'2부 시작까지':'휴식 시간'}(분)" min="1" max="180" step="1" required value="${e(value)}">분</label>`+(live?b('breakSet','다시 시작'):'')
}
function readMinutes(){
 const field=$('#breakMinutes')
 if(!field?.reportValidity())return null
 return field.valueAsNumber
}
function host(){
 if(v.bonus)return bonusUI.hostView()
 const {id,index,n,step,kind}=v,i=preview?.n??n,peek=index[i],info=index[n],ns=info.steps[step+1]||index[n+1]?.name
 const intro=!preview&&kind==='bonusIntro'
 const nextId=step===info.steps.length-1?index[n+1]?.id:null
 const timerId=(id,k)=>id==='P01'&&k!==0?null:id
 const restId=preview?timerId(peek.id,preview.step):v.breaks?.[timerId(id,step)]?id:nextId
 const rest=!!v.breaks?.[restId]
 const startLabel=restId==='P01'?'카운트다운 시작':'휴식 시작'
 const choosing=v.waiting&&!preview
 const voteOpen=!preview&&kind==='vote'&&v.open
 const toStandings=(id==='P04'&&step===9)||['P03S','P07S','P08S'].includes(nextId)
 const advancing=preview?(rest?startLabel:'선택한 장으로 이동'):voteOpen?'투표 마감':id==='P08S'?'보너스 게임 보기':toStandings?'팀별 중간 점수':rest&&restId!==id?startLabel:v.mixMs?'팀 섞는 중':id==='P01'&&!step&&v.dealt?'추첨 다시 보기':kind==='buzz'?(v.published||v.answerStep===step+1?'정답 공개':'다음 힌트 · '+(step%4===0?4:2)+'점'):id==='OP'?'1부 시작':id==='T01'?'타운홀 목차':id==='T09'&&step===1&&!v.hasVotes?'마감 후 다음 장':id==='IN'&&step===1?'본행사 시작':step<info.steps.length-1?info.steps[step+1]:ns?'다음 장':'종료됨'
 const playlist=index.map((s,j)=>runningOrder(s,j,i,n)).join('')
 let controls=''
 if(v.canCollect&&!v.published){
  if(!v.open)controls=b('toggle','다시 열기')
  if(!preview&&v.open&&v.nextHint)controls+=b('whoHint','힌트 '+v.nextHint+' 공개')
  if(v.open&&kind==='clue'&&v.phase<3)controls+=b('unlock',['1차 힌트','2차 힌트','지원 허용'][v.phase])
  if(v.open&&kind!=='vote')controls+=b('extend','+30초')
 }
 if(id==='T17')controls+=(!preview&&v.questions.length>1?b('qaPrev','↑ 이전 질문')+b('qaNext','↓ 다음 질문'):'')+b('questions','전체 질문 '+v.questions.length+'개')
 if(id==='P01'&&!step&&!preview)controls+=b('roster','입장 명단')
 if(id==='P08X'&&!preview&&v.dealt)controls+=b('bonusRep','팀장 변경')
 if(v.canShuffle)controls+=b('shuffle','다시 섞기')
 if(kind==='buzz'){
  if(v.buzzTeam!=null)controls+=cta('yes',id==='P07'?ab(v.buzzTeam)+'팀 정답 · +7점':'정답')+b('no','오답')
  else if(id==='P07'&&v.lockedTeams&&v.open)controls+=b('rebuzz','버저 다시 열기')
 }
 else if(kind==='gratitude'&&v.featuredLetter!=null)controls+=b('allThanks','전체 메시지 보기')
 else if(kind==='clue'||kind==='seat'&&!v.mixMs)controls+=b('roster','팀별 현황')
 else if(id!=='T09'&&id!=='P04'&&(v.canCollect||v.answers.length))controls+=b('responses','응답 보기')
 else if(id==='IN')controls+=b('roster','입장 현황')+(step===0?cta('start','본행사 시작'):'')
 if(!preview&&(id==='P08S'||id==='P08X'))controls+=b('skipBonuses','보너스 모두 건너뛰기')
 if(choosing)controls='<strong>상무님의 답을 누르면 비율과 점수가 공개됩니다.</strong>'
 if(rest)controls=restControls(restId,!preview&&id===restId)+controls
 if(!choosing&&!rest&&!['P13','T18'].includes(id)&&!practice)controls+=b('qr',v.handout?'QR 닫기':'입장 QR')
 const text=preview||v
 const responseTotal=v.target?' / '+v.target+(v.byTeam?'팀':'명'):'명'
 const stat=id==='P01'&&!step?'입장 '+v.confirmed+'명':v.mixMs?'잠시 후 자동 공개':v.kind==='seat'?v.roster.filter(p=>p.ready).length+' / '+v.roster.length+'명 착석':v.complete?v.answers.length+responseTotal+' 제출 완료':v.buzz?e(v.buzz):kind==='clue'?v.solved.filter(Boolean).length+' / 3팀 완료':v.canCollect||v.answers.length?'제출 '+v.answers.length+responseTotal:'접속 '+v.online+'명'
 const decision=choosing?`<div class="pickDirector">${b('prev','투표 다시 열기')}${v.options.map((option,i)=>btn('directorChoice:'+i,'<b>'+ab(i)+'</b><span>'+e(option)+'</span>','directorOption')).join('')}</div>`:''
 const header=`<div class="hHead"><strong>Air　<span>진행자 콘솔</span> <small class="buildTag">v4.4</small></strong><span>${e(v.mode)}　·　${v.part}</span>${compactHostScores()}<span class="${v.screens?'online':'off'}">공용 화면 ${v.screens?v.screens+'대 연결':'대기 중'}</span>${btn('roster',icon('team')+'　접속 '+v.online+'명')}${resetButton()}</div>
 `
 return `<div class="desk ${practice?'sim':''}" data-scene="${peek.id}">${practice?practiceTools():header}
 <div class="hCenter"><aside>${side(playlist)}</aside>
 <div class="hMain"><div class="hint"><strong>${preview?'미리보기':practice?'연습 화면':'공용 화면'}</strong><span>${peek.id}　${e(peek.name)}</span><b>${(preview?.step??step)+1} / ${peek.steps.length}</b></div>
 <div class="monitor${choosing?' choosing':''}">${stage(preview?preview.html:v.html,.49)}</div>
 <div class="hActions">${decision||`${b(preview?'cancel':'prev',preview?'미리보기 닫기':icon('back')+' 이전')}
 <select id="step" aria-label="세부 단계">${options(peek.steps,preview?.step??step)}</select>${intro?b('advance','이 게임 건너뛰기')+cta('bonusScheduled',v.game==='bingo'?'빙고 시작':'노래 맞히기 시작'):b('nextScene','다음 장 미리보기')+cta(!preview&&v.open&&v.canCollect?'toggle':'advance',e(advancing)+' '+icon('next'))}`}</div>
 <div class="hStatus"><div class="hStat"><b>${v.paused?'일시정지':v.mixMs?'추첨 중':v.open?'참여 중':v.waiting?'상무님 답변 대기':v.published?'발표 완료':v.canCollect?'마감':'진행 중'}　${e(v.title)}</b><span>${!v.mixMs&&(v.until||v.left)?'<span data-clock></span>':''}　${stat}</span></div><div class="hOps">${controls}</div></div></div>
 <div class="right"><div class="notepad"><h3>${preview?'미리보기 · ':''}발표 대본　${e(text.time)}</h3>${speaker(text)}</div>
 <div class="coming">${!preview&&v.next?'<div>'+stage(v.next,.1125)+'</div>':''}<div><small>다음 순서</small><strong>${choosing?'상무님의 선택과 득표율':e(text.script.next||'마지막 장면')}</strong></div></div>
 <div class="shortcuts">${b('notes','대본 크게 보기')+(practice?b('list','진행 순서'):b('links','화면 연결'))}</div></div></div>
 <div class="hFoot">${(practice?btn('list',icon('H')+' 장면 선택'):btn('links',icon('S')+' 공용·참여'))+btn('questions','질문함　'+v.questions.length)+btn('responses','응답함　'+v.answers.length)+btn('bonusMenu','보너스 게임','bonusLaunch')+btn('scores','점수표')+btn('roster','참석자·팀 관리')}<span>${id}　·　${e(v.title)}</span></div></div>`
}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const ease='cubic-bezier(.2,.8,.22,1)'
function arrive(node,distance=24,delay=0,duration=470){
 if(!node||reduced())return
 node.animate([{opacity:0,translate:'0 '+distance+'px'},{opacity:1,translate:'0 0'}],{duration,delay,easing:ease,fill:'backwards'})
}
function reveal(){
 for(const scene of all('.live-S #surface > .screen,.monitor .screen,.mirror .screen')){
  if(buildOnly&&!preview){
   const children=scene.querySelectorAll('.metricRow strong,.peak b,.dialogue strong,.dialogue .now,.roles aside:not(:empty),.standards .current span')
   if(children.length){children.forEach(n=>arrive(n,15));continue}
  }
  arrive(scene.firstElementChild,18,0,380)
  const items=scene.querySelectorAll('.copy,.hero .obj,.options>div,.rows>div,.townCover img,.townCover h1,.townCover p,.decision section,.program>section,.programBreak,.agenda li,.people h2,.projectWall>div,.trio section,.timePair>div,.firmCard>div,.roles section,.situations>div,.roadmap>div,.trial,.compareAI .incoming,.feeSheet,.periods>div,.podium>div,.bars>div,.cast>span,.votePair>section,.albumPic,.projectStrip>div,.sketchArt,.dinnerArt,.thanksWall>div,.sketchPad,.tmiStory p,.tmiChoices>div,.awardRow>div,.pointsTable>div,.ab>span,.chapterNo,.chapter h1,.chapter p,.chapterArt')
  items.forEach((node,i)=>arrive(node,30,50+Math.min(700,i*54)))
  if(!reduced()){
   scene.querySelectorAll('.monthly i,.bars i').forEach((el,i)=>{
    el.animate([{transform:el.closest('.monthly')?'scaleY(0)':'scaleX(0)'},{transform:'none'}],{duration:650,delay:70+i*40,fill:'backwards',easing:ease})
   })
   scene.querySelectorAll('.people .ball').forEach((el,i)=>el.animate([{scale:0},{scale:1.15,offset:.75},{scale:1}],{duration:360,delay:90+9*i,fill:'backwards',easing:ease}))
  }
 }
 arrive($('.mBody'),15,0,320)
}
// Derive the QR caption and countdown from the same event timestamp in Korea.
function syncStartLabel(){
 const stamp=new Date(v.startsAt+9*3600000)
 const pad=n=>String(n).padStart(2,'0')
 const day=['SUN','MON','TUE','WED','THU','FRI','SAT'][stamp.getUTCDay()]
 const label=pad(stamp.getUTCMonth()+1)+'.'+pad(stamp.getUTCDate())+' '+day+'　'+pad(stamp.getUTCHours())+':'+pad(stamp.getUTCMinutes())
 for(const node of all('.startBlock>span:first-child'))node.textContent=label
}
// Every screen follows the same shuffle clock. The last temporary positions
// lead straight into the server's team order when seating opens.
function animateDraw(showTeams){
 if(preview||(!v.mixMs&&!showTeams)||reduced()||v.paused)return
 const grid=$('.monitor .drawGrid,.mirror .drawGrid,.live-S #surface .drawGrid')
 if(!grid||grid.elapsedStarted)return
 grid.elapsedStarted=true
 const slots=Array.from(grid.querySelectorAll('.nameTile:not([hidden])'))
 const locations=slots.map(el=>[el.offsetLeft,el.offsetTop])
 const size=slots.length
 if(!size)return
 const seed=v.epoch%size
 const elapsed=v.mixMs?Math.max(0,Date.now()+offset+v.mixMs-v.until):0
 const timing={duration:v.mixMs||540,delay:-elapsed,fill:showTeams?'backwards':'both'}
 slots.forEach((el,i)=>{
  const m=Number(el.dataset.member)%size
  const last=(size-m+seed+10)%size
  const phase=showTeams?[last,i]:[m,m,(size-m+seed+5)%size,(m+seed+2)%size,(size-m+3)%size,(m+seed)%size,(m+9)%size,last]
  const frames=phase.map((pos,k)=>{
   const x=locations[pos][0]-locations[i][0],y=locations[pos][1]-locations[i][1]
   const scale=showTeams?(k?1:.84):(k<2?1:.84)
   return {transform:'translate('+x+'px,'+y+'px) scale('+scale+')',
    easing:'cubic-bezier(.4,0,.16,1)'}
  })
  el.animate(frames,timing)
 })
 if(showTeams)for(const el of grid.querySelectorAll('.teamKey>*,.nameTile small'))arrive(el,8,270,300)
}
// One continuous wall. Only the host and projector can change the shared focus.
function questionStep(dir){
 const wall=$('.monitor .questionWall,.live-S #surface .questionWall')
 const cur=wall?.querySelector('[aria-pressed="true"]')
 const next=dir>0?cur?.nextElementSibling:cur?.previousElementSibling
 if(next)action('focusQuestion',{key:next.dataset.questionId})
}
function syncQuestions(){
 for(const wall of all('.questionWall')){
  const current=wall.querySelector('[aria-pressed="true"]')
  if(!current||wall.boundFocus)continue
  wall.boundFocus=true
  const center=el=>el.offsetTop+(el.offsetHeight-wall.clientHeight)/2
  wall.scrollTop=center(current)
  if(role==='M'||preview||wall.closest('.coming'))continue
  let timer,manual=false
  // Ignore scroll events from positioning the active row after a vote.
  for(const type of ['wheel','touchstart','pointerdown'])wall.addEventListener(type,()=>{manual=true},{passive:true})
  wall.addEventListener('scroll',()=>{
   if(!manual)return
   clearTimeout(timer)
   timer=setTimeout(()=>{
    if(!wall.isConnected||preview||dlg.open)return
    const distance=el=>Math.abs(center(el)-wall.scrollTop)
    const closest=Array.from(wall.children).reduce((a,b)=>distance(a)<=distance(b)?a:b)
    if(closest!==current)action('focusQuestion',{key:closest.dataset.questionId})
   },180)
  },{passive:true})
 }
}
function render(changed=false,showTeams=false){
 const prior=(!changed&&!reduced()&&v.live)?$('.voteTrack i')?.style.width:null
 const a=document.activeElement,f=a?.dataset.field,pos=f?[a.selectionStart,a.selectionEnd]:null
 const scroll=$('.mBody')?.scrollTop||0,sy=$('.playlist')?.scrollTop,ny=$('.notepad')?.scrollTop
 const oldFrame=!changed&&$('.monitor .screen,.mirror .screen')
 const nextContent=role==='H'&&preview?preview.html:v.html
 const keep=oldFrame&&oldFrame.stageHTML===nextContent
 setView(app,role==='M'?mobile():`<div id="surface">${role==='H'?host():stage(v.html)+bonusUI.screenControls()}</div>`)
 const frame=$('.monitor .screen,.mirror .screen')
 if(keep&&frame)frame.replaceWith(oldFrame)
 else if(frame)frame.stageHTML=nextContent
 if($('.mBody')&&(!changed||tab==='qa'))$('.mBody').scrollTop=scroll
 if($('.playlist')){
  const l=$('.playlist')
  l.scrollTop=sy!==undefined&&!changed?sy:l.querySelector('.now').offsetTop-320
 }
 if(!changed&&$('.notepad'))$('.notepad').scrollTop=ny||0
 if(f&&!dlg.open){
  const el=$('[data-field="'+f+'"]')
  if(el){el.focus({preventScroll:true});if(pos[0]!=null)el.setSelectionRange(...pos)}
 }
 if(panel==='bonusRep'&&dlg.open)bonusUI.refreshLeaders()
 if(panel&&dlg.open&&['questions','responses','roster','scores'].includes(panel)&&!a?.matches('input,textarea,select')&&!dlg.querySelector('[data-modified]'))show(panel)
 // A participant's mirror and the host's upcoming thumbnail never control the room.
 const demoButton=$('.live-S #surface [data-report-next],.monitor [data-report-next]')
 if(demoButton)demoButton.disabled=!preview&&(v.paused||!online)
 photos?.sync(v.bonus?null:v.id)
 syncStartLabel();fit();clocks();syncQuestions()
 if(changed)reveal()
 if(role==='H'&&!preview&&v.kind==='buzz'&&v.buzzTeam!=null){
  all('.hActions [data-act="advance"],.hActions [data-act="prev"]').forEach(button=>button.disabled=true)
 }
 if(v.mixMs&&!preview&&role==='H')$('[data-act="advance"]').disabled=true
 animateDraw(showTeams)
 if(prior){
  for(const track of all('.voteTrack')){
   const [a,b]=track.children
   if(a.style.width===prior||!v.live)continue
   for(const [index,el] of [a,b].entries())el.animate([{width:index?100-parseFloat(prior)+'%':prior},{width:el.style.width}],{duration:220,easing:ease})
  }
 }
}
function boxes(head,content){
 dlg.innerHTML=`<div class="dialogtop"><h2>${head}</h2>${btn('dismiss',icon('close'),'tool','닫기')}</div><div class="sheetbody">${content}</div>`
 if(!dlg.open)dlg.showModal()
}
const input=(n,p,limit=65)=>`<input name="${n}" placeholder="${p}" aria-label="${p}" maxlength="${limit}" required>`
function scoreTable(){
 const {rows,labels,active}=v.scoreboard
 const head=rows.map(row=>'<th scope="col" data-t="'+row.t+'"><b>'+ab(row.t)+'</b>'+e(row.name)+'</th>').join('')
 const line=(label,highlight,value)=>'<tr'+(highlight?' class="currentGame"':'')+'><th scope="row">'+e(label)+'</th>'+
  rows.map(row=>'<td>'+value(row)+'</td>').join('')+'</tr>'
 const body=labels.map((label,i)=>{
  if(i===0&&rows[0].tmiPoints!=null){
   return line('팀원 TMI',active===0&&v.id!=='P03',r=>r.tmiPoints)+
    line('사진 퀴즈',active===0&&v.id!=='P03T',r=>r.points[0]-r.tmiPoints)
  }
  return line(label,active===i,r=>r.points[i])
 }).join('')
 return '<table class="gameScores"><caption>게임별 팀 점수</caption><thead><tr><th scope="col">게임</th>'+head+'</tr></thead><tbody>'+body+
  '</tbody><tfoot><tr><th scope="row">누적 점수</th>'+rows.map(row=>'<td data-best="'+(row.total>0&&row.rank===1)+'">'+row.total+'점'+(row.total?'<small>'+(row.tied?'공동 ':'')+row.rank+'위</small>':'')+'</td>').join('')+'</tr></tfoot></table>'
}
function show(which){
 panel=which
 const rows=v.roster
 switch(which){
 case 'links':return boxes('화면 연결',`<a class="primary" href="/screen" target="_blank" rel="noopener">이 노트북에서 공용 화면 열기 ↗</a><p>공용 화면에서는 ← → 또는 Page Up·Page Down으로 진행하세요. 마우스를 움직이면 이전·다음 버튼도 보입니다.</p><p>PC나 휴대폰으로 아래 주소를 열거나 QR을 스캔하세요.</p>
  <select aria-label="참여 접속 주소" id="address">${options(v.urls,v.slot)}</select>
  ${v.qr}<a href="/m" target="_blank" rel="noopener">이 노트북에서 참여 화면 열기 ↗</a>
  ${b('qr',v.handout?'입장 QR 닫기':'공용 화면에 QR 표시')+b('remote','외부 공용 화면 링크 복사')}<small>이 링크를 열면 발표를 넘길 수 있어요. 발표용 기기에만 전달하세요.</small>`)
 case 'roster':{
  if(!v.dealt)return boxes('참석자·팀 관리','<p>입장 '+v.confirmed+'명 · 로그인한 닉네임으로 팀을 배정합니다.</p>'+rows.map(p=>'<div class="person"><span>'+e(p.name)+'</span><small>'+(p.online?'접속 중':'미접속')+'</small></div>').join(''))
  return boxes('참석자·팀 관리',`<p>참석 ${rows.length}명 · 팀 대표와 빙고 팀장을 따로 정할 수 있어요.</p>${b('bonusRep','빙고 팀장 변경')}${teamsMap(t=>`<section><h3>${ab(t)}팀 · ${e(v.teams[t])}　${rows.filter(p=>p.team===t&&p.online).length}/${rows.filter(p=>p.team===t).length}명 연결</h3>
  ${rows.filter(p=>p.team===t).map(p=>`<div class="person"><span>${p.online?'●':'○'} ${e(p.member)} ${p.ready?'✓':''}</span><small>${p.online?'접속 중':'미접속'}</small>${btn('rep:'+p.id,v.rep[t]===p.id?'대표 ✓':'대표 지정','tool')}</div>`).join('')}
  ${v.id==='P08'?'<small>'+(v.solved[t]?'정답 제출 완료':'현재 최대 '+[14,11,8,5][v.support[t]]+'점')+'</small>':''}
  ${v.id==='P08'&&v.phase===3&&v.open&&!v.solved[t]?b('support:'+t,'매니저 지원 · 5점 적용'):''}
  <form data-submit="moment"><input type="hidden" name="team" value="${t}">${input('value','이 팀의 기억에 남는 순간')}<button class="secondary">한마디 기록</button></form></section>`)}`)
 }
 case 'questions':{
  const y=dlg.open?dlg.scrollTop:0
  const rows=v.questions.map((q,i)=>{
   const label='Q'+(i+1)+'　공감 '+q.count
   if(v.id!=='T17'||preview)return section(label,e(q.text))
   return '<button class="qaPick" data-question-id="'+e(q.id)+'" aria-pressed="'+(q.id===v.focusQuestion)+'"><b>'+label+'</b>'+e(q.text)+'</button>'
  })
  boxes('전체 질문 · '+rows.length+'개',rows.join('')||'아직 들어온 질문이 없어요.')
  dlg.scrollTop=y
  return
 }
 case 'responses':return boxes('응답함 · '+v.answers.length+'건',v.id==='P04'?'참여 인원만 표시합니다. 상무님의 답을 선택하면 전체 득표율이 공개됩니다.':v.id==='T09'?'익명 투표입니다. 마감 후 항목별 집계를 확인할 수 있어요.':v.answers.map(r=>section(e(r.value),e(v.teams[r.team]))).join('')||'이 장면의 제출 내역이 없습니다.')
 case 'scores':{
  const table=scoreTable(),withTmi=v.scoreboard.rows[0].tmiPoints!=null
  if(role!=='H'||v.bonus)return boxes('팀별 점수표',table)
  return boxes('팀별 점수표',table+`<details><summary>문제별 내역과 정정</summary>${Object.entries(v.scores).map(([key,row])=>'<p>'+({song:'노래',bingo:'빙고',P03T:'팀원 TMI',P03:withTmi?'사진':'인물'}[key.split('-')[0]]||key.split('-')[0])+' '+(+key.split('-')[1]+1)+'번　'+row.join(' / ')+'</p>').join('')}<form data-submit="correct"><select name="id">${withTmi?'<option value="P03T">팀원 TMI</option><option value="P03">사진 퀴즈</option>':'<option>P03</option>'}<option>P04</option><option>P05</option><option value="P07">P07 · 그림</option><option>P08</option>${v.board[0].points.length>5?'<option value="song">노래</option><option value="bingo">빙고</option>':''}</select><select name="team">${options(v.teams,0)}</select>${input('q','문제 번호')+input('points','수정 점수')+input('reason','정정 사유')}<button class="primary">점수 정정</button></form></details>`)
 }
 case 'notes':{
  const info=v.index[preview?.n??v.n],n=preview?.step??v.step
  return boxes(e(info.id+' · '+info.steps[n]),'<div class="largeScript">'+speaker(preview||v)+'</div>')
 }
 }
}

const draftKey=()=>v.id+'-'+v.step
const field=(name,placeholder,limit=65,area=false)=>{
 const value=e(drafts[name==='ask'?'ask':draftKey()+name]||'')
 const attr=`data-field="${name}" placeholder="${placeholder}" aria-label="${placeholder}" maxlength="${limit}"`
 return area?`<textarea ${attr}>${value}</textarea>`:`<input ${attr} value="${value}">`
}
const val=(n)=>drafts[n==='ask'?'ask':draftKey()+n]??''
const select=(n,choices,head)=>`<label class="formlabel">${head}<select data-field="${n}">${options(choices,+val(n))}</select></label>`
const picker=choices=>`<div class="picks">${choices.map((t,i)=>b('choice:'+i,'<b>'+ab(i)+'</b>'+e(t),val('pick')===i?'picked':'')).join('')}</div>`
const details=d=>Array.isArray(d)?d.map(a=>Array.isArray(a)?`<div class="mrow ${a[1].length>15||a[0].length>16?'long':''}"><b>${e(a[0])}</b><span>${e(a[1])}</span></div>`:`<p>${e(a)}</p>`).join(''):d?'<p>'+e(d)+'</p>':''
function hits(){
 return v.groups.map((g,i)=>filter!==-1&&filter!==i?'':g.filter(r=>r.join(' ').toLowerCase().includes(query.toLowerCase())).map(([n,d])=>'<details class="project" data-project="'+e(n)+'" '+(expanded.has(n)?'open':'')+'><summary>'+e(n)+'</summary><p>'+e(d)+'</p></details>').join('')).join('')||'검색 결과가 없습니다.'
}
const members=()=>details(v.members.map(o=>[o.name,(o.rep?(v.bonus==='bingo'?'팀장':'대표'):'팀원')+(o.ready?' · 착석':'')]))
const questionList=(interactive=false)=>v.questions.map((q,i)=>'<div class="qaItem'+(v.focusQuestion===q.id?' focused':'')+'">'+section('Q'+(i+1)+'　'+e(q.text),interactive?b('like:'+q.id,icon('heart')+' 공감 '+q.count+(q.liked?' ✓':'')):'공감 '+q.count)+'</div>').join('')
const qs=()=>`<h2>질문과 공감</h2><p>질문은 익명으로 바로 공개됩니다. 개인 정보와 고객 정보는 제외해 주세요.</p>${field('ask','궁금한 점을 남겨 주세요.',180,true)}${cta('ask','질문 남기기')}<h3>전체 질문 ${v.questions.length}개</h3>${questionList(true)}`
function panelMobile(){
 const k=v.kind,title=`<h2>${e(v.heading)}</h2>`,text=details(v.detail),send=cta('answer','제출하기')
 const normal=title+(v.visual||art(v.art))+text
 const example=v.example?'<small>'+(v.visual?'AI 예시 사진 · 정답도 연습용입니다.':'예시 퀴즈 · 가상 사연')+'</small>':''
 if(v.paused)return '<h2>잠시 후 이어집니다.</h2>'+art(0)
 if(v.recap)return participantStandings()
 if(v.bonus)return tab==='team'?'<h2>'+e(v.teamName)+'</h2>'+members()+(v.bonus==='bingo'&&v.rep?b('bonusRep','팀장 넘기기'):''):bonusUI.phone()
 if(k==='seat'&&!v.members)return '<h2>오늘, 누구와 한 팀일까요?</h2><p>닉네임을 섞고 있어요. 잠시 후 이곳에서 내 팀을 확인해 주세요.</p>'
 if(v.id==='P01'&&v.step===0)return '<div class="mobilePlay"><img src="/assets/part2.webp" alt="Team Building"><div><span>2부 시작 </span><b data-break></b><span> 전</span></div><p>'+e(v.detail)+'</p><p>'+e(v.me)+'님, 이 닉네임으로 팀에 배정돼요.</p></div>'
 if(tab==='qa')return qs()
 if(tab==='team'&&v.members)return '<h2>'+e(v.teamName)+'</h2>'+members()

 if((tab==='search'||k==='browse')&&v.groups)return `<h2>프로젝트 61개</h2><input id="search" type="search" aria-label="프로젝트 검색" value="${e(query)}" placeholder="프로젝트 검색"><select id="filter" aria-label="영역">${options(['전체 영역',...v.parts],filter+1)}</select><div id="hits">${hits()}</div>`
 if(k==='entry')return `<div class="mCover"><img class="poster" src="/assets/cover.webp" alt="2026 Workshop"></div><h2>${e(v.me)}님, 반갑습니다.</h2><div class="entryTime">12월 22일 오후 ${new Date(v.startsAt+9*3600000).getUTCHours()-12}시 시작까지<strong data-start></strong></div>${practice?'':b('rename','닉네임 변경')}`
 if(k==='agenda')return title+'<ol class="mAgenda">'+v.detail.map(([no,name])=>'<li><b>'+e(no)+'</b>'+e(name)+'</li>').join('')+'</ol>'
 if(k==='townCover')return '<div class="mTownCover"><img src="/assets/town-01.webp" alt="01">'+title+text+'</div>'
 if(k==='program')return '<div class="mProgram">'+v.program.map(({label,name,time,art:n})=>n!==undefined?
  '<div><div class="mWhen">'+e(label)+'<b>'+e(time)+'</b></div>'+art(n,86)+'<h2>'+e(name)+'</h2></div>':
  '<div class="mRest">'+e(name)+'<b>'+e(time)+'</b></div>').join('')+'</div>'
 if(k==='people')return '<div class="peopleMobile"><b>2명</b> → <b>24명</b></div>'
 if(v.monthly)return title+text+'<div class="mobileChart">'+v.monthly.map((n,i)=>'<div class="'+(i===6&&v.july?'peak':'')+'"><b>'+n+'</b><i style="height:'+n*3+'px"></i>'+(i+1)+'</div>').join('')+'</div><small>월별 프로젝트 수 · 1월부터 12월까지</small>'
 if(k==='report'){
  const {status,passed,edit}=v.report
  const [left,right]=v.detail
  const figures=edit?text:`<div class="feeCompare"><div><span>${e(left[0])}</span><strong>${e(left[1])}</strong></div><b>${passed?'=':'≠'}</b><div><span>${e(right[0])}</span><strong>${e(right[1])}</strong></div></div>`
  return title+`<div class="mFees ${passed?'correct':edit?'source':'mismatch'}"><b>${e(status)}</b><h3>수수료 수익${edit?'':' 합계'}</h3>${figures}<p>${e(v.sub)}</p></div>`
 }
 if(k==='qa')return title+text+(v.questions.length?questionList():'<p>위의 질문·공감에서 첫 질문을 남겨 주세요.</p>')
 if(k==='seat')return '<h2>'+e(v.teamName)+' · '+(v.rep?'대표':'팀원')+'</h2><div class="seatList">'+members()+'</div>'+(v.ready?'<p>착석 완료 ✓</p>':cta('seat','착석 완료'))
 if(k==='letter')return title+art(3,190)+'<div class="lines">'+v.detail.map(e).join('<br>')+'</div>'+(v.canSend?cta('letter','우리 팀 문장 열기'):v.step<3?'<p>'+ab(v.step)+'팀 차례입니다.</p>':'')
 if(k==='clue'||k==='solution'){
  const cards=[v.card,...(v.extraCards||[])]
  const ready=v.rep&&v.open&&!v.solved
  const retry=v.retry>Date.now()+offset
  const codeBox='<div class="codeBox"><label for="teamCode">우리 팀 정답 · 카드 번호 7자리</label>'+
   '<input id="teamCode" data-field="code" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="숫자 7자리" value="'+e(val('code'))+'">'+
   (retry?'<p role="status">순서를 다시 확인해 주세요. <b data-retry></b>초 뒤에 다시 제출할 수 있어요.</p>':cta('code','정답 제출'))+'</div>'
  return cards.map(([name,n,hint])=>`<div class="myClue"><small>나의 단서 카드</small><strong>${e(name)}　${n}</strong><p>${e(hint)}</p></div>`).join('')
   +(v.solution?section('우리 팀 정답',v.solution.map(e).join('<br>')):v.solved?'<h2>정답입니다!</h2>':ready?codeBox:'<p>팀원들과 순서를 맞추고 대표가 정답을 제출해 주세요.</p>')
   +v.hints.map((h,i)=>section('힌트 '+(i+1),e(h))).join('')+(ready&&v.hintCost?b('hint','힌트 요청'):'')
 }
 if(k==='buzz')return title+v.visual+(v.letters?'<strong class="nameHint">'+e(v.letters)+'</strong>':'')+text+'<h3>'+e(v.buzz)+'</h3>'+(v.canSend?btn('buzz','버저 누르기','buzzer'):'')
 if(k==='gratitude'){
  const focus=v.detail[v.featuredLetter]
  return title+(v.sampleLetters?'<small>연습용 예시 메시지</small>':'')+'<div class="mobileThanks">'+
   (focus?'<p>'+e(focus)+'</p>':v.detail.map(t=>'<p>'+e(t)+'</p>').join(''))+'</div>'
 }
 if(k==='dinner')return '<div class="dinnerMobile"><b>Next Session</b>'+title+v.visual+text+'</div>'
 if(k==='decision'){
  if(v.waiting)return title+'<div class="waitingChoices">'+v.detail.map((opt,i)=>'<div><b>'+ab(i)+'</b>'+e(opt)+'</div>').join('')+'</div><h3>투표 마감 · 상무님의 답을 기다리고 있어요.</h3>'+
    (v.own?'<p>내 선택　'+ab(v.own.pick)+' · '+e(v.own.value)+'</p>':'')
  const {choice,options,percent,counts,total}=v.live
  return '<small class="answerKicker">상무님의 선택</small><h2>'+ab(choice)+' · '+e(options[choice])+'</h2><div class="votedResult">'+
   options.map((opt,i)=>'<div class="'+(choice===i?'selectedVote':'')+'"><div><b>'+ab(i)+' · '+e(opt)+'</b><strong>'+percent[i]+'%</strong></div><div class="ratioBar"><i style="width:'+percent[i]+'%"></i></div><small>'+counts[i]+'명</small></div>').join('')+
   '</div><p>'+total+'명 중 '+counts[choice]+'명 정답</p>'+section(v.hit==null?'미응답':v.hit?'정답이에요!':'아쉬워요','이번 문제에서 우리 팀이 '+v.points+'점을 받았어요.')
 }
 if(k==='vote'||k==='who'){
  const story=example+(v.visual||'')+(v.story?'<div class="phoneTmi">'+details(v.story)+'</div>':'')
  const choices=k==='vote'?v.detail:v.opts
  const list=choices?picker(choices):select('who',['이름을 선택하세요',...v.people],'정답')
  const picked=v.own&&(k==='vote'?ab(v.own.pick)+' · '+v.own.value:choices?choices['ABC'.indexOf(v.own.value)]:v.own.value)
  const answers=v.open&&!v.submitted?list+cta('answer','내 선택 제출')+'<small>'+(k==='vote'?'상무님이 고르실 답을 예상해 주세요.':'맞힌 사람마다 우리 팀에 1점')+'</small>':section(v.submitted?'제출 완료':k==='vote'?'투표 마감':'마감되었습니다.',e(picked||''))
  return title+story+answers
 }
 if(['team','poll'].includes(k)){
  if(!v.open||v.submitted&&!edit)return title+section(v.submitted?'제출 완료':'마감되었습니다.',e(v.own?.value||(!v.open?'응답을 마감했습니다.':'우리 팀 제출 완료')))+(v.open&&v.id[0]==='T'?b('edit','내 답 수정'):'')
  if(!v.canSend)return normal+'<p>대표가 팀 답안을 제출합니다.</p>'
  switch(k){

  case 'poll':return title+'<p>자유롭게 한 가지를 선택해 주세요.</p>'+picker(v.detail)+send
  case 'team':return normal+field('common','팀원 모두의 공통점',55)+field('name','우리 팀 이름',10)+send

  }
 }
 return example+normal+(v.points!=null?section(v.hit===null?'미응답':v.hit?'정답이에요!':'아쉬워요','이번 문제에서 우리 팀이 '+v.points+'점을 받았어요.'):'')+(v.sub?'<p>'+e(v.sub)+'</p>':'')+resources(v.links)
}
// Keep the three live scores visible even when the game content scrolls.
function compactHostScores(){
 const board=v.scoreboard
 if(!board||board.active<0||v.recap)return ''
 return '<button class="hostScores" data-act="scores" aria-label="팀별 중간 점수표"><small>게임 / 누적</small>'+
  board.rows.map(r=>'<span data-t="'+r.t+'"><b>'+ab(r.t)+'</b> '+r.points[board.active]+' / <strong>'+r.total+'</strong></span>').join('')+'</button>'
}
function participantScores(){
 const board=v.scoreboard
 if(!board||board.active<0||v.recap)return ''
 return '<div class="teamRibbon" aria-label="팀별 중간 점수">'+board.rows.map(r=>
  '<div style="--share:'+r.share+'" data-rank="'+(r.total?r.rank:0)+'" data-t="'+r.t+'" class="'+(r.t===v.team?'mySide':'')+'"><b>'+ab(r.t)+'</b><strong>'+e(r.name)+'</strong>'+
  '<span>이번 게임 <em>'+r.points[board.active]+'점</em></span><span>누적 <em>'+r.total+'점</em></span></div>').join('')+'</div>'
}
function participantStandings(){
 const {active,labels}=v.scoreboard
 return '<div class="personalRanks"><small>'+e(labels[active])+'</small><h2>팀별 중간 점수</h2>'+
  v.ranking.map(r=>'<div style="--share:'+r.share+'" data-rank="'+(r.total?r.rank:0)+'" data-t="'+r.t+'" class="'+(r.t===v.team?'mySide':'')+'"><strong>'+(r.tied?'공동 ':'')+r.rank+'위</strong><b>'+ab(r.t)+'</b><h3>'+e(r.name)+'</h3>'+
   '<span>이번 게임 <em>'+r.points[active]+'점</em></span><span>누적 <em>'+r.total+'점</em></span></div>').join('')+
  (v.id==='P06'&&!v.bonus?'<div class="mobileRestClock" data-break></div><p>'+e(v.detail)+'</p><p>'+e(v.sub)+'</p>':'<p>누적 점수가 같으면 공동 순위입니다.</p>')+'</div>'
}
function mobile(){
 const beforeGame=!v.bonus&&(!v.id.startsWith('P')||v.id==='P01'&&v.step===0)
 const interactive=v.bonus||v.recap||tab==='team'||(['P03T','P03'].includes(v.id)&&v.result)||['team','who','vote','decision','buzz','clue','solution','letter'].includes(v.kind)
 const mode=!beforeGame?(interactive?'gameView':'gameSlide'):tab==='qa'?'townQA':tab==='search'||v.kind==='poll'?'townActivity':'townSlide'
 const extras=beforeGame&&!tab?((v.kind==='entry'&&!practice?btn('rename','닉네임 변경','headAction wideOnly'):'')+(v.links?.length?btn('sources','자료 보기','headAction wideOnly'):'')):''

 const back=tab?btn('main',icon('back',17)+' 돌아가기','headAction'):''
 const shortcut=tab?back:v.recap?'':v.bonus==='bingo'&&v.rep?btn('bonusRep',icon('team',17)+' 팀장 변경','headAction'):v.qa?(v.groups?btn('browse','프로젝트','headAction wideOnly'):'')+btn('qa',icon('heart',17)+' 질문·공감','headAction'):v.members&&!v.finish&&(v.id!=='P13'||v.bonus)?btn('team',icon('team',17)+' 내 팀','headAction'):''
 const label=v.kind==='bonusIntro'?'보너스 게임':v.chapterNo?v.part+' · '+v.chapterNo:v.kind==='townCover'?'Part 1':v.kind==='agenda'?'Part 1 · Town Hall':v.name
 const timer=v.id!=='P06'&&v.id!=='P01'&&!v.mixMs&&(v.until||v.left)?'<span data-clock></span>':e(v.idx||'')
 const live=mode!=='gameView'&&v.html?`<div class="mirror fit"${mode==='townSlide'||mode==='gameSlide'?'':' aria-hidden="true"'}>${stage(v.html)}</div>`:''
 const seatBar=mode==='gameSlide'&&v.kind==='seat'&&v.members?'<div class="seatBar"><b>'+e(v.teamName)+' · '+(v.rep?'대표':'팀원')+'</b>'+ (v.ready?'착석 완료 ✓':cta('seat','착석 완료'))+'</div>':''
 const complete=v.complete&&!tab&&!v.paused?'<p class="allDone" role="status">'+(v.byTeam?v.target+'팀 모두':v.target+'명 모두')+' 제출했어요. 잠시만 기다려 주세요.</p>':''
 return `<div class="phone"><header class="mTop"><strong>${e(v.teamName||'2026 Workshop')}</strong><span>${e(v.me)}${v.teamName?(v.rep?(v.bonus==='bingo'?' · 팀장':' · 대표'):' · 팀원'):''}</span>${v.scoreboard?btn('scores','점수표','headAction scoreAction'):'<small>연결됨</small>'}${extras}${shortcut}</header>
 ${beforeGame?'':participantScores()}<div class="participant ${mode}" data-kind="${e(v.kind||'page')}" data-scene="${e(v.id)}">${live}${seatBar}<div class="mBody"><div class="eyebrow">${e(label)}<b>${timer}</b></div>${panelMobile()}${complete}</div></div></div>`
}
async function previewAt(n,step){
 if(v.bonus)return
 const o=v.index[n];if(!o)return
 if(n===v.n&&step===v.step)preview=null
 else{
  const epoch=v.epoch
  const data=await post('/preview',{id:o.id,step})
  if(epoch!==v.epoch)return
  preview={n,step,...data}
 }
 render()
 if($('.notepad'))$('.notepad').scrollTop=0
}
function move(n,step,confirm=false){
 if(!v.index[n]?.steps[step])return
 if(v.n===n&&v.step===step)return
 const fields={id:v.index[n].id,step,confirm}
 if(step===0&&$('#breakMinutes')?.dataset.rest===fields.id){
  fields.minutes=readMinutes()
  if(fields.minutes==null)return
 }
 if(!confirm&&v.open&&v.canCollect){panel='confirm';boxes('현재 응답을 마감할까요?',b('dismiss','계속 수집')+cta('confirm:'+n+':'+step,'마감 후 이동'));return}
 return action('move',fields)
}
function advance(dir=1){
 if(v.bonus)return
 if(preview)return move(preview.n,preview.step)
 if((v.mixMs||v.waiting)&&dir>0)return
 if(dir===1&&v.kind==='buzz'&&v.published)return move(v.n,v.answerStep)
 if(dir<0&&v.id==='T10'&&!v.step&&!v.hasVotes)return move(v.n-1,0)
 const i=v.step+dir
 if(i<0)return move(v.n-1,(v.index[v.n-1]?.steps.length||1)-1)
 return i>=v.index[v.n].steps.length?move(v.n+1,0):move(v.n,i)
}
async function dispatch(cmd){
 const [a,j,k]=cmd.split(':')
 if(/^(bonus|song|bingo)/.test(a))return bonusUI.dispatch(a,j)
 if(['questions','roster','links','notes','scores','responses'].includes(a))return show(a)
 switch(a){
 case 'qaPrev':return questionStep(-1)
 case 'qaNext':return questionStep(1)
 case 'dismiss':dlg.close();return
 case 'phone':case 'list':phoneMode=a==='phone';break
 case 'eventReset':
  if(practice||role!=='H')return
  panel='eventReset'
  return boxes('워크숍을 처음부터 다시 시작할까요?',`<div class="resetConfirm"><p>참여자 닉네임과 팀 배정, 질문과 응답, 점수, 보너스 게임, 타이머, 진행 기록을 모두 지웁니다.</p><p>진행자와 공용 화면은 첫 표지로 돌아갑니다. 참여자는 닉네임을 다시 입력해야 합니다.</p><strong>초기화한 기록은 되돌릴 수 없습니다.</strong><div>${b('dismiss','취소')+btn('eventResetConfirm','모두 지우고 처음으로','confirmReset')}</div></div>`)
 case 'eventResetConfirm':
  if(!practice&&role==='H'&&panel==='eventReset'&&dlg.open)return action('reset',{confirm:true})
  return
 case 'reset':return boxes('연습을 처음부터 시작할까요?', '<p>가상 응답과 점수만 지우고 표지로 돌아갑니다.</p>'+b('dismiss','취소')+cta('practiceReset','연습 초기화'))
 case 'shuffle':return boxes('팀을 다시 섞을까요?', '<p>세 팀의 배정과 착석 확인이 새로 시작됩니다.</p>'+b('dismiss','취소')+cta('drawAgain','다시 섞기'))
 case 'drawAgain':dlg.close();return action('shuffle')
 case 'practiceReset':dlg.close();return action('reset')
 case 'ballot':case 'auto':case 'replay':case 'fill':
  if(!practice)return
  if(a==='ballot'||a==='replay'){phoneMode=true;preview=null}
  return action(a)
 case 'pick':return previewAt(+j,0)
 case 'nextScene':return previewAt(Math.min(v.n+1,v.index.length-1),0)
 case 'cancel':preview=null;$('.notepad').scrollTop=0;break
 case 'advance':return advance()
 case 'prev':return advance(-1)
 case 'confirm':dlg.close();return move(+j,+k,true)
 case 'skipBonuses':return move(v.index.findIndex(s=>s.id==='P08B'),0)
 case 'breakSet':{
  const minutes=readMinutes()
  if(minutes!=null)return action('breakTime',{minutes},v.id==='P01'?'2부 시작까지 '+minutes+'분입니다.':minutes+'분 휴식을 시작했습니다.')
  return
 }
 case 'start':return move(v.index.findIndex(s=>s.id==='OP'),0)
 case 'whoHint':case 'pause':case 'extend':case 'seat':case 'buzz':case 'rebuzz':case 'letter':return action(a)
 case 'allThanks':return action('feature',{index:-1})
 case 'toggle':return action(v.open?'close':'open')
 case 'directorChoice':if(!preview&&v.waiting&&role==='H')return action(a,{pick:+j});return
 case 'yes':case 'no':return action('judge',{ok:a==='yes',team:v.buzzTeam})
 case 'qr':dlg.close();return action('qr')
 case 'remote':{
   const url=v.screenURL.replace(/^https?:\/\/[^/]+/,new URL(v.urls[v.slot]).origin)
   try{await navigator.clipboard.writeText(url);toast('공용 화면 링크를 복사했습니다.')}catch{boxes('공용 화면 링크',`<input value="${e(url)}" readonly>`)}return
 }
 case 'rep':await action('rep',{player:+j},'대표를 변경했습니다.');return show('roster')
 case 'unlock':return action('unlock')
 case 'sources':return boxes('참고 자료',resources(v.links).replace('<details','<details open'))
 case 'support':return boxes('매니저 지원을 적용할까요?',cta('supportOk:'+j,ab(+j)+'팀 최대 5점 적용'))
 case 'supportOk':dlg.close();return action('support',{team:+j})
 case 'team':case 'qa':tab=a;break
 case 'main':tab='';break
 case 'browse':tab='search';break
 case 'choice':drafts[draftKey()+'pick']=+j;break
 case 'edit':edit=true;if(v.kind==='poll')drafts[draftKey()+'pick']=v.own?.pick;break
 case 'rename':return boxes('닉네임 변경',`<form data-submit="rename"><input name="name" aria-label="닉네임" value="${e(v.me)}" maxlength="12" required><button class="primary">변경하기</button></form>`)
 case 'ask':if(await action('ask',{value:val('ask')},'질문을 보냈습니다.'))drafts.ask='';break
 case 'like':return action('like',{key:j})
 case 'hint':return boxes('우리 팀 힌트를 열까요?',cta('confirmHint','최대 '+v.hintCost+'점으로 변경하고 열기'))
 case 'confirmHint':dlg.close();return action('hint',{level:v.level+1})
 case 'code':
  if(!/^\d{7}$/.test(val('code')))return toast('카드 번호를 순서대로 일곱 자리 입력해 주세요.')
  return action('code',{code:val('code')})
 case 'answer':{
  if((['vote','poll'].includes(v.kind)||v.kind==='who'&&v.opts)&&!Number.isInteger(val('pick')))return toast('먼저 하나를 선택해 주세요.')
  const value=v.kind==='who'?v.opts?ab(val('pick')):v.people[+val('who')-1]:val('value')
  if(await action('answer',{pick:val('pick'),value,name:val('name'),common:val('common')},'제출 완료'))edit=false
  break
 }
 }
 render();if(['qa','main','team','browse'].includes(a))arrive($('.mBody'),12);if(a!=='choice'&&$('.mBody'))$('.mBody').scrollTop=0
}
document.addEventListener('input',ev=>{
 const input=ev.target,n=input.dataset.field
 if(input.closest('form[data-submit]'))input.setAttribute('data-modified','1')
 if(n==='breakMinutes'){breakDraft[input.dataset.rest]=input.value;return}
 if(n==='code')input.value=input.value.replace(/\D/g,'').slice(0,7)
 if(n)drafts[n==='ask'?'ask':draftKey()+n]=input.type==='checkbox'?input.checked:input.value
 if(input.id==='search'||input.id==='filter'){
  query=$('#search').value;filter=+$('#filter').value-1;$('#hits').innerHTML=hits()
 }
})
document.addEventListener('submit',async ev=>{
 const act=ev.target.dataset.submit;if(!act)return
 ev.preventDefault()
 const data=Object.fromEntries(new FormData(ev.target))
 if(act==='rename'){
  try{await post('/session',{name:data.name});dlg.close();toast('닉네임을 변경했습니다.')}
  catch(err){let note=$('#renameError');if(!note){note=document.createElement('p');note.id='renameError';note.className='joinError';ev.target.append(note)}note.textContent=err.message}
  return
 }
 data.team=+data.team
 if(act==='correct'){data.q=+data.q-1;data.points=+data.points}
 if(await action(act,data,'저장했습니다.'))dlg.close()
})
document.addEventListener('change',async ev=>{
 const el=ev.target
 if(el.id==='guest'){guest=+el.value;render()}
 if(el.id==='step')await previewAt(preview?.n??v.n,+el.value)
 if(el.id==='address'){await action('address',{index:+el.value});show('links')}
})
document.addEventListener('toggle',ev=>{
 const name=ev.target.dataset?.project
 if(name){if(ev.target.open)expanded.add(name);else expanded.delete(name)}
},true)
document.addEventListener('click',ev=>{
 const question=ev.target.closest('[data-question-id]')
 if(question&&role!=='M'&&!preview&&!question.closest('.coming')&&v.id==='T17'){
  if(dlg.open)dlg.close()
  return action('focusQuestion',{key:question.dataset.questionId})
 }
 const director=ev.target.closest('.monitor.choosing [data-option]')
 if(director&&role==='H'&&!preview&&v.waiting)return action('directorChoice',{pick:+director.dataset.option})
 const letter=ev.target.closest('.monitor [data-letter]')
 if(letter&&role==='H'&&!preview&&v.kind==='gratitude')return action('feature',{index:Number(letter.dataset.letter)})
 const demo=ev.target.closest('[data-report-next]')
 if(demo){
  if(demo.disabled||pending)return
  if(role==='H'&&demo.closest('.monitor')){
   const moveReport=preview?previewAt(preview.n,preview.step+1):advance()
   return moveReport?.catch(err=>toast(err.message))
  }
  if(role==='S')return slide(1).catch(err=>toast(err.message))
  return
 }
 const el=ev.target.closest('[data-act]');if(el)dispatch(el.dataset.act).catch(err=>toast(err.message))
})
dlg.addEventListener('close',()=>{panel=''})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'&&ev.target.id==='breakMinutes'){
  ev.preventDefault();if(!ev.repeat)dispatch($('[data-act="breakSet"]')?'breakSet':'advance').catch(err=>toast(err.message));return
 }
 if(ev.key==='Enter'&&ev.target.id==='teamCode'&&$('[data-act="code"]')){ev.preventDefault();return dispatch('code')}
 if(ev.target.matches('input,textarea,select')||dlg.open||!v)return
 if(role!=='M'&&!preview&&!v.bonus&&v.id==='T17'&&['ArrowUp','ArrowDown','PageUp','PageDown'].includes(ev.key)){
  ev.preventDefault();ev.stopPropagation()
  if(!ev.repeat)questionStep(ev.key.endsWith('Down')?1:-1)
  return
 }
 if(practice&&role==='H'&&['ArrowLeft','ArrowRight'].includes(ev.key)&&!ev.repeat){ev.preventDefault();return advance(ev.key==='ArrowRight'?1:-1)}
 if(role==='H'&&['ArrowLeft','ArrowRight'].includes(ev.key)&&(!v.open||v.kind==='buzz')){
  const dir=ev.key==='ArrowRight'?1:-1
  if(v.buzzTeam!=null||dir===1&&v.kind!=='buzz'&&(v.id.startsWith('P')||v.canCollect))return
  advance(dir)
 }
 if(ev.key==='f'&&role!=='M')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
})
// Navigation lives outside the stage so live updates cannot replace a button mid-click.
let slideBar,slideTimer,confirmStep
function resetSlides(){
 clearTimeout(slideTimer);confirmStep=null
 if(!slideBar)return
 slideBar.classList.remove('visible','confirming')
 if(slideBar.contains(document.activeElement))document.activeElement.blur()
}
function updateSlideButtons(){
 if(!slideBar||!v?.nav)return
 for(const button of slideBar.querySelectorAll('[data-slide]')){
  const dir=+button.dataset.slide
  button.disabled=v.paused||v.buzzTeam!=null||v.nav[dir>0?'forward':'back']===null
 }
}
function showSlides(){
 if(!v?.nav||v.bonus||v.paused||!slideBar)return
 slideBar.classList.add('visible')
 clearTimeout(slideTimer);slideTimer=setTimeout(resetSlides,confirmStep?8500:2600)
}
async function slide(dir){
 if(!v?.nav||v.bonus||pending?.epoch===v.epoch||!online)return
 if(v.mixMs&&dir>0)return
 if(v.waiting&&dir>0)return toast('진행자가 상무님의 답을 선택하면 결과가 공개됩니다.')
 if(v.paused)return toast('일시정지를 해제한 뒤 이동해 주세요.')
 if(v.buzzTeam!=null)return toast('팀의 답변이 끝나면 이동할 수 있어요.')
 const prompt=v.nav[dir>0?'forward':'back']
 if(prompt===null)return toast(dir>0?'마지막 화면입니다.':'첫 화면입니다.')
 if(confirmStep&&confirmStep.dir!==dir){resetSlides();return}
 const confirmed=confirmStep?.epoch===v.epoch&&confirmStep.dir===dir
 if(prompt&&!confirmed){
  confirmStep={dir,epoch:v.epoch}
  slideBar.querySelector('strong').textContent=prompt
  slideBar.querySelector('[data-accept]').textContent=dir>0?'다음으로 →':'← 이전으로'
  slideBar.classList.add('confirming')
  showSlides()
  return
 }
 resetSlides()
 await action('slide',{dir,confirm:!!confirmed})
}
function setupScreen(){
 slideBar=document.createElement('nav')
 slideBar.id='slideBar';slideBar.setAttribute('aria-label','발표 화면 이동')
 slideBar.innerHTML=`<div class="slideControls">
  <button data-slide="-1" title="이전 단계 (← / Page Up)">${icon('back',21)} 이전</button>
  <button data-full aria-label="전체 화면" title="전체 화면 (F)">${icon('full',19)}</button>
  <button data-slide="1" title="다음 단계 (→ / Page Down)">다음 ${icon('next',21)}</button></div>
  <div class="slideCheck"><strong role="status"></strong><button data-cancel>취소</button><button data-accept></button></div>`
 document.body.append(slideBar)
 const full=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 slideBar.addEventListener('click',ev=>{
  const button=ev.target.closest('button')
  if(!button)return
  if(button.hasAttribute('data-cancel'))resetSlides()
  else if(button.hasAttribute('data-full'))full()
  else if(button.hasAttribute('data-accept')&&confirmStep)slide(confirmStep.dir)
  else if(button.dataset.slide)slide(+button.dataset.slide)
 })
 slideBar.addEventListener('focusin',showSlides)
 window.addEventListener('pointermove',showSlides,{passive:true})
 app.addEventListener('pointerdown',()=>confirmStep?resetSlides():showSlides())
 app.addEventListener('dblclick',ev=>{if(!ev.target.closest('.questionWall'))full()})
 const forward=['ArrowRight','ArrowDown','PageDown',' ','Enter']
 const back=['ArrowLeft','ArrowUp','PageUp','Backspace']
 window.addEventListener('keydown',ev=>{
  if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.isComposing||dlg.open)return
  if(ev.key==='Escape'){resetSlides();return}
  if(!forward.includes(ev.key)&&!back.includes(ev.key))return
  if((ev.key===' '||ev.key==='Enter')&&ev.target.matches('button'))return
  ev.preventDefault()
  if(!ev.repeat)slide(back.includes(ev.key)||ev.key===' '&&ev.shiftKey?-1:1)
 })
}
if(role==='S')setupScreen()
init()
