import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { permissions, respond } from '../../api/invite.js';
import { guestPermissions } from '../lib/data';

type Row = Record<string, unknown>;
const env = { VITE_DEXIE_CLOUD_URL: 'https://x.dexie.cloud/', DEXIE_CLOUD_CLIENT_ID: 'id', DEXIE_CLOUD_CLIENT_SECRET: 'secreto' };
const code = 'c'.repeat(22);
let tables: Record<string, Row[]>;
let writes: string[];

/** A fake Dexie Cloud: the routes the function uses and little else. */
beforeEach(() => {
	const realmId = 'rlm~g1';
	const person = (id: string, more: Row = {}) => ({ id, name: id, groupId: 'g1', realmId, createdAt: 1, email: '', ...more });
	writes = [];
	tables = {
		groups: [{ id: 'g1', realmId, owner: 'ana@x.com', name: 'Cenas', icon: 'food', inviteCode: code }],
		people: [
			person('Ana', { email: 'ana@x.com', createdAt: 0 }),
			person('Bea'),
			person('Carla', { email: 'carla@x.com' }),
			person('Dora', { email: 'dora@x.com' }),
			person('Eva', { leftAt: 5 }),
			person('Fran', { email: 'fran@x.com' }) // left on their own: no longer a member
		],
		members: [
			{ id: 'mmb1', realmId, userId: 'ana@x.com', email: 'ana@x.com' },
			{ id: 'mmb2', realmId, userId: 'carla@x.com', email: 'carla@x.com', accepted: 'x' },
			{ id: 'mmb3', realmId, email: 'dora@x.com', invite: true }
		]
	};
	vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
		const { pathname, searchParams } = new URL(url);
		const headers = new Headers(init.headers);
		const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
		if (pathname === '/token') return json({ accessToken: 'servidor' });
		if (pathname === '/token/validate') {
			const who = headers.get('authorization')?.replace('Bearer ', '') ?? '';
			return who.endsWith('@x.com') ? json({ valid: true, claims: { sub: who, email: who } }) : json({}, 401);
		}
		expect(headers.get('authorization')).toBe('Bearer servidor');
		const [, , table, id] = pathname.split('/').map(decodeURIComponent);
		if (init.method === 'GET' && id) {
			const row = tables[table].find((r) => r.id === id);
			return row ? json(row) : json({}, 404);
		}
		if (init.method === 'GET') return json(tables[table].filter((r) => r.realmId === searchParams.get('realmId')));
		writes.push(`${init.method} ${table}`);
		if (init.method === 'DELETE') tables[table] = tables[table].filter((r) => r.id !== id);
		for (const row of init.method === 'POST' ? (JSON.parse(String(init.body)) as Row[]) : [])
			tables[table] = [...tables[table].filter((r) => r.id !== row.id), row];
		return json({});
	});
});
afterEach(() => vi.unstubAllGlobals());

async function call(body: unknown, token = '') {
	const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
	const response = await respond(new Request('https://d/api/invite', { method: 'POST', headers, body: JSON.stringify(body) }), env);
	return { status: response.status, body: await response.json() };
}
const link = { groupId: 'g1', code };
const emailOf = (id: string) => tables.people.find((p) => p.id === id)!.email;

it('shows the names, and no emails', async () => {
	const { status, body } = await call(link);
	expect(status).toBe(200);
	expect(body).toEqual({
		group: { name: 'Cenas', icon: 'food' },
		inviter: 'Ana',
		people: [
			{ id: 'Ana', name: 'Ana', taken: true },
			{ id: 'Bea', name: 'Bea', taken: false },
			{ id: 'Carla', name: 'Carla', taken: true },
			{ id: 'Dora', name: 'Dora', taken: false }
		]
	});
	expect(JSON.stringify(body)).not.toContain('@');
	expect(writes).toEqual([]);
});

it("with the email of someone invited it shows the same, but doesn't let them in", async () => {
	const { status, body } = await call({ groupId: 'g1', email: ' Dora@x.com' });
	expect(status).toBe(200);
	expect(body).toEqual((await call(link)).body);
	tables.groups[0].inviteCode = ''; // doesn't depend on the link
	expect((await call({ groupId: 'g1', email: 'dora@x.com' })).status).toBe(200);
	expect((await call({ groupId: 'g1', email: 'zoe@x.com' })).status).toBe(404);
	expect((await call({ groupId: 'g1', email: 'dora@x.com', personId: 'Dora' }, 'dora@x.com')).status).toBe(404);
	expect(writes).toEqual([]);
});

it.each([
	['another code', { ...link, code: 'd'.repeat(22) }],
	['no code', { groupId: 'g1' }],
	['an empty code', { ...link, code: '' }],
	['a group that does not exist', { ...link, groupId: 'nada' }],
	['ruta rara', { ...link, groupId: '../members' }],
	['tipos raros', { groupId: { $ne: 1 }, code: [code] }],
	['nada', null]
])('does not open with %s', async (_, body) => {
	expect(await call(body, 'zoe@x.com')).toEqual({ status: 404, body: { error: 'link' } });
	expect(writes).toEqual([]);
});

it.each([
	['anulado', { inviteCode: '' }],
	['archivado', { archivedAt: 5 }],
	['that is not shared', { realmId: 'ana@x.com' }]
])('does not open a group %s', async (_, change) => {
	Object.assign(tables.groups[0], change);
	expect((await call({ ...link, personId: 'Bea' }, 'zoe@x.com')).status).toBe(404);
	expect(writes).toEqual([]);
});

it.each([['without a session', ''], ['with a fake session', 'made-up']])('gives no access %s', async (_, token) => {
	expect(await call({ ...link, personId: 'Bea' }, token)).toEqual({ status: 401, body: { error: 'login' } });
	expect(writes).toEqual([]);
});

it('gives access with guest permissions and links their email', async () => {
	expect(await call({ ...link, personId: 'Bea' }, 'zoe@x.com')).toEqual({ status: 200, body: { joined: 'Bea' } });
	expect(tables.members.at(-1)).toMatchObject({ realmId: 'rlm~g1', owner: 'ana@x.com', userId: 'zoe@x.com', invite: false, permissions });
	expect(tables.people.find((p) => p.id === 'Bea')).toMatchObject({ email: 'zoe@x.com', name: 'Bea', groupId: 'g1' });
	expect(permissions).toEqual(guestPermissions);
	// Doing it again duplicates nothing.
	const before = tables.members.length;
	expect((await call({ ...link, personId: 'Dora' }, 'zoe@x.com')).body).toEqual({ joined: 'Bea' });
	expect(tables.members).toHaveLength(before);
	expect(emailOf('Dora')).toBe('dora@x.com');
});

it("two requests at once don't add the same person twice", async () => {
	await Promise.all([1, 2].map(() => call({ ...link, personId: 'Bea' }, 'zoe@x.com')));
	expect(tables.members.filter((m) => m.email === 'zoe@x.com')).toHaveLength(1);
	await Promise.all([1, 2].map(() => call({ ...link, personId: 'Dora' }, 'dora@x.com')));
	expect(tables.members.filter((m) => m.email === 'dora@x.com')).toMatchObject([{ userId: 'dora@x.com', invite: false }]);
});

it.each(['Ana', 'Carla'])("doesn't let anyone take %s's place", async (personId) => {
	expect((await call({ ...link, personId }, 'zoe@x.com')).status).toBe(409);
	expect(writes).toEqual([]);
});

it.each(['Eva', 'Fran', 'nadie'])("doesn't let anyone in as %s", async (personId) => {
	expect((await call({ ...link, personId }, 'zoe@x.com')).status).toBe(404);
	expect(writes).toEqual([]);
});

it('whoever had an email invitation can join with another address', async () => {
	await call({ ...link, personId: 'Dora' }, 'otra@x.com');
	expect(emailOf('Dora')).toBe('otra@x.com');
	expect(tables.members.map((m) => m.email)).toEqual(['ana@x.com', 'carla@x.com', 'otra@x.com']);
});

it('if something was left half done, repeating it fixes it', async () => {
	tables.members.push({ id: 'mmb4', realmId: 'rlm~g1', userId: 'zoe@x.com', email: 'zoe@x.com', accepted: 'x' });
	await call({ ...link, personId: 'Bea' }, 'zoe@x.com');
	expect(emailOf('Bea')).toBe('zoe@x.com');
	expect(tables.members.filter((m) => m.email === 'zoe@x.com')).toHaveLength(1);
});

it("without the key it does nothing, and if Dexie fails it doesn't say why", async () => {
	expect((await respond(new Request('https://d', { method: 'POST' }), {})).status).toBe(503);
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.stubGlobal('fetch', async () => new Response('secreto', { status: 500 }));
	expect(await call(link)).toEqual({ status: 502, body: { error: 'server' } });
	expect(JSON.stringify(log.mock.calls)).not.toContain('secreto');
	log.mockRestore();
});
