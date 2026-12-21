'use strict'
// Melon 연간 차트 2010~2025, 2026년은 12월 21일 20시 TOP100.
// Apple Music previews stream on demand. Never send a host's own files to the server.
const workshopMusic=(()=>{
 const catalog=[
  [2010, 1, "Bad Girl Good Girl", "미쓰에이", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview116/v4/e3/86/b5/e386b5a9-f591-3d75-5ee6-ac616c9563b4/mzaf_1720172019888900483.plus.aac.p.m4a", "https://music.apple.com/us/album/bad-girl-good-girl/1698478178?i=1698478375"],
  [2011, 1, "Roly-Poly", "티아라", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/22/81/81/22818108-f67e-233f-f5fe-b4c3b29087f8/mzaf_18027937626619316311.plus.aac.p.m4a", "https://music.apple.com/us/album/roly-poly/1804698377?i=1804698378"],
  [2012, 1, "강남스타일", "싸이", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/00/53/c6/0053c6f7-6342-7a3d-37c5-60b896948bdb/mzaf_10727579274479911915.plus.aac.p.m4a", "https://music.apple.com/us/album/gangnam-style/1445144506?i=1445144527"],
  [2013, 3, "NoNoNo", "Apink", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/c3/5d/a1/c35da181-09f8-954f-a400-87c9270e5e89/mzaf_5769828058038053690.plus.aac.p.m4a", "https://music.apple.com/us/album/nonono/1078504175?i=1078504362"],
  [2014, 3, "눈, 코, 입", "태양", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/db/cf/45/dbcf457f-f0d2-85d7-5f50-60593834f792/mzaf_11121971639520306216.plus.aac.p.m4a", "https://music.apple.com/us/album/eyes-nose-lips/1317322300?i=1317322831"],
  [2015, 1, "뱅뱅뱅", "BIGBANG", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/24/38/ec/2438ecc2-0771-6cef-c35f-57966425d0c9/mzaf_4471959493015191793.plus.aac.p.m4a", "https://music.apple.com/us/album/bang-bang-bang/1313175579?i=1313176083"],
  [2016, 1, "CHEER UP", "TWICE", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/3d/50/30/3d5030a5-41ef-aaeb-0bf4-0c7bad2a75ba/mzaf_2690744486775202166.plus.aac.p.m4a", "https://music.apple.com/us/album/cheer-up/1555389971?i=1555389973"],
  [2017, 2, "밤편지", "아이유", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/85/45/de/8545de32-479c-1424-9dce-5694ad9f5235/mzaf_12278878103860208085.plus.aac.p.m4a", "https://music.apple.com/us/album/through-the-night/1229073300?i=1229073406"],
  [2018, 1, "사랑을 했다", "iKON", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/73/29/01/732901ee-14be-612d-5269-5371d3c2518e/mzaf_9641375978379179831.plus.aac.p.m4a", "https://music.apple.com/us/album/love-scenario/1339623377?i=1339623399"],
  [2019, 3, "작은 것들을 위한 시", "방탄소년단", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/0b/8d/84/0b8d84e5-5273-ae21-0c6e-591af6097294/mzaf_16252906211188582302.plus.aac.p.m4a", "https://music.apple.com/us/album/boy-with-luv-feat-halsey/1599171924?i=1599172208"],
  [2020, 1, "아무노래", "지코", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/7f/32/c8/7f32c896-bc1d-ad7e-fe8f-a58168aa82e0/mzaf_13747279039333382096.plus.aac.p.m4a", "https://music.apple.com/us/album/any-song/1494673334?i=1494673344"],
  [2021, 4, "Next Level", "aespa", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview115/v4/43/1e/0a/431e0a24-2c04-e738-2632-87462a20984d/mzaf_3158159453623406671.plus.aac.p.m4a", "https://music.apple.com/us/album/next-level/1567326687?i=1567326688"],
  [2022, 1, "LOVE DIVE", "IVE", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/b1/71/d4/b171d4a4-0446-b7d6-d778-7de6ee31f779/mzaf_13755854455583478875.plus.aac.p.m4a", "https://music.apple.com/us/album/love-dive/1616804151?i=1616804152"],
  [2023, 3, "I AM", "IVE", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/7d/58/dc/7d58dcfe-20ae-643e-d160-2bbb49628383/mzaf_15653119750983230833.plus.aac.p.m4a", "https://music.apple.com/us/album/i-am/1680047093?i=1680047366"],
  [2024, 1, "첫 만남은 계획대로 되지 않아", "TWS", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/ac/8d/97/ac8d9717-2bbf-b1bf-b2e9-476feea6a480/mzaf_11615065500455071115.plus.aac.p.m4a", "https://music.apple.com/us/album/plot-twist/1723932647?i=1723932648"],
  [2025, 11, "like JENNIE", "제니", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/42/dc/06/42dc069a-1683-2d2b-6442-b3655f2b2a97/mzaf_15363406353889961611.plus.aac.p.m4a", "https://music.apple.com/us/album/like-jennie/1800280826?i=1800281048"],
  [2026, 16, "REDRED", "CORTIS", "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/b9/a9/23/b9a92352-f4a2-fd4e-c2de-4985bc38133c/mzaf_7598194542973128311.plus.aac.p.m4a", "https://music.apple.com/us/album/redred/1887671065?i=1887671067"]
 ].map(([year,rank,title,artist,url,link])=>({year,rank,title,artist,url,link}))
 let list=catalog,track=0,offset=0,context,source,controller,cache,sequence=0
 let message='진행자 기기에서 재생'
 const current=()=>list[track]
 function status(text){
  message=text
  const el=document.querySelector('[data-player-status]')
  if(el)el.textContent=text
 }
 function stop(){
  sequence++
  controller?.abort();controller=null
  if(source){source.onended=null;source.stop();source.disconnect();source=null}
  status('진행자 기기에서 재생')
 }
 function choose(index){
  if(!Number.isInteger(index)||!list[index])return
  stop();track=index;offset=0;cache=null
 }
 function files(items){
  if(!items.length)return
  list=Array.from(items,file=>({file,title:file.name.replace(/\.[^.]+$/,'').trim().slice(0,80)||'제목 미정'}))
  choose(0)
 }
 async function load(ctx,item,id){
  if(cache?.item===item)return cache.buffer
  let bytes
  if(item.file)bytes=await item.file.arrayBuffer()
  else{
   controller=new AbortController()
   const timer=setTimeout(()=>{if(sequence===id)controller.abort()},15000)
   try{
    const response=await fetch(item.url,{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
    if(!response.ok)throw Error('Preview unavailable')
    bytes=await response.arrayBuffer()
   }finally{clearTimeout(timer)}
  }
  if(sequence!==id)return
  const buffer=await ctx.decodeAudioData(bytes)
  if(sequence===id)cache={item,buffer}
  return buffer
 }
 // Resume synchronously in the click handler. The audio clock trims the same
 // preview for every clue, independently of network and UI rendering delays.
 async function play(seconds,test=false){
  stop()
  const id=sequence,item=current()
  try{
   const ctx=context??=new (window.AudioContext||window.webkitAudioContext)()
   status(test?'소리 확인 중':'음원 준비 중…')
   await ctx.resume()
   if(id!==sequence)return false
   const buffer=test?null:await load(ctx,item,id)
   if(id!==sequence)return false
   if(!test&&offset>=buffer.duration)throw Error('Offset outside song')
   const input=test?ctx.createOscillator():ctx.createBufferSource()
   if(!test)input.buffer=buffer
   const gain=ctx.createGain(),start=ctx.currentTime+.016
   const length=test?.45:Math.min(seconds||buffer.duration,buffer.duration-offset)
   const fade=Math.min(.014,length/3),level=test?.15:.92
   gain.gain.setValueAtTime(0,start).linearRampToValueAtTime(level,start+fade)
   gain.gain.setValueAtTime(level,start+length-fade).linearRampToValueAtTime(0,start+length)
   input.connect(gain).connect(ctx.destination)
   input.onended=()=>{
    input.disconnect();gain.disconnect()
    if(source===input){source=null;status(test?'확인음 재생 완료':'재생 완료')}
   }
   if(test){input.start(start);input.stop(start+length)}
   else input.start(start,offset,length)
   source=input
   status(test?'소리 확인 중':(seconds?seconds+'초':'전체')+' 재생 중')
   return true
  }catch(err){
   if(id!==sequence)return false
   status('재생 실패 · 연결과 음량 확인')
   throw err
  }
 }
 window.addEventListener('pagehide',stop)
 return {files,choose,play,stop,current,check:()=>play(0,true),reset(){list=catalog;choose(0)},next(){choose((track+1)%list.length)},
  get demo(){return list===catalog},get list(){return list},get index(){return track},get playing(){return !!source},get message(){return message},
  get offset(){return offset},set offset(n){offset=Math.max(0,Math.min(36000,n||0))}}
})()
