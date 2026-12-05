/* eslint-disable no-restricted-globals */
const CACHE_VERSION = 'v4-day4';
const SHELL_CACHE = `chatakedar-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `chatakedar-assets-${CACHE_VERSION}`;
const API_CACHE = `chatakedar-api-${CACHE_VERSION}`;

const CORE_SHELL_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/favicon.svg',
];

const SENSITIVE_API_PREFIXES = [
  '/api/auth',
  '/api/users',
  '/api/cart',
  '/api/orders',
  '/api/addresses',
  '/api/state',
  '/api/sync',
];

const PUBLIC_CATALOG_PREFIXES = [
  '/api/restaurants',
  '/api/menu',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => {
      return Promise.all(
        CORE_SHELL_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const allowedCaches = new Set([SHELL_CACHE, ASSET_CACHE, API_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !allowedCaches.has(key))
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'statesync-pending-ops') {
    event.waitUntil(
      self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'STATESYNC_BACKGROUND_SYNC' });
        });
      })
    );
  }
});

function isViteDevAsset(pathname) {
  return (
    pathname.startsWith('/@vite') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never cache or generically replay mutations (POST, PUT, DELETE, PATCH)
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // Never intercept WebSocket handshake or STOMP endpoints
  if (url.origin === self.location.origin && url.pathname.startsWith('/ws')) {
    return;
  }

  // Never cache sensitive/authenticated API responses in Service Worker
  if (
    url.origin === self.location.origin &&
    SENSITIVE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))
  ) {
    return;
  }

  // Public restaurant and menu GET APIs: Network-first with cached fallback
  if (
    url.origin === self.location.origin &&
    PUBLIC_CATALOG_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))
  ) {
    event.respondWith(networkFirstWithCache(request, API_CACHE));
    return;
  }

  // SPA navigation requests: Cache-first app shell with controlled background update + offline.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Vite dev server modules: Network-first with cache fallback so dev edits are never stale
  if (url.origin === self.location.origin && isViteDevAsset(url.pathname)) {
    event.respondWith(networkFirstWithCache(request, ASSET_CACHE));
    return;
  }

  // Static assets (JS, CSS, SVG, images, fonts): Cache-first
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'image' ||
    request.destination === 'font' ||
    url.pathname === '/favicon.svg';

  if (isStaticAsset) {
    event.respondWith(cacheFirstStatic(request));
  }
});

async function handleNavigationRequest(request) {
  const shellCache = await caches.open(SHELL_CACHE);
  const cachedShell = (await shellCache.match('/index.html')) || (await shellCache.match('/'));

  const networkFetch = fetch(request)
    .then(async (response) => {
      if (response && response.ok) {
        const clone = response.clone();
        await shellCache.put('/index.html', clone);
      }
      return response;
    })
    .catch(() => null);

  if (cachedShell) {
    // Serve cached app shell immediately and update in background
    networkFetch.catch(() => null);
    return cachedShell;
  }

  const networkRes = await networkFetch;
  if (networkRes) {
    return networkRes;
  }

  const offlineFallback = await shellCache.match('/offline.html');
  return (
    offlineFallback ||
    new Response('Offline - ChatakeDar Khazana', {
      status: 503,
      headers: { 'Content-Type': 'text/html' },
    })
  );
}

async function cacheFirstStatic(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline asset unavailable' });
  }
}

async function networkFirstWithCache(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Network unavailable and no cached response found',
        data: null,
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
