import { createInviteCode } from './data';
import type { Group } from './db';
import { track } from './events';
import { inviteUrl } from './invite-link.svelte';
import { m } from './paraglide/messages.js';
import { toast } from './toast.svelte';

const texts = {
	link: { offline: m.link_offline, failed: m.share_failed },
	qr: { offline: m.qr_offline, failed: m.qr_failed }
};

/** Crea el enlace de invitación y lo usa. `use` dice si ha llegado a compartirse. */
export async function shareInvite(group: Group, by: keyof typeof texts, use: (url: string) => boolean | Promise<boolean>) {
	// Sin conexión, el enlace no funcionaría hasta que este móvil enviara el código.
	if (!navigator.onLine) return toast.show(texts[by].offline());
	try {
		if (await use(inviteUrl(group.id, await createInviteCode(group)))) track('invite-shared', { by });
	} catch {
		toast.show(texts[by].failed());
	}
}
