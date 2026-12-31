/**
 * Los avisos en el móvil y el escritorio. La llama Dexie Cloud (Web Hooks) cada vez que cambia algo,
 * venga de la app o del servidor. Solo avisa de lo nuevo: de lo editado, Dexie no dice quién ha sido.
 *
 * Si no contestamos bien, Dexie lo repite. Cada aviso lleva una etiqueta que sale del gasto, y el
 * dispositivo cambia uno por otro en vez de enseñar dos.
 *
 * Para Dexie, reemplazar una fila es como crearla. Lo que vuelve a guardar el servidor lleva `resaved`.
 */
import { sendNotification } from 'web-push';
import { decimalsOf } from '../src/lib/decimals.js';
import { repeatId } from '../src/lib/repeat.js';
import { configOf, database, groupIdOf, normalize, realmOf } from './_dexie.js';
import { report } from './_failures.js';
import { attempt, digest, reply, sameSecret } from './_http.js';
import { watchInvites } from './_invites.js';
import { textsIn } from './_push-texts.js';

/** @typedef {import('./_dexie.js').Row} Row */
/** @typedef {{ kind: 'expenses' | 'payments', row: Row, share?: number }} News */
/** @typedef {{ title: string, body: string, tag: string, url: string }} Notice */

/** A partir de aquí, uno solo que los resume: quien vuelve a tener conexión sube varios de golpe. */
const MANY = 3;
/** Por persona. Nadie tiene más, y así no se puede usar para mandar sin fin. */
const MAX_DEVICES = 10;
/** Los servidores de avisos que hay. La dirección la escribe la app: a otra no se llama. */
const SERVERS = /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)\//;

/** @param {string} text */
const mark = (text) => digest(text).toString('hex').slice(0, 6);
/** @param {unknown} text @param {number} max */
const cut = (text, max) => (typeof text === 'string' ? text.trim().slice(0, max) : '');

/** @param {number} amount @param {unknown} currency @param {string} locale */
function money(amount, currency, locale) {
	const code = String(currency);
	const digits = decimalsOf(code);
	return new Intl.NumberFormat(locale, { style: 'currency', currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount / 10 ** digits);
}

/** Lo ha apuntado api/repeat.js, y no la persona que sale como autora. @param {Row} row */
const isAutomatic = (row) => Boolean(row.series) && row.id === repeatId(row.series, row.date);

/** @param {Row} row @returns {number} */
const totalOf = (row) => Object.values(row.splits ?? {}).reduce((sum, part) => sum + (Number(part) || 0), 0);

/** Lo que le toca saber a esa persona, o nada. @param {string} table @param {Row} row @param {string} person @param {string} userId @returns {News | undefined} */
function newsFor(table, row, person, userId) {
	if (row.owner === userId && !isAutomatic(row)) return; // lo ha apuntado ella misma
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
		// Quién ha pagado y no quién lo ha apuntado: es lo que cuenta para los saldos.
		return { title, tag, url, body: [automatic ? t.repeated(what, total) : t.paid(nameOf(row.paidBy), what, total), yours && t.share(yours)].filter(Boolean).join('\n') };
	});
}

/** Lo nuevo de cada grupo compartido. @param {Row[]} changes */
function newEntries(changes) {
	/** @type {Map<string, { table: string, row: Row }[]>} */
	const byGroup = new Map();
	for (const { type, table, value } of changes) {
		if (type !== 'upsert' || (table !== 'expenses' && table !== 'payments') || value?.resaved) continue;
		// Lo que no se ha compartido es solo de quien lo apunta.
		if (typeof value?.groupId !== 'string' || groupIdOf(value.realmId) !== value.groupId) continue;
		// Si el mismo llega dos veces en la llamada, cuenta el último.
		const others = (byGroup.get(value.groupId) ?? []).filter(({ row }) => row.id !== value.id);
		byGroup.set(value.groupId, [...others, { table, row: value }]);
	}
	return byGroup;
}

/** El grupo y quién es quién en él. Nada si ya no está o está archivado. @param {ReturnType<typeof database>} db @param {string} groupId */
async function readGroup(db, groupId) {
	const realmId = realmOf(groupId);
	const [group, members, everyone] = await Promise.all([db.get('groups', groupId), db.list('members', realmId), db.list('people', realmId)]);
	if (!group || group.realmId !== realmId || group.archivedAt) return;
	const people = everyone.filter((p) => p.groupId === groupId);
	/** @param {Row} member */
	const personOf = (member) => people.find((p) => !p.leftAt && normalize(p.email) && normalize(p.email) === normalize(member.email ?? member.userId));
	/** Por usuario: a quien se ha invitado dos veces le quedan dos filas. @type {Map<string, Row>} */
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

/** Los dispositivos de alguien a los que se avisa de ese grupo. @param {ReturnType<typeof database>} db @param {string} userId @param {string} groupId */
async function devicesOf(db, userId, groupId) {
	// Cada persona guarda los suyos en su espacio privado.
	const saved = await db.list('devices', userId);
	// Silenciar un grupo en un dispositivo vale para todos.
	if (saved.some((d) => d.muted?.includes?.(groupId))) return [];
	// El mismo dispositivo puede estar guardado dos veces: un solo aviso.
	const byEndpoint = new Map(saved.filter((d) => SERVERS.test(d.endpoint)).map((d) => [d.endpoint, d]));
	return [...byEndpoint.values()].slice(0, MAX_DEVICES);
}

/**
 * Devuelve cuántos avisos han salido.
 * @param {ReturnType<typeof database>} db @param {Row[]} changes
 * @param {(device: Row, notice: Notice) => Promise<'sent' | 'gone' | 'failed'>} send
 */
export async function notify(db, changes, send) {
	let sent = 0;
	/** @param {Row} device @param {Notice} notice */
	async function deliver(device, notice) {
		const result = await send(device, notice);
		if (result === 'sent') sent++;
		// Ha quitado la app o el permiso: ese ya no vuelve.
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
	// Para seguir un aviso en los registros sin que salga de quién es ni qué dice.
	const trace = `aviso ${mark(notice.tag)}, dispositivo ${mark(device.endpoint)} (${new URL(device.endpoint).hostname})`;
	try {
		await sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify(notice), {
			vapidDetails: { subject: 'https://divydoo.com', publicKey: env.VITE_VAPID_PUBLIC_KEY ?? '', privateKey: env.VAPID_PRIVATE_KEY ?? '' },
			TTL: 3 * 24 * 3600, // tres días con el móvil apagado
			topic: digest(notice.tag).toString('base64url').slice(0, 32),
			timeout: 5000
		});
		console.log(`notify: enviado, ${trace}`);
		return /** @type {const} */ ('sent');
	} catch (cause) {
		const status = /** @type {any} */ (cause)?.statusCode;
		if (status === 404 || status === 410) return /** @type {const} */ ('gone');
		console.error(`notify: ${status ?? 'sin respuesta'}, ${trace}`);
		await report('notify', new Error(`Push ${status ?? 'sin respuesta'}`), env);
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
