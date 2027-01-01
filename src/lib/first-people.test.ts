import { expect, it } from 'vitest';
import { firstPeople } from './first-people';

const leo = { email: 'leo@x.com', name: 'Leo' };
const otherLeo = { email: 'leo2@x.com', name: 'leo' };
const typed = { myName: 'Ana', picks: [leo], aliases: {}, names: '' };

it('whoever is already picked or is you is not added again by name', () =>
	expect(firstPeople({ ...typed, names: 'Mar, leo, ana' }).others).toEqual(['Mar']));

it('two people with the same name need to be told apart', () => {
	const picks = [leo, otherLeo];
	expect(firstPeople({ ...typed, picks })).toMatchObject({ clashes: ['leo2@x.com'], aliasErrors: { 'leo2@x.com': expect.any(String) } });
	const fixed = firstPeople({ ...typed, picks, aliases: { 'leo2@x.com': ' Leo R ' } });
	expect(fixed.invited.map((c) => c.name)).toEqual(['Leo', 'Leo R']);
	expect(fixed.aliasErrors).toEqual({});
});

it('a group needs someone else, with a name that fits', () => {
	expect(firstPeople(typed).namesError).toBe('');
	expect(firstPeople({ ...typed, picks: [] }).namesError).not.toBe('');
	expect(firstPeople({ ...typed, names: 'x'.repeat(200) }).namesError).not.toBe('');
});
