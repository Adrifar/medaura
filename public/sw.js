const CACHE = 'medaura-v5';
const ARQUIVOS = ['./', './index.html', './acesso.js', './logo-medaura.png', './icon-192.png', './icon-512.png', './favicon-64.png', './fundo-cartao-1.jpg', './fundo-cartao-2.jpg', './manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
  );
  self.clients.claim();
});

// index.html (navegação): tenta a rede primeiro, só usa o cache se estiver offline.
// Assim, toda atualização que eu publicar chega na hora, e o offline continua funcionando.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  const ehNavegacao = e.request.mode === 'navigate' || e.request.url.endsWith('index.html') || e.request.url.endsWith('/');
  if (ehNavegacao){
    e.respondWith(
      fetch(e.request)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copia));
          }
          return resp;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // demais arquivos (ícones, manifest etc.): cache primeiro, rede como reforço
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const rede = fetch(e.request)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copia));
          }
          return resp;
        })
        .catch(() => cached);
      return cached || rede;
    })
  );
});
