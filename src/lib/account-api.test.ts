import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { respond } from '../../api/account.js';

type Row = Record<string, any>;
const env = { VITE_DEXIE_CLOUD_URL: 'https://x.dexie.cloud', DEXIE_CLOUD_CLIENT_ID: 'id', DEXIE_CLOUD_CLIENT_SECRET: 'secreto' };
let tables: Record<string, Row[]>;
let removedUsers: string[];
let writes: number;

const member = (group: string, who: string, more: Row = {}) => ({
	id: `${group}-${who}`, realmId: `rlm~${group}`, userId: `${who}@x.com`, email: `${who}@x.com`, owner: 'ana@x.com', ...more
});
const accepted = (day: string) => ({ accepted: { $t: 'Date', v: `2026-01-${day}T00:00:00Z` } });
const admin = { permissions: { manage: ['expenses', 'members'] } };
const guest = { permissions: { manage: ['expenses'] } };
const group = (id: string, owner = 'ana@x.com', realmId = `rlm~${id}`) => ({ id, name: id, owner, realmId });
const person = (g: string, name: string, more: Row = {}) => ({
	id: `${g}:${name}`, groupId: g, realmId: `rlm~${g}`, name, email: `${name}@x.com`, owner: 'ana@x.com', ...more
});

/** A fake Dexie Cloud: the routes the function uses and little else. */
beforeEach(() => {
	removedUsers = [];
	writes = 0;
	tables = {
		groups: [group('piso'), group('cenas'), group('solo'), group('ajeno', 'bea@x.com'), group('invitada', 'bea@x.com'), group('privado', 'ana@x.com', 'ana@x.com'), group('otro', 'bea@x.com')],
		realms: ['piso', 'cenas', 'solo', 'ajeno', 'invitada', 'otro'].map((id) => ({ id: `rlm~${id}`, realmId: `rlm~${id}`, name: id, owner: ['piso', 'cenas', 'solo'].includes(id) ? 'ana@x.com' : 'bea@x.com' })),
		members: [
			member('piso', 'ana', { permissions: { manage: '*' } }),
			member('piso', 'bea', { ...accepted('02'), ...guest, invitedBy: { userId: 'ana@x.com', email: 'ana@x.com', name: 'Ana' } }),
			member('piso', 'carla', { ...accepted('09'), ...admin }),
			member('cenas', 'ana', { permissions: { manage: '*' } }),
			member('cenas', 'carla', { ...accepted('09'), ...guest }),
			member('cenas', 'bea', { ...accepted('02'), ...guest }),
			member('solo', 'ana', { permissions: { manage: '*' } }),
			member('solo', 'bea', { userId: undefined, invite: true }),
			member('ajeno', 'ana', { ...accepted('02'), ...guest, owner: 'bea@x.com' }),
			member('ajeno', 'bea', { permissions: { manage: '*' }, owner: 'bea@x.com' }),
			member('invitada', 'ana', { userId: undefined, invite: true, owner: 'bea@x.com' }),
			member('invitada', 'bea', { permissions: { manage: '*' }, owner: 'bea@x.com' }),
			member('otro', 'bea', { permissions: { manage: '*' }, owner: 'bea@x.com' })
		],
		people: [person('piso', 'ana'), person('piso', 'bea'), person('piso', 'carla'), person('cenas', 'ana'), person('cenas', 'bea'), person('solo', 'ana'), person('ajeno', 'ana', { owner: 'bea@x.com' }), person('invitada', 'ana', { owner: 'bea@x.com' })],
		expenses: [
			{ id: 'e1', groupId: 'piso', realmId: 'rlm~piso', owner: 'ana@x.com', paidBy: 'piso:ana', title: 'Luz' },
			{ id: 'e2', groupId: 'solo', realmId: 'rlm~solo', owner: 'ana@x.com' },
			{ id: 'e3', groupId: 'otro', realmId: 'rlm~otro', owner: 'bea@x.com' }
		],
		payments: [],
		categories: []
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
		const [, all, table, id] = pathname.split('/').map(decodeURIComponent);
		if ((init.method ?? 'GET') !== 'GET') writes++;
		if (all === 'users') return init.method === 'DELETE' ? (removedUsers.push(table), json({})) : json({}, removedUsers.includes(table) ? 404 : 200);
		const key = table === 'realms' ? 'realmId' : 'id';
		if (init.method === 'GET' && id) {
			const row = tables[table].find((r) => r[key] === id);
			return row ? json(row) : json({}, 404);
		}
		if (init.method === 'GET') return json(tables[table].filter((r) => [...searchParams].every(([k, v]) => r[k] === v)));
		if (init.method === 'DELETE') tables[table] = tables[table].filter((r) => r[key] !== id);
		for (const row of init.method === 'POST' ? (JSON.parse(String(init.body)) as Row[]) : [])
			tables[table] = [...tables[table].filter((r) => r[key] !== row[key]), row];
		return json({});
	});
});
afterEach(() => vi.unstubAllGlobals());

it('tells whether the account still exists, without touching anything', async () => {
	expect((await call({ check: true })).body).toEqual({ exists: true });
	expect(writes).toBe(0);
	removedUsers.push('ana@x.com');
	expect((await call({ check: true })).body).toEqual({ exists: false });
});

async function call(body: unknown, token = 'ana@x.com') {
	const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
	const response = await respond(new Request('https://d/api/account', { method: 'POST', headers, body: JSON.stringify(body) }), env);
	return { status: response.status, body: await response.json() };
}
const find = (table: string, id: string) => tables[table].find((r) => r.id === id);

it('says what will happen to each group without touching anything', async () => {
	const { status, body } = await call({});
	expect(status).toBe(200);
	expect(body.groups).toEqual([
		{ id: 'piso', name: 'piso', fate: 'give', to: 'carla' }, // the admin, even though she arrived later
		{ id: 'cenas', name: 'cenas', fate: 'give', to: 'bea' }, // with no admins, whoever has been in it the longest
		{ id: 'solo', name: 'solo', fate: 'delete' }, // the other person never got to join
		{ id: 'ajeno', name: 'ajeno', fate: 'leave' },
		{ id: 'privado', name: 'privado', fate: 'delete' }
	]);
	expect(writes).toBe(0);
});

it('does nothing without a session', async () => {
	expect(await call({ confirm: true }, '')).toEqual({ status: 401, body: { error: 'login' } });
	expect(await call({ confirm: true }, 'falso')).toEqual({ status: 401, body: { error: 'login' } });
	expect(writes).toBe(0);
});

it('hands the groups to someone else, deletes the ones that are only theirs and leaves no email behind', async () => {
	const otro = JSON.stringify([find('groups', 'otro'), find('members', 'otro-bea'), find('expenses', 'e3')]);
	expect(await call({ confirm: true })).toEqual({ status: 200, body: { deleted: true } });

	expect(find('groups', 'piso')!.owner).toBe('carla@x.com');
	expect(find('members', 'piso-carla')!.permissions).toEqual({ manage: '*' });
	expect(find('members', 'piso-bea')!.permissions).toEqual(guest.permissions);
	expect(tables.realms.find((r) => r.realmId === 'rlm~piso')).toMatchObject({ owner: 'carla@x.com' });
	expect(find('groups', 'cenas')!.owner).toBe('bea@x.com');
	expect(find('people', 'piso:ana')).toMatchObject({ name: 'ana', email: '', leftAt: expect.any(Number) });
	expect(find('expenses', 'e1')).toMatchObject({ title: 'Luz', paidBy: 'piso:ana', owner: 'carla@x.com', resaved: true });

	expect(find('people', 'invitada:ana')).toEqual({ ...person('invitada', 'ana', { owner: 'bea@x.com' }), email: '' }); // never got to join

	for (const id of ['solo', 'privado']) expect(find('groups', id)).toBeUndefined();
	expect(find('expenses', 'e2')).toBeUndefined();
	expect(find('groups', 'ajeno')!.owner).toBe('bea@x.com');
	expect(removedUsers).toEqual(['ana@x.com']);
	expect(JSON.stringify(tables)).not.toContain('ana@x.com');
	expect(JSON.stringify([find('groups', 'otro'), find('members', 'otro-bea'), find('expenses', 'e3')])).toBe(otro);
});
