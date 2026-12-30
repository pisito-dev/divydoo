import { expect, it } from 'vitest';
import { screenOf, siteOf } from './visits.ts';

it('cuenta el tipo de pantalla, no la dirección', () => {
	expect(screenOf('/')).toBe('/');
	expect(screenOf('/groups/[id]/[[tab=tab]]')).toBe('/groups/id');
	expect(screenOf('/groups/[id]/expenses/[expenseId]')).toBe('/groups/id/expenses/expenseId');
	expect(screenOf('/join')).toBe('/join');
});

it('de dónde viene, solo la web y si no es la nuestra', () => {
	expect(siteOf('https://google.com/search?q=divydoo', 'https://divydoo.com')).toBe('https://google.com');
	expect(siteOf('https://divydoo.com/groups/x', 'https://divydoo.com')).toBe('');
	expect(siteOf('', 'https://divydoo.com')).toBe('');
	expect(siteOf('android-app://com.slack', 'https://divydoo.com')).toBe('');
});
