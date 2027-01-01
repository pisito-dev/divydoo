import { expect, it, vi } from 'vitest';

vi.stubGlobal('window', { addEventListener: () => {} });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('navigator', { userAgent: '', maxTouchPoints: 0 });
const { wayFor } = await import('./install.svelte');

const safari = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
const iphone = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ${safari}`;
const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

it.each([
	['Safari, iPhone', `${iphone} Mobile/15E148 Safari/604.1`, 5, 'ios'],
	['Chrome, iPhone', `${iphone.replace('Version/18.0', 'CriOS/140.0')} Mobile/15E148 Safari/604.1`, 5, 'ios'],
	['Firefox, iPhone', `${iphone.replace('Version/18.0', 'FxiOS/140.0')} Mobile/15E148 Safari/605.1.15`, 5, 'ios'],
	['Safari, iPad', `${mac} ${safari} Safari/605.1.15`, 5, 'ios'],
	['Instagram, iPhone', `${iphone} Mobile/15E148 Instagram 350.0`, 5, 'outside'],
	['Firefox, Android', 'Mozilla/5.0 (Android 15; Mobile; rv:143.0) Gecko/143.0 Firefox/143.0', 5, 'firefox-android'],
	['Chrome, Android', `Mozilla/5.0 (Linux; Android 10; K) ${chrome.replace('Safari', 'Mobile Safari')}`, 5, 'menu'],
	['Safari, Mac', `${mac} ${safari} Safari/605.1.15`, 0, 'mac'],
	['old Safari, Mac', `${mac} ${safari.replace('18.0', '16.6')} Safari/605.1.15`, 0, undefined],
	['Chrome, Mac', `${mac} ${chrome}`, 0, 'menu'],
	['Edge, Windows', `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Edg/140.0.0.0`, 0, 'menu'],
	['Firefox, Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:143.0) Gecko/20100101 Firefox/143.0', 0, 'firefox-windows'],
	['old Firefox, Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0', 0, undefined],
	['Firefox, Mac', `${mac.replace(')', '; rv:143.0)')} Gecko/20100101 Firefox/143.0`, 0, undefined]
])('how to install: %s', (_, agent, touch, way) => expect(wayFor(agent, touch)).toBe(way));
