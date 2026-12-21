const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const {launch}=require('../server/main')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
;(async()=>{
 const server=await launch({port:0,dbPath:':memory:'})
 let browser,errors=[]
 const proof=path.join(__dirname,'proofs');fs.mkdirSync(proof,{recursive:true})
 try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe')})
 const open=async(path,width,height)=>{
 const p=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600})
 p.on('pageerror',err=>{errors.push(err);console.error('page error',err.message)})
 p.setDefaultTimeout(4500)
 await p.goto(server.origin+'/'+path)
 return p
 }
 const [h,s,m]=await Promise.all([open('host',1440,900),open('screen',1600,900),open('m',390,844)])
 const click=(p,a)=>p.locator('[data-act="'+a+'"]:visible').first().click()
 const shot=async(p,n)=>{await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));await Promise.all([...document.querySelectorAll('.obj,.entry,.flower,.choice,.projectStrip i,.samplePic')].map(el=>{const im=new Image();im.src=getComputedStyle(el).backgroundImage.split('"')[1];return im.decode()}))});await p.screenshot({path:path.join(proof,n+'.png'),animations:'disabled'})}
 const see=(p,t)=>p.getByText(t,{exact:false}).filter({visible:true}).first().waitFor({state:'visible'})
 await h.locator('.desk').waitFor();await s.locator('.poster').waitFor();await m.locator('#join').waitFor()
 await shot(h,'host');await shot(m,'join')
 await click(h,'advance');await s.locator('.qr').waitFor();await shot(s,'qr');await see(s,require('../server/schedule').time(0));assert.match(await s.locator('[data-start]').innerText(),/\d\d:\d\d:\d\d/);assert(!(await s.locator('body').innerText()).includes('닉네임으로 입장'))
 await click(h,'roster');assert.equal(await h.locator('.person code').count(),0);await click(h,'dismiss')
 assert.equal(await m.locator('input').count(),1)
 await m.fill('[name=name]','홍길동');await m.locator('#join button').click()
 await see(m,'반갑습니다');await see(s,'1명');console.log('joined, presence synchronized')
 await click(m,'rename');await m.fill('#modal input','마루');await m.locator('#modal form button').click();await see(m,'마루님')
 await m.reload();await see(m,'마루님')
 const another=await open('m',390,844)
 await another.fill('[name=name]','마루');await another.keyboard.press('Enter');await see(another,'이미 사용 중인')
 await another.close()
 const desktop=await open('m',1366,768)
 await shot(desktop,'join-wide')
 await desktop.fill('[name=name]','바다');await desktop.keyboard.press('Enter');await see(desktop,'바다님');await shot(desktop,'welcome-wide')
 await desktop.emulateMedia({reducedMotion:'reduce'})
 const same=async(id,step=0)=>Promise.all([h,m,s,desktop].map(pg=>pg.waitForFunction(([id,step])=>!pending&&v.id===id&&v.step===step,[id,step])))
 const jump=async(id,k=0)=>{
  const n=await h.evaluate(id=>v.index.findIndex(o=>o.id===id),id)
  await click(h,'pick:'+n)
  await h.waitForFunction(n=>preview?.n===n||v.n===n&&v.step===0,n)
  if(k>0){await h.locator('#step').selectOption(String(k));await h.waitForFunction(k=>preview?.step===k,k)}
  await see(h,'선택한 장으로 이동');await click(h,'advance')
  const confirm=h.locator('[data-act^="confirm:"]');if(await confirm.isVisible())await confirm.click()
  await same(id,k)
 }
 // Check the intrinsic Air canvas for content outside the projector or footer.
 const config=require('../event.sample.json'),{createRoom,initial}=require('../server/room')
 const room=createRoom(config),views=require('../server/views')(room,[server.origin+'/m'],'test')
 const layouts=room.index.flatMap(o=>o.steps.map((title,step)=>{
  const draft=initial(config)
  draft.id=o.id;draft.step=step
  return {label:o.id+' '+step,html:views.status(draft,0).pubView.html}
 }))
 const overflow=await s.evaluate(layouts=>{
  const box=document.createElement('div')
  box.className='screen';box.style.cssText='position:fixed;inset:0;visibility:hidden'
  document.body.append(box)
  const out=[]
  for(const {label,html} of layouts){
   box.innerHTML=html
   for(const el of box.querySelectorAll('[data-clock]'))el.textContent='01:00'
   const body=box.querySelector('.body'),foot=box.querySelector('.sf'),head=box.querySelector('.sh')
   if(body&&head){
    const top=head.getBoundingClientRect().bottom,bottom=foot?foot.getBoundingClientRect().top:897
    for(const child of body.children){
     const r=child.getBoundingClientRect()
     if(r.top<top-2||r.bottom>bottom+2)out.push([label,child.className,Math.round(r.top-top),Math.round(bottom-r.bottom)])
    }
   }
   for(const el of box.querySelectorAll('.projectWall span,.compareAI span,.standards span,.roles h2,.timePair h2,.agenda li,.trio h2,.trio p,.feeSheet,.feeHead,.feeFoot,.feeCompare,.feeTable,.feeFoot button,.feeTable th,.feeTable td,.roadmap h2,.trial th,.periods strong,.sh h1,.townCover p,.chapter h1,.decision strong,.decision p,.dialogue strong,.program h2,.projectPrompt h2,.projectStrip b,.tmiIntro,.albumAnswer,.projectSolution p')){
    if(el.scrollWidth>el.clientWidth+1)out.push([label,'text',el.innerText,el.scrollWidth,el.clientWidth])
   }
   const page=box.querySelector('.page')
   if(page&&(page.scrollHeight>901||page.scrollWidth>1601))out.push([label,'page',page.scrollHeight,page.scrollWidth])
  }
  box.remove();return out
 },layouts)
 console.log(layouts.length+' projector layouts, overflow:',JSON.stringify(overflow))

 const mobileFrames=room.index.flatMap(o=>o.steps.map((title,step)=>{
  const draft=initial(config)
  draft.id=o.id;draft.step=step;draft.players[0].name='열두글자까지쓰는닉네임'
  const field=room.at(draft).kind
  if(room.inputs.includes(field))draft.polls[room.qkey(draft)]={open:true,answers:{},locked:[]}
  return views.forActor(draft,0,views.status(draft,1),new Set([0]),1)
 }))
 for(const [width,height] of [[320,640],[390,844],[1366,768]]){
  const pg=width===1366?desktop:m
  await pg.setViewportSize({width,height})
  const wide=await pg.evaluate(states=>{
   const orig=v,out=[]
   try{
    for(const data of states){
     v=data;app.innerHTML=mobile();fit()
     for(const el of document.querySelectorAll('.mTop,.mBody,.mobileBreak .page,.mFees,.mFees .mrow,.mFees .feeCompare')){
      if(el.scrollWidth>el.clientWidth+2)out.push([data.id,data.step,el.className,el.scrollWidth,el.clientWidth])
     }
    }
   }finally{v=orig;render()}
   return out
  },mobileFrames)
  console.log('Personal view',width,'overflow:',JSON.stringify(wide.slice(0,10)));overflow.push(...wide)
 }
 const samples=['T01 0','T02 0','T03 0','T04 1','T06 0','T07 0','T08 0','T09 0','T09 1','T10 0','T10 1','T10 2','T10 3','T10 4','T10 5','T11 0','T11 2','T11 4','T12 2','T13 2','T14 1','T14 2','T14 7','T15 0','T15 1','T16 0','T17 0','B01 0','T02B 0','T08B 0','T11B 0','T16B 0']
 const contact=await open('screen',1440,810)
 await contact.locator('.qr').waitFor()
 for(let n=0;n<samples.length;n+=4){
  await contact.evaluate(items=>{
   src.close()
   document.body.innerHTML=items.map((html,i)=>'<div class="screen" style="position:absolute;top:'+Math.floor(i/2)*405+'px;left:'+i%2*720+'px;transform:scale(.45)">'+html+'</div>').join('')
  },samples.slice(n,n+4).map(label=>layouts.find(r=>r.label===label).html))
  await shot(contact,'v4-set'+(n/4))
 }
 await contact.close()
 await s.keyboard.press('PageDown');await same('OP');await see(s,'오늘의 순서')
 assert.equal(await s.locator('.program section').count(),2)
 assert.equal(await s.locator('.program p').count(),0);assert.equal(await m.locator('.mProgram p').count(),0)
 assert.equal(await h.locator('.playlist h4').count(),2)
 assert.equal(await h.locator('.orderGroup').count(),11)
 assert.equal(await h.locator('.orderGroup').filter({hasText:'보너스 게임'}).count(),1)
 await see(h,'1부 시작')
 await see(m,'10분 휴식');await see(desktop,'Team Building')
 assert.equal(await m.locator('[data-act="qa"]').count(),0)
 await shot(s,'agenda-workshop');await shot(h,'agenda-host');await shot(desktop,'agenda-wide');await shot(m,'agenda-phone')
 await m.setViewportSize({width:320,height:640});await shot(m,'agenda-small');await m.setViewportSize({width:390,height:844})
 await s.keyboard.press('PageUp');await same('IN',1)
 await s.keyboard.press('ArrowRight');await same('OP');await s.keyboard.press('ArrowLeft');await same('IN',1)
 await s.mouse.move(200,600);await shot(s,'controls');await s.locator('[data-slide="1"]').click();await same('OP')
 await s.mouse.move(120,790);await s.locator('[data-slide="-1"]').click();await same('IN',1)
 await s.keyboard.press('Space');await same('OP')
 await s.keyboard.press('ArrowRight');await same('T01');await see(s,'2026 Highlights');await see(m,'질문·공감')
 assert.equal(await m.locator('.eyebrow').innerText(),'Part 1')
 assert.equal(await s.locator('.townCover img').getAttribute('alt'),'01')
 await shot(s,'town-01')
 await shot(m,'agenda-title-phone')
 await s.keyboard.press('ArrowLeft');await same('OP')
 await click(h,'advance');await same('T01')
 await s.keyboard.press('ArrowRight');await same('T02')
 assert.equal(await s.locator('.agenda li').count(),4);await see(m,'Leadership Q&A & Closing')
 assert.deepEqual(await m.locator('.mAgenda b').allTextContents(),['02','03','04','05'])
 await shot(s,'town-agenda');await shot(m,'town-agenda-mobile')
 await click(m,'qa');await m.fill('[data-field="ask"]','개인 작업은 어디서 찾나요?');await click(m,'ask')
 await h.waitForFunction(()=>v.questions.length===1)
 await click(h,'questions')
 const mod=async action=>h.locator('[data-act$=":'+action+'"]').first().click()
 assert.doesNotMatch(await desktop.innerText('body'),/개인 작업은/)
 await mod('approved');await click(h,'dismiss')
 await click(desktop,'qa');await see(desktop,'개인 작업은');await desktop.locator('[data-act^="like:"]').click()
 await click(desktop,'main');await click(m,'main')
 await s.keyboard.press('ArrowRight');await same('T02B');await see(m,'올해 우리가 함께한 일')
 await s.keyboard.press('ArrowRight');await same('T03')
 assert.doesNotMatch(await s.innerText('body'),/디자이너|검토 당시|진행 중|61개/)
 await s.keyboard.press('ArrowRight');await same('T04')
 await click(h,'advance');await same('T04',1);await shot(s,'v4-july')
 await s.keyboard.press('ArrowRight');await same('T06')
 assert.equal(await s.locator('.projectWall span').count(),61)
 assert.equal(await m.locator('.project').count(),61)
 await m.fill('#search','DevKit');await m.locator('.project summary').first().click()
 await shot(m,'v4-search')
 await s.keyboard.press('ArrowRight');await same('T07');await see(s,'Design Assets');await see(m,'매크로')
 await shot(s,'agenda-shared')
 await jump('T08B');await click(h,'advance');await same('T09')
 await click(h,'advance');await same('T09',1)
 await click(m,'choice:1');await click(m,'answer');await see(m,'제출 완료')
 await click(desktop,'choice:2');await click(desktop,'answer');await see(desktop,'제출 완료')
 await see(h,'마감 및 결과 공개');assert.equal(await s.locator('.bars').count(),0)
 await click(h,'toggle');await same('T09',2);await see(s,'2명 응답')
 assert.equal(await s.locator('.bars').count(),1);assert.equal(await h.locator('.monitor .bars').count(),1)
 assert.equal(await m.locator('.mrow').count(),6)
 await see(h,'각각 1표로 공동 1위')
 await shot(h,'town-result')
 await click(h,'advance');await same('T10')
 await see(s,'상반기');await see(m,'E2E')
 await s.keyboard.press('ArrowRight');await same('T10',1)
 await see(s,'HTML');await see(m,'상세 요건');await shot(s,'report-flow')
 await click(h,'advance');await same('T10',2)
 const checkReport=async (status,name)=>{
  await see(s,status);await see(m,status)
  assert(await h.locator('.notepad').evaluate(el=>el.scrollHeight<=el.clientHeight+1),status+' script needs scrolling')
  for(const page of [m,desktop])assert.equal(await page.locator('[data-report-next]:enabled').count(),0)
  for(const [page,selector] of [[s,'.feeSheet'],[h,'.monitor .feeSheet'],[m,'.mFees'],[desktop,'.mirror .feeSheet']]){
   const outside=await page.locator(selector).evaluate(el=>{
    const box=el.getBoundingClientRect()
    return [...el.querySelectorAll('*')].filter(node=>{
     const b=node.getBoundingClientRect()
     return b.left<box.left-1||b.top<box.top-1||b.right>box.right+1||b.bottom>box.bottom+1
    }).map(node=>node.outerHTML.slice(0,66))
   })
   assert.deepEqual(outside,[],status+' '+selector+' outside')
  }
  await shot(s,'report-'+name);await shot(m,'report-'+name+'-phone')
 }
 await checkReport('합계 불일치','check');await shot(h,'report-host')
 await s.locator('#surface [data-report-next]').click();await same('T10',3)
 await checkReport('보고서 원문','edit');await see(m,'180 + 120')
 await m.setViewportSize({width:320,height:568});await shot(m,'report-mini')
 await h.locator('.monitor [data-report-next]').click();await same('T10',4)
 await checkReport('검증 통과','pass')
 assert.equal(await s.locator('.feeCompare strong').allTextContents().then(nums=>nums.join(',')),'300,300')
 await m.setViewportSize({width:390,height:844})
 await s.keyboard.press('ArrowLeft');await same('T10',3)
 await s.keyboard.press('ArrowRight');await same('T10',4)
 await s.keyboard.press('ArrowRight');await same('T10',5)
 await see(s,'1주');await see(m,'3개월');await shot(s,'report-duration')
 await jump('T11',3);await see(s,'Saturn');await see(m,'Saturn');await shot(s,'town-saturn')
 await s.keyboard.press('ArrowRight');await same('T11',4);await see(s,'Saturn');await see(m,'Saturn');await shot(s,'town-shift')
 await s.keyboard.press('ArrowRight');await same('T11B');await see(h,'국내 기업 세 곳')
 await s.keyboard.press('ArrowRight');await same('T12')
 await click(h,'advance');await same('T12',1);await click(h,'advance');await same('T12',2)
 await m.locator('summary').click();assert.equal(await m.locator('.refs a').count(),2)
 await jump('T14',5);await shot(h,'v4-host');await shot(m,'v4-standards')
 await jump('T15')
 await see(m,'고객이 요청하기 전에');await shot(s,'rnd-intro')
 await s.keyboard.press('ArrowRight');await same('T15',1)
 await see(s,'테크톡');await see(m,'아이템 고르기');await see(m,'298 → 300');await shot(s,'rnd-tech');await shot(m,'rnd-phone')
 await s.keyboard.press('ArrowRight');await same('T16')
 await jump('T16B');await click(h,'advance');await same('T17');await click(h,'questions');await mod('show');await see(s,'개인 작업은');await click(h,'dismiss')
 await click(h,'qaClose');await m.waitForFunction(()=>!v.qa)
 await s.keyboard.press('PageDown');await same('T18')
 await click(h,'advance');await same('B01');await m.locator('.mobileBreak').waitFor()
 await m.reload();await m.locator('.mobileBreak').waitFor()
 assert.doesNotMatch(await m.innerText('body'),/대표|점수|우리 팀/)
 await click(h,'advance');await same('P01')
 await m.locator('.namePicker').waitFor()
 assert.equal(await m.locator('.namePicker button').count(),21);await shot(m,'team-pick')
 await click(m,'myName:15');await click(m,'confirmName:15')
 await m.waitForFunction(()=>!v.pickName&&v.me==='정오누리')
 await desktop.waitForFunction(()=>v.nameOptions.length===20)
 await click(desktop,'myName:0');await click(desktop,'confirmName:0')
 await desktop.waitForFunction(()=>v.me==='김채린')
 await click(h,'advance');await same('P01',1)
 assert.equal(await m.evaluate(()=>v.team),undefined)
 await see(s,'오늘, 누구와 한 팀일까요?')
 assert.equal(await h.locator('#step option').count(),2)
 assert.equal(await m.locator('[data-act=seat]').count(),0)
 assert.equal(await s.locator('.waiting .nameTile small').count(),0)
 assert.deepEqual(await s.locator('.nameTile span').allTextContents(),config.roster)
 assert.equal(await s.locator('.openingRoll').count(),0)
 await s.waitForFunction(()=>document.querySelector('.waiting .nameTile')?.getAnimations().some(a=>a.currentTime>1050))
 assert.equal(await s.evaluate(()=>Array.from(document.querySelectorAll('.waiting .nameTile')).filter(el=>el.getAnimations().length).length),21)
 await s.screenshot({path:path.join(proof,'team-mixing.png')})
 await Promise.all([s,h,m,desktop].map(pg=>pg.waitForFunction(()=>v.id==='P01'&&v.step===1&&v.open&&!v.mixMs,null,{timeout:7500})))
 assert.equal(await s.locator('.dealt .nameTile').count(),21)
 assert.equal(await s.locator('.dealt .nameTile small').count(),3)
 const team=await m.evaluate(()=>v.team)
 assert((await s.locator('.drawGrid section').nth(team).innerText()).includes('정오누리'))
 await click(m,'seat')
 await m.waitForFunction(()=>v.ready);await shot(m,'team-phone')
 await s.waitForFunction(()=>!document.querySelector('.nameTile').getAnimations().length)
 await shot(s,'team-dealt');await shot(h,'team-at-host')
 await jump('P03');await click(m,'choice:1');await click(m,'answer')
 await h.waitForFunction(()=>v.answers.length===1);await shot(s,'who-quiz')
 await click(h,'toggle');await same('P03',1)
 assert.equal(await m.evaluate(()=>v.points),1)
 await jump('P03',6)
 await shot(s,'who-photo');await shot(m,'who-photo-mobile');await shot(h,'who-photo-host')
 assert.equal(await m.locator('.mBody .albumPic').count(),1)
 await click(m,'choice:2');await click(m,'answer')
 await h.waitForFunction(()=>v.answers.length===1)
 await click(h,'toggle');await same('P03',7)
 assert.equal(await m.evaluate(()=>v.points),1)
 await shot(s,'who-photo-reveal');await shot(m,'who-photo-result-mobile')
 await jump('P03',8);await m.setViewportSize({width:320,height:640})
 await shot(m,'who-photo-small');await shot(s,'who-photo-two')
 await jump('P03',10);await shot(s,'who-photo-three')
 await m.setViewportSize({width:390,height:844})
 await jump('P04');await click(m,'choice:0');await click(m,'answer')
 await s.waitForFunction(()=>v.live.percent[0]===100)
 await click(desktop,'choice:1');await click(desktop,'answer')
 await Promise.all([m,h,desktop,s].map(pg=>pg.waitForFunction(()=>v.live.total===2&&v.live.percent[1]===50)))
 await shot(s,'vote-live');await shot(m,'vote-submitted')
 await s.waitForFunction(()=>v.step===1&&!v.open,null,{timeout:18000});await same('P04',1)
 assert.equal(await s.evaluate(()=>v.result),true);await shot(s,'vote-answer')
 for(const [step,name] of [[0,'saturn'],[3,'saturn-reveal'],[4,'ksox'],[5,'ksox-hint'],[6,'ksox-letters'],[7,'ksox-reveal'],[8,'sara'],[10,'sara-letters'],[11,'sara-reveal'],[12,'services']]){
  await jump('P05',step)
  if(step!==12){
   assert.equal(await s.locator('.projectStrip i').count(),3)
   assert.equal(await m.locator('.mBody .projectStrip i').count(),3)
  }
  await shot(s,'project-'+name);await shot(m,'project-'+name+'-mobile')
  if(step===0){
   await shot(h,'project-host')
   const rep=await h.evaluate(()=>v.roster.find(r=>r.member==='정오누리').id)
   await h.evaluate(player=>action('rep',{player}),rep)
   await m.locator('[data-act=buzz]').waitFor()
   await m.setViewportSize({width:320,height:640});await shot(m,'project-buzzer-small')
   const button=await m.locator('[data-act=buzz]').boundingBox()
   assert(button.y+button.height<=640)
   await m.setViewportSize({width:390,height:844})
  }
  assert(await m.evaluate(()=>{const el=document.querySelector('.mBody');return el.scrollWidth<=el.clientWidth+1}))
 }
 await jump('P07',0)
 await shot(s,'sketch-question');await shot(h,'sketch-host');await shot(m,'sketch-rep')
 assert.equal(await s.locator('.sketchArt').count(),0)
 await click(m,'buzz');await h.waitForFunction(()=>v.buzzTeam!=null)
 await click(h,'no');await h.waitForFunction(()=>v.buzzTeam==null)
 await click(h,'rebuzz');await click(m,'buzz');await click(h,'yes');await same('P07',1)
 await shot(s,'sketch-answer-1')
 await click(h,'advance');await same('P07',2)
 await click(m,'buzz');await click(h,'yes');await same('P07',3);await shot(s,'sketch-answer-2')
 await jump('P08')
 await m.locator('#teamCode').waitFor()
 await shot(s,'cards-stage');await shot(m,'code-rep')
 const code=['7319624','4951268','6284713'][team]
 await m.fill('#teamCode',code);await click(m,'code')
 await m.waitForFunction(()=>v.solved)
 await s.getByText('정답 · +14점').waitFor();await shot(m,'code-solved')
 await jump('P09',1);await shot(s,'final-ranking')
 await jump('P11')
 assert.equal(await s.locator('.thanksWall p').count(),21)
 await shot(h,'thanks-host');await shot(s,'thanks-wall');await shot(m,'thanks-phone')
 const clipped=await s.locator('.thanksWall p').evaluateAll(nodes=>nodes.filter(el=>el.scrollHeight>el.clientHeight+1).map(el=>el.textContent))
 assert.deepEqual(clipped,[])
 await h.locator('.monitor [data-letter="4"]').click()
 await s.locator('.largeThanks').waitFor();await shot(s,'thanks-spoken')
 await m.waitForFunction(()=>v.featuredLetter===4)
 await click(h,'allThanks');await s.locator('.thanksWall').waitFor()
 await jump('P12',1);await click(h,'advance');await same('P13',0)
 await shot(s,'group-photo');await click(h,'advance');await same('P13',1)
 await shot(s,'team-dinner');await shot(m,'team-dinner-mobile')
 console.log('SSE + navigation, Q&A, AI vote, examples, break, teams and prediction timer OK')
 assert.deepEqual(overflow,[])
 assert.deepEqual(errors,[])
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
