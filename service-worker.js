/**
 * Service Worker for Auto-Remembering Website
 * 
 * Features:
 * - Cache-first strategy for offline functionality
 * - Cache static assets (HTML, CSS, JS)
 * - Handle offline scenarios gracefully
 * - Automatic cache updates
 */

const CACHE_NAME = 'autoremember-v1.0.0';
const CACHE_URLS = [
    '/',
    '/index.html',
    '/styles.css',
    '/js/main.js',
    '/js/storage.js',
    '/js/ui.js',
    '/js/form.js',
    '/js/history.js',
    '/js/security.js',
    '/js/export-import.js',
    '/manifest.json'
];

/**
 * Install event - cache static assets
 */
self.addEventListener('install', (event) => {
    console.log('🔧 Service Worker installing...');
    
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('📦 Caching static assets');
                return cache.addAll(CACHE_URLS);
            })
            .then(() => {
                console.log('✅ Service Worker installed successfully');
                // Force activation of new service worker
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('❌ Service Worker installation failed:', error);
            })
    );
});

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
    console.log('🚀 Service Worker activating...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== CACHE_NAME) {
                            console.log('🗑️ Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('✅ Service Worker activated');
                // Take control of all clients immediately
                return self.clients.claim();
            })
            .catch((error) => {
                console.error('❌ Service Worker activation failed:', error);
            })
    );
});

/**
 * Fetch event - implement cache-first strategy
 */
self.addEventListener('fetch', (event) => {
    // Only handle GET requests
    if (event.request.method !== 'GET') {
        return;
    }

    // Skip cross-origin requests
    if (!event.request.url.startsWith(self.location.origin)) {
        return;
    }

    event.respondWith(
        caches.match(event.request)
            .then((cachedResponse) => {
                // Return cached version if available
                if (cachedResponse) {
                    console.log('📦 Serving from cache:', event.request.url);
                    
                    // Update cache in background for next time
                    updateCacheInBackground(event.request);
                    
                    return cachedResponse;
                }

                // Fetch from network if not in cache
                console.log('🌐 Fetching from network:', event.request.url);
                return fetchAndCache(event.request);
            })
            .catch((error) => {
                console.error('❌ Fetch failed:', error);
                
                // Return offline fallback if available
                return getOfflineFallback(event.request);
            })
    );
});

/**
 * Fetch from network and cache the response
 */
async function fetchAndCache(request) {
    try {
        const response = await fetch(request);
        
        // Only cache successful responses
        if (response.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            
            // Clone response before caching (response can only be consumed once)
            cache.put(request, response.clone());
            console.log('💾 Cached new response:', request.url);
        }
        
        return response;
        
    } catch (error) {
        console.error('❌ Network fetch failed:', error);
        throw error;
    }
}

/**
 * Update cache in background (stale-while-revalidate pattern)
 */
async function updateCacheInBackground(request) {
    try {
        const response = await fetch(request);
        
        if (response.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
            console.log('🔄 Updated cache in background:', request.url);
        }
        
    } catch (error) {
        console.warn('⚠️ Background cache update failed:', error);
    }
}

/**
 * Get offline fallback for failed requests
 */
async function getOfflineFallback(request) {
    // For HTML requests, return the main page
    if (request.headers.get('accept')?.includes('text/html')) {
        const cachedIndex = await caches.match('/index.html');
        if (cachedIndex) {
            console.log('📄 Serving offline fallback: index.html');
            return cachedIndex;
        }
    }

    // For other requests, return a generic offline response
    return new Response(
        JSON.stringify({
            error: 'Offline',
            message: 'This content is not available offline'
        }),
        {
            status: 503,
            statusText: 'Service Unavailable',
            headers: {
                'Content-Type': 'application/json'
            }
        }
    );
}

/**
 * Handle messages from the main thread
 */
self.addEventListener('message', (event) => {
    console.log('📨 Service Worker received message:', event.data);
    
    if (event.data && event.data.type) {
        switch (event.data.type) {
            case 'SKIP_WAITING':
                self.skipWaiting();
                break;
                
            case 'GET_CACHE_STATUS':
                getCacheStatus().then((status) => {
                    event.ports[0].postMessage(status);
                });
                break;
                
            case 'CLEAR_CACHE':
                clearCache().then((success) => {
                    event.ports[0].postMessage({ success });
                });
                break;
                
            case 'UPDATE_CACHE':
                updateCache().then((success) => {
                    event.ports[0].postMessage({ success });
                });
                break;
                
            default:
                console.warn('⚠️ Unknown message type:', event.data.type);
        }
    }
});

/**
 * Get cache status information
 */
async function getCacheStatus() {
    try {
        const cache = await caches.open(CACHE_NAME);
        const cachedRequests = await cache.keys();
        
        const status = {
            cacheName: CACHE_NAME,
            cachedUrls: cachedRequests.length,
            expectedUrls: CACHE_URLS.length,
            isComplete: cachedRequests.length >= CACHE_URLS.length,
            lastUpdated: new Date().toISOString()
        };
        
        return status;
        
    } catch (error) {
        console.error('❌ Failed to get cache status:', error);
        return { error: error.message };
    }
}

/**
 * Clear all caches
 */
async function clearCache() {
    try {
        const cacheNames = await caches.keys();
        
        await Promise.all(
            cacheNames.map(cacheName => caches.delete(cacheName))
        );
        
        console.log('🗑️ All caches cleared');
        return true;
        
    } catch (error) {
        console.error('❌ Failed to clear cache:', error);
        return false;
    }
}

/**
 * Update cache with latest assets
 */
async function updateCache() {
    try {
        const cache = await caches.open(CACHE_NAME);
        
        // Remove old entries
        const cachedRequests = await cache.keys();
        await Promise.all(
            cachedRequests.map(request => cache.delete(request))
        );
        
        // Add fresh entries
        await cache.addAll(CACHE_URLS);
        
        console.log('🔄 Cache updated successfully');
        return true;
        
    } catch (error) {
        console.error('❌ Failed to update cache:', error);
        return false;
    }
}

/**
 * Handle sync events (for background sync if needed)
 */
self.addEventListener('sync', (event) => {
    console.log('🔄 Background sync triggered:', event.tag);
    
    if (event.tag === 'background-sync') {
        event.waitUntil(doBackgroundSync());
    }
});

/**
 * Perform background sync operations
 */
async function doBackgroundSync() {
    try {
        console.log('🔄 Performing background sync...');
        
        // Here you could sync data with a server if needed
        // For this offline-first app, we don't need server sync
        
        console.log('✅ Background sync completed');
        
    } catch (error) {
        console.error('❌ Background sync failed:', error);
    }
}

/**
 * Handle push notifications (if needed in the future)
 */
self.addEventListener('push', (event) => {
    console.log('📱 Push notification received:', event);
    
    // For now, we don't implement push notifications
    // But the handler is here for future use
});

/**
 * Handle notification clicks
 */
self.addEventListener('notificationclick', (event) => {
    console.log('🔔 Notification clicked:', event);
    
    event.notification.close();
    
    // Focus or open the app window
    event.waitUntil(
        clients.matchAll({ type: 'window' }).then((clientList) => {
            for (const client of clientList) {
                if (client.url === '/' && 'focus' in client) {
                    return client.focus();
                }
            }
            
            if (clients.openWindow) {
                return clients.openWindow('/');
            }
        })
    );
});

console.log('🔧 Service Worker script loaded');

