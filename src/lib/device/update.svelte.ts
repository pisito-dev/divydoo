import { dev } from '$app/env';
import { reload } from '../ui/screens';

/**
 * A new version downloads on its own, but the service worker doesn't activate it until the app closes. This allows
 * activating it from a message.
 */
let registration: ServiceWorkerRegistration | undefined;
let available = $state(false);
let applying = $state(false);

export function watchUpdates() {
	// In development it activates on its own: there's nothing to offer.
	if (dev || !('serviceWorker' in navigator)) return;
	const { serviceWorker } = navigator;
	// Without a `controller` it's the first install: there's nothing to update.
	let installed = Boolean(serviceWorker.controller);
	serviceWorker.addEventListener('controllerchange', () => {
		if (applying) reload();
		// It was updated from another tab. This one doesn't reload on its own, in case something is
		// half-written: the message stays, and the button only has to reload.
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
		follow(); // it may have been downloading already
		ready.addEventListener('updatefound', follow);
		// The installed app can stay open for days: it's checked whenever it comes back to the foreground.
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
		// Checked now: the one waiting may have been activated from another tab or been left behind.
		const waiting = registration?.waiting;
		if (!waiting) return reload();
		waiting.postMessage('actualizar');
		// In case the browser doesn't report the change: better to reload than to leave the button doing nothing.
		setTimeout(() => reload(), 4000);
	}
};
