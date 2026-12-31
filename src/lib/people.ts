import { m } from './paraglide/messages.js';
import type { Expense, Payment, Person } from './db';

type Spent = Pick<Expense, 'paidBy' | 'splits' | 'repeat'>;
type Moved = Pick<Payment, 'from' | 'to'>;

/** Para comparar emails: cada uno puede haberlo escrito a su manera. */
export const emailKey = (email = '') => email.trim().toLowerCase();

/** Si sale en algún gasto o pago: borrarla descuadraría las cuentas. */
export const hasHistory = (personId: string, expenses: Spent[], payments: Moved[]) =>
	expenses.some(({ paidBy, splits, repeat }) => [paidBy, repeat?.then?.paidBy].includes(personId) || personId in { ...splits, ...repeat?.then?.splits }) ||
	payments.some((p) => p.from === personId || p.to === personId);

/** Quienes siguen en el grupo, más los eliminados que hagan falta aquí. */
export const present = (people: Person[], needed: (personId: string) => boolean = () => false) =>
	people.filter((p) => !p.leftAt || needed(p.id));

/**
 * Quien sale por su cuenta solo puede borrar su acceso, no tocar la lista de personas. Se
 * nota en que tiene email pero ya no es miembro. Recibe los emails de los miembros.
 */
export function hasLeft(person: Pick<Person, 'email'>, memberEmails: string[]): boolean {
	const email = emailKey(person.email);
	return Boolean(email) && memberEmails.length > 0 && !memberEmails.includes(email);
}

/** Quienes siguen en el grupo y no tienen acceso ni invitación. */
export const notInvited = (people: Person[]) => people.filter((p) => !p.email && !p.leftAt);

/** «Leo, sin invitar» o «3 sin invitar». */
export const notInvitedText = (missing: Person[]) =>
	missing.length > 1 ? m.reminder_many({ count: missing.length }) : m.reminder_one({ name: missing[0]?.name ?? '' });

/** Para comparar nombres sin contar mayúsculas ni espacios. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Los de una lista escrita a mano, separados por comas. Uno repetido cuenta una vez. */
export function namesIn(text: string): string[] {
	const names = text.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
	return names.filter((name, i) => names.findIndex((other) => sameName(other, name)) === i);
}

/** Por qué no vale un nombre: dos personas iguales no se distinguirían en los gastos. */
export function nameProblem(name: string, people: Person[], ownId = ''): string {
	if (!name.trim()) return m.person_name_missing();
	const same = people.find((p) => p.id !== ownId && sameName(p.name, name));
	if (same?.leftAt) return m.person_name_gone({ name: same.name });
	return same ? m.person_name_taken() : '';
}

const isEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email);

/**
 * Qué falla en el email de cada persona. `emails` va por id de persona, y los vacíos no
 * cuentan: a esa persona no se la invita.
 */
export function emailErrors(emails: Record<string, string>, people: Person[]): Record<string, string> {
	const errors: Record<string, string> = {};
	const owner = new Map(people.filter((p) => p.email).map((p) => [emailKey(p.email), p]));
	for (const person of people) {
		const email = emailKey(emails[person.id]);
		if (!email) continue;
		const other = owner.get(email);
		if (!isEmail(email)) errors[person.id] = m.email_bad();
		else if (other && other.id !== person.id) errors[person.id] = m.email_taken({ name: other.name });
		else owner.set(email, person);
	}
	return errors;
}
