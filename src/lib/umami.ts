/** Nuestro Umami: recibe las visitas (visits.ts), lo que se usa (events.ts) y los fallos (failures.ts). Sin cookies y sin guardar nada en el dispositivo. */
const url = import.meta.env.VITE_UMAMI_URL;
const website = import.meta.env.VITE_UMAMI_WEBSITE_ID;

export const counting = Boolean(url && website) && !import.meta.env.DEV;

export function send(type: 'event' | 'error', payload: object) {
	if (!counting) return;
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
