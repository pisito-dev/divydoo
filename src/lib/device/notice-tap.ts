/** When a notification is tapped with the app already open (the service worker says so), without losing what's being typed. */
import { goto } from '$app/navigation';
import { confirmAction } from '../ui/confirm.svelte';
import { m } from '../paraglide/messages.js';

/** Whether something is typed in a form on this screen. In a search field nothing is lost. */
let typed = false;
export const noticeTyping = ({ target }: Event) => (typed ||= Boolean((target as Element).closest?.('form:not([role=search])')));
export const forgetTyping = () => (typed = false);

async function open(path: string) {
	if (typed && !(await confirmAction({ title: m.push_leave_title(), text: m.push_leave_text(), action: m.push_leave_action() }))) return;
	await goto(path);
}

/** Returns how to stop listening. */
export function watchTaps() {
	const listen = ({ data }: MessageEvent) => {
		if (typeof data?.open === 'string' && data.open.startsWith('/groups/')) void open(data.open);
	};
	navigator.serviceWorker?.addEventListener('message', listen);
	return () => navigator.serviceWorker?.removeEventListener('message', listen);
}
