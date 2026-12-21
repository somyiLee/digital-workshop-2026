'use strict'
// Only this private link can change media. Never save its key in web storage.
const key=location.hash.slice(1)
history.replaceState(null,'',location.pathname)
const $=s=>document.querySelector(s)
const slots=[],notify=text=>$('#message').textContent=text
const items=()=>slots.filter(s=>s.file)
let busy=false
async function api(path,method='GET',body){
 const headers={Authorization:'Bearer '+key}
 if(body)headers['Content-Type']='application/octet-stream'
 const r=await fetch(path,{headers,method,body,cache:'no-store',credentials:'omit'})
 if(!r.ok)throw Error((await r.json().catch(()=>null))?.error||'사진 등록 링크를 다시 열어 주세요.')
 return r
}
function update(){
 $('#count').textContent=slots.filter(s=>s.ready).length+' / '+slots.length+'장 등록'
 $('#save').disabled=busy||!items().length
 $('#save').textContent=busy?'적용 중…':items().length?items().length+'장 사이트에 적용':'선택한 사진 적용'
 for(const input of document.querySelectorAll('input,.buttons button'))input.disabled=busy
}
function show(s,file){
 const img=s.node.querySelector('img')
 if(s.url)URL.revokeObjectURL(s.url)
 s.url=file?URL.createObjectURL(file):null
 if(file)img.src=s.url
 else img.removeAttribute('src')
 img.hidden=!file
 s.node.querySelector('small').hidden=!!file
 s.node.querySelector('button').hidden=!s.ready&&!s.file
 s.node.querySelector('button').textContent=s.file?'취소':'삭제'
 s.node.classList.toggle('selected',!!s.file)
 update()
}
async function reload(s){
 s.file=null
 show(s,s.ready?await (await api(s.path)).blob():null)
}
async function choose(s,file){
 if(!file)return
 if(file.size>4194304)throw Error(s.name+' 님 사진은 4MB 이하로 선택해 주세요.')
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('JPG, PNG, WebP 사진을 선택해 주세요.')
 const bitmap=await createImageBitmap(file)
 bitmap.close()
 s.file=file
 show(s,file)
 notify('이름과 사진을 확인한 뒤 사이트에 적용해 주세요.')
}
function add(s){
 s.path='/who-photo/'+s.id
 const node=s.node=$('#slot').content.firstElementChild.cloneNode(true)
 node.querySelector('span').textContent=s.id
 node.querySelector('b').textContent=s.name
 node.querySelector('input').onchange=ev=>{
  choose(s,ev.target.files[0]).catch(e=>notify(e.message))
  ev.target.value=''
 }
 node.querySelector('button').onclick=async()=>{
  if(!s.file&&!confirm(s.name+' 님의 등록 사진을 삭제할까요? 이 문항은 이야기로 진행됩니다.'))return
  busy=true;update()
  try{
   if(!s.file){await api(s.path,'DELETE');s.ready=false}
   await reload(s);notify('')
  }catch(e){notify(e.message)}finally{busy=false;update()}
 }
 $('#cards').append(node)
 slots.push(s)
}
$('#multiple').onchange=async ev=>{
 const unmatched=[]
 for(const file of ev.target.files){
  const name=file.name.normalize('NFC')
  const slot=slots.find(s=>name.includes(s.name))||slots.find(s=>name.split('.')[0]===s.id)
  if(!slot||slot.file){unmatched.push(file.name);continue}
  try{await choose(slot,file)}catch{unmatched.push(file.name)}
 }
 ev.target.value=''
 if(unmatched.length)notify('자동으로 연결하지 못한 파일은 각 사람의 사진 선택 버튼으로 등록해 주세요. '+unmatched.join(', '))
}
$('#save').onclick=async()=>{
 if(busy)return
 busy=true;update()
 try{
  for(const s of items()){
   notify(s.name+' 님 사진을 등록하는 중입니다.')
   await api(s.path,'POST',s.file)
   const file=s.file
   s.ready=true;s.file=null;show(s,file)
  }
  notify('사이트에 반영했습니다. 등록한 사진은 해당 문제와 정답을 공개하는 동안에만 게임 화면에 표시됩니다.')
 }catch(e){notify(e.message)}finally{busy=false;update()}
}
async function init(){
 if(!key)throw Error('전용 등록 파일에서 열어 주세요.')
 const list=await (await api('/album')).json()
 for(const item of list)add(item)
 busy=true;update()
 await Promise.all(slots.map(reload))
 busy=false;update()
 $('.tools').hidden=false
 $('#guide').textContent='이름이나 두 자리 문항 번호가 파일명에 있으면 여러 장을 한 번에 연결할 수 있어요. 한 장당 4MB까지 등록할 수 있습니다. 진행자가 공개하면 입장한 누구나 볼 수 있으니 공유에 동의한 사진만 선택해 주세요.'
}
init().catch(e=>$('#guide').textContent=e.message)
