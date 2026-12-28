// Código compartido por el panel, la pantalla de alumnos y la vista del instructor.
const TY={
 cal:{g:'Calentamiento',n:'Calentamiento',c:'#a99bff',p:'Sentado',k:4,cue:'Sube pulsaciones poco a poco, movilidad de hombros y respiración amplia.'},
 rec:{g:'Recuperación',n:'Recuperación',c:'#6fb7ff',p:'Sentado',k:3,cue:'Baja carga, suelta piernas, toma agua y recupera la respiración.'},
 lla:{g:'Llano',n:'Llano sentado',c:'#ffd166',p:'Sentado',k:5,cue:'Carga media, pedalada redonda y constante. Torso quieto.'},
 sal:{g:'Ritmo',n:'Saltos',c:'#ffb3f0',p:'Alterna sentado / de pie',k:5,cue:'Cambia sentado / de pie cada 8 tiempos, sin perder la cadencia.'},
 car:{g:'Carrera',n:'Carrera de pie',c:'#ff9f43',p:'De pie (pos. 2)',k:6,cue:'De pie, cadera sobre el sillín, carga suficiente para no rebotar.'},
 esc:{g:'Escalada',n:'Escalada sentado',c:'#ff6b57',p:'Sentado',k:7,cue:'Sube carga cada 30 s, empuja con talón, hombros relajados.'},
 escp:{g:'Escalada',n:'Escalada de pie',c:'#ff3b30',p:'De pie (pos. 3)',k:8,cue:'Carga alta, manos al frente, peso sobre los pedales.'},
 spr:{g:'Sprint',n:'Sprint',c:'#ff2f92',p:'Sentado o de pie',k:6,cue:'Ataques de 15 a 20 s a máxima velocidad con carga real, recupera entre ataques.'},
 vca:{g:'Vuelta a la calma',n:'Vuelta a la calma',c:'#8d7bff',p:'Sentado',k:2,cue:'Baja carga y pulsaciones. Al terminar, estiramientos.'}
};
const POS=['Sentado','De pie (pos. 2)','De pie (pos. 3)','Alterna sentado / de pie','Sentado o de pie'];
const ZN=[['Z1','50–60 %'],['Z2','60–70 %'],['Z3','70–80 %'],['Z4','80–90 %'],['Z5','90–100 %']];
// Escala de intensidad (misma que Bestcycling): Z1 azul, Z2 verde, Z3 amarillo, Z4 naranja, Z5 rojo
const ZC=['#2f9bff','#22c55e','#ffd400','#ff8a00','#ff2d2d'];
const ZNAME=['Recuperación','Aeróbica suave','Resistencia media','Media-alta','Máximo esfuerzo'];
const BRAND={bg:'#0b0b0b',lime:'#a3ff12',ink:'#f4f4f4'};
const zone=k=>k<=3?0:k<=4?1:k<=6?2:k<=7?3:4;
const colOf=b=>ZC[zone(b.k)];
// Carga en palabras (la escala interna 1–10 sigue definiendo zona y color).
const CARGA=['Ligera','Intermedia','Moderada','Fuerte'];
const CARGA_K=[3,5,7,9]; // valor interno al elegir cada palabra en el editor
const cargaI=k=>k<=3?0:k<=5?1:k<=7?2:3;
const cargaTxt=k=>CARGA[cargaI(k)];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tyOf=b=>TY[b.t]||TY.lla;
// Nombre del bloque para los alumnos: sin la posición si el instructor no la ha activado.
const nameFor=(b,pos)=>pos?tyOf(b).n:tyOf(b).g;
const relTxt=b=>{const q=b.rpm/b.bpm;return Math.abs(q-1)<.06?'Al tiempo':Math.abs(q-.5)<.04?'Medio tiempo':Math.abs(q-2)<.1?'Doble tiempo':'Libre'};
const pedalEvery=b=>{const q=b.rpm/b.bpm;return Math.abs(q-.5)<.04?2:Math.abs(q-1)<.06?1:Math.abs(q-2)<.1?.5:0};
function cueTxt(b){
 const r=relTxt(b),d=b.e-b.s;
 let c=r==='Al tiempo'?'Una pedalada por cada beat. ':r==='Medio tiempo'?'Una pedalada cada 2 beats. ':r==='Doble tiempo'?'Dos pedaladas por beat. ':'Cadencia libre, sin ir al beat. ';
 c+=b.cue||tyOf(b).cue;
 if(!b.cue&&b.t==='spr'&&d>40)c+=' Haz '+Math.max(1,Math.floor(d/40))+' ataques de 20 s.';
 if(!b.cue&&b.t&&b.t.startsWith('esc')&&d>90)c+=' Sube media vuelta de carga cada minuto.';
 return c;
}
const posShort=p=>/alterna/i.test(p)?'Saltos':/o de pie/i.test(p)?'Libre':/pie/i.test(p)?'De pie':'Sentado';

// Ciclista dibujado según la posición
function rider(p,col){
 const st=/pie \(pos\. 3\)/.test(p)?3:/pie \(pos\. 2\)/.test(p)?2:/alterna/i.test(p)?4:1;
 const R={1:{h:[84,52],s:[126,26],hd:[139,12],k:[112,72],f:[100,112],hn:[156,52]},
          2:{h:[96,34],s:[116,0],hd:[122,-16],k:[118,72],f:[104,112],hn:[156,52]},
          3:{h:[106,32],s:[142,8],hd:[156,-4],k:[124,74],f:[104,112],hn:[164,50]}}[st===4?2:st];
 const L=(a,b)=>'<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'"/>';
 const bike='<g stroke="#ffffff70" stroke-width="5" fill="none" stroke-linecap="round"><circle cx="45" cy="105" r="30"/><circle cx="160" cy="105" r="30"/>'+L([45,105],[96,105])+L([96,105],[86,62])+L([88,68],[148,62])+L([96,105],[148,62])+L([148,62],[160,105])+L([148,62],[154,50])+L([76,58],[96,58])+'</g>';
 const body='<g stroke="'+col+'" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round">'+L(R.h,R.s)+L(R.s,R.hn)+'<polyline points="'+[R.h,R.k,R.f].map(x=>x.join(',')).join(' ')+'"/></g><circle cx="'+R.hd[0]+'" cy="'+R.hd[1]+'" r="13" fill="'+col+'"/>';
 const arr=st===4?'<g fill="'+col+'"><path d="M196 10 l-10 14 h7 v26 h6 v-26 h7z" transform="translate(-4 0)"/><path d="M196 92 l-10 -14 h7 v-26 h6 v26 h7z" transform="translate(-4 0)"/></g>':'';
 return '<svg viewBox="0 -32 210 170" aria-hidden="true">'+bike+body+arr+'</svg>';
}

// Logo CYCLEBEAT: onda de sonido verde y, si se pide, el nombre debajo
const WAVE=[15,35,25,65,45,100,80,160,225,160,80,100,42,68,25,35,15];
function logo(o={}){
 const bars=WAVE.map((h,i)=>'<line class="wv" x1="'+(90+i*29)+'" y1="'+(125-h/2)+'" x2="'+(90+i*29)+'" y2="'+(125+h/2)+'" style="--h:'+h+'"/>').join('');
 const wave='<g stroke="'+BRAND.lime+'" stroke-width="13" stroke-linecap="round"><line x1="0" y1="125" x2="644" y2="125" stroke-width="5"/>'+bars+'</g>';
 if(o.mark===false)return '<svg viewBox="0 0 644 250" class="logo" role="img" aria-label="CYCLEBEAT">'+wave+'</svg>';
 // Igual que el logo de referencia: la onda en sus mismas medidas y las letras CYCLEBEAT
 // recortadas de la imagen original (logo-texto.png), sin "Miraflores".
 return '<svg viewBox="190 115 1220 580" class="logo" role="img" aria-label="CYCLEBEAT"><g transform="translate(478,125)">'+wave+'</g><image href="logo-texto.png" x="213" y="437" width="1188" height="245"/></svg>';
}

// Conexión en vivo con el servidor de la sala
const Live={showPos:false,plan:null,st:{playing:false,pos:0,ts:0,rate:1,started:false,startAt:0},off:0,cfg:{warn:10},on:{},me:null,player:null};
const srvNow=()=>Date.now()+Live.off;
function livePos(){const s=Live.st;if(!s.playing)return s.pos;return s.pos+(srvNow()-s.ts)/1000*(s.rate||1)}
// Segundos que faltan para que empiece la clase (cuenta atrás), o 0.
const startLeft=()=>Live.st.started&&Live.st.startAt?Math.max(0,(Live.st.startAt-srvNow())/1000):0;
const cbCode=()=>{try{return localStorage.getItem('cb_code')||''}catch(e){return ''}};
const cmd=(c,x)=>fetch('/api/cmd',{method:'POST',headers:{'Content-Type':'application/json','X-CB-Code':cbCode()},body:JSON.stringify(Object.assign({cmd:c},x||{}))}).then(r=>r.json()).catch(()=>({error:'Sin conexión'}));
function liveConnect(role,kind){
 const es=new EventSource('/events'+(role?'?role='+role+'&kind='+(kind||''):''));
 es.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.now){const o=m.now-Date.now();Live.off=Live.off?Live.off*.7+o*.3:o}
  // tras una actualización el programa se reinicia: las ventanas abiertas se recargan solas con la versión nueva
  if(m.type==='hello'&&m.version!=null){if(Live.ver!=null&&Live.ver!==m.version){location.reload();return}Live.ver=m.version}
  if(m.me)Live.me=m.me;
  if(m.player!==undefined)Live.player=m.player;
  if(m.plan!==undefined)Live.plan=m.plan;
  if(m.st)Live.st=m.st;
  if(m.cfg)Live.cfg=m.cfg;
  if(m.vol)Live.vol=m.vol;
  if(m.np)Live.np=m.np;
  if(m.showPos!==undefined)Live.showPos=!!m.showPos;
  if(role==='player')playerOn(m);
  (Live.on[m.type]||(()=>{}))(m);
  (Live.on.any||(()=>{}))(m);
 };
 es.onerror=()=>{(Live.on.down||(()=>{}))()};
 es.onopen=()=>{(Live.on.up||(()=>{}))()};
 return es;
}
const idxAt=(P,t)=>{for(let i=P.length-1;i>=0;i--)if(t>=P[i].s)return i;return 0};

/* ---------- Reproductor de la música ----------
   Solo una ventana reproduce: la que el servidor elige (salida de video o panel).
   Ejecuta las órdenes (iniciar, pausa, siguiente…) y avisa al servidor de su posición. */
const Player={au:null,id:null,timer:null,blocked:false,fade:null};
// Volumen: baja o sube con un fundido corto (0,6 s) para que no sea brusco.
function applyVol(){
 const a=playerEl(),v=Live.vol||{},target=v.duck?Math.max(0,1-(v.level||50)/100):1;
 clearInterval(Player.fade);const from=a.volume,t0=performance.now();
 Player.fade=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/600);a.volume=from+(target-from)*k;if(k>=1)clearInterval(Player.fade)},30);
}
const isPlayer=()=>Live.me&&Live.player===Live.me;
// La música sale por la salida predeterminada de Windows, como en la versión 3.
function postState(extra){if(!isPlayer()||!Player.au)return;const a=Player.au;fetch('/api/live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({type:'state',playing:!a.paused&&!a.ended,pos:a.currentTime,rate:a.playbackRate},extra||{}))}).catch(()=>{})}
function playerEl(){
 if(Player.au)return Player.au;
 const a=Player.au=new Audio();a.preload='auto';
 a.onplay=a.onpause=a.onseeked=()=>postState();
 a.onended=()=>{if(isPlayer())fetch('/api/live',{method:'POST',headers:{'Content-Type':'application/json','X-CB-Player':Live.me||''},body:JSON.stringify({type:'state',ended:true})}).catch(()=>{})};
 setInterval(()=>{if(isPlayer()&&!a.paused)postState()},2000);
 return a;
}
function tryPlay(){const a=playerEl();a.play().then(()=>{Player.blocked=false;(Live.on.sound||(()=>{}))(false)}).catch(()=>{Player.blocked=true;(Live.on.sound||(()=>{}))(true)})}
function playerSync(){
 const a=playerEl(),pl=Live.plan;
 if(!isPlayer()||!pl){if(!a.paused)a.pause();if(!pl){Player.id=null;a.removeAttribute('src')}return}
 if(Player.id!==pl.id){Player.id=pl.id;a.src='/api/audio/'+pl.id;a.load();
  a.addEventListener('loadedmetadata',()=>{a.currentTime=Live.st.started?livePos():0;if(Live.st.playing)tryPlay()},{once:true});return}
 // un reproductor que toma el relevo a mitad de clase se pone al día
 if(Live.st.playing&&a.paused&&!startLeft()){a.currentTime=livePos();tryPlay()}
}
function scheduleStart(){
 clearTimeout(Player.timer);
 const w=startLeft()*1000;
 Player.timer=setTimeout(()=>{const a=playerEl();if(!isPlayer())return;a.currentTime=0;tryPlay()},w);
}
function playerOn(m){
 if(m.type==='vol'){applyVol();return}
 if(m.type==='hello'||m.type==='player'||m.type==='plan'){playerSync();applyVol();if(m.type!=='plan'&&startLeft())scheduleStart();return}
 // fin de la clase: la música baja suave hasta el silencio
 if(m.type==='fadeout'){if(!isPlayer())return;const a=playerEl();clearTimeout(Player.timer);clearInterval(Player.fade);
  const from=a.volume,t0=performance.now(),ms=m.ms||2500;
  Player.fade=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);a.volume=from*(1-k)*(1-k);if(k>=1){clearInterval(Player.fade);a.pause()}},30);return}
 if(m.type!=='cmd'||!isPlayer()||!Live.plan)return;
 const a=playerEl(),P=Live.plan.blocks,t=a.currentTime,i=idxAt(P,t);
 // cambio manual: baja el volumen suave, salta y lo vuelve a subir suave (sin golpe de audio)
 const seek=x=>{
  x=clamp(x,0,Live.plan.T-.5);
  if(a.paused){a.currentTime=x;postState();return}
  clearInterval(Player.fade);const from=a.volume,t0=performance.now();
  Player.fade=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/350);a.volume=from*(1-k);
   if(k>=1){clearInterval(Player.fade);a.currentTime=x;postState();applyVol()}},25);
 };
 switch(m.cmd){
  case'start':scheduleStart();break;
  case'stop':clearTimeout(Player.timer);a.pause();a.currentTime=0;break;
  case'toggle':if(a.paused)tryPlay();else a.pause();break;
  case'pause':a.pause();break;
  case'next':seek(P[Math.min(P.length-1,i+1)].s);break;
  case'prev':seek(P[t-P[i].s>3?i:Math.max(0,i-1)].s);break;
  case'restart':seek(0);break;
  case'seek':seek(m.pos);break;
 }
}
// Resumen de cierre de la clase (pantalla final del instructor).
// Carga de entrenamiento al estilo TSS: horas × IF² × 100, con un IF medio por zona.
// Esfuerzo percibido (RPE 1–10) ≈ escala interna de carga del bloque.
const ZIF=[.55,.68,.8,.92,1.05];
const DEPIE={car:1,escp:1,sal:.5,spr:.5};
function claseStats(P,tEnd){
 const z=[0,0,0,0,0];let T=0,pts=0,rpe=0,rpeMax=0,rpm=0,pie=0,esc=0,spr=0,n=0,prev='';
 for(const b of P){const d=Math.max(0,Math.min(b.e,tEnd)-b.s);if(d<=0)continue;n++;
  const zi=zone(b.k);z[zi]+=d;T+=d;pts+=d/3600*ZIF[zi]*ZIF[zi]*100;
  const r=clamp(b.k,1,10);rpe+=r*d;rpeMax=Math.max(rpeMax,r);rpm+=b.rpm*d;pie+=(DEPIE[b.t]||0)*d;
  const g=b.t==='esc'||b.t==='escp'?'esc':b.t;if(g!==prev){if(g==='esc')esc++;if(g==='spr')spr++}prev=g}
 pts=Math.round(pts);
 const IF=T?Math.sqrt(pts/(T/3600)/100):0,nivel=IF<.7?'Suave':IF<.8?'Moderada':IF<.9?'Exigente':'Muy exigente';
 return{T,z,pts,nivel,rpe:T?rpe/T:0,rpeMax,rpm:T?Math.round(rpm/T):0,pie,esc,spr,n,alta:z[3]+z[4]};
}
function cierreTxt(s){ // puntos clave para que el instructor cierre con sus palabras
 const m=x=>Math.round(x/60),L=[];
 L.push(m(s.T)+' minutos pedaleados'+(s.alta>=60?', '+m(s.alta)+' en zona 4–5':''));
 L.push('Carga de '+s.pts+' puntos: sesión '+s.nivel.toLowerCase());
 L.push('Esfuerzo medio '+s.rpe.toFixed(1).replace('.',',')+'/10'+(s.rpeMax>=9?', picos de '+s.rpeMax+'/10':''));
 const ex=[];if(s.esc)ex.push(s.esc+(s.esc>1?' escaladas':' escalada'));if(s.spr)ex.push(s.spr+(s.spr>1?' sprints':' sprint'));if(s.pie>=60)ex.push(m(s.pie)+' min de pie');
 if(ex.length)L.push(ex.join(' · '));
 L.push((s.nivel==='Exigente'||s.nivel==='Muy exigente'?'Recordar: hidratarse, estirar y descansar':'Recordar: hidratarse y estirar')+', y limpiar su bici con los insumos de la sala');
 return L;
}
// Formato fijo de los nombres al crear una clase:
// instructor → "INSTRUCTOR: Nombre"  ·  clase → "Nombre de la clase -CYCLEBEAT"
const insBase=n=>String(n||'').trim().replace(/^instructor\s*:\s*/i,'').trim();
const insFmt=n=>{n=insBase(n);return n?'INSTRUCTOR: '+n:''};
const nomBase=n=>String(n||'').trim().replace(/\s*-\s*cyclebeat\s*$/i,'').trim();
const nomFmt=n=>{n=nomBase(n);return n?n+' -CYCLEBEAT':''};
