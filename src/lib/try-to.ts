import { saveError } from './errors';
import { toast } from './toast.svelte';

/** Para lo que se hace con un toque y no tiene dónde enseñar un fallo. Devuelve si ha salido bien. */
export async function tryTo(task: () => unknown): Promise<boolean> {
	try {
		await task();
		return true;
	} catch (cause) {
		toast.show(saveError(cause));
		return false;
	}
}
