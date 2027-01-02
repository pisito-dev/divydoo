import { stored } from '../device/stored';

/** The operations someone keeps repeating, such as «÷2» or «×1,21», to offer them in a single tap. */

const KEY = 'sums';
/** Only the latest ones count: what stops being used gives up its place. */
const KEPT = 30;
const OFFERED = 3;
const signs: Record<string, string> = { '*': '×', x: '×', '/': '÷', '-': '−' };

/** What each sign does in a sum, always written the same way: in "48÷2+2,50", «÷2» and «+2.5». */
export function operationsIn(text: string): string[] {
	const found = [...text.replace(/\s/g, '').matchAll(/(?<=\d[.,]?)([+\-−×x*÷/])(\d+(?:[.,]\d+)?)(?![\d.,])/g)];
	return [...new Set(found.map(([, sign, number]) => (signs[sign] ?? sign) + Number(number.replace(',', '.'))))];
}

/** To be called when saving: what's written and deleted doesn't count. */
export function rememberSums(text: string) {
	const used = operationsIn(text);
	if (used.length) stored.setList(KEY, [...used, ...stored.list(KEY)].slice(0, KEPT));
}

/** The ones used more than once, the most used first. */
export function frequentSums(): string[] {
	const times = new Map<string, number>();
	for (const operation of stored.list(KEY)) times.set(operation, (times.get(operation) ?? 0) + 1);
	return [...times]
		.filter(([, count]) => count > 1)
		.sort(([, a], [, b]) => b - a)
		.slice(0, OFFERED)
		.map(([operation]) => operation);
}
