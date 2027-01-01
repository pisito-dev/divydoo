import { expect, it } from 'vitest';
import type { Expense, Person } from '../db';
import { SplitDraft } from './split-draft.svelte';

const people = ['a', 'b', 'c'].map((id) => ({ id, name: id })) as Person[];
const saved = { splitMode: 'equal', splits: { a: 333, b: 333, c: 334 } } as unknown as Expense;
const draft = (id: string, amount: number) => new SplitDraft({ id, expense: saved, parts: saved.splits }, () => ({ people, amount, currency: 'EUR' }));

it('when editing without changing the amount, the leftover cent stays where it was', () => {
	for (const id of ['x', 'y', 'z']) expect(draft(id, 1000).splits).toEqual(saved.splits);
	expect(Object.values(draft('x', 1001).splits).sort()).toEqual([333, 334, 334]);
	const fewer = draft('x', 1000);
	fewer.include('c', false);
	expect(fewer.splits).toEqual({ a: 500, b: 500 });
});
