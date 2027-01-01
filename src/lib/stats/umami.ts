import { fingerprint } from './fingerprint';
import { stored } from '../device/stored';

/** Our Umami: it gets the visits (visits.ts), what's used (events.ts) and the failures (failures.ts). No cookies and nothing stored on the device. */
const url = import.meta.env.VITE_UMAMI_URL;
const website = import.meta.env.VITE_UMAMI_WEBSITE_ID;

/**
 * The accounts that aren't counted, like that of whoever maintains the app: the start of their email's
 * fingerprint. Four letters on purpose: this gets published with the app, and with so few nobody can tell whose
 * they are.
 */
const skipped: string[] = (import.meta.env.VITE_UMAMI_SKIP ?? '').split(',').filter(Boolean);
const SKIP = 'uncounted';

/** Once it's known who signed in. Remembered on the device, so that it holds from the first screen and when signed out. */
export async function skipAccount(email: string, marks = skipped) {
	if (marks.length) stored.set(SKIP, marks.includes((await fingerprint(email)).slice(0, 4)) ? '1' : '');
}
/** Failures are always sent: the maintainer's need fixing too. */
export const isSkipped = (type: 'event' | 'error') => type === 'event' && Boolean(stored.get(SKIP));

export const counting = Boolean(url && website) && !import.meta.env.DEV;

/** A browser driven by a program: it says so itself, or its screen is the default one when there isn't any. */
export const isRobot = ({ webdriver }: { webdriver?: boolean }, { width, height }: { width: number; height: number }) =>
	Boolean(webdriver) || (width === 800 && height === 600);

export function send(type: 'event' | 'error', payload: object) {
	if (!counting || isSkipped(type) || isRobot(navigator, window.screen)) return;
	const { width, height } = window.screen;
	// If it doesn't get through (offline, a blocker), nothing happens.
	void fetch(new URL('/api/send', url), {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ type, payload: { ...payload, website, hostname: location.hostname, language: navigator.language, screen: `${width}x${height}` } }),
		credentials: 'omit',
		referrerPolicy: 'no-referrer',
		keepalive: true
	}).catch(() => {});
}
