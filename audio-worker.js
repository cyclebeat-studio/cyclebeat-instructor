// Baja la pista a MP3 de 128 kbps en el propio teléfono (de fondo, sin trabar la app).
// Lee el archivo por pedazos para no llenar la memoria: sirve para pistas de 1 hora.
importScripts('vendor/mpg123-decoder.min.js','vendor/WasmMediaEncoder.min.js');
const PED=1<<20; // 1 MB por pedazo
onmessage=async ev=>{
 const {file,tipo,kbps}=ev.data;
 try{
  const enc=await WasmMediaEncoder.createEncoder('audio/mpeg',new URL('vendor/mp3.wasm',location.href).href);
  const out=[];let conf=false,nch=2;
  const mete=(chs,sr)=>{if(!chs.length||!chs[0].length)return;
   if(!conf){nch=Math.min(2,chs.length);enc.configure({sampleRate:sr,channels:nch,bitrate:kbps||128});conf=true}
   const d=enc.encode(nch===1?[chs[0]]:[chs[0],chs[1]||chs[0]]);if(d.length)out.push(d.slice())};
  if(tipo==='mp3'){
   const dec=new self['mpg123-decoder'].MPEGDecoder();await dec.ready;
   for(let p=0;p<file.size;p+=PED){
    const b=new Uint8Array(await file.slice(p,p+PED).arrayBuffer());
    const r=dec.decode(b);if(r.samplesDecoded)mete(r.channelData.map(c=>c.subarray(0,r.samplesDecoded)),r.sampleRate);
    postMessage({prog:Math.min(1,(p+PED)/file.size)});
   }
   dec.free();
  }else{ // WAV
   const h=new DataView(await file.slice(0,Math.min(file.size,1<<16)).arrayBuffer());
   const tag=o=>String.fromCharCode(h.getUint8(o),h.getUint8(o+1),h.getUint8(o+2),h.getUint8(o+3));
   if(tag(0)!=='RIFF'||tag(8)!=='WAVE')throw new Error('WAV no reconocido');
   let o=12,fmt=null,data=null;
   while(o+8<=h.byteLength){const id=tag(o),n=h.getUint32(o+4,true);
    if(id==='fmt ')fmt={f:h.getUint16(o+8,true),ch:h.getUint16(o+10,true),sr:h.getUint32(o+12,true),bits:h.getUint16(o+22,true)};
    if(id==='data'){data={ini:o+8,n:Math.min(n,file.size-o-8)};break}
    o+=8+n+(n&1)}
   if(!fmt||!data)throw new Error('WAV no reconocido');
   const by=fmt.bits/8,fr=by*fmt.ch,paso=Math.floor(PED/fr)*fr;
   for(let p=0;p<data.n;p+=paso){
    const v=new DataView(await file.slice(data.ini+p,data.ini+Math.min(data.n,p+paso)).arrayBuffer()),k=Math.floor(v.byteLength/fr);
    const chs=Array.from({length:fmt.ch},()=>new Float32Array(k));
    for(let i=0;i<k;i++)for(let c=0;c<fmt.ch;c++){const q=i*fr+c*by;
     chs[c][i]=fmt.f===3?v.getFloat32(q,true):by===2?v.getInt16(q,true)/32768:by===3?((v.getUint8(q)|v.getUint8(q+1)<<8|v.getInt8(q+2)<<16)/8388608):by===4?v.getInt32(q,true)/2147483648:(v.getUint8(q)-128)/128}
    mete(chs,fmt.sr);postMessage({prog:Math.min(1,(p+paso)/data.n)});
   }
  }
  if(!conf)throw new Error('No se pudo leer el audio');
  const f=enc.finalize();if(f.length)out.push(f.slice());
  postMessage({ok:new Blob(out,{type:'audio/mpeg'})});
 }catch(e){postMessage({err:String(e&&e.message||e)})}
};
