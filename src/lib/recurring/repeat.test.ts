import { describe, expect, it, vi } from 'vitest';
import { plan as changes, respond, run, todayIn } from '../../../api/repeat.js';
import { firstDate, missingDates, nextDate, sameMoney, splitAmong, stoppedBy, type Rule } from './repeat.js';

/** Everything that would be saved, together. */
function plan(data: Parameters<typeof changes>[0], today: string | ((zone?: string) => string)) {
	const all = changes(data, typeof today === 'string' ? () => today : today);
	return { rows: all.flatMap((c) => c.rows), added: all.reduce((sum, c) => sum + c.added, 0) };
}

const rule = (every: number, unit: Rule['unit'], day = 1): Rule => ({ every, unit, day });

it.each([
	['every 10 days', rule(10, 'day'), '2026-12-29', '2027-01-08'],
	['every month, on the 1st', rule(1, 'month', 1), '2026-12-29', '2027-01-01'],
	['one per month, even if the day is close', rule(1, 'month', 5), '2026-12-01', '2027-01-05'],
	['every 2 months', rule(2, 'month', 15), '2026-12-15', '2027-02-15'],
	['the 31st, in a short month', rule(1, 'month', 31), '2027-01-31', '2027-02-28'],
	['and then back to the 31st', rule(1, 'month', 31), '2027-02-28', '2027-03-31'],
	['every 2 weeks, on Friday', rule(2, 'week', 5), '2026-12-25', '2027-01-08'],
	['from Sunday to Monday', rule(1, 'week', 1), '2026-12-27', '2026-12-28'],
	['every year, from a 29 February', rule(1, 'year', 29), '2028-02-29', '2029-02-28']
])('%s', (_, r, from, to) => expect(nextDate(r, from)).toBe(to));

it('if the expense is old, the next one is the first after today', () => {
	expect(firstDate(rule(1, 'month', 10), '2026-09-10', '2026-12-29')).toBe('2027-01-10');
	expect(firstDate(rule(1, 'day'), '2026-12-28', '2026-12-29')).toBe('2026-12-30');
});

it("counts the ones missing up to today, today's included", () => {
	expect(missingDates(rule(1, 'day'), '2026-12-26', '2026-12-29')).toEqual(['2026-12-27', '2026-12-28', '2026-12-29']);
	expect(missingDates(rule(1, 'month', 1), '2026-12-01', '2026-12-29')).toEqual([]);
	expect(missingDates(rule(1, 'day'), '2020-01-01', '2026-12-29')).toEqual([]);
});

it.each([rule(3, 'day'), rule(2, 'week', 5), rule(1, 'month', 31)])("with a remote date it doesn't get stuck or lose its rhythm: %o", (r) => {
	let slow = nextDate(r, '2001-03-07');
	while (slow <= '2026-12-29') slow = nextDate(r, slow);
	expect(firstDate(r, '2001-03-07', '2026-12-29')).toBe(slow);
	const start = performance.now();
	firstDate(r, '0002-01-01', '2026-12-29');
	expect(performance.now() - start).toBeLessThan(500);
});

const netflix = (extra: object = {}) => ({
	id: 'n',
	groupId: 'g',
	realmId: 'rlm~g',
	owner: 'ana@x.com',
	title: 'Netflix',
	date: '2026-12-01',
	createdAt: 1,
	paidBy: 'a',
	splitMode: 'equal',
	splits: { a: 501, b: 500 },
	series: 's',
	repeat: { every: 1, unit: 'month', day: 1, next: '2027-01-01' },
	...extra
});
const world = (expenses: object[], extra: object = {}) => ({
	groups: [{ id: 'g', realmId: 'rlm~g' }],
	people: [
		{ id: 'a', groupId: 'g', email: 'ana@x.com' },
		{ id: 'b', groupId: 'g', email: '' }
	],
	members: [{ realmId: 'rlm~g', email: 'ana@x.com' }],
	expenses,
	...extra
});
/** What's left in the database after a night. */
function night(data: ReturnType<typeof world>, today: string) {
	const { rows, added } = plan(data, today);
	const byId = new Map(data.expenses.map((e: any) => [e.id, e]));
	for (const row of rows) byId.set(row.id, row);
	return { added, data: { ...data, expenses: [...byId.values()] }, all: [...byId.values()] as any[] };
}

it('does nothing ahead of time', () => {
	expect(plan(world([netflix(), netflix({ id: 'x', repeat: null })]), '2026-12-31')).toEqual({ rows: [], added: 0 });
});

it('adds the next one and hands it the repetition', () => {
	const { all, added } = night(world([netflix()]), '2027-01-01');
	expect(added).toBe(1);
	expect(all.find((e) => e.id === 'n').repeat).toBeNull();
	expect(all.find((e) => e.id === 's-2027-01-01')).toMatchObject({
		title: 'Netflix',
		date: '2027-01-01',
		groupId: 'g',
		realmId: 'rlm~g',
		series: 's',
		// The leftover cent goes to the other person, and the total doesn't change.
		splits: { a: 500, b: 501 },
		repeat: { every: 1, unit: 'month', day: 1, next: '2027-02-01' }
	});
});

it('if it failed several nights, it adds what is missing, and repeating the call duplicates nothing', () => {
	const first = night(world([netflix()]), '2027-03-10');
	expect(first.all.map((e) => e.date).sort()).toEqual(['2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01']);
	expect(first.all.filter((e) => e.repeat).map((e) => e.date)).toEqual(['2027-03-01']);
	expect(night(first.data, '2027-03-10').added).toBe(0);
});

it('if the new one was saved but not the previous one, or an offline phone revived it, it fixes itself', () => {
	const { data } = night(world([netflix()]), '2027-01-01');
	const broken = { ...data, expenses: data.expenses.map((e: any) => (e.id === 'n' ? netflix() : e)) };
	const fixed = night(broken, '2027-01-02');
	expect(fixed.added).toBe(0);
	expect(fixed.all.filter((e) => e.repeat).map((e) => e.id)).toEqual(['s-2027-01-01']);
});

it('in an archived group it skips the dates without adding anything', () => {
	const archived = world([netflix()], { groups: [{ id: 'g', realmId: 'rlm~g', archivedAt: 5 }] });
	const { all, added } = night(archived, '2027-03-10');
	expect(added).toBe(0);
	expect(all[0].repeat.next).toBe('2027-04-01');
});

const trio = (extra: object) => netflix({ splits: { a: 501, b: 500, c: 500 }, ...extra });
const threePeople = (b: object) => ({
	people: [{ id: 'a', groupId: 'g', email: 'ana@x.com' }, { id: 'b', groupId: 'g', ...b }, { id: 'c', groupId: 'g' }]
});

it.each([
	['someone was removed', { leftAt: 5 }],
	['someone left on their own', { email: 'bea@x.com' }]
])('if %s, it goes on among those who stay', (_, b) => {
	const { all, added } = night(world([trio({})], threePeople(b)), '2027-02-01');
	expect(added).toBe(2);
	const next = all.filter((e) => e.id !== 'n').map((e) => e.splits);
	expect(next.map((splits) => Object.keys(splits).sort())).toEqual([['a', 'c'], ['a', 'c']]);
	expect(next.every((splits) => splits.a + splits.c === 1501)).toBe(true);
	// The one already added isn't touched.
	expect(all.find((e) => e.id === 'n').splits).toEqual({ a: 501, b: 500, c: 500 });
});

it('when splitting among those who stay, the way it was split is respected', () => {
	const stays = (id: string) => id !== 'b';
	expect(splitAmong({ splitMode: 'shares', splits: { a: 600, b: 300, c: 300 }, shares: { a: 2, b: 1, c: 1 } }, stays)).toEqual({
		splits: { a: 800, c: 400 },
		shares: { a: 2, c: 1 }
	});
	expect(splitAmong({ splitMode: 'exact', splits: { a: 700, b: 200, c: 100 } }, stays)).toEqual({ splits: { a: 875, c: 125 } });
	expect(splitAmong({ splitMode: 'equal', splits: { b: 100 } }, stays)).toBeNull();
});

it('if whoever was paying leaves, it waits for someone else to be picked', () => {
	const gone = world([trio({ paidBy: 'b' })], threePeople({ leftAt: 5 }));
	expect(plan(gone, '2027-02-01')).toEqual({ rows: [], added: 0 });
	const fixed = night({ ...gone, expenses: [trio({ paidBy: 'b', repeat: { every: 1, unit: 'month', day: 1, next: '2027-01-01', then: { paidBy: 'c' } } })] }, '2027-02-01');
	expect(fixed.added).toBe(2);
	// Who paid the earlier one doesn't change: it would throw off the balances.
	expect(fixed.all.sort((x, y) => x.date.localeCompare(y.date)).map((e) => e.paidBy)).toEqual(['b', 'c', 'c']);
	expect(fixed.all.at(-1).repeat).toEqual({ every: 1, unit: 'month', day: 1, next: '2027-03-01' });
});

it('if only the payer is left, it waits without piling up, and goes on if they come back', () => {
	const people = (leftAt: number) => ({ people: [{ id: 'a', groupId: 'g', email: 'ana@x.com' }, { id: 'b', groupId: 'g', leftAt }] });
	for (const splits of [{ a: 501, b: 500 }, { b: 700 }]) {
		const { all, added, data } = night(world([netflix({ splits })], people(5)), '2027-03-10');
		// The repetition isn't deleted: the app shows it in the list.
		expect([added, all[0].repeat.next, stoppedBy(all[0], (id) => id !== 'b')]).toEqual([0, '2027-04-01', 'alone']);
		expect(night({ ...data, ...people(0) } as typeof data, '2027-04-01').added).toBe(1);
	}
	// One that was already theirs alone stays the same.
	expect(night(world([netflix({ splits: { a: 700 } })]), '2027-01-01').added).toBe(1);
});

it("doesn't stop if the next one falls on its own date", () => {
	const self = netflix({ id: 's-2027-01-01', date: '2027-01-01' });
	const first = night(world([self]), '2027-01-01');
	expect([first.added, first.all[0].repeat.next]).toEqual([0, '2027-02-01']);
	expect(night(first.data, '2027-02-01').added).toBe(1);
});

it("changes for the following ones don't touch the existing one, and apply once", () => {
	const then = { splits: { a: 400, b: 601 }, splitMode: 'exact', paidBy: 'b', id: 'x', groupId: 'otro', realmId: 'rlm~otro', title: 'otro' };
	const { all } = night(world([netflix({ repeat: { every: 1, unit: 'month', day: 1, next: '2027-01-01', then } })]), '2027-02-01');
	expect(all.find((e) => e.id === 'n')).toMatchObject({ splits: { a: 501, b: 500 }, paidBy: 'a', splitMode: 'equal' });
	const next = all.filter((e) => e.id !== 'n');
	expect(next).toHaveLength(2);
	// It doesn't trust the rest: with someone else's id or group it could write where it shouldn't.
	for (const e of next) expect(e).toMatchObject({ splits: { a: 400, b: 601 }, paidBy: 'b', splitMode: 'exact', groupId: 'g', realmId: 'rlm~g', title: 'Netflix' });
	expect(next.find((e) => e.repeat).repeat).toEqual({ every: 1, unit: 'month', day: 1, next: '2027-03-01' });
});

it('knows whether it is paid the same way, ignoring who gets the cent', () => {
	const m = (splits: Record<string, number>, extra = {}) => ({ paidBy: 'a', splitMode: 'equal' as const, splits, ...extra });
	expect(sameMoney(m({ a: 501, b: 500 }), m({ a: 500, b: 501 }))).toBe(true);
	expect(sameMoney(m({ a: 501, b: 500 }), m({ a: 502, b: 500 }))).toBe(false);
	expect(sameMoney(m({ a: 500, b: 500 }), m({ a: 500, c: 500 }))).toBe(false);
	expect(sameMoney(m({ a: 500, b: 500 }), m({ a: 500, b: 500 }, { paidBy: 'b' }))).toBe(false);
	const exact = { splitMode: 'exact' as const };
	expect(sameMoney(m({ a: 501, b: 500 }, exact), m({ a: 500, b: 501 }, exact))).toBe(false);
});

it("a malformed row doesn't break the others or get stuck in a loop", () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	const bad = [
		netflix({ id: '1', repeat: { every: 0, unit: 'day', day: 1, next: '2026-01-01' } }),
		netflix({ id: '2', series: '2', repeat: { every: 1, unit: 'month', day: 1, next: '2026-99-99' } }),
		netflix({ id: '3', series: '3', splits: undefined }),
		netflix({ id: '4', series: '4', realmId: 'rlm~otro' })
	];
	const many = netflix({ id: '5', series: '5', repeat: { every: 1, unit: 'day', day: 1, next: '2000-01-01' } });
	const { rows, added } = plan(world([...bad, many, netflix()]), '2027-01-01');
	expect(added).toBe(61);
	expect(rows.some((r) => r.id === 's-2027-01-01')).toBe(true);
	log.mockRestore();
});

it('only answers whoever brings the secret', async () => {
	const env = { VITE_DEXIE_CLOUD_URL: 'https://db', DEXIE_CLOUD_CLIENT_ID: 'i', DEXIE_CLOUD_CLIENT_SECRET: 's' };
	const ask = (secret: string, e: object) => respond(new Request('https://d', { headers: { authorization: secret } }), e as typeof env);
	const calls = vi.fn(async (url: string) => (url.endsWith('/token') ? Response.json({ accessToken: 't' }) : Response.json([])));
	vi.stubGlobal('fetch', calls);
	expect((await ask('Bearer undefined', env)).status).toBe(503);
	expect((await ask('Bearer otro', { ...env, CRON_SECRET: 'x' })).status).toBe(401);
	expect(calls).not.toHaveBeenCalled();
	const ok = await ask('Bearer x', { ...env, CRON_SECRET: 'x' });
	expect([ok.status, await ok.json()]).toEqual([200, { added: 0 }]);
	vi.unstubAllGlobals();
});

it('changes made offline for the following ones go to the one carrying the repetition', () => {
	const then = { splits: { a: 700, b: 700 } };
	const old = netflix({ repeat: { ...netflix().repeat, then } });
	const heir = netflix({ id: 's-2027-01-01', date: '2027-01-01', repeat: { ...netflix().repeat, next: '2027-02-01' } });
	const { rows, added } = plan(world([old, heir]), '2027-01-15');
	expect(added).toBe(0);
	expect(rows.map((r) => [r.id, r.repeat?.then ?? null])).toEqual([[heir.id, then], [old.id, null]]);
	expect(rows[1].repeat).toBeNull();
});

it('if how often is changed offline once the next one was added, only one goes on repeating', () => {
	const weekly = { every: 1, unit: 'week', day: 5 };
	const old = netflix({ repeat: { ...weekly, next: '2027-01-08' } });
	const heir = netflix({ id: 's-2027-01-01', date: '2027-01-01', repeat: { ...netflix().repeat, next: '2027-02-01' } });
	const { data, added, all } = night(world([old, heir]), '2027-01-03');
	expect(added).toBe(0);
	expect(all.filter((e) => e.repeat).map((e) => [e.id, e.repeat])).toEqual([[heir.id, { ...weekly, next: '2027-01-08' }]]);
	expect(night(data, '2027-01-08').added).toBe(1);
});

describe('a change for the following ones that arrives once some were added', () => {
	const money = (part: number, extra: object = {}) => ({ paidBy: 'a', splitMode: 'equal' as const, splits: { a: part, b: part }, ...extra });
	const first = netflix(money(400));
	const change = { was: [money(400)], now: money(425) };
	/** January and February were added before it arrives. */
	const after = night(world([first]), '2027-02-01').data;
	const late = (extra: object, others: (e: any) => object = () => ({})) =>
		night({ ...after, expenses: after.expenses.map((e: any) => ({ ...e, ...(e.id === 'n' ? extra : others(e)) })) }, '2027-02-01');
	const later = ({ data }: ReturnType<typeof night>) => night(data, '2027-04-01').all.map((e) => [e.date, e.splits.a + e.splits.b, Boolean(e.repeat)]).sort();

	it('"this one and the following" also changes the ones already there', () => {
		const result = late({ ...money(425), forNext: change });
		expect(result.added).toBe(0);
		expect(result.all.some((e) => 'forNext' in e || e.repeat?.then)).toBe(false);
		expect(later(result)).toEqual([['2026-12-01', 850, false], ['2027-01-01', 850, false], ['2027-02-01', 850, false], ['2027-03-01', 850, false], ['2027-04-01', 850, true]]);
	});
	it('"only the following" leaves this one as it was', () => {
		const result = late({ repeat: { ...first.repeat, then: money(425) }, forNext: change });
		expect(later(result).map(([, total]) => total)).toEqual([800, 850, 850, 850, 850]);
		expect(result.all.filter((e) => e.repeat)).toHaveLength(1);
	});
	it('if it stops repeating, no more are added and none is deleted', () => {
		const result = late({ repeat: null, forNext: { stop: true } });
		expect(later(result)).toEqual([['2026-12-01', 800, false], ['2027-01-01', 800, false], ['2027-02-01', 800, false]]);
	});
	it("one that somebody touched isn't changed, but the later ones are", () => {
		const result = late({ ...money(425), forNext: change }, (e) => (e.repeat ? { ...money(300), repeat: { ...e.repeat, then: money(400) } } : {}));
		expect(later(result).map(([, total]) => total)).toEqual([850, 850, 600, 850, 850]);
	});
	it('if someone changed the following ones on the last one, theirs stays', () => {
		const result = late({ ...money(425), forNext: change }, (e) => (e.repeat ? money(300) : {}));
		expect(later(result).map(([, total]) => total)).toEqual([850, 850, 600, 600, 600]);
	});
	it('with two changes in a row the last one counts', () => {
		const result = late({ ...money(450), forNext: { was: [money(400), money(425)], now: money(450) } });
		expect(later(result).map(([, total]) => total)).toEqual([900, 900, 900, 900, 900]);
	});
	it("if it arrives in time, nothing else is needed and it isn't inherited", () => {
		const { all } = night(world([{ ...first, ...money(425), forNext: change }]), '2027-01-01');
		expect(all.map((e) => [e.splits.a, 'forNext' in e])).toEqual([[425, false], [425, false]]);
	});
	it('something that makes no sense changes nothing', () => {
		expect(later(late({ forNext: { was: 'x', now: { splits: { a: 'mucho' } } } })).map(([, total]) => total)).toEqual([800, 800, 800, 800, 800]);
	});
});

it("if someone touches the expense meanwhile, it isn't overwritten", async () => {
	const config = { url: 'https://db', id: 'i', secret: 's' };
	const tables: Record<string, any[]> = world([netflix(), netflix({ id: 'm', series: 'm' }), netflix({ id: 'z', series: 'z' })]);
	let read = false;
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		const [, table, id] = url.split('/').slice(3).map(decodeURIComponent);
		if (url.endsWith('/token')) return Response.json({ accessToken: 't' });
		if (init?.method === 'POST') {
			for (const row of JSON.parse(String(init.body))) tables[table] = [...tables[table].filter((r) => r.id !== row.id), row];
			return Response.json({});
		}
		if (!id) return Response.json(tables[table]);
		// Right after reading everything: one has its amount changed and another is deleted.
		if (!read) tables.expenses = tables.expenses.filter((e) => e.id !== 'z').map((e) => (e.id === 'm' ? { ...e, splits: { a: 1, b: 1 } } : e));
		read = true;
		const row = tables[table].find((r) => r.id === id);
		return row ? Response.json(Object.fromEntries(Object.entries(row).reverse())) : new Response('', { status: 404 });
	});
	expect(await run(config, '2027-01-01')).toBe(1);
	expect(tables.expenses.map((e) => e.id).sort()).toEqual(['m', 'n', 's-2027-01-01']);
	// Next time, the one that changed comes out with the new values.
	expect(await run(config, '2027-01-01')).toBe(1);
	expect(tables.expenses.find((e) => e.id === 'm-2027-01-01').splits).toEqual({ a: 1, b: 1 });
	// Only the new one is announced, also when it's its turn to give way to the next.
	const marks = () => Object.fromEntries(tables.expenses.filter((e) => e.id === 'n' || e.series === 's').map((e) => [e.id, Boolean(e.resaved)]));
	expect(marks()).toEqual({ n: true, 's-2027-01-01': false });
	await run(config, '2027-02-01');
	expect(marks()).toEqual({ n: true, 's-2027-01-01': true, 's-2027-02-01': false });
	vi.unstubAllGlobals();
});

it('the day starts in the time zone of whoever set it', () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	const added = (zone?: string) => plan(world([netflix({ repeat: { every: 1, unit: 'month', day: 1, next: '2027-01-01', ...(zone ? { zone } : {}) } })]), todayIn).added;
	const at = (time: string) => {
		vi.setSystemTime(new Date(time));
		return { tokyo: added('Asia/Tokyo'), madrid: added('Europe/Madrid'), old: added(), bad: added('Marte/Olimpo'), york: added('America/New_York') };
	};
	expect(at('2026-12-31T14:50Z')).toEqual({ tokyo: 0, madrid: 0, old: 0, bad: 0, york: 0 });
	expect(at('2026-12-31T15:10Z')).toEqual({ tokyo: 1, madrid: 0, old: 0, bad: 0, york: 0 });
	expect(at('2026-12-31T23:10Z')).toEqual({ tokyo: 1, madrid: 1, old: 1, bad: 1, york: 0 });
	expect(at('2027-01-01T05:10Z')).toEqual({ tokyo: 1, madrid: 1, old: 1, bad: 1, york: 1 });
	const zoned = plan(world([netflix({ repeat: { every: 1, unit: 'month', day: 1, next: '2027-01-01', zone: 'Asia/Tokyo' } })]), todayIn);
	expect(zoned.rows.find((e) => e.repeat)!.repeat).toEqual({ every: 1, unit: 'month', day: 1, next: '2027-02-01', zone: 'Asia/Tokyo' });
	vi.useRealTimers();
});
