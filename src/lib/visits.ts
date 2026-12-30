import { send } from './umami.ts';

/** «/groups/[id]/expenses/[expenseId]» pasa a «/groups/id/expenses/expenseId», y las partes opcionales no cuentan. */
export const screenOf = (routeId: string) => routeId.replace(/\/\[\[.*?\]\]/g, '').replace(/[[\]]/g, '') || '/';

/** De qué web viene, sin la página. */
export function siteOf(referrer: string, own: string) {
	const { origin } = URL.canParse(referrer) ? new URL(referrer) : { origin: '' };
	return origin.startsWith('http') && origin !== own ? origin : '';
}

let last = '';
export const currentScreen = () => last || '/';

/**
 * Se manda el tipo de pantalla y nunca la dirección: ahí van el grupo, el email de quien está invitado y el
 * código que deja entrar.
 */
export function countVisit(routeId: string | null | undefined) {
	if (!routeId) return;
	const screen = screenOf(routeId);
	if (screen === last) return;
	const referrer = last ? '' : siteOf(document.referrer, location.origin);
	last = screen;
	send('event', { url: screen, title: '', hostname: location.hostname, referrer });
}
