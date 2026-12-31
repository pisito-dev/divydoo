import { SvelteSet } from 'svelte/reactivity';

const OPEN_MONTHS = 2;

/**
 * Los dos meses más recientes con algo se ven siempre. De esos mismos años, los demás van sueltos;
 * los anteriores, cada año en su pantalla. `months` viene del más reciente al más antiguo: AAAA-MM.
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

/** El año de esa fecha si, con lo que hay en el grupo, está en su propia pantalla. Si no, nada. */
export function yearApart(date: string, others: string[]) {
	const year = date.slice(0, 4);
	const months = [...new Set([date, ...others].map((day) => day.slice(0, 7)))].sort().reverse();
	return foldMonths(months).older.some(([older]) => older === year) ? year : '';
}

/** Lo que se ha desplegado, para que siga igual al volver de un gasto. Se olvida al cerrar la app. */
const opened = new SvelteSet<string>();
export const isOpen = (groupId: string, month: string) => opened.has(`${groupId}:${month}`);
export function toggle(groupId: string, month: string) {
	const key = `${groupId}:${month}`;
	if (!opened.delete(key)) opened.add(key);
}
/** Que se vea un gasto recién apuntado, aunque sea de hace tiempo. */
export function reveal(groupId: string, date: string) {
	opened.add(`${groupId}:${date.slice(0, 7)}`);
}
