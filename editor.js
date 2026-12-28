// Editor de la línea de tiempo: el instructor recorre su pista, agrega zonas donde quiera,
// sube o baja la intensidad y elige técnica, posición y cadencia de cada zona.
// Lo usan el panel de la PC y la app del instructor (necesita common.js y analisis.js).
const CB_ZK=[2,4,6,7,9]; // carga interna para cada zona Z1..Z5
const CB_TEC=['lla','sal','car','esc','escp','spr','rec'];

// Clase armada a mano: calentamiento, un tramo de trabajo para repartir y el final.
function cbManual(A,opts){
 const o=cbOpts(opts),T=A.T,wu=Math.min(o.wu*60,T*.3),fin=o.fin?Math.min(o.fin*60,T*.3):0,P=[];
 const add=(s,e,t,z)=>{if(e-s<5)return;const b=cbBlock(A,s,e,o,'',0,0);b.t=t;b.p=TY[t].p;b.k=t==='fin'?TY.fin.k:CB_ZK[z];if(t==='cal'||t==='fin')b.rpm=Math.min(b.rpm,Math.max(o.rmin,70));P.push(b)};
 if(wu)add(0,Math.round(wu),'cal',0);
 add(Math.round(wu),Math.round(T-fin),'lla',1);
 if(fin)add(Math.round(T-fin),T,'fin',0);
 return P;
}

function cbEditor({A,file,blocks,opts,title}){
 const o=cbOpts(opts),T=A.T;
 const LUPA='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" style="margin-right:2px;vertical-align:-3px"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg>';
 const hist=[];let toque=null,P=blocks.map(b=>Object.assign({},b)),sel=0,zoom=1,drag=null,playing=false,raf=0;
 if(!document.getElementById('cbEdCss')){const st=document.createElement('style');st.id='cbEdCss';st.textContent=`
#cbEd{position:fixed;inset:0;z-index:50;background:#0a0a0a;color:#f5f5f5;display:flex;flex-direction:column;font:15px/1.4 Barlow,"Segoe UI",system-ui,sans-serif;padding:max(10px,env(safe-area-inset-top)) 0 max(10px,env(safe-area-inset-bottom))}
#cbEd *{box-sizing:border-box;min-width:0}
#cbEd button,#cbEd select{font:inherit;color:#f5f5f5;background:#1c1c1c;border:1px solid #2f2f2f;border-radius:12px;min-height:44px;padding:0 12px;font-weight:600;cursor:pointer;width:auto}
#cbEd select{width:100%;background:#0a0a0a}
#cbEd button.pri{background:#a3ff12;border-color:#a3ff12;color:#0a0a0a;font-weight:700}
#cbEd button:disabled{opacity:.35}
#cbEd .eh{display:flex;align-items:center;gap:10px;padding:0 14px 10px;border-bottom:1px solid #232323}
#cbEd .eh .t{flex:1}#cbEd .eh b{display:block;font:400 26px/1 "Bebas Neue",sans-serif;letter-spacing:.03em}#cbEd .eh span{font-size:13px;color:#9a9a9a}
#cbEd .body{flex:1;overflow:auto;padding:12px 14px;display:grid;gap:12px;align-content:start;grid-auto-rows:max-content;max-width:1100px;width:100%;margin:0 auto}
#cbEd .tl{position:relative;min-height:274px;overflow-x:auto;overflow-y:hidden;background:#0d0d0d;border:1px solid #232323;border-radius:14px;-webkit-overflow-scrolling:touch;touch-action:pan-x}
#cbEd .trk{position:relative;height:270px}
#cbEd canvas{position:absolute;left:0;top:0;height:100%;pointer-events:none}
#cbEd .bk{position:absolute;bottom:108px;border-radius:6px 6px 0 0;opacity:.88;display:flex;align-items:flex-start;justify-content:center;font:400 17px/1 "Bebas Neue",sans-serif;color:#0a0a0a;padding-top:4px;overflow:hidden;border-right:2px solid #0d0d0d}
#cbEd .bk.on{opacity:1;box-shadow:0 0 0 3px #fff inset}
#cbEd .hd{position:absolute;top:0;bottom:22px;width:26px;margin-left:-13px;cursor:ew-resize;z-index:3;display:flex;justify-content:center;touch-action:none}
#cbEd .hd::after{content:"";width:4px;border-radius:2px;background:#ffffffb0;margin-top:6px}
#cbEd .hd.lk{cursor:default}#cbEd .hd.lk::after{background:#ffffff40}
#cbEd .ph{position:absolute;top:0;bottom:0;width:2px;background:#a3ff12;box-shadow:0 0 8px #a3ff12;z-index:6;pointer-events:none}
#cbEd .ph i{position:absolute;left:1px;bottom:-2px;width:30px;height:30px;margin-left:-15px;border-radius:50%;background:#a3ff12;border:3px solid #0d0d0d;box-shadow:0 0 10px #a3ff12a0;pointer-events:auto;cursor:grab;touch-action:none}
#cbEd .ph i::after{content:"";position:absolute;inset:-12px}
#cbEd.arr .ph i{cursor:grabbing;transform:scale(1.15)}
#cbEd .wl{position:absolute;left:6px;bottom:27px;background:#0d0d0dd0;padding:2px 6px;border-radius:6px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#7a7a7a;pointer-events:none;z-index:2}
#cbEd .rl{position:absolute;left:0;right:0;bottom:0;height:22px;border-top:1px solid #232323;font-size:11px;color:#6b6b6b}
#cbEd .rl i{position:absolute;bottom:3px;font-style:normal;transform:translateX(-50%)}
#cbEd .tp{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#cbEd .tp .tm{font:400 26px/1 "Bebas Neue",sans-serif;letter-spacing:.03em;margin-right:auto}
#cbEd .tp .play{min-width:110px}
#cbEd .zg{display:inline-flex;align-items:center;gap:4px;background:#141414;border:1px solid #2a2a2a;border-radius:14px;padding:3px}
#cbEd .zg button{min-width:54px;border:0;background:#232323}
#cbEd .zl{min-width:34px;text-align:center;font-weight:700;font-size:13px;color:#a3ff12}
#cbEd .card{background:#141414;border:1px solid #232323;border-radius:16px;padding:14px;display:grid;gap:12px}
#cbEd .k{font:700 11px Barlow,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#9a9a9a}
#cbEd .zs{display:grid;grid-template-columns:56px 1fr 56px;gap:8px;align-items:stretch}
#cbEd .zs button{font-size:22px;min-height:64px}
#cbEd .zv{border-radius:12px;display:grid;place-items:center;text-align:center;color:#0a0a0a;padding:6px}
#cbEd .zv b{font:400 34px/1 "Bebas Neue",sans-serif}#cbEd .zv span{font-size:13px;font-weight:700}
#cbEd .g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
#cbEd label{display:grid;gap:6px;font-size:13px;font-weight:600;color:#9a9a9a}
#cbEd .rp{display:grid;grid-template-columns:48px 1fr 48px;gap:6px;align-items:center}
#cbEd .rp b{text-align:center;font:400 30px/1 "Bebas Neue",sans-serif}
#cbEd .note{font-size:13px;color:#9a9a9a}
#cbEd .acts{display:flex;flex-wrap:wrap;gap:8px}#cbEd .acts button{flex:1}
#cbEd .lock{border-left:3px solid #a3ff12;padding-left:10px}`;document.head.appendChild(st)}
 const R=document.createElement('div');R.id='cbEd';R.setAttribute('role','dialog');
 R.innerHTML=`<div class="eh"><div class="t"><b>Arma tu clase</b><span></span></div><button data-a="no">Cancelar</button><button class="pri" data-a="ok">Guardar clase</button></div>
 <div class="body">
  <div class="note">Arrastra la <b>línea verde</b> (agárrala del círculo de abajo) o toca la pista para ponerla donde quieras, y pulsa <b>Agregar zona aquí</b> para dividir en ese punto. Arrastra los cortes blancos para ajustarlos. Para ajustar fino, acerca la pista con la <b>lupa +</b> (o pellizca la pista con dos dedos; en la laptop, Ctrl + rueda del mouse). Toca una zona para cambiar su intensidad, técnica, posición y cadencia.</div>
  <div class="tl"><div class="trk"><canvas></canvas><div class="bks"></div><div class="wl">Música</div><div class="ph"><i title="Arrastra la línea"></i></div><div class="rl"></div></div></div>
  <div class="tp"><span class="tm">0:00 / 0:00</span><span class="zg"><button data-a="zm" aria-label="Alejar" disabled>${LUPA}−</button><span class="zl">x1</span><button data-a="zp" aria-label="Acercar">${LUPA}+</button></span><button data-a="pv">◀ Zona</button><button class="pri play" data-a="pl">▶ Escuchar</button><button data-a="nx">Zona ▶</button></div>
  <div class="acts"><button class="pri" data-a="add">+ Agregar zona aquí</button><button data-a="und" disabled aria-label="Deshacer el último cambio">↶ Deshacer</button><button data-a="del">Quitar esta zona</button></div>
  <div class="card" id="cbSel"></div>
 </div>`;
 document.body.appendChild(R);document.body.style.overflow='hidden';
 R.querySelector('.eh span').textContent=title||'';
 const q=s=>R.querySelector(s),tl=q('.tl'),trk=q('.trk'),cv=q('canvas'),bks=q('.bks'),ph=q('.ph'),rl=q('.rl');
 const au=new Audio();const url=URL.createObjectURL(file);au.src=url;au.preload='auto';
 const W=()=>Math.max(tl.clientWidth,tl.clientWidth*zoom),X=t=>t/T*W(),Tx=x=>clamp(x/W()*T,0,T);
 const locked=b=>b.t==='cal'||b.t==='fin'||b.t==='vca';
 const zOf=b=>zone(b.k);
 function rehaz(b){ // vuelve a medir la música del tramo (BPM, fase y cadencia si no se cambió a mano)
  const n=cbBlock(A,b.s,b.e,o,'',0,0);b.bpm=n.bpm;b.en=n.en;b.ph=n.ph;if(!b.rpmM){b.rpm=n.rpm;if(locked(b))b.rpm=Math.min(b.rpm,Math.max(o.rmin,70))}}
 function drawWave(){
  // la onda de la música va en su propia franja, debajo de las zonas, y se pinta con el color de la zona que le toca
  const w=tl.clientWidth,sl=Math.min(tl.scrollLeft,Math.max(0,W()-w)),H=trk.clientHeight,dpr=devicePixelRatio||1;cv.width=w*dpr;cv.height=H*dpr;cv.style.width=w+'px';cv.style.left=sl+'px';const g=cv.getContext('2d');g.scale(dpr,dpr);g.translate(-sl,0);
  const y0=H-22-100,wh=96,cy=y0+wh/2;g.fillStyle='#ffffff08';g.fillRect(sl,y0,w,wh);g.fillStyle='#ffffff14';g.fillRect(sl,y0-2,w,1);
  const en=A.en||[],n=en.length,T=A.T||1,bw=W()/Math.max(1,n);let j=0;
  for(let i=Math.max(0,Math.floor(sl/bw)-1);i<Math.min(n,Math.ceil((sl+w)/bw)+1);i++){const t=(i+.5)*T/n;while(j<P.length-1&&t>=P[j].e)j++;const v=Math.max(.05,en[i]||0);
   g.fillStyle=P[j]?ZC[zOf(P[j])]+(j===sel?'':'b0'):'#ffffff60';g.fillRect(i*bw,cy-v*wh*.46,Math.max(1,bw-(bw>3?1:0)),v*wh*.92)}
 }
 function draw(){
  trk.style.width=W()+'px';drawWave();
  bks.innerHTML=P.map((b,i)=>{const z=zOf(b);return '<div class="bk'+(i===sel?' on':'')+'" style="left:'+X(b.s)+'px;width:'+(X(b.e)-X(b.s))+'px;height:'+(28+z*30)+'px;background:'+ZC[z]+'">'+(X(b.e)-X(b.s)>34?ZN[z][0]:'')+'</div>'}).join('')+
   P.slice(1).map((b,i)=>'<div class="hd" data-h="'+(i+1)+'" style="left:'+X(b.s)+'px"></div>').join('');
  const pps=W()/T,step=[1,2,5,10,15,30,60,120,300,600].find(x=>x*pps>=64)||600,mk=[];for(let t=0;t<=T;t+=step)mk.push('<i style="left:'+X(t)+'px">'+fmt(t)+'</i>');rl.innerHTML=mk.join('');
  panel();tick();
 }
 function panel(){
  const b=P[sel],z=zOf(b),lk=locked(b);
  q('#cbSel').innerHTML=`<div class="k">Zona ${sel+1} de ${P.length} · ${fmt(b.s)} – ${fmt(b.e)} (${fmt(b.e-b.s)})</div>
   <div class="zs"><button data-a="zd" ${lk||z===0?'disabled':''} aria-label="Bajar intensidad">▼</button><div class="zv" style="background:${ZC[z]}"><b>${ZN[z][0]}</b><span>${ZNAME[z]}</span></div><button data-a="zu" ${lk||z===4?'disabled':''} aria-label="Subir intensidad">▲</button></div>
   ${lk?'<div class="note lock">'+esc(tyOf(b).n)+': va siempre en zona blanca, esfuerzo muy ligero. Su largo lo eligió el instructor al crear la clase.</div>':''}
   <div class="g2">
    <label>Técnica<select data-f="t" ${lk?'disabled':''}>${(lk?[b.t]:CB_TEC).map(t=>'<option value="'+t+'"'+(t===b.t?' selected':'')+'>'+TY[t].n+'</option>').join('')}</select></label>
    <label>Posición<select data-f="p" ${b.t==='fin'?'disabled':''}>${[...new Set([...POS,b.p])].map(p=>'<option'+(p===b.p?' selected':'')+'>'+esc(p)+'</option>').join('')}</select></label>
    <label>Cadencia<div class="rp"><button data-a="r-">−</button><b>${b.rpm} RPM</b><button data-a="r+">+</button></div><span class="note">Música: ${Math.round(b.bpm)} BPM · ${relTxt(b).toLowerCase()}${b.rpmM?' · <a href="#" data-a="r0" style="color:#a3ff12">usar la de la música</a>':''}</span></label>
   </div>`;
  q('[data-a=del]').disabled=lk||P.filter(x=>!locked(x)).length<2;q('[data-a=add]').disabled=false;q('[data-a=und]').disabled=!hist.length;
 }
 function tick(){const t=au.currentTime||0;ph.style.left=X(t)+'px';q('.tm').textContent=fmt(t)+' / '+fmt(T);q('[data-a=pl]').textContent=au.paused?'▶ Escuchar':'❚❚ Pausa'}
 function loop(){tick();if(!au.paused){const x=X(au.currentTime);if(x<tl.scrollLeft||x>tl.scrollLeft+tl.clientWidth-20)tl.scrollLeft=x-40;raf=requestAnimationFrame(loop)}}
 const selAt=t=>{sel=idxAt(P,t);draw()};
 const seek=t=>{au.currentTime=clamp(t,0,T-.05);selAt(au.currentTime)};
 // tocar la pista: mover la línea; arrastrar un corte: ajustarlo
 trk.addEventListener('pointerdown',e=>{
  const h=e.target.closest('.hd'),r=trk.getBoundingClientRect();
  if(h){const i=+h.dataset.h;drag={i,antes:foto(),s0:sel};h.setPointerCapture(e.pointerId);e.preventDefault();return}
  // la línea verde se arrastra desde su círculo (o, con el mouse, desde cualquier punto de la pista)
  if(e.target.closest('.ph i')||e.pointerType==='mouse'){drag={ph:1};R.classList.add('arr');trk.setPointerCapture(e.pointerId);e.preventDefault();au.currentTime=clamp(Tx(e.clientX-r.left),0,T-.05);tick();return}
  // con el dedo: un toque mueve la línea; deslizar mueve la pista y pellizcar hace zoom (no mueven la línea)
  toque={x:e.clientX,y:e.clientY,id:e.pointerId};
 });
 trk.addEventListener('pointermove',e=>{if(!drag)return;const r=trk.getBoundingClientRect();
  if(drag.ph){au.currentTime=clamp(Tx(e.clientX-r.left),0,T-.05);tick();const tr=tl.getBoundingClientRect();
   if(e.clientX>tr.right-30)tl.scrollLeft+=12;else if(e.clientX<tr.left+30)tl.scrollLeft-=12;return}
  const i=drag.i,a=P[i-1],b=P[i];
  const t=Math.round(clamp(Tx(e.clientX-r.left),a.s+10,b.e-10));a.e=t;b.s=t;
  q('.hd[data-h="'+i+'"]').style.left=X(t)+'px';const els=bks.querySelectorAll('.bk');els[i-1].style.width=(X(a.e)-X(a.s))+'px';els[i].style.left=X(b.s)+'px';els[i].style.width=(X(b.e)-X(b.s))+'px';drawWave()});
 const endDrag=()=>{if(!drag)return;if(drag.ph){drag=null;R.classList.remove('arr');selAt(au.currentTime);return}const i=drag.i,d=drag;drag=null;rehaz(P[i-1]);rehaz(P[i]);apunta(d.antes,d.s0);draw()};
 trk.addEventListener('pointerup',e=>{if(toque&&toque.id===e.pointerId&&!pz&&Math.hypot(e.clientX-toque.x,e.clientY-toque.y)<10){const r=trk.getBoundingClientRect();seek(Tx(e.clientX-r.left))}toque=null;endDrag()});
 trk.addEventListener('pointercancel',()=>{toque=null});trk.addEventListener('pointercancel',endDrag);
 R.addEventListener('change',e=>{const f=e.target.dataset.f;if(!f)return;const b=P[sel],antes=foto(),s0=sel;
  if(f==='t'){b.t=e.target.value;b.p=TY[b.t].p}else b[f]=e.target.value;apunta(antes,s0);draw()});

 // zona nueva en un corte entre dos zonas: mete una zona nueva tomando tiempo de las zonas vecinas de trabajo
 // «Deshacer»: guarda cómo estaba la clase antes de cada cambio (hasta 100 pasos)
 const foto=()=>JSON.stringify(P);
 function apunta(antes,s0){if(antes!==foto()){hist.push({P:antes,sel:s0});if(hist.length>100)hist.shift()}q('[data-a=und]').disabled=!hist.length}
 function deshacer(){const o=hist.pop();if(o){P=JSON.parse(o.P);sel=Math.min(o.sel,P.length-1);draw()}q('[data-a=und]').disabled=!hist.length}
 function insEntre(i){
  const a=P[i-1],b=P[i];if(!a||!b)return;
  const toma=x=>locked(x)?0:Math.max(0,Math.min(30,Math.floor((x.e-x.s-10)/2)));
  let ta=toma(a),tb=toma(b);
  if(ta+tb<10){alert('No hay espacio aquí: las zonas de al lado ya son muy cortas. Alarga una arrastrando su corte.');return}
  const base=!locked(b)?b:!locked(a)?a:null;
  const n=Object.assign({},base||{t:'lla',p:TY.lla.p,k:CB_ZK[1]},{s:a.e-ta,e:b.s+tb,rpmM:false});
  if(base)n.k=CB_ZK[Math.min(4,zOf(base)+1)];
  a.e=n.s;b.s=n.e;rehaz(a);rehaz(b);rehaz(n);P.splice(i,0,n);sel=i;au.currentTime=n.s;draw();
 }
 // zoom: con los botones, pellizcando la pista con dos dedos o con Ctrl + rueda del mouse.
 // El punto de la música que está bajo los dedos (o la línea verde) se queda en su sitio.
 const ZMAX=64;
 function zoomA(z,t,px){zoom=clamp(z,1,ZMAX);draw();tl.scrollLeft=X(t)-px;drawWave();q('.zl').textContent='x'+(zoom<10?Math.round(zoom*10)/10:Math.round(zoom));
  q('[data-a=zm]').disabled=zoom<=1;q('[data-a=zp]').disabled=zoom>=ZMAX}
 let pz=null,wr=0;
 const dist=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY),
  midX=e=>(e.touches[0].clientX+e.touches[1].clientX)/2;
 tl.addEventListener('touchstart',e=>{if(e.touches.length===2){e.preventDefault();const r=tl.getBoundingClientRect(),px=midX(e)-r.left;pz={d:dist(e),z:zoom,t:Tx(px+tl.scrollLeft),px};drag=null;toque=null;R.classList.remove('arr')}},{passive:false});
 tl.addEventListener('touchmove',e=>{if(!pz||e.touches.length!==2)return;e.preventDefault();const z=pz.z*dist(e)/pz.d;cancelAnimationFrame(wr);wr=requestAnimationFrame(()=>zoomA(z,pz.t,pz.px))},{passive:false});
 tl.addEventListener('touchend',e=>{if(e.touches.length<2)pz=null});
 tl.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const r=tl.getBoundingClientRect(),px=e.clientX-r.left;zoomA(zoom*(e.deltaY<0?1.25:.8),Tx(px+tl.scrollLeft),px)},{passive:false});
 tl.addEventListener('scroll',()=>{cancelAnimationFrame(wr);wr=requestAnimationFrame(drawWave)});
 const kz=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||'')){e.preventDefault();deshacer()}};
 return new Promise(done=>{
  const close=v=>{au.pause();cancelAnimationFrame(raf);URL.revokeObjectURL(url);R.remove();document.body.style.overflow='';removeEventListener('resize',draw);removeEventListener('keydown',kz);done(v)};
  R.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(!a)return;e.preventDefault();const b=P[sel],t=au.currentTime||0,antes=foto(),s0=sel;
   switch(a.dataset.a){
    case'und':deshacer();return;
    case'no':if(confirm('¿Salir sin guardar? Se pierden los cambios de la línea de tiempo.'))close(null);break;
    case'ok':close(P.map(x=>{const y=Object.assign({},x);delete y.rpmM;return y}));break;
    case'pl':if(au.paused){au.play().catch(()=>{});loop()}else au.pause();tick();break;
    case'pv':seek(P[Math.max(0,sel-(t-P[sel].s>2?0:1))].s);break;
    case'nx':seek(P[Math.min(P.length-1,sel+1)].s);break;
    case'zm':zoomA(zoom/2,t,tl.clientWidth/2);break;
    case'zp':zoomA(zoom*2,t,tl.clientWidth/2);break;
    case'add':{const i=idxAt(P,t),c=P[i];
     if(c.t==='fin'){insEntre(i);break} // en el final libre: la zona nueva va justo antes del final
     // si la línea está pegada a un borde, la zona nueva va en ese borde
     if(t-c.s<10&&i>0){insEntre(i);break}
     if(c.e-t<10&&i<P.length-1){insEntre(i+1);break}
     if(c.e-c.s<20){alert('Esta zona es muy corta para dividirla: alarga la zona arrastrando un corte.');break}
     const x=Math.round(clamp(t,c.s+10,c.e-10));
     const n=Object.assign({},c,{s:x});c.e=x;
     if(c.t==='cal'){n.t='lla';n.p=TY.lla.p;n.k=CB_ZK[1];c.e=x} // después del calentamiento empieza el trabajo
     rehaz(c);rehaz(n);P.splice(i+1,0,n);sel=i+1;draw();break}
    case'del':{if(locked(b)||P.length<2)break;const i=sel,j=i>0&&!locked(P[i-1])?i-1:i+1<P.length&&!locked(P[i+1])?i+1:-1;
     if(j<0){alert('Esta es la única zona de trabajo: súbela o bájala en lugar de quitarla.');break}const m=P[j];m.s=Math.min(m.s,b.s);m.e=Math.max(m.e,b.e);P.splice(i,1);sel=P.indexOf(m);rehaz(m);draw();break}
    case'zu':b.k=CB_ZK[Math.min(4,zOf(b)+1)];draw();break;
    case'zd':b.k=CB_ZK[Math.max(0,zOf(b)-1)];draw();break;
    case'r+':b.rpm=Math.min(130,b.rpm+1);b.rpmM=1;panel();break;
    case'r-':b.rpm=Math.max(40,b.rpm-1);b.rpmM=1;panel();break;
    case'r0':b.rpmM=0;rehaz(b);panel();break;
   }
   apunta(antes,s0)});
  addEventListener('keydown',kz);
  addEventListener('resize',draw);
  au.addEventListener('pause',tick);au.addEventListener('seeked',tick);
  requestAnimationFrame(draw);
 });
}
