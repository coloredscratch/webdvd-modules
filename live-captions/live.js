// First-party module. Only this code sees PCM. Guest modules keep the existing API.
;(()=>{
 const entry=$('#ccModule'),main=$('main')
 const button=document.createElement('button')
 button.id='ccButton'
 button.title='Live captions'
 button.setAttribute('aria-label',button.title)
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5 4h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm6 6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-1H9v1H7v-4h2v1h2zm8 0a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-1h-2v1h-2v-4h2v1h2z"/></svg>'
 const words=document.createElement('div'),dialog=document.createElement('dialog')
 words.id='liveWords';dialog.id='ccPanel'
 dialog.setAttribute('aria-label','Live captions')
 dialog.innerHTML='<div class="row"><h2>Live captions</h2><button class="round" aria-label="Close"></button></div><div id="ccPreview"><span>Live captions</span></div><div class="ccRow"><div>English<small id="ccState" role="status"></small></div><button id="ccSwitch" role="switch" aria-label="Transcribe audio"></button></div>'
 $('#settings').before(button);main.append(words);document.body.append(dialog)
 const state=$('#ccState'),toggle=$('#ccSwitch'),exit=dialog.querySelector('.round')
 icon(exit,'close')
 exit.onclick=()=>closePanel(dialog)
 dialog.oncancel=e=>{e.preventDefault();closePanel(dialog)}
 dialog.addEventListener('keydown',e=>e.stopPropagation())
 button.onclick=()=>{dialog.showModal();wake()}
 const id='webdvd.live.v1'
 const errorText=document.createElement('small')
 errorText.setAttribute('role','alert')
 errorText.hidden=true
 toggle.parentElement.after(errorText)
 let downloaded=false
 try{downloaded=localStorage.getItem('webdvd.speech.en.015')==='ready'}catch{}
 function modelSize(){state.textContent=downloaded?'':'41 MB';state.hidden=downloaded}
 modelSize()
 const preferences={enabled:false,Size:'Medium',Text:'White',Background:'Smoke',Position:'Bottom',Dialogue:'Original'}
 const choices={Size:['Small','Medium','Large'],Text:['White','Mint','Gold'],Background:['Smoke','Black','Clear'],Position:['Bottom','Top'],Dialogue:['Original','Voice focus']}
 try{
  const saved=JSON.parse(localStorage.getItem(id))
  preferences.enabled=saved?.enabled===true
  for(const [k,values] of Object.entries(choices))if(values.includes(saved?.[k]))preferences[k]=saved[k]
 }catch{}
 function apply(save=true){
  if(save)
  try{localStorage.setItem(id,JSON.stringify(preferences))}catch{}
  button.hidden=!preferences.enabled
  entry.setAttribute('aria-checked',String(preferences.enabled))
  words.classList.toggle('upper',preferences.Position==='Top')
  for(const el of document.querySelectorAll('#ccPreview span,#liveWords span')){
   el.style.color={White:'#fff',Mint:'#aaf5df',Gold:'#ffe298'}[preferences.Text]
   el.style.background={Smoke:'#14131bc9',Black:'#070709',Clear:'transparent'}[preferences.Background]
   el.style.fontSize={Small:'85%',Medium:'105%',Large:'135%'}[preferences.Size]
   el.style.textShadow='0 1px 4px #000'
  }
  for(const b of dialog.querySelectorAll('section button'))b.setAttribute('aria-pressed',String(preferences[b.dataset.group]===b.textContent))
 }
 for(const [key,items] of Object.entries(choices)){
  const section=document.createElement('section'),group=document.createElement('div')
  section.append(key,group)
  for(const value of items){
   const b=document.createElement('button')
   b.textContent=value;b.dataset.group=key
   b.onclick=()=>{preferences[key]=value;tune();apply()}
   group.append(b)
  }
  dialog.append(section)
 }
 let focus
 function tune(){if(focus)focus.gain.setTargetAtTime(preferences.Dialogue==='Voice focus'?5:0,context.currentTime,.02)}
 let loadTimer,runtime,model,recognizer,node,source,context,stream,generation=0,hide,active=false
 function show(text){
  clearTimeout(hide)
  if(!text){words.replaceChildren();return}
  const span=words.firstChild||words.appendChild(document.createElement('span'))
  const list=text.trim().split(/\s+/)
  const count=innerWidth<540||innerHeight<420?7:13
  span.textContent=list.slice(-count).join(' ')
  apply(false)
  hide=setTimeout(()=>show(''),3600)
 }
 function invalidate(){
  show('')
  if(recognizer){recognizer.remove();recognizer=null}
 }
 function stop(message=''){
  active=false;generation++
  if(node){node.port.onmessage=null;source?.disconnect();focus?.disconnect();source=null;node.disconnect();node=null}
  if(stream){stream.onaddtrack=null;stream.getTracks().forEach(t=>t.stop());stream=null}
  focus=null;context?.close();context=null;clearTimeout(loadTimer)
  invalidate()
  if(model){model.terminate();model=null}
  toggle.setAttribute('aria-checked','false')
  button.classList.remove('active')
  modelSize();errorText.textContent=message;errorText.hidden=!message;toggle.removeAttribute('aria-busy')
 }
 function fail(error){
  console.warn('Live captions',error)
  stop('Could not start captions. Check the model download and retry.')
 }
 function reset(){
  invalidate()
  if(!active||!model?.ready)return
  const r=recognizer=new model.KaldiRecognizer(context.sampleRate)
  let previous=''
  r.on('partialresult',m=>{
   const partial=m.result?.partial
   if(recognizer===r&&partial&&partial!==previous){previous=partial;show(partial)}
  })
  r.on('result',m=>{
   if(recognizer!==r)return
   previous=''
   if(m.result?.text)show(m.result.text)
  })
  r.on('error',e=>{if(recognizer===r)fail(e)})
 }
 async function start(){
  const token=++generation
  active=true
  button.classList.add('active')
  toggle.setAttribute('aria-checked','true')
  errorText.hidden=true;toggle.setAttribute('aria-busy','true')
  try{
   if(!video.captureStream)return stop('This browser cannot capture media audio. Try Chrome.')
   context=new AudioContext({sampleRate:16000})
   await context.resume()
   if(token!==generation)return
   if(!runtime){
    const engine=new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src='captions-engine.js'
     script.onload=resolve;script.onerror=reject;document.head.append(script)
    })
    runtime=engine.catch(e=>{runtime=null;throw e})
   }
   await Promise.all([runtime,context.audioWorklet.addModule("captions-tap.js")])
   if(token!==generation)return
   const instance=model=new Vosk.Model(new URL('captions-en.tar.gz',location.href).href,-1)
   loadTimer=setTimeout(()=>{if(token===generation&&!instance.ready)fail('Model timeout')},90000)
   instance.on('error',e=>{if(token===generation)fail(e)})
   instance.on('load',m=>{
    if(token===generation)clearTimeout(loadTimer)
    if(token!==generation)return
    if(!m.result)return fail('Model unavailable')
    try{
     if(video.readyState>=1)reset()
     node=new AudioWorkletNode(context,'webdvd-captions',{channelCount:1,channelCountMode:'explicit'})
     node.port.onmessage=e=>{
      if(token!==generation||video.paused||video.seeking||!recognizer)return
      const samples=e.data
      for(let i=0;i<samples.length;i++)samples[i]=Math.min(1,Math.max(-1,samples[i]))||0
      recognizer.acceptWaveformFloat(samples,context.sampleRate)
     }
     node.connect(context.destination)
     focus=context.createBiquadFilter()
     focus.type='peaking';focus.frequency.value=1900;focus.Q.value=.65;tune()
     focus.connect(node)
     stream=video.captureStream()
     const attach=track=>{
      if(!active||generation!==token)return
      if(track.kind!=='audio'){track.stop();return}
      source?.disconnect()
      source=context.createMediaStreamSource(new MediaStream([track]))
      source.connect(focus)
     }
     stream.onaddtrack=e=>attach(e.track)
     stream.getTracks().forEach(attach)
     downloaded=true;modelSize();toggle.removeAttribute('aria-busy')
     try{localStorage.setItem('webdvd.speech.en.015','ready')}catch{}
    }catch(e){fail(e)}
   })
  }catch(e){if(token===generation)fail(e)}
 }
 $('#ccEntry').addEventListener('uninstall',()=>{
  stop()
  downloaded=false
  try{localStorage.removeItem('webdvd.speech.en.015');localStorage.removeItem(id)}catch{}
  for(const [k,v] of Object.entries(choices))preferences[k]=k==='Background'?'Smoke':k==='Size'?'Medium':k==='Position'?'Bottom':v[0]
  preferences.enabled=false
  apply(false);modelSize()
 })
 entry.onclick=()=>{
  preferences.enabled=!preferences.enabled
  if(!preferences.enabled)stop()
  apply()
 }
 toggle.onclick=()=>active?stop():start()
 for(const name of ['emptied','seeking'])video.addEventListener(name,()=>{if(active)invalidate()})
 for(const name of ['loadedmetadata','seeked'])video.addEventListener(name,()=>{if(active)reset()})
 video.addEventListener('ended',()=>recognizer?.retrieveFinalResult())
 video.addEventListener('playing',()=>{if(active)context?.resume()})
 stop();apply()
})()
