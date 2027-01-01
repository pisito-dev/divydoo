import { SvelteSet } from 'svelte/reactivity';

const OPEN_MONTHS = 2;

/**
 * The two most recent months with something in them always show. The rest of those same years are listed one by
 * one; each earlier year goes on its own screen. `months` comes newest first: YYYY-MM.
 */
export function foldMonths(months: string[]) {
	const shown = months.slice(0, OPEN_MONTHS);
	const years = new Set(shown.map((month) => month.slice(0, 4)));
	const folded = months.slice(OPEN_MONTHS);
	const older = new Map<string, string[]>();
	for (const month of folded) {
		const year = month.slice(0, 4);
		if (years.has(year)) continue;
		if (!older.has(year)) older.set(year, []);
		older.get(year)?.push(month);
	}
	return { shown, recent: folded.filter((month) => years.has(month.slice(0, 4))), older: [...older] };
}

/** That date's year if, given what's in the group, it's on its own screen. Otherwise, nothing. */
export function yearApart(date: string, others: string[]) {
	const year = date.slice(0, 4);
	const months = [...new Set([date, ...others].map((day) => day.slice(0, 7)))].sort().reverse();
	return foldMonths(months).older.some(([older]) => older === year) ? year : '';
}

/** What has been unfolded, so that it's the same when coming back from an expense. Forgotten when the app closes. */
const opened = new SvelteSet<string>();
export const isOpen = (groupId: string, month: string) => opened.has(`${groupId}:${month}`);
export function toggle(groupId: string, month: string) {
	const key = `${groupId}:${month}`;
	if (!opened.delete(key)) opened.add(key);
}
/** Makes an expense just added visible, even if it's from long ago. */
export function reveal(groupId: string, date: string) {
	opened.add(`${groupId}:${date.slice(0, 7)}`);
}
