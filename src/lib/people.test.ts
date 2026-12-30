import { expect, it } from 'vitest';
import type { Person } from './db';
import { emailErrors, notInvited, namesIn } from './people';

const person = (id: string, more: Partial<Person> = {}) => ({ id, name: id, ...more }) as Person;
const people = [person('Ana', { email: 'ana@x.com' }), person('Bea'), person('Carla'), person('Dora', { leftAt: 1 })];

it('solo se invita a quien sigue y no tiene acceso', () =>
	expect(notInvited(people).map((p) => p.id)).toEqual(['Bea', 'Carla']));

it.each([
	[{ Bea: 'bea@x.com', Carla: '' }, {}],
	[{ Bea: 'bea@x' }, { Bea: expect.stringContaining('válido') }],
	[{ Bea: ' ANA@x.com ' }, { Bea: 'Ese email ya es de Ana.' }],
	[{ Bea: 'b@x.com', Carla: 'B@x.com' }, { Carla: 'Ese email ya es de Bea.' }]
])('emails %o', (emails, errors) => expect(emailErrors(emails, people)).toEqual(errors));

it('una lista de nombres escrita a mano no repite a nadie', () => {
	expect(namesIn(' Leo, leo ,, Mar\nÁngel')).toEqual(['Leo', 'Mar', 'Ángel']);
	expect(namesIn(' , ')).toEqual([]);
});
