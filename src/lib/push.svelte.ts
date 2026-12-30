/** Los avisos en este dispositivo. Los manda api/notify.js y los enseña el service worker. */
import { Refusal } from './errors.ts';
import { addDevice, findDevice, hasDevices, mutedGroups, muteGroup, removeDevice, syncEnabled, updateDevice } from './data';
import type { Device } from './db';
import { installed, isIos } from './install.svelte';
import { m } from './paraglide/messages.js';
import { getLocale } from './paraglide/runtime.js';

/** Pública: identifica a Divydoo ante los servidores de avisos. Sin ella no se ofrecen. */
const publicKey: string | undefined = import.meta.env.VITE_VAPID_PUBLIC_KEY || undefined;
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** En el iPhone solo funcionan con la app en la pantalla de inicio. */
export const needsInstall = isIos && !installed;
export const pushOffered = syncEnabled && Boolean(publicKey) && (supported || needsInstall);

let device = $state.raw<Device>();
let muted = $state.raw<string[]>([]);
let busy = $state(false);

/** También aquí: sin ningún dispositivo activado no queda dónde mirarlos, y al volver a activar tienen que seguir igual. */
const MUTED = 'muted-groups';
function keepMuted(ids: string[]) {
	muted = ids;
	try {
		if (ids.length) localStorage.setItem(MUTED, JSON.stringify(ids));
		else localStorage.removeItem(MUTED);
	} catch {
		// Sin esto, al apagar y encender hay que silenciarlos otra vez.
	}
}
function keptMuted(): string[] {
	try {
		return JSON.parse(localStorage.getItem(MUTED) ?? '[]');
	} catch {
		return [];
	}
}

/** El id de este dispositivo, mientras los avisos estén activados. Si el móvil los pierde solo, como a veces el iPhone, se vuelven a activar. */
const DEVICE = 'push-device';
function remember(id: string) {
	try {
		if (id) localStorage.setItem(DEVICE, id);
		else localStorage.removeItem(DEVICE);
	} catch {
		// Sin esto, si se pierden hay que volver a activarlos a mano.
	}
}
function remembered() {
	try {
		return localStorage.getItem(DEVICE) ?? '';
	} catch {
		return '';
	}
}

/** Pide al navegador una dirección nueva y la guarda. `id`: el dispositivo que la tenía, si sigue ahí. */
async function subscribe(id = '') {
	const worker = await navigator.serviceWorker.ready;
	const made = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
	const { endpoint, keys } = made.toJSON();
	if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error(m.push_failed(), { cause: 'push' });
	const fresh = { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
	keepMuted((await hasDevices()) ? await mutedGroups() : keptMuted());
	if (id) await updateDevice(id, fresh);
	device = (await findDevice(endpoint)) ?? (await addDevice({ ...fresh, language: getLocale(), muted }));
	remember(device.id);
}

let refreshing: Promise<void> | undefined;
async function look() {
	const allowed = supported && Notification.permission === 'granted';
	const current = await subscription();
	const found = current && allowed ? await findDevice(current.endpoint) : undefined;
	device = found;
	if (found) {
		remember(found.id);
		keepMuted(await mutedGroups());
		if (found.language !== getLocale()) await updateDevice(found.id, { language: getLocale() });
	} else if (allowed && remembered() && navigator.onLine) {
		// Si el servidor ha quitado el dispositivo es que esa dirección ya no servía.
		await current?.unsubscribe();
		await subscribe(remembered());
	}
}

const subscription = async () => (supported ? ((await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? undefined) : undefined);

export const push = {
	get on() {
		return Boolean(device);
	},
	get busy() {
		return busy;
	},
	hears: (groupId: string) => !muted.includes(groupId),
	async hear(groupId: string, yes: boolean) {
		await muteGroup(groupId, !yes);
		keepMuted(await mutedGroups());
	},

	/** Cómo está ahora. De paso, deja el idioma al día: es el de los avisos. */
	async refresh() {
		// De uno en uno: dos a la vez apuntarían dos veces el mismo dispositivo.
		const before = refreshing;
		const mine = (async () => {
			await before?.catch(() => {});
			await look();
		})();
		refreshing = mine;
		await mine;
	},

	/** Tiene que salir de un toque: el navegador no deja preguntar si no. */
	async turnOn() {
		busy = true;
		try {
			const answer = await Notification.requestPermission();
			if (answer === 'denied') throw new Refusal(m.push_denied());
			if (answer !== 'granted') return;
			await subscribe();
		} finally {
			busy = false;
		}
	},

	async turnOff() {
		busy = true;
		remember('');
		try {
			await (await subscription())?.unsubscribe();
			if (device) await removeDevice(device.id);
			device = undefined;
		} finally {
			busy = false;
		}
	},

	/**
	 * Después de cerrar sesión. La fila no se borra aquí, que sería un cambio sin enviar: el servidor la quita
	 * cuando el dispositivo ya no contesta.
	 */
	async forget() {
		device = undefined;
		remember('');
		keepMuted([]);
		await (await subscription())?.unsubscribe().catch(() => {});
	}
};
