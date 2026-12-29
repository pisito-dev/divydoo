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
	if (date === now) return 'Hoy';
	if (date === shift(now, -1)) return 'Ayer';
	const sameYear = date.slice(0, 4) === now.slice(0, 4);
	return new Date(`${date}T12:00`).toLocaleDateString('es-ES', {
		day: 'numeric',
		month: 'short',
		...(sameYear || short ? {} : { year: 'numeric' })
	});
}

/** "el de hoy", "el del 26 dic" */
export const theOneOf = (date: string) => {
	const label = dayLabel(date);
	return /^\d/.test(label) ? `el del ${label}` : `el de ${label.toLowerCase()}`;
};

/** "Diciembre" o, si es de otro año, "Diciembre de 2025". */
export function monthLabel(month: string): string {
	const text = new Date(`${month}-15T12:00`).toLocaleDateString('es-ES', {
		month: 'long',
		...(month.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' })
	});
	return text[0].toUpperCase() + text.slice(1);
}
