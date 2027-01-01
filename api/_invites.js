/**
 * Warns by email if too many invitations go out in a day. The app doesn't allow that many
 * (src/lib/people/invite-quota.ts), but Dexie Cloud sends the emails as soon as the row is created: someone not using the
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
		return console.warn('invites: could not count them');
	}
	if (sent.length <= MANY_INVITES) return;
	await alert('invites', {
		subject: 'Divydoo: too many invitations',
		text: `More than ${MANY_INVITES} email invitations have gone out today. The last one is from ${fresh.at(-1)?.value.owner ?? 'someone unidentified'}.\n\nResend sends 100 emails a day at most, sign-in codes included. If this isn't normal, deactivate that person in the Dexie Cloud dashboard.`
	}, env, now);
}
