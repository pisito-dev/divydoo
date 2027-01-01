import { expect, it } from 'vitest';
import { foldMonths, yearApart } from './folded-months.svelte';

it('with one or two months there is nothing to fold', () => {
	expect(foldMonths(['2026-12', '2026-03'])).toEqual({ shown: ['2026-12', '2026-03'], recent: [], older: [] });
});
it("this year's months are listed one by one and the rest by years", () => {
	expect(foldMonths(['2026-12', '2026-11', '2026-10', '2025-12', '2025-01', '2023-05'])).toEqual({
		shown: ['2026-12', '2026-11'],
		recent: ['2026-10'],
		older: [['2025', ['2025-12', '2025-01']], ['2023', ['2023-05']]]
	});
});
it("in January, last year isn't folded with a month missing", () => {
	expect(foldMonths(['2027-01', '2026-12', '2026-11'])).toEqual({ shown: ['2027-01', '2026-12'], recent: ['2026-11'], older: [] });
});
it("something from a past year shows on that year's screen", () => {
	const others = ['2026-12-01', '2026-11-20', '2025-05-02'];
	expect(yearApart('2025-08-10', others)).toBe('2025');
	expect(yearApart('2026-03-10', others)).toBe('');
	// It's among the most recent: it shows in the group.
	expect(yearApart('2025-08-10', ['2026-12-01'])).toBe('');
});
