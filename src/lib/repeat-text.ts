import { isRule, weekday, type Repeat, type Rule, type Unit } from './repeat.js';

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

/** Lo que se ve en el formulario. `every` es texto porque se escribe a mano. */
export interface RepeatDraft {
	on: boolean;
	every: string;
	unit: Unit;
	/** Vacío hasta que se elige: mientras tanto, sigue a la fecha del gasto. */
	day?: number;
	/** Apuntar también los que habrían salido desde la fecha del gasto hasta hoy. */
	fill?: boolean;
	/** Quién paga los siguientes, si quien pagó este ya no está. */
	paidBy?: string;
}
export const draftOf = (repeat?: Repeat | null): RepeatDraft =>
	repeat ? { on: true, every: String(repeat.every), unit: repeat.unit, day: repeat.day, paidBy: repeat.paidBy } : { on: false, every: '1', unit: 'month' };

/** Undefined si lo escrito no vale. */
export function ruleOf({ every, unit, day }: RepeatDraft, fallback: number): Rule | undefined {
	const rule = { every: /^\d+$/.test(every.trim()) ? Number(every) : 0, unit, day: day ?? fallback };
	return isRule(rule) ? rule : undefined;
}
export const sameRule = (a?: Rule | null, b?: Rule | null) => a?.every === b?.every && a?.unit === b?.unit && a?.day === b?.day;
