import { dev } from '$app/env';
import { reload } from './screens';

/**
 * Una versión nueva se descarga sola, pero el service worker no la activa hasta que se cierra la
 * app. Esto permite activarla desde un aviso.
 */
let registration: ServiceWorkerRegistration | undefined;
let available = $state(false);
let applying = $state(false);

export function watchUpdates() {
	// En desarrollo se activa sola: no hay nada que ofrecer.
	if (dev || !('serviceWorker' in navigator)) return;
	const { serviceWorker } = navigator;
	// Sin `controller` es la primera instalación: no hay nada que actualizar.
	let installed = Boolean(serviceWorker.controller);
	serviceWorker.addEventListener('controllerchange', () => {
		if (applying) reload();
		// Se ha actualizado desde otra pestaña. Esta no se recarga sola, por si hay algo a medio
		// escribir: se queda el aviso, y el botón solo tiene que recargar.
		else if (installed) available = true;
		installed = true;
	});
	void serviceWorker.ready.then((ready) => {
		registration = ready;
		const check = () => {
			if (ready.waiting && serviceWorker.controller) available = true;
		};
		const follow = () => ready.installing?.addEventListener('statechange', check);
		check();
		follow(); // puede que ya se estuviera descargando
		ready.addEventListener('updatefound', follow);
		// La app instalada puede pasar días abierta: se mira cada vez que vuelve a primer plano.
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible') void ready.update().catch(() => {});
		});
	});
}

export const update = {
	get available() {
		return available;
	},
	get applying() {
		return applying;
	},
	apply() {
		if (applying) return;
		applying = true;
		// Se mira ahora: la que esperaba pudo activarse desde otra pestaña o quedar atrás.
		const waiting = registration?.waiting;
		if (!waiting) return reload();
		waiting.postMessage('actualizar');
		// Por si el navegador no avisa del cambio: mejor recargar que dejar el botón sin hacer nada.
		setTimeout(() => reload(), 4000);
	}
};
