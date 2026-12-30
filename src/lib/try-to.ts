import { reasonOf } from './errors.ts';
import { m } from './paraglide/messages.js';
import { toast } from './toast.svelte.ts';

/** Para lo que se hace con un toque y no tiene dónde enseñar un fallo. Devuelve si ha salido bien. */
export async function tryTo(task: () => unknown): Promise<boolean> {
	try {
		await task();
		return true;
	} catch (cause) {
		toast.show(m.error_save({ reason: reasonOf(cause) }));
		return false;
	}
}
