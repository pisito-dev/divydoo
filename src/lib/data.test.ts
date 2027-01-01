import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { computeBalances, simplifyDebts, totalOf } from './money/balances';
import { today } from './common/dates';
import type { Expense } from './db';
import { forgetInvites } from './people/invite-quota';
import {
	addCategory,
	addDevice,
	mutedGroups,
	muteGroup,
	adoptCategory,
	watchOtherCategories,
	addContact,
	addExpense,
	addPayment,
	addPerson,
	addSeries,
	createGroup,
	db,
	deleteCategory,
	deleteExpense,
	deleteOnlyThis,
	fillSeries,
	includeInRepeats,
	deleteGroup,
	deletePayments,
	cancelInviteCode,
	createInviteCode,
	invite,
	removePerson,
	restorePerson,
	isMe,
	leaveGroup,
	isAdmin,
	setAdmin,
	setArchived,
	setCurrency,
	settleDebts,
	watchGroup,
	watchGroups,
	renameGroup,
	revoke,
	updateExpense,
	updatePayment
} from './data';

it('creates, edits and deletes expenses without a server', async () => {
	const id = await createGroup('Piso', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana, bea] = await db.people.where({ groupId: id }).toArray();
	const input = {
		title: 'Cena',
		paidBy: ana.id,
		splits: { [ana.id]: 500, [bea.id]: 500 },
		splitMode: 'equal' as const,
		date: '2027-01-01'
	};
	await addExpense(group, 'e1', input);
	await updateExpense('e1', { ...input, splits: { [bea.id]: 700 } }, (await db.expenses.get('e1'))!);
	expect(totalOf((await db.expenses.get('e1'))!.splits)).toBe(700);
	await deleteExpense('e1');
	expect(await db.expenses.get('e1')).toBeUndefined();
});

it('when inviting, the group and everything in it move to the same realm', async () => {
	const id = await createGroup('Compartido', 'EUR', 'Ana', ['Bea']);
	const [ana, bea] = await db.people.where({ groupId: id }).sortBy('createdAt');
	await invite((await db.groups.get(id))!, bea, ' Bea@Example.com ');
	const group = (await db.groups.get(id))!;
	expect(group.realmId).toBe(`rlm~${id}`);
	const people = await db.people.where({ groupId: id }).toArray();
	expect(people.every((p) => p.realmId === group.realmId)).toBe(true);
	expect(isMe((await db.people.get(bea.id))!, 'bea@example.com')).toBe(true);
	await expect(invite(group, ana, 'bea@example.com')).rejects.toThrow('Bea');
	const carlaId = await addPerson(group, 'Carla');
	await invite(group, (await db.people.get(carlaId))!, 'carla@example.com');
	expect(await db.members.where({ realmId: group.realmId! }).count()).toBe(3);
	expect(await db.realms.count()).toBe(1);
	// Someone who joins as a guest can't add people to the list.
	const guest = (await db.members.toArray()).find((m) => m.email === 'carla@example.com')!;
	expect(guest.permissions).toEqual({ manage: ['expenses', 'payments', 'categories'] });
	await revoke(group, (await db.people.get(carlaId))!);
	expect(await db.members.where({ realmId: group.realmId! }).count()).toBe(2);
	expect((await db.people.get(carlaId))!.name).toBe('Carla');
});

it('a group is muted on every device', async () => {
	const row = { keys: { p256dh: '', auth: '' }, language: 'es' };
	await addDevice({ ...row, endpoint: 'mac', muted: ['otro'] });
	await addDevice({ ...row, endpoint: 'movil' });
	const muted = async () => Object.fromEntries((await db.devices.toArray()).map((d) => [d.endpoint, d.muted]));
	await muteGroup('piso', true);
	expect(await muted()).toEqual({ mac: ['otro', 'piso'], movil: ['piso'] });
	expect((await mutedGroups()).sort()).toEqual(['otro', 'piso']);
	await muteGroup('piso', false);
	expect(await muted()).toEqual({ mac: ['otro'], movil: [] });
});

it("inviting again doesn't repeat anyone", async () => {
	const id = await createGroup('Otra vez', 'EUR', 'Ana', ['Bea']);
	const bea = async () => (await db.people.where({ groupId: id }).filter((p) => p.name === 'Bea').first())!;
	const again = async () => invite((await db.groups.get(id))!, await bea(), 'bea@example.com');
	const rows = () => db.members.where({ realmId: `rlm~${id}` }).filter((m) => m.email === 'bea@example.com').toArray();
	await again();
	const [first] = await rows();
	await again();
	const [second, ...others] = await rows();
	expect(others).toEqual([]);
	expect(second.id).not.toBe(first.id); // pending: another email goes out
	await db.members.update(second.id!, { accepted: new Date() });
	await again();
	expect((await rows()).map((m) => m.id)).toEqual([second.id]); // joined: stays as is
});

it('deleting a group deletes everything in it and nothing from the others', async () => {
	const keep = await createGroup('Otro', 'EUR', 'Ana', ['Bea']);
	const id = await createGroup('Fuera', 'EUR', 'Ana', ['Bea']);
	const [ana, bea] = await db.people.where({ groupId: id }).sortBy('createdAt');
	const input = { title: '', splitMode: 'equal' as const, date: '2027-01-01', paidBy: ana.id, splits: { [bea.id]: 5 } };
	await addExpense((await db.groups.get(id))!, 'fuera', input);
	await addCategory((await db.groups.get(id))!, { name: 'Yoga', icon: 'dumbbell' });
	await invite((await db.groups.get(id))!, bea, 'bea@example.com');
	expect((await db.categories.where({ groupId: id }).first())!.realmId).toBe(`rlm~${id}`);
	await deleteGroup(id);
	expect(await db.categories.where({ groupId: id }).count()).toBe(0);
	expect(await db.groups.get(id)).toBeUndefined();
	expect(await db.expenses.where({ groupId: id }).count()).toBe(0);
	expect(await db.people.where({ groupId: id }).count()).toBe(0);
	expect(await db.realms.get(`rlm~${id}`)).toBeUndefined();
	expect(await db.people.where({ groupId: keep }).count()).toBe(2);
});

it('contacts are added already invited, without repeating names', async () => {
	const bea = { name: 'Bea', email: 'bea@example.com' };
	const id = await createGroup('Con contactos', 'EUR', 'Ana', ['Carla'], [bea]);
	const group = (await db.groups.get(id))!;
	expect(group.realmId).toBe(`rlm~${id}`);
	await addContact(group, { name: 'carla', email: 'carla@example.com' });
	await addContact(group, { name: 'Dora', email: 'dora@example.com' });
	const people = await db.people.where({ groupId: id }).toArray();
	expect(people.map((p) => p.name).sort()).toEqual(['Ana', 'Bea', 'Carla', 'Dora']);
	expect(people.every((p) => p.realmId === group.realmId)).toBe(true);
	const invited = await db.members.where({ realmId: group.realmId! }).filter((m) => Boolean(m.invite)).toArray();
	expect(invited.map((m) => m.email).sort()).toEqual(['bea@example.com', 'carla@example.com', 'dora@example.com']);
	await expect(addContact(group, bea)).rejects.toThrow('Bea');
	// Someone else with the same name doesn't slip in.
	await expect(addContact(group, { name: 'dora', email: 'otra@example.com' })).rejects.toThrow('ya hay alguien');
	expect(await db.people.where({ groupId: id }).count()).toBe(4);
});

it('a partial payment leaves the rest of the debt, and can be corrected', async () => {
	const id = await createGroup('Pagos', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana, bea] = await db.people.where({ groupId: id }).sortBy('createdAt');
	const spent = [{ paidBy: ana.id, splits: { [bea.id]: 1112 } }];
	const debts = async () =>
		simplifyDebts(computeBalances([ana.id, bea.id], spent, await db.payments.where({ groupId: id }).toArray()));
	const input = { from: bea.id, to: ana.id, amount: 500, date: '2027-01-01' };
	const paymentId = await addPayment(group, input);
	expect(await debts()).toEqual([{ from: bea.id, to: ana.id, amount: 612 }]);
	// Paying too much turns the debt around.
	await updatePayment(paymentId, { ...input, amount: 2000 }, (await db.payments.get(paymentId))!);
	expect(await debts()).toEqual([{ from: ana.id, to: bea.id, amount: 888 }]);
});

it('if two people edit the same thing at once, both changes stay', async () => {
	const id = await createGroup('Dos', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana, bea] = (await db.people.where({ groupId: id }).sortBy('createdAt')).map((p) => p.id);
	const input = { title: 'Luz', category: '', note: '', shares: {}, splitMode: 'equal' as const, date: '2027-01-01', paidBy: ana, splits: { [ana]: 5, [bea]: 5 } };
	await addExpense(group, 'dos', input);
	const before = (await db.expenses.get('dos'))!;
	await updateExpense('dos', { ...input, title: 'Luz de enero', paidBy: bea }, before);
	await updateExpense('dos', { ...input, splits: { [ana]: 10, [bea]: 10 } }, before);
	expect(await db.expenses.get('dos')).toMatchObject({ title: 'Luz de enero', paidBy: bea, splits: { [ana]: 10, [bea]: 10 } });
	const paymentId = await addPayment(group, { from: ana, to: bea, amount: 5, date: '2027-01-01' });
	const paid = (await db.payments.get(paymentId))!;
	await updatePayment(paymentId, { from: bea, to: ana, amount: 5, date: '2027-01-01' }, paid);
	await updatePayment(paymentId, { from: ana, to: bea, amount: 9, date: '2027-01-01' }, paid);
	expect(await db.payments.get(paymentId)).toMatchObject({ from: bea, to: ana, amount: 9 });
	await deleteGroup(id);
});

it('if two people mark the same debt as paid, it is a single payment', async () => {
	const id = await createGroup('Pagado', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana, bea] = (await db.people.where({ groupId: id }).sortBy('createdAt')).map((p) => p.id);
	const debt = { from: bea, to: ana, amount: 500 };
	const [first] = await settleDebts(group, [debt], '2027-01-01');
	const row = await db.payments.get(first);
	await db.payments.delete(first);
	// What the other phone would do, since it doesn't know yet.
	expect(await settleDebts(group, [debt], '2027-01-01')).toEqual([first]);
	expect(await db.payments.get(first)).toMatchObject({ ...debt, groupId: row!.groupId });
	// The same debt again, later on, is another payment.
	expect(await settleDebts(group, [debt], '2027-02-01')).not.toEqual([first]);
	await db.payments.delete(first);
	await settleDebts(group, [debt], '2027-03-01');
	expect(await db.payments.where({ groupId: id }).count()).toBe(2);
	await deleteGroup(id);
});

it('settling them all leaves the group even, and can be undone as a whole', async () => {
	const id = await createGroup('Todas', 'EUR', 'Ana', ['Bea', 'Carla']);
	const group = (await db.groups.get(id))!;
	const people = (await db.people.where({ groupId: id }).sortBy('createdAt')).map((p) => p.id);
	const spent = [{ paidBy: people[0], splits: { [people[0]]: 1000, [people[1]]: 1000, [people[2]]: 1001 } }];
	const debts = async () =>
		simplifyDebts(computeBalances(people, spent, await db.payments.where({ groupId: id }).toArray()));
	const before = await debts();
	expect(before).toHaveLength(2);
	const ids = await settleDebts(group, before, '2027-01-01');
	expect(await debts()).toEqual([]);
	await deletePayments(ids);
	expect(await debts()).toEqual(before);
});

it('when a category is deleted, its expenses move to another or stay as they were', async () => {
	const id = await createGroup('Categorías', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana, bea] = await db.people.where({ groupId: id }).sortBy('createdAt');
	const input = { title: 'Cuota', splitMode: 'equal' as const, date: '2027-01-01', paidBy: ana.id, splits: { [bea.id]: 5 } };
	const yoga = await addCategory(group, { name: 'Yoga', icon: 'dumbbell' });
	const padel = await addCategory(group, { name: 'Pádel', icon: 'dumbbell' });
	await addExpense(group, 'c1', { ...input, category: yoga });
	await addExpense(group, 'c2', { ...input, category: padel });
	await deleteCategory(yoga, { expenses: ['c1'], to: 'health' });
	expect(await db.expenses.get('c1')).toMatchObject({ category: 'health', splits: input.splits });
	expect((await db.expenses.get('c2'))!.category).toBe(padel);
	await deleteCategory(padel);
	expect(await db.expenses.get('c2')).toMatchObject(input);
	expect(await db.categories.where({ groupId: id }).count()).toBe(0);
});

it("changes the group's name, shared or not", async () => {
	const id = await createGroup('Antes', 'EUR', 'Ana', ['Bea']);
	await renameGroup((await db.groups.get(id))!, 'Durante');
	expect((await db.groups.get(id))!.name).toBe('Durante');
	const bea = (await db.people.where({ groupId: id }).toArray()).find((p) => p.name === 'Bea')!;
	await invite((await db.groups.get(id))!, bea, 'bea@example.com');
	expect(await db.realms.get(`rlm~${id}`)).toMatchObject({ spanish: true, catalan: false }); // the email's language
	await renameGroup((await db.groups.get(id))!, 'Después');
	expect((await db.groups.get(id))!.name).toBe('Después');
	expect((await db.realms.get(`rlm~${id}`))!.name).toBe('Después');
});

it('a category from another group is copied, and each copy goes its own way', async () => {
	const [egypt, home] = await Promise.all(['Egipto', 'Piso'].map(async (name) => (await db.groups.get(await createGroup(name, 'EUR', 'Alba', ['Mati'])))!));
	const others = () => new Promise<string[]>((done) => watchOtherCategories(home.id).subscribe((list) => done(list.map((c) => c.id))));
	const old = await addCategory(egypt, { name: 'buceó', icon: 'heart', color: 'pink' });
	const diving = await addCategory(egypt, { name: 'Buceo', icon: 'ticket', color: 'blue' });
	await db.categories.update(old, { createdAt: 1 });
	expect(await others()).toContain(diving);
	expect(await others()).not.toContain(old);

	const copy = await adoptCategory(home, diving);
	expect(copy).not.toBe(diving);
	expect(await db.categories.get(copy)).toMatchObject({ groupId: home.id, name: 'Buceo', icon: 'ticket', color: 'blue' });
	expect(await adoptCategory(home, diving)).toBe(copy); // another time it isn't repeated
	expect(await adoptCategory(home, copy)).toBe(copy);
	expect(await adoptCategory(home, 'food')).toBe('food');
	expect(await adoptCategory(home, '')).toBe('');

	await deleteCategory(diving);
	await deleteGroup(egypt.id);
	expect(await db.categories.get(copy)).toMatchObject({ name: 'Buceo' });
});

it('the currency can only be changed while nothing is recorded', async () => {
	const id = await createGroup('Moneda', 'EUR', 'Alba', ['Mati']);
	const currency = async () => (await db.groups.get(id))!.currency;
	const [a, b] = (await db.people.where({ groupId: id }).toArray()).map((p) => p.id);
	expect(await setCurrency(id, 'EGP')).toBe(true);
	const group = (await db.groups.get(id))!;
	await addPayment(group, { from: a, to: b, amount: 100, date: today() });
	expect(await setCurrency(id, 'USD')).toBe(false);
	await db.payments.where({ groupId: id }).delete();
	await addExpense(group, 'moneda', { title: '', paidBy: a, splits: { [a]: 100 }, splitMode: 'equal', date: today() });
	expect(await setCurrency(id, 'USD')).toBe(false);
	expect(await currency()).toBe('EGP');
	await deleteExpense('moneda');
	expect(await setCurrency(id, 'USD')).toBe(true);
	expect(await currency()).toBe('USD');
});

const first = <T>(live: { subscribe(next: (value: T) => void): { unsubscribe(): void } }) =>
	new Promise<T>((done) => {
		const sub = live.subscribe((value) => {
			done(value);
			setTimeout(() => sub.unsubscribe());
		});
	});

it("a row that makes no sense doesn't break the group", async () => {
	const id = await createGroup('Rota', 'EUR', 'Ana', ['Bea']);
	const common = { groupId: id, date: '2027-01-01', createdAt: 1 };
	await db.table('expenses').bulkAdd([{ ...common, id: 'r1' }, { ...common, id: 'r2', paidBy: 'a', splits: { a: '5' } }, { ...common, id: 'r3', paidBy: 'a', splits: { a: 5 }, date: 'ayer' }, { ...common, id: 'r4', paidBy: 'a', splits: { a: 5 } }]);
	await db.table('payments').add({ ...common, id: 'r5', from: 'a', to: 'b' });
	const { expenses, payments } = await first(watchGroup(id));
	expect([expenses.map((e) => e.id), payments]).toEqual([['r4'], []]);
	await deleteGroup(id);
});

it('if the currency changes while someone adds something offline, what is recorded wins', async () => {
	const id = await createGroup('Cruce', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana] = (await db.people.where({ groupId: id }).toArray()).map((p) => p.id);
	await db.groups.update(id, { currency: 'USD' });
	expect((await first(watchGroup(id))).group?.currency).toBe('USD');
	await addExpense(group, 'cruce', { title: '', paidBy: ana, splits: { [ana]: 1000 }, splitMode: 'equal', date: '2027-01-01' });
	expect((await first(watchGroup(id))).group?.currency).toBe('EUR');
	await deleteGroup(id);
});

it("removing someone doesn't throw off the accounts", async () => {
	const id = await createGroup('Bajas', 'EUR', 'Ana', ['Bea', 'Carla', 'Dora']);
	const [ana, bea, carla, dora] = await db.people.where({ groupId: id }).sortBy('createdAt');
	await invite((await db.groups.get(id))!, bea, 'bea@example.com');
	const group = (await db.groups.get(id))!;
	const input = { title: '', splitMode: 'equal' as const, date: '2027-01-01', paidBy: ana.id };
	await addExpense(group, 'b1', { ...input, splits: { [bea.id]: 500, [carla.id]: 300 } });
	const read = async (personId: string) => (await db.people.get(personId))!;

	await expect(removePerson(group, await read(bea.id))).rejects.toThrow('pendientes');
	expect((await read(bea.id)).email).toBe('bea@example.com');

	await addPayment(group, { from: bea.id, to: ana.id, amount: 500, date: '2027-01-02' });
	await removePerson(group, await read(bea.id));
	expect((await read(bea.id)).leftAt).toBeGreaterThan(0);
	expect(await db.members.where({ realmId: group.realmId! }).filter((m) => m.email === 'bea@example.com').count()).toBe(0);
	expect((await db.expenses.get('b1'))!.splits[bea.id]).toBe(500);

	// In a shared group, someone may be adding something for them offline.
	const seen = async () => (await first(watchGroup(id))).people.map((p) => p.name);
	await removePerson(group, dora);
	expect(await seen()).toEqual(['Ana', 'Bea', 'Carla']);
	expect(await addPerson(group, 'dora')).toBe(dora.id);
	await removePerson(group, await read(dora.id));
	await addExpense(group, 'tarde', { ...input, splits: { [ana.id]: 5, [dora.id]: 5 } });
	expect(await seen()).toContain('dora');

	await restorePerson(bea.id);
	expect((await read(bea.id)).leftAt).toBe(0);
});

it('whoever leaves stops seeing the group, and the others keep their expenses', async () => {
	const store = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => void store.set(key, value),
		removeItem: (key: string) => void store.delete(key)
	});
	const original = db.cloud.currentUser.value;
	const enter = (email: string) =>
		db.cloud.currentUser.next({ ...original, userId: email, email, name: email, isLoggedIn: true });

	enter('ana@example.com');
	const id = await createGroup('Salidas', 'EUR', 'Ana', ['Bea']);
	const bea = (await db.people.where({ groupId: id }).toArray()).find((p) => p.name === 'Bea')!;
	await invite((await db.groups.get(id))!, bea, 'bea@example.com');
	await db.groups.update(id, { owner: 'ana@example.com' });
	const group = (await db.groups.get(id))!;
	const ana = (await db.people.where({ groupId: id }).toArray()).find((p) => p.name === 'Ana')!;
	await addExpense(group, 's1', { title: '', splitMode: 'equal', date: '2027-01-01', paidBy: ana.id, splits: { [bea.id]: 500 } });
	await expect(leaveGroup(group, ana)).rejects.toThrow('tuyo');

	enter('bea@example.com');
	const me = (await db.people.get(bea.id))!;
	const seen = async () => (await first(watchGroups())).some((g) => g.group.id === id);
	await expect(leaveGroup(group, me)).rejects.toThrow('pendientes');
	expect(await seen()).toBe(true);
	await addPayment(group, { from: bea.id, to: ana.id, amount: 500, date: '2027-01-02' });
	await leaveGroup(group, me);
	expect(await seen()).toBe(false);
	expect((await first(watchGroup(id))).group).toBeUndefined();
	// Once the server removes it from this device, it's forgotten.
	const saved = (await db.groups.get(id))!;
	expect(store.get('left-groups')).toContain(id);
	await db.groups.delete(id);
	await first(watchGroups());
	expect(store.has('left-groups')).toBe(false);
	await db.groups.add(saved);

	enter('ana@example.com');
	const shown = async () => (await first(watchGroup(id))).people.find((p) => p.name === 'Bea')!;
	expect(await seen()).toBe(true);
	expect(await shown()).toMatchObject({ email: '', leftAt: 1 });
	expect((await first(watchGroup(id))).people.find((p) => p.name === 'Ana')!.leftAt).toBeFalsy();
	// They can be brought back and invited again with the same email, and they see it again.
	await restorePerson(bea.id);
	expect((await shown()).leftAt).toBe(0);
	forgetInvites(); // another day
	await invite(group, await shown(), 'bea@example.com');
	enter('bea@example.com');
	expect(await seen()).toBe(true);

	// Nothing can be settled in an archived group: leaving is allowed even with debts.
	await addExpense(group, 's2', { title: '', splitMode: 'equal', date: '2027-01-03', paidBy: ana.id, splits: { [bea.id]: 300 } });
	const again = (await db.people.get(bea.id))!;
	await expect(leaveGroup(group, again)).rejects.toThrow('pendientes');
	await setArchived(id, true);
	await leaveGroup(group, again);
	expect(await seen()).toBe(false);

	db.cloud.currentUser.next(original);
	vi.unstubAllGlobals();
});

it('the link is kept when shared again, and cancelled when someone loses access', async () => {
	const id = await createGroup('Enlace', 'EUR', 'Ana', ['Bea']);
	const read = async () => (await db.groups.get(id))!;
	const code = await createInviteCode(await read());
	expect(code).toMatch(/^[0-9a-f]{32}$/);
	expect((await read()).realmId).toBe(`rlm~${id}`);
	expect(await createInviteCode(await read())).toBe(code);

	const bea = (await db.people.where({ groupId: id }).toArray()).find((p) => p.name === 'Bea')!;
	await invite(await read(), bea, 'bea@example.com');
	expect((await read()).inviteCode).toBe(code);
	await revoke(await read(), (await db.people.get(bea.id))!);
	expect((await read()).inviteCode).toBe('');

	expect(await createInviteCode(await read())).not.toBe(code);
	await cancelInviteCode(id);
	expect((await read()).inviteCode).toBe('');
});

it('names and removes admins without permission to delete the group', async () => {
	const id = await createGroup('Admins', 'EUR', 'Ana', ['Bea']);
	const [, bea] = await db.people.where({ groupId: id }).sortBy('createdAt');
	await invite((await db.groups.get(id))!, bea, 'bea@example.com');
	const group = (await db.groups.get(id))!;
	const person = (await db.people.get(bea.id))!;
	const members = () => db.members.where({ realmId: group.realmId! }).toArray();
	const asBea = async () =>
		isAdmin({ ...group, owner: 'ana' }, 'bea', (await members()).map((m) => (m.email === person.email ? { ...m, userId: 'bea' } : m)));

	expect(await asBea()).toBe(false);
	await setAdmin(group, person, true);
	expect(await asBea()).toBe(true);
	expect((await members()).find((m) => m.email === person.email)?.permissions?.manage).not.toContain('groups');
	await setAdmin(group, person, false);
	expect(await asBea()).toBe(false);
});

it('when only one repeating expense is deleted, the previous one goes on repeating', async () => {
	const id = await createGroup('Casa', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana] = await db.people.where({ groupId: id }).toArray();
	const input = { title: 'Netflix', paidBy: ana.id, splits: { [ana.id]: 700 }, splitMode: 'equal' as const, series: 's' };
	const repeat = { every: 1, unit: 'month' as const, day: 1, next: '2027-03-01' };
	await addExpense(group, 'r1', { ...input, date: '2027-01-01', repeat: null });
	await addExpense(group, 'r2', { ...input, date: '2027-02-01', repeat });
	await deleteOnlyThis((await db.expenses.get('r2'))!);
	expect(await db.expenses.get('r2')).toBeUndefined();
	expect((await db.expenses.get('r1'))!.repeat).toEqual(repeat);
});

it('adds the ones missing up to today, and can be undone', async () => {
	const id = await createGroup('Diario', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana, bea] = await db.people.where({ groupId: id }).toArray();
	const day = (n: number) => new Date(Date.parse(`${today()}T12:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
	const repeat = { every: 1, unit: 'day' as const, day: 1, next: day(1) };
	await addExpense(group, 'f', { title: 'Pan', paidBy: ana.id, splits: { [ana.id]: 51, [bea.id]: 50 }, splitMode: 'equal', date: day(-3), series: 'f', repeat });
	const rows = async () => (await db.expenses.where({ groupId: id }).toArray()).sort((a, b) => a.date.localeCompare(b.date));

	const { count, undo } = await fillSeries('f');
	expect(count).toBe(3);
	const all = await rows();
	expect(all.map((e) => e.date)).toEqual([day(-3), day(-2), day(-1), day(0)]);
	expect(all.map((e) => e.repeat ?? null)).toEqual([null, null, null, repeat]);
	expect(all.every((e) => totalOf(e.splits) === 101)).toBe(true);
	expect((await fillSeries(all[3].id)).count).toBe(0);

	await undo();
	expect((await rows()).map((e) => [e.id, e.repeat])).toEqual([['f', repeat]]);
});

it('if filling in fails nothing is saved, and it can be tried again', async () => {
	const id = await createGroup('A medias', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana] = await db.people.where({ groupId: id }).toArray();
	const day = (n: number) => new Date(Date.parse(`${today()}T12:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
	const input = { title: 'Pan', paidBy: ana.id, splits: { [ana.id]: 50 }, splitMode: 'equal' as const, date: day(-2), series: 'h', repeat: { every: 1, unit: 'day' as const, day: 1, next: day(1) } };
	const count = () => db.expenses.where({ groupId: id }).count();

	const fail = vi.spyOn(db.expenses, 'bulkAdd').mockRejectedValueOnce(new Error('full'));
	await expect(addSeries(group, 'h', input)).rejects.toThrow('full');
	expect(await count()).toBe(0);
	fail.mockRestore();
	expect((await addSeries(group, 'h', input)).count).toBe(2);
	expect(await count()).toBe(3);
});

it('fills in even if the server added the last one and its date was moved back', async () => {
	const id = await createGroup('Atrasado', 'EUR', 'Ana', ['Bea']);
	const group = (await db.groups.get(id))!;
	const [ana] = await db.people.where({ groupId: id }).toArray();
	const day = (n: number) => new Date(Date.parse(`${today()}T12:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
	const input = { title: 'Pan', paidBy: ana.id, splits: { [ana.id]: 50 }, splitMode: 'equal' as const, series: 'w' };
	await addExpense(group, `w-${today()}`, { ...input, date: day(-2), repeat: { every: 1, unit: 'day', day: 1, next: day(1) } });
	expect((await fillSeries(`w-${today()}`)).count).toBe(2);
	expect((await db.expenses.where({ groupId: id }).toArray()).map((e) => e.date).sort()).toEqual([day(-2), day(-1), day(0)]);
});

it("when filling in, those who left aren't charged, and the next one is never one already added", async () => {
	const id = await createGroup('Hoy', 'EUR', 'Ana', ['Bea', 'Caro']);
	const group = (await db.groups.get(id))!;
	const [ana, bea, caro] = await db.people.where({ groupId: id }).sortBy('createdAt');
	const day = (n: number) => new Date(Date.parse(`${today()}T12:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
	const input = { title: 'Pan', splits: { [ana.id]: 100, [bea.id]: 100, [caro.id]: 100 }, splitMode: 'equal' as const, date: day(-2) };
	// Tonight's job hasn't run yet: the next one is today's.
	const repeat = { every: 1, unit: 'day' as const, day: 1, next: day(0) };
	await db.people.update(bea.id, { leftAt: 5 });
	await addExpense(group, 'k', { ...input, paidBy: ana.id, series: 'k', repeat });
	expect((await fillSeries('k')).count).toBe(2);
	const added = (await db.expenses.where({ groupId: id }).toArray()).filter((e) => e.id !== 'k');
	expect(added.map((e) => e.splits)).toEqual([{ [ana.id]: 150, [caro.id]: 150 }, { [ana.id]: 150, [caro.id]: 150 }]);
	expect(added.find((e) => e.repeat)!.repeat!.next).toBe(day(1));
	// Whoever paid has left, and nobody has been picked.
	await addExpense(group, 'j', { ...input, paidBy: bea.id, series: 'j', repeat });
	expect((await fillSeries('j')).count).toBe(0);
});

it('includes someone new in the following ones, without touching what is recorded', async () => {
	const id = await createGroup('Nueva', 'EUR', 'Ana', ['Bea', 'Eva']);
	const group = (await db.groups.get(id))!;
	const [ana, bea, eva] = await db.people.where({ groupId: id }).sortBy('createdAt');
	const base = { title: 'x', paidBy: ana.id, date: '2027-01-01', splits: { [ana.id]: 451, [bea.id]: 450 } };
	const repeat = { every: 1, unit: 'month' as const, day: 1, next: '2027-02-01' };
	await addExpense(group, 'i1', { ...base, splitMode: 'equal', series: 'i1', repeat });
	await addExpense(group, 'i2', { ...base, splits: { [ana.id]: 600, [bea.id]: 300 }, splitMode: 'shares', shares: { [ana.id]: 2, [bea.id]: 1 }, series: 'i2', repeat });
	await addExpense(group, 'i3', { ...base, splitMode: 'exact', series: 'i3', repeat });
	const undo = await includeInRepeats(eva.id, ['i1', 'i2', 'i3']);
	const [a, b, c] = (await db.expenses.bulkGet(['i1', 'i2', 'i3'])) as Expense[];
	expect(a.splits).toEqual(base.splits);
	expect(totalOf(a.repeat!.then!.splits!)).toBe(901);
	expect(Object.keys(a.repeat!.then!.splits!).sort()).toEqual([ana.id, bea.id, eva.id].sort());
	expect(b.repeat!.then).toMatchObject({ splits: { [ana.id]: 450, [bea.id]: 225, [eva.id]: 225 }, shares: { [ana.id]: 2, [bea.id]: 1, [eva.id]: 1 } });
	expect(c.repeat).toEqual(repeat);
	await undo();
	expect((await db.expenses.get('i1'))!.repeat).toEqual(repeat);
});
