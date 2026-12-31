/** Nuestro Umami: recibe las visitas (visits.ts), lo que se usa (events.ts) y los fallos (failures.ts). Sin cookies y sin guardar nada en el dispositivo. */
const url = import.meta.env.VITE_UMAMI_URL;
const website = import.meta.env.VITE_UMAMI_WEBSITE_ID;

export const counting = Boolean(url && website) && !import.meta.env.DEV;

/** Un navegador que maneja un programa: lo dice él, o su pantalla es la que viene puesta cuando no hay ninguna. */
export const isRobot = ({ webdriver }: { webdriver?: boolean }, { width, height }: { width: number; height: number }) =>
	Boolean(webdriver) || (width === 800 && height === 600);

export function send(type: 'event' | 'error', payload: object) {
	if (!counting || isRobot(navigator, window.screen)) return;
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
