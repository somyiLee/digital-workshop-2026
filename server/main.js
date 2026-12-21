'use strict'
const http=require('node:http')
const path=require('node:path')
const fs=require('node:fs')
const os=require('node:os')
const {DatabaseSync}=require('node:sqlite')
const {createRoom,initial,check,join}=require('./room')
const views=require('./views')
const createPractice=require('./practice')
const root=path.resolve(__dirname,'..')
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,''))
const local=ip=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip)
function launch({port=8787,bind='127.0.0.1',dbPath,config,base,practiceBingo,practiceResume=practiceBingo,cookiePrefix='',photoDir=path.join(root,'data','who')}={}){
 const conf=config||read(fs.existsSync(path.join(root,'event.json'))?'event.json':'event.sample.json')
 const room=createRoom(conf)
 const photos=new Map()
 for(const [index,{photo}] of conf.who.entries()){
  if(!photo||photo==='sample')continue
  const file=path.join(photoDir,photo)
  check(fs.existsSync(file)&&fs.statSync(file).isFile(),photo+' 사진 파일을 data/who 폴더에서 확인해 주세요.')
  // Keep one copy in memory. Every HTTP request still checks role and on-air state.
  photos.set(index,{bytes:fs.readFileSync(file),ext:path.extname(file)})
 }
 if(!dbPath){
  fs.mkdirSync(path.join(root,'data'),{recursive:true})
  dbPath=path.join(root,'data',conf.mode==='리허설'?'rehearsal.sqlite':'event.sqlite')
 }
 const db=new DatabaseSync(dbPath)
 db.exec('PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS room(id INTEGER PRIMARY KEY, body TEXT NOT NULL)')
 const row=db.prepare('SELECT body FROM room WHERE id=1').get()
 let state=row?JSON.parse(row.body):initial(conf)
 const save=db.prepare('INSERT OR REPLACE INTO room VALUES (1,?)')
 // Keep names, assigned cards, scores and existing sessions when upgrading the rehearsal DB.
 if(!row||room.upgrade(state)||state.players.some(p=>'pin' in p)){
  for(const p of state.players)delete p.pin
  save.run(JSON.stringify(state))
 }
 let render,practice
 const streams=new Map()
 function presence(){
  const online=new Set(),screens=new Set()
  for(const [r,id]of streams){if(Number.isInteger(id))online.add(id);if(id==='S')screens.add(r)}
  return {online,screens:screens.size}
 }
 function broadcast(reset=false){
  const {online,screens}=presence()
  const view=render.status(state,online.size),cache=new Map()
  for(const [res,id]of streams){
   if(!cache.has(id)){
    const data=render.forActor(state,id,view,online,screens)
    if(reset)data.reset=true
    cache.set(id,'data: '+JSON.stringify(data)+'\n\n')
   }
   if(res.writableLength>1000000){res.destroy();continue}
   res.write(cache.get(id))
  }
 }
 function commit(draft,reset=false){
  draft.rev++
  save.run(JSON.stringify(draft))
  state=draft
  if(reset){
   // Detach old participant streams before broadcasting. Seat numbers can be reused immediately.
   for(const [res,id] of streams)if(Number.isInteger(id)){
    streams.delete(res)
    res.end('data: {"reset":true}\n\n')
   }
  }
  broadcast(reset)
 }
 function tick(){
  const now=Date.now()
  if(room.due(state,now)){
   const d=structuredClone(state)
   if(room.tick(d,now))commit(d)
  }
 }
 const clock=setInterval(()=>{
  tick()
  if(practice)practice.tick()
 },200)
 const ping=setInterval(()=>{for(const res of streams.keys())res.write(': ping\n\n')},14000)
 const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(v=>v.trim().split('='))
  .filter(([key])=>key.startsWith(cookiePrefix)).map(([key,value])=>[key.slice(cookiePrefix.length),value]))
 const auth=(req,role)=>{
  const c=cookies(req)
  if(role==='H'&&c.ah===state.control)return 'H'
  if(role==='S'&&c.as===state.screen)return 'S'
  if(role==='M'&&c.am){const p=state.players.find(o=>o.token===c.am);if(p)return p.id}
  return null
 }
 const setCookie=(res,key,value)=>res.setHeader('Set-Cookie',cookiePrefix+key+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800')
 const files=new Map(['air.css','play.css','live.css','workshop.js','photos.js','workshop.html','hall.css','games.css','bonus.css','bonus.js','music.js',...fs.readdirSync(path.join(root,'public/assets')).filter(n=>/\.(png|webp)$/.test(n)).map(n=>'assets/'+n)].map(f=>['/'+f,path.join(root,'public',f)]))
 const mime={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}
 const srv=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://audio-ssl.itunes.apple.com; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
  const send=(v,n=200)=>{res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(v))}
  try{
   const url=new URL(req.url,'http://localhost')
   const route=url.pathname,ip=req.socket.remoteAddress,isLocal=local(ip)&&/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host)
   const training=route==='/practice'||route.startsWith('/practice/')
   if(training&&!isLocal)return send({error:'발표 연습은 서버 노트북에서만 열 수 있습니다.'},403)
   if(training&&!practice)practice=createPractice('http://127.0.0.1:'+srv.address().port,practiceResume)
   if(req.method==='GET'){
    if(/^\/who-photo\/\d{2}$/.test(route)){
     const index=Number(route.slice(-2))-1,file=photos.get(index)
     const onAir=!state.bonus&&!state.paused&&state.id==='P03'&&Math.floor(state.step/2)===index
     if(!file||!(auth(req,'H')==='H'||onAir&&(auth(req,'S')==='S'||Number.isInteger(auth(req,'M')))))
      return send({error:'사진을 열 수 없습니다.'},404)
     // Real photos never enter the public assets directory or the practice room.
     res.writeHead(200,{'Content-Type':mime[file.ext],'Content-Length':file.bytes.length})
     return res.end(file.bytes)
    }
    if(route==='/practice/state'){
     const q=url.searchParams
     return send(practice.snapshot(q.get('role'),Number(q.get('seat')),Number(q.get('rev')??-1)))
    }
    if(route==='/practice/m')res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://audio-ssl.itunes.apple.com; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'")

    if(route==='/'){res.writeHead(302,{Location:isLocal?'/host':'/m'});return res.end()}
    if(route==='/events'){
     const id=auth(req,url.searchParams.get('role'))
     if(id===null)return send({error:'다시 입장해 주세요.'},401)
     res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8',Connection:'keep-alive','X-Accel-Buffering':'no'})
     res.write('retry: 1200\n\n');streams.set(res,id)
     res.once('close',()=>{if(streams.delete(res)&&streams.size)broadcast()})
     return broadcast()
    }
    const file=files.get(['/host','/screen','/m','/practice','/practice/screen','/practice/m'].includes(route)?'/workshop.html':route)
    if(!file)return send({error:'페이지를 찾을 수 없습니다.'},404)
    if(/\.(png|webp)$/.test(file))res.setHeader('Cache-Control','private, max-age=86400')
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]})
    return fs.createReadStream(file).pipe(res)
   }
   if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return send({error:'허용되지 않은 요청입니다.'},403)
   let raw='',len=0;req.setEncoding('utf8')
   for await(const chunk of req){len+=chunk.length;check(len<12000,'요청이 너무 큽니다.');raw+=chunk}
   const a=JSON.parse(raw)
   if(training)return send(practice.handle(route,a))
   if(route==='/session'){
    // Both consoles are open on every device. A role cookie keeps their requests separate.
    if(a.role==='H'){setCookie(res,'ah',state.control);return send({ok:true})}
    if(a.role==='S'){setCookie(res,'as',state.screen);return send({ok:true})}
    if(a.role==='M'&&Object.hasOwn(a,'name')){
     const d=structuredClone(state)
     const p=join(d,a.name,auth(req,'M'))
     commit(d)
     setCookie(res,'am',p.token)
     return send({ok:true})
    }
    if(auth(req,a.role)===null){
     if(a.role==='M'&&cookies(req).am)res.setHeader('Set-Cookie',cookiePrefix+'am=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0')
     return send({error:'닉네임을 입력해 주세요.'},401)
    }
    return send({ok:true})
   }
   const actor=auth(req,a.role)
   if(actor===null)return send({error:'다시 입장해 주세요.'},401)
   if(route==='/preview'&&actor==='H'){
    check(room.index.some(o=>o.id===a.id))
    check(Number.isInteger(a.step)&&room.map[a.id].steps[a.step])
    return send({html:render.preview(state,a.id,a.step,presence().online.size),...render.notes({...state,id:a.id,step:a.step,until:0,left:0})})
   }
   if(route!=='/action'||actor==='S'&&!['slide','focusQuestion'].includes(a.type))return send({error:'조작할 수 없습니다.'},403)
   tick()
   const d=structuredClone(state)
   room.act(d,actor,a)
   commit(d,actor==='H'&&a.type==='reset')
   return send({ok:true,rev:d.rev})
  }catch(err){if(!res.headersSent)send({error:err.message},400);else res.destroy()}
 })
 return new Promise((resolve,reject)=>{
  srv.on('error',err=>{clearInterval(clock);clearInterval(ping);db.close();reject(err)})
  srv.listen(port,bind,()=>{
   const port=srv.address().port,here='http://127.0.0.1:'+port
   // Prefer a Wi-Fi interface when the laptop also has a wired or virtual adapter.
   let interfaces={}
   if(bind!=='127.0.0.1'){
    try{interfaces=os.networkInterfaces()}catch{console.warn('Wi-Fi 주소를 자동으로 확인하지 못했습니다. 참여 주소를 직접 확인해 주세요.')}
   }
   const lans=Object.entries(interfaces)
    .sort(([a],[b])=>Number(/wi-?fi|wlan|무선/i.test(b))-Number(/wi-?fi|wlan|무선/i.test(a)))
    .flatMap(([,addresses])=>addresses)
    .filter(a=>a.family==='IPv4'&&!a.internal&&!a.address.startsWith('169.254.'))
    .map(a=>'http://'+a.address+':'+port)
   const origins=Array.from(new Set([base,...(bind==='127.0.0.1'?[]:lans),here].filter(Boolean)))
   if(state.addresses>=origins.length)state.addresses=0
   render=views(room,origins.map(t=>t+'/m'),origins[0]+'/screen')
   resolve({origin:here,urls:origins,close:()=>{clearInterval(clock);clearInterval(ping);for(const r of streams.keys())r.end();streams.clear();srv.close();srv.closeAllConnections();db.close()}})
  })
 })
}
module.exports={launch}
const separate=process.argv.includes('--separate')
if(require.main===module&&separate)fs.mkdirSync(path.join(root,'data'),{recursive:true})
if(require.main===module)launch({port:Number(process.env.PORT||(separate?8788:8787)),
 practiceResume:process.argv.includes('--resume-practice')?read('data/practice-program-resume.json'):
  process.argv.includes('--resume-practice-bingo')?read('data/practice-bingo-resume.json'):undefined,
 cookiePrefix:separate?'workshop_v4_':'',dbPath:separate?path.join(root,'data','workshop-v4.sqlite'):undefined,bind:process.argv.includes('--lan')?'0.0.0.0':'127.0.0.1',base:process.env.PUBLIC_ORIGIN}).then(app=>{
 if(process.platform==='darwin'&&process.argv.includes('--open-host')){
  require('node:child_process').execFile('/usr/bin/open',[app.origin+'/host'],err=>{
   if(err)console.warn('브라우저에서 위 진행자 주소를 직접 열어 주세요.')
  })
 }
 console.log('Air · 진행자 '+app.origin+'/host\n공용 '+app.origin+'/screen\n참여 '+app.urls.map(u=>u+'/m').join('  '))
}).catch(e=>{console.error(e.code==='EADDRINUSE'?'이미 같은 포트에 실행 중인 서버가 있습니다.':e);process.exitCode=1})
