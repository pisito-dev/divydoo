import { counting, send } from './umami';
import { currentScreen } from './visits';

declare const __RELEASE__: string;

/** Enough to find out. If something fails in a loop, there's no need to know a thousand times. */
const MAX = 10;
const seen = new Set<string>();

/** Only these get their message sent: the browser writes it and it's about the code. The others may carry names. */
const TECHNICAL = ['TypeError', 'ReferenceError'];
const OFFLINE = /fetch|network|offline|load failed|websocket|abort|timeout|importing a module/i;

/** Removes whatever may belong to someone: emails, addresses and codes. */
export const scrub = (text: string) =>
	text
		.replace(/\S+@\S+/g, '…')
		.replace(/\b[a-z]+:\/\/\S+/gi, '…')
		.replace(/\S*[#~]\S*/g, '…')
		.replace(/\b(?=\w*\d)[\w-]{10,}/g, '…');

/** The lines from our code, without the message browsers put before them. */
export const framesOf = (stack = '') =>
	stack
		.split('\n')
		.filter((line) => /\/_app\/[\w./-]+:\d+:\d+\)?$/.test(line.trim()))
		.slice(0, 20)
		.join('\n');

export function describe(cause: unknown) {
	const error = cause instanceof Error ? cause : undefined;
	const name = error?.name || 'Error';
	// Ours carry a short code in `cause`, like "account 500".
	const code = typeof error?.cause === 'string' && /^[a-z]+( \d{3})?$/.test(error.cause) ? error.cause : '';
	return { name, message: code || (error && TECHNICAL.includes(name) ? scrub(error.message).slice(0, 300) : ''), stack: framesOf(error?.stack) };
}

export const isOffline = (cause: unknown) => !navigator.onLine || (cause instanceof Error && OFFLINE.test(`${cause.name} ${cause.message}`));

/** Reports a failure: what type it is, where in the code and on what kind of screen. Nothing about who or which group. */
export function report(cause: unknown, handled: boolean) {
	if (!counting || isOffline(cause)) return;
	const failure = describe(cause);
	// Whatever blows up outside our code is down to browser extensions.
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
