// Guarda la app en el teléfono para que abra aunque no haya internet (las clases ya están en el teléfono).
const V='cb-app-202612311500',F=['./','index.html','common.js','analisis.bin','editor.js','nube.js','fonts.css','logo-texto.png','icono.png','manifest.json','fonts/bebas.woff2','fonts/barlow-400.woff2','fonts/barlow-600.woff2','fonts/barlow-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// primero la red (para recibir mejoras), y si no hay internet, lo guardado
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
