import { report } from '../stats/failures';
import { m } from '../paraglide/messages.js';

/** A "no" with its explanation, like a repeated name. It isn't an app failure, so it isn't reported. */
export class Refusal extends Error {}

/** A failure's reason, to show it after "Couldn't save it: …". It also reports it (failures.ts). */
export function reasonOf(cause: unknown) {
	if (!(cause instanceof Refusal)) report(cause, true);
	return cause instanceof Error ? cause.message : String(cause);
}

export const saveError = (cause: unknown) => m.error_save({ reason: reasonOf(cause) });
