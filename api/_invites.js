/**
 * Warns by email if too many invitations go out in a day. The app doesn't allow that many
 * (src/lib/invite-quota.ts), but Dexie Cloud sends the emails as soon as the row is created: someone not using the
 * app can't be stopped earlier.
 */
import { alert, memory, ready } from './_alert.js';
import { digest } from './_http.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Among everyone. */
export const MANY_INVITES = 30;

/** Whether that row is an invitation that has just gone out, and not an older one that has changed. @param {Row} change @param {string} day */
function isNewInvite({ type, table, value }, day) {
	if (type !== 'upsert' || table !== 'members' || !value?.invite || value.accepted || value.rejected) return false;
	const invited = value.invited?.v ?? value.invited;
	return !invited || String(invited).startsWith(day);
}

/** Never fails. @param {Row[]} changes @param {Config} config @param {Record<string, string | undefined>} env @param {Date} [now] */
export async function watchInvites(changes, config, env, now = new Date()) {
	const day = now.toISOString().slice(0, 10);
	const fresh = changes.filter((change) => isNewInvite(change, day));
	if (!fresh.length || !ready(env)) return;
	/** @type {string[]} */
	let sent;
	try {
		const { read, write } = memory(config);
		const health = await read();
		const before = health.invites?.day === day ? health.invites.sent : [];
		if (before.length > MANY_INVITES) return;
		// Marks and not emails, because that row reaches every phone. Dexie may report the same one twice.
		sent = [...new Set([...before, ...fresh.map(({ value }) => digest(String(value.id)).toString('hex').slice(0, 8))])];
		if (sent.length > before.length) await write({ ...health, invites: { day, sent } });
	} catch {
		return console.warn('invites: no se han podido contar');
	}
	if (sent.length <= MANY_INVITES) return;
	await alert('invites', {
		subject: 'Divydoo: demasiadas invitaciones',
		text: `Hoy han salido más de ${MANY_INVITES} invitaciones por email. La última es de ${fresh.at(-1)?.value.owner ?? 'alguien sin identificar'}.\n\nResend manda 100 correos al día como mucho, contando los códigos para entrar. Si no es normal, desactiva a esa persona en el panel de Dexie Cloud.`
	}, env, now);
}
