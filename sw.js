const V='alizafar-v257',LIB='az-libs';
const SHELL=['./','index.html','app.css','docstudio.js','edit.js','paperread.js','scan.js','mlist.js','pagecheck.js','sharepages.js','erase.js','ready.js','home.js','inventory.js','studio.js','convert.js','office.js','expense.js','help.js','clouddocs.js','theme.js','theme.css','logo.svg','hand.js','mywrite.js','agent.js','aiapp.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','icon-512-maskable.png','fonts/caveat.woff2','fonts/naskh.woff2','fonts/ruqaa.woff2','fonts/neat.woff2','fonts/quick.woff2'];
const isLib=u=>/\/ocr\/|\/(jszip|html2pdf|html2canvas|docx-preview|pdf|pdf\.worker)\.min\.js$/.test(u);
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==LIB).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
/* Cache first: the app opens straight from the device and does not wait for the network. A new version is installed in the background when sw.js changes. */
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(isLib(r.url)?LIB:V).then(c=>c.put(r,cp))}return res}).catch(()=>r.mode==='navigate'?caches.match('index.html'):undefined)))});
