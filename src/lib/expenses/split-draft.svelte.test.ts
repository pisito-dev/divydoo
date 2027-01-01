import { expect, it } from 'vitest';
import type { Person } from '../db';
import { SplitDraft } from './split-draft.svelte';

const person = (id: string) => ({ id, name: id }) as Person;
function start() {
	let people = $state([person('a'), person('b')]);
	const split = new SplitDraft({ id: 'x' }, () => ({ people, amount: 3000, currency: 'EUR' }));
	return { split, setPeople: (...ids: string[]) => (people = ids.map(person)) };
}

it.each(['equal', 'shares', 'exact'] as const)('someone added to the group meanwhile goes in the split: %s', (mode) => {
	const { split, setPeople } = start();
	split.choose(mode);
	expect(split.splits).toEqual({ a: 1500, b: 1500 });
	setPeople('a', 'b', 'c');
	expect(split.splits).toEqual({ a: 1000, b: 1000, c: 1000 });
	expect(split.problem).toBe('');
});

it.each(['equal', 'shares', 'exact'] as const)('someone removed meanwhile is not charged: %s', (mode) => {
	const { split, setPeople } = start();
	split.choose(mode);
	if (mode === 'exact') split.write('b', '10');
	setPeople('a');
	expect(split.splits).toEqual({ a: 3000 });
});
