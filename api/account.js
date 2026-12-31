/**
 * Deleting an account. Runs on the server because leaving a group in someone else's hands takes more permissions
 * than the app has. It's always the account of whoever has the session: there's no choosing which.
 *
 *   {}                 -> what will happen to each group, without touching anything
 *   { check: true }    -> whether the account still exists. Another device's session stays valid for a while longer.
 *   { confirm: true }  -> does it. If it's cut short, it can be repeated.
 */

import { database, groupIdOf, isInside, normalize } from './_dexie.js';
import { answer, whoIs } from './_http.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */
/** @typedef {{ group: Row, members: Row[], mine: Row[], fate: 'delete' | 'leave' | 'give', heir?: Row }} Plan */

const CHILDREN = ['people', 'expenses', 'payments', 'categories'];

/** Dates come as text or as { $t: 'Date', v }. @param {any} date */
const timeOf = (date) => Date.parse(date?.v ?? date ?? '') || 0;
/** @param {Row} member */
const isNamedAdmin = ({ permissions }) => Array.isArray(permissions?.manage) && permissions.manage.includes('members');

/** Who gets a group: first an admin and, failing that, whoever has been in it the longest. @param {Row[]} others */
const heirOf = (others) =>
	others
		.filter((m) => m.userId)
		.sort((a, b) => Number(isNamedAdmin(b)) - Number(isNamedAdmin(a)) || timeOf(a.accepted) - timeOf(b.accepted))[0];

/** @param {ReturnType<typeof database>} db @param {{ userId: string, email: string }} user @returns {Promise<Plan[]>} */
async function planOf(db, user) {
	/** @param {Row} m */
	const isMine = (m) => m.userId === user.userId || (Boolean(user.email) && normalize(m.email) === user.email);
	const found = (
		await Promise.all([db.where('members', 'userId', user.userId), db.where('members', 'email', user.email)])
	).flat();
	const realms = [...new Set(found.filter(isMine).map((m) => m.realmId))].filter(groupIdOf);
	const shared = await Promise.all(
		realms.map(async (realmId) => {
			const [group, members] = await Promise.all([db.get('groups', groupIdOf(realmId) ?? ''), db.list('members', realmId)]);
			if (!group || group.realmId !== realmId) return;
			const mine = members.filter(isMine);
			const heir = heirOf(members.filter((m) => !isMine(m) && isInside(m)));
			const fate = group.owner !== user.userId ? 'leave' : heir ? 'give' : 'delete';
			return /** @type {Plan} */ ({ group, members, mine, fate, heir: fate === 'give' ? heir : undefined });
		})
	);
	// The ones never shared go away with the account.
	const alone = (await db.list('groups', user.userId)).map((group) => /** @type {Plan} */ ({ group, members: [], mine: [], fate: 'delete' }));
	return [...shared.filter((plan) => plan !== undefined), ...alone];
}

/** @param {ReturnType<typeof database>} db @param {Plan} plan */
async function erase(db, { group, members }) {
	const { realmId } = group;
	for (const table of CHILDREN) for (const row of await db.list(table, realmId)) if (row.groupId === group.id) await db.remove(table, row.id);
	await db.remove('groups', group.id);
	if (!groupIdOf(realmId)) return;
	for (const member of members) await db.remove('members', member.id);
	await db.remove('realms', realmId);
}

/** Puts someone else in charge. Permissions first: if it's cut short, the group still has someone running it. @param {ReturnType<typeof database>} db @param {Row} group @param {Row} heir */
async function handOver(db, group, heir) {
	const realm = await db.get('realms', group.realmId);
	await db.put('members', { ...heir, permissions: { manage: '*' } });
	if (realm) await db.put('realms', { ...realm, owner: heir.userId });
	await db.put('groups', { ...group, owner: heir.userId });
}

/**
 * Leaves a group without leaving their email behind: not in the list of people, nor as the author of what they
 * added, nor as the one who invited the others.
 * @param {ReturnType<typeof database>} db @param {{ userId: string, email: string }} user @param {Plan} plan
 */
async function depart(db, user, { group, members, mine, heir }) {
	const owner = heir?.userId ?? group.owner;
	/** @param {Row} row */
	const ownerOf = (row) => (row.owner === user.userId ? owner : row.owner);
	const entered = mine.some(isInside);
	if (heir) await handOver(db, group, heir);

	for (const table of CHILDREN) {
		const isEntry = table === 'expenses' || table === 'payments';
		/** @param {Row} row */
		const isMe = (row) => table === 'people' && normalize(row.email) === user.email;
		const changed = (await db.list(table, group.realmId))
			.filter((row) => row.owner === user.userId || isMe(row))
			.map((row) => ({
				...row,
				owner: ownerOf(row),
				...(isEntry ? { resaved: true } : {}),
				...(isMe(row) ? { email: '', ...(entered ? { leftAt: row.leftAt || Date.now() } : {}) } : {})
			}));
		if (changed.length) await db.put(table, ...changed);
	}

	for (const member of members.filter((m) => !mine.includes(m))) {
		const { invitedBy, ...rest } = member;
		const invited = invitedBy?.userId === user.userId;
		if (member.owner !== user.userId && !invited) continue;
		await db.put('members', {
			...rest,
			...(invitedBy && !invited ? { invitedBy } : {}),
			owner: ownerOf(member),
			permissions: member.id === heir?.id ? { manage: '*' } : member.permissions
		});
	}
	// Last of all: as long as it's there, it can be repeated.
	for (const member of mine) await db.remove('members', member.id);
}

/** @param {Config} config @param {Request} request */
async function handle(config, request) {
	const user = await whoIs(config, request);
	const { confirm, check } = (await request.json().catch(() => undefined)) ?? {};
	const db = database(config);
	if (check === true) return { exists: await db.hasUser(user.userId) };
	const plans = await planOf(db, user);
	if (confirm !== true) {
		return {
			// Pending invitations don't need mentioning.
			groups: await Promise.all(
				plans
					.filter(({ fate, mine }) => fate !== 'leave' || mine.some(isInside))
					.map(async ({ group, fate, heir }) => {
						const people = heir ? await db.list('people', group.realmId) : [];
						const to = heir && (people.find((p) => normalize(p.email) === normalize(heir.email))?.name ?? heir.name ?? '');
						return { id: group.id, name: group.name, fate, ...(heir ? { to } : {}) };
					})
			)
		};
	}
	for (const plan of plans) await (plan.fate === 'delete' ? erase(db, plan) : depart(db, user, plan));
	await db.removeUser(user.userId);
	return { deleted: true };
}

/** @param {Request} request @param {Record<string, string | undefined>} env */
export const respond = (request, env) => answer('account', handle, request, env);

/** @param {Request} request */
export const POST = (request) => respond(request, process.env);
