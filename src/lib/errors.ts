import { report } from './failures';
import { m } from './paraglide/messages.js';

/** Un «no» con su explicación, como un nombre repetido. No es un fallo de la app, así que no se avisa. */
export class Refusal extends Error {}

/** El motivo de un fallo, para enseñarlo detrás de «No se ha guardado: …». De paso, avisa de él (failures.ts). */
export function reasonOf(cause: unknown) {
	if (!(cause instanceof Refusal)) report(cause, true);
	return cause instanceof Error ? cause.message : String(cause);
}

export const saveError = (cause: unknown) => m.error_save({ reason: reasonOf(cause) });
