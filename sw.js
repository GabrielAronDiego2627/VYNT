// VYNT · service worker: la app funciona sin conexión
// - Archivos de la app: primero la red (para recibir las actualizaciones) y, si no hay conexión, la copia guardada.
// - Fotos, librería y fuentes: la copia guardada (se actualiza en segundo plano).
// - Datos de Supabase (solo lecturas): primero la red y, sin conexión, la última respuesta guardada.
//   Las escrituras nunca se guardan aquí: las sesiones sin conexión las encola la app.
const APP = 'vynt-app-v1', FOTOS = 'vynt-fotos-v1', LIBS = 'vynt-libs-v1', DATOS = 'vynt-datos-v1';
const BASE = ['/', '/app.js', '/formas.js', '/manifest.json', '/icono.svg', '/icono-192.png', '/icono-512.png', '/icono-180.png', '/icono-maskable-512.png', '/privacidad', '/informe.js', ...['sesiones', 'amigos', 'comentarios', 'alumnos', 'marcas', 'rutinas'].map(n => `/img/vacio-${n}.jpg`)]; // sin .html: Vercel redirige a la URL limpia

// La librería de Supabase (versión fija) y sus dependencias: se guardan al instalar para que la app abra sin conexión
const LIB = ['@supabase/supabase-js@2.120.0', '@supabase/auth-js@2.120.0', '@supabase/postgrest-js@2.120.0', '@supabase/realtime-js@2.120.0', '@supabase/storage-js@2.120.0', '@supabase/functions-js@2.120.0', '@supabase/phoenix@0.4.5', 'iceberg-js@0.8.1', 'tslib@2.8.1'].map(m => `https://cdn.jsdelivr.net/npm/${m}/+esm`);

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(APP).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => { })))),
    caches.open(LIBS).then(c => Promise.all(LIB.map(u => c.match(u).then(h => h || c.add(u)).catch(() => { }))))
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  const vivas = [APP, FOTOS, LIBS, DATOS];
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('vynt-') && !vivas.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'limpiar-datos') e.waitUntil(caches.delete(DATOS)); // al cerrar sesión, no dejar datos del usuario en el móvil
});

const conTiempo = (p, ms) => new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error('tiempo')), ms); p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); mal(e); }); });

async function redPrimero(req, cache, clave, ms, opciones) {
  const red = fetch(req).then(async r => {
    if (r.ok && !r.redirected) { const c = await caches.open(cache); await c.put(clave, r.clone()); }
    return r;
  });
  try { return await conTiempo(red, ms); }
  catch (e) {
    const g = await caches.match(clave, opciones);
    if (g) { red.catch(() => { }); return g; }
    return red; // sin copia guardada: que la app vea el error real
  }
}
async function guardadoPrimero(req, cache) {
  const g = await caches.match(req);
  const red = fetch(req).then(async r => { if (r.ok || r.type === 'opaque') { const c = await caches.open(cache); await c.put(req, r.clone()); } return r; });
  if (g) { red.catch(() => { }); return g; }
  return red;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // Supabase: solo se guardan lecturas de datos (nunca inicio de sesión ni escrituras)
  if (url.hostname.endsWith('.supabase.co')) {
    if (!url.pathname.startsWith('/rest/v1/')) return;
    if (req.method === 'GET') { e.respondWith(redPrimero(req, DATOS, req, 8000)); return; }
    if (req.method === 'POST' && /\/rest\/v1\/rpc\/(mi_perfil|mis_pesos|mis_vinculos|datos_alumno|pesos_alumno|mis_comentarios)$/.test(url.pathname)) {
      // las funciones de lectura van por POST: se guardan con una clave GET con su cuerpo
      e.respondWith(req.clone().text().then(cuerpo => redPrimero(req, DATOS, new Request(url.href + '?cuerpo=' + encodeURIComponent(cuerpo)), 8000)));
    }
    return;
  }
  if (req.method !== 'GET') return;
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(guardadoPrimero(req, LIBS)); return; }
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/fotos/')) { e.respondWith(guardadoPrimero(req, FOTOS)); return; }
  if (req.mode === 'navigate') {
    const clave = url.pathname.startsWith('/privacidad') ? '/privacidad' : '/';
    e.respondWith(redPrimero(req, APP, clave, 4000, { ignoreSearch: true }));
    return;
  }
  e.respondWith(redPrimero(req, APP, new Request(url.origin + url.pathname), 4000, { ignoreSearch: true }));
});
