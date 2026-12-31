/** Junta los que tienen la misma clave, en el orden en que vienen. Sin Map.groupBy: en iPhones algo antiguos no existe. */
export function groupBy<T>(items: T[], keyOf: (item: T) => string) {
	const groups = new Map<string, T[]>();
	for (const item of items) {
		const key = keyOf(item);
		const same = groups.get(key);
		if (same) same.push(item);
		else groups.set(key, [item]);
	}
	return groups;
}
