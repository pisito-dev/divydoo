import type { Expense, Payment, Person } from './db';

type Spent = Pick<Expense, 'paidBy' | 'splits'>;
type Moved = Pick<Payment, 'from' | 'to'>;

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
	const email = person.email?.trim().toLowerCase();
	return Boolean(email) && memberEmails.length > 0 && !memberEmails.includes(email!);
}
