import { afterEach, expect, it, vi } from 'vitest';
import { closeTip, isTipClosed } from './tips';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', {
	getItem: (key: string) => kept.get(key) ?? null,
	setItem: (key: string, value: string) => kept.set(key, value),
	removeItem: (key: string) => kept.delete(key)
});
afterEach(() => {
	kept.clear();
	vi.useRealTimers();
});

it('a closed tip comes back once, a month later, and never again', () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	const on = (day: string) => vi.setSystemTime(new Date(`${day}T12:00:00`));
	on('2027-01-01');
	expect(isTipClosed('install')).toBe(false);
	closeTip('install');
	expect(isTipClosed('install')).toBe(true);
	expect(isTipClosed('push')).toBe(false); // each one on its own
	on('2027-01-30');
	expect(isTipClosed('install')).toBe(true);
	on('2027-01-31');
	expect(isTipClosed('install')).toBe(false);
	closeTip('install');
	on('2028-01-01');
	expect(isTipClosed('install')).toBe(true);
});
