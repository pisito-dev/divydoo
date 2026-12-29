import { capitalize, locale } from './locale.svelte';
import { m } from './paraglide/messages.js';
/** La de aquí, no la de Londres: AAAA-MM-DD. */
export function today(): string {
	const now = new Date();
	return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const shift = (date: string, days: number) => {
	const d = new Date(`${date}T12:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
};

/** "Hoy", "Ayer", "26 dic" o, si es de otro año, "26 dic 2025". Con `short`, siempre sin el año. */
export function dayLabel(date: string, short = false): string {
	const now = today();
	if (date === now) return m.day_today();
	if (date === shift(now, -1)) return m.day_yesterday();
	const sameYear = date.slice(0, 4) === now.slice(0, 4);
	return new Date(`${date}T12:00`).toLocaleDateString(locale(), {
		day: 'numeric',
		month: 'short',
		...(sameYear || short ? {} : { year: 'numeric' })
	});
}

/** Si `dayLabel` lo llama por su nombre: hoy o ayer. */
export const isNamedDay = (date: string) => date === today() || date === shift(today(), -1);

/** "el de hoy", "el del 26 dic" */
export const theOneOf = (date: string) => {
	const label = dayLabel(date);
	return isNamedDay(date) ? m.the_one_of_day({ day: label.toLowerCase() }) : m.the_one_of_date({ date: label });
};

/** "Diciembre" o, si es de otro año, "Diciembre de 2025". `year` dice si sale o no. */
export function monthLabel(month: string, year = month.slice(0, 4) !== today().slice(0, 4)): string {
	const text = new Date(`${month}-15T12:00`).toLocaleDateString(locale(), {
		month: 'long',
		...(year ? { year: 'numeric' } : {})
	});
	return capitalize(text);
}
