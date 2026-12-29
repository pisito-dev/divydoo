import type { Expense, Group } from './db';

const KEY = 'last-group';

/** El último en el que se ha apuntado un gasto desde este móvil. Entrar a mirar no cuenta. */
export function rememberGroup(id: string) {
	try {
		localStorage.setItem(KEY, id);
	} catch {
		// Solo es una comodidad: si falla, no pasa nada.
	}
}

/** El que sale puesto al añadir un gasto desde la portada. Sin ninguno recordado, el que más se mueve. */
export function suggestedGroup<T extends { group: Group; expenses: Expense[] }>(open: T[]): T | undefined {
	const remembered = localStorage.getItem(KEY);
	const latest = ({ expenses }: T) => Math.max(0, ...expenses.map((e) => e.createdAt));
	return open.find(({ group }) => group.id === remembered) ?? [...open].sort((a, b) => latest(b) - latest(a))[0];
}
