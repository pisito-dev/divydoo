import { beforeEach, expect, it, vi } from 'vitest';
import { frequentSums, operationsIn, rememberSums } from './frequent-sums';

const saved = new Map<string, string>();
vi.stubGlobal('localStorage', {
	getItem: (key: string) => saved.get(key) ?? null,
	setItem: (key: string, value: string) => saved.set(key, value),
	removeItem: (key: string) => saved.delete(key)
});
beforeEach(() => saved.clear());

it.each([
	['48', []],
	['48÷', []],
	['48÷2', ['÷2']],
	['48/2', ['÷2']],
	['48 ÷ 2 + 2,50', ['÷2', '+2.5']],
	['10×1.21', ['×1.21']],
	['2+2+2', ['+2']],
	['1+1.234,50', []]
])('the operations in %s', (text, operations) => expect(operationsIn(text)).toEqual(operations));

it('offers an operation from the second time on', () => {
	rememberSums('48÷2');
	expect(frequentSums()).toEqual([]);
	rememberSums('73,20÷2');
	expect(frequentSums()).toEqual(['÷2']);
});

it('offers three at most, the most used first', () => {
	for (const text of ['1+1', '1+1', '1+2', '1+2', '1+3', '1+3', '1+4', '1+4', '1+3']) rememberSums(text);
	expect(frequentSums()).toEqual(['+3', '+4', '+2']);
});

it('forgets what stops being used', () => {
	rememberSums('48÷2');
	rememberSums('48÷2');
	for (let i = 1; i <= 30; i++) rememberSums(`5+${i}`);
	expect(frequentSums()).toEqual([]);
});
