/** Todo el dinero se guarda en enteros, en la unidad mínima de la moneda (céntimos en EUR). */

const LOCALE = 'es-ES';

export function decimalsOf(currency: string): number {
	return (
		new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).resolvedOptions()
			.maximumFractionDigits ?? 2
	);
}

export function formatMoney(minor: number, currency: string): string {
	return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(
		minor / 10 ** decimalsOf(currency)
	);
}

/** Para rellenar un campo de texto: 1250 -> "12,50" */
export function toInput(minor: number, currency: string): string {
	const d = decimalsOf(currency);
	return (minor / 10 ** d).toFixed(d).replace('.', ',');
}

/** Acepta "12", "12,5", "12.50" y "1.234,50". Devuelve null si no es un importe válido. */
export function parseMoney(text: string, currency: string): number | null {
	const d = decimalsOf(currency);
	const clean = text.replace(/\s/g, '');
	let whole: string;
	let fraction = '';

	if (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(clean) || /^[1-9]\d{0,2}(?:,\d{3})+$/.test(clean)) {
		whole = clean.replace(/[.,]/g, ''); // solo separadores de miles
	} else {
		const match = /^(\d+|[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?:,\d{3})+)(?:([.,])(\d+))?$/.exec(clean);
		if (!match) return null;
		if (match[2] && match[1].includes(match[2])) return null;
		whole = match[1].replace(/[.,]/g, '');
		fraction = match[3] ?? '';
	}
	if (fraction.length > d) return null;
	const value = Number(whole + fraction.padEnd(d, '0'));
	return Number.isSafeInteger(value) ? value : null;
}
