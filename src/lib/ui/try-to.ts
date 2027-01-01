import { saveError } from '../common/errors';
import { toast } from './toast.svelte';

/** For things done with one tap that have nowhere to show a failure. Returns whether it went well. */
export async function tryTo(task: () => unknown): Promise<boolean> {
	try {
		await task();
		return true;
	} catch (cause) {
		toast.show(saveError(cause));
		return false;
	}
}
