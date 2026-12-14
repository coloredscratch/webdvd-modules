const music=(()=>{
 const dialog=document.body.appendChild(document.createElement('dialog'))
 dialog.id='musicPanel'
 dialog.setAttribute('aria-label','Audio Player')
 const player=video
 dialog.innerHTML='<div class="row"><h2>Tracks</h2><button class="round" aria-label="Close"></button></div><output aria-live="polite"></output><div class="musicActions"><button title="Open tracks" aria-label="Open tracks"></button><button title="Open folder" aria-label="Open folder"></button></div><div id="musicList"></div><input hidden multiple type="file" accept="audio/*,.cue,.bin,.cda"><input hidden type="file" webkitdirectory>'
 const status=dialog.querySelector('output'),queue=$('#musicList')
 const details=document.createElement('div')
 details.id='nowPlaying'
 details.innerHTML='<strong></strong><small></small><progress max="1" value="0" aria-label="Track progress"></progress>'
 $('#empty').append(details)
 const progress=details.querySelector('progress')
 function paint(){
  const t=tracks[index]
  if(!t)return
  const next=tracks[index+1]
  const end=next?.file===t.file?next.start:player.duration
  const duration=Number.isFinite(end)?Math.max(0,end-t.start):0
  const elapsed=Math.max(0,player.currentTime-t.start)
  progress.value=duration?Math.min(1,elapsed/duration):0
  $('time').textContent=clock(elapsed)+(duration?' / '+clock(duration):'')
  details.firstChild.textContent=t.title
  details.querySelector('small').textContent=(t.artist?t.artist+'  ·  ':'')+'Track '+(index+1)+' of '+tracks.length+'  ·  '+t.file.name.split('.').pop().toUpperCase()
  document.body.classList.toggle('songPlaying',!player.paused&&!player.ended)
  clearTimeout(wake.timer)
  document.body.classList.remove('idle')
 }
 for(const event of ['play','pause','durationchange','progress','timeupdate','loadedmetadata','ended'])player.addEventListener(event,paint)
 const menu=$('#menu'),originalMenu=menu.onclick
 menu.onclick=()=>index>=0?show():originalMenu()
 for(const [selector,delta] of [['#prev',-1],['#next',1]]){
  const el=$(selector),original=el.onclick
  el.onclick=()=>index>=0?play(Math.max(0,index+delta)):original()
 }
 const toggleSong=()=>player.paused?player.play().catch(()=>line.value='Unable to play this track'):player.pause()
 for(const el of [$('#play'),$('.disc')]){
  const original=el.onclick
  el.onclick=()=>index>=0?toggleSong():original()
 }
 player.addEventListener('ended',()=>{if(index>=0)play(index+1)})
 player.addEventListener('error',()=>{if(index>=0)line.value='Cannot play '+tracks[index].file.name})
 function begin(){
  clearSubtitles();reset();clearTray();discardPrime();lockExport()
  titles=[];discProtected=checkingDisc=false
  document.body.classList.add('loaded','musicMode')
  $('#stop').hidden=false
  menu.title='Tracks';menu.setAttribute('aria-label','Tracks')
  $('.disc').setAttribute('aria-label','Play or pause track')
  if(dialog.open)dialog.close()
 }
 function clear(){
  version++
  if(index<0)return
  document.body.classList.remove('musicMode','songPlaying')
  menu.title='Sections';menu.setAttribute('aria-label','Sections')
  $('.disc').setAttribute('aria-label','Open DVD folder')
  if(url)URL.revokeObjectURL(url)
  url=null;tracks=[];index=-1;queue.replaceChildren();status.textContent=''
 }
 const toggle=$('#musicToggle'),launch=$('#musicLaunch'),key='webdvd.audio.enabled'
 let tracks=[],index=-1,url,version=0
 const enabled=()=>toggle.getAttribute('aria-checked')==='true'
 function update(on){
  toggle.setAttribute('aria-checked',String(on))
  launch.disabled=!on
  launch.title=on?'Open tracks':'Enable Audio Player'
  if(!on&&index>=0)$('#stop').click()
 }
 try{update(localStorage.getItem(key)==='1')}catch{}
 toggle.onclick=()=>{
  update(!enabled())
  try{localStorage.setItem(key,enabled()?'1':'0')}catch{}
 }
 function show(){
  if(panel.open)panel.close()
  status.textContent=tracks[index]?.title||""
  if(!dialog.open)dialog.showModal()
 }
 launch.onclick=show
 const close=dialog.querySelector('.round')
 icon(close,'close')
 close.onclick=()=>closePanel(dialog)
 dialog.oncancel=e=>{e.preventDefault();closePanel(dialog)}
 function play(i){
  const t=tracks[i]
  if(!t)return
  if(dialog.open)dialog.close()
  if(index>=0)queue.children[index].removeAttribute('aria-current')
  index=i
  queue.children[i].setAttribute('aria-current','true')
  queue.children[i].scrollIntoView({block:'nearest'})
  status.textContent=t.title
  if(url)URL.revokeObjectURL(url)
  player.src=url=URL.createObjectURL(t.file)
  player.currentTime=t.start
  player.playbackRate=Number(rate.value)
  line.value='Audio Player'
  paint()
  player.play().catch(err=>{if(err.name!=='AbortError'&&tracks[index]===t)line.value=err.name==='NotAllowedError'?'Press play to start.':'Cannot play '+t.file.name})
 }
 player.addEventListener('timeupdate',()=>{
  if(index<0)return
  const file=tracks[index].file
  let i=index
  while(tracks[i+1]?.file===file&&player.currentTime>=tracks[i+1].start)i++
  while(tracks[i-1]?.file===file&&player.currentTime<tracks[i].start)i--
  if(i===index)return
  queue.children[index].removeAttribute('aria-current')
  index=i
  queue.children[index].setAttribute('aria-current','true')
  status.textContent=tracks[index].title;paint()
 })
 const audioFile=f=>/\.(wav|flac|mp3|m4a|aac|opus|oga|ogg|aif|aiff)$/i.test(f.name)
 async function title(file){
  const fallback=file.name.replace(/\.[^.]+$/,'')
  if(!/\.mp3$/i.test(file.name))return fallback
  try{
   const b=new Uint8Array(await file.slice(0,131072).arrayBuffer())
   const str=(p,n)=>String.fromCharCode(...b.subarray(p,p+n))
   if(str(0,3)==='ID3'&&[3,4].includes(b[3])){
    for(let i=10;i+10<b.length;){
     const n=b.subarray(i+4,i+8).reduce((s,v)=>s*(b[3]===4?128:256)+v,0)
     if(!n||i+10+n>b.length)break
     if(str(i,4)==='TIT2'){
      const encoding=['windows-1252','utf-16','utf-16be','utf-8'][b[i+10]]
      return new TextDecoder(encoding).decode(b.subarray(i+11,i+10+n)).replace(/\0/g,'').trim().slice(0,180)||fallback
     }
     i+=10+n
    }
   }
  }catch{}
  return fallback
 }
 let pointers=[]
 const toc=document.createElement('div')
 toc.id='cdTracks';toc.hidden=true
 queue.before(toc)
 function showPointers(){
  toc.replaceChildren()
  for(const row of pointers){
   const item=document.createElement('div'),time=document.createElement('time')
   time.textContent=clock(row.length/75)
   item.append(row.title,time);toc.append(item)
  }
  toc.hidden=!pointers.length;queue.hidden=!!pointers.length
 }
 function warn(message){
  show();showPointers();status.textContent=message
  return true
 }
 async function open(files){
  if(!enabled()||files.some(f=>/\.(vob|ifo|iso|mp4|mkv)$/i.test(f.name)))return false
  const audio=files.filter(audioFile).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))
  const bins=files.filter(f=>/\.bin$/i.test(f.name))
  const shortcuts=files.filter(f=>/\.cda$/i.test(f.name))
  const sheets=files.filter(f=>/\.cue$/i.test(f.name))
  if(!audio.length&&!shortcuts.length&&!sheets.length&&!bins.length)return false
  const id=++version
  let items=[]
  try{
   if(sheets.length>1)return warn('Select one CUE sheet and its audio files.')
   if(sheets.length)items=await cdAudio.cue(sheets[0],files)
   else if(!audio.length){
    if(shortcuts.length){
     const rows=await cdAudio.cda(shortcuts)
     if(id!==version)return true
     pointers=rows
     if(!rows.length)return warn('This CD exposes only .cda shortcuts. Choose audio files to play tracks.')
    }
    if(!bins.length)return warn(pointers.length+' CD tracks · '+clock(pointers.reduce((n,t)=>n+t.length,0)/75)+'. These .cda files contain timing only. Open the matching audio BIN to play.')
    if(!pointers.length||bins.length!==1)return warn('Choose the BIN and CUE together, or select all matching .cda files with one audio BIN.')
    items=cdAudio.pair(pointers,bins[0])
   }
  }catch(error){
   if(id!==version)return true
   return warn(error.name==='Error'?error.message:'Cannot read the selected disc files. Try selecting them again.')
  }
  if(id!==version||!enabled())return true
  pointers=[];showPointers()
  begin()
  const own=version
  const tagged=items.length>0
  tracks=tagged?items:audio.map(file=>({file,start:0,title:file.name.replace(/\.[^.]+$/,'')}))
  tracks.forEach((track,i)=>{
   const b=document.createElement('button')
   b.textContent=(i+1)+' · '+track.title
   b.onclick=()=>play(i)
   queue.append(b)
  })
  play(0)
  if(!tagged)for(const [i,t] of tracks.entries()){
   const name=await title(t.file)
   if(version!==own)return true
   t.title=name;queue.children[i].textContent=(i+1)+' · '+name
   if(index===i&&!player.error){status.textContent=name;paint()}
  }
  return true
 }
 dialog.querySelectorAll('input').forEach((input,i)=>{
  const button=dialog.querySelectorAll('.musicActions button')[i]
  icon(button,i?'folder':'documentRounded')
  button.onclick=()=>input.click()
  input.onchange=async()=>{
   const files=Array.from(input.files);input.value=''
   if(files.length&&!await open(files))status.textContent='Choose audio tracks or an audio folder.'
  }
 })
 return {open,dialog,clear}
})()
