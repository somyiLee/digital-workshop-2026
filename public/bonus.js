'use strict'
const bonusUI=(()=>{
 const music=workshopMusic
 let priorPhone=true,screenAudio=false
 function menu(){
  panel='bonus'
  boxes('보너스 게임',`<div class="bonusMenu">
   <p>${e(v.id+' · '+v.title)}에서 잠시 멈췄다가 게임이 끝나면 이어서 진행해요.</p>
   ${v.dealt||v.mixMs?'':'<p class="earlyGame">닉네임으로 입장한 분만 배정해요. 늦게 참여하면 인원이 적은 팀에 합류합니다.</p>'}
   <section><div class="menuArt bingoIcon" aria-hidden="true">25</div><div><h3>숫자 빙고</h3><p>팀장이 배치하고 A → B → C 순으로 번호 선택<br>먼저 3줄을 완성하면 2점</p>${cta('bonusStart:bingo','빙고 시작')}</div></section>
   <section><div class="menuArt songIcon" aria-hidden="true">♪</div><div><h3>노래 맞히기</h3><p>곡당 1점 · 팀 대표 버저<br>2010~2026 멜론 TOP100 · 17곡</p>${cta('bonusStart:song','노래 맞히기 시작')}</div></section>
  </div>`)
 }
 function receive(prev,next){
  syncBingo(prev,next)
  if(drag&&drag.draft!==draft)cancelDrag()
  if(prev?.bonus==='song'&&(!next.bonus||next.buzzTeam!=null||prev.number!==next.number||
     next.recap||next.revealed&&!prev.revealed||prev.open&&!next.open))music.stop()
  if(role==='S'&&screenAudio){
   if(next.clip&&next.clip.serial!==prev?.clip?.serial&&prev?.bonus==='song'&&prev.number===next.number){
    if(music.index!==next.clip.index)music.choose(next.clip.index)
    music.play(next.clip.seconds).catch(()=>toast('미리듣기를 재생할 수 없습니다. 인터넷 연결을 확인해 주세요.'))
   }else if(!next.clip&&prev?.clip)music.stop()
  }
  if(role!=='H')return
  if(practice&&prev?.bonus==='bingo'&&next.bonus==='bingo'&&next.turn==null){
   const t=prev.rep.indexOf(guest)
   if(t!==-1&&prev.rep[t]!==next.rep[t])guest=next.rep[t]
  }
  if(prev?.bonus==='song'&&next.bonus==='song'&&next.number!==prev.number)music.next()
  if(!prev?.bonus&&next.bonus)priorPhone=phoneMode
  if(prev?.bonus&&!next.bonus)phoneMode=priorPhone
  if(practice&&next.bonus&&!prev?.bonus){
   phoneMode=true;guest=next.rep[0]
  }
  if(practice&&next.bonus==='bingo'&&next.turn!=null&&
     (next.turn!==prev?.turn||next.rep[next.turn]!==prev.rep[next.turn]))guest=next.rep[next.turn]
 }
 let draft,callNumber=null,allNumbers=false,drag=null
 const palette=Array.from({length:50},(_,i)=>i+1)
 const firstGap=board=>Math.max(0,board.indexOf(null))
 function syncBingo(prev,next){
  if(next.bonus!=='bingo'||next.epoch!==prev?.epoch){
   draft=null;callNumber=null;allNumbers=false
  }
  if(next.bonus!=='bingo')return
  if(!next.canCall||prev?.serial!==next.serial){callNumber=null;allNumbers=false}
  if(role!=='M')return
  if(!next.canSend){draft=null;return}
  if(!draft||draft.team!==next.team||!draft.sending&&!draft.dirty&&next.boardVersion>draft.version){
   draft={team:next.team,epoch:next.epoch,version:next.boardVersion,board:next.numbers.slice(),cell:firstGap(next.numbers)}
  }
 }
 // Keep taps responsive on slow Wi-Fi. Consecutive taps during one request
 // become the next board snapshot, with a version specific to this team.
 async function saveBoard(d){
  d.dirty=true
  if(d.sending)return
  d.sending=true
  try{
   while(d===draft&&d.dirty){
    d.dirty=false
    const ready=!!d.lock
    await post('/action',{type:'bingoBoard',epoch:d.epoch,team:d.team,version:d.version,numbers:d.board.slice(),ready})
    d.version++
    if(ready)break
   }
   if(practice)await refreshPractice()
  }catch(err){
   if(d===draft){
    cancelDrag()
    draft=null
    if(practice)await refreshPractice()
    if(!draft)syncBingo(v,v)
    render();toast(err.message)
   }
  }finally{d.sending=false}
 }
 function editCell(a,num){
  if(!draft||draft.lock||!v.canSend)return
  const d=draft,board=d.board
  if(a==='bingoCell'){d.cell=num;render();return}
  if(a==='bingoReady'){
   if(board.includes(null))return
   d.lock=true
  }else if(a==='bingoClear')board[d.cell]=null
  else{
   const used=board.indexOf(num)
   if(used===d.cell)return
   if(used!==-1)board[used]=board[d.cell]
   board[d.cell]=num
   if(board.includes(null)){
    const gap=board.indexOf(null,d.cell+1)
    d.cell=gap===-1?firstGap(board):gap
   }else if(used<0)d.cell=(d.cell+1)%25
  }
  render();return saveBoard(d)
 }
 // Drag and tap both use editCell so swaps and saves follow the same rules.
 const dragSource='.editableBoard button,.bingoPalette button'
 function dropCell(ev){
  const grid=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.editableBoard')
  if(!grid)return null
  // Assign the narrow gutters to the nearest cell, too.
  const r=grid.getBoundingClientRect()
  const col=Math.floor(5*(ev.clientX-r.left)/r.width),row=Math.floor(5*(ev.clientY-r.top)/r.height)
  return grid.children[row*5+col]
 }
 function cancelDrag(){
  if(!drag)return
  const {source,target,chip,id}=drag
  drag=null
  source.classList.remove('dragSource')
  target?.classList.remove('dragTarget')
  chip?.remove()
  document.body.classList.remove('bingoDragging')
  if(source.hasPointerCapture(id))source.releasePointerCapture(id)
 }
 let suppressClick=false
 document.addEventListener('pointerdown',ev=>{
  if(!ev.isPrimary||ev.button!==0||drag)return
  suppressClick=false
  if(!draft||draft.lock||!v.canSend)return
  const source=ev.target.closest(dragSource)
  if(!source)return
  source.setPointerCapture(ev.pointerId)
  drag={id:ev.pointerId,source,draft,num:Number(source.textContent),x:ev.clientX,y:ev.clientY}
 })
 document.addEventListener('pointermove',ev=>{
  if(drag?.id!==ev.pointerId)return
  if(!drag.chip){
   if(drag.source.classList.contains('emptyCell')||Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<6)return
   suppressClick=true
   drag.source.classList.add('dragSource')
   document.body.classList.add('bingoDragging')
   const chip=drag.chip=document.createElement('div')
   chip.className='bingoDrag t'+draft.team
   chip.setAttribute('aria-hidden','true')
   chip.textContent=drag.num
   document.body.append(chip)
  }
  const target=dropCell(ev)
  if(target!==drag.target){
   drag.target?.classList.remove('dragTarget')
   drag.target=target
   target?.classList.add('dragTarget')
  }
  const lift=ev.pointerType==='touch'?58:43
  drag.chip.style.transform='translate3d('+(ev.clientX-23)+'px,'+(ev.clientY-lift)+'px,0)'
 })
 document.addEventListener('pointerup',ev=>{
  // A mobile tap immediately after a captain handoff may not produce a click.
  const number=ev.target.closest('.turnPad button[data-act^="bingoChoose:"]')
  if(ev.pointerType==='touch'&&ev.isPrimary&&number&&document.elementFromPoint(ev.clientX,ev.clientY)===number){
   suppressClick=true
   dispatchBonus(...number.dataset.act.split(':'))
   return
  }
  if(drag?.id!==ev.pointerId)return
  const {num,chip,source}=drag,target=chip&&dropCell(ev)
  cancelDrag()
  // Mobile browsers can omit the click immediately following a swipe.
  if(!chip&&ev.pointerType==='touch'){
   suppressClick=true
   if(document.elementFromPoint(ev.clientX,ev.clientY)===source){
    const [act,n]=source.dataset.act.split(':')
    editCell(act,+n)
   }
   return
  }
  if(!target||!draft||draft.lock||!v.canSend)return
  const to=Number(target.dataset.act.split(':')[1])
  if(draft.board[to]===num)return
  draft.cell=to
  editCell('bingoPut',num)
 })
 // Ignore the compatibility click for a handled touch or drag. Keep keyboard clicks.
 document.addEventListener('click',ev=>{
  if(suppressClick&&ev.detail&&ev.target.closest('.teamEditor,.turnPad'))ev.stopPropagation()
 },true)
 for(const event of ['pointercancel','lostpointercapture']){
  document.addEventListener(event,ev=>{if(drag?.id===ev.pointerId)cancelDrag()})
 }
 window.addEventListener('blur',cancelDrag)
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape')cancelDrag()})
 function editor(){
  const {board,cell,lock}=draft,n=board.filter(Boolean).length
  return `<div class="teamEditor t${v.team}">
   <div class="editHeading"><h2>우리 팀 빙고판</h2><b>${n} / 25</b></div>
   <p>칸을 누르고 숫자를 고르세요. 숫자를 끌어 빈칸으로 옮기거나 서로 자리를 바꿀 수 있어요.</p>
   <div class="numberGrid editableBoard">${board.map((value,i)=>
    btn('bingoCell:'+i,value??(i===cell?'+':'·'),(i===cell?'activeCell ':'')+(value?'':'emptyCell'),(Math.floor(i/5)+1)+'행 '+(i%5+1)+'열 '+(value??'빈칸'))).join('')}</div>
   <div class="numHeading"><strong>숫자 선택</strong>${btn('bingoClear','선택 칸 비우기')}</div>
   <div class="bingoPalette">${palette.map(i=>btn('bingoPut:'+i,i,board.includes(i)?'placed':'')).join('')}</div>
   <button type="button" class="primary" data-act="bingoReady" ${n!==25||lock?'disabled':''}>${lock?'확정 중…':n===25?'배치 확정':'배치 확정 · '+(25-n)+'칸 남음'}</button>
  </div>`
 }
 function chooseNumber(n){
  return btn('bingoChoose:'+n,n,n===callNumber?'selected':'')
 }
 function grid(t){
  const {marked,complete}=v.grids[t]
  return `<div class="numberGrid t${t}">${v.numbers.map((n,i)=>{
   if(v.canCall&&!marked[i])return chooseNumber(n)
   const color=complete.includes(i)?'line':marked[i]?'on':''
   const latest=v.called.at(-1)===n?' latest':''
   return '<span class="'+color+latest+'">'+(n??'·')+'</span>'
  }).join('')}</div>`
 }
 function winner(){
  return v.winners.map(i=>e(v.teams[i])).join(' · ')+(v.winners.length>1?' 공동 승리!':' 승리!')
 }
 function status(){
  if(v.bonus==='bingo')return v.winners.length?winner():v.called.length?'이번 번호　'+v.called.at(-1)+'번':v.ready.every(Boolean)?'A팀부터 시작합니다':'배치 완료　'+v.ready.filter(Boolean).length+' / 3팀'
  if(v.revealed)return v.winner!=null?e(v.teams[v.winner])+' 정답 · +1점':'정답 공개'
  if(v.buzzTeam!=null)return e(v.teams[v.buzzTeam])+' 답변 중'
  if(v.locked.length===3)return '모든 팀이 답했어요.'
  if(v.locked.includes(v.team))return '다시 들을 때 도전해 주세요.'
  return v.open?'버저가 열렸어요':'재생을 기다려 주세요.'
 }
 function bingoPhone(){
  if(v.canSend&&draft)return editor()
  const t=v.team,own=v.grids[t],done=v.ready[t],prep=!v.ready.every(Boolean),won=v.winners.length>0
  const canEdit=v.rep&&done&&!v.called.length
  const heading=won?winner():prep?(done?'배치 완료':'우리 팀 배치 중'):
   v.turn===t?'우리 팀 차례':e(v.teams[v.turn])+' 차례'
  const hint=won?'게임이 끝났어요.':prep?(done?'세 팀 모두 준비되면 A팀부터 시작해요.':'팀원들과 함께 숫자와 위치를 정해 주세요.'):
   v.canCall?'번호를 고른 뒤 부르기 버튼을 눌러 주세요.':v.turn===t?'팀원들과 상의해 팀장님께 번호를 알려 주세요.':'선택된 번호는 우리 팀 판에도 자동으로 표시돼요.'
  const showAll=v.canCall&&allNumbers
  return `<div class="teamPhone ${v.canCall?'turnPad':''} t${t}">
   <div class="turnHead"><h2 role="status">${heading}</h2>${canEdit?btn('bingoEdit','배치 수정','editLink'):''}</div>
   <p>${hint}</p>
   <div class="gridMeta"><b>${showAll?'전체 번호':prep?'우리 팀 '+own.filled+' / 25칸':'우리 팀 '+own.lines+' / 3줄'}</b>
    <span>${prep?'준비 '+v.ready.filter(Boolean).length+' / 3팀':v.called.length?'직전 번호　'+v.called.at(-1)+'번':'A → B → C'}</span></div>
   ${showAll?`<div class="callPalette">${palette.map(n=>v.called.includes(n)?'<span class="used">'+n+'</span>':chooseNumber(n)).join('')}</div>`:grid(t)}
   ${v.canCall?`<div class="turnActions">
    ${btn('bingoRange',showAll?'우리 팀 판':'전체 1~50','secondary')}
    <button type="button" class="primary" data-act="bingoCall" ${callNumber===null?'disabled':''}>${callNumber===null?'번호를 선택해 주세요':callNumber+'번 부르기'}</button>
   </div>`:''}
   <div class="miniRace">${teamsMap(i=>'<div class="t'+i+(v.turn===i?' playing':'')+'"><b>'+ab(i)+'팀</b> '+(prep?(v.ready[i]?'완료':'배치 중'):v.grids[i].lines+'줄')+'</div>')}</div>
   ${v.canCall?'':'<small>'+(canEdit?'첫 번호를 부르기 전까지 수정할 수 있어요.':'가로·세로·대각선 중 3줄을 먼저 완성하면 2점')+'</small>'}</div>`
 }
 function phone(){
  if(v.bonus==='bingo')return bingoPhone()
  return `<div class="songPhone"><small>TRACK　${String(v.number).padStart(2,'0')}</small>
   <h2>${v.revealed?e(v.answer):'이 노래의 제목은?'}</h2>
   <p role="status">${status()}</p>
   ${v.canSend?btn('songBuzz','버저 누르기','buzzer'):'<div class="phoneDisc" aria-hidden="true">♪</div>'}
   <p>${v.revealed?'다음 순서를 기다려 주세요.':v.buzzTeam===v.team?'지금 소리 내어 답해 주세요!':v.rep?'버저를 누른 뒤 제목을 말해 주세요.':'팀과 상의하고 대표에게 답을 알려 주세요.'}</p></div>`
 }
 const leader=t=>v.roster.find(p=>p.id===v.rep[t])
 const leaderName=t=>e(leader(t)?.member||'참석 대기')
 function hostGrid(){
  if(v.winners.length)return `<h3>빙고 ${v.bingoRound}판 완료</h3><div class="winNotice">${obj(2,185)}<h2>${winner()}</h2><p>승리한 팀에 2점을 더했어요.</p></div>${cta('bingoAgain','한 판 더')}${b('bonusQuit','중간 점수 보기')}<p>팀과 점수는 유지하고 새 판을 시작합니다.</p>`
  if(!v.ready.every(Boolean)){
   return `<div class="hostPrep"><h3>팀별 준비 상황</h3><p>${v.rep.some(id=>id==null)?'각 팀에 한 명 이상 필요해요. 닉네임으로 입장해 주세요.':'모두 확정하면 A팀부터 팀장님이 한 번호씩 고릅니다.'}</p>
    ${teamsMap(t=>`<section class="t${t}"><b>${e(v.teams[t])}</b><span>${v.ready[t]?'준비 완료':v.grids[t].filled+' / 25칸'}</span><div><i style="width:${v.grids[t].filled*4}%"></i></div>
     <small>팀장　${leaderName(t)}</small></section>`)}
    ${practice?'<small>참여 화면에서 A팀을 직접 배치해 보세요. ‘가상 팀 준비’는 아무 숫자도 없는 판만 채워요.</small>':''}</div>`
  }
  const captain=leader(v.turn)
  return `<div class="hostCaller t${v.turn}">
   <h3>번호 선택 차례</h3>
   <div class="callerName"><strong>${e(v.teams[v.turn])}</strong><b>${e(captain?.member||'참석 대기')} 팀장</b></div>
   <p>${practice?'참여 화면이 이번 차례의 팀장으로 바뀝니다.':'팀장이 참여 화면에서 번호를 고릅니다.'}</p>
   <div class="callPalette">${palette.map(n=>'<span class="'+(v.called.at(-1)===n?'recent':v.called.includes(n)?'used':'')+'">'+n+'</span>').join('')}</div>
   <div class="calledList"><small>부른 숫자 · ${v.called.length}개</small><p>${v.called.join('　')||'아직 부른 숫자가 없습니다.'}</p></div>
  </div>`
 }
 function player(){
  const song=music.current(),locked=v.open||v.revealed
  const info=music.demo?song.year+'년 · '+song.artist+' · 멜론 '+(song.year===2026?'12/21 20시':'연간')+' '+song.rank+'위':'내 기기에서만 재생됩니다.'
  return `<div class="playerBox">
   <div class="playerHead"><h3>${music.demo?'멜론 TOP100':'내 음원'} · ${music.list.length}곡</h3>${b('songTest','소리 확인')}</div>
   <label class="pickAudio ${locked?'muted':''}">내 음원 선택<input type="file" multiple accept="audio/*,.mp3,.m4a,.wav,.ogg" id="songFiles" ${locked?'disabled':''}></label>
   ${music.demo||locked?'':b('songDemo','TOP100으로 전환')}
   <small>${e(info)}${music.demo?'<br><a href="'+e(song.link)+'" target="_blank" rel="noopener noreferrer">Apple Music 미리듣기 ↗</a>':''}</small>
   <label>재생할 곡<select id="songSelect" ${locked?'disabled':''}>${options(music.list.map((s,i)=>(s.year||i+1)+' · '+s.title),music.index)}</select></label>
   <label>공개할 정답<input id="songTitle" maxlength="80" value="${e(v.revealed?v.answer:song.title)}" ${v.revealed?'disabled':''}></label>
   ${music.demo?'':'<label class="clipOffset">시작 위치(초) <input id="songOffset" type="number" min="0" max="36000" value="'+music.offset+'"></label>'}
   <div class="clipKeys">${(music.demo?[1,3,5]:[1,3,5,0]).map(n=>btn('songPlay:'+n,n?n+'초':'전체','secondary')).join('')}</div>
   <div class="playState"><span role="status" data-player-status>${e(music.message)}</span>${b('songStop','정지')}</div>
   <small>${v.revealed?'다음 문제를 누르면 다음 곡이 준비됩니다.':'재생하면 버저가 열려요. 다시 들려주면 오답 팀도 재도전할 수 있어요.'}</small>
  </div>`
 }
 function gameControls(){
  if(v.bonus==='bingo')return v.winners.length?'승리 팀에 2점씩 반영했습니다.':v.ready.every(Boolean)?e(v.teams[v.turn])+' 팀장이 번호를 선택합니다.':'팀장이 25칸을 채운 뒤 배치를 확정합니다.'
  if(v.revealed)return cta('songNext','다음 문제 '+icon('next'))
  if(v.buzzTeam!=null)return cta('songYes','정답 · +1점')+b('songNo','오답')
  return (v.open?b('songClose','버저 닫기'):b('songOpen','버저만 열기'))+(v.open&&v.locked.length?b('songOpen','버저 다시 열기'):'')+b('songReveal','정답 공개')
 }
 function returnTo(){
  if(v.scheduledNext)return e(v.scheduledNext)
  const t=Math.ceil(v.remaining/1000)
  return e(v.id+' · '+v.title)+(t?'　'+Math.floor(t/60)+'분 '+t%60+'초 남음':'')+(v.returnPaused?' · 일시정지':'')
 }
 function hostView(){
  if(v.recap)return `<div class="desk bonusDesk ${practice?'sim':''}">
   <div class="hHead"><strong>${e(v.name)}</strong><b>팀별 중간 점수</b>${b('scores','점수표')}</div>
   <div class="hCenter"><aside><h3>이번 게임</h3>${v.ranking.map(r=>'<div class="bonusScore"><span>'+e(r.name)+'</span><b>'+r.points[v.scoreboard.active]+'점</b></div>').join('')}</aside>
   <div class="hMain"><div class="hint"><strong>공용 화면</strong><span>누적 순위</span></div><div class="monitor">${stage(v.html,.49)}</div>
   <div class="hActions">${v.bonus==='bingo'&&v.winners.length?b('bingoAgain','한 판 더'):b('bonusResume','게임 계속하기')}${cta('bonusEnd',v.scheduledNext?'종료하고 다음으로':'종료하고 복귀')}</div></div>
   <div class="right"><h3>진행 안내</h3><p>이번 게임과 누적 점수를 함께 확인해 주세요. 동점인 팀은 공동 순위로 표시됩니다.</p><div class="cue"><b>종료 후</b>${returnTo()}</div></div></div>
   <div class="hFoot">${b('links','화면 연결')}<span>접속 ${v.online}명</span></div></div>`
  const bingo=v.bonus==='bingo'
  const fill=bingo?v.grids.some(g=>!g.filled):v.open&&v.buzzTeam==null&&v.locked.length<3
  const sim=btn('auto',icon(v.auto?'pause':'play')+' 자동 참여 '+(v.auto?'켜짐':'꺼짐'),v.auto?'autoOn':'secondary')+
   (fill?b('fill',bingo?'가상 팀 준비':'버저 누르기'):'')+openPractice('/screen','연습 스크린')
  const summary=`<h3>게임 점수 / 누적</h3>${v.scoreboard.rows.map(row=>'<div class="bonusScore"><b>'+e(row.name)+'</b><span>'+row.points[v.scoreboard.active]+' / '+row.total+'점</span></div>').join('')}
   <div class="repInfo"><h3>${bingo?'팀장':'팀 대표'}</h3>${teamsMap(t=>'<p>'+ab(t)+'팀　'+leaderName(t)+'</p>')}${bingo?'':b('bonusRep','대표 변경')}</div>`
  const cue=bingo?(v.winners.length?'세 줄을 먼저 완성한 팀 축하드립니다!':v.ready.every(Boolean)?'A팀부터 B팀, C팀 순서로 돌아갈게요. 팀장님은 팀원들과 상의해서 번호 하나를 고르고 ‘부르기’를 눌러 주세요. 세 팀 판에 동시에 표시됩니다. 먼저 세 줄을 완성하면 승리예요!':'팀원들과 상의해서 1부터 50까지 중 숫자 25개를 골라 주세요. 팀장님은 숫자를 원하는 칸으로 끌어다 놓고, 다 채웠으면 배치 확정을 눌러 주세요.'):
   '노래 앞부분을 짧게 들려드릴게요. 제목을 아는 팀은 대표가 버저를 눌러 주세요. 가장 먼저 누른 팀부터 답해 주세요!'
  return `<div class="desk bonusDesk ${practice?'sim':''}">
   <div class="hHead ${practice?'simTools':''}"><strong>Air　<span>${practice?'발표 연습':'진행자 콘솔'}</span></strong><b>보너스 게임</b>
   ${practice?sim:b('links','화면 연결')+resetButton()}${bingo?b('bonusRep','팀장 변경'):''}${cta('bonusQuit','게임 종료 · 중간 점수')}</div>
   <div class="hCenter"><aside>${practice?side(summary):summary}</aside>
    <div class="hMain"><div class="hint"><strong>${practice?'연습 화면':'공용 화면'}</strong><span>${v.name}</span><b>${bingo?'5 × 5':'TRACK '+v.number}</b></div>
     <div class="monitor">${stage(v.html,.49)}</div>
     <div class="bonusControls"><strong>${status()}</strong><div>${gameControls()}</div></div>
     <p class="bonusCue">${cue}</p>
    </div>
    <div class="right">${bingo?hostGrid():player()}</div>
   </div>
   <div class="hFoot">${b('scores','점수표')}<b>${v.scheduledNext?'종료 후 다음 순서':'종료 후 복귀'}</b><strong>${returnTo()}</strong><span>접속 ${v.online}명</span>${practice&&!bingo?b('bonusRep','팀 대표'):''}</div></div>`
 }
 // Keep the dialog in place across live board edits, including a late check-in.
 let rosterKey=''
 function refreshLeaders(force=false){
  const mobile=role==='M',bingo=v.bonus!=='song'
  if(mobile&&!v.rep){dlg.close();return}
  const rows=mobile?v.members.map(p=>({...p,member:p.name,team:v.team})):v.roster
  const leaders=mobile?{[v.team]:rows.find(p=>p.rep)?.id}:v.bonus?v.rep:v.bingoCaptains
  const key=JSON.stringify([rows,leaders])
  if(!force&&key===rosterKey)return
  rosterKey=key
  const label=bingo?'팀장':'대표'
  const group=t=>{
   const teamRows=rows.filter(p=>p.team===t)
   return section(e(v.teams[t]),teamRows.map(p=>{
    const active=p.id===leaders[t]
    const control=active?'<b class="currentLeader">'+label+' ✓</b>':b('bonusSetRep:'+p.id,mobile?'넘기기':label+' 지정','tool')
    return '<div class="person"><span>'+e(p.member)+'</span><small>'+(p.online?'접속 중':'미접속')+'</small>'+control+'</div>'
   }).join('')||'<p>닉네임으로 입장한 참여자가 없어요.</p>')
  }
  const y=force?0:dlg.scrollTop
  boxes(mobile?'우리 팀 · 팀장 변경':bingo?'빙고 팀장 변경':'팀 대표 변경',
   '<div class="captains">'+(bingo?'<p>'+(v.bonus?'빙고판과 차례, 점수는 그대로 유지돼요.':'빙고 팀장을 바꿔도 다른 게임의 대표는 그대로예요.')+'</p>':'')+
   (mobile?group(v.team):teamsMap(group))+'</div>')
  dlg.scrollTop=y
 }
 async function dispatchBonus(a,j){
  const send=(type,data)=>action(type,{serial:v.serial,...data})
  if(a==='bonusMenu')return menu()
  if(a==='bingoAgain')return action('bingoAgain')
  if(a==='bonusScheduled')return action('bonusStart',{game:v.game,scheduled:true})
  if(a==='bonusStart')return action(a,{game:j})
  if(a==='bonusQuit')return action('bonusRecap',{show:true})
  if(a==='bonusResume')return action('bonusRecap',{show:false})
  if(a==='bonusEnd')return action(a)
  if(a==='bonusRep'){
   panel='bonusRep'
   return refreshLeaders(true)
  }
  if(a==='bonusSetRep'){
   const mobile=role==='M',bingo=v.bonus!=='song'
   const team=mobile?v.team:v.roster.find(p=>p.id===+j)?.team
   const previous=mobile?v.members.find(p=>p.rep)?.id:(v.bonus?v.rep:v.bingoCaptains)[team]
   if(mobile&&(!v.rep||draft?.sending))return toast('빙고판 저장 후 다시 눌러 주세요.')
   if(await action(bingo?'bingoCaptain':'rep',{player:+j,team,previous},bingo?'빙고 팀장을 변경했어요.':'대표를 변경했어요.'))dlg.close()
   return
  }
  if(['bingoCell','bingoPut','bingoClear','bingoReady'].includes(a))return editCell(a,+j)
  if(a==='bingoEdit')return send(a,{team:v.team,version:v.boardVersion})
  if(a==='bingoRange'&&v.canCall){allNumbers=!allNumbers;callNumber=null;render();return}
  if(a==='bingoChoose'&&v.canCall){callNumber=callNumber===+j?null:+j;render();return}
  if(a==='bingoCall'&&v.canCall&&callNumber)return send(a,{number:callNumber,version:v.boardVersion})
  if(a==='songBuzz'||a==='songNext')return send(a)
  if(a==='songDemo'){music.reset();return render()}
  if(a==='songScreen'&&role==='S'){
   if(screenAudio){screenAudio=false;music.stop()}
   else screenAudio=await music.check()
   return render()
  }
  if(a==='songTest')return music.check()
  if(a==='songStop'){
   music.stop()
   if(music.demo&&v.open&&v.buzzTeam==null)return send('songStop')
   return
  }
  if(a==='songNo')return send('songJudge',{ok:false})
  if(a==='songClose'){music.stop();return send(a)}
  if(a==='songOpen')return send('songPlay')
  if(a==='songPlay'){
   if(v.buzzTeam!=null)return toast('답변을 먼저 판정해 주세요.')
   const stamp=v.epoch,seq=v.serial
   try{
    if(!await music.play(+j))return
    const clip=music.demo?{index:music.index,seconds:+j}:undefined
    if(v.epoch!==stamp||v.serial!==seq||(!v.revealed&&!await send('songPlay',{clip})))music.stop()
   }catch(err){
    toast(music.demo?'미리듣기 연결을 확인하거나 내 음원을 선택해 주세요.':'음원과 시작 위치를 확인하거나 다른 파일을 골라 주세요.')
   }
   return
  }
  if(a==='songYes'||a==='songReveal'){
   const answer=music.current().title.trim()
   if(!answer)return toast('공개할 정답을 입력해 주세요.')
   return send(a==='songYes'?'songJudge':'songReveal',{answer,ok:true})
  }
 }
 document.addEventListener('change',ev=>{
  const el=ev.target
  if(el.id==='songFiles'&&el.files.length){music.files(el.files);render()}
  if(el.id==='songSelect'){music.choose(+el.value);render()}
 })
 document.addEventListener('input',ev=>{
  if(ev.target.id==='songTitle')music.current().title=ev.target.value
  if(ev.target.id==='songOffset')music.offset=Number(ev.target.value)
 })
 function screenControls(){
  return v.bonus==='song'&&!v.recap?b('songScreen',screenAudio?'스크린 소리 끄기':'스크린 소리 켜기','screenAudio'):''
 }
 return {receive,screenControls,phone,hostView,refreshLeaders,dispatch:dispatchBonus,get arranging(){return !!drag}}
})()
