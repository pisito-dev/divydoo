import { createInviteCode } from '../data';
import type { Group } from '../db';
import { track } from '../stats/events';
import { inviteUrl } from './invite-link.svelte';
import { m } from '../paraglide/messages.js';
import { toast } from '../ui/toast.svelte';

const texts = {
	link: { offline: m.link_offline, failed: m.share_failed },
	qr: { offline: m.qr_offline, failed: m.qr_failed }
};

/** Creates the invitation link and uses it. `use` says whether it was actually shared. */
export async function shareInvite(group: Group, by: keyof typeof texts, use: (url: string) => boolean | Promise<boolean>) {
	// Offline, the link wouldn't work until this phone sent the code.
	if (!navigator.onLine) return toast.show(texts[by].offline());
	try {
		if (await use(inviteUrl(group.id, await createInviteCode(group)))) track('invite-shared', { by });
	} catch {
		toast.show(texts[by].failed());
	}
}
