const DATA=require('./content')
const schedule=require('./schedule')
module.exports=function buildDeck(config){
// 장면 데이터와 프로젝터용 1600 × 900 원본
const parts=['회계·공시·감사','세무·금융·산업별 서비스','AI·데이터','고객·프로젝트·조직 운영','공통 개발·운영 기반','제안·시연·커뮤니케이션']
const pal=['#899bfa','#5dcebf','#ffcb58','#be9dff','#7db9ff','#ffa47e']
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const letter=['올 한 해 여러분과','함께할 수 있어서','참 고마웠습니다.']
const scenes=[],pad=n=>String(n).padStart(2,'0'),abc=i=>'ABCDEF'[i]
const obj=(n,w=580)=>`<i aria-hidden="true" class="obj ${n>3?'clue':''}" style="width:${w}px;background-position:${n%2*100}% ${Math.floor(n%4/2)*100}%"></i>`
const dot=(c=0,d=40)=>`<i class="ball" style="--c:${pal[c]};width:${d}px"></i>`
const beads=(n,k,d=38)=>Array.from({length:n},()=>dot(k,d)).join('')
const copy=(pre,head,desc='')=>`<div class="copy"><b>${pre}</b><h2>${head}</h2>${desc?`<p>${desc}</p>`:''}</div>`
const pair=(a,b,extra='')=>`<div class="pair ${extra}"><div>${a}</div><div>${b}</div></div>`
const list=rows=>`<div class="rows">${rows.map(([a,b],i)=>`<div>${dot(i,28)}<strong>${a}</strong><span>${b}</span></div>`).join('')}</div>`
const label=(t)=>`<div class="bigLabel">${t}</div>`
const num=(n,unit='')=>`<div class="num">${n}<em>${unit}</em></div>`
const foot=(l,r='')=>`<div class="sf"><span>${l}</span><span>${r}</span></div>`
const frame=(title,body,tag='Town Hall',f='',cls='')=>`<div class="page ${cls}"><div class="sh"><h1>${title}</h1><b>${tag}</b></div><div class="body">${body}</div>${f}</div>`
const poster=(src,alt)=>`<img class="poster" src="/assets/${src}.webp" alt="${alt}">`
const hero=(pre,text,desc,n)=>pair(copy(pre,text,desc),obj(n,650),'hero')
const grid=(cells,cls='')=>`<div class="grid ${cls}">${cells.join('')}</div>`
const size=(v,s)=>`<span style="font-size:${s}px">${v}</span>`
const barList=(op,vs)=>`<div class="bars">${op.map((s,i)=>`<div><span>${s}</span><i style="background:linear-gradient(180deg,white -55%,${pal[i]} 60%,color-mix(in srgb,${pal[i]},#334eab 17%));width:${vs[i]/Math.max(1,...vs)*100}%"></i><b>${vs[i]}</b></div>`).join('')}</div>`
const qr='<div class="qr"></div>'
let sc
function scene(id,name,note=''){
 sc={id,name,note,time:schedule.times[id],steps:[],part:id.startsWith('P')?'Team Building':id.startsWith('T')?'Town Hall':'2026 Workshop'}
 scenes.push(sc)}
function step(title,html,heading,detail='',extra={}){sc.steps.push({title,html,heading,detail,...extra})}
function result(title,heading=sc.name,extra={}){
 step(title,frame(sc.name,''),heading,'',{result:true,...extra})
}
scene('IN','입장 대기','QR과 접속 인원을 확인해 주세요. 시작 시각에 본행사 시작을 누르면 전체 순서가 열립니다.')
step('워크샵 표지',poster('cover','Samil PwC Acceleration center Digital Team · 2026 Workshop · Town Hall & Team Building'),'2026 Workshop','Town Hall & Team Building',{kind:'entry'})
step('입장 QR',`<div class="page entry">${pair(copy('Samil PwC Acceleration center Digital Team','2026<br>Workshop','Town Hall & Team Building'),qr)}${foot('<span class="startBlock"><span>12.22 TUE　'+schedule.time(0)+'</span><small>시작까지</small><strong data-start></strong></span>','접속  <b data-count></b>명')}</div>`,'워크샵 입장','',{kind:'entry'})
function chapter(id,no,name,title,subtitle,art,script){
 scene(id,name,script)
 sc.chapter=true
 const html=`<div class="page chapter air${art}">
  <div class="chapterArt">${obj(art,917)}</div>
  <div class="chapterNo">${sc.part} <i></i> ${no}</div>
  <h1>${title}</h1><p>${subtitle}</p></div>`
 step('간지 · '+name,html,name,subtitle,{kind:'chapter',art,chapterNo:no})
}

scene('OP','오늘의 순서')
const overview=schedule.program.map(({label,name,time,art})=>{
 if(art===undefined)return '<div class="programBreak"><span>'+time+'</span> '+name+'</div>'
 return '<section>'+obj(art,244)+'<div><small>'+label+'</small><h2>'+name+'</h2></div><b>'+time+'</b></section>'
}).join('')
step('워크샵 전체 안내',frame('오늘의 순서','<div class="program">'+overview+'</div>','2026 Workshop','','overview'),
 '오늘의 순서',schedule.program.map(item=>[item.name,item.time]),{kind:'program',program:schedule.program})

require('./town')({scene,chapter,step,frame,obj,grid,dot,beads,hero,abc})
const tf=(h,b,t='',l='',r='',cls='')=>frame(h,b,t||'Team Building',l||r?foot(l,r):'',cls)
scene('P01','AC Digital Playground','로그인한 닉네임이 섞인 뒤 세 팀이 자동으로 공개됩니다.')
step('2부 시작',poster('part2','Team Building · 2026년의 엔딩 크레딧'),'Part 2 · Team Building','2026년의 엔딩 크레딧')
step('팀 섞기',tf('오늘, 누구와 한 팀일까요?',''),'내 팀 확인',[],{kind:'seat'})
scene('P02','우리 팀의 공통점','모두에게 해당하는 질문 하나를 찾아 팀 이름을 정해 주세요. 각 팀은 1분씩 이름의 유래를 들려주세요.')
const common='팀원 모두가 “저도요”라고 답할 수 있는 질문은?'
step('팀명 접수',tf('01 · Meet the Cast',hero('우리 팀의 공통점','팀원 모두가 “저도요”라고<br>답할 수 있는 질문은?','공통점으로 팀 이름을 지어 주세요.',0),'07:00','한마디 1분　·　공통점 찾기 5분　·　팀명 등록 1분'),common,'요즘 자주 하는 말을 한마디씩 나누고 공통점으로 팀 이름을 정해 주세요.',{kind:'team',seconds:420})
result('마감 및 팀 소개')
function whoQuiz(id,title,items){
 scene(id,title,'한 사람씩 답을 고릅니다. 정답자마다 소속 팀에 1점입니다.')
 items.forEach((item,i)=>{
  const {question,choices,answer,hints,example,photo,managed}=item
  const opts=choices.length?choices:null,idx=pad(i+1)+' / '+pad(items.length)
  const ans=opts?answer+' · '+choices['ABC'.indexOf(answer)]:answer
  const visual=photo==='sample'
   ?'<div class="albumPic samplePic" role="img" aria-label="AI 예시 사진" style="background-position:'+((i-3)*50)+'% center"></div>'
   :photo?'<img class="albumPic" data-photo="/who-photo/'+pad(i+1)+'" alt="어린 시절 사진">':undefined
  const picks=opts?'<div class="tmiChoices">'+opts.map((v,j)=>'<div><i>'+abc(j)+'</i>'+safe(v)+'</div>').join('')+'</div>':''
  const prompt=photo||hints?.length?question:'이야기의 주인공은 누구일까요?'
  const story=photo?'':(hints?.length?hints:[question]).map((line,j)=>'<p><small>0'+(j+1)+'</small>'+safe(line)+'</p>').join('')
  const body=(visual||'')+'<div class="tmiIntro"><div class="tmiStory"><b>'+safe(prompt)+'</b>'+story+'</div>'+picks+'</div>'
  const label=example?(photo?'AI 예시 사진':'예시 퀴즈')+'　·　':''
  const html=frame(sc.name,body,label+idx+'　　 <span data-clock></span>',foot('각자 선택　·　맞힌 사람마다 우리 팀에 1점'),photo?'tmiPage photoPage':'tmiPage')
  step(idx+(photo?' 어린 시절 사진':id==='P03T'?' 팀원 TMI':' 문제'),html,question,opts||'이름을 선택해 주세요.',{kind:'who',whoItem:item,ans,opts,idx,hints:photo?undefined:hints,example,visual})
  const promptStep=sc.steps.at(-1)
  result(idx+' 정답과 득점',ans,{whoItem:item,idx,example,visual})
  // Until a private photo is supplied, the corresponding story is still playable.
  if(managed&&photo&&hints?.length){
   const heading='이야기의 주인공은 누구일까요?'
   const lines=hints.map((line,j)=>'<p><small>'+pad(j+1)+'</small>'+safe(line)+'</p>').join('')
   const fallback='<div class="tmiIntro"><div class="tmiStory"><b>'+heading+'</b>'+lines+'</div>'+picks+'</div>'
   promptStep.withoutPhoto={...promptStep,heading,hints,visual:undefined,title:idx+' 이야기',
    html:frame(sc.name,fallback,idx+'　　 <span data-clock></span>',foot('각자 선택　·　맞힌 사람마다 우리 팀에 1점'),'tmiPage')}
   const resultStep=sc.steps.at(-1)
   resultStep.withoutPhoto={...resultStep,visual:undefined}
  }
 })
}
const hasTmi=!!config.tmi?.length
if(hasTmi)whoQuiz('P03T','팀원 TMI 퀴즈',config.tmi)
whoQuiz('P03',hasTmi?'어린 시절 사진 퀴즈':'Who Am I?',config.who)
function standings(id,game,label){
 scene(id,label+' · 중간 점수')
 step('팀별 중간 점수',frame('팀별 중간 점수',''),label,'',{kind:'standings',game})
}
standings('P03S','P03',hasTmi?'TMI + 사진':'인물 퀴즈')
chapter('P03B','02','Behind the Scenes','Behind<br>the Scenes','함께 일해도 몰랐던 이야기',2,
 '이번에도 각자 하나씩 선택하세요. 맞힌 분 한 명당 우리 팀에 1점입니다.')
scene('P04','상무님의 선택','상무님이 고르실 답을 예상해 주세요. 상무님이 답하신 뒤에 비율을 공개합니다.')
const asks=['한 달 동안 회의 없는 요일을 고른다면?','한 가지 능력을 얻는다면?','둘 중 더 당황스러운 순간은?','1년 동안 맡을 일을 고른다면?','한 장면만 볼 수 있다면?']
DATA.choices.forEach(([no,a,b,p],i)=>{
 const opts=i?[a,b]:['월요일','금요일'],q=asks[i],idx=pad(+no)+' / 05'
 step(idx+' 예상 투표',frame(sc.name,''),q,opts,{kind:'vote',idx,ask:p})
 step(idx+' 상무님 선택 및 결과',frame(sc.name,''),q,opts,{kind:'decision',idx,review:true,ask:p})
})
step('팀별 중간 점수',frame('팀별 중간 점수',''),'상무님의 선택','',{kind:'standings',game:'P04'})
scene('P05','Guess the Project','버저를 먼저 누른 팀의 답을 듣고 판정해 주세요. 오답 팀은 다음 단서에서 다시 도전해 주세요. 남은 단서와 정답은 공개할 때까지 숨깁니다.')
DATA.quiz.forEach(({name,labels,ask,hint,nameHint,letters,summary},i)=>{
 const idx=pad(i+1)+' / '+pad(DATA.quiz.length)
 const visual='<div class="projectStrip">'+labels.map((label,j)=>
  '<div><i aria-hidden="true" style="background-position:'+j*50+'% '+i*50+'%"></i><b>'+safe(label)+'</b></div>').join('')+'</div>'
 ;[ask,hint,nameHint].forEach((clue,j)=>{
  const val=(6-2*j)+'점',level=['그림 단서','사용 예시','이름 힌트'][j]
  const prompt='<div class="projectPrompt">'+(j===2?'<strong>'+safe(letters)+'</strong>':'')+'<h2>'+safe(clue)+'</h2></div>'
  const html=frame(sc.name,visual+prompt,idx+'　·　'+level+'　·　'+val,foot('대표가 버저를 눌러 주세요.','단서 '+(j+1)+' / 3'),'projectQuiz')
  step(idx+' '+level,html,clue,val+'  ·  단서 '+(j+1)+' / 3',{kind:'buzz',idx,ans:name,visual,score:6-2*j,answerStep:i*4+3,letters:j===2?letters:undefined})
 })
 step(idx+' 정답',frame(sc.name,''),name,summary,{visual,idx,result:true})
})
scene('P06','중간 순위와 휴식','다음 활동에는 종이 두 장과 펜이 필요해요.')
step('중간 순위와 휴식',frame('Break Time',''),'중간 순위',[],{kind:'standings',game:'P05',sub:'종이 두 장과 펜을 준비해 주세요.'})
chapter('P06B','03','One Take, Seven Views','One Take,<br>Seven Views','같은 설명, 일곱 가지 그림',1,
 '다들 돌아오셨죠? 종이 두 장과 펜을 준비해 주세요. 제가 묘사하는 캐릭터를 각자 그려 보세요. 어떤 동물인지, 무슨 소품이 있는지 알겠으면 팀 대표가 버저를 눌러 주세요. 그림을 다 그리기 전에도 답하실 수 있어요.')
scene('P07','같은 요청, 다른 결과물','그리면서 맞히는 캐릭터 퀴즈입니다. 대표가 버저를 누르면 동물과 소품을 듣고 판정하세요.')
const drawing=i=>'<img class="sketchArt" src="/assets/'+DATA.sketches[i].asset+'.webp" alt="'+safe(DATA.sketches[i].name)+'">'
const sketchPad='<div class="sketchPad" aria-hidden="true"><b>?</b><i></i></div>'
DATA.sketches.forEach(({name,line},i)=>{
 const idx=pad(i+1)+' / '+pad(DATA.sketches.length),score=7
 const body=pair(copy('설명을 듣고 그려 보세요','어떤 동물일까요?','동물과 소품을 함께 맞혀 주세요.'),sketchPad,'sketchPair')
 const html=frame(sc.name,body,idx+'　·　'+score+'점',foot('대표가 버저를 눌러 주세요.','그리는 도중에도 도전할 수 있어요.'),'sketchPage')
 step(idx+' 캐릭터 그리기',html,'어떤 동물일까요?','동물과 소품을 함께 맞혀 주세요.',{kind:'buzz',idx,read:i,ans:name,score,visual:sketchPad,answerStep:i*2+1})
 step(idx+' 캐릭터 공개',frame(sc.name,''),name,line,{result:true,idx,visual:drawing(i)})
})
standings('P07S','P07','캐릭터 퀴즈')
scene('P08','7개의 단서, 하나의 정답','팀별로 일곱 가지 단서를 모읍니다. 순서를 맞추면 대표가 바로 답을 제출합니다. 힌트를 실제로 열 때만 받을 수 있는 점수가 바뀝니다.')
step('단서 확인과 추리',frame(sc.name,''),'내 단서',[],{kind:'clue',seconds:1080})
result('마감 및 정답',sc.name,{kind:'solution',timer:'02:00'})
standings('P08S','P08','단서 추리')
for(const [id,game,name,desc,rule,art] of [
 ['P08X','bingo','숫자 빙고','먼저 세 줄을 완성하는 팀이 승리합니다.','1~50 중 25개를 골라 배치한 뒤 팀장이 차례로 번호를 선택해요.',2],
 ['P08Y','song','노래 맞히기','듣고, 버저를 누르고, 제목을 맞혀 보세요.','팀 대표가 버저를 누른 뒤 노래 제목을 말해 주세요.',1]
]){
 scene(id,name)
 const points=game==='bingo'?'승리 팀 +2점':'한 곡당 +1점'
 step('보너스 게임 · '+name,tf('Bonus Game',hero('Team Building',name,desc,art),points,rule,'','bonusIntro'),name,desc,{kind:'bonusIntro',game,art,sub:rule+' '+points})
}
chapter('P08B','04','End Credits','End<br>Credits','올해도 여러분 덕분에',3,
 '이제 오늘의 엔딩 크레딧을 올릴 시간입니다. 휴대폰을 잠시 내려놓고 우리 팀에서 꼭 다시 떠올리고 싶은 장면 하나를 골라 보세요.')
scene('P09','팀 시상','다섯 게임과 진행한 보너스 게임의 합계로 종합 1위 팀에 상품을 드립니다.')
step('세 팀의 순간',frame(sc.name,''),'함께한 순간')
step('순위와 종목별 점수',frame(sc.name,''),'최종 순위')
scene('P10','세 팀이 여는 편지','A, B, C팀의 대표가 한 줄씩 열어 주세요. 세 분의 매니저가 차례로 읽습니다.')
for(let i=0;i<=3;i++)step(i===3?'세 줄 완성':abc(i)+'팀 차례',`<div class="page centered">${pair(`<div class="letter">${letter.map((s,j)=>j<i?s:`<div>${beads(7,j,57)}</div>`).join('<br>')}</div>`,obj(3,630))}</div>`,'세 팀이 여는 편지',letter.slice(0,i),{kind:'letter',line:i})
scene('P11','올해의 고마운 사람','공개에 동의한 메시지를 한 화면에 21개씩 보여 줍니다. 소개할 카드를 누르면 모두에게 크게 보입니다.')
const batch=21
for(let start=0;start<config.letters.length;start+=batch){
 const messages=config.letters.slice(start,start+batch)
 const end=start+messages.length
 const idx=(start+1)+'–'+end+' / '+config.letters.length
 step('감사 메시지 '+(start+1)+'–'+end,frame(sc.name,''),sc.name,messages,{kind:'gratitude',idx,sampleLetters:config.lettersExample===true})
}
scene('P12','End Credits','오늘 세 팀이 함께한 순간을 떠올리고 다 같이 세 줄 편지를 읽습니다.')
step('세 팀의 한마디',frame(sc.name,''),sc.name)
step('세 줄 편지',`<div class="page centered">${pair('<div class="letter">'+letter.join('<br>')+'</div>',obj(3,630))}</div>`,'세 팀이 여는 편지',letter)
scene('P13','단체사진과 회식','단체사진을 찍은 후 다음 화면에서 회식으로 이어갑니다.')
const confetti='<div class="celebrate" aria-hidden="true">'+Array.from({length:28},(_,i)=>
 '<i style="--x:'+(i%2?86+(i*17)%14:(i*13)%13)+'%;--y:'+(i*37%94)+'%;--c:'+pal[i%pal.length]+';--tilt:'+(i*67%180)+'deg;--delay:-'+(i%7)+'.2s"></i>').join('')+'</div>'
const brand='Samil PwC Acceleration center Digital Team'
const photo='<div class="page photoFinal">'+confetti+'<b>'+brand+'</b><h1>2026, Together</h1><div class="photoArt">'+obj(0,470)+obj(3,482)+'</div></div>'
step('단체사진',photo,'2026, Together','다 함께 단체사진을 찍어요. 앞쪽으로 모여 주세요.',{kind:'groupPhoto',art:0})
const dinnerArt='<img class="dinnerArt" src="/assets/team-dinner.webp" alt="두 잔을 맞대는 축하의 순간">'
const dinnerText=config.dinner?.trim()||'오늘의 마지막 세션은 회식입니다!'
const dinner='<div class="page dinnerFinal"><div><b>Next Session</b><h1>Team<br>Dinner</h1><p>'+safe(dinnerText)+'</p></div>'+dinnerArt+'<small>'+brand+'　·　2026 Workshop</small></div>'
step('회식 안내',dinner,'Team Dinner',dinnerText,{kind:'dinner',visual:dinnerArt})

return {scenes,frame,copy,pair,list,hero,obj,dot,beads,barList,foot,drawing,parts,letter,label,num,abc,grid,tf}
}
