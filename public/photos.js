'use strict'
// Warm only public artwork near its first use. A private quiz photo is fetched
// solely while it is in this viewer's on-air image or authorized host preview.
const workshopPhotos=(()=>{
 const warm=new Set()
 const ahead={
  IN:['flower','air','town-01'],T17:['flower','part2'],T11B:['company-cases'],
  P01:['air'],P02:['childhood-samples'],P03:['childhood-samples','ab'],
  P03B:['ab'],P04:['project-panels'],P12:['team-dinner']
 }
 const current=new Map()
 // Keep the wire markup usable by tabs opened before this loader existed.
 // Only opted-in pages defer the native request to share one private blob.
 const label=text=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><text x="120" y="125" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#344b87">'+text+'</text></svg>')
 const waiting=label('사진을 불러오는 중…'),retry=label('눌러서 사진 다시 보기')
 function prepare(html){
  if(!URL.createObjectURL||typeof AbortController==='undefined')return html
  return html.replace(/ src="(\/who-photo\/\d{2})"/g,' data-photo="$1" src="'+waiting+'"')
 }
 function release(path,item){
  current.delete(path)
  item.controller.abort()
  if(item.url)URL.revokeObjectURL(item.url)
 }
 function failed(path,item){
  if(current.get(path)!==item)return
  release(path,item)
  for(const img of item.nodes){
   img.onerror=null
   img.src=retry
   img.alt='사진을 다시 불러오려면 눌러 주세요.'
   img.onclick=()=>sync()
  }
 }
 function show(path,item){
  for(const img of item.nodes){
   if(img.src===item.url)continue
   img.onerror=()=>{if(img.isConnected)failed(path,item)}
   img.src=item.url
  }
 }
 function attach(path,nodes){
  const prior=current.get(path)
  if(prior){
   prior.nodes=nodes
   if(prior.url)show(path,prior)
   return
  }
  for(const img of nodes)if(img.src===retry){
   img.onclick=null
   img.alt='어린 시절 사진'
   img.src=waiting
  }
  const item={nodes,controller:new AbortController()}
  current.set(path,item)
  fetch(path,{cache:'no-store',signal:item.controller.signal}).then(r=>{
   if(!r.ok)throw Error()
   return r.blob()
  }).then(blob=>{
   if(current.get(path)!==item)return
   item.url=URL.createObjectURL(blob)
   show(path,item)
  }).catch(()=>failed(path,item))
 }
 function sync(id){
  const visible=new Map()
  for(const img of document.querySelectorAll('img[data-photo]')){
   const path=img.dataset.photo
   if(!visible.has(path))visible.set(path,[])
   visible.get(path).push(img)
  }
  for(const [path,item] of current)if(!visible.has(path))release(path,item)
  for(const [path,nodes] of visible)attach(path,nodes)
  if(navigator.connection?.saveData)return
  for(const name of ahead[id]||[]){
   if(warm.has(name))continue
   warm.add(name)
   const img=new Image()
   img.fetchPriority='low'
   img.src='/assets/'+name+'.webp'
  }
 }
 window.addEventListener('pagehide',()=>{for(const [path,item] of current)release(path,item)})
 window.addEventListener('pageshow',ev=>{if(ev.persisted)sync()})
 return {prepare,sync}
})()
