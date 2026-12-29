import { totalOf } from './balances';
import type { Person } from './db';
import { formatMoney } from './money';
import { nextOf, sameMoney, weekday, type Money, type Repeat, type Rule, type Unit } from './repeat.js';

export const units: Record<Unit, [one: string, many: string]> = {
	day: ['día', 'días'],
	week: ['semana', 'semanas'],
	month: ['mes', 'meses'],
	year: ['año', 'años']
};
export const weekdays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** "cada mes", "cada 2 semanas" */
export const everyText = ({ every, unit }: Rule) => `cada ${every === 1 ? units[unit][0] : `${every} ${units[unit][1]}`}`;

/** Lo que se ve en las listas cuando no se puede apuntar el siguiente. */
export const stoppedText = { payer: 'Elige quién paga', alone: 'Ya no se repite' };

/** "El siguiente se apuntará solo el viernes 8 de enero." Con el año si queda a más de uno. */
export function nextText({ next, unit, day }: Repeat, today: string): string {
	const far = Number(next.slice(0, 4)) - Number(today.slice(0, 4)) > 1 || (next.slice(0, 4) !== today.slice(0, 4) && next.slice(5) >= today.slice(5));
	const date = new Date(`${next}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(far ? { year: 'numeric' } : {}) });
	const name = unit === 'week' ? `${weekdays[weekday(next) - 1]} ` : '';
	return `El siguiente se apuntará solo el ${name}${date}.${unit === 'month' && day > 28 ? ' En los meses más cortos, el último día.' : ''}`;
}

/** En qué serán distintos los siguientes: "950,00 €, paga Mati". Vacío si van a ser iguales. */
export function changeText(now: Money, repeat: Repeat | undefined, currency: string, people: Person[]): string {
	if (!repeat?.then) return '';
	const next = nextOf({ ...now, repeat });
	if (sameMoney(now, next)) return '';
	const total = totalOf(next.splits);
	const payerLeft = people.some((p) => p.id === now.paidBy && p.leftAt);
	const said = [
		total !== totalOf(now.splits) && formatMoney(total, currency),
		next.paidBy !== now.paidBy && !payerLeft && `paga ${people.find((p) => p.id === next.paidBy)?.name ?? '¿?'}`
	].filter(Boolean);
	if (!said.length && !payerLeft) said.push('con otro reparto');
	return said.join(', ');
}
