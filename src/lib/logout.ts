import { db } from './data';
import { forgetInvites } from './invite-quota';
import { push } from './push.svelte';
import { stored } from './stored';

/**
 * Cierra la sesión y deja de recibir los avisos de esa cuenta. Devuelve false si, al ver que hay cambios
 * sin enviar, se arrepiente: todo sigue como estaba.
 */
export async function logout(): Promise<boolean> {
	try {
		await db.cloud.logout();
	} catch (cause) {
		// Dexie lo cuenta como un fallo.
		if (!/cancel/i.test(String(cause))) throw cause;
	}
	if (db.cloud.currentUser.value.isLoggedIn) return false;
	await push.forget().catch(() => {});
	forgetInvites();
	return true;
}

/** Cierra la sesión sin preguntar y sin dejar nada tuyo en este móvil: la cuenta ya no existe. */
export async function wipe() {
	stored.clear();
	await push.forget();
	await db.cloud.logout({ force: true });
}
