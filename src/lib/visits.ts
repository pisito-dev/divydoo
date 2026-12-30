/**
 * Cuenta las visitas en nuestro Umami, sin cookies ni guardar nada en el dispositivo. Se manda el tipo de
 * pantalla y nunca la dirección: ahí van el grupo, el email de quien está invitado y el código que deja entrar.
 */
const url = import.meta.env.VITE_UMAMI_URL;
const website = import.meta.env.VITE_UMAMI_WEBSITE_ID;

/** «/groups/[id]/expenses/[expenseId]» pasa a «/groups/id/expenses/expenseId», y las partes opcionales no cuentan. */
export const screenOf = (routeId: string) => routeId.replace(/\/\[\[.*?\]\]/g, '').replace(/[[\]]/g, '') || '/';

/** De qué web viene, sin la página. */
export function siteOf(referrer: string, own: string) {
	const { origin } = URL.canParse(referrer) ? new URL(referrer) : { origin: '' };
	return origin.startsWith('http') && origin !== own ? origin : '';
}

let last = '';

export function countVisit(routeId: string | null | undefined) {
	if (!url || !website || !routeId || import.meta.env.DEV) return;
	const screen = screenOf(routeId);
	if (screen === last) return;
	const payload = {
		website,
		url: screen,
		title: '',
		hostname: location.hostname,
		language: navigator.language,
		screen: `${window.screen.width}x${window.screen.height}`,
		referrer: last ? '' : siteOf(document.referrer, location.origin)
	};
	last = screen;
	// Si no llega (sin conexión, un bloqueador), no pasa nada.
	void fetch(new URL('/api/send', url), {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ type: 'event', payload }),
		credentials: 'omit',
		referrerPolicy: 'no-referrer',
		keepalive: true
	}).catch(() => {});
}
