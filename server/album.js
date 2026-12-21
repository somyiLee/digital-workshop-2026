'use strict'
const {timingSafeEqual}=require('node:crypto')
const maxBytes=4*1024*1024

function editor(header){
 const secret=process.env.WORKSHOP_PHOTO_ADMIN
 if(!secret||!header)return false
 const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(header)
 return expected.length===actual.length&&timingSafeEqual(expected,actual)
}
function imageType(bytes){
 if(bytes.subarray(0,3).equals(Buffer.from([255,216,255])))return 'image/jpeg'
 if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png'
 if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'image/webp'
}
async function readFile(req,refuse){
 const limit=()=>refuse(413,'사진 한 장은 4MB까지 등록할 수 있습니다.')
 if(Number(req.headers['content-length'])>maxBytes)limit()
 if(!req.headers['content-type']?.startsWith('application/octet-stream'))refuse(415,'파일 형식을 확인해 주세요.')
 if(Buffer.isBuffer(req.body)){
  if(req.body.length>maxBytes)limit()
  return req.body
 }
 const parts=[]
 let size=0
 for await(const part of req){
  if((size+=part.length)>maxBytes)limit()
  parts.push(part)
 }
 return Buffer.concat(parts)
}

module.exports=async function album({req,res,route,db,room,c,origin,send,refuse}){
 const admin=editor(req.headers.authorization)
 const notFound=()=>refuse(404,'사진을 열 수 없습니다.')
 if(route==='/album'){
  if(!admin||req.method!=='GET')return notFound()
  const {state}=await db.update()
  return send(room.conf.who.flatMap((x,i)=>x.managed?[{
   id:String(i+1).padStart(2,'0'),name:x.choices['ABC'.indexOf(x.answer)],ready:!!state.photoSlots?.[i]
  }]:[]))
 }
 const i=Number(route.slice(-2))-1,item=room.conf.who[i]
 if(!item?.managed||!item.photoApproved)return notFound()
 if(req.method==='GET'){
  const {state:s}=await db.update()
  const onAir=!s.paused&&!s.bonus&&s.id==='P03'&&Math.floor(s.step/2)===i
  const signedIn=c.ah===s.control||c.as===s.screen||(c.am&&s.players.some(p=>p.token===c.am))
  if(!s.photoSlots?.[i]||(!admin&&!(onAir&&signedIn)))return notFound()
  const {body}=await db.readPhoto(i)
  if(!body?.data)return notFound()
  const bytes=Buffer.from(body.data,'base64'),type=imageType(bytes)
  if(!type)return notFound()
  res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length,'Cross-Origin-Resource-Policy':'same-origin'})
  return res.end(bytes)
 }
 if(!admin||req.headers.origin!==origin)return notFound()
 if(req.method==='DELETE')await db.writePhoto(i,null)
 else if(req.method==='POST'){
  const bytes=await readFile(req,refuse)
  if(!imageType(bytes))refuse(415,'JPG, PNG 또는 WebP 사진을 선택해 주세요.')
  await db.writePhoto(i,{data:bytes.toString('base64')})
 }else return notFound()
 return send({ok:true})
}
