import { m } from './paraglide/messages.js';
import { toast } from './toast.svelte';

/** En el móvil abre el menú de compartir. Donde no lo hay, copia el enlace o el texto y lo dice. Devuelve si ha salido bien. */
export async function shareOut(what: ShareData, copied: string): Promise<boolean> {
	try {
		if (navigator.share) await navigator.share(what);
		else {
			await navigator.clipboard.writeText(what.url ?? what.text ?? '');
			toast.show(copied);
		}
		return true;
	} catch (cause) {
		// Cerrar el menú sin elegir nada no es un fallo.
		if (!(cause instanceof Error && cause.name === 'AbortError')) toast.show(m.share_failed());
		return false;
	}
}
