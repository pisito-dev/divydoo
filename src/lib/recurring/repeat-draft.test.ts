import { expect, it } from 'vitest';
import { draftOf, forNextOf, repeatChange, repeatOf } from './repeat-draft';
import type { Expense } from '../db';
import type { Repeat } from './repeat.js';

const saved: Repeat = { every: 1, unit: 'month', day: 20, next: '2030-02-20', zone: 'Europe/Madrid' };
const then = { paidBy: 'mati' };

it('with nothing changed, there is nothing to save', () => {
	expect(repeatOf(draftOf(saved), '2030-01-20', saved)).toEqual(saved);
	expect(repeatChange(repeatOf(draftOf(saved), '2030-01-20', saved), saved, 's')).toEqual({});
});

it('turning it off removes it, and turning it on starts a series', () => {
	expect(repeatChange(undefined, saved, 's')).toEqual({ repeat: null });
	expect(repeatChange(undefined)).toEqual({});
	expect(repeatChange(saved).series).toBeTruthy();
});

it('what changed in the following ones is dropped if they will be like this one anyway', () => {
	expect(repeatChange({ ...saved, then: undefined }, { ...saved, then }, 's')).toEqual({ repeat: saved, series: 's' });
	expect(repeatChange({ ...saved, then }, saved, 's')).toEqual({ repeat: { ...saved, then }, series: 's' });
});

it("what makes no sense isn't saved", () => {
	expect(repeatOf({ ...draftOf(saved), every: '0' }, '2030-01-20', saved)).toBeUndefined();
	expect(repeatOf({ ...draftOf(saved), on: false }, '2030-01-20', saved)).toBeUndefined();
});

it('changes for the following ones are saved with what they were like before', () => {
	const money = (part: number) => ({ paidBy: 'ana', splitMode: 'equal' as const, splits: { ana: part, bea: part } });
	const expense = { id: 'x', ...money(400), repeat: saved } as unknown as Expense;
	expect(forNextOf(expense, true)).toEqual({});
	expect(forNextOf(expense, true, money(400))).toEqual({});
	const first = forNextOf(expense, true, money(425));
	expect(first).toEqual({ forNext: { was: [money(400)], now: money(425) } });
	// Another change before any was added: the next one may match either of the two.
	expect(forNextOf({ ...expense, ...money(425), ...first }, true, money(450)).forNext).toEqual({ was: [money(400), money(425)], now: money(450) });
	// The following ones were already going to differ from this one.
	expect(forNextOf({ ...expense, repeat: { ...saved, then: money(500) } }, true, money(450)).forNext).toEqual({ was: [money(500)], now: money(450) });
	expect(forNextOf(expense, false)).toEqual({ forNext: { stop: true } });
	expect(forNextOf({ ...expense, repeat: null, forNext: { stop: true } }, true)).toEqual({ forNext: null });
	expect(forNextOf({ ...expense, repeat: null }, false)).toEqual({});
});
