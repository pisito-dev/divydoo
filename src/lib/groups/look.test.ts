import { expect, it } from 'vitest';
import { groupLook } from './look';

it.each([
	['Piso', 'home', 'violet'],
	['Cenas', 'food', 'orange'],
	['Los de siempre', 'users', 'violet']
])('%s', (name, icon, color) => expect(groupLook({ name })).toEqual({ icon, color }));

it('what is picked by hand wins', () =>
	expect(groupLook({ name: 'Piso', icon: 'dog', color: 'teal' })).toEqual({ icon: 'dog', color: 'teal' }));
