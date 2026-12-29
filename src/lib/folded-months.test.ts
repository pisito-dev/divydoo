import { expect, it } from 'vitest';
import { foldMonths } from './folded-months.svelte';

it('con uno o dos meses no hay nada que plegar', () => {
	expect(foldMonths(['2026-12', '2026-03'])).toEqual({ shown: ['2026-12', '2026-03'], recent: [], older: [] });
});
it('los meses de este año van sueltos y los demás por años', () => {
	expect(foldMonths(['2026-12', '2026-11', '2026-10', '2025-12', '2025-01', '2023-05'])).toEqual({
		shown: ['2026-12', '2026-11'],
		recent: ['2026-10'],
		older: [['2025', ['2025-12', '2025-01']], ['2023', ['2023-05']]]
	});
});
it('en enero, el año pasado no sale plegado con un mes de menos', () => {
	expect(foldMonths(['2027-01', '2026-12', '2026-11'])).toEqual({ shown: ['2027-01', '2026-12'], recent: ['2026-11'], older: [] });
});
