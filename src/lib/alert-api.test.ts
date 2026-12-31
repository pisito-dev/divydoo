import { beforeEach, expect, it, vi } from 'vitest';
import { alert, watchJobs } from '../../api/_alert.js';
import { attempt } from '../../api/_http.js';
import { MANY_INVITES, watchInvites } from '../../api/_invites.js';

const sent = vi.hoisted(() => [] as { to: string; subject: string; text: string }[]);
vi.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: async (mail: (typeof sent)[number]) => sent.push(mail) }) }));

const env = { VITE_DEXIE_CLOUD_URL: 'https://db.test', DEXIE_CLOUD_CLIENT_ID: 'i', DEXIE_CLOUD_CLIENT_SECRET: 's', SMTP_USER: 'u@x.com', SMTP_PASSWORD: 'p', ALERT_EMAIL: 'a@x.com' };
const config = { url: 'https://db.test', id: 'i', secret: 's' };
const at = (text: string) => new Date(text);
const mail = { subject: 's', text: 't' };
let health: Record<string, any> | undefined;
let down: boolean;
let writes: number;

beforeEach(() => {
	sent.length = 0;
	health = undefined;
	down = false;
	writes = 0;
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		if (down) return new Response(null, { status: 500 });
		if (url.endsWith('/token')) return Response.json({ accessToken: 't' });
		if (init?.method !== 'POST') return health ? Response.json(health) : new Response(null, { status: 404 });
		[health] = JSON.parse(String(init.body));
		writes++;
		return new Response(null, { status: 200 });
	});
});

it('manda un correo al día por cada cosa', async () => {
	for (const time of ['2026-12-31T01:00:00Z', '2026-12-31T23:00:00Z', '2027-01-01T00:00:00Z']) await alert('repeat', mail, env, at(time));
	await alert('rates', mail, env, at('2027-01-01T00:00:00Z'));
	expect(sent).toHaveLength(3);
	expect(sent[0].to).toBe('a@x.com');
});

it('sin base de datos, solo a una hora', async () => {
	down = true;
	for (let hour = 0; hour < 24; hour++) await alert('repeat', mail, env, new Date(Date.UTC(2026, 11, 31, hour)));
	expect(sent).toHaveLength(1);
});

it('sin configurar no hace nada', async () => {
	await alert('repeat', mail, { ...env, ALERT_EMAIL: '' });
	await watchJobs('repeat', config, { ...env, SMTP_PASSWORD: undefined });
	expect(sent).toHaveLength(0);
	expect(writes).toBe(0);
});

it('una tarea avisa de que la otra se ha parado, y no antes', async () => {
	await watchJobs('rates', config, env, at('2026-12-30T00:05:00Z'));
	for (let hour = 0; hour < 48; hour++) {
		await watchJobs('repeat', config, env, new Date(Date.UTC(2026, 11, 30, hour)));
		if (hour === 12) expect(sent).toHaveLength(0);
	}
	expect(sent.map((m) => m.subject)).toEqual(Array(2).fill('Divydoo: se ha parado el cambio de moneda'));
	expect(writes).toBeLessThan(15); // no a cada hora: esa fila llega a todos los móviles
});

it('con las dos en marcha no dice nada', async () => {
	for (let hour = 0; hour < 72; hour++) {
		await watchJobs('repeat', config, env, new Date(Date.UTC(2026, 11, 30, hour)));
		await watchJobs('rates', config, env, new Date(Date.UTC(2026, 11, 30, hour, 5)));
	}
	expect(sent).toHaveLength(0);
});

it('lo que falla llega sin datos de nadie, y la respuesta es la misma', async () => {
	expect((await attempt('invite', () => Promise.reject(new Error('Cena con Ana')), env)).status).toBe(502);
	expect(sent[0].subject).toBe('Divydoo: ha fallado invite');
	expect(JSON.stringify(sent)).not.toContain('Ana');
});

const invitation = (id: string, more = {}) => ({ type: 'upsert', table: 'members', value: { id, invite: true, email: 'leo@x.com', owner: 'pesado@x.com', ...more } });

it('avisa una vez si salen demasiadas invitaciones, y quién manda la última', async () => {
	const now = at('2026-12-31T10:00:00Z');
	for (let i = 0; i < MANY_INVITES; i++) await watchInvites([invitation(`m${i}`), invitation(`m${i}`)], config, env, now);
	expect(sent).toHaveLength(0);
	for (let i = 0; i < 5; i++) await watchInvites([invitation(`n${i}`)], config, env, now);
	expect(sent).toHaveLength(1);
	expect(sent[0].text).toContain('pesado@x.com');
	expect(JSON.stringify(health)).not.toContain('@'); // esa fila les llega a todos los móviles
	await watchInvites([invitation('otro')], config, env, at('2027-01-01T10:00:00Z'));
	expect(health?.invites.sent).toHaveLength(1);
});

it('no cuenta lo que no es una invitación nueva', async () => {
	const now = at('2026-12-31T10:00:00Z');
	const old = { invited: '2026-12-01T10:00:00Z' };
	const others = [invitation('a', { accepted: '2026-12-31' }), invitation('b', old), invitation('c', { invite: false }), { type: 'delete', table: 'members' }, { ...invitation('d'), table: 'people' }];
	await watchInvites(others, config, env, now);
	expect(writes).toBe(0);
});
