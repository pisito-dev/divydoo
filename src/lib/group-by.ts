/** Puts together the ones with the same key, in the order they come. No Map.groupBy: somewhat old iPhones don't have it. */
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
