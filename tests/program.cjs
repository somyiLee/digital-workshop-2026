'use strict'
// Isolated test of the optional agenda, custom breaks and host-only drawing controls.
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
   const rows=[...document.querySelectorAll('.hHead>*,.hFoot>*,.bonusDesk .bonusControls,.bonusDesk .right,.hActions,.hStatus,.hOps,.sketchKey,.mobileRestClock,.bonusDesk .monitor,.bonusDesk .playerBox,.sheetbody .bonusMenu,.teamEditor,.teamEditor>.primary,.bingoDrag,.teamPhone,.teamPhone .miniRace,.turnActions,.hostCaller,.songPhone,.live-S .page>*,.guestFrame:not([hidden])')]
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
  const close=async p=>{await click(p,'bonusQuit');await click(p,'bonusEnd');await p.locator('.bonusLaunch').waitFor()}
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
  await m.fill('#nickname','연습중');await m.keyboard.press('Enter')
  await synced('IN',0)
  await goto(h,'T18')
  await h.fill('#breakMinutes','0');await click(h,'advance')
  assert.equal(await h.evaluate(()=>v.id),'T18')
  await h.fill('#breakMinutes','8');await click(h,'advance')
  await synced('P01',0)
  await see(m,'2부 시작')
  for(const p of [h,s,m])assert.match(await p.locator('[data-break]').first().innerText(),/^(08:00|07:5\d)$/)
  await shot(h,'rest-host');await shot(m,'rest-mobile')
  await h.fill('#breakMinutes','3');await click(h,'breakSet')
  for(const p of [s,m])await p.locator('[data-break]:visible').first().filter({hasText:/^(03:00|02:5\d)$/}).waitFor()
  await shot(s,'rest-public')
  await goto(h,'P05',11)
  await h.fill('#breakMinutes','5');await h.locator('#breakMinutes').press('Enter')
  await synced('P06',0);await see(s,'5분 휴식')
  await shot(s,'mid-rest')
  console.log('P01 countdown and mid-game break in sync, including live restart')
  await goto(h,'P08S')
  await click(h,'skipBonuses');await synced('P08B',0)
  await goto(h,'P08',1);await click(h,'advance');await synced('P08S',0);await click(h,'advance');await synced('P08X',0)
  await shot(h,'optional-host');await shot(s,'optional-bingo')
  assert.equal(await s.locator('.bonusIntro .sf span').last().textContent(),'')
  await click(h,'advance');await synced('P08Y',0)
  await shot(s,'optional-song')
  await click(h,'advance');await synced('P08B',0)
  await goto(h,'P08X');await click(h,'bonusScheduled')
  await s.locator('.raceCard').first().waitFor()
  await see(h,'종료 후 다음 순서')
  await close(h);await synced('P08Y',0)
  await click(h,'bonusScheduled');await see(h,'종료 후 다음 순서')
  await close(h);await synced('P08B',0)
  await click(h,'bonusMenu');await click(h,'bonusStart:bingo')
  await see(h,'종료 후 복귀')
  await close(h);await synced('P08B',0)
  console.log('Skip all, skip separately, scheduled and on-demand returns verified')
  const [p,r,g]=await Promise.all([open('practice',1366,768),open('practice/screen',1280,720),open('practice/m?seat=0',360,760)])
  await click(p,'auto')
  await p.waitForFunction(()=>v.auto===false)
  await goto(p,'P06')
  await p.fill('#breakMinutes','6');await click(p,'breakSet')
  await see(g,'6분 휴식');await shot(g,'mid-mobile')
  await goto(p,'P07')
  await see(p,'붕어빵을 안은 햄스터')
  await r.waitForFunction(()=>v.id==='P07');await g.waitForFunction(()=>v.id==='P07')
  for(const q of [g,r])assert.doesNotMatch(await q.locator('body').innerHTML(),/sketch-treat|햄스터|붕어빵/)
  await p.waitForFunction(()=>document.querySelector('.sketchKey img').naturalWidth>0)
  await shot(p,'key-host')
  await p.locator('.notepad').evaluate(el=>el.scrollTop=el.scrollHeight)
  assert(await p.locator('.sketchKey').evaluate(el=>el.getBoundingClientRect().top>=el.parentNode.getBoundingClientRect().top-1))
  await p.locator('.notepad').evaluate(el=>el.scrollTop=0)
  const rep=await p.evaluate(()=>v.rep[1])
  const phone=await open('practice/m?seat='+rep,375,800)
  await click(phone,'buzz')
  await see(p,'B팀 정답 · +7점');await shot(p,'key-judge')
  await click(p,'yes')
  await p.waitForFunction(()=>v.id==='P07'&&v.step===1)
  assert.deepEqual(await p.evaluate(()=>v.scores['P07-0']),[0,7,0])
  await see(r,'붕어빵을 안은 햄스터')
  await click(p,'advance')
  await see(p,'귤을 올린 카피바라')
  await shot(p,'key-second')
  await click(p,'fill');await click(p,'no')
  await click(p,'rebuzz')
  await p.waitForFunction(()=>!v.lockedTeams&&v.open)
  await goto(p,'P08X')
  await see(p,'빙고 시작');await see(g,'숫자 빙고')
  await shot(p,'optional-practice');await shot(g,'optional-mobile')
  await click(p,'skipBonuses');await p.waitForFunction(()=>v.id==='P08B')
  console.log('Host-only key, B team +7, second key, wrong answer and retry verified')
  console.log('Layout checks',JSON.stringify(issues))
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
 }catch(err){
  for(const [i,p]of pages.entries()){ 
   if(!p.isClosed())await p.screenshot({path:path.join(proof,'bonus-program-failure-'+i+'.png')}).catch(()=>{})
  }
  throw err
 }finally{await browser?.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
