import { today } from './data';

const shift = (date: string, days: number) => {
	const d = new Date(`${date}T12:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
};

/** "Hoy", "Ayer", "sáb, 26 dic" o, si es de otro año, "26 dic 2025". */
export function dayLabel(date: string): string {
	const now = today();
	if (date === now) return 'Hoy';
	if (date === shift(now, -1)) return 'Ayer';
	const sameYear = date.slice(0, 4) === now.slice(0, 4);
	return new Date(`${date}T12:00`).toLocaleDateString('es-ES', {
		day: 'numeric',
		month: 'short',
		...(sameYear ? { weekday: 'short' } : { year: 'numeric' })
	});
}
