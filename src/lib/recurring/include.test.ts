import { expect, it } from 'vitest';
import { keepIncluded } from './include';
import type { Money } from './repeat.js';

const money = (splits: Record<string, number>, more: Partial<Money> = {}): Money => ({ paidBy: 'a', splitMode: 'equal', splits, ...more });

it('when the amount changes, someone included only in the following ones stays', () => {
	const before = money({ a: 500, b: 500 });
	const then = { splits: { a: 334, b: 333, mar: 333 } };
	const next = keepIncluded(money({ a: 600, b: 600 }), before, then);
	expect(next?.splits).toEqual({ a: 400, b: 400, mar: 400 });
	expect(keepIncluded(money({ a: 600, b: 600 }), before)).toBeUndefined();
	expect(keepIncluded(money({ a: 400, b: 400, mar: 400 }), before, then)).toBeUndefined();
	expect(keepIncluded(money({ a: 700, b: 500 }, { splitMode: 'exact' }), before, then)).toBeUndefined();
});
