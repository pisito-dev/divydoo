import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { addContact, createGroup, db, invite, inviteAll } from '../data';
import { MAX_INVITES } from '../common/limits';

beforeEach(() => {
	const saved = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => saved.get(key) ?? null,
		setItem: (key: string, value: string) => void saved.set(key, value),
		removeItem: (key: string) => void saved.delete(key)
	});
	vi.setSystemTime(new Date(2026, 11, 31, 12));
	return () => vi.useRealTimers();
});

const open = async () => {
	const id = await createGroup('Piso', 'EUR', 'Ana', ['Bea', 'Leo']);
	const [, bea, leo] = await db.people.where({ groupId: id }).sortBy('createdAt');
	return { group: (await db.groups.get(id))!, bea, leo };
};
const contact = (i: number) => ({ name: `P${i}`, email: `p${i}@x.com` });
const pending = (email: string) => db.members.where({ email }).count();

it('one email a day to the same person in each group', async () => {
	const [piso, viaje] = [await open(), await open()];
	await invite(piso.group, piso.bea, 'Bea@x.com');
	await expect(invite(piso.group, piso.bea, 'bea@x.com')).rejects.toThrow('Bea');
	await invite(viaje.group, viaje.bea, 'bea@x.com');
	expect(await pending('bea@x.com')).toBe(2);
	vi.setSystemTime(new Date(2027, 0, 1, 12));
	await invite(piso.group, piso.bea, 'bea@x.com');
});

it('a daily cap for all of them together', async () => {
	const { group } = await open();
	for (let i = 0; i < MAX_INVITES; i++) await addContact(group, contact(i));
	await expect(addContact(group, contact(99))).rejects.toThrow(String(MAX_INVITES));
	expect(await db.people.where({ groupId: group.id }).filter((p) => p.name === 'P99').count()).toBe(0);
	vi.setSystemTime(new Date(2027, 0, 1, 12));
	await addContact(group, contact(99));
});

it('if none goes out, none counts', async () => {
	const { group, bea, leo } = await open();
	const both = (email: string) => inviteAll(group, [{ person: bea, email: 'bea2@x.com' }, { person: leo, email }]);
	await expect(both('bea2@x.com')).rejects.toThrow('Bea');
	expect(await pending('bea2@x.com')).toBe(0);
	await both('leo2@x.com');
	expect(await pending('leo2@x.com')).toBe(1);
});
