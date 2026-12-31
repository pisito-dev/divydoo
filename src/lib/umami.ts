import { fingerprint } from './fingerprint';
import { stored } from './stored';

/** Nuestro Umami: recibe las visitas (visits.ts), lo que se usa (events.ts) y los fallos (failures.ts). Sin cookies y sin guardar nada en el dispositivo. */
const url = import.meta.env.VITE_UMAMI_URL;
const website = import.meta.env.VITE_UMAMI_WEBSITE_ID;

/**
 * Las cuentas que no cuentan, como la de quien mantiene la app: el principio de la huella de su email. Son cuatro
 * letras a propósito: esto se publica con la app, y con tan pocas nadie puede saber de quién son.
 */
const skipped: string[] = (import.meta.env.VITE_UMAMI_SKIP ?? '').split(',').filter(Boolean);
const SKIP = 'uncounted';

/** Al saber quién ha entrado. Se recuerda en el dispositivo, para que valga desde la primera pantalla y sin sesión. */
export async function skipAccount(email: string, marks = skipped) {
	if (marks.length) stored.set(SKIP, marks.includes((await fingerprint(email)).slice(0, 4)) ? '1' : '');
}
/** Los fallos se mandan siempre: los de quien la mantiene también hay que arreglarlos. */
export const isSkipped = (type: 'event' | 'error') => type === 'event' && Boolean(stored.get(SKIP));

export const counting = Boolean(url && website) && !import.meta.env.DEV;

/** Un navegador que maneja un programa: lo dice él, o su pantalla es la que viene puesta cuando no hay ninguna. */
export const isRobot = ({ webdriver }: { webdriver?: boolean }, { width, height }: { width: number; height: number }) =>
	Boolean(webdriver) || (width === 800 && height === 600);

export function send(type: 'event' | 'error', payload: object) {
	if (!counting || isSkipped(type) || isRobot(navigator, window.screen)) return;
	const { width, height } = window.screen;
	// Si no llega (sin conexión, un bloqueador), no pasa nada.
	void fetch(new URL('/api/send', url), {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ type, payload: { ...payload, website, hostname: location.hostname, language: navigator.language, screen: `${width}x${height}` } }),
		credentials: 'omit',
		referrerPolicy: 'no-referrer',
		keepalive: true
	}).catch(() => {});
}
