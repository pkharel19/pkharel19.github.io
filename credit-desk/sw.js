/* The Credit Desk: keeps an offline copy. Raise the number in CACHE with every update, or old files stay on devices. */
const CACHE="credit-desk-v1";
const CORE=["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "fonts/caprasimo.woff2", "fonts/mrs-saint-delafield.woff2", "fonts/outfit.woff2", "data/settings.json", "data/stage-01.json", "data/stage-02.json", "data/stage-03.json", "data/stage-04.json", "data/stage-05.json", "data/stage-06.json", "data/stage-07.json", "data/stage-08.json", "data/stage-09.json", "data/stage-10.json", "data/stage-11.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("credit-desk-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  const mine=()=>caches.open(CACHE).then(c=>c.match(r.mode==="navigate"?"index.html":r,{ignoreSearch:true}));
  e.respondWith(mine().then(hit=>hit||fetch(r)));
});
