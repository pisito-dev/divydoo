import { expect, it, vi } from 'vitest';
import { fingerprint } from './fingerprint';
import { isRobot, isSkipped, skipAccount } from './umami';

it('tells the most obvious bots apart', () => {
	const phone = { width: 393, height: 852 };
	expect(isRobot({}, phone)).toBe(false);
	expect(isRobot({ webdriver: false }, phone)).toBe(false);
	expect(isRobot({ webdriver: true }, phone)).toBe(true);
	expect(isRobot({}, { width: 800, height: 600 })).toBe(true);
	expect(isRobot({}, { width: 800, height: 1280 })).toBe(false);
});

it("doesn't count visits from some accounts, but does count their failures", async () => {
	const saved = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => saved.get(key) ?? null,
		setItem: (key: string, value: string) => void saved.set(key, value),
		removeItem: (key: string) => void saved.delete(key)
	});
	const marks = [(await fingerprint('yo@x.com')).slice(0, 4)];
	await skipAccount(' Yo@X.com', marks);
	expect([isSkipped('event'), isSkipped('error')]).toEqual([true, false]);
	await skipAccount('leo@x.com', marks);
	expect(isSkipped('event')).toBe(false);
});
