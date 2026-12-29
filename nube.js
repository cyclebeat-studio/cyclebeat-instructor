// Conexión de la app del instructor con Firebase (proyecto cyclebeat-class), sin librerías:
// solo las direcciones web oficiales de Firebase. Estos datos son públicos por diseño;
// la seguridad la ponen las reglas (nube/firestore.rules).
const FB=(()=>{
 const c={key:'AIzaSyCBqFxxF_C3Q0M_iS5PX-P4kfXjlAl94ss',project:'cyclebeat-class',
  auth:'https://identitytoolkit.googleapis.com/v1',tok:'https://securetoken.googleapis.com/v1',fs:'https://firestore.googleapis.com/v1'};
 // pruebas con el emulador de Firebase: ?emu=127.0.0.1 (solo en este mismo equipo)
 const emu=new URLSearchParams(location.search).get('emu');
 if(emu&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){c.auth='http://'+emu+':9099/identitytoolkit.googleapis.com/v1';c.tok='http://'+emu+':9099/securetoken.googleapis.com/v1';c.fs='http://'+emu+':8080/v1';c.key='prueba'}
 c.docs=c.fs+'/projects/'+c.project+'/databases/(default)/documents';
 return c;
})();
const PARTE=780000; // bytes por trozo (las reglas admiten hasta 800 000 por trozo)
const HILOS=6;      // trozos que suben a la vez
const CANCEL=new Set(); // clases borradas por el instructor: su envío se corta

/* ---------- Sesión (anónima; el permiso lo da el código del instructor) ---------- */
const Ses={get(){try{return JSON.parse(localStorage.cb_ses||'null')}catch(e){return null}},set(s){localStorage.cb_ses=JSON.stringify(s)}};
async function fbJson(r){const t=await r.text();let j={};try{j=t?JSON.parse(t):{}}catch(e){}if(!r.ok){const e=new Error((j.error&&j.error.message)||('Error '+r.status));e.status=r.status;throw e}return j}
async function fbToken(){
 let s=Ses.get();
 if(!s){const j=await fbJson(await fetch(FB.auth+'/accounts:signUp?key='+FB.key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})}));
  s={uid:j.localId,id:j.idToken,rt:j.refreshToken,exp:Date.now()+(+j.expiresIn-120)*1000};Ses.set(s)}
 if(Date.now()>s.exp){const j=await fbJson(await fetch(FB.tok+'/token?key='+FB.key,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(s.rt)}));
  s.id=j.id_token;s.rt=j.refresh_token;s.exp=Date.now()+(+j.expires_in-120)*1000;Ses.set(s)}
 return s;
}
async function fbReq(path,opt={}){
 const s=await fbToken();opt.headers=Object.assign({'Authorization':'Bearer '+s.id,'Content-Type':'application/json'},opt.headers||{});
 return fbJson(await fetch(FB.docs+path,opt));
}
/* ---------- Valores de Firestore ---------- */
function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
function toFS(o){const f={};for(const[k,v]of Object.entries(o)){
 if(v==null)f[k]={nullValue:null};else if(v instanceof Uint8Array)f[k]={bytesValue:b64(v)};
 else if(typeof v==='boolean')f[k]={booleanValue:v};else if(typeof v==='number')f[k]=Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
 else f[k]={stringValue:String(v)}}return{fields:f}}
function fromFS(d){const o={};for(const[k,v]of Object.entries(d.fields||{}))o[k]=v.stringValue??(v.integerValue!=null?+v.integerValue:v.doubleValue??v.booleanValue??(v.bytesValue!=null?Uint8Array.from(atob(v.bytesValue),c=>c.charCodeAt(0)):null));return o}

/* ---------- Instructor ---------- */
async function fbCodigo(code){
 code=String(code||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(code.length<6)throw new Error('El código tiene al menos 6 letras o números.');
 try{const d=fromFS(await fbReq('/codigos/'+code));if(!d.activo)throw new Error('Ese código está desactivado. Pide uno nuevo en el estudio.');return{code,nombre:d.nombre||''}}
 catch(e){if(e.status===404)throw new Error('Código no encontrado. Revísalo o pide uno en el estudio.');throw e}
}
// Paquete que viaja a la laptop: [4 bytes con el largo de la clase][clase en JSON][audio tal cual]
async function fbPaquete(claseJson,audio){
 const j=new TextEncoder().encode(claseJson),a=new Uint8Array(await audio.arrayBuffer()),p=new Uint8Array(4+j.length+a.length);
 new DataView(p.buffer).setUint32(0,j.length);p.set(j,4);p.set(a,4+j.length);
 const h=new Uint8Array(await crypto.subtle.digest('SHA-256',p));
 return{bytes:p,sha:[...h].map(x=>x.toString(16).padStart(2,'0')).join('')};
}
// Sube (o continúa subiendo) una clase. r: registro guardado en el teléfono. onProg(f) y guardar(r) para reanudar.
async function fbSubir(r,paq,onProg,guardar){
 const n=Math.ceil(paq.bytes.length/PARTE),s=await fbToken();
 if(!r.subida){
  const meta={code:r.code,uid:s.uid,estado:'subiendo',ins:r.ins,nom:r.nom,fec:r.fec,file:r.file,ext:r.ext,size:paq.bytes.length,sha:paq.sha,partes:n,creado:new Date().toISOString()};
  try{await fbReq('/buzon?documentId='+r.id,{method:'POST',body:JSON.stringify(toFS(meta))})}catch(e){if(e.status!==409)throw e}
  r.subida={hechas:[]};await guardar(r);
 }
 const hechas=new Set(r.subida.hechas),pend=[];for(let i=0;i<n;i++)if(!hechas.has(i))pend.push(i);
 let k=0;const una=async()=>{while(k<pend.length){if(CANCEL.has(r.id))throw new Error('cancelada');const i=pend[k++];
  const parte=paq.bytes.subarray(i*PARTE,Math.min(paq.bytes.length,(i+1)*PARTE));
  for(let t=0;;t++){try{await fbReq('/buzon/'+r.id+'/partes/p'+String(i).padStart(4,'0'),{method:'PATCH',body:JSON.stringify(toFS({d:parte}))});break}
   catch(e){if(t>=7||e.status===403||CANCEL.has(r.id))throw e;await new Promise(z=>setTimeout(z,Math.min(10000,1500*(t+1))));if(CANCEL.has(r.id))throw new Error('cancelada')}}
  hechas.add(i);r.subida.hechas=[...hechas];await guardar(r);onProg&&onProg(hechas.size/n,hechas.size*PARTE,paq.bytes.length)}};
 await Promise.all(Array.from({length:HILOS},una));
 if(CANCEL.has(r.id))throw new Error('cancelada');
 await fbReq('/buzon/'+r.id+'?updateMask.fieldPaths=estado&updateMask.fieldPaths=subido',{method:'PATCH',body:JSON.stringify(toFS({estado:'listo',subido:new Date().toISOString()}))});
}
async function fbEstado(id){try{return fromFS(await fbReq('/buzon/'+id))}catch(e){if(e.status===404)return null;throw e}}
