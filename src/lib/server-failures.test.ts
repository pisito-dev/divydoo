import { afterEach, expect, it, vi } from 'vitest';
import { attempt, Refused } from '../../api/_dexie.js';
import { describe as describeFailure } from '../../api/_failures.js';

const env = { VITE_UMAMI_URL: 'https://stats.test', VITE_UMAMI_WEBSITE_ID: 'w', VERCEL_GIT_COMMIT_SHA: 'abcdef1234' };
const fail = (cause: Error) => () => Promise.reject(cause);

afterEach(() => vi.unstubAllGlobals());

it('avisa de lo que falla, y no de un «no»', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => {});
	const calls = vi.fn(async (_url: URL, _init: RequestInit) => Response.json({}));
	vi.stubGlobal('fetch', calls);
	expect((await attempt('invite', fail(new Refused(404, 'link')), env)).status).toBe(404);
	expect((await attempt('invite', fail(new Error('x')), {})).status).toBe(502);
	expect(calls).not.toHaveBeenCalled();
	expect((await attempt('invite', fail(new Error('Dexie Cloud GET groups: 500')), env)).status).toBe(502);
	const [url, init] = calls.mock.calls[0];
	expect(String(url)).toBe('https://stats.test/api/send');
	expect(JSON.parse(String(init.body))).toMatchObject({ type: 'error', payload: { website: 'w', url: '/api/invite', message: 'Dexie Cloud GET groups: 500', environment: 'server', release: 'abcdef1' } });
});

it('si Umami no contesta, la respuesta es la misma', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	vi.stubGlobal('fetch', fail(new Error('caído')));
	expect((await attempt('rates', fail(new Error('x')), env)).status).toBe(502);
});

it('no deja salir nada de nadie', () => {
	const cause = new SyntaxError('Unexpected token, "Cena con Ana" is not valid JSON');
	cause.stack = 'SyntaxError: "Cena con Ana"\n    at run (file:///var/task/api/repeat.js:10:5)\n    at node:internal/x:1:1';
	expect(describeFailure(cause)).toEqual({ name: 'SyntaxError', message: '', stack: '    at run (file:///var/task/api/repeat.js:10:5)' });
	expect(describeFailure(new Error('Dexie Cloud ana@example.com')).message).toBe('');
	expect(describeFailure('Ana').message).toBe('');
});
