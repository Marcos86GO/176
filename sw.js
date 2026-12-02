// Service worker de 176: red primero (los datos cambian a menudo) y copia local para abrir sin conexión.
// En quiensuma176.pages.dev (Cloudflare), si la red no responde a tiempo (en España algunos operadores bloquean
// direcciones de Cloudflare durante los partidos de LaLiga), lleva a la dirección alternativa de GitHub Pages.
var CACHE = '176-v16';
var BASE = ['./', 'index.html', 'aprende.js', 'data/mapa.js', 'data/contenido.js', 'data/sondeos.js', 'data/sondeos-xvi.js', 'data/escrutinio.js', 'data/senado2023.js', 'data/congreso2023.js', 'data/afinidad.js', 'data/serie.js', 'data/transferencia.js', 'manifest.webmanifest', 'icons/icono-192.png', 'icons/icono-512.png', 'icons/icono.svg'];
var ALT = 'https://marcos86go.github.io/176/';
var EN_CF = /\.pages\.dev$/.test(self.location.hostname);
var T_PAGINA = 5000, T_DATOS = 15000, T_ALT = 6000;

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(BASE); }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

// Promesa con límite de tiempo: si la red no contesta (bloqueo), falla a los `ms` milisegundos
function conTiempo(p, ms){
  return new Promise(function(ok, ko){
    var t = setTimeout(function(){ ko(new Error('tiempo')); }, ms);
    p.then(function(r){ clearTimeout(t); ok(r); }, function(err){ clearTimeout(t); ko(err); });
  });
}
// ¿Responde la dirección alternativa? (petición sin CORS: basta con que conteste)
function altViva(){
  return conTiempo(fetch(ALT + 'manifest.webmanifest?t=' + Date.now(), { mode: 'no-cors', cache: 'no-store' }), T_ALT)
    .then(function(){ return true; }, function(){ return false; });
}
// Página mínima que lleva a la alternativa conservando la pestaña (#directo…) y la consulta
var SALTO = '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>176</title><meta name="theme-color" content="#111B24"><body style="margin:0;background:#111B24;color:#E9EEF2;font:16px system-ui,sans-serif;display:grid;place-items:center;height:100vh">' +
  '<p>Cargando…</p><script>location.replace(' + JSON.stringify(ALT) + ' + location.search + location.hash)</script></body></html>';
function salto(){ return new Response(SALTO, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }); }
// Avisa a las páginas abiertas de que la red de Cloudflare no responde: ellas deciden si ir a la alternativa
function avisar(){
  self.clients.matchAll({ type: 'window' }).then(function(cs){ cs.forEach(function(c){ c.postMessage({ t: '176-sin-red' }); }); });
}

self.addEventListener('fetch', function(e){
  var req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== self.location.origin) return; // analítica, fuentes, etc.: sin tocar
  var key = url.origin + url.pathname; // sin ?t=…: una sola copia de cada archivo aunque se pida cada minuto
  var copia = function(){ return caches.match(key).then(function(r){
    return r || (req.mode === 'navigate' ? caches.match(url.origin + url.pathname.replace(/[^/]*$/, '')) : Response.error());
  }); };
  var guardar = function(res){ if(res.ok){ var c = res.clone(); caches.open(CACHE).then(function(ca){ ca.put(key, c); }); } return res; };

  if(EN_CF && req.mode === 'navigate'){
    // Abrir la web: si Cloudflare no contesta en 5 s, a la alternativa; sin conexión ninguna, la copia local
    e.respondWith(conTiempo(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }), T_PAGINA).then(guardar).catch(function(){
      return altViva().then(function(viva){ return viva ? salto() : copia(); });
    }));
    return;
  }
  var red = fetch(req, { cache: 'no-cache' });
  e.respondWith((EN_CF ? conTiempo(red, T_DATOS) : red).then(guardar).catch(function(){
    if(EN_CF) avisar();
    return copia();
  }));
});
