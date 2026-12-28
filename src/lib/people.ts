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
