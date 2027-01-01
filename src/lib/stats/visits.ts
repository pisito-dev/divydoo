import { send } from './umami';

/** "/groups/[id]/expenses/[expenseId]" becomes "/groups/:id/expenses/:expenseId", and the optional parts don't count. */
export const screenOf = (routeId: string) => routeId.replace(/\/\[\[.*?\]\]/g, '').replace(/\[(.*?)\]/g, ':$1') || '/';

/** Which site it comes from, without the page. */
export function siteOf(referrer: string, own: string) {
	const { origin } = URL.canParse(referrer) ? new URL(referrer) : { origin: '' };
	return origin.startsWith('http') && origin !== own ? origin : '';
}

let last = '';
export const currentScreen = () => last || '/';

/**
 * The kind of screen is sent and never the address: that has the group, the email of whoever is invited and the
 * code that lets people in.
 */
export function countVisit(routeId: string | null | undefined) {
	if (!routeId) return;
	const screen = screenOf(routeId);
	if (screen === last) return;
	const referrer = last ? '' : siteOf(document.referrer, location.origin);
	last = screen;
	send('event', { url: screen, title: '', referrer });
}
