'use strict'
// Only this temporary memory-backed room is reset.
const {launch}=require('../server/main')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const proof=path.join(__dirname,'proofs')
fs.mkdirSync(proof,{recursive:true})
;(async()=>{
 const server=await launch({port:0,dbPath:':memory:'})
 let browser
 const pages=[],errors=[],issues=[]
 const shot=async(p,file)=>{
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect.getTiming().iterations)).map(a=>a.finished.catch(()=>{})))})
  const bad=await p.evaluate(()=>{
   const rows=[...document.querySelectorAll('.hHead>*,.hFoot>*,.bonusDesk .bonusControls,.bonusDesk .right,.hActions,.hStatus,.hOps,.sketchKey,.mobileRestClock,.bonusDesk .monitor,.bonusDesk .playerBox,.sheetbody .bonusMenu,.teamEditor,.teamEditor>.primary,.bingoDrag,.teamPhone,.teamPhone .miniRace,.turnActions,.hostCaller,.songPhone,.live-S .drawGrid,.live-S .nameTile:not([hidden]),.resetConfirm,.resetEvent,.guestFrame:not([hidden])')]
   return rows.filter(el=>{
    const r=el.getBoundingClientRect()
    // A 1600px stage deliberately scales into the 784px preview. Compare painted bounds.
    if(el.matches('.monitor')){
     const child=el.querySelector('.screen').getBoundingClientRect()
     return Math.abs(child.width-r.width)>1||Math.abs(child.height-r.height)>1||child.right>r.right+1||child.bottom>r.bottom+1
    }
    return r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0||r.left<0||el.clientWidth&&el.scrollWidth>el.clientWidth+2||el.clientHeight&&el.scrollHeight>el.clientHeight+2
   }).map(el=>el.className+' '+el.clientWidth+'x'+el.clientHeight+' / '+el.scrollWidth+'x'+el.scrollHeight)
  })
  if(bad.length)issues.push([file,bad])
  await p.screenshot({path:path.join(proof,'bonus-'+file+'.png'),animations:'disabled'})
 }
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe')})
  const open=async(url,width,height)=>{
   const p=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600})
   pages.push(p);p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
   p.setDefaultTimeout(6500);await p.goto(server.origin+'/'+url);return p
  }
  const [h,s,m]=await Promise.all([open('host',1366,768),open('screen',1440,810),open('m',320,640)])
  const click=async(p,a)=>p.locator('[data-act="'+a+'"]:visible').first().click()
  const see=(p,t)=>p.getByText(t,{exact:false}).filter({visible:true}).first().waitFor()
  
  const goto=async(p,id,step=0)=>{
   const n=await p.evaluate(id=>v.index.findIndex(x=>x.id===id),id)
   if(!await p.locator('.playlist').isVisible())await click(p,'list')
   await click(p,'pick:'+n)
   await p.waitForFunction(id=>preview&&v.index[preview.n].id===id,id)
   if(step){await p.locator('#step').selectOption(String(step));await p.waitForFunction(k=>preview?.step===k,step)}
   await click(p,'advance')
   await p.waitForFunction(([id,k])=>v.id===id&&v.step===k&&!preview,[id,step])
  }
  const synced=async(...expected)=>Promise.all([h,s,m].map(p=>p.waitForFunction(([id,step])=>v?.id===id&&v.step===step&&!v.bonus,expected)))
  const cookies=[]
  const virtual=async i=>{
   const r=await fetch(server.origin+'/session',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({role:'M',name:'손님'+i})})
   assert(r.ok);await r.text()
   cookies[i]=r.headers.get('set-cookie').split(';')[0]
  }
  const joinAs=async name=>{
   await m.fill('#nickname',name);await m.keyboard.press('Enter')
   await m.waitForFunction(()=>v?.me&&v?.id)
  }
  const cleared=async()=>{
   await m.locator('#nickname').waitFor()
   await h.waitForFunction(()=>v?.id==='IN'&&v?.step===0&&!v.bonus&&v.online===0)
   await s.waitForFunction(()=>v?.id==='IN'&&v.step===0&&!v.bonus)
   assert(await h.evaluate(()=>v.answers.length===0&&v.questions.length===0&&v.logs.length===0&&v.board.every(row=>row.total===0)&&v.roster.every(r=>!r.name&&!r.linked&&!r.ready)&&v.roster.length===0&&!v.paused&&!v.dealt&&!v.handout&&!v.until))
   await m.reload();await m.locator('#nickname').waitFor()
  }
  await joinAs('운영확인')
  await synced('IN',0)
  assert.equal(await h.evaluate(()=>v.screenURL.endsWith('/screen')&&!v.screenURL.includes('#')),true)
  await click(h,'advance');await synced('IN',1)
  await h.waitForFunction(()=>v.online===1)
  await shot(h,'open-host')
  await see(s,'1명')
  await goto(h,'T09',1);await click(m,'choice:1');await click(m,'answer');await see(m,'제출 완료')
  await h.waitForFunction(()=>v.target===1&&v.complete)
  await click(h,'eventReset');await shot(h,'open-confirm')
  await click(h,'dismiss')
  assert.equal(await h.evaluate(()=>v.answers.length),1)
  await click(h,'eventReset');await click(h,'eventResetConfirm')
  await cleared()
  console.log('Unkeyed host/screen, single response, cancel and full reset verified')
  for(let i=0;i<21;i++)await virtual(i)
  await joinAs('운영확인')
  await h.waitForFunction(()=>v.roster.length===22)
  await goto(h,'P01')
  await m.locator('.mobilePlay').waitFor()
  assert.equal(await m.locator('.namePicker').count(),0)
  await click(h,'advance');await synced('P01',1)
  await s.waitForFunction(()=>document.querySelectorAll('.dealt .nameTile').length===22,null,{timeout:12000})
  await shot(s,'open-22')
  await see(m,'착석 완료')
  await click(m,'seat')
  const previous=await m.evaluate(()=>[v.me,v.team,v.rep])
  for(let i=21;i<32;i++)await virtual(i)
  await h.waitForFunction(()=>v.roster.length===33)
  await s.waitForFunction(()=>document.querySelectorAll('.dealt .nameTile').length===33)
  await shot(s,'open-33')
  assert.deepEqual(previous,await m.evaluate(()=>[v.me,v.team,v.rep]))
  assert.deepEqual(await h.evaluate(()=>[0,1,2].map(t=>v.roster.filter(p=>p.team===t).length)),[11,11,11])
  for(let i=32;i<52;i++)await virtual(i)
  await s.waitForFunction(()=>document.querySelectorAll('.dealt .nameTile').length===53)
  const shown=await s.locator('[data-draw-page]').innerText()
  await s.waitForFunction(label=>document.querySelector('[data-draw-page]').innerText!==label,shown,{timeout:10500})
  await shot(s,'open-53')
  await goto(h,'P08');await m.locator('.myClue').waitFor()
  console.log('22/33/53 participants, rotating large team pages and late joins verified')
  await click(h,'bonusMenu');await click(h,'bonusStart:bingo')
  await h.waitForFunction(()=>v.bonus==='bingo');await s.locator('.raceCard').first().waitFor()
  await shot(h,'open-bingo')
  await click(h,'eventReset');await click(h,'eventResetConfirm')
  await cleared();await joinAs('운영확인');await synced('IN',0)
  console.log('Reset during bonus + same nickname re-entry verified')
  console.log('Layout',JSON.stringify(issues))
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
 }catch(err){
  for(const [i,p]of pages.entries()){ 
   if(!p.isClosed())await p.screenshot({path:path.join(proof,'bonus-open-failure-'+i+'.png')}).catch(()=>{})
  }
  throw err
 }finally{await browser?.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
