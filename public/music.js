'use strict'
// Playback is local to the host tab. Only a revealed title is sent to the room.
const workshopMusic=(()=>{
 const tunes=[
  ['징글 벨','E E E- E E E- E G C D E--- F F F F F E E E E D D E D- G-'],
  ['작은 별','C C G G A A G- F F E E D D C- G G F F E E D- G G F F E E D-'],
  ['환희의 송가','E E F G G F E D C C D E E- D D- E E F G G F E D C C D E D- C C-'],
  ['런던 브리지','G- A G F E F G- D E F- E F G- G- A G F E F G- D- G- E C--'],
  ['생일 축하 노래','G G A- G- c- B-- G G A- G- d- c-- G G g- e- c- B- A- f f e- c- d- c---'],
  ['고요한 밤','G-- A G- E--- G-- A G- E--- d-- d- B--- c-- c- G--- A-- A- c-- B A- G-- A G- E---']
 ]
 const pitches={C:0,D:2,E:4,F:5,G:7,A:9,B:11,c:12,d:14,e:16,f:17,g:19}
 const demo=tunes.map(([title,notes])=>({title,notes}))
 let list=demo,track=0,offset=0,context,source,url,timer,playing=false
 const current=()=>list[track]
 const setPlaying=on=>{
  playing=on
  const el=document.querySelector('[data-player-status]')
  if(el)el.textContent=on?'재생 중':'진행자 기기에서 재생'
 }
 function stop(){
  clearTimeout(timer)
  if(source instanceof HTMLAudioElement)source.pause()
  else if(source){source.onended=null;source.stop()}
  if(url)URL.revokeObjectURL(url)
  url=null;source=null;setPlaying(false)
 }
 // Short, locally synthesized piano phrases let the host rehearse without audio files.
 function phrase(ctx,notes){
  const sounds=notes.split(' '),step=.32
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*(notes.replaceAll(' ','').length*step+.6)),ctx.sampleRate)
  const data=buffer.getChannelData(0)
  let at=0
  for(const note of sounds){
   const freq=261.625565*2**(pitches[note[0]]/12),length=note.length*step
   for(let i=0;i<ctx.sampleRate*(length+.44);i++){
    const t=i/ctx.sampleRate,p=2*Math.PI*t*freq
    const env=Math.min(t*180,1)*Math.exp(-2.8*t-14*Math.max(0,t-length*.85))
    data[Math.round(at*ctx.sampleRate)+i]+=.28*env*(Math.sin(p)+.34*Math.sin(2*p)+.14*Math.sin(3*p))
   }
   at+=length
  }
  return buffer
 }
 function choose(index){
  stop();track=index;offset=0
 }
 function files(items){
  if(!items.length)return
  list=Array.from(items,file=>({file,title:file.name.replace(/\.[^.]+$/,'').trim().slice(0,80)||'제목 미정'}))
  choose(0)
 }
 async function play(seconds){
  stop()
  const item=current()
  if(item.file){
   url=URL.createObjectURL(item.file)
   const audio=source=new Audio(url)
   audio.currentTime=offset
   audio.onended=()=>{if(audio===source)stop()}
   await audio.play()
   if(audio!==source)return false
   if(seconds)timer=setTimeout(stop,seconds*1000)
  }else{
   const ctx=context??=new AudioContext()
   const input=source=ctx.createBufferSource()
   await ctx.resume()
   if(source!==input)return false
   input.buffer=phrase(ctx,item.notes)
   input.connect(ctx.destination)
   input.onended=()=>{if(source===input){source=null;setPlaying(false)}}
   input.start(0,0,seconds||input.buffer.duration)
  }
  setPlaying(true);return true
 }
 window.addEventListener('pagehide',stop)
 return {files,choose,play,stop,current,reset(){list=demo;choose(0)},next(){choose((track+1)%list.length)},
  get demo(){return list===demo},get list(){return list},get index(){return track},get playing(){return playing},
  get offset(){return offset},set offset(n){offset=Math.max(0,Math.min(36000,n||0))}}
})()
