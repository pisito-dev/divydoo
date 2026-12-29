import type { Expense, Payment, Person } from './db';

type Spent = Pick<Expense, 'paidBy' | 'splits'>;
type Moved = Pick<Payment, 'from' | 'to'>;

/** Para comparar emails: cada uno puede haberlo escrito a su manera. */
export const emailKey = (email = '') => email.trim().toLowerCase();

/** Si sale en algún gasto o pago: borrarla descuadraría las cuentas. */
export const hasHistory = (personId: string, expenses: Spent[], payments: Moved[]) =>
	expenses.some((e) => e.paidBy === personId || personId in e.splits) ||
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

/** Para comparar nombres sin contar mayúsculas ni espacios. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Por qué no vale un nombre: dos personas iguales no se distinguirían en los gastos. */
export function nameProblem(name: string, people: Person[], ownId = ''): string {
	if (!name.trim()) return 'Escribe un nombre.';
	const same = people.find((p) => p.id !== ownId && sameName(p.name, name));
	if (same?.leftAt) return `${same.name} ya estuvo en el grupo: puedes recuperarle en la lista.`;
	return same ? 'Ya hay alguien con ese nombre.' : '';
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
		if (!isEmail(email)) errors[person.id] = 'Escribe un email válido, por ejemplo ana@ejemplo.com.';
		else if (other && other.id !== person.id) errors[person.id] = `Ese email ya es de ${other.name}.`;
		else owner.set(email, person);
	}
	return errors;
}
