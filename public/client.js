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
document.body.className='live-'+role
document.title=(practice?'연습 · ':'')+({H:'진행자',S:'공용 화면',M:'참여하기'})[role]+' · 2026 Workshop'
let v,src,pending=false,online=false,tab='',panel='',preview=null,offset=0,edit=false,query='',filter=-1,toastTimer
const drafts={},e=esc,ab=n=>'ABCDEF'[n],teamsMap=fn=>[0,1,2].map(fn).join('')
const b=(a,t,style='secondary')=>btn(a,t,style),cta=(a,t)=>b(a,t,'primary')
const stage=(html,k=1)=>`<div class="screen" style="transform:scale(${k})">${html}</div>`
function toast(msg){
 const el=$('#toast');el.textContent=msg;el.classList.add('show')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000)
}
function fit(){
 if($('#surface'))$('#surface').style.transform=`translate(-50%,-50%) scale(${Math.min(innerWidth/1600,innerHeight/900)})`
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
 for(const c of all('[data-start]'))if(c.textContent!==countdown)c.textContent=countdown
 for(const c of all('[data-clock]')){
  const value=c.closest('.coming')?'':pad(Math.floor(left/60))+':'+pad(left%60)
  if(value!==c.textContent){c.textContent=value;c.classList.toggle('urgent',left<=10&&left>0)}
 }
 for(let c of all('[data-buzz]'))c.textContent=Math.max(0,Math.ceil((v.buzzUntil-n)/1000))+'초'
 if(v.retry&&v.retry<=n){v.retry=0;if(role==='M')render()}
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
 src.onmessage=event=>receive(JSON.parse(event.data))
 src.onerror=()=>{online=false;$('#connection').hidden=false;if(src.readyState===EventSource.CLOSED)setTimeout(init,2000)}
}
function receive(next){
  const changed=v?.epoch!==next.epoch
  if(role==='S'&&(changed||next.paused!==v?.paused||next.open!==v?.open))resetSlides()
  if(changed){
   $('#toast').classList.remove('show')
   if(practice&&role==='M'&&(next.id==='IN'||(next.open&&!next.submitted)))for(const key of Object.keys(drafts)){
    if(next.id==='IN'||key.startsWith(next.id+'-'+next.step))delete drafts[key]
   }
   preview=null;edit=false;filter=-1;query=''
   if(tab!=='qa'||!next.qa)tab=''
   if(panel!=='roster'){dlg.close();panel=''}
  }
  online=true;$('#connection').hidden=true
  const update=changed||next.paused!==v?.paused
  const stable=!update&&next.html===v?.html
  const writing=!changed&&role==='M'&&document.activeElement?.matches('.mBody input,.mBody textarea')&&v.open===next.open&&v.paused===next.paused&&v.rep===next.rep&&v.submitted===next.submitted&&!next.solved&&next.retry===v.retry&&v.phase===next.phase
  v=next;offset=v.now-Date.now()
  if(role==='S'&&stable)clocks()
  else if(!writing)render(update)
  else if(!stable){
   const before=new Set(all('[data-message]').map(n=>n.dataset.message))
   if($('.mirror .screen'))$('.mirror .screen').innerHTML=v.html
   if($('.replies'))$('.replies').innerHTML=messageList()
   animateReplies(before);clocks()
  }
  if(role==='S')updateSlideButtons()
}
function login(){
 app.innerHTML=`<form id="join"><div class="brand"><i></i>Air<span>2026 Workshop</span></div><img src="/assets/cover.png" alt="2026 Workshop"><h1>워크샵 입장</h1><p>오늘 함께 사용할 닉네임을 입력해 주세요.</p>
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
  await post('/session',{key:location.hash.slice(1)})
  history.replaceState(null,'',location.pathname+(practice?location.search:''));connect()
 }catch(err){
  if(role==='M'&&!practice)login()
  else app.innerHTML=`<div class="connecting">${role==='S'?'진행자 화면에서 공용 화면 링크를 다시 열어 주세요.':'행사 서버를 실행한 노트북의 localhost 주소에서 열어 주세요.'}</div>`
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
function speaker(data){
 const {script,privateNote,previewDraw}=data
 return `<div class="spoken">${script.say.split('\n').map(t=>'<p>'+e(t)+'</p>').join('')}</div>
  ${privateNote?'<div class="hostOnly"><b>진행자용 정답</b>'+e(privateNote)+'</div>':''}
  <div class="cue"><b>진행 메모</b>${e(script.cue)}</div>
  ${previewDraw||''}${script.extra?'<div class="follow"><b>이어 할 말</b><p>'+e(script.extra)+'</p></div>':''}`
}
function practiceTools(){
 const fill=v.kind==='buzz'?'버저 누르기':v.kind==='letter'?'한 줄 열기':v.kind==='clue'?'세 팀 풀이':v.kind==='qa'?'질문 채우기':v.kind==='seat'?'전원 착석':['who','team','draw'].includes(v.kind)?'3팀 제출':'21명 제출'
 return `<div class="hHead simTools"><strong>Air <span>발표 연습</span></strong><small>가상 21명 · 본행사와 분리</small>
 ${cta('words','한 단어 연습')}${btn('auto',icon(v.auto?'pause':'play')+' 자동 참여 '+(v.auto?'켜짐':'꺼짐'),v.auto?'autoOn':'secondary')}
 ${(v.open||v.kind==='qa')&&!v.complete&&!v.buzzUntil&&!v.paused?b('fill',fill):''}${v.repeat?b('replay','다시 연습'):''}
 ${b('reset','처음부터')}${b('pause',icon(v.paused?'play':'pause')+(v.paused?' 재개':' 일시정지'))}
 ${openPractice('/screen','연습 스크린')}</div>`
}
function side(playlist){
 if(!practice)return '<h3>진행 순서</h3><div class="playlist">'+playlist+'</div>'
 const tabs='<div class="practiceTabs">'+btn('phone','참여 화면',phoneMode?'selected':'')+btn('list','진행 순서',!phoneMode?'selected':'')+'</div>'
 if(!phoneMode)return tabs+'<div class="playlist">'+playlist+'</div>'
 return tabs+`<div class="seatPick"><select aria-label="가상 참여자" id="guest">${options(v.roster.map(p=>ab(p.team)+'팀 · '+p.name+(v.rep[p.team]===p.id?' (대표)':'')),guest)}</select>${openPractice('/m?seat='+guest,'크게 보기')}</div><div class="guestSlot"></div>`
}
function host(){
 const {id,index,n,step,kind}=v,i=preview?.n??n,peek=index[i],info=index[n],ns=info.steps[step+1]||index[n+1]?.name
 const advancing=preview?'선택한 장으로 이동':kind==='buzz'&&v.published?'정답 공개':id==='T20'&&step===1?'2부 시작':step<info.steps.length-1?info.steps[step+1]:ns?'다음 장':'종료됨'
 const playlist=index.map((s,j)=>btn('pick:'+j,`<b>${s.id}</b><span>${e(s.name)}</span>`,(j===i?'now':j===n?'live':'')+(s.chapter?' chapterLink':''))).join('')
 let controls=''
 if(v.canCollect&&!v.published){
  if(!v.open)controls=b('toggle','다시 열기')
  if(v.open&&kind==='clue'&&v.phase<4)controls+=b('unlock',['정답 접수','1차 힌트','2차 힌트','지원 허용'][v.phase])
  if(v.open)controls+=b('extend','+30초')
 }
 if(kind==='buzz')controls+=cta('yes','정답')+b('no','오답')
 else if(kind==='clue'||kind==='seat')controls+=b('roster','팀별 현황')
 else if(v.canCollect||v.answers.length)controls+=b('responses','응답 보기')
 else if(id==='IN')controls+=b('roster','입장 현황')+cta('start','1부 시작')
 if(id!=='P13'&&!practice)controls+=b('qr',v.handout?'QR 닫기':'입장 QR')
 const text=preview||v
 const stat=v.complete?(v.answers.length===21?'21 / 21명 제출 완료':'3 / 3팀 제출 완료'):v.buzz?e(v.buzz):kind==='clue'?v.solved.filter(Boolean).length+' / 3팀 완료':v.canCollect||v.answers.length?'제출 '+v.answers.length+' / '+(['P02','P03','P07'].includes(id)?'3팀':'21명'):'접속 '+v.online+' / 21명'
 const header=`<div class="hHead"><strong>Air　<span>진행자 콘솔</span></strong><span>${e(v.mode)}　·　${v.part}</span><span class="${v.screens?'online':'off'}">공용 화면 ${v.screens?v.screens+'대 연결':'대기 중'}</span>${openPractice('','발표 연습','practiceLink')}${btn('roster',icon('team')+'　'+v.online+' / 21명')}${b('pause',icon(v.paused?'play':'pause')+(v.paused?' 재개':' 일시정지'))}</div>
 `
 return `<div class="desk ${practice?'sim':''}">${practice?practiceTools():header}
 <div class="hCenter"><aside>${side(playlist)}</aside>
 <div class="hMain"><div class="hint"><strong>${preview?'미리보기':practice?'연습 화면':'공용 화면'}</strong><span>${peek.id}　${e(peek.name)}</span><b>${(preview?.step??step)+1} / ${peek.steps.length}</b></div>
 <div class="monitor">${stage(preview?preview.html:v.html,.49)}</div>
 <div class="hActions">${b(preview?'cancel':'prev',preview?'미리보기 닫기':icon('back')+' 이전')}
 <select id="step" aria-label="세부 단계">${options(peek.steps,preview?.step??step)}</select>${b('nextScene','다음 장 미리보기')}${cta(!preview&&v.open&&v.canCollect?'toggle':'advance',e(advancing)+' '+icon('next'))}</div>
 <div class="hStatus"><div class="hStat"><b>${v.paused?'일시정지':v.open?'참여 중':v.published?'발표 완료':v.canCollect?'마감':'진행 중'}　${e(v.title)}</b><span>${v.until||v.left?'<span data-clock></span>':''}　${stat}</span></div><div class="hOps">${controls}</div></div></div>
 <div class="right"><div class="notepad"><h3>${preview?'미리보기 · ':''}발표 대본　${e(text.time)}</h3>${speaker(text)}</div>
 <div class="coming">${!preview&&v.next?'<div>'+stage(v.next,.1125)+'</div>':''}<div><small>다음 순서</small><strong>${e(text.script.next||'마지막 장면')}</strong></div></div>
 <div class="shortcuts">${b('notes','대본 크게 보기')+(practice?b('list','진행 순서'):b('links','화면 연결'))}</div></div></div>
 <div class="hFoot">${(practice?btn('list',icon('H')+' 장면 선택'):btn('links',icon('S')+' 공용·참여'))+btn('questions','질문함　'+v.questions.filter(q=>['approved','pending'].includes(q.status)).length)+btn('responses','응답함　'+v.answers.length)+btn('scores','점수표')+btn('roster','참석자·팀 관리')+btn('logs','변경 내역')}<span>${id}　·　${e(v.title)}</span></div></div>`
}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const ease='cubic-bezier(.2,.8,.22,1)'
function arrive(node,distance=24,delay=0,duration=470){
 if(!node||reduced())return
 node.animate([{opacity:0,translate:'0 '+distance+'px'},{opacity:1,translate:'0 0'}],{duration,delay,easing:ease,fill:'backwards'})
}
function reveal(){
 for(const scene of all('.live-S #surface > .screen,.monitor .screen,.mirror .screen')){
  arrive(scene.firstElementChild,18,0,380)
  const items=scene.querySelectorAll('.copy,.hero .obj,.options>div,.rows>div,.catalog>div,.growth>div,.learn>div,.cases>div,.podium>div,.bars>div,.cast>span,.slots>div,.ab>span,.storyNote,.liveCloud>b,.yearLead,.chapterNo,.chapter h1,.chapter p,.chapterArt')
  items.forEach((node,i)=>arrive(node,30,50+Math.min(700,i*54)))
  if(!reduced()){
   scene.querySelectorAll('.monthly i,.bars i').forEach((el,i)=>{
    el.animate([{transform:el.closest('.monthly')?'scaleY(0)':'scaleX(0)'},{transform:'none'}],{duration:650,delay:70+i*40,fill:'backwards',easing:ease})
   })
   scene.querySelectorAll('.growth .ball,.dist .ball').forEach((el,i)=>el.animate([{scale:0},{scale:1.15,offset:.75},{scale:1}],{duration:360,delay:90+9*i,fill:'backwards',easing:ease}))
   for(const el of scene.querySelectorAll('.growth .num,.activity .num,.learn .num')){
    const node=el.firstChild,end=Number(node.nodeValue),start=performance.now()
    if(!Number.isFinite(end))continue
    const frame=now=>{
     if(!el.isConnected)return
     const f=Math.min(1,Math.max(0,(now-start)/850))
     node.nodeValue=String(Math.round(end*(1-(1-f)**3)))
     if(f<1)requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
   }
  }
 }
 arrive($('.mBody'),15,0,320)
}
function visibleRows(box){
 const n=Number(box.dataset.cycle),rows=Array.from(box.children)
 rows.forEach((row,i)=>row.hidden=i<rows.length-n)
}
function cycleResults(){
 for(const box of all('[data-cycle]')){
  if(box.children.length<=Number(box.dataset.cycle)||!box.offsetWidth)continue
  box.append(box.firstElementChild)
  visibleRows(box)
  arrive(box.lastElementChild,24)
  if(!reduced())for(const row of box.querySelectorAll('.bubble:not([hidden]):not(:last-child)')){
   row.animate([{translate:'0 117px'},{translate:'0 0'}],{duration:410,easing:ease})
  }
 }
}
setInterval(cycleResults,4700)
// Only new messages move. A presence update must never replay a slide or interrupt typing.
function animateReplies(before){
 all('[data-cycle]').forEach(visibleRows)
 const fresh=all('[data-message]').filter(n=>!n.hidden&&!before.has(n.dataset.message))
 if(!fresh.length)return
 fresh.forEach((n,i)=>arrive(n,38,Math.min(i*60,420),520))
 for(const n of all('.chatStream .bubble:not([hidden])')){
  if(!reduced()&&before.has(n.dataset.message))n.animate([{translate:'0 117px'},{translate:'0 0'}],{duration:430,easing:ease})
 }
}
function render(changed=false){
 const a=document.activeElement,f=a?.dataset.field,pos=f?[a.selectionStart,a.selectionEnd]:null
 const before=new Set(changed?[]:all('[data-message]').map(n=>n.dataset.message))
 const scroll=$('.mBody')?.scrollTop||0,sy=$('.playlist')?.scrollTop,ny=$('.notepad')?.scrollTop
 const oldFrame=!changed&&$('.monitor .screen,.mirror .screen')
 const nextContent=role==='H'&&preview?preview.html:v.html
 const keep=oldFrame&&oldFrame.stageHTML===nextContent
 app.innerHTML=role==='M'?mobile():`<div id="surface">${role==='H'?host():stage(v.html)}</div>`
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
 if(panel&&dlg.open&&['questions','responses','logs','roster','scores'].includes(panel)&&!a?.matches('input,textarea,select')&&!dlg.querySelector('[data-modified]'))show(panel)
 fit();clocks();animateReplies(before)
 if(changed)reveal()
}
function boxes(head,content){
 dlg.innerHTML=`<div class="dialogtop"><h2>${head}</h2>${btn('dismiss',icon('close'),'tool','닫기')}</div><div class="sheetbody">${content}</div>`
 if(!dlg.open)dlg.showModal()
}
const input=(n,p,limit=65)=>`<input name="${n}" placeholder="${p}" aria-label="${p}" maxlength="${limit}" required>`
function show(which){
 panel=which
 const rows=v.roster
 switch(which){
 case 'links':return boxes('화면 연결',`<a class="primary" href="/screen" target="_blank" rel="noopener">이 노트북에서 공용 화면 열기 ↗</a><p>공용 화면에서는 ← → 또는 Page Up·Page Down으로 진행하세요. 마우스를 움직이면 이전·다음 버튼도 보입니다.</p><p>같은 Wi-Fi에서 PC나 휴대폰으로 아래 주소를 열거나 QR을 스캔하세요.</p>
  <select aria-label="참여 접속 주소" id="address">${options(v.urls,v.slot)}</select>
  ${v.qr}<a href="/m" target="_blank" rel="noopener">이 노트북에서 참여 화면 열기 ↗</a>
  ${b('qr',v.handout?'입장 QR 닫기':'공용 화면에 QR 표시')+b('remote','외부 공용 화면 링크 복사')}<small>이 링크를 열면 발표를 넘길 수 있어요. 발표용 기기에만 전달하세요.</small>`)
 case 'roster':return boxes('참석자·팀 관리',`<p>닉네임을 입력한 순서대로 빈자리가 배정됩니다. 같은 브라우저에서 다시 열면 원래 자리로 돌아옵니다.</p>${teamsMap(t=>`<section><h3>${ab(t)}팀 · ${e(v.teams[t])}　${rows.filter(p=>p.team===t&&p.online).length}/7명 연결</h3>
  ${rows.filter(p=>p.team===t).map(p=>`<div class="person"><span>${p.online?'●':'○'} ${e(p.name||'참여자 '+(p.id+1))} ${p.ready?'✓':''}</span><small>${p.online?'접속 중':p.name?'미접속':'빈자리'}</small>${btn('rep:'+p.id,v.rep[t]===p.id?'대표 ✓':'대표 지정','tool')}</div>`).join('')}
  <small>${v.solved[t]?'복구 완료':'현재 최대 '+[14,11,8,5][v.support[t]]+'점'}</small>
  ${v.id==='P08'&&v.phase===4&&v.open&&!v.solved[t]?b('support:'+t,'매니저 지원 · 5점 적용'):''}
  <form data-submit="moment"><input type="hidden" name="team" value="${t}">${input('value','이 팀의 기억에 남는 순간')}<button class="secondary">한마디 기록</button></form></section>`)}`)
 case 'questions':return boxes('질문함',v.questions.slice().sort((a,b)=>b.likes.length-a.likes.length).map(q=>section(e(q.text),`<p>${({pending:'검토 대기',approved:'공개 중',hidden:'보류',done:'답변 완료',follow:'추가 확인'})[q.status]} · 공감 ${q.likes.length}</p><div class="buttons">${[['approved','공개'],['hidden','보류'],...(v.id==='T19'&&v.step<3?[['show','현재 질문 발표'],['done','답변 완료'],['follow','추가 확인']]:[])].map(([ac,l])=>b('mod:'+q.id+':'+ac,l)).join('')}</div>`)).join('')||'접수된 질문이 없습니다.')
 case 'responses':return boxes('응답함 · '+v.answers.length+'건',v.answers.map(r=>section(e(r.value),`<p>${r.project?e(r.project)+' · ':''}${e(r.memo||'')}${r.kind==='share'?' '+['진행자만 확인','1부 공개','2부 공개 가능'][r.scope]+(r.credit?' · 이름 허용':'')+(r.contact?' · 연락 허용':''):''}</p>`)).join('')||'이 장면의 제출 내역이 없습니다.')
 case 'scores':return boxes('점수표',`<small>인물 퀴즈 · 상무님의 선택 · 프로젝트 · 단서 추리</small>${v.board.map(r=>section(e(r.name)+' · '+r.total+'점',r.points.join('　+　'))).join('')}<details><summary>문제별 내역과 정정</summary>${Object.entries(v.scores).map(([key,row])=>'<p>'+key.split('-')[0]+' '+(+key.split('-')[1]+1)+'번　'+row.join(' / ')+'</p>').join('')}<form data-submit="correct"><select name="id"><option>P03</option><option>P04</option><option>P05</option><option>P08</option></select><select name="team">${options(v.teams,0)}</select>${input('q','문제 번호')+input('points','수정 점수')+input('reason','정정 사유')}<button class="primary">점수 정정</button></form></details>`)
 case 'logs':return boxes('변경 내역',v.logs.map(l=>`<p>${new Date(l.time).toLocaleTimeString('ko-KR')}　${e(l.msg)}</p>`).join('')||'아직 기록이 없습니다.')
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
const tick=(n,head)=>`<label class="tick"><input type="checkbox" data-field="${n}" ${val(n)?'checked':''}>${head}</label>`
const picker=choices=>`<div class="picks">${choices.map((t,i)=>b('choice:'+i,'<b>'+ab(i)+'</b>'+e(t),val('pick')===i?'picked':'')).join('')}</div>`
const details=d=>Array.isArray(d)?d.map(a=>Array.isArray(a)?`<div class="mrow ${a[1].length>15?'long':''}"><b>${e(a[0])}</b><span>${e(a[1])}</span></div>`:`<p>${e(a)}</p>`).join(''):d?'<p>'+e(d)+'</p>':''
function hits(){
 return v.groups.map((g,i)=>filter!==-1&&filter!==i?'':g.filter(r=>r.join(' ').toLowerCase().includes(query.toLowerCase())).map(([n,d])=>section(e(n),e(d))).join('')).join('')||'검색 결과가 없습니다.'
}
const members=()=>details(v.members.map(o=>[o.name,(o.rep?'대표':'팀원')+(o.ready?' · 착석':'')]))
const qs=()=>`<h2>질문과 공감</h2><p>이름 없이 표시됩니다.</p>${field('ask','궁금한 점을 남겨 주세요.',180,true)}${cta('ask','질문 남기기')}${v.questions.map(q=>section(e(q.text),q.status==='approved'?b('like:'+q.id,icon('heart')+' 공감 '+q.count+(q.liked?' ✓':'')):({pending:'검토 중',hidden:'보류',follow:'추가 확인',done:'답변 완료'})[q.status])).join('')}`
function panelMobile(){
 const k=v.kind,title=`<h2>${e(v.heading)}</h2>`,text=details(v.detail),send=cta('answer','제출하기')
 const normal=title+art(v.art)+text
 if(v.paused)return '<h2>잠시 후 이어집니다.</h2>'+art(0)
 if(tab==='qa')return qs()
 if(tab==='team'&&v.members)return '<h2>'+e(v.teamName)+'</h2>'+members()
 if(tab==='search'&&v.groups)return `<h2>프로젝트 61개</h2><input id="search" value="${e(query)}" placeholder="프로젝트 검색"><select id="filter" aria-label="영역">${options(['전체 영역',...v.parts],filter+1)}</select><div id="hits">${hits()}</div>`
 if(k==='entry')return `<div class="mCover"><img class="poster" src="/assets/cover.png" alt="2026 Workshop"></div><h2>${e(v.me)}님, 반갑습니다.</h2><div class="entryTime">12월 22일 오후 2시 시작까지<strong data-start></strong></div>${practice?'':b('rename','닉네임 변경')}`
 if(k==='browse')return title+cta('browse','전체 61개 둘러보기')+text
 if(k==='qa')return normal
 if(k==='seat')return title+members()+(v.ready?'<p>착석 완료 ✓</p>':cta('seat','착석 완료'))
 if(k==='letter')return title+art(3,190)+'<div class="lines">'+v.detail.map(e).join('<br>')+'</div>'+(v.canSend?cta('letter','우리 팀 문장 열기'):v.step<3?'<p>'+ab(v.step)+'팀 차례입니다.</p>':'')
 if(k==='clue'||k==='solution'){
  const [name,n,hint]=v.card
  const ready=v.phase>0&&v.rep&&v.open&&!v.solved
  return `<div class="myClue"><small>나만 보는 단서</small><strong>${e(name)}　${n}</strong><p>${e(hint)}</p></div>`
   +v.hints.map((h,i)=>section('힌트 '+(i+1),e(h))).join('')
   +(v.solution?section('우리 팀 정답',v.solution.map(e).join('<br>')):v.solved?'<h2>복구 완료</h2>':ready?(v.retry>Date.now()+offset?'<p>암호를 다시 확인해 주세요. 15초 뒤에 다시 시도할 수 있어요.</p>':field('code','일곱 자리 암호',7)+cta('code','암호 제출'))+(v.hintCost?b('hint','힌트 요청'):''):'<p>단서를 말로 공유하고 대표가 암호를 제출합니다.</p>')
 }
 if(k==='buzz')return title+art(v.art,195)+text+'<h3>'+e(v.buzz)+(v.buzzUntil?' <span data-buzz></span>':'')+'</h3>'+(v.canSend?btn('buzz','버저 누르기','buzzer'):'')
 if(v.messages&&v.result)return title+'<p>'+v.messages.length+'명 참여</p>'
 if(k==='word'&&v.submitted&&!edit)return title+section('제출 완료',e(v.me))+(v.open?b('edit','내 답 수정'):'')
 if(['vote','who','word','draw','team','poll','react','share'].includes(k)){
  if(!v.open||v.submitted&&!edit)return title+section(v.submitted?'제출 완료':'마감되었습니다.',e(v.own?.value||(!v.open?'응답을 마감했습니다.':'우리 팀 제출 완료')))+(v.open&&v.id[0]==='T'?b('edit','내 답 수정'):'')
  if(!v.canSend)return normal+'<p>대표가 팀 답안을 제출합니다.</p>'
  const projects=['선택해 주세요',...(v.groups?.flat().map(r=>r[0])||[])]
  switch(k){
  case 'vote':return title+'<div class="mAB"></div>'+picker(v.detail)+cta('answer','내 선택 제출')+'<p>상무님이 고르셨을 답을 예상해 주세요.</p>'
  case 'poll':return title+picker(v.detail)+field('memo',v.prompt+' (선택)',80,true)+'<small>한 줄 의견은 투표 결과와 함께 공개돼요.</small>'+send
  case 'word':return title+field('value','한 단어 입력',14)+text+cta('answer','한 단어 남기기')
  case 'react':return title+text+select('one',projects,'오늘 처음 알았어요')+select('two',projects,'우리도 해봤어요')+send
  case 'share':return title+text+select('project',projects,'참여 업무')+field('value','나누고 싶은 경험',65,true)+'<p>경험은 닉네임과 함께 공개돼요.</p>'+tick('encore','2부 프로젝트 퀴즈에서도 소개해 주세요.')+send
  case 'team':return normal+field('common','일곱 명의 공통점',55)+field('name','우리 팀 이름',10)+send
  case 'draw':return normal+field('value','도움이 된 질문',65,true)+send
  case 'who':return title+(v.opts?picker(v.opts):select('who',['이름을 선택하세요',...v.people],'정답'))+cta('answer','팀 답안 제출')
  }
 }
 return normal+(v.draw||'')+(v.points!=null?section('우리 팀 획득 점수',v.points+'점'):'')+(v.sub?'<p>'+e(v.sub)+'</p>':'')+(v.links?'<details><summary>참고 자료</summary>'+v.links.map(([t,u])=>'<a rel="noopener" target="_blank" href="'+e(u)+'">'+e(t)+' ↗</a>').join('　')+'</details>':'')
}
function messageList(){
 return (v.messages||[]).map(m=>`<div class="${v.result?'reply':'respondent'}" data-message="${e(m.key)}">${e(m.nick??m.value)}</div>`).join('')
}
function mobile(){
 const back=tab?btn('main',icon('back',17)+' 돌아가기','headAction'):''
 const shortcut=tab?back:v.qa?btn('qa',icon('heart',17)+' 질문·공감','headAction'):v.members&&!v.finish&&v.id!=='P13'?btn('team',icon('team',17)+' 내 팀','headAction'):''
 const timer=v.until||v.left?'<span data-clock></span>':e(v.idx||'')
 const live=`<div class="mirror fit" aria-hidden="true">${stage(v.html)}</div>`
 const complete=v.complete&&!tab&&!v.paused?'<p class="allDone" role="status">'+(v.kind==='team'||v.kind==='who'||v.kind==='draw'?'세 팀 모두':'21명 모두')+' 제출했어요. 마감 후 결과가 공개돼요.</p>':''
 const messages=v.messages&&tab===''&&!v.paused?`<div class="replies" aria-live="polite">${messageList()}</div>`:''
 return `<div class="phone"><header class="mTop"><strong>${e(v.teamName||'2026 Workshop')}</strong><span>${e(v.me)}${v.teamName?(v.rep?' · 대표':' · 팀원'):''}</span><small>연결됨</small>${shortcut}</header>
 <div class="participant">${live}<div class="mBody"><div class="eyebrow">${e(v.name)}<b>${timer}</b></div>${panelMobile()}${complete}${messages}</div></div></div>`
}
async function previewAt(n,step){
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
function move(n,step){
 if(!v.index[n]?.steps[step])return
 if(v.n===n&&v.step===step)return
 const fields={id:v.index[n].id,step}
 if(v.open&&v.canCollect){panel='confirm';boxes('현재 응답을 마감할까요?',b('dismiss','계속 수집')+cta('confirm:'+n+':'+step,'마감 후 이동'));return}
 return action('move',fields)
}
function advance(dir=1){
 if(preview)return move(preview.n,preview.step)
 if(dir===1&&v.kind==='buzz'&&v.published)return move(v.n,Math.floor(v.step/4)*4+3)
 const i=v.step+dir
 if(i<0)return move(v.n-1,(v.index[v.n-1]?.steps.length||1)-1)
 return i>=v.index[v.n].steps.length?move(v.n+1,0):move(v.n,i)
}
async function dispatch(cmd){
 const [a,j,k]=cmd.split(':')
 if(['questions','roster','logs','links','notes','scores','responses'].includes(a))return show(a)
 switch(a){
 case 'dismiss':dlg.close();return
 case 'phone':case 'list':phoneMode=a==='phone';break
 case 'reset':return boxes('연습을 처음부터 시작할까요?', '<p>가상 응답과 점수만 지우고 표지로 돌아갑니다.</p>'+b('dismiss','취소')+cta('practiceReset','연습 초기화'))
 case 'practiceReset':dlg.close();return action('reset')
 case 'words':case 'auto':case 'replay':case 'fill':
  if(!practice)return
  if(a==='words'||a==='replay'){phoneMode=true;preview=null}
  return action(a)
 case 'pick':return previewAt(+j,0)
 case 'nextScene':return previewAt(Math.min(v.n+1,v.index.length-1),0)
 case 'cancel':preview=null;$('.notepad').scrollTop=0;break
 case 'advance':return advance()
 case 'prev':return advance(-1)
 case 'confirm':dlg.close();return action('move',{id:v.index[+j].id,step:+k,confirm:true})
 case 'start':return move(1,0)
 case 'pause':case 'extend':case 'seat':case 'buzz':case 'letter':return action(a)
 case 'toggle':return action(v.open?'close':'open')
 case 'yes':case 'no':return action('judge',{ok:a==='yes'})
 case 'qr':dlg.close();return action('qr')
 case 'remote':{
   const url=v.screenURL.replace(/^https?:\/\/[^/]+/,new URL(v.urls[v.slot]).origin)
   try{await navigator.clipboard.writeText(url);toast('공용 화면 링크를 복사했습니다.')}catch{boxes('공용 화면 링크',`<input value="${e(url)}" readonly>`)}return
 }
 case 'rep':await action('rep',{player:+j},'대표를 변경했습니다.');return show('roster')
 case 'mod':await action('question',{key:j,action:k});return show('questions')
 case 'unlock':return action('unlock')
 case 'support':return boxes('매니저 지원을 적용할까요?',cta('supportOk:'+j,ab(+j)+'팀 최대 5점 적용'))
 case 'supportOk':dlg.close();return action('support',{team:+j})
 case 'team':case 'qa':tab=a;break
 case 'main':tab='';break
 case 'browse':tab='search';break
 case 'choice':drafts[draftKey()+'pick']=+j;break
 case 'edit':edit=true;if(v.kind==='word')drafts[draftKey()+'value']=v.own?.value||'';break
 case 'rename':return boxes('닉네임 변경',`<form data-submit="rename"><input name="name" aria-label="닉네임" value="${e(v.me)}" maxlength="12" required><button class="primary">변경하기</button></form>`)
 case 'ask':if(await action('ask',{value:val('ask')},'질문을 보냈습니다.'))drafts.ask='';break
 case 'like':return action('like',{key:j})
 case 'hint':return boxes('우리 팀 힌트를 열까요?',cta('confirmHint','최대 '+v.hintCost+'점으로 변경하고 열기'))
 case 'confirmHint':dlg.close();return action('hint',{level:v.level+1})
 case 'code':return action('code',{code:val('code')})
 case 'answer':{
  const projects=v.groups?.flat().map(r=>r[0])||[],project=n=>projects[+val(n)-1]||''
  const value=v.kind==='who'?v.opts?ab(val('pick')):v.people[+val('who')-1]:val('value')
  if(await action('answer',{pick:val('pick'),value,memo:val('memo'),consent:true,name:val('name'),common:val('common'),scope:val('encore')?2:1,credit:true,project:project('project'),projects:[project('one'),project('two')]},'제출 완료'))edit=false
  break
 }
 }
 render();if(['qa','main','team','browse'].includes(a))arrive($('.mBody'),12);if(a!=='choice'&&$('.mBody'))$('.mBody').scrollTop=0
}
document.addEventListener('input',ev=>{
 const input=ev.target,n=input.dataset.field
 if(input.closest('form[data-submit]'))input.setAttribute('data-modified','1')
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
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-act]');if(el)dispatch(el.dataset.act).catch(err=>toast(err.message))
})
dlg.addEventListener('close',()=>{panel=''})
document.addEventListener('keydown',ev=>{
 if(ev.target.matches('input,textarea,select')||dlg.open||!v)return
 if(practice&&role==='H'&&['ArrowLeft','ArrowRight'].includes(ev.key)&&!ev.repeat){ev.preventDefault();return advance(ev.key==='ArrowRight'?1:-1)}
 if(role==='H'&&['ArrowLeft','ArrowRight'].includes(ev.key)&&!v.open){
  const dir=ev.key==='ArrowRight'?1:-1
  if(dir===1&&(v.id.startsWith('P')||v.id==='T20'&&v.step===1||v.canCollect))return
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
  button.disabled=v.paused||v.nav[dir>0?'forward':'back']===null
 }
}
function showSlides(){
 if(!v?.nav||v.paused||!slideBar)return
 slideBar.classList.add('visible')
 clearTimeout(slideTimer);slideTimer=setTimeout(resetSlides,confirmStep?8500:2600)
}
async function slide(dir){
 if(!v?.nav||pending?.epoch===v.epoch||!online)return
 if(v.paused)return toast('일시정지를 해제한 뒤 이동해 주세요.')
 if(v.buzzUntil)return toast('팀의 답변이 끝나면 이동할 수 있어요.')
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
 app.addEventListener('dblclick',full)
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
