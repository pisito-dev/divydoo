/** Los avisos en este dispositivo. Los manda api/notify.js y los enseña el service worker. */
import { addDevice, findDevice, mutedGroups, muteGroup, removeDevice, syncEnabled, updateDevice } from './data';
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

const subscription = async () => (supported ? ((await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? undefined) : undefined);

async function change(changes: Partial<Pick<Device, 'language' | 'hideAmounts'>>) {
	if (!device) return;
	await updateDevice(device.id, changes);
	device = { ...device, ...changes };
}

export const push = {
	get on() {
		return Boolean(device);
	},
	get busy() {
		return busy;
	},
	get showsAmounts() {
		return !device?.hideAmounts;
	},
	showAmounts: (show: boolean) => change({ hideAmounts: !show }),
	hears: (groupId: string) => !muted.includes(groupId),
	async hear(groupId: string, yes: boolean) {
		await muteGroup(groupId, !yes);
		muted = await mutedGroups();
	},

	/** Cómo está ahora. De paso, deja el idioma al día: es el de los avisos. */
	async refresh() {
		const current = await subscription();
		const found = current && Notification.permission === 'granted' ? await findDevice(current.endpoint) : undefined;
		device = found;
		muted = await mutedGroups();
		if (found && found.language !== getLocale()) await change({ language: getLocale() });
	},

	/** Tiene que salir de un toque: el navegador no deja preguntar si no. */
	async turnOn() {
		busy = true;
		try {
			const answer = await Notification.requestPermission();
			if (answer === 'denied') throw new Error(m.push_denied());
			if (answer !== 'granted') return;
			const worker = await navigator.serviceWorker.ready;
			const made = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
			const { endpoint, keys } = made.toJSON();
			if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error(m.push_failed());
			muted = await mutedGroups();
			device = (await findDevice(endpoint)) ?? (await addDevice({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, language: getLocale(), hideAmounts: false, muted }));
		} finally {
			busy = false;
		}
	},

	async turnOff() {
		busy = true;
		try {
			await (await subscription())?.unsubscribe();
			if (device) await removeDevice(device.id);
			device = undefined;
		} finally {
			busy = false;
		}
	},

	/**
	 * Al cerrar sesión. La fila no se borra aquí, que sería un cambio sin enviar: el servidor la quita
	 * cuando el dispositivo ya no contesta.
	 */
	async forget() {
		device = undefined;
		await (await subscription())?.unsubscribe().catch(() => {});
	}
};
