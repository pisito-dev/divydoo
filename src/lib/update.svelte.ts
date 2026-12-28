/**
 * Una versión nueva se descarga sola, pero el service worker no la activa hasta que se cierra la
 * app. Esto permite activarla desde un aviso.
 */
let waiting = $state.raw<ServiceWorker>();

export function watchUpdates() {
	if (!('serviceWorker' in navigator)) return;
	void navigator.serviceWorker.ready.then((registration) => {
		const check = () => {
			// Sin `controller` es la primera instalación: no hay nada que actualizar.
			if (registration.waiting && navigator.serviceWorker.controller) waiting = registration.waiting;
		};
		check();
		registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', check));
		// La app instalada puede pasar días abierta: se mira cada vez que vuelve a primer plano.
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible') void registration.update().catch(() => {});
		});
	});
}

export const update = {
	get available() {
		return Boolean(waiting);
	},
	apply() {
		navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
		waiting?.postMessage('actualizar');
	}
};
