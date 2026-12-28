// Análisis de la pista y generación de la planimetría.
// Lo usan el panel de la PC y la app del instructor en el teléfono (necesita common.js).
const CB_SLOT=6;
const cbMed=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:0};
const cbTick=()=>new Promise(r=>setTimeout(r,0));

/* ---------- Respuestas del asistente (por defecto: el programa decide todo) ---------- */
// wu: minutos de calentamiento · fin: minutos del final de clase libre (0 = sin final libre). Al crear una clase las dos son obligatorias.
const CB_DEF={tipo:'auto',lv:0,zmax:5,rmin:60,rmax:110,wu:5,cd:4,fin:0,finTipo:'libre',modo:'',prot:'auto',mn:45,canc:true,spr:1,escl:false,
 // reglas avanzadas
 escRpm:80,carRpm:95,altaE:.66,sprE:.74,cambioBpm:3.5,maxB:180};
const CB_TIPOS={auto:'Que decida el programa',resistencia:'Resistencia (más escaladas)',ritmo:'Ritmo (más llanos y carrera)',hiit:'Intervalos / HIIT (sprints y recuperaciones)',vo2:'Intervalos VO2máx (zona 5 y zona 2)',mixta:'Mixta'};
// Rutinas de intervalos para la potencia aeróbica máxima (VO2máx): trabajo en Z5 y recuperación en Z1.
// w: segundos de trabajo · r: segundos de recuperación (lista para la pirámide) · n: repeticiones por serie · sets: series · sr: pausa entre series
const CB_PROT={
 auto:{n:'Que decida el programa'},
 p3030:{n:'30/30 · 30 s fuerte, 30 s suave',w:30,r:30,n2:10,sets:2,sr:180},
 p4020:{n:'40/20 · 40 s fuerte, 20 s suave',w:40,r:20,n2:8,sets:2,sr:180},
 p11:{n:'1/1 · 1 min fuerte, 1 min suave',w:60,r:60,n2:6,sets:2,sr:150},
 p22:{n:'2/2 · 2 min fuerte, 2 min suave',w:120,r:120,n2:5,sets:1,sr:0},
 p44:{n:'4×4 · 4 min fuerte, 3 min suave',w:240,r:180,n2:4,sets:1,sr:0},
 pir:{n:'Pirámide · 30-60-90-120-90-60-30 s',pir:[30,60,90,120,90,60,30],sets:1,sr:0}
};
function cbOpts(o){
 const r=Object.assign({},CB_DEF);
 for(const k in CB_DEF)if(o&&o[k]!=null&&o[k]!=='')r[k]=typeof CB_DEF[k]==='number'?+o[k]:typeof CB_DEF[k]==='boolean'?(o[k]===true||o[k]==='true'||o[k]===1):o[k];
 r.wu=clamp(r.wu,0,15);r.fin=clamp(Math.round(r.fin)||0,0,5);r.rmin=clamp(r.rmin,40,100);r.rmax=clamp(Math.max(r.rmax,r.rmin+20),60,130);
 return r;
}
// Preguntas obligatorias: calentamiento y final de clase. Van siempre a la vista, fuera de «Personalizar».
// o = respuestas ya dadas (al volver a generar); sin o, quedan sin elegir y hay que contestarlas.
const CB_FIN_TIPOS={libre:'Vuelta a la calma libre'};
function cbReqHTML(p,o){
 const min=(m)=>m+(m>1?' minutos':' minuto'),sel=(id,ms,v)=>'<select id="'+p+id+'" required><option value="">Elige…</option>'+ms.map(m=>'<option value="'+m+'"'+(v===m?' selected':'')+'>'+min(m)+'</option>').join('')+'</select>';
 const oo=o?cbOpts(o):null;
 return '<div class="wiz req">'+
 '<label>Tiempo de calentamiento'+sel('wu',[1,2,3,4,5,6,7,8,9,10],oo?oo.wu:null)+'</label>'+
 '<label>Tipo de final de clase<select id="'+p+'finTipo">'+Object.entries(CB_FIN_TIPOS).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select></label>'+
 '<label>Tiempo de final de clase'+sel('fin',[1,2,3,4,5],oo&&oo.fin?oo.fin:null)+'</label>'+
 '<label class="modo">Cómo armar las zonas<select id="'+p+'modo" required><option value="">Elige…</option><option value="programa"'+(oo&&oo.modo==='programa'?' selected':'')+'>Con el programa (y lo ajusto)</option><option value="mano"'+(oo&&oo.modo==='mano'?' selected':'')+'>A mano, desde cero</option></select></label>'+
 '</div>';
}
// Devuelve el texto del aviso si falta contestar alguna pregunta obligatoria; '' si está todo.
function cbReqFalta(p){const g=id=>document.getElementById(p+id);
 if(!g('wu')||!g('wu').value)return 'Elige el tiempo de calentamiento.';
 if(!g('fin')||!g('fin').value)return 'Elige el tiempo de final de clase.';
 if(g('modo')&&!g('modo').value)return 'Elige cómo armar las zonas: con el programa o a mano.';
 return ''}
// Formulario del asistente; p = prefijo de los id para poder usarlo dos veces en la misma página.
function cbWizHTML(p,o){
 o=cbOpts(o);const sel=(id,opts,v)=>'<select id="'+p+id+'">'+opts.map(([k,t])=>'<option value="'+k+'"'+(String(k)===String(v)?' selected':'')+'>'+t+'</option>').join('')+'</select>';
 const num=(id,v,a,b)=>'<input type="number" id="'+p+id+'" min="'+a+'" max="'+b+'" value="'+v+'">';
 return '<style>.wiz .vo2o{display:none!important}.wiz.vo2 .vo2o{display:flex!important}</style><div class="wiz'+(o.tipo==='vo2'?' vo2':'')+'">'+
 '<label>Tipo de clase'+sel('tipo',Object.entries(CB_TIPOS),o.tipo).replace('<select','<select onchange="this.closest(\'.wiz\').classList.toggle(\'vo2\',this.value===\'vo2\')"')+'</label>'+
 '<label>Nivel del grupo'+sel('lv',[[-1,'Principiante'],[0,'Intermedio'],[1,'Avanzado']],o.lv)+'</label>'+
 '<label>Intensidad máxima'+sel('zmax',[[3,'Hasta Z3 (moderada)'],[4,'Hasta Z4 (fuerte)'],[5,'Hasta Z5 (máxima)']],o.zmax)+'</label>'+
 '<label>Cadencia mínima (RPM)'+num('rmin',o.rmin,40,100)+'</label>'+
 '<label>Cadencia máxima (RPM)'+num('rmax',o.rmax,60,130)+'</label>'+
 '<label>Bloques'+sel('mn',[[30,'Cortos (desde 30 s)'],[45,'Normales (desde 45 s)'],[75,'Largos (desde 75 s)']],o.mn)+'</label>'+
 '<label class="vo2o">Rutina de intervalos'+sel('prot',Object.entries(CB_PROT).map(([k,v])=>[k,v.n]),o.prot)+'</label>'+
 '<label>Sprints'+sel('spr',[[0,'Ninguno'],[1,'Pocos'],[2,'Muchos']],o.spr)+'</label>'+
 '<label class="chk"><input type="checkbox" id="'+p+'canc"'+(o.canc?' checked':'')+'> Cambiar de bloque en cada cambio de canción</label>'+
 '<label class="chk"><input type="checkbox" id="'+p+'escl"'+(o.escl?' checked':'')+'> Escaladas largas (unir escaladas seguidas)</label>'+
 '<details class="adv"><summary>Reglas avanzadas</summary><div class="wiz">'+
 '<label>Escalada si la cadencia es hasta (RPM)'+num('escRpm',o.escRpm,60,95)+'</label>'+
 '<label>Llano / carrera hasta (RPM)'+num('carRpm',o.carRpm,80,115)+'</label>'+
 '<label>Energía para bloque fuerte (%)'+num('altaE',Math.round(o.altaE*100),30,95)+'</label>'+
 '<label>Energía para sprint (%)'+num('sprE',Math.round(o.sprE*100),30,95)+'</label>'+
 '<label>Cambio de ritmo que corta bloque (%)'+num('cambioBpm',o.cambioBpm,1,15)+'</label>'+
 '<label>Bloque más largo (segundos)'+num('maxB',o.maxB,60,600)+'</label>'+
 '</div></details></div>';
}
function cbWizRead(p){
 const g=id=>document.getElementById(p+id),o={};
 for(const k in CB_DEF){const el=g(k);if(!el)continue;o[k]=el.type==='checkbox'?el.checked:el.value}
 if(o.altaE!=null)o.altaE=+o.altaE/100;if(o.sprE!=null)o.sprE=+o.sprE/100;
 return cbOpts(o);
}
// Resumen en palabras de las respuestas (para mostrar en la clase creada)
function cbOptsTxt(o){o=cbOpts(o);return [CB_TIPOS[o.tipo]+(o.tipo==='vo2'?' · '+CB_PROT[o.prot].n.split(' · ')[0].replace('Que decida el programa','rutina automática'):''),['Principiante','Intermedio','Avanzado'][o.lv+1],'hasta Z'+o.zmax,o.rmin+'–'+o.rmax+' RPM','sprints: '+['ninguno','pocos','muchos'][o.spr],'calentamiento '+o.wu+' min'].concat(o.fin?['final libre '+o.fin+' min']:[]).concat(o.modo==='mano'?['zonas armadas a mano']:o.modo==='programa'?['zonas revisadas en la línea de tiempo']:[]).join(' · ')}

/* ---------- Análisis de audio ---------- */
// file: Blob/File. ui: {msg(t), prog(f|null)}
async function cbAnalyze(file,ui){
 const msg=ui&&ui.msg||(()=>{}),prog=ui&&ui.prog||(()=>{}),SLOT=CB_SLOT;
 msg('Leyendo '+(file.name||'la pista')+'…');prog(.02);
 const buf=await file.arrayBuffer();
 msg('Decodificando audio (con pistas de 1 hora puede tardar un minuto)…');prog(.08);await cbTick();
 const SR=8000;let ab;
 try{const Ctx=window.OfflineAudioContext||window.webkitOfflineAudioContext;ab=await new Promise((ok,ko)=>{const p=new Ctx(1,SR,SR).decodeAudioData(buf,ok,ko);if(p&&p.then)p.then(ok,ko)})}catch(e){throw new Error('No se pudo leer el audio. Prueba con MP3 o WAV.')}
 const T=ab.duration;
 if(T>65*60)throw new Error('La pista dura '+fmt(T)+'. El máximo es 1 hora.');
 if(T<120)throw new Error('La pista es muy corta (menos de 2 minutos).');
 const sr=ab.sampleRate,hop=Math.round(sr*.01),n=Math.floor(ab.length/hop);
 const ch=[];for(let c=0;c<ab.numberOfChannels;c++)ch.push(ab.getChannelData(c));
 const nc=ch.length,lo=new Float32Array(n),fu=new Float32Array(n),a=1-Math.exp(-2*Math.PI*180/sr);let lp=0;
 msg('Buscando el beat…');
 for(let t=0;t<n;t++){
  let sl=0,sf=0;const o=t*hop;
  for(let i=o;i<o+hop;i++){let x=0;for(let c=0;c<nc;c++)x+=ch[c][i];x/=nc;lp+=a*(x-lp);sl+=lp*lp;sf+=x*x}
  lo[t]=sl;fu[t]=sf;if(t%30000===0){prog(.1+.5*t/n);await cbTick()}
 }
 const on=new Float32Array(n);
 for(let t=1;t<n;t++){const dl=Math.log(1+1e3*lo[t])-Math.log(1+1e3*lo[t-1]),df=Math.log(1+1e3*fu[t])-Math.log(1+1e3*fu[t-1]);on[t]=1.5*Math.max(0,dl)+Math.max(0,df)}
 const W=25,on2=new Float32Array(n);let rs=0;
 for(let t=0;t<n;t++){rs+=on[t];if(t>=2*W)rs-=on[t-2*W];const m=rs/Math.min(t+1,2*W);on2[t]=Math.max(0,on[(t-W+n)%n]-m)}
 const onv=new Float32Array(n);for(let t=0;t<n-W;t++)onv[t]=on2[t+W];
 // para medir el tempo, la envolvente se suaviza un poco: así un beat que no cae justo en la rejilla de 10 ms
 // (por ejemplo 138 BPM = 43,5 cuadros) no parece más débil que el de dos beats y no se lee a mitad de tempo
 const ons=new Float32Array(n);for(let t=1;t<n-1;t++)ons[t]=.25*onv[t-1]+.5*onv[t]+.25*onv[t+1];
 const ns=Math.ceil(T/SLOT),bpm=[],conf=[],en=[],qm=[],L0=30,L1=100,LM=200,r=new Float64Array(LM+2);
 for(let s=0;s<ns;s++){
  const a0=Math.max(0,Math.round((s*SLOT-3)*100)),a1=Math.min(n,a0+1200);
  r.fill(0);for(let L=0;L<=LM+1;L++){let z=0;for(let t=a0;t+L<a1;t++)z+=ons[t]*ons[t+L];r[L]=z}
  let best=-1,bl=L0;const sc=L=>{const b=6000/L,w=Math.exp(-.5*(Math.log2(b/122)/.85)**2);return (r[L]+.5*(2*L<=LM?r[2*L]:0))*w};
  for(let L=L0;L<=L1;L++){const v=sc(L);if(v>best){best=v;bl=L}}
  const y0=sc(Math.max(L0,bl-1)),y1=sc(bl),y2=sc(Math.min(L1,bl+1)),dn=y0-2*y1+y2;
  bpm.push(6000/(bl+(dn<0?clamp(.5*(y0-y2)/dn,-.5,.5):0)));conf.push(r[0]>0?r[bl]/r[0]:0);
  let e=0,c=0,mn=Infinity,w=0,wc=0;
  for(let t=s*SLOT*100;t<Math.min(n,(s+1)*SLOT*100);t++){e+=fu[t];c++;w+=fu[t];wc++;if(wc===40){mn=Math.min(mn,w/40);w=0;wc=0}}
  en.push(10*Math.log10(1e-9+e/Math.max(1,c)/hop));qm.push(10*Math.log10(1e-9+(mn===Infinity?e/Math.max(1,c):mn)/hop));
  if(s%20===0){prog(.6+.38*s/ns);await cbTick()}
 }
 const sm=bpm.map((b,i)=>cbMed(bpm.slice(Math.max(0,i-3),i+4)));
 const bb=bpm.map((b,i)=>{const m=sm[i];if(conf[i]<.12)return m;for(const f of[2,.5,1.5,2/3])if(Math.abs(b*f/m-1)<.05)return b*f;return Math.abs(b/m-1)<.06?b:m});
 const es=[...en].sort((x,y)=>x-y),p10=es[Math.floor(es.length*.1)],p95=es[Math.floor(es.length*.95)],md=es[es.length>>1];
 // silencio entre canciones: casi medio segundo muy por debajo del volumen normal de la pista
 const gp=qm.map(q=>q<md-28?1:0);
 prog(1);setTimeout(()=>prog(null),400);
 return{T,bpm:bb.map(x=>Math.round(x*10)/10),en:en.map(e=>clamp((e-p10)/Math.max(1,p95-p10),0,1)),gp,on:onv};
}
// La envolvente de ataques se guarda comprimida para poner el pulso en fase con la canción.
function cbPackOn(on){let mx=0;for(const v of on)if(v>mx)mx=v;const u=new Uint8Array(on.length);for(let i=0;i<on.length;i++)u[i]=Math.min(255,Math.round(on[i]/(mx||1)*255));let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
function cbUnpackOn(b){if(!b)return null;const s=atob(b),u=new Float32Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function cbPhase(A,s,e,b){
 if(!A||!A.on)return 0;
 const on=A.on,P0=6000/b,a=Math.round(s*100),z=Math.min(on.length,Math.round(e*100));
 let best=-1,bp=0;for(let f=0;f<P0;f++){let v=0;for(let t=a+f;t<z;t+=P0)v+=on[Math.round(t)];if(v>best){best=v;bp=f}}
 return bp/100;
}

/* ---------- Generar la planimetría con las reglas elegidas ---------- */
function cbSegment(A,o){
 const SLOT=CB_SLOT,{T,bpm,en}=A,gp=A.gp||[],ns=bpm.length,cuts=new Set([0]),wu=Math.min(o.wu*60,T*.3),cd=Math.min(o.cd*60,T*.12);let s0=0;
 const tb=o.cambioBpm/100,diff=(i,mb,me)=>Math.abs(bpm[i]-mb)/mb>tb||Math.abs(en[i]-me)>.24;
 for(let i=1;i<ns;i++){
  const sl=bpm.slice(s0,i),mb=cbMed(sl),me=en.slice(s0,i).reduce((x,y)=>x+y,0)/sl.length,d=(i-s0)*SLOT;
  const song=o.canc&&gp[i]&&!gp[i-1]&&d>=Math.min(25,o.mn);
  if(song||(diff(i,mb,me)&&(i+1>=ns||diff(i+1,mb,me))&&d>=o.mn)||d>=o.maxB){cuts.add(i*SLOT);s0=i}
 }
 const wc=Math.round(wu/SLOT)*SLOT,cc=Math.round((T-cd)/SLOT)*SLOT;
 const near=x=>[...cuts].some(c=>Math.abs(c-x)<o.mn*.8);
 if(wu>0&&!near(wc))cuts.add(wc);if(cd>0&&!near(cc))cuts.add(cc);
 const c=[...cuts].filter(x=>x<T-10).sort((x,y)=>x-y);
 for(let k=1;k<c.length;k++){const nx=k+1<c.length?c[k+1]:T;if(nx-c[k]<o.mn*.66&&c[k]!==wc&&c[k]!==cc){c.splice(k,1);k--}}
 return {segs:c.map((s,k)=>({s,e:k+1<c.length?c[k+1]:T})),wu,cd};
}
function cbPick(rpm,e,prev,t,o,T,wu,cd){
 if(t<wu-1)return'cal';if(t>=T-cd-1)return'vca';
 let esc=o.escRpm,car=o.carRpm,alta=o.altaE,spr=o.sprE;
 if(o.tipo==='resistencia'){esc+=6;alta-=.08;spr+=.12}
 else if(o.tipo==='ritmo'){esc-=6;spr+=.06}
 else if(o.tipo==='hiit'){spr-=.14;alta-=.05}
 if(o.spr===2)spr-=.1;
 if(o.tipo==='hiit'&&(prev==='spr'||prev==='escp')&&e<alta+.1)return'rec';
 let t2;
 if(rpm<=esc)t2=e>alta?(prev==='escp'?'esc':'escp'):(prev==='esc'&&e>alta-.16?'escp':'esc');
 else if(rpm<=car)t2=e>alta+.06?(prev==='car'?'sal':'car'):e>alta-.18?(prev==='lla'?'sal':'lla'):'rec';
 else t2=e>spr?'spr':e>alta-.21?'lla':'rec';
 if(t2==='spr'&&(o.spr===0||(o.spr===1&&prev==='spr')))t2=o.tipo==='ritmo'?'car':'lla';
 if(o.tipo==='ritmo'&&t2==='escp')t2='car';
 return t2;
}
// Lleva el BPM al rango de cadencia elegido (doble o mitad de tiempo); si ninguno cabe, el más cercano.
function cbFold(b,o){let best=null,bd=1e9;for(const f of[4,2,1,.5,.25]){const r=b*f,c=clamp(r,o.rmin,o.rmax),d=Math.abs(r-c)+(f===1?0:.01);if(d<bd){bd=d;best=c}}return Math.round(best)}
const CB_KMAX={3:6,4:7,5:10};
function cbBlock(A,s,e,o,prev,wu,cd){
 const SLOT=CB_SLOT,i0=Math.floor(s/SLOT),i1=Math.max(i0+1,Math.ceil(e/SLOT));
 const bp=cbMed(A.bpm.slice(i0,i1)),en=A.en.slice(i0,i1).reduce((x,y)=>x+y,0)/(i1-i0);
 const b={s,e,bpm:Math.round(bp*10)/10,en,ph:cbPhase(A,s,e,bp),rpm:cbFold(bp,o)};
 b.t=cbPick(b.rpm,en,prev,s,o,A.T,wu,cd);
 if((b.t==='cal'||b.t==='vca')&&b.rpm>100)b.rpm=Math.max(o.rmin,Math.round(b.rpm/1.5));
 b.p=TY[b.t].p;
 b.k=clamp(TY[b.t].k+(b.t==='cal'||b.t==='vca'?0:o.lv)+(b.t.startsWith('esc')?Math.round((en-.5)*2):0),1,CB_KMAX[o.zmax]||10);
 return b;
}
// Cuadra un tiempo con el compás de la música (cada 4 tiempos), para que el cambio caiga en el golpe.
function cbCompas(A,t){
 const SLOT=CB_SLOT,i=clamp(Math.floor(t/SLOT),0,A.bpm.length-1),b=A.bpm[i]||120,bar=240/b;
 const ph=cbPhase(A,Math.max(0,t-bar*4),Math.min(A.T,t+bar*4),b),k=Math.round((t-ph)/bar);
 return ph+k*bar;
}
// Arma la lista de intervalos [{w,r}] de la rutina elegida, ajustada al nivel y al tiempo disponible.
function cbIntervalos(o,disp){
 let id=o.prot;
 if(!CB_PROT[id]||id==='auto')id=o.lv<0?'p11':o.lv>0?(disp>=1800?'p44':'p4020'):'p3030';
 const P=CB_PROT[id],f=o.lv<0?.7:o.lv>0?1.2:1;let sets=P.sets,n=P.n2?Math.max(2,Math.round(P.n2*f)):0;
 const arma=()=>{const L=[];for(let s=0;s<sets;s++){
  if(P.pir)P.pir.forEach(w=>L.push({w,r:w}));else for(let i=0;i<n;i++)L.push({w:P.w,r:P.r});
  if(s<sets-1)L[L.length-1].r=Math.max(L[L.length-1].r,P.sr)}return L};
 let L=arma();const dur=L=>L.reduce((x,y)=>x+y.w+y.r,0);
 // si no cabe, menos repeticiones y luego menos series
 while(dur(L)>disp&&(n>2||sets>1)){if(sets>1&&(n<=4||P.pir))sets--;else if(n>2)n--;else sets--;L=arma()}
 while(dur(L)>disp&&L.length>2)L.pop();
 return {id,L};
}
// Clase de intervalos VO2máx: calentamiento, una preparación en zonas medias, las series de intervalos
// (Z5 ↔ Z1) cuadradas con el compás, y lo que quede antes del final en zonas medias.
function cbBuildVO2(A,o){
 const base=cbBuild(A,Object.assign({},o,{tipo:'mixta',zmax:Math.min(o.zmax,3),prot:'auto',_vo2:1}));
 const T=A.T,fin=base.find(b=>b.t==='fin'),wuB=base.find(b=>b.t==='cal');
 const a0=(wuB?wuB.e:0)+Math.min(240,T*.08),end=(fin?fin.s:base.filter(b=>b.t==='vca').reduce((m,b)=>Math.min(m,b.s),T))-Math.min(180,T*.06);
 if(end-a0<240)return base;
 const {L}=cbIntervalos(o,end-a0),tot=L.reduce((x,y)=>x+y.w+y.r,0);
 let t=cbCompas(A,a0+Math.max(0,(end-a0-tot)/2));const iv=[];
 const kz=o.zmax>=5?CB_ZK[4]:o.zmax===4?CB_ZK[3]:CB_ZK[2];
 L.forEach((x,i)=>{const t1=cbCompas(A,t+x.w),t2=i===L.length-1?t1+x.r:cbCompas(A,t1+x.r);
  const w=cbBlock(A,t,t1,o,'',0,0);w.t='vo2';w.p=TY.vo2.p;w.k=kz;
  const r=cbBlock(A,t1,t2,o,'vo2',0,0);r.t='rec';r.p=TY.rec.p;r.k=CB_ZK[1];r.rpm=Math.min(r.rpm,Math.max(o.rmin,85));
  iv.push(w,r);t=t2});
 const s=iv[0].s,e=iv[iv.length-1].e;
 // se recortan los bloques que se cruzan con los intervalos
 const antes=base.filter(b=>b.s<s).map(b=>Object.assign({},b,{e:Math.min(b.e,s)})).filter(b=>b.e-b.s>=8);
 const desp=base.filter(b=>b.e>e).map(b=>Object.assign({},b,{s:Math.max(b.s,e)})).filter(b=>b.e-b.s>=8);
 const P=antes.concat(iv,desp);
 // sin huecos: cada bloque empieza donde termina el anterior
 for(let i=1;i<P.length;i++)P[i].s=P[i-1].e;
 // un resto muy corto se une al bloque vecino
 for(let i=1;i<P.length-1;i++)if(P[i].e-P[i].s<20&&P[i].t!=='vo2'&&P[i].t!=='rec'&&P[i].t!=='fin'){P[i-1].e=P[i].e;P.splice(i,1);i--}
 return P;
}
function cbBuild(A,opts){
 const o=cbOpts(opts);if(o.fin)o.cd=0;   // con final libre, ese tiempo hace de vuelta a la calma
 if(o.tipo==='vo2'&&!opts._vo2)return cbBuildVO2(A,o);
 const {segs,wu,cd}=cbSegment(A,o);let prev='';
 let P=segs.map(x=>{const b=cbBlock(A,x.s,x.e,o,prev,wu,cd);prev=b.t;return b});
 if(o.escl)for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if(a.t.startsWith('esc')&&b.t.startsWith('esc')&&b.e-a.s<=Math.max(o.maxB,300)){a.e=b.e;a.k=Math.max(a.k,b.k);if(b.t==='escp'){a.t='escp';a.p=TY.escp.p}P.splice(i+1,1);i--}}
 // el calentamiento (y la vuelta a la calma) van en un solo bloque
 for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if(a.t===b.t&&(a.t==='cal'||a.t==='vca')){a.e=b.e;P.splice(i+1,1);i--}}
 // Final de clase libre: los últimos minutos son un solo bloque, sin cambios de bloque ni de posición
 if(o.fin){
  const T=A.T,Tf=Math.max(T*.5,Math.round(T-o.fin*60));
  P=P.filter(b=>b.s<Tf-20);if(P.length)P[P.length-1].e=Tf;
  // un bloque que quedó muy corto antes del final se une al anterior
  if(P.length>1&&P[P.length-1].e-P[P.length-1].s<o.mn*.66){const q=P.pop();P[P.length-1].e=q.e}
  const f=cbBlock(A,Tf,T,o,P.length?P[P.length-1].t:'',0,0);
  f.t='fin';f.p=TY.fin.p;f.k=TY.fin.k;f.rpm=Math.min(f.rpm,Math.max(o.rmin,70));
  P.push(f);
 }
 return P;
}
