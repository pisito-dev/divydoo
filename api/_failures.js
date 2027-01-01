/** Server failures, sent to the same Umami as the app's (src/lib/stats/failures.ts). Unconfigured, only to the logs. */
import { alert } from './_alert.js';

/** Only our own messages are sent: the path and the status code. Others may carry data. */
const OURS = /^(Dexie Cloud|Open Exchange Rates|Push)\b[\w /:]*$/;
const FRAME = /\/(api|src)\/[\w./-]+\.js:\d+:\d+\)?$/;
/** Umami drops whatever doesn't look like a browser. */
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
 * To Umami and, for the first one of the day in each function, by email too. It has to be awaited: Vercel stops
 * the function as soon as it answers. Never fails.
 * @param {string} name @param {unknown} cause @param {Record<string, string | undefined>} env
 */
export async function report(name, cause, env) {
	const { message, stack } = describe(cause);
	await Promise.all([
		count(name, cause, env),
		alert(name, {
			subject: `Divydoo: ${name} has failed`,
			text: `${[`/api/${name} has failed.`, message, stack].filter(Boolean).join('\n\n')}\n\nCheck Logs on Vercel. There won't be another email about this function today.`
		}, env)
	]);
}

/** Takes two seconds at most. @param {string} name @param {unknown} cause @param {Record<string, string | undefined>} env */
async function count(name, cause, env) {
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
