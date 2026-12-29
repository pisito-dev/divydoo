import { self } from '$app/service-worker';
import { dev, version } from '$app/env';
import { immutable, assets } from '$app/manifest';
import { asset, resolve } from '$app/paths';

const CACHE = `divydoo-${version}`;
const SHELL = resolve('/');
const FILES = [
	...immutable.map((f) => resolve(f.path)),
	...assets.map((f) => resolve(asset(f.path)))
];

self.addEventListener('install', (event) => {
	if (dev) return void self.skipWaiting(); // en desarrollo no se cachea nada
	// `reload` se salta la caché del navegador: con una portada vieja, la versión nueva buscaría
	// archivos que ya no existen.
	const files = [SHELL, ...FILES].map((url) => new Request(url, { cache: 'reload' }));
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(files)));
});

// La app lo pide al pulsar «Actualizar» (src/lib/update.svelte.ts).
self.addEventListener('message', (event) => {
	if (event.data === 'actualizar') void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key.startsWith('divydoo-') && key !== CACHE) await caches.delete(key);
			}
			await self.clients.claim();
		})()
	);
});

// Solo se cachea la app. Los datos viven en IndexedDB y los sincroniza Dexie Cloud.
self.addEventListener('fetch', (event) => {
	if (dev) return;
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (request.mode === 'navigate') {
		event.respondWith(
			(async () => {
				const shell = await caches.open(CACHE).then((cache) => cache.match(SHELL));
				return shell ?? fetch(request);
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
