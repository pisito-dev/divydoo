import { expect, it } from 'vitest';
import { describe as describeFailure, framesOf, scrub } from './failures';

const APP = 'https://divydoo.com/_app/immutable/chunks/a1.js:1:200';

it('lets nothing about anyone out', () => {
	expect(scrub('Invalid URL: https://divydoo.com/join#abc.def')).not.toMatch(/join|abc/);
	expect(scrub('nora@example.com no está en rlm~x1 ni en 0b9f2c44-aa10')).toBe('… no está en … ni en …');
	expect(scrub("Cannot read properties of undefined (reading 'name')")).toBe("Cannot read properties of undefined (reading 'name')");
});

it('only the type is sent for anything not from the browser', () => {
	const json = new SyntaxError('Unexpected token, "Cena con Ana" is not valid JSON');
	json.stack = `SyntaxError: "Cena con Ana"\n    at f (${APP})\n    at https://divydoo.com/groups/secreto:1:1`;
	const failure = describeFailure(json);
	expect(failure).toEqual({ name: 'SyntaxError', message: '', stack: `    at f (${APP})` });
	expect(describeFailure(new Error('Ana ya está', { cause: 'account 500' })).message).toBe('account 500');
	expect(describeFailure(new Error('Ana ya está', { cause: 'Cena con Ana' })).message).toBe('');
	expect(describeFailure('Ana')).toEqual({ name: 'Error', message: '', stack: '' });
});

it('understands the lines from Safari and Firefox', () => {
	expect(framesOf(`f@${APP}\n@https://otra.com/x.js:1:2`)).toBe(`f@${APP}`);
});
