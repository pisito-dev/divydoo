import { self } from '$app/service-worker';
import { dev, version } from '$app/env';
import { immutable, assets } from '$app/manifest';
import { asset, resolve } from '$app/paths';

const CACHE = `divydoo:${version}`;
const SHELL = resolve('/');
const FILES = [
	...immutable.map((f) => resolve(f.path)),
	// These are for chats and search engines: the app doesn't use them.
	...assets.filter((f) => !/preview\.png|robots\.txt/.test(f.path)).map((f) => resolve(asset(f.path)))
];

/**
 * The screens that open offline, with the saved app. The others are links coming from outside and need internet.
 * They're requested from the server because they may be newer than what's saved.
 */
const OFFLINE = ['/', '/groups', '/expenses', '/account', '/privacy'].map((path) => resolve(path as '/'));
const isKnown = (path: string) => OFFLINE.some((known) => path === known || (known !== SHELL && path.startsWith(`${known}/`)));

self.addEventListener('install', (event) => {
	if (dev) return void self.skipWaiting(); // nothing is cached in development
	// `reload` skips the browser's cache: with an old index page, the new version would look for
	// files that no longer exist.
	const files = [SHELL, ...FILES].map((url) => new Request(url, { cache: 'reload' }));
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(files)));
});

// The app asks for it when "Update" is pressed (src/lib/device/update.svelte.ts).
self.addEventListener('message', (event) => {
	if (event.data === 'actualizar') void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key.startsWith('divydoo') && key !== CACHE) await caches.delete(key);
			}
			await self.clients.claim();
		})()
	);
});

// Notifications are sent by api/notify.js. Something always has to be shown: otherwise Safari takes the permission away.
self.addEventListener('push', (event) => {
	const { title = 'Divydoo', body, tag, url = SHELL } = event.data?.json() ?? {};
	event.waitUntil(self.registration.showNotification(title, { body, tag, icon: resolve('/icon-192.png' as '/'), badge: resolve('/badge.png' as '/'), data: { url } }));
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const url = new URL(event.notification.data?.url ?? SHELL, self.location.origin);
	event.waitUntil(
		(async () => {
			const [open] = await self.clients.matchAll({ type: 'window' });
			if (!open) return void (await self.clients.openWindow(url.href));
			open.postMessage({ open: url.pathname });
			await open.focus().catch(() => {}); // if the browser doesn't allow it, at least it stays in place
		})()
	);
});

// Only the app is cached. The data lives in IndexedDB and Dexie Cloud syncs it.
self.addEventListener('fetch', (event) => {
	if (dev) return;
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (request.mode === 'navigate') {
		event.respondWith(
			(async () => {
				const shell = await caches.open(CACHE).then((cache) => cache.match(SHELL));
				if (!shell) return fetch(request);
				return isKnown(url.pathname) ? shell : fetch(request).catch(() => shell);
			})()
		);
	} else if (FILES.includes(url.pathname)) {
		event.respondWith(
			(async () => {
				const file = await caches.open(CACHE).then((cache) => cache.match(url.pathname));
				return file ?? fetch(request);
			})()
		);
	}
});
