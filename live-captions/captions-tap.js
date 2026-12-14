class CaptionTap extends AudioWorkletProcessor{
 constructor(){super();this.buf=new Float32Array(Math.round(sampleRate/10));this.i=0}
 process(inputs){
  const samples=inputs[0]?.[0]
  if(samples)for(let i=0;i<samples.length;i++){
   this.buf[this.i++]=samples[i]
   if(this.i===this.buf.length){
    this.port.postMessage(this.buf,[this.buf.buffer])
    this.buf=new Float32Array(Math.round(sampleRate/10));this.i=0
   }
  }
  // Keep output silent. The existing player owns the only audible path.
  return true
 }
}
registerProcessor('webdvd-captions',CaptionTap)
