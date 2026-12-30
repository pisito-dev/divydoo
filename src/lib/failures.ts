import { counting, send } from './umami.ts';
import { currentScreen } from './visits.ts';

declare const __RELEASE__: string;

/** Bastan para enterarse. Si algo falla en bucle, no hace falta saberlo mil veces. */
const MAX = 10;
const seen = new Set<string>();

/** Solo de estos se manda el mensaje: los escribe el navegador y hablan del código. Los demás pueden llevar nombres. */
const TECHNICAL = ['TypeError', 'ReferenceError'];
const OFFLINE = /fetch|network|offline|load failed|websocket|abort|timeout|importing a module/i;

/** Quita lo que pueda ser de alguien: emails, direcciones y códigos. */
export const scrub = (text: string) =>
	text
		.replace(/\S+@\S+/g, '…')
		.replace(/\b[a-z]+:\/\/\S+/gi, '…')
		.replace(/\S*[#~]\S*/g, '…')
		.replace(/\b(?=\w*\d)[\w-]{10,}/g, '…');

/** Las líneas de nuestro código, sin el mensaje que los navegadores ponen delante. */
export const framesOf = (stack = '') =>
	stack
		.split('\n')
		.filter((line) => /\/_app\/[\w./-]+:\d+:\d+\)?$/.test(line.trim()))
		.slice(0, 20)
		.join('\n');

export function describe(cause: unknown) {
	const error = cause instanceof Error ? cause : undefined;
	const name = error?.name || 'Error';
	// Los nuestros llevan en `cause` un código corto, como «account 500».
	const code = typeof error?.cause === 'string' && /^[a-z]+( \d{3})?$/.test(error.cause) ? error.cause : '';
	return { name, message: code || (error && TECHNICAL.includes(name) ? scrub(error.message).slice(0, 300) : ''), stack: framesOf(error?.stack) };
}

export const isOffline = (cause: unknown) => !navigator.onLine || (cause instanceof Error && OFFLINE.test(`${cause.name} ${cause.message}`));

/** Avisa de un fallo: qué tipo es, en qué parte del código y en qué tipo de pantalla. Nada de quién ni de qué grupo. */
export function report(cause: unknown, handled: boolean) {
	if (!counting || isOffline(cause)) return;
	const failure = describe(cause);
	// Lo que revienta fuera de nuestro código es cosa de las extensiones del navegador.
	if (!handled && !failure.stack) return;
	const key = `${failure.name} ${failure.message} ${failure.stack.split('\n')[0]}`;
	if (seen.has(key) || seen.size >= MAX) return;
	seen.add(key);
	send('error', { ...failure, version: 1, eventId: crypto.randomUUID(), timestamp: Date.now(), handled, url: currentScreen(), release: __RELEASE__ });
}

export function watchFailures() {
	window.addEventListener('error', ({ error }) => report(error, false));
	window.addEventListener('unhandledrejection', ({ reason }) => report(reason, false));
}
