import { beforeEach, expect, it, vi } from 'vitest';
import { respond } from '../../api/notify.js';
import { repeatId } from './repeat.js';

type Row = Record<string, any>;
const env = { VITE_DEXIE_CLOUD_URL: 'https://n.dexie.cloud', DEXIE_CLOUD_CLIENT_ID: 'id', DEXIE_CLOUD_CLIENT_SECRET: 's', DEXIE_WEBHOOK_SECRET: 'clave', VITE_VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q' };
let tables: Record<string, Row[]>;
let sent: { to: string; body: string; title: string; url: string }[];
let outcome: 'sent' | 'gone' | 'failed';

const realmId = 'rlm~piso';
const device = (who: string, more: Row = {}) => ({ id: `d-${who}`, realmId: `${who}@x.com`, endpoint: `https://fcm.googleapis.com/${who}`, keys: {}, language: 'es', ...more });
const expense = (more: Row = {}): Row => ({ id: 'e1', groupId: 'piso', realmId, title: 'Cena', paidBy: 'ana', splits: { ana: 1500, bea: 1500, leo: 0 }, date: '2026-12-30', owner: 'ana@x.com', ...more });
const upsert = (value: Row, table = 'expenses') => ({ type: 'upsert', table, realmId: value.realmId, key: value.id, value });
const call = (changes: unknown, secret = 'clave') =>
	respond(new Request('https://x/api/notify', { method: 'POST', headers: { 'X-DexieCloud-Token': secret }, body: JSON.stringify({ changes }) }), env, async (to: Row, notice) => {
		sent.push({ to: to.id, title: notice.title, body: notice.body.replace(/\u00a0/g, ' '), url: notice.url });
		return outcome;
	});

beforeEach(() => {
	sent = [];
	outcome = 'sent';
	const people = ['ana', 'bea', 'leo'];
	tables = {
		groups: [{ id: 'piso', name: 'Piso', currency: 'EUR', realmId }],
		members: people.map((who) => ({ id: who, realmId, userId: `${who}@x.com`, email: `${who}@x.com` })),
		people: people.map((who) => ({ id: who, realmId, groupId: 'piso', name: who[0].toUpperCase() + who.slice(1), email: `${who}@x.com` })),
		devices: people.map((who) => device(who))
	};
	vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
		const { pathname, searchParams } = new URL(url);
		if (pathname === '/token') return new Response(JSON.stringify({ accessToken: 't' }));
		const [, , table, id] = pathname.split('/').map(decodeURIComponent);
		if (init.method === 'DELETE') {
			tables[table] = tables[table].filter((row) => row.id !== id);
			return new Response();
		}
		const rows = tables[table].filter((row) => (id ? row.id === id : row.realmId === searchParams.get('realmId')));
		return id && !rows.length ? new Response('', { status: 404 }) : new Response(JSON.stringify(id ? rows[0] : rows));
	});
});

it('avisa a quien tiene parte, menos a quien lo ha apuntado', async () => {
	expect((await call([upsert(expense())])).status).toBe(200);
	expect(sent).toEqual([{ to: 'd-bea', title: 'Grupo Piso', body: 'Ana ha pagado 30,00 € de Cena\nTu parte es de 15,00 €', url: '/groups/piso/expenses/e1' }]);
});

it('no avisa de lo que el servidor ha vuelto a guardar', async () => {
	await call([upsert(expense({ resaved: true })), upsert({ ...expense(), id: 'p1', from: 'ana', to: 'bea', amount: 100, resaved: true }, 'payments')]);
	expect(sent).toEqual([]);
});

it('cada dispositivo, en su idioma', async () => {
	tables.devices = [device('bea', { language: 'en' }), device('bea', { id: 'otro', endpoint: 'https://fcm.googleapis.com/otro', language: 'ca' })];
	await call([upsert(expense())]);
	expect(sent.map((s) => s.body)).toEqual(['Ana paid €30.00 for Cena\nYour share is €15.00', 'Ana ha pagat 30,00 € per Cena\nLa teva part és de 15,00 €']);
});

it('silenciar un grupo en un dispositivo vale para todos los de esa persona, y para nadie más', async () => {
	tables.devices.push(device('bea', { id: 'mac', endpoint: 'https://fcm.googleapis.com/mac', muted: ['piso'] }));
	await call([upsert(expense({ splits: { bea: 1500, leo: 1500 } }))]);
	expect(sent.map((s) => s.to)).toEqual(['d-leo']);
});

it('un dispositivo guardado dos veces recibe un solo aviso', async () => {
	tables.devices.push(device('bea', { id: 'repetido' }));
	await call([upsert(expense())]);
	expect(sent).toHaveLength(1);
});

it('ni quien está dos veces en el grupo ni un gasto que llega dos veces dan avisos de más', async () => {
	tables.members.push({ ...tables.members[1], id: 'bea-2' });
	await call([upsert(expense())]);
	expect(sent).toHaveLength(1);
	await call([upsert(expense()), upsert(expense({ title: 'Cena buena' }))]);
	expect(sent.slice(1).map((s) => s.body)).toEqual(['Ana ha pagado 30,00 € de Cena buena\nTu parte es de 15,00 €']);
});

it('no repite «grupo» si ya está en el nombre', async () => {
	tables.groups[0].name = 'Grupo de cenas';
	await call([upsert(expense())]);
	expect(sent[0].title).toBe('Grupo de cenas');
});

it('no avisa de lo editado, de lo no compartido, de un grupo archivado ni de uno silenciado', async () => {
	await call([{ type: 'update', table: 'expenses', realmId, key: 'e1', updates: { title: 'x' } }, upsert(expense({ realmId: 'ana@x.com' }))]);
	tables.devices[1].muted = ['piso'];
	await call([upsert(expense())]);
	tables.devices[1].muted = [];
	tables.groups[0].archivedAt = 1;
	await call([upsert(expense())]);
	expect(sent).toEqual([]);
});

it('de un gasto que se repite se entera también quien lo creó', async () => {
	await call([upsert(expense({ series: 's', id: repeatId('s', '2026-12-30'), title: 'Luz' }))]);
	expect(sent.map((s) => [s.to, s.body])).toEqual([['d-ana', 'Se ha apuntado Luz de 30,00 €\nTu parte es de 15,00 €'], ['d-bea', 'Se ha apuntado Luz de 30,00 €\nTu parte es de 15,00 €']]);
});

it('de un pago, solo la otra persona', async () => {
	const payment = { id: 'p', groupId: 'piso', realmId, from: 'ana', to: 'bea', amount: 500, owner: 'ana@x.com' };
	await call([upsert(payment, 'payments')]);
	await call([upsert({ ...payment, owner: 'bea@x.com' }, 'payments')]);
	expect(sent.map((s) => [s.to, s.body])).toEqual([['d-bea', 'Ana te ha pagado 5,00 €'], ['d-ana', 'Bea ha apuntado tu pago de 5,00 €']]);
});

it('dice quién ha pagado, aunque lo haya apuntado otra persona', async () => {
	await call([upsert(expense({ owner: 'leo@x.com', splits: { ana: 1500, bea: 1500 } }))]);
	expect(sent.map((s) => [s.to, s.body])).toEqual([['d-ana', 'Leo ha apuntado que pagaste 30,00 € de Cena'], ['d-bea', 'Ana ha pagado 30,00 € de Cena\nTu parte es de 15,00 €']]);
});

it('muchos de golpe salen en uno solo', async () => {
	await call(['1', '2', '3', '4'].map((id) => upsert(expense({ id }))));
	expect(sent).toEqual([{ to: 'd-bea', title: 'Grupo Piso', body: '4 gastos nuevos', url: '/groups/piso' }]);
});

it('olvida el dispositivo que ya no existe, y no llama a direcciones que no son de avisos', async () => {
	outcome = 'gone';
	tables.devices.push(device('bea', { id: 'raro', endpoint: 'https://fcm.googleapis.com.malo.com/x' }));
	await call([upsert(expense())]);
	expect(sent.map((s) => s.to)).toEqual(['d-bea']);
	expect(tables.devices.map((d) => d.id)).toEqual(['d-ana', 'd-leo', 'raro']);
});

it('sin la clave no hace nada', async () => {
	expect((await call([upsert(expense())], 'otra')).status).toBe(401);
	expect((await call('x')).status).toBe(400);
	expect(sent).toEqual([]);
});
