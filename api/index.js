'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {setTimeout:sleep}=require('node:timers/promises')
const {room,database,presenter,resetRoom}=require('../server/cloud')
const {join}=require('../server/room')
const album=require('../server/album')
let db
const files={'/album.html':'text/html','/album.js':'text/javascript','/album.css':'text/css','/photos.js':'text/javascript','/play.css':'text/css','/music.js':'text/javascript','/bonus.js':'text/javascript','/bonus.css':'text/css','/workshop.js':'text/javascript','/air.css':'text/css','/games.css':'text/css','/hall.css':'text/css','/live.css':'text/css'}
const refuse=(status,message)=>{throw Object.assign(Error(message),{status})}
function actor(c,role,s){
 if(role==='H'&&c.ah===s.control)return 'H'
 if(role==='S'&&c.as===s.screen)return 'S'
 if(role==='M'&&c.am){
  const p=s.players.find(p=>p.token===c.am)
  if(p)return p.id
 }
 refuse(401,'다시 입장해 주세요.')
}
function apply(fn){
 try{return fn()}catch(e){if(e.status)throw e;refuse(400,e.message)}
}
module.exports=async function handler(req,res){
 const send=(body,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body))}
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://audio-ssl.itunes.apple.com; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
 try{
  if(!process.env.WORKSHOP_CONFIG)return send({error:'배포 설정이 필요합니다.'},503)
  const cfg=JSON.parse(process.env.WORKSHOP_CONFIG)
  if(!cfg.secret)throw Error('Missing credentials')
  db??=database(cfg,process.env.WORKSHOP_TEST_ROOM||'live')
  const origin='https://'+req.headers.host
  const url=new URL(req.url,origin),route=url.pathname
  const c=Object.fromEntries((req.headers.cookie||'').split(';').map(item=>item.trim().split('=')))
  const cookie=(name,value)=>res.setHeader('Set-Cookie',name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800')
  const get=req.method==='GET'
  if(get&&route==='/'){res.writeHead(302,{Location:'/m'});return res.end()}
  const html=['/host','/screen','/m'].includes(route)
  const asset=/^\/assets\/[a-z0-9-]+\.(?:png|webp)$/.test(route)
  if(get&&(html||Object.hasOwn(files,route)||asset)){
   const file=path.join(process.cwd(),'public',html?'workshop.html':route)
   if(!fs.existsSync(file))return send({},404)
   if(asset)res.setHeader('Cache-Control','private, max-age=3600')
   res.writeHead(200,{'Content-Type':asset?(route.endsWith('.webp')?'image/webp':'image/png'):(html?'text/html':files[route])+'; charset=utf-8'})
   return res.end(html?fs.readFileSync(file,'utf8').replace('<html ', '<html data-cloud '):fs.readFileSync(file))
  }
  if(route==='/album'||/^\/who-photo\/\d{2}$/.test(route)){
   return await album({req,res,route,db,room,c,origin,send,refuse})
  }
  if(!['/session','/action','/events','/preview'].includes(route))return send({},404)
  if(get&&route==='/events'){
   const role=url.searchParams.get('role')
   const deadline=Date.now()+49000
   let last='',beat=0,who,render,prefix=''
   while(!res.destroyed&&!res.writableEnded&&Date.now()<deadline){
    const mark=who!==undefined&&Date.now()>=beat
    const {state:s,active}=await db.update(null,mark?prefix+String(who):undefined,!!last)
    if(mark)beat=Date.now()+10000
    prefix=s.generation?s.generation+':':''
    try{who=actor(c,role,s)}catch(err){
     if(err.status!==401)throw err
     if(!res.headersSent)res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8'})
     return res.end('data: {"reset":true}\n\n')
    }
    if(!render){
     render=presenter(origin)
     res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no'})
     res.write('retry: 400\n\n')
    }
    const tag=s.rev+':'+active.join(',')
    if(tag!==last){
     const online=new Set(active.filter(v=>/^\d+$/.test(v)).map(Number))
     const view=render.forActor(s,who,render.status(s,online.size),online,Number(active.includes('S')))
     res.write('data: '+JSON.stringify(view)+'\n\n')
     last=tag
    }else if(mark)res.write(': ping\n\n')
    await sleep(550)
   }
   return res.end()
  }
  if(req.method!=='POST'||req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))refuse(403,'허용되지 않은 요청입니다.')
  if(Number(req.headers['content-length'])>12000)refuse(413,'요청이 너무 큽니다.')
  let a=req.body
  if(a===undefined){let raw='';for await(const chunk of req)raw+=chunk;a=JSON.parse(raw)}
  if(!a||JSON.stringify(a).length>12000)refuse(400,'입력값을 확인해 주세요.')
  if(route==='/session'&&a.role==='M'){
   if(!c.am&&!Object.hasOwn(a,'name'))refuse(401,'닉네임을 입력해 주세요.')
   if(Object.hasOwn(a,'name')){
    const {result}=await db.update(s=>apply(()=>join(s,a.name,c.am?s.players.find(p=>p.token===c.am)?.id:null).token))
    cookie('am',result)
    return send({ok:true})
   }
  }
  if(route==='/action'){
   const {state}=await db.update(s=>apply(()=>{
    const who=actor(c,a.role,s)
    if(a.type!=='reset')return room.act(s,who,a)
    if(who!=='H'||a.confirm!==true||a.epoch!==s.epoch)refuse(403,'현재 진행자 화면에서 초기화를 확인해 주세요.')
    resetRoom(s)
   }))
   return send({ok:true,rev:state.rev})
  }
  const {state:s,active}=await db.update()
  if(route==='/session'){
   if(a.role==='H')cookie('ah',s.control)
   else if(a.role==='S')cookie('as',s.screen)
   else actor(c,a.role,s)
   return send({ok:true})
  }
  if(route==='/preview'&&actor(c,a.role,s)==='H'&&room.index.some(x=>x.id===a.id)&&Number.isInteger(a.step)&&room.map[a.id].steps[a.step]){
   const v=presenter(origin)
   return send({html:v.preview(s,a.id,a.step,active.filter(x=>/^\d+$/.test(x)).length),...v.notes({...s,id:a.id,step:a.step,until:0,left:0})})
  }
  refuse(403,'권한이 없습니다.')
 }catch(e){
  if(res.headersSent)return res.end()
  if(!e.status)console.error(e.name,e.message.slice(0,80))
  send({error:e.status?e.message:'연결을 다시 확인해 주세요.'},e.status||503)
 }
}
