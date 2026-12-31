import { expect, it } from 'vitest';
import { screenOf, siteOf } from './visits';

it('counts the kind of screen, not the address', () => {
	expect(screenOf('/')).toBe('/');
	expect(screenOf('/groups/[id]/[[tab=tab]]')).toBe('/groups/:id');
	expect(screenOf('/groups/[id]/expenses/[expenseId]')).toBe('/groups/:id/expenses/:expenseId');
	expect(screenOf('/join')).toBe('/join');
});

it("where it comes from, only the site and only if it isn't ours", () => {
	expect(siteOf('https://google.com/search?q=divydoo', 'https://divydoo.com')).toBe('https://google.com');
	expect(siteOf('https://divydoo.com/groups/x', 'https://divydoo.com')).toBe('');
	expect(siteOf('', 'https://divydoo.com')).toBe('');
	expect(siteOf('android-app://com.slack', 'https://divydoo.com')).toBe('');
});
