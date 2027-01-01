/**
 * Notifications on phones and desktops. Dexie Cloud (Web Hooks) calls it whenever something changes, from the app
 * or from the server. It only announces what's new: for edits, Dexie doesn't say who made them.
 *
 * If we don't answer properly, Dexie retries. Each notification has a tag made from the expense, and the device
 * swaps one for the other instead of showing two.
 *
 * For Dexie, replacing a row is like creating it. What the server saves again carries `resaved`.
 */
import { sendNotification } from 'web-push';
import { decimalsOf } from '../src/lib/money/decimals.js';
import { repeatId } from '../src/lib/recurring/repeat.js';
import { configOf, database, groupIdOf, normalize, realmOf } from './_dexie.js';
import { report } from './_failures.js';
import { attempt, digest, reply, sameSecret } from './_http.js';
import { watchInvites } from './_invites.js';
import { textsIn } from './_push-texts.js';

/** @typedef {import('./_dexie.js').Row} Row */
/** @typedef {{ kind: 'expenses' | 'payments', row: Row, share?: number }} News */
/** @typedef {{ title: string, body: string, tag: string, url: string }} Notice */

/** From here on, a single one summing them up: whoever gets back online uploads several at once. */
const MANY = 3;
/** Per person. Nobody has more, and this way it can't be used to send endlessly. */
const MAX_DEVICES = 10;
/** The push services that exist. The app writes the address: no other one gets called. */
const SERVERS = /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)\//;

/** @param {string} text */
const mark = (text) => digest(text).toString('hex').slice(0, 6);
/** @param {unknown} text @param {number} max */
const cut = (text, max) => (typeof text === 'string' ? [...text.trim()].slice(0, max).join('') : '');

/** @param {number} amount @param {unknown} currency @param {string} locale */
function money(amount, currency, locale) {
	const code = String(currency);
	const digits = decimalsOf(code);
	return new Intl.NumberFormat(locale, { style: 'currency', currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount / 10 ** digits);
}

/** Added by api/repeat.js, and not by the person shown as its author. @param {Row} row */
const isAutomatic = (row) => Boolean(row.series) && row.id === repeatId(row.series, row.date);

/** @param {Row} row @returns {number} */
const totalOf = (row) => Object.values(row.splits ?? {}).reduce((sum, part) => sum + (Number(part) || 0), 0);

/** What that person should know about, or nothing. @param {string} table @param {Row} row @param {string} person @param {string} userId @returns {News | undefined} */
function newsFor(table, row, person, userId) {
	if (row.owner === userId && !isAutomatic(row)) return; // they added it themselves
	if (table === 'payments') return row.from === person || row.to === person ? { kind: 'payments', row } : undefined;
	const share = Number(row.splits?.[person]) || 0;
	return share || row.paidBy === person ? { kind: 'expenses', row, share } : undefined;
}

/**
 * @param {News[]} news @param {Row} group @param {string} person @param {Row} device
 * @param {(id: string) => string} nameOf @param {(userId: string) => string} authorOf @returns {Notice[]}
 */
function noticesOf(news, group, person, device, nameOf, authorOf) {
	const t = textsIn(device.language);
	const name = cut(group.name, 40);
	const title = name ? t.group(name) : 'Divydoo';
	const home = `/groups/${group.id}`;
	if (news.length > MANY) {
		const kind = news.every((item) => item.kind === news[0].kind) ? news[0].kind : 'both';
		return [{ title, body: t.many(news.length, kind), tag: group.id, url: home }];
	}
	return news.map(({ kind, row, share }) => {
		/** @param {number} amount */
		const priced = (amount) => money(amount, row.currency ?? group.currency, t.locale);
		const what = cut(row.title, 60);
		const tag = row.id;
		const url = `${home}/${kind}/${row.id}`;
		if (kind === 'payments') {
			const amount = priced(Number(row.amount) || 0);
			return { title, tag, url, body: row.to === person ? t.paidYou(nameOf(row.from), amount) : t.yourPayment(authorOf(row.owner), amount) };
		}
		const automatic = isAutomatic(row);
		const total = priced(totalOf(row));
		if (row.paidBy === person && !automatic) return { title, tag, url, body: t.youPaid(authorOf(row.owner), what, total) };
		const yours = share ? priced(share) : '';
		// Who paid and not who added it: it's what counts for the balances.
		return { title, tag, url, body: [automatic ? t.repeated(what, total) : t.paid(nameOf(row.paidBy), what, total), yours && t.share(yours)].filter(Boolean).join('\n') };
	});
}

/** What's new in each shared group. @param {Row[]} changes */
function newEntries(changes) {
	/** @type {Map<string, { table: string, row: Row }[]>} */
	const byGroup = new Map();
	for (const { type, table, value } of changes) {
		if (type !== 'upsert' || (table !== 'expenses' && table !== 'payments') || value?.resaved) continue;
		// What hasn't been shared belongs only to whoever adds it.
		if (typeof value?.groupId !== 'string' || groupIdOf(value.realmId) !== value.groupId) continue;
		// If the same one comes twice in the call, the last one counts.
		const others = (byGroup.get(value.groupId) ?? []).filter(({ row }) => row.id !== value.id);
		byGroup.set(value.groupId, [...others, { table, row: value }]);
	}
	return byGroup;
}

/** The group and who is who in it. Nothing if it's gone or archived. @param {ReturnType<typeof database>} db @param {string} groupId */
async function readGroup(db, groupId) {
	const realmId = realmOf(groupId);
	const [group, members, everyone] = await Promise.all([db.get('groups', groupId), db.list('members', realmId), db.list('people', realmId)]);
	if (!group || group.realmId !== realmId || group.archivedAt) return;
	const people = everyone.filter((p) => p.groupId === groupId);
	/** @param {Row} member */
	const personOf = (member) => people.find((p) => !p.leftAt && normalize(p.email) && normalize(p.email) === normalize(member.email ?? member.userId));
	/** By user: someone invited twice has two rows. @type {Map<string, Row>} */
	const users = new Map();
	for (const member of members) {
		const person = personOf(member);
		if (member.userId && person) users.set(member.userId, person);
	}
	return {
		group,
		users,
		/** @param {string} id */
		nameOf: (id) => cut(people.find((p) => p.id === id)?.name, 30) || '?',
		/** @param {string} userId */
		authorOf: (userId) => cut(users.get(userId)?.name || members.find((member) => member.userId === userId)?.name, 30) || '?'
	};
}

/** Someone's devices that get notified about that group. @param {ReturnType<typeof database>} db @param {string} userId @param {string} groupId */
async function devicesOf(db, userId, groupId) {
	// Each person keeps theirs in their private realm.
	const saved = await db.list('devices', userId);
	// Muting a group on one device applies to all of them.
	if (saved.some((d) => d.muted?.includes?.(groupId))) return [];
	// The same device may be stored twice: a single notification.
	const byEndpoint = new Map(saved.filter((d) => SERVERS.test(d.endpoint)).map((d) => [d.endpoint, d]));
	return [...byEndpoint.values()].slice(0, MAX_DEVICES);
}

/**
 * Returns how many notifications went out.
 * @param {ReturnType<typeof database>} db @param {Row[]} changes
 * @param {(device: Row, notice: Notice) => Promise<'sent' | 'gone' | 'failed'>} send
 */
export async function notify(db, changes, send) {
	let sent = 0;
	/** @param {Row} device @param {Notice} notice */
	async function deliver(device, notice) {
		const result = await send(device, notice);
		if (result === 'sent') sent++;
		// They removed the app or the permission: that one won't come back.
		if (result === 'gone') await db.remove('devices', device.id).catch(() => {});
	}
	for (const [groupId, rows] of newEntries(changes)) {
		const found = await readGroup(db, groupId);
		if (!found) continue;
		const { group, users, nameOf, authorOf } = found;
		for (const [userId, person] of users) {
			const news = rows.map(({ table, row }) => newsFor(table, row, person.id, userId)).filter((item) => item !== undefined);
			if (!news.length) continue;
			const devices = await devicesOf(db, userId, groupId);
			await Promise.all(
				devices.flatMap((device) => noticesOf(news, group, person.id, device, nameOf, authorOf).map((notice) => deliver(device, notice)))
			);
		}
	}
	return sent;
}

/** @param {Record<string, string | undefined>} env */
const sender = (env) => async (/** @type {Row} */ device, /** @type {Notice} */ notice) => {
	// To follow a notification in the logs without showing whose it is or what it says.
	const trace = `notice ${mark(notice.tag)}, device ${mark(device.endpoint)} (${new URL(device.endpoint).hostname})`;
	try {
		await sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify(notice), {
			vapidDetails: { subject: 'https://divydoo.com', publicKey: env.VITE_VAPID_PUBLIC_KEY ?? '', privateKey: env.VAPID_PRIVATE_KEY ?? '' },
			TTL: 3 * 24 * 3600, // three days with the phone off
			topic: digest(notice.tag).toString('base64url').slice(0, 32),
			timeout: 5000
		});
		console.log(`notify: sent, ${trace}`);
		return /** @type {const} */ ('sent');
	} catch (cause) {
		const status = /** @type {any} */ (cause)?.statusCode;
		if (status === 404 || status === 410) return /** @type {const} */ ('gone');
		console.error(`notify: ${status ?? 'no response'}, ${trace}`);
		await report('notify', new Error(`Push ${status ?? 'no response'}`), env);
		return /** @type {const} */ ('failed');
	}
};

/** @param {Request} request @param {Record<string, string | undefined>} env @param {ReturnType<typeof sender>} [send] */
export async function respond(request, env, send = sender(env)) {
	const config = configOf(env);
	if (!config || !env.DEXIE_WEBHOOK_SECRET || !env.VITE_VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return reply(503, { error: 'config' });
	if (!sameSecret(request.headers.get('x-dexiecloud-token') ?? '', env.DEXIE_WEBHOOK_SECRET)) return reply(401, { error: 'secret' });
	const { changes } = (await request.json().catch(() => undefined)) ?? {};
	if (!Array.isArray(changes)) return reply(400, { error: 'body' });
	return attempt('notify', async () => {
		await watchInvites(changes, config, env);
		return { sent: await notify(database(config), changes, send) };
	}, env);
}

/** @param {Request} request */
export const POST = (request) => respond(request, process.env);
