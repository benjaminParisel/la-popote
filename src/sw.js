// Service worker minimal : rend l'application installable, sans cache ni mode hors connexion (spec).
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
