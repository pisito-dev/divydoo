import { SvelteSet } from 'svelte/reactivity';

const OPEN_MONTHS = 2;

/**
 * Los dos meses más recientes con algo se ven siempre. De esos mismos años, los demás van sueltos;
 * los anteriores, por años. `months` viene del más reciente al más antiguo: AAAA-MM.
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

/** Lo que se ha desplegado, para que siga igual al volver de un gasto. Se olvida al cerrar la app. */
const opened = new SvelteSet<string>();
export const isOpen = (groupId: string, period: string) => opened.has(`${groupId}:${period}`);
export function toggle(groupId: string, period: string) {
	const key = `${groupId}:${period}`;
	if (!opened.delete(key)) opened.add(key);
}
/** Que se vea un gasto recién apuntado, aunque sea de hace tiempo. */
export function reveal(groupId: string, date: string) {
	opened.add(`${groupId}:${date.slice(0, 4)}`).add(`${groupId}:${date.slice(0, 7)}`);
}
