import { m } from '../paraglide/messages.js';
import { toast } from '../ui/toast.svelte';

/** On the phone it opens the share menu. Where there's none, it copies the link or the text and says so. Returns whether it went well. */
export async function shareOut(what: ShareData, copied: string): Promise<boolean> {
	try {
		if (navigator.share) await navigator.share(what);
		else {
			await navigator.clipboard.writeText(what.url ?? what.text ?? '');
			toast.show(copied);
		}
		return true;
	} catch (cause) {
		// Closing the menu without choosing anything isn't a failure.
		if (!(cause instanceof Error && cause.name === 'AbortError')) toast.show(m.share_failed());
		return false;
	}
}
