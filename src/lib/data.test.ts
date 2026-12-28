import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { totalOf } from './balances';
import {
	addContact,
	addExpense,
	addPerson,
	createGroup,
	db,
	deleteGroup,
	invite,
	isMe,
	revoke,
	setDeleted,
	updateExpense
} from './data';

it('crea, edita, borra y recupera gastos sin servidor', async () => {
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
	await updateExpense('e1', { ...input, splits: { [bea.id]: 700 } });
	expect(totalOf((await db.expenses.get('e1'))!.splits)).toBe(700);
	await setDeleted('expenses', 'e1', true);
	expect((await db.expenses.get('e1'))!.deletedAt).toBeGreaterThan(0);
	await setDeleted('expenses', 'e1', false);
	expect((await db.expenses.get('e1'))!.deletedAt).toBe(0);
});

it('al invitar, el grupo y todo lo suyo pasan al mismo realm', async () => {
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
	// Quien entra invitado no puede meter gente en la lista.
	const guest = (await db.members.toArray()).find((m) => m.email === 'carla@example.com')!;
	expect(guest.permissions?.manage).toBeUndefined();
	expect(guest.permissions?.add).not.toContain('people');
	expect(guest.permissions?.update).not.toHaveProperty('people');
	await revoke(group, (await db.people.get(carlaId))!);
	expect(await db.members.where({ realmId: group.realmId! }).count()).toBe(2);
	expect((await db.people.get(carlaId))!.name).toBe('Carla');
});

it('eliminar un grupo borra todo lo suyo y nada de los demás', async () => {
	const keep = await createGroup('Otro', 'EUR', 'Ana', ['Bea']);
	const id = await createGroup('Fuera', 'EUR', 'Ana', ['Bea']);
	const [ana, bea] = await db.people.where({ groupId: id }).sortBy('createdAt');
	const input = { title: '', splitMode: 'equal' as const, date: '2027-01-01', paidBy: ana.id, splits: { [bea.id]: 5 } };
	await addExpense((await db.groups.get(id))!, 'fuera', input);
	await invite((await db.groups.get(id))!, bea, 'bea@example.com');
	await deleteGroup(id);
	expect(await db.groups.get(id)).toBeUndefined();
	expect(await db.expenses.where({ groupId: id }).count()).toBe(0);
	expect(await db.people.where({ groupId: id }).count()).toBe(0);
	expect(await db.realms.get(`rlm~${id}`)).toBeUndefined();
	expect(await db.people.where({ groupId: keep }).count()).toBe(2);
});

it('los contactos se añaden ya invitados, sin duplicar nombres', async () => {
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
	expect(await db.people.where({ groupId: id }).count()).toBe(4);
});
