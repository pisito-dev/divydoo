import { expect, it } from 'vitest';
import { isRobot } from './umami';

it('distingue a los robots más evidentes', () => {
	const phone = { width: 393, height: 852 };
	expect(isRobot({}, phone)).toBe(false);
	expect(isRobot({ webdriver: false }, phone)).toBe(false);
	expect(isRobot({ webdriver: true }, phone)).toBe(true);
	expect(isRobot({}, { width: 800, height: 600 })).toBe(true);
	expect(isRobot({}, { width: 800, height: 1280 })).toBe(false);
});
