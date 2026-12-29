export type Splits = Record<string, number>;
export interface Spent {
	paidBy: string;
	splits: Splits;
}
export interface Paid {
	from: string;
	to: string;
	amount: number;
}

/** El total de un gasto es siempre la suma de sus partes: así nunca puede descuadrar. */
export function totalOf(splits: Splits): number {
	return Object.values(splits).reduce((sum, part) => sum + part, 0);
}

/** Lo gastado entre todos. */
export const spentIn = (expenses: Pick<Spent, 'splits'>[]) => expenses.reduce((sum, { splits }) => sum + totalOf(splits), 0);

function startAt(seed: string, length: number): number {
	let hash = 0;
	for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return hash % length;
}

/**
 * Divide a partes iguales sin perder céntimos. Los que sobran se asignan de uno en uno,
 * empezando por una persona que depende de `seed` (el id del gasto), para que no le toque
 * siempre a la misma y el resultado sea idéntico en todos los móviles.
 */
export function splitEvenly(total: number, personIds: string[], seed = ''): Splits {
	const ids = [...new Set(personIds)].sort();
	if (ids.length === 0) return {};
	const base = Math.floor(total / ids.length);
	const extra = total - base * ids.length;
	const start = startAt(seed, ids.length);
	return Object.fromEntries(
		ids.map((id, i) => [id, base + ((i - start + ids.length) % ids.length < extra ? 1 : 0)])
	);
}

/**
 * Reparte según cuántas partes cuenta cada persona (una pareja, 2). Los céntimos que sobran
 * van a quien más cerca se ha quedado del siguiente; si empatan, decide `seed`.
 */
export function splitByShares(total: number, shares: Splits, seed = ''): Splits {
	const ids = Object.keys(shares).filter((id) => shares[id] > 0).sort();
	const sum = ids.reduce((n, id) => n + shares[id], 0);
	if (!sum) return {};
	const start = startAt(seed, ids.length);
	const rows = ids.map((id, i) => ({
		id,
		part: Math.floor((total * shares[id]) / sum),
		rest: (total * shares[id]) % sum,
		turn: (i - start + ids.length) % ids.length
	}));
	const extra = total - rows.reduce((n, row) => n + row.part, 0);
	const lucky = new Set(
		[...rows].sort((a, b) => b.rest - a.rest || a.turn - b.turn).slice(0, extra).map((row) => row.id)
	);
	return Object.fromEntries(rows.map(({ id, part }) => [id, part + (lucky.has(id) ? 1 : 0)]));
}

/** Positivo: le deben dinero. Negativo: debe dinero. La suma siempre es cero. */
export function computeBalances(
	personIds: string[],
	expenses: Spent[],
	payments: Paid[]
): Map<string, number> {
	const balances = new Map(personIds.map((id) => [id, 0]));
	const add = (id: string, amount: number) => balances.set(id, (balances.get(id) ?? 0) + amount);

	for (const expense of expenses) {
		add(expense.paidBy, totalOf(expense.splits));
		for (const [id, part] of Object.entries(expense.splits)) add(id, -part);
	}
	for (const payment of payments) {
		add(payment.from, payment.amount);
		add(payment.to, -payment.amount);
	}
	return balances;
}

/** Quien más debe paga a quien más se le debe, y se repite. Como mucho n-1 pagos. */
export function simplifyDebts(balances: Map<string, number>): Paid[] {
	const open = new Map([...balances].filter(([, amount]) => amount !== 0));
	const result: Paid[] = [];
	while (open.size > 1) {
		const sorted = [...open].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
		const [from, debt] = sorted[0];
		const [to, credit] = sorted[sorted.length - 1];
		if (debt >= 0 || credit <= 0) break;
		const amount = Math.min(-debt, credit);
		result.push({ from, to, amount });
		for (const [id, rest] of [
			[from, debt + amount],
			[to, credit - amount]
		] as const) {
			if (rest === 0) open.delete(id);
			else open.set(id, rest);
		}
	}
	return result;
}
