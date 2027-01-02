import { expect, it } from 'vitest';
import { isSum, parseMoney } from './money';

it.each([
	['38+12,50', 5050],
	['38 + 12.50', 5050],
	['100−20-5', 7500],
	['4×2,75', 1100],
	['10+2×3', 1600],
	['50÷4', 1250],
	['10÷3', 333],
	['10÷3×3', 1000],
	['1.234,50+1', 123550],
	['100×1,125', 11250],
	['1×1,005', 101],
	['0,1+0,2', 30],
	['38+', 3800],
	['38×', 3800],
	['5*2/4', 250],
	['5−5', 0],
	['5−8', null],
	['5÷0', null],
	['−5+8', null],
	['5++3', null],
	['5+×3', null],
	['999999999+1', null],
	['999999999×999999999', null],
	['cena+2', null]
])('%s', (text, amount) => expect(parseMoney(text, 'EUR')).toBe(amount));

it('rounds in currencies without cents', () => expect(parseMoney('1000÷3', 'JPY')).toBe(333));
it('only counts as a sum once there is something to add', () => {
	expect(['38', '38+', '38+1', '38+,5'].map(isSum)).toEqual([false, false, true, true]);
});
