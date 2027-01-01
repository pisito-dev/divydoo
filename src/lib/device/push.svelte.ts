/** Notifications on this device. api/notify.js sends them and the service worker shows them. */
import { Refusal } from '../common/errors';
import { addDevice, findDevice, hasDevices, mutedGroups, muteGroup, removeDevice, syncEnabled, updateDevice } from '../data';
import type { Device } from '../db';
import { installed, isIos } from './install.svelte';
import { m } from '../paraglide/messages.js';
import { getLocale } from '../paraglide/runtime.js';
import { stored } from './stored';

/** Public: it identifies Divydoo to the push servers. Without it they aren't offered. */
const publicKey: string | undefined = import.meta.env.VITE_VAPID_PUBLIC_KEY || undefined;
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** On iPhone they only work with the app on the home screen. */
export const needsInstall = isIos && !installed;
export const pushOffered = syncEnabled && Boolean(publicKey) && (supported || needsInstall);

let device = $state.raw<Device>();
let muted = $state.raw<string[]>([]);
let busy = $state(false);
/** Whether it's known if they're on: before that, offering them would be premature. */
let known = $state(false);

/** This device's id while notifications are on, to turn them back on if the phone loses them by itself, as the iPhone sometimes does. */
const DEVICE = 'push-device';
/** Copy of the muted groups: with no device turned on there's nowhere to read them from. */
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

/** Asks the browser for an address and stores it. `id`: the device that had another one, if it's still there. */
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
		// If the server removed the device, that address no longer worked.
		await current?.unsubscribe();
		await subscribe(lost);
	}
}
/** Checks go in a queue: two at once would add the same device twice. */
let looking = Promise.resolve();

export const push = {
	get on() {
		return Boolean(device);
	},
	get busy() {
		return busy;
	},
	/** They're off, and turning them on is just a tap away. */
	get available() {
		return known && !device && supported && Notification.permission !== 'denied';
	},
	hears: (groupId: string) => !muted.includes(groupId),
	async hear(groupId: string, yes: boolean) {
		await muteGroup(groupId, !yes);
		setMuted(await mutedGroups());
	},

	/** How it is now. It also brings the language up to date: it's the notifications' one. */
	refresh() {
		const mine = looking.then(look).then(() => void (known = true));
		looking = mine.catch(() => {});
		return mine;
	},

	/** It has to come from a tap: otherwise the browser won't let it ask. */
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
	 * After signing out. The row isn't deleted here, since that would be an unsent change: the server removes it
	 * when the device no longer answers.
	 */
	async forget() {
		setDevice();
		setMuted([]);
		await (await subscription())?.unsubscribe().catch(() => {});
	}
};
