import { beforeEach, expect, it, vi } from 'vitest';
import { respond, run } from '../../api/rates.js';

const config = { url: 'https://db.test', id: 'i', secret: 's' };
const all = { ...Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`A${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))}`, i + 1])), USD: 1, EUR: 0.9 };
let rows: Map<string, Record<string, unknown>>;
let asked: number;
let answer: () => Response;
/** How many more times it'll say it doesn't know the table. */
let unknown: number;
let declared: unknown[];
const at = (text: string) => new Date(text);

beforeEach(() => {
	rows = new Map();
	asked = 0;
	unknown = 0;
	declared = [];
	answer = () => Response.json({ base: 'USD', timestamp: Date.UTC(2026, 11, 29, 13) / 1000, rates: all });
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		if (url.startsWith('https://openexchangerates.org/')) return asked++, answer();
		if (url.endsWith('/token')) return Response.json({ accessToken: 't' });
		if (url.endsWith('/import')) return declared.push(JSON.parse(String(init?.body))), Response.json({ ok: true });
		if (unknown && unknown--) return new Response('Primary key for table not known', { status: 422 });
		const { pathname } = new URL(url);
		const id = decodeURIComponent(pathname.split('/')[3] ?? '');
		if (init?.method === 'POST') for (const row of JSON.parse(String(init.body))) rows.set(row.id, row);
		else if (init?.method === 'DELETE') rows.delete(id);
		else if (!id) return Response.json([...rows.values()]);
		else return rows.has(id) ? Response.json(rows.get(id)) : new Response(null, { status: 404 });
		return new Response(null, { status: 200 });
	});
});

it('guarda una fila por día, donde la leen todos', async () => {
	expect(await run(config, 'k', { now: at('2026-12-29T13:05:00Z') })).toBe('saved');
	expect(rows.get('2026-12-29')).toMatchObject({ realmId: 'rlm-public', at: Date.UTC(2026, 11, 29, 13), rates: { EUR: 0.9 } });
});

it('la primera vez declara la tabla, solo esa, y espera a que esté', async () => {
	unknown = 3;
	expect(await run(config, 'k', { now: at('2026-12-29T13:05:00Z'), wait: 0 })).toBe('saved');
	expect(declared).toEqual([{ schema: { rates: 'id' } }]);
	unknown = 99;
	await expect(run(config, 'k', { now: at('2026-12-29T14:05:00Z'), wait: 0 })).rejects.toThrow('422');
	expect(asked).toBe(1);
});

it('en un mes de 31 días no pasa de 744, aunque la llamen cada minuto', async () => {
	for (let minute = 0; minute < 31 * 24 * 60; minute += 7) await run(config, 'k', { now: new Date(Date.UTC(2027, 0, 1, 0, minute)) });
	expect(asked).toBe(744);
});

it('si el servicio falla, no insiste hasta la hora siguiente ni pierde lo que había', async () => {
	await run(config, 'k', { now: at('2026-12-29T13:05:00Z') });
	answer = () => new Response(null, { status: 500 });
	await expect(run(config, 'k', { now: at('2026-12-29T14:05:00Z') })).rejects.toThrow('500');
	expect(await run(config, 'k', { now: at('2026-12-29T14:06:00Z') })).toBe('already');
	answer = () => Response.json({ timestamp: 1, rates: {} });
	await expect(run(config, 'k', { now: at('2026-12-29T15:05:00Z') })).rejects.toThrow('rara');
	expect(asked).toBe(3);
	expect(rows.get('2026-12-29')).toMatchObject({ rates: { EUR: 0.9 } });
});

it('respeta el tope y empieza de cero cada mes', async () => {
	for (const hour of ['01', '02', '03']) await run(config, 'k', { now: at(`2026-12-29T${hour}:00:00Z`), max: 2 });
	expect(asked).toBe(2);
	expect(await run(config, 'k', { now: at('2026-12-29T04:00:00Z'), max: 2 })).toBe('limit');
	expect(await run(config, 'k', { now: at('2027-01-01T00:00:00Z'), max: 2 })).toBe('saved');
});

it('borra los cambios de hace más de un año, y no la cuenta', async () => {
	rows.set('2025-01-01', { id: '2025-01-01' });
	rows.set('2026-06-01', { id: '2026-06-01' });
	await run(config, 'k', { now: at('2026-12-29T13:05:00Z') });
	expect([...rows.keys()].sort()).toEqual(['2026-06-01', '2026-12-29', 'calls']);
});

it('solo la lanza quien tiene el secreto, y sin clave no hace nada', async () => {
	const env = { VITE_DEXIE_CLOUD_URL: config.url, DEXIE_CLOUD_CLIENT_ID: 'i', DEXIE_CLOUD_CLIENT_SECRET: 's', CRON_SECRET: 'c', OPENEXCHANGERATES_APP_ID: 'k' };
	const call = (authorization: string) => new Request('https://x/api/rates', { headers: { authorization } });
	expect((await respond(call('Bearer no'), env)).status).toBe(401);
	expect((await respond(call('Bearer c'), { ...env, OPENEXCHANGERATES_APP_ID: '' })).status).toBe(503);
	expect(asked).toBe(0);
	expect((await respond(call('Bearer c'), env)).status).toBe(200);
});
