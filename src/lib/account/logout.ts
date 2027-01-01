import { currentUser, db } from '../data';
import { forgetInvites } from '../people/invite-quota';
import { push } from '../device/push.svelte';
import { stored } from '../device/stored';

/**
 * Signs out and stops getting that account's notifications. Returns false if, on seeing there are unsent changes,
 * the person backs out: everything stays as it was.
 */
export async function logout(): Promise<boolean> {
	try {
		await db.cloud.logout();
	} catch (cause) {
		// Dexie counts it as a failure.
		if (!/cancel/i.test(String(cause))) throw cause;
	}
	if (currentUser.value.isLoggedIn) return false;
	await push.forget().catch(() => {});
	forgetInvites();
	return true;
}

/** Signs out without asking and without leaving anything of yours on this phone: the account no longer exists. */
export async function wipe() {
	stored.clear();
	await push.forget();
	await db.cloud.logout({ force: true });
}
