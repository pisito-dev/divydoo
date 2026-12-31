/**
 * Whether two values are the same inside, ignoring the order of the fields.
 * @param {unknown} a @param {unknown} b @returns {boolean}
 */
export function same(a, b) {
	if (a === b) return true;
	if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
	const [x, y] = [/** @type {Record<string, unknown>} */ (a), /** @type {Record<string, unknown>} */ (b)];
	return Object.keys({ ...x, ...y }).every((key) => same(x[key], y[key]));
}
