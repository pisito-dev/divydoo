/**
 * Los fallos del servidor, al mismo Umami que los de la app (src/lib/failures.ts). Sin configurar, solo a los registros.
 */

/** Solo se mandan los mensajes nuestros: la ruta y el código de estado. Los demás pueden llevar datos. */
const OURS = /^(Dexie Cloud|Open Exchange Rates|Push)\b[\w /:]*$/;
const FRAME = /\/(api|src)\/[\w./-]+\.js:\d+:\d+\)?$/;
/** Umami descarta lo que no parece un navegador. */
const AGENT = 'Mozilla/5.0 (X11; Linux x86_64) Divydoo';

/** @param {unknown} cause */
export function describe(cause) {
	const error = cause instanceof Error ? cause : new Error();
	return {
		name: error.name || 'Error',
		message: OURS.test(error.message) ? error.message : '',
		stack: (error.stack ?? '').split('\n').filter((line) => FRAME.test(line.trim())).slice(0, 20).join('\n')
	};
}

/**
 * Hay que esperarla: Vercel para la función en cuanto contesta. Nunca falla, y tarda dos segundos como mucho.
 * @param {string} name @param {unknown} cause @param {Record<string, string | undefined>} env
 */
export async function report(name, cause, env) {
	const { VITE_UMAMI_URL: url, VITE_UMAMI_WEBSITE_ID: website } = env;
	if (!url || !website) return;
	const payload = {
		...describe(cause),
		website,
		version: 1,
		eventId: crypto.randomUUID(),
		timestamp: Date.now(),
		handled: true,
		url: `/api/${name}`,
		environment: 'server',
		release: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? ''
	};
	try {
		const response = await fetch(new URL('/api/send', url), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'User-Agent': AGENT },
			body: JSON.stringify({ type: 'error', payload }),
			signal: AbortSignal.timeout(2000)
		});
		if (!response.ok) console.warn(`umami: ${response.status}`);
	} catch {
		console.warn('umami: no contesta');
	}
}
