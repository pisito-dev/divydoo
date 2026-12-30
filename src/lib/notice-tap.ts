/** Al tocar un aviso con la app ya abierta (lo cuenta el service worker), sin perder lo que se esté escribiendo. */
import { goto } from '$app/navigation';
import { confirmAction } from './confirm.svelte.ts';
import { m } from './paraglide/messages.js';

/** Si hay algo escrito en un formulario de esta pantalla. En un buscador no se pierde nada. */
let typed = false;
export const noticeTyping = ({ target }: Event) => (typed ||= Boolean((target as Element).closest?.('form:not([role=search])')));
export const forgetTyping = () => (typed = false);

async function open(path: string) {
	if (typed && !(await confirmAction({ title: m.push_leave_title(), text: m.push_leave_text(), action: m.push_leave_action() }))) return;
	await goto(path);
}

/** Devuelve cómo dejar de escuchar. */
export function watchTaps() {
	const listen = ({ data }: MessageEvent) => {
		if (typeof data?.open === 'string' && data.open.startsWith('/groups/')) void open(data.open);
	};
	navigator.serviceWorker?.addEventListener('message', listen);
	return () => navigator.serviceWorker?.removeEventListener('message', listen);
}
