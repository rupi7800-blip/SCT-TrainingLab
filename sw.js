/* S.C.T. TrainingLab — service worker (stesso sistema di AgendApp)
   L'app resta sulla versione installata (funziona anche offline) finché
   non premi "Aggiorna": il tasto compare quando version.json annuncia
   una versione nuova. Non serve cambiare questo file a ogni rilascio. */
const CACHE = 'sct-traininglab-app-5';
// Sblocco una tantum (1.8.3): i telefoni fermi a una versione vecchia, dove il tasto
// "Aggiorna" spariva, ricevono questo service worker nuovo, che svuota la copia vecchia
// e ricarica l'app aggiornata. Dopo questo passaggio torna a valere la regola normale:
// l'app resta sulla versione installata finché non si preme "Aggiorna".
const ASSETS = [
  './', './index.html', './css/style.css', './js/config.js', './js/privacy.js', './js/data.js', './js/allenamenti.js', './js/ingressi.js', './js/app.js', './js/aggiornamenti.js', './js/vendor/supabase.js',
  './manifest.webmanifest', './icons/logo.png', './icons/icon-32.png', './icons/icon-180.png', './icons/icon-192.png',
  './icons/icon-512.png', './icons/maskable-512.png', './icons/hift-lab.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      // ricarica solo le finestre in secondo piano: ricaricare la pagina che si sta usando
      // (per esempio mentre si scrive email e password) su iPhone può lasciare le caselle
      // non più selezionabili. La pagina aperta si aggiorna al prossimo avvio o con "Aggiorna".
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(list => Promise.all(list.filter(c => c.visibilityState === 'hidden').map(c => { try { return c.navigate(c.url); } catch (err) { return null; } })))
      .catch(() => {})
  );
});

function fromNetwork(req, key) {
  return fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key || req, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('version.json')) return; // controllo aggiornamenti: sempre dalla rete

  // Pagina: la versione installata; se manca, dalla rete
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html').then(hit => hit || caches.match(req, { ignoreSearch: true }))
        .then(hit => hit || fromNetwork(req, './index.html'))
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // File dell'app e font: prima la copia installata
  const font = url.hostname === 'cdn.jsdelivr.net'; // libreria Supabase
  if (url.origin === self.location.origin || font) {
    e.respondWith(
      caches.match(req, { ignoreSearch: url.origin === self.location.origin })
        .then(hit => hit || fromNetwork(req))
        .catch(() => caches.match(req))
    );
  }
});

// Tasto "Aggiorna": attiva subito un eventuale service worker nuovo
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list[0]) return list[0].focus();
    return self.clients.openWindow('./');
  }));
});
