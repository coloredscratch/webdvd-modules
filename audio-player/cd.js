// CD-DA audio sectors contain 588 stereo sample pairs, 75 sectors per second.
const cdAudio=(()=>{
 const sector=2352
 function wave(file,from,to){
  const bytes=(to-from)*sector
  if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>0xffffffff-36||from<0||to*sector>file.size)throw Error('Invalid CD audio range.')
  const header=new Uint8Array(44),view=new DataView(header.buffer)
  const tag=(at,s)=>header.set(new TextEncoder().encode(s),at)
  tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data')
  for(const [p,n] of [[4,bytes+36],[16,16],[24,44100],[28,176400],[40,bytes]])view.setUint32(p,n,true)
  for(const [p,n] of [[20,1],[22,2],[32,4],[34,16]])view.setUint16(p,n,true)
  // Blob composition lets Chrome read the original file on demand.
  return new File([header,file.slice(from*sector,to*sector)],file.name,{type:'audio/wav'})
 }
 async function cda(files){
  const rows=[]
  for(const file of files.slice(0,99)){
   const data=new Uint8Array(await file.slice(0,44).arrayBuffer())
   if(data.length!==44)continue
   const text=new TextDecoder().decode(data)
   if(!text.startsWith('RIFF')||text.slice(8,16)!=='CDDAfmt ')continue
   const v=new DataView(data.buffer)
   const n=v.getUint16(22,true),disc=v.getUint32(24,true),start=v.getUint32(28,true),length=v.getUint32(32,true)
   if(n>=1&&n<=99&&length>0&&start+length<=450000)rows.push({n,disc,start,length,title:'Track '+String(n).padStart(2,'0')})
  }
  return rows.sort((a,b)=>a.n-b.n)
 }
 function pair(rows,bin){
  if(!rows.length||rows.some((t,i)=>t.disc!==rows[0].disc||t.n!==i+1||t.start!==(i?rows[i-1].start+rows[i-1].length:0)))throw Error('Select all .cda tracks in order from the same audio disc.')
  const last=rows[rows.length-1],end=last.start+last.length
  if(bin.size!==end*sector)throw Error('BIN length does not match these CD tracks. Choose the matching audio BIN or its CUE sheet.')
  const file=wave(bin,0,end)
  return rows.map(t=>({file,title:t.title,start:t.start/75}))
 }
 async function cue(sheet,files){
  if(sheet.size>1048576)throw Error('Cue sheet is too large.')
  const bytes=await sheet.arrayBuffer()
  let text
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{text=new TextDecoder('windows-1252').decode(bytes)}
  const groups=[]
  let group,track,artist=''
  const unquote=s=>s.replace(/^"|"$/g,'').trim().slice(0,180)
  for(const line of text.split(/\r\n?|\n/)){
   const m=line.trim().match(/^(FILE|TRACK|TITLE|PERFORMER|INDEX)\s+(.+)$/i)
   if(!m)continue
   const s=m[2].trim()
   switch(m[1].toUpperCase()){
    case 'FILE':{
     const spec=s.match(/^(.+)\s+(\S+)$/)
     if(!spec)throw Error('Invalid FILE in cue sheet.')
     const name=unquote(spec[1]).split(/[\\/]/).pop()
     const matches=files.filter(f=>f.name.toLowerCase()===name.toLowerCase())
     if(matches.length>1)throw Error('Multiple files named '+name+'. Select one album.')
     group={name,file:matches[0],format:spec[2].toUpperCase(),tracks:[]}
     groups.push(group);track=null;break
    }
    case 'TRACK':{
     const parts=s.match(/^(\d{1,2})\s+(\S+)$/)
     if(!group||!parts)throw Error('Invalid track in cue sheet.')
     track={mode:parts[2].toUpperCase(),title:'Track '+parts[1],artist}
     group.tracks.push(track);break
    }
    case 'TITLE':if(track)track.title=unquote(s);break
    case 'PERFORMER':if(track)track.artist=unquote(s);else artist=unquote(s);break
    case 'INDEX':{
     const v=s.match(/^(0[01])\s+(\d{1,3}):([0-5]\d):(\d{2})$/)
     if(!v||!track||+v[4]>=75){
      if(/^0[01]\b/.test(s))throw Error('Invalid cue index time.')
      break
     }
     track[v[1]==='01'?'start':'gap']=(+v[2]*60+Number(v[3]))*75+Number(v[4])
    }
   }
  }
  const items=[]
  for(const {file,name,format,tracks} of groups){
   if(!tracks.some(t=>t.mode==='AUDIO'))continue
   if(!file)throw Error('Select '+name+' together with the CUE sheet.')
   const raw=format==='BINARY'
   if(raw&&(file.size%sector||tracks.some(t=>t.mode!=='AUDIO'&&!t.mode.endsWith('/2352'))))throw Error('Expected a BIN with 2,352-byte sectors.')
   if(!raw&&(!['WAVE','MP3','AIFF','FLAC'].includes(format)||/\.bin$/i.test(file.name)))throw Error('Unsupported cue audio format.')
   for(const [i,t] of tracks.entries()){
    if(t.start===undefined||(i&&t.start<=tracks[i-1].start)||(raw&&t.start>=file.size/sector)||t.gap>t.start)throw Error('Track positions do not match '+name+'.')
   }
   for(let i=0;i<tracks.length;){
    if(tracks[i].mode!=='AUDIO'){i++;continue}
    let j=i+1
    while(j<tracks.length&&tracks[j].mode==='AUDIO')j++
    const from=raw?tracks[i].start:0
    const to=tracks[j]?.gap??tracks[j]?.start??file.size/sector
    if(raw&&to<=tracks[j-1].start)throw Error('Invalid audio track boundary.')
    const source=raw?wave(file,from,to):file
    for(const t of tracks.slice(i,j))items.push({title:t.title,artist:t.artist,file:source,start:(t.start-from)/75})
    i=j
   }
  }
  if(!items.length||items.length>99)throw Error('Expected 1 to 99 audio tracks in the CUE sheet.')
  return items
 }
 return {cue,cda,pair}
})()
