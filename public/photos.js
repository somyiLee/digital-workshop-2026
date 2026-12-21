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
 function release(path,item){
  current.delete(path)
  item.controller.abort()
  if(item.url)URL.revokeObjectURL(item.url)
 }
 function attach(path,nodes){
  const prior=current.get(path)
  if(prior){
   prior.nodes=nodes
   if(prior.url)for(const img of nodes)if(img.src!==prior.url)img.src=prior.url
   return
  }
  const item={nodes,controller:new AbortController()}
  current.set(path,item)
  fetch(path,{cache:'no-store',signal:item.controller.signal}).then(r=>{
   if(!r.ok)throw Error()
   return r.blob()
  }).then(blob=>{
   if(current.get(path)!==item)return
   item.url=URL.createObjectURL(blob)
   for(const img of item.nodes)img.src=item.url
  }).catch(()=>{
   if(current.get(path)!==item)return
   current.delete(path)
   for(const img of item.nodes){
    img.alt='사진을 다시 불러오려면 눌러 주세요.'
    img.onclick=()=>sync()
   }
  })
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
 return {sync}
})()
