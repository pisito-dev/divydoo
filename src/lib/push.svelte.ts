/** Los avisos en este dispositivo. Los manda api/notify.js y los enseña el service worker. */
import { Refusal } from './errors.ts';
import { addDevice, findDevice, hasDevices, mutedGroups, muteGroup, removeDevice, syncEnabled, updateDevice } from './data';
import type { Device } from './db';
import { installed, isIos } from './install.svelte';
import { m } from './paraglide/messages.js';
import { getLocale } from './paraglide/runtime.js';
import { stored } from './stored';

/** Pública: identifica a Divydoo ante los servidores de avisos. Sin ella no se ofrecen. */
const publicKey: string | undefined = import.meta.env.VITE_VAPID_PUBLIC_KEY || undefined;
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** En el iPhone solo funcionan con la app en la pantalla de inicio. */
export const needsInstall = isIos && !installed;
export const pushOffered = syncEnabled && Boolean(publicKey) && (supported || needsInstall);

let device = $state.raw<Device>();
let muted = $state.raw<string[]>([]);
let busy = $state(false);

/** El id de este dispositivo mientras los avisos están activados, para volver a activarlos si el móvil los pierde solo, como a veces el iPhone. */
const DEVICE = 'push-device';
/** Copia de los grupos silenciados: sin ningún dispositivo activado no hay de dónde leerlos. */
const MUTED = 'muted-groups';

function setDevice(found?: Device) {
	device = found;
	stored.set(DEVICE, found?.id ?? '');
}
function setMuted(ids: string[]) {
	muted = ids;
	stored.setList(MUTED, ids);
}

const subscription = async () => (supported ? ((await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? undefined) : undefined);

/** Pide al navegador una dirección y la guarda. `id`: el dispositivo que tenía otra, si sigue ahí. */
async function subscribe(id = '') {
	const worker = await navigator.serviceWorker.ready;
	const made = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
	const { endpoint, keys } = made.toJSON();
	if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error(m.push_failed(), { cause: 'push' });
	const address = { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
	setMuted((await hasDevices()) ? await mutedGroups() : stored.list(MUTED));
	if (id) await updateDevice(id, address);
	setDevice((await findDevice(endpoint)) ?? (await addDevice({ ...address, language: getLocale(), muted })));
}

async function look() {
	const allowed = supported && Notification.permission === 'granted';
	const current = await subscription();
	const found = current && allowed ? await findDevice(current.endpoint) : undefined;
	const lost = stored.get(DEVICE);
	device = found;
	if (found) {
		setDevice(found);
		setMuted(await mutedGroups());
		if (found.language !== getLocale()) await updateDevice(found.id, { language: getLocale() });
	} else if (allowed && lost && navigator.onLine) {
		// Si el servidor ha quitado el dispositivo es que esa dirección ya no servía.
		await current?.unsubscribe();
		await subscribe(lost);
	}
}
/** Las miradas van en fila: dos a la vez apuntarían dos veces el mismo dispositivo. */
let looking = Promise.resolve();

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
		setMuted(await mutedGroups());
	},

	/** Cómo está ahora. De paso, deja el idioma al día: es el de los avisos. */
	refresh() {
		const mine = looking.then(look);
		looking = mine.catch(() => {});
		return mine;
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
		try {
			await (await subscription())?.unsubscribe();
			if (device) await removeDevice(device.id);
			setDevice();
		} finally {
			busy = false;
		}
	},

	/**
	 * Después de cerrar sesión. La fila no se borra aquí, que sería un cambio sin enviar: el servidor la quita
	 * cuando el dispositivo ya no contesta.
	 */
	async forget() {
		setDevice();
		setMuted([]);
		await (await subscription())?.unsubscribe().catch(() => {});
	}
};
